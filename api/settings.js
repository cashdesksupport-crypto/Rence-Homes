import {
  supabase, withHandler, authenticate, requireManager, requireAdmin, getSettings, logAudit, badRequest, text, validEmail, isDate,
  conflict,
} from './helpers.js';

const SAMPLE_LISTINGS = [
  {
    key: 'RH-HSE-SAMPLE',
    type: 'house',
    title: 'Sample: 4-Bed Maisonette, Kitengela (Sale)',
    location: 'Kitengela, Kajiado County',
    description:
      'Sample record for training. A four-bedroom maisonette on a fenced quarter-acre with an en-suite master, sq courtyard parking and a guest wing. Replace this with real inventory before enabling the Houses module.',
    price: 8500000,
    show_price: true,
    deal: 'sale',
    furnished: false,
    bedrooms: 4,
    bathrooms: 3,
    features: ['Master en-suite', 'Fenced compound', 'Borehole water', 'Solar water heater'],
    photos: ['/images/house-sample.jpg'],
    lat: -1.4705,
    lng: 36.9595,
    map_link: 'https://www.google.com/maps?q=-1.4705,36.9595',
    status: 'published',
  },
  {
    key: 'RH-STAY-SAMPLE',
    type: 'stay',
    title: 'Sample: Furnished 2-Bed Apartment, Westlands',
    location: 'Westlands, Nairobi',
    description:
      'Sample record for training. A furnished two-bedroom apartment with fast Wi-Fi, dedicated workspace and 24-hour security. Replace this with real inventory before enabling the Short stays module.',
    nightly_rate: 6500,
    min_nights: 2,
    max_guests: 4,
    bedrooms: 2,
    furnishing: 'Fully furnished',
    blocked_dates: [{ start: '2027-01-05', end: '2027-01-09' }],
    features: ['Wi-Fi', 'Workspace', '24-hour security', 'Secure parking'],
    photos: ['/images/stay-sample.jpg'],
    lat: -1.2677,
    lng: 36.8108,
    map_link: 'https://www.google.com/maps?q=-1.2677,36.8108',
    status: 'published',
  },
  {
    key: 'RH-CAR-SAMPLE',
    type: 'car',
    title: 'Sample: Toyota Land Cruiser Prado TX (7 seats)',
    location: 'Nairobi',
    description:
      'Sample record for training. A seven-seat automatic SUV with comprehensive insurance and an experienced driver. Replace this with real fleet details before enabling the Car hire module.',
    daily_rate: 12000,
    make: 'Toyota',
    model: 'Land Cruiser Prado TX',
    year: 2019,
    reg_no: 'KDA 482B',
    seats: 7,
    transmission: 'Automatic',
    fuel: 'Diesel',
    current_mileage: 98500,
    next_service_mileage: 105000,
    next_service_date: '2027-01-15',
    insurer: 'Madison Insurance',
    policy_no: 'MC/2027/10482',
    insurance_expiry: '2027-06-30',
    driver_name: 'Sample Driver',
    driver_phone: '0722 000 000',
    driver_licence: 'DL000000',
    driver_licence_expiry: '2027-10-01',
    features: ['7 seats', 'Automatic', 'Comprehensive insurance', 'Driver available'],
    photos: ['/images/car-sample.jpg'],
    lat: -1.2921,
    lng: 36.8219,
    map_link: 'https://www.google.com/maps?q=-1.2921,36.8219',
    status: 'published',
  },
];

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireManager(ctx);
    return getSettings();
  }

  if (req.method === 'PUT') {
    const ctx = await authenticate(req);
    requireManager(ctx);
    const body = req.body || {};
    const current = await getSettings();
    const patch = {};
    for (const key of ['company_name', 'tagline', 'phone', 'whatsapp', 'email', 'listings_email', 'address', 'registered', 'facebook', 'instagram']) {
      if (body[key] !== undefined) patch[key] = text(body[key], key.replace(/_/g, ' '), { max: 200 });
    }
    if (!patch.company_name && body.company_name !== undefined) throw badRequest('Company name cannot be empty.');
    if (patch.email && !validEmail(patch.email)) throw badRequest('Enter a valid public email address.');
    if (patch.listings_email && !validEmail(patch.listings_email)) throw badRequest('Enter a valid listings email address.');
    for (const key of ['module_houses', 'module_stays', 'module_cars']) {
      if (body[key] !== undefined) patch[key] = Boolean(body[key]);
    }
    if (!Object.keys(patch).length) throw badRequest('Nothing to update.');
    patch.updated_at = new Date().toISOString();
    const { data, error } = await supabase.from('settings').update(patch).eq('id', 1).select('*').single();
    if (error) throw error;
    await logAudit(ctx, 'settings.updated', 'settings', 1, { fields: Object.keys(patch) });
    return { ...current, ...data };
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireAdmin(ctx);
    const action = String(req.body?.action || '');

    if (action === 'load-samples') {
      const { data: existing } = await supabase.from('listings').select('ref').like('ref', 'RH-%-SAMPLE');
      const have = new Set((existing || []).map((r) => r.ref));
      let created = 0;
      for (const sample of SAMPLE_LISTINGS) {
        if (have.has(sample.key)) continue;
        const { key: ref, ...fields } = sample;
        const { error } = await supabase.from('listings').insert({ ...fields, ref, agent_id: ctx.staffId, created_by: ctx.staffId, is_sample: true });
        if (error) throw error;
        created += 1;
      }
      await logAudit(ctx, 'settings.samples_loaded', 'settings', 1, { created });
      return { ok: true, created, message: created ? `${created} sample record${created > 1 ? 's' : ''} added.` : 'Sample records were already present.' };
    }

    if (action === 'remove-samples') {
      const { data: sampleListings } = await supabase.from('listings').select('id').eq('is_sample', true);
      const ids = (sampleListings || []).map((l) => l.id);
      let removed = ids.length;
      if (ids.length) {
        const { data: sampleReservations } = await supabase.from('reservations').select('id').in('listing_id', ids);
        const reservationIds = (sampleReservations || []).map((r) => r.id);
        if (reservationIds.length) {
          await supabase.from('payments').delete().in('reservation_id', reservationIds);
          await supabase.from('reservations').delete().in('id', reservationIds);
        }
        await supabase.from('viewings').delete().in('listing_id', ids);
        await supabase.from('enquiries').delete().in('listing_id', ids);
        await supabase.from('listings').delete().in('id', ids);
      }
      const { data: sampleClients } = await supabase.from('clients').select('id').eq('is_sample', true);
      const clientIds = (sampleClients || []).map((c) => c.id);
      if (clientIds.length) {
        const [{ count: links }, { count: conv }] = await Promise.all([
          supabase.from('reservations').select('id', { count: 'exact', head: true }).in('client_id', clientIds),
          supabase.from('viewings').select('id', { count: 'exact', head: true }).in('client_id', clientIds),
        ]);
        if (!(links || 0) && !(conv || 0)) await supabase.from('clients').delete().in('id', clientIds);
      }
      await logAudit(ctx, 'settings.samples_removed', 'settings', 1, { removed });
      return { ok: true, removed, message: removed ? `${removed} sample record${removed > 1 ? 's' : ''} removed.` : 'There were no sample records to remove.' };
    }

    throw badRequest('Unknown settings action.');
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
