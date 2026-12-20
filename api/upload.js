import { supabase, withHandler, authenticate, requireWrite, badRequest } from './helpers.js';

const BUCKET = 'rence-media';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

/** Detects the real image type from the file's first bytes, so a renamed file cannot pass as an image. */
function sniffImageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a') return 'image/gif';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp' && /avi[fs]/.test(buf.subarray(8, 12).toString('ascii'))) return 'image/avif';
  return null;
}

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
  if (sniffImageType(buffer) !== type && !(type === 'image/jpg' && sniffImageType(buffer) === 'image/jpeg')) {
    throw badRequest('That file is not a valid image. Upload a JPG, PNG, WebP, AVIF or GIF.');
  }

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
