import {
  supabase, withHandler, authenticate, requireManager, listingFields, logAudit, notify, staffMap, withAgent, badRequest, notFound,
} from './helpers.js';

export default withHandler(async (req, res) => {
  if (req.method === 'GET') {
    const ctx = await authenticate(req);
    requireManager(ctx);
    const { data, error } = await supabase.from('listings').select('*').eq('status', 'pending').order('updated_at', { ascending: true });
    if (error) throw error;
    const staff = await staffMap();
    return (data || []).map((row) => withAgent(row, staff));
  }

  if (req.method === 'POST') {
    const ctx = await authenticate(req);
    requireManager(ctx);
    const { id, action, note } = req.body || {};
    const listingId = Number(id);
    if (!Number.isInteger(listingId)) throw badRequest('Listing id is required.');
    const { data: listing, error } = await supabase.from('listings').select('*').eq('id', listingId).maybeSingle();
    if (error) throw error;
    if (!listing) throw notFound('That listing no longer exists.');
    if (listing.status !== 'pending') throw badRequest('This listing is not waiting for approval.');
    const staff = await staffMap();

    if (action === 'publish') {
      listingFields(listing, listing.type, { forPublish: true });
      const { data: updated, error: updateError } = await supabase
        .from('listings')
        .update({ status: 'published', updated_at: new Date().toISOString() })
        .eq('id', listingId)
        .select('*')
        .single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'listing.published', 'listings', listingId, { title: listing.title, note: note || null });
      if (listing.agent_id) {
        await notify([listing.agent_id], 'listing', `Your listing "${listing.title}" has been approved and is now live on the website.`, `/portal/listings/${listingId}/edit`);
      }
      return withAgent(updated, staff);
    }

    if (action === 'return') {
      const reason = String(note || '').trim();
      if (!reason) throw badRequest('Add a short note explaining what the agent should change.');
      const { data: updated, error: updateError } = await supabase
        .from('listings')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', listingId)
        .select('*')
        .single();
      if (updateError) throw updateError;
      await logAudit(ctx, 'listing.returned', 'listings', listingId, { title: listing.title, note: reason });
      if (listing.agent_id) {
        await notify([listing.agent_id], 'listing', `"${listing.title}" was returned to draft. Note: ${reason}`, `/portal/listings/${listingId}/edit`);
      }
      return withAgent(updated, staff);
    }
    throw badRequest('Choose Publish or Return to draft.');
  }

  res.status(405).json({ error: 'Method not allowed.' });
});
