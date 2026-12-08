import { authenticate, withHandler, supabase, badRequest, logAudit } from './helpers.js';

export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);

  if (req.method === 'GET') {
    return { user: { id: ctx.user.id, email: ctx.user.email }, profile: ctx.profile };
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    if (body.action === 'change-password') {
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (!currentPassword) throw badRequest('Enter your current password.');
      if (newPassword.length < 8) throw badRequest('Your new password must be at least 8 characters.');
      if (currentPassword === newPassword) throw badRequest('Choose a new password different from your current password.');

      if (typeof supabase.auth.verifyStaffPassword === 'function') {
        const ok = supabase.auth.verifyStaffPassword(ctx.user.id, currentPassword);
        if (!ok) throw badRequest('Your current password is incorrect.');
        const { error } = await supabase.auth.updateOwnPassword(ctx.user.id, newPassword);
        if (error) throw badRequest(error.message || 'Could not update password.');
      } else {
        const { error } = await supabase.auth.admin.updateUserById(ctx.user.id, { password: newPassword });
        if (error) throw badRequest(error.message || 'Could not update password.');
      }

      await logAudit(ctx, 'staff.password_changed', 'staff', ctx.staffId, { name: ctx.profile.name });
      return { ok: true, message: 'Password updated successfully.' };
    }

    throw badRequest('Unknown account action.');
  }

  return res.status(405).json({ error: 'Method not allowed.' });
});
