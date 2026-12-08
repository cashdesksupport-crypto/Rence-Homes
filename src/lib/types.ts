export type Role = 'admin' | 'manager' | 'agent' | 'accountant' | 'viewer';
export type ListingType = 'land' | 'house' | 'stay' | 'car';
export type ListingStatus = 'draft' | 'pending' | 'published' | 'reserved' | 'sold' | 'archived' | 'maintenance';
export type EnquiryStatus = 'new' | 'contacted' | 'viewing scheduled' | 'negotiating' | 'won' | 'lost';
export type ReservationStatus = 'reserved' | 'active' | 'completed' | 'cancelled';
export type ViewingStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no show';
export type PaymentMethod = 'M-Pesa' | 'Bank transfer' | 'Cash' | 'Cheque' | 'Card' | 'Other';

export interface StaffProfile {
  id: number;
  auth_user_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: 'active' | 'disabled' | 'invited';
  can_view_all_clients: boolean;
  is_sample: boolean;
  created_at: string;
  listings?: number;
  clients?: number;
}

export interface Settings {
  id: number;
  company_name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  listings_email: string;
  address: string;
  registered: string;
  module_houses: boolean;
  module_stays: boolean;
  module_cars: boolean;
  facebook: string;
  instagram: string;
  updated_at: string;
}

export interface BlockedRange {
  start: string;
  end: string;
}

export interface Listing {
  id: number;
  ref: string;
  type: ListingType;
  title: string;
  location: string;
  description: string;
  price: number | null;
  show_price: boolean;
  plot_size: string | null;
  payment_terms: string | null;
  deal: string | null;
  furnished: boolean | null;
  bedrooms: number | null;
  bathrooms: number | null;
  nightly_rate: number | null;
  min_nights: number | null;
  max_guests: number | null;
  furnishing: string | null;
  blocked_dates: BlockedRange[] | null;
  daily_rate: number | null;
  make: string | null;
  model: string | null;
  year: number | null;
  reg_no: string | null;
  seats: number | null;
  transmission: string | null;
  fuel: string | null;
  current_mileage: number | null;
  next_service_mileage: number | null;
  next_service_date: string | null;
  insurer: string | null;
  policy_no: string | null;
  insurance_expiry: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_licence: string | null;
  driver_licence_expiry: string | null;
  features: string[] | null;
  photos: string[] | null;
  lat: number | null;
  lng: number | null;
  map_link: string | null;
  access_note: string | null;
  status: ListingStatus;
  agent_id: number | null;
  agent_name?: string | null;
  agent_phone?: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  id_number: string | null;
  notes: string | null;
  source: string | null;
  agent_id: number | null;
  agent_name?: string | null;
  is_sample: boolean;
  created_at: string;
}

export interface Enquiry {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  message: string | null;
  listing_id: number | null;
  listing_title?: string | null;
  listing_type?: ListingType | null;
  preferred_start: string | null;
  preferred_end: string | null;
  agent_id: number | null;
  agent_name?: string | null;
  status: EnquiryStatus;
  converted_client_id: number | null;
  notes: string | null;
  source: string | null;
  created_at: string;
}

export interface Viewing {
  id: number;
  client_id: number;
  client_name?: string | null;
  listing_id: number;
  listing_title?: string | null;
  date: string;
  time: string;
  status: ViewingStatus;
  notes: string | null;
  agent_id: number | null;
  agent_name?: string | null;
  created_at: string;
}

export interface Reservation {
  id: number;
  ref: string;
  client_id: number;
  client_name?: string | null;
  client_phone?: string | null;
  listing_id: number;
  listing_title?: string | null;
  listing_type?: ListingType | null;
  agent_id: number | null;
  agent_name?: string | null;
  start_date: string | null;
  end_date: string | null;
  nights?: number | null;
  total: number;
  paid?: number;
  balance?: number;
  payment_plan: string | null;
  status: ReservationStatus;
  notes: string | null;
  created_at: string;
}

export interface Payment {
  id: number;
  reservation_id: number;
  client_id: number | null;
  reservation_ref?: string | null;
  listing_title?: string | null;
  listing_type?: ListingType | null;
  client_name?: string | null;
  recorded_by_name?: string | null;
  amount: number;
  method: PaymentMethod | string;
  purpose: string | null;
  status: string;
  reference: string | null;
  paid_date: string;
  recorded_by: number | null;
  notes: string | null;
  created_at: string;
}

export interface Notification {
  id: number;
  staff_id: number | null;
  type: string;
  message: string;
  read: boolean;
  link: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface Project {
  id: number;
  kind: 'land_project' | 'portfolio';
  name: string;
  area: string;
  summary: string;
  description: string;
  plot_size: string | null;
  price: string | null;
  payment_terms: string | null;
  features: string[] | null;
  image: string | null;
  map_link: string | null;
  status: string;
  sort: number;
}

export interface FleetAlert {
  listing_id: number;
  title: string;
  level: 'red' | 'amber';
  reason: string;
  due: string | null;
}

export interface Overview {
  role: Role;
  kpis: {
    active_listings: number;
    pending_approvals: number;
    new_enquiries: number;
    clients: number;
    upcoming_viewings: number;
    reserved_value: number;
    collected: number;
    outstanding: number;
  };
  today: Reservation[];
  alerts: FleetAlert[];
  data_gaps: { id: number; title: string; missing: string[] }[];
  overdue: Reservation[];
  income: { month: string; type: ListingType; total: number }[];
  agents: { id: number; name: string; listings: number; clients: number; reservations: number; collected: number }[];
  activity: AuditEntry[];
}
