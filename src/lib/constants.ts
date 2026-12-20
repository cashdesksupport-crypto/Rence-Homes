export const TYPE_LABEL: Record<string, string> = {
  land: 'Land',
  house: 'House',
  stay: 'Short stay',
  car: 'Car hire',
};

export const typeLabel = (type: string) => TYPE_LABEL[type] ?? type;

export const TYPE_ROUTE: Record<string, string> = {
  land: '/land',
  house: '/houses',
  stay: '/short-stays',
  car: '/car-hire',
};

export const LISTING_STATUSES = ['draft', 'pending', 'published', 'reserved', 'sold', 'archived', 'maintenance'] as const;
export const AGENT_STATUSES = ['draft', 'pending'] as const;

export const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  published: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  reserved: 'bg-blue-50 text-navy ring-blue-200',
  sold: 'bg-slate-200 text-slate-700 ring-slate-300',
  archived: 'bg-slate-100 text-slate-500 ring-slate-200',
  maintenance: 'bg-orange-50 text-orange-700 ring-orange-200',
  new: 'bg-blue-50 text-navy ring-blue-200',
  contacted: 'bg-slate-100 text-slate-700 ring-slate-200',
  'viewing scheduled': 'bg-violet-50 text-violet-700 ring-violet-200',
  negotiating: 'bg-amber-50 text-amber-700 ring-amber-200',
  won: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  lost: 'bg-slate-100 text-slate-500 ring-slate-200',
  active: 'bg-blue-50 text-navy ring-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  scheduled: 'bg-blue-50 text-navy ring-blue-200',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'no show': 'bg-slate-100 text-slate-500 ring-slate-200',
  received: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  voided: 'bg-slate-100 text-slate-500 ring-slate-300 line-through',
  overdue: 'bg-rose-50 text-rose-700 ring-rose-200',
  partial: 'bg-amber-50 text-amber-700 ring-amber-200',
  due: 'bg-amber-50 text-amber-700 ring-amber-200',
  upcoming: 'bg-slate-100 text-slate-600 ring-slate-200',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending_approval: 'bg-amber-50 text-amber-700 ring-amber-200',
};
