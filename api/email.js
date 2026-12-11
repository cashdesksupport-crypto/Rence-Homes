import { Resend } from 'resend';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getApiKey() {
  const key = (process.env.RESEND_API_KEY || process.env.RESEND_API || '').trim();
  return key || null;
}

export function isResendConfigured() {
  return Boolean(getApiKey());
}

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'ymail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
]);

function extractEmailAddress(val) {
  const s = String(val || '').trim();
  const match = s.match(/<([^>]+)>/);
  return (match ? match[1] : s).trim().toLowerCase();
}

function getEmailDomain(val) {
  const addr = extractEmailAddress(val);
  const at = addr.lastIndexOf('@');
  return at === -1 ? '' : addr.slice(at + 1);
}

const DEFAULT_RESEND_FROM = 'Rence Homes <onboarding@resend.dev>';

export function getResendFrom() {
  const custom = process.env.RESEND_FROM_EMAIL && process.env.RESEND_FROM_EMAIL.trim();
  if (!custom) return DEFAULT_RESEND_FROM;
  const domain = getEmailDomain(custom);
  if (!domain || FREE_WEBMAIL_DOMAINS.has(domain)) {
    return DEFAULT_RESEND_FROM;
  }
  return custom;
}

export function getResendReplyTo() {
  const custom = process.env.RESEND_FROM_EMAIL && process.env.RESEND_FROM_EMAIL.trim();
  if (!custom) return undefined;
  const addr = extractEmailAddress(custom);
  return addr.includes('@') ? addr : undefined;
}

export function getResendStatus() {
  const custom = process.env.RESEND_FROM_EMAIL && process.env.RESEND_FROM_EMAIL.trim();
  const effective = getResendFrom();
  return {
    provider: 'Resend',
    configured: isResendConfigured(),
    from: effective,
    configuredFrom: custom || null,
    usingOnboardingFallback: Boolean(custom && effective === DEFAULT_RESEND_FROM),
  };
}

export async function sendEmail({ to, subject, html, text }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Resend email service is not configured yet. Add RESEND_API_KEY in Settings -> Secrets and restart the server.');
  }

  const resend = new Resend(apiKey);
  const primaryFrom = getResendFrom();
  const replyTo = getResendReplyTo();
  const recipients = Array.isArray(to) ? to : [to];

  let { data, error } = await resend.emails.send({
    from: primaryFrom,
    to: recipients,
    ...(replyTo ? { replyTo } : {}),
    subject,
    html,
    text,
  });

  if (error && primaryFrom !== DEFAULT_RESEND_FROM && /domain is not verified/i.test(String(error.message || ''))) {
    const retry = await resend.emails.send({
      from: DEFAULT_RESEND_FROM,
      to: recipients,
      ...(replyTo ? { replyTo } : {}),
      subject,
      html,
      text,
    });
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    const rawMsg = String(error.message || error.name || 'Resend rejected the email request.');
    if (/only send testing emails to your own email address/i.test(rawMsg)) {
      throw new Error(
        `${rawMsg} To deliver sign-in codes directly to all staff emails (such as rencehomesltd@gmail.com, rencehomeslimited@gmail.com, and charlescanva555@gmail.com), verify your sending domain in Resend (resend.com/domains) and set RESEND_FROM_EMAIL to an address on that domain.`,
      );
    }
    throw new Error(rawMsg);
  }
  return { ok: true, id: data?.id || null };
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
