import type { Listing, ListingType } from '../../lib/types';
import { fmtKES } from '../../lib/format';

export const fallbackImage = (type: ListingType | string | null | undefined) => {
  switch (type) {
    case 'house':
      return '/images/house-sample.jpg';
    case 'stay':
      return '/images/stay-sample.jpg';
    case 'car':
      return '/images/car-sample.jpg';
    default:
      return '/images/oltepesi.jpg';
  }
};

export const coverImage = (listing: Pick<Listing, 'photos' | 'type'>) =>
  listing.photos?.[0] || fallbackImage(listing.type);

export const priceText = (listing: Pick<Listing, 'type' | 'price' | 'show_price' | 'nightly_rate' | 'daily_rate' | 'deal'>) => {
  if (listing.type === 'stay') return listing.nightly_rate ? `${fmtKES(listing.nightly_rate)} / night` : 'Rate on request';
  if (listing.type === 'car') return listing.daily_rate ? `${fmtKES(listing.daily_rate)} / day` : 'Rate on request';
  if (listing.show_price === false || !listing.price) return 'Price on request';
  return `${fmtKES(listing.price)}${listing.type === 'house' && listing.deal === 'rent' ? ' / month' : ''}`;
};
