import type { Listing, ListingType } from './types';

export function defaultCommissionRate(type: ListingType | string | null | undefined): number {
  return type === 'land' || type === 'house' ? 5 : 0;
}

export interface SaleFormulaInput {
  unitRate: number;
  units?: number;
  discount?: number;
  manualTotal?: number | null;
  paid?: number;
  instalmentMonths?: number;
  commissionRate?: number;
}

export interface SaleFormulaResult {
  grossTotal: number;
  discount: number;
  agreedTotal: number;
  paid: number;
  balance: number;
  collectionPct: number;
  instalmentMonths: number;
  monthlyInstalment: number;
  commissionRate: number;
  projectedCommission: number;
  earnedCommission: number;
  netCompanyRevenue: number;
}

export function computeSaleFormulas(input: SaleFormulaInput): SaleFormulaResult {
  const units = Math.max(1, Number(input.units || 1));
  const unitRate = Math.max(0, Number(input.unitRate || 0));
  const grossTotal = Math.round(unitRate * units);
  const discount = Math.max(0, Number(input.discount || 0));
  const hasManual = input.manualTotal !== null && input.manualTotal !== undefined && Number.isFinite(Number(input.manualTotal));
  const agreedTotal = hasManual ? Math.max(0, Math.round(Number(input.manualTotal))) : Math.max(0, grossTotal - discount);
  const paid = Math.max(0, Math.round(Number(input.paid || 0)));
  const balance = Math.max(0, agreedTotal - paid);
  const collectionPct = agreedTotal > 0 ? Math.min(100, Math.round((paid / agreedTotal) * 100)) : 0;
  const instalmentMonths = Math.max(0, Math.round(Number(input.instalmentMonths || 0)));
  const monthlyInstalment = instalmentMonths > 0 && balance > 0 ? Math.ceil(balance / instalmentMonths) : 0;
  const commissionRate = Math.max(0, Math.min(50, Number(input.commissionRate ?? 0)));
  const projectedCommission = Math.round(agreedTotal * (commissionRate / 100));
  const earnedCommission = Math.round(Math.min(paid, agreedTotal) * (commissionRate / 100));
  const netCompanyRevenue = Math.max(0, paid - earnedCommission);

  return {
    grossTotal,
    discount,
    agreedTotal,
    paid,
    balance,
    collectionPct,
    instalmentMonths,
    monthlyInstalment,
    commissionRate,
    projectedCommission,
    earnedCommission,
    netCompanyRevenue,
  };
}

export function listingUnitRate(listing: Listing | null | undefined): number {
  if (!listing) return 0;
  if (listing.type === 'stay') return Number(listing.nightly_rate) || 0;
  if (listing.type === 'car') return Number(listing.daily_rate) || 0;
  return Number(listing.price) || 0;
}
