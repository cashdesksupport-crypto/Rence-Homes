import {
  supabase, withHandler, hasServiceKey, authenticate, requireAdmin, requireManager, logAudit, ROLES, ROLE_LABEL,
  normalizePhone, badRequest, notFound, forbidden, conflict, text, validEmail, validPhone, countActiveAdmins, countActiveDevs,
} from './helpers.js';
import { isResendConfigured, sendStaffInviteEmail } from './email.js';

async function createAuthUser(email, password, name) {
  if (!hasServiceKey) return { ok: false, reason: 'service-key-unavailable' };
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error || !data?.user) return { ok: false, reason: error?.message || 'Could not create the sign-in.' };
  return { ok: true, id: data.user.id };
}

async function linkedCounts(staffId) {
  const [listings, clients, reservations, enquiries, viewings, payments] = await Promise.all([
    supabase.from('listings').select('id', { count: 'exact', head: true }).eq('agent_id', staffId),
    supabase.from('clients').select('id', { count: 'exact', head: true }).eq('agent_id', staffId),
    supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('agent_id', staffId),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('agent_id', staffId),
    supabase.from('viewings').select('id', { count: 'exact', head: true }).eq('agent_id', staffId),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('recorded_by', staffId),
  ]);
  return { listings: listings.count || 0, clients: clients.count || 0, reservations: reservations.count || 0, enquiries: enquiries.count || 0, viewings: viewings.count || 0, payments: payments.count || 0 };
}

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireManager(ctx);
    const { data, error } = await supabase
      .from('staff')
      .select('id, auth_user_id, name, email, secondary_email, phone, role, status, can_view_all_clients, is_sample, created_at')
      .order('id', { ascending: true });
    if (error) throw error;
    if (ctx.role !== 'admin' && ctx.role !== 'dev') {
      return (data || []).filter((s) => s.status === 'active').map((s) => ({ id: s.id, name: s.name, role: s.role, status: s.status }));
    }
    const [listings, clients] = await Promise.all([
      supabase.from('listings').select('agent_id'),
      supabase.from('clients').select('agent_id'),
    ]);
    const countBy = (rows, key) => rows.reduce((acc, r) => ({ ...acc, [r[key]]: (acc[r[key]] || 0) + 1 }), {});
    const listingCounts = countBy(listings.data || [], 'agent_id');
    const clientCounts = countBy(clients.data || [], 'agent_id');
    return (data || []).map((s) => ({ ...s, listings: listingCounts[s.id] || 0, clients: clientCounts[s.id] || 0 }));
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireAdmin(ctx);
    const body = req.body || {};
    const name = text(body.name, 'Name', { required: true, max: 120 });
    const email = text(body.email, 'Email', { required: true, max: 160 }).toLowerCase();
    if (!validEmail(email)) throw badRequest('Enter a valid email address for the staff member.');
    const rawSecondary = text(body.secondary_email, 'Alternate email', { max: 160 });
    const secondaryEmail = rawSecondary ? rawSecondary.toLowerCase() : null;
    if (secondaryEmail && !validEmail(secondaryEmail)) throw badRequest('Enter a valid alternate email address, or leave it empty.');
    if (secondaryEmail && secondaryEmail === email) throw badRequest('Alternate email must be different from the primary email.');
    const phone = text(body.phone, 'Phone', { max: 30 });
    if (phone && !validPhone(phone)) throw badRequest('Enter a valid phone number, or leave it empty.');
    const role = String(body.role || 'agent');
    if (!ROLES.includes(role)) throw badRequest('Choose a valid role.');
    if (ctx.role !== 'dev' && (role === 'admin' || role === 'dev')) {
      throw forbidden('Only Dev & Maintenance can add Administrator accounts.');
    }
    const password = typeof body.password === 'string' ? body.password : '';
    if (password && password.length < 8) {
      throw badRequest('Initial password must be at least 8 characters, or leave it empty to invite them.');
    }
    if (password && Buffer.byteLength(password, 'utf8') > 72) {
      throw badRequest('Password is too long (maximum 72 bytes).');
    }

    const { data: existingStaff } = await supabase.from('staff').select('id, email, secondary_email, phone');
    const matchesEmail = (addr) =>
      addr &&
      (existingStaff || []).some(
        (s) => s.email?.toLowerCase() === addr || s.secondary_email?.toLowerCase() === addr,
      );
    if (matchesEmail(email)) throw conflict('A team member with that email already exists.');
    if (matchesEmail(secondaryEmail)) throw conflict('A team member with that alternate email already exists.');
    const normNewPhone = normalizePhone(phone);
    if (normNewPhone && (existingStaff || []).some((s) => s.phone && normalizePhone(s.phone) === normNewPhone)) {
      throw conflict('A team member with that phone number already exists.');
    }

    const defaultAllClients = ['dev', 'admin', 'manager', 'accountant', 'viewer'].includes(role);
    const canViewAllClients =
      body.can_view_all_clients !== undefined ? Boolean(body.can_view_all_clients) : defaultAllClients;

    const auth = password ? await createAuthUser(email, password, name) : { ok: false, reason: 'invited-no-password' };
    if (password && !auth.ok) throw badRequest(auth.reason || 'Could not create sign-in credentials.');

    const row = {
      auth_user_id: auth.ok ? auth.id : null,
      name,
      email,
      secondary_email: secondaryEmail,
      phone,
      role,
      status: auth.ok ? 'active' : 'invited',
      can_view_all_clients: canViewAllClients,
      is_sample: false,
    };
    const { data, error } = await supabase.from('staff').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'staff.created', 'staff', data.id, { name, role, phone, email, sign_in_created: auth.ok });

    let emailSent = false;
    if (isResendConfigured()) {
      try {
        await sendStaffInviteEmail({
          to: email,
          name,
          roleLabel: ROLE_LABEL[role] || role,
          phone,
          addedBy: ctx.profile.name,
        });
        emailSent = true;
      } catch (err) {
        console.error('[staff] welcome email failed:', err?.message);
      }
    }

    const message = auth.ok
      ? `${name} (${ROLE_LABEL[role] || role}) can now sign in with ${email}${phone ? ` or ${phone}` : ''}.${emailSent ? ' Welcome email sent via Resend.' : ''}`
      : `${name} was invited (${email}). They can use Email code or Create account to set their password.${emailSent ? ' Invite email sent via Resend.' : ''}`;
    return res.status(201).json({ staff: data, sign_in_created: auth.ok, email_sent: emailSent, message });
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireAdmin(ctx);
    const body = req.body || {};
    const id = Number(body.id);
    const { data: target, error } = await supabase.from('staff').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!target) throw notFound('That team member no longer exists.');

    const isSelf = id === ctx.staffId;
    if (ctx.role !== 'dev' && (target.role === 'dev' || target.role === 'admin') && !isSelf) {
      throw forbidden('Only Dev & Maintenance can manage Administrator or Dev accounts.');
    }

    if (body.action === 'status') {
      const status = body.status === 'disabled' ? 'disabled' : 'active';
      if (status === 'disabled') {
        if (isSelf) throw badRequest('You cannot disable your own account.');
        if (target.role === 'dev' && (await countActiveDevs()) <= 1) throw badRequest('You cannot disable the last Dev & Maintenance account.');
        if (target.role === 'admin' && ctx.role !== 'dev' && (await countActiveAdmins()) <= 1) throw badRequest('You cannot disable the last Administrator account.');
      }
      const { error: updateError } = await supabase.from('staff').update({ status }).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      if (status === 'disabled' && target.auth_user_id && typeof supabase.auth.revokeUserTokens === 'function') {
        supabase.auth.revokeUserTokens(target.auth_user_id);
      }
      await logAudit(ctx, status === 'disabled' ? 'staff.disabled' : 'staff.enabled', 'staff', id, { name: target.name });
      return { ok: true, message: `${target.name} is now ${status === 'active' ? 'active' : 'disabled'}.` };
    }

    if (body.action === 'role') {
      const role = String(body.role || '');
      if (!ROLES.includes(role)) throw badRequest('Choose a valid role.');
      if (ctx.role !== 'dev' && (role === 'admin' || role === 'dev')) {
        throw forbidden('Only Dev & Maintenance can assign Administrator or Dev roles.');
      }
      if (isSelf) throw badRequest('You cannot change your own role.');
      if (target.role === 'dev' && role !== 'dev' && (await countActiveDevs()) <= 1) {
        throw badRequest('You cannot change the role of the last Dev & Maintenance account.');
      }
      const patch = {
        role,
        can_view_all_clients: ['dev', 'admin', 'accountant', 'viewer'].includes(role)
          ? true
          : role === 'agent' || role === 'caretaker'
            ? false
            : target.can_view_all_clients,
      };
      const { error: updateError } = await supabase.from('staff').update(patch).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'staff.role_changed', 'staff', id, { name: target.name, from: target.role, to: role });
      return { ok: true, message: `${target.name} is now ${ROLE_LABEL[role] || role}.` };
    }

    if (body.action === 'client-visibility') {
      if (isSelf && ctx.role !== 'dev') throw forbidden('Contact Dev & Maintenance to change Administrator visibility.');
      const { error: updateError } = await supabase
        .from('staff')
        .update({ can_view_all_clients: Boolean(body.value) })
        .eq('id', id)
        .select('*')
        .single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'staff.visibility_changed', 'staff', id, { name: target.name, can_view_all_clients: Boolean(body.value) });
      return { ok: true, message: `${target.name} ${body.value ? 'can now see all clients' : 'now sees only their own clients'}.` };
    }

    if (body.action === 'phone') {
      const phone = text(body.phone, 'Phone', { max: 30 });
      if (phone && !validPhone(phone)) throw badRequest('Enter a valid phone number, or leave it empty.');
      const norm = normalizePhone(phone);
      if (norm) {
        const { data: allStaff } = await supabase.from('staff').select('id, phone');
        if ((allStaff || []).some((s) => s.id !== id && s.phone && normalizePhone(s.phone) === norm)) {
          throw conflict('Another team member is already using that phone number.');
        }
      }
      const { error: updateError } = await supabase.from('staff').update({ phone }).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'staff.phone_updated', 'staff', id, { name: target.name, phone });
      return { ok: true, message: phone ? `${target.name} can now sign in with ${phone}.` : `Phone number cleared for ${target.name}.` };
    }

    if (body.action === 'password') {
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8) throw badRequest('The new password must be at least 8 characters.');
      if (Buffer.byteLength(password, 'utf8') > 72) throw badRequest('Password is too long (maximum 72 bytes).');
      if (!hasServiceKey) {
        throw badRequest('The server cannot reset passwords right now. Ask the staff member to use Forgot password on the sign-in page.');
      }
      if (target.auth_user_id) {
        const { error: pwError } = await supabase.auth.admin.updateUserById(target.auth_user_id, { password });
        if (pwError) throw badRequest(pwError.message);
        if (target.status === 'invited') {
          await supabase.from('staff').update({ status: 'active' }).eq('id', id);
        }
      } else {
        const auth = await createAuthUser(target.email, password, target.name);
        if (!auth.ok) throw badRequest(auth.reason || 'Could not create password credentials.');
        await supabase
          .from('staff')
          .update({ auth_user_id: auth.id, status: target.status === 'disabled' ? 'disabled' : 'active' })
          .eq('id', id);
      }
      await logAudit(ctx, 'staff.password_reset', 'staff', id, { name: target.name });
      return { ok: true, message: `A new password was set for ${target.name}.` };
    }

    if (body.action === 'update') {
      const name = text(body.name, 'Name', { required: true, max: 120 });
      const email = text(body.email, 'Email', { required: true, max: 160 }).toLowerCase();
      if (!validEmail(email)) throw badRequest('Enter a valid email address.');
      const rawSecondary = text(body.secondary_email, 'Alternate email', { max: 160 });
      const secondaryEmail = rawSecondary ? rawSecondary.toLowerCase() : null;
      if (secondaryEmail && !validEmail(secondaryEmail)) throw badRequest('Enter a valid alternate email address, or leave it empty.');
      if (secondaryEmail && secondaryEmail === email) throw badRequest('Alternate email must be different from primary email.');
      const phone = text(body.phone, 'Phone', { max: 30 });
      if (phone && !validPhone(phone)) throw badRequest('Enter a valid phone number, or leave it empty.');

      const { data: allStaff } = await supabase.from('staff').select('id, email, secondary_email, phone');
      const otherConflictEmail = (addr) =>
        addr &&
        (allStaff || []).some(
          (s) => s.id !== id && (s.email?.toLowerCase() === addr || s.secondary_email?.toLowerCase() === addr),
        );
      if (otherConflictEmail(email)) throw conflict('Another team member is already using that email.');
      if (otherConflictEmail(secondaryEmail)) throw conflict('Another team member is already using that alternate email.');
      const normPhone = normalizePhone(phone);
      if (normPhone && (allStaff || []).some((s) => s.id !== id && s.phone && normalizePhone(s.phone) === normPhone)) {
        throw conflict('Another team member is already using that phone number.');
      }

      const patch = {
        name,
        email,
        secondary_email: secondaryEmail,
        phone,
      };

      if (body.role !== undefined && body.role !== target.role) {
        const nextRole = String(body.role);
        if (!ROLES.includes(nextRole)) throw badRequest('Choose a valid role.');
        if (isSelf) throw badRequest('You cannot change your own role.');
        if (ctx.role !== 'dev' && (nextRole === 'admin' || nextRole === 'dev')) {
          throw forbidden('Only Dev & Maintenance can assign Administrator or Dev roles.');
        }
        if (target.role === 'dev' && nextRole !== 'dev' && (await countActiveDevs()) <= 1) {
          throw badRequest('You cannot change the role of the last Dev & Maintenance account.');
        }
        patch.role = nextRole;
        if (body.can_view_all_clients === undefined) {
          patch.can_view_all_clients = ['dev', 'admin', 'accountant', 'viewer'].includes(nextRole)
            ? true
            : nextRole === 'agent' || nextRole === 'caretaker'
              ? false
              : target.can_view_all_clients;
        }
      }

      if (body.can_view_all_clients !== undefined && (ctx.role === 'dev' || !isSelf)) {
        patch.can_view_all_clients = Boolean(body.can_view_all_clients);
      }

      if (body.status !== undefined && body.status !== target.status && ['active', 'disabled'].includes(body.status)) {
        if (isSelf && body.status === 'disabled') throw badRequest('You cannot disable your own account.');
        if (body.status === 'disabled') {
          if (target.role === 'dev' && (await countActiveDevs()) <= 1) throw badRequest('You cannot disable the last Dev & Maintenance account.');
          if (target.role === 'admin' && ctx.role !== 'dev' && (await countActiveAdmins()) <= 1) throw badRequest('You cannot disable the last Administrator account.');
        }
        patch.status = body.status;
      }

      const password = typeof body.password === 'string' ? body.password : '';
      if (password) {
        if (password.length < 8) throw badRequest('The new password must be at least 8 characters.');
        if (Buffer.byteLength(password, 'utf8') > 72) throw badRequest('Password is too long (maximum 72 bytes).');
        if (!hasServiceKey) throw badRequest('The server cannot update passwords right now.');
        if (target.auth_user_id) {
          const { error: pwError } = await supabase.auth.admin.updateUserById(target.auth_user_id, { email, password });
          if (pwError) throw badRequest(pwError.message);
          if (target.status === 'invited' && !patch.status) patch.status = 'active';
        } else {
          const auth = await createAuthUser(email, password, name);
          if (!auth.ok) throw badRequest(auth.reason || 'Could not create password credentials.');
          patch.auth_user_id = auth.id;
          if (!patch.status) patch.status = 'active';
        }
      } else if (target.auth_user_id && email !== target.email && hasServiceKey) {
        await supabase.auth.admin.updateUserById(target.auth_user_id, { email });
      }

      const { data: updated, error: updateError } = await supabase.from('staff').update(patch).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      if (patch.status === 'disabled' && updated.auth_user_id && typeof supabase.auth.revokeUserTokens === 'function') {
        supabase.auth.revokeUserTokens(updated.auth_user_id);
      }
      await logAudit(ctx, 'staff.updated', 'staff', id, {
        name,
        email,
        secondary_email: secondaryEmail,
        phone,
        role: updated.role,
        password_updated: Boolean(password),
      });
      return { ok: true, staff: updated, message: `${name}'s profile and login details were updated.` };
    }

    throw badRequest('Unknown team action.');
  }

  if (req.method === 'DELETE') {
    const ctx = await authenticate(req);
    requireAdmin(ctx);
    const id = Number(req.body?.id);
    const { data: target } = await supabase.from('staff').select('*').eq('id', id).maybeSingle();
    if (!target) throw notFound('That team member no longer exists.');
    if (ctx.role !== 'dev' && (target.role === 'dev' || target.role === 'admin')) {
      throw forbidden('Only Dev & Maintenance can delete Administrator or Dev accounts.');
    }
    if (id === ctx.staffId) throw badRequest('You cannot delete your own account.');
    if (target.role === 'dev' && (await countActiveDevs()) <= 1) throw badRequest('You cannot delete the last Dev & Maintenance account.');
    const counts = await linkedCounts(id);
    const linked = Object.entries(counts).filter(([, c]) => c > 0).map(([k, c]) => `${c} ${k}`);
    if (linked.length) throw conflict(`This account is linked to ${linked.join(', ')}. Reassign or remove those records first, or disable the account instead.`);
    if (target.auth_user_id && hasServiceKey) {
      await supabase.auth.admin.deleteUser(target.auth_user_id);
    }
    await supabase.from('staff').delete().eq('id', id);
    await logAudit(ctx, 'staff.deleted', 'staff', id, { name: target.name });
    return { ok: true };
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
