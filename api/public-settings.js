import { getSettings, withHandler } from './helpers.js';

export default withHandler(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const settings = await getSettings();
  const {
    company_name, tagline, phone, whatsapp, email, listings_email, address, registered, module_houses, module_stays, module_cars, facebook, instagram,
  } = settings;
  return { company_name, tagline, phone, whatsapp, email, listings_email, address, registered, module_houses, module_stays, module_cars, facebook, instagram };
});
