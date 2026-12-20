import { useFetch } from '../../lib/hooks';
import type { Client, Listing } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { can } from '../../lib/permissions';

/* ------------------------------ Reference data ------------------------------ */

export function useStaffOptions() {
  const { role } = useAuth();
  const { data } = useFetch<{ id: number; name: string; role: string }[]>(can(role, 'assignAgents') ? '/staff' : null);
  return data || [];
}

export function useReferenceData(enabled = true) {
  const { role } = useAuth();
  const clients = useFetch<Client[]>(enabled && can(role, 'viewClients') ? '/clients' : null);
  const listings = useFetch<Listing[]>(enabled && can(role, 'viewListings') ? '/listings' : null);
  return { clients, listings };
}

export function listingRate(listing: Listing | null | undefined) {
  if (!listing) return 0;
  if (listing.type === 'stay') return Number(listing.nightly_rate) || 0;
  if (listing.type === 'car') return Number(listing.daily_rate) || 0;
  return Number(listing.price) || 0;
}

export function rateLabel(listing: Listing | null | undefined) {
  if (!listing) return 'Rate';
  if (listing.type === 'stay') return 'Nightly rate';
  if (listing.type === 'car') return 'Daily rate';
  return 'Price';
}
