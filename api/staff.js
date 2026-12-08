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
    const { data, error } = await supabase.from('staff').select('id, auth_user_id, name, email, phone, role, status, can_view_all_clients, is_sample, created_at').order('id', { ascending: true });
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
    const phone = text(body.phone, 'Phone', { max: 30 });
    if (phone && !validPhone(phone)) throw badRequest('Enter a valid phone number, or leave it empty.');
    const role = String(body.role || 'agent');
    if (!ROLES.includes(role)) throw badRequest('Choose a valid role.');
    if (ctx.role !== 'dev' && (role === 'admin' || role === 'dev')) {
      throw forbidden('Only Dev & Maintenance can add Administrator accounts.');
    }
    const password = String(body.password || '');
    if (password.length < 8) throw badRequest('Create an initial password of at least 8 characters.');

    const { data: existingStaff } = await supabase.from('staff').select('id, email, phone');
    if ((existingStaff || []).some((s) => s.email?.toLowerCase() === email)) {
      throw conflict('A staff member with that email already exists.');
    }
    const normNewPhone = normalizePhone(phone);
    if (normNewPhone && (existingStaff || []).some((s) => s.phone && normalizePhone(s.phone) === normNewPhone)) {
      throw conflict('A staff member with that phone number already exists.');
    }

    const defaultAllClients = ['dev', 'admin', 'manager', 'accountant', 'viewer'].includes(role);
    const canViewAllClients =
      body.can_view_all_clients !== undefined ? Boolean(body.can_view_all_clients) : defaultAllClients;

    const auth = await createAuthUser(email, password, name);
    const row = {
      auth_user_id: auth.ok ? auth.id : null,
      name,
      email,
      phone,
      role,
      status: auth.ok ? 'active' : 'invited',
      can_view_all_clients: canViewAllClients,
      is_sample: false,
    };
    const { data, error } = await supabase.from('staff').insert(row).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'staff.created', 'staff', data.id, { name, role, phone, sign_in_created: auth.ok });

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
      : `${name} was added as a team member. Ask them to sign up from the login page using ${email}; their account will then be linked.`;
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

    if (ctx.role !== 'dev' && (target.role === 'dev' || target.role === 'admin')) {
      throw forbidden('Only Dev & Maintenance can manage Administrator or Dev accounts.');
    }

    if (body.action === 'status') {
      const status = body.status === 'disabled' ? 'disabled' : 'active';
      if (status === 'disabled') {
        if (id === ctx.staffId) throw badRequest('You cannot disable your own account.');
        if (target.role === 'dev' && (await countActiveDevs()) <= 1) throw badRequest('You cannot disable the last Dev & Maintenance account.');
        if (target.role === 'admin' && ctx.role !== 'dev' && (await countActiveAdmins()) <= 1) throw badRequest('You cannot disable the last Administrator account.');
      }
      const { error: updateError } = await supabase.from('staff').update({ status }).eq('id', id).select('*').single();
      if (updateError) throw updateError;
      await logAudit(ctx, status === 'disabled' ? 'staff.disabled' : 'staff.enabled', 'staff', id, { name: target.name });
      return { ok: true, message: `${target.name} is now ${status === 'active' ? 'active' : 'disabled'}.` };
    }

    if (body.action === 'role') {
      const role = String(body.role || '');
      if (!ROLES.includes(role)) throw badRequest('Choose a valid role.');
      if (ctx.role !== 'dev' && (role === 'admin' || role === 'dev')) {
        throw forbidden('Only Dev & Maintenance can assign Administrator or Dev roles.');
      }
      if (id === ctx.staffId) throw badRequest('You cannot change your own role.');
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
      const password = String(body.password || '');
      if (password.length < 8) throw badRequest('The new password must be at least 8 characters.');
      if (!target.auth_user_id || !hasServiceKey) {
        throw badRequest('The server cannot reset passwords for this account right now. Ask the staff member to use the password reset option on the sign-in page.');
      }
      const { error: pwError } = await supabase.auth.admin.updateUserById(target.auth_user_id, { password });
      if (pwError) throw badRequest(pwError.message);
      await logAudit(ctx, 'staff.password_reset', 'staff', id, { name: target.name });
      return { ok: true, message: `A new password was set for ${target.name}.` };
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
