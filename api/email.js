const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isResendConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
}

export function getResendFrom() {
  const custom = process.env.RESEND_FROM_EMAIL && process.env.RESEND_FROM_EMAIL.trim();
  return custom || 'Rence Homes Limited <onboarding@resend.dev>';
}

export function getResendStatus() {
  return {
    provider: 'Resend',
    configured: isResendConfigured(),
    from: getResendFrom(),
  };
}

export async function sendEmail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim();
  if (!apiKey) {
    throw new Error('Resend email service is not configured yet. Add RESEND_API_KEY to your server environment secrets.');
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: getResendFrom(),
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
      text,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = payload?.message || payload?.error || `Resend returned HTTP ${response.status}.`;
    throw new Error(errMsg);
  }
  return { ok: true, id: payload?.id || null };
}

function wrapEmailLayout(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f6f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#0f2b4c;padding:20px 24px;color:#ffffff;">
        <p style="margin:0;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#cbd5e1;">Rence Homes Limited</p>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;color:#ffffff;">${escapeHtml(title)}</h1>
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.6;color:#374151;">
        ${bodyHtml}
      </div>
      <div style="padding:14px 24px;border-top:1px solid #e5e7eb;background:#fafafa;font-size:12px;color:#6b7280;">
        Philadelphia House, 4th Floor, Nairobi · Automated portal security notice
      </div>
    </div>
  </body>
</html>`;
}

export async function sendAuthCodeEmail({ to, name, code, purpose }) {
  const isReset = purpose === 'reset';
  const title = isReset ? 'Password reset verification code' : 'Your staff portal sign-in code';
  const actionText = isReset ? 'reset your staff portal password' : 'sign in to the Rence Homes staff portal';
  const safeName = escapeHtml(name || 'Team member');
  const safeCode = escapeHtml(code);

  const html = wrapEmailLayout(
    title,
    `<p style="margin:0 0 12px;">Hello ${safeName},</p>
     <p style="margin:0 0 16px;">Use the 6-digit verification code below to ${escapeHtml(actionText)}. It expires in 10 minutes.</p>
     <div style="margin:18px 0;padding:16px;text-align:center;background:#f3f4f6;border-radius:10px;border:1px solid #e5e7eb;">
       <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#0f2b4c;">${safeCode}</span>
     </div>
     <p style="margin:0;font-size:12px;color:#6b7280;">If you did not request this code, you can safely ignore this message.</p>`,
  );

  const text = `Rence Homes Limited\n\nHello ${name || 'Team member'},\nUse this 6-digit verification code to ${actionText}: ${code}\nThis code expires in 10 minutes.\n`;

  return sendEmail({ to, subject: `${title} (${code})`, html, text });
}

export async function sendStaffInviteEmail({ to, name, roleLabel, phone, addedBy }) {
  const safeName = escapeHtml(name);
  const safeRole = escapeHtml(roleLabel);
  const safeAddedBy = escapeHtml(addedBy || 'Dev & Maintenance');
  const safeEmail = escapeHtml(to);
  const safePhone = phone ? escapeHtml(phone) : null;

  const html = wrapEmailLayout(
    'Your staff portal access is ready',
    `<p style="margin:0 0 12px;">Hello ${safeName},</p>
     <p style="margin:0 0 14px;">${safeAddedBy} has added you to the <strong>Rence Homes Limited</strong> staff portal as <strong>${safeRole}</strong>.</p>
     <ul style="margin:0 0 16px;padding-left:18px;">
       <li><strong>Email sign-in:</strong> ${safeEmail}</li>
       ${safePhone ? `<li><strong>Phone sign-in:</strong> ${safePhone}</li>` : ''}
     </ul>
     <p style="margin:0;">Ask your Administrator for your initial password, or sign in via Email verification code from the portal login page and change your password right after signing in.</p>`,
  );

  const text = `Hello ${name},\n\n${addedBy || 'Dev & Maintenance'} added you to the Rence Homes staff portal as ${roleLabel}.\nEmail: ${to}${phone ? `\nPhone: ${phone}` : ''}\nYou can sign in with your initial password or request an email verification code on the login page.`;

  return sendEmail({ to, subject: `Rence Homes Staff Portal Access · ${roleLabel}`, html, text });
}

export async function sendSystemTestEmail({ to, actorName }) {
  const timestamp = new Date().toISOString();
  const html = wrapEmailLayout(
    'Resend system health test',
    `<p style="margin:0 0 12px;">Triggered by <strong>${escapeHtml(actorName || 'Dev & Maintenance')}</strong>.</p>
     <p style="margin:0 0 12px;">This test confirms that your Rence Homes backend can reach Resend and deliver authentication and staff notification emails.</p>
     <p style="margin:0;font-size:12px;color:#6b7280;">Timestamp (UTC): ${escapeHtml(timestamp)}</p>`,
  );
  const text = `Rence Homes Resend system health test triggered by ${actorName || 'Dev & Maintenance'} at ${timestamp}.`;
  return sendEmail({ to, subject: 'Rence Homes · Resend API Health Check OK', html, text });
}
