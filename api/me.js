import { createClient } from '@supabase/supabase-js';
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
        // Real Supabase: verify the current password with a throwaway anon client (never the service client,
        // which would otherwise adopt the user's session).
        const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
        const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
        if (!url || !anonKey) throw badRequest('Password changes need SUPABASE_ANON_KEY configured on the server.');
        const verifier = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const { error: verifyError } = await verifier.auth.signInWithPassword({ email: ctx.user.email, password: currentPassword });
        if (verifyError) throw badRequest('Your current password is incorrect.');
        await verifier.auth.signOut().catch(() => {});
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
