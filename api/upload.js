import { supabase, withHandler, authenticate, requireWrite, badRequest } from './helpers.js';

const BUCKET = 'rence-media';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

export default withHandler(async (req, res) => {
  const ctx = await authenticate(req);
  requireWrite(ctx);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

  const { fileName, fileBase64, contentType } = req.body || {};
  if (!fileName || !fileBase64) throw badRequest('Choose an image to upload.');
  const type = String(contentType || 'image/jpeg').toLowerCase();
  if (!ALLOWED.includes(type)) throw badRequest('Upload a JPG, PNG, WebP or GIF image.');
  const buffer = Buffer.from(String(fileBase64), 'base64');
  if (!buffer.length) throw badRequest('That image appears to be empty.');
  if (buffer.length > MAX_BYTES) throw badRequest('Images must be 5 MB or smaller. Compress the photo and try again.');

  const safeName = String(fileName)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-.]+/, '')
    .slice(-80);
  const path = `${ctx.staffId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: type, upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl };
});
