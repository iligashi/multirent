export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  /** For display only: the most senior role across the user's companies ('none' without one). */
  role: 'customer' | 'staff' | 'manager' | 'owner' | 'driver' | 'none';
}

/** A company the signed-in staff member works in (GET /auth/staff/access). */
export interface StaffCompany {
  id: string;
  slug: string;
  name: string;
  status: 'trial' | 'active';
  role: 'owner' | 'manager' | 'staff' | 'driver';
  /** The only branches they work in (ADR 18 in nexorarent-api); null for the whole company. */
  branch_ids?: string[] | null;
  /** What their roles allow here; the API still checks every request. */
  permissions?: string[];
}

export interface StaffAccess {
  companies: StaffCompany[];
  platform: { roles: string[]; permissions: string[] };
}

/** A company as the platform area lists it (GET /platform/companies). */
/** One row of the platform audit log (ADR 9 in nexorarent-api). */
export interface PlatformRoleGrant {
  role_key: string;
  granted_at: string;
  /** Null when the role came from the grant-platform-owner command or the granter is gone. */
  granted_by_email: string | null;
}

/** One brand of the company and its own prices for a car (null: sells at the car's prices). */
export interface BrandCarPrice {
  brand_id: string;
  brand_slug: string;
  brand_name: string;
  brand_status: 'active' | 'inactive';
  price_per_day: number | null;
  price_per_week: number | null;
  updated_at: string | null;
}

export interface CarBrandPrices {
  car: { id: string; price_per_day: number; price_per_week: number | null };
  brands: BrandCarPrice[];
}

export interface PlatformStaffMember {
  user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  mfa_enabled: boolean;
  roles: PlatformRoleGrant[];
}

export interface PlatformRoleInfo {
  key: string;
  permissions: string[];
}

export interface PlatformAuditEvent {
  id: number;
  created_at: string;
  action: string;
  /** Null for the command line, or a deleted user. */
  actor: { id: string; email: string; name: string | null } | null;
  tenant: { id: string; slug: string; name: string } | null;
  target_id: string | null;
  support_session_id: string | null;
  request_id: string | null;
  method: string | null;
  path: string | null;
  status_code: number | null;
  reason: string | null;
  change_summary: unknown;
}

export interface PlatformAuditFilters {
  actions: string[];
  actors: { id: string; email: string; name: string | null }[];
}

export interface PlatformCompany {
  id: string;
  slug: string;
  name: string;
  status: 'provisioning' | 'trial' | 'active' | 'suspended' | 'closed';
  created_at: string;
  brands: { id: string; slug: string; name: string; status: string }[];
  domains: string[];
  owners: string[];
  pending_owner_invitation: { email: string; expires_at: string } | null;
}

/** MultiRent's subscription billing of a company (ADR 21 in nexorarent-api). */
export type BillingStandingValue = 'ok' | 'grace' | 'bookings_paused';

export interface BillingInvoice {
  id: string;
  number: string;
  period_start: string;
  period_end: string;
  branch_count: number;
  base_price_cents: number;
  branch_price_cents: number;
  total_cents: number;
  currency: string;
  status: 'paid' | 'failed';
  failure_reason: string | null;
  created_at: string;
}

export interface BillingOverview {
  billing_on: boolean;
  provider: string | null;
  /** False for the demo provider: no real money moves. */
  live: boolean;
  test_cards: ('approve' | 'decline')[];
  /** False for someone who may only see billing (billing.view, ADR 24): no card, no changes. */
  can_manage: boolean;
  plan: { name: string; currency: string; base_price_cents: number; branch_price_cents: number };
  subscription: {
    status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'complimentary';
    trial_ends_at: string | null;
    current_period_start: string | null;
    current_period_end: string | null;
    past_due_since: string | null;
    cancel_at_period_end: boolean;
    card_label: string | null;
  };
  standing: { value: BillingStandingValue; grace_days_left: number | null; may_suspend: boolean };
  active_branches: number;
  next_charge_cents: number;
  next_charge_at: string | null;
  invoices: BillingInvoice[];
}

export interface OwnerInvitation {
  email: string;
  token: string;
  expires_at: string;
}

/** A platform support session as the platform user who opened it sees it (ADR 9 in nexorarent-api). */
/** The signed-in staff user's two-factor sign-in (ADR 10 in nexorarent-api). */
export interface StaffMfaStatus {
  enabled: boolean;
  recovery_codes_left: number;
  /** Whether the server has a key to protect secrets; without it nothing can be set up. */
  available: boolean;
  /** Whether this session began with a code: the platform area needs it. */
  signed_in_with_mfa: boolean;
}

export interface SupportSession {
  id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_slug: string;
  mode: 'read' | 'write';
  reason: string;
  ticket_ref: string | null;
  started_at: string;
  expires_at: string;
  ended_at: string | null;
}

/** A support session as the company sees it (GET /admin/support-sessions). */
export interface CompanySupportSession {
  id: string;
  actor_email: string | null;
  actor_name: string | null;
  mode: 'read' | 'write';
  reason: string;
  ticket_ref: string | null;
  started_at: string;
  expires_at: string;
  ended_at: string | null;
  request_count: number;
}

export interface Car {
  id: string;
  brand: string;
  model: string;
  year: number;
  slug: string;
  category: CarCategory;
  fuel: FuelType;
  transmission: TransmissionType;
  seats: number;
  doors: number;
  horsepower: number;
  engine_cc: number;
  color: string;
  mileage: number;
  price_per_day: number;
  price_per_week: number | null;
  deposit: number;
  description: string;
  features: string[];
  is_available: boolean;
  is_featured: boolean;
  /** The branch the car belongs to (ADR 16 in nexorarent-api); null when none. */
  home_branch_id?: string | null;
  image?: string;
  images?: CarImage[];
  reviews?: Review[];
  avg_rating: number;
  review_count: number;
}

export interface CarImage {
  id: string;
  url: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
}

/** A place the company rents from: a booking's pick-up and return point (ADR 14 in nexorarent-api). */
export interface Branch {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  is_active: boolean;
}

/** A storefront brand of the company and the branches it offers; empty means every branch (ADR 16). */
/** A member of the company's staff (ADR 17 in nexorarent-api). Removed members are not listed; a removal answers with one. */
export interface StaffMember {
  membership_id: string;
  user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  status: 'active' | 'suspended' | 'removed';
  roles: string[];
  /** The branches they are limited to; empty for the whole company. */
  branch_ids: string[];
  is_you: boolean;
}

/** An open staff invitation; its link was shown once, when it was made. */
export interface StaffInvitation {
  id: string;
  email: string;
  role_key: string;
  expires_at: string;
  /** The branches whoever accepts is limited to; empty for the whole company. */
  branch_ids: string[];
}

export interface CompanyStaff {
  members: StaffMember[];
  invitations: StaffInvitation[];
  assignable_roles: string[];
  manages_owners: boolean;
  /** Only on a branch manager's team (ADR 23 in nexorarent-api): the branches they manage. */
  branch_ids?: string[];
}

export interface CompanyBrand {
  id: string;
  slug: string;
  name: string;
  status: 'active' | 'inactive';
  branch_ids: string[];
}

export interface Extra {
  id: string;
  name: string;
  description: string;
  price_per_day: number;
  icon: string;
}

export interface Reservation {
  id: string;
  reservation_no: string;
  user_id: string | null;
  car_id: string;
  pickup_location: string;
  dropoff_location: string;
  pickup_date: string;
  dropoff_date: string;
  status: ReservationStatus;
  /** When an unanswered pending booking stops holding its car (UTC); null otherwise. */
  hold_expires_at?: string | null;
  total_days: number;
  daily_rate: number;
  extras_total: number;
  discount: number;
  total_price: number;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  notes: string | null;
  admin_notes: string | null;
  created_at: string;
  brand?: string;
  model?: string;
  slug?: string;
  car_image?: string;
  pickup_location_name?: string;
  dropoff_location_name?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  extras?: ReservationExtra[];
}

export interface ReservationExtra {
  id: string;
  extra_id: string;
  name: string;
  icon: string;
  quantity: number;
  price: number;
}

export interface Review {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  first_name: string;
  last_name: string;
  created_at: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  cover_image: string | null;
  author_name: string;
  is_published: boolean;
  published_at: string;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

// === EXPENSE TRACKING ===
export interface CarExpense {
  id: string;
  car_id: string;
  category: ExpenseCategory;
  description: string | null;
  amount: number;
  expense_date: string;
  vendor: string | null;
  created_by: string | null;
  created_at: string;
  car_brand?: string;
  car_model?: string;
}

export type ExpenseCategory = 'insurance' | 'repair' | 'fuel' | 'tire' | 'wash' | 'parking' | 'tax' | 'registration' | 'other';

// === MAINTENANCE SCHEDULER ===
export interface MaintenanceType {
  id: string;
  name: string;
  description: string | null;
  interval_km: number | null;
  interval_days: number | null;
  estimated_cost: number | null;
  is_active: boolean;
}

export interface MaintenanceRecord {
  id: string;
  car_id: string;
  maintenance_type_id: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'overdue';
  scheduled_date: string | null;
  completed_date: string | null;
  mileage_at_service: number | null;
  next_due_mileage: number | null;
  next_due_date: string | null;
  cost: number | null;
  vendor: string | null;
  notes: string | null;
  created_at: string;
  type_name?: string;
  car_brand?: string;
  car_model?: string;
}

// === DYNAMIC PRICING ===
export interface PricingRule {
  id: string;
  name: string;
  type: 'demand' | 'advance_booking' | 'duration' | 'last_minute' | 'event';
  car_id: string | null;
  category: string | null;
  multiplier: number;
  conditions: Record<string, number>;
  priority: number;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
}

// === LOYALTY PROGRAM ===
export interface LoyaltyAccount {
  id: string;
  user_id: string;
  points_balance: number;
  lifetime_points: number;
  tier: LoyaltyTier;
  created_at: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

export interface LoyaltyTransaction {
  id: string;
  account_id: string;
  reservation_id: string | null;
  type: 'earn' | 'redeem' | 'bonus' | 'expire' | 'adjust';
  points: number;
  description: string | null;
  created_at: string;
}

export interface LoyaltyReward {
  id: string;
  name: string;
  description: string | null;
  type: 'discount_percent' | 'discount_fixed' | 'free_day' | 'upgrade' | 'free_extra';
  value: number;
  points_cost: number;
  is_active: boolean;
  min_tier: LoyaltyTier;
}

export type LoyaltyTier = 'bronze' | 'silver' | 'gold' | 'platinum';

// === NOTIFICATIONS ===
export interface NotificationTemplate {
  id: string;
  type: string;
  channel: 'whatsapp' | 'email' | 'sms';
  template_name: string;
  template_body: string;
  is_active: boolean;
}

export interface NotificationLog {
  id: string;
  reservation_id: string | null;
  user_id: string | null;
  type: string;
  channel: string;
  recipient: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'read';
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
  customer_name?: string;
  reservation_no?: string;
}

// === DELIVERY TRACKING ===
export interface DeliveryAssignment {
  id: string;
  reservation_id: string;
  driver_id: string;
  type: 'delivery' | 'return_pickup';
  status: 'assigned' | 'en_route' | 'arrived' | 'completed' | 'cancelled';
  pickup_lat: number | null;
  pickup_lng: number | null;
  destination_lat: number | null;
  destination_lng: number | null;
  destination_address: string | null;
  started_at: string | null;
  completed_at: string | null;
  estimated_arrival: string | null;
  notes: string | null;
  created_at: string;
  driver_name?: string;
  driver_phone?: string;
  reservation_no?: string;
  customer_name?: string;
  car_name?: string;
}

export interface DriverLocation {
  lat: number;
  lng: number;
  speed: number | null;
  heading: number | null;
  recorded_at: string;
}

export type CarCategory = 'economy' | 'compact' | 'sedan' | 'suv' | 'luxury' | 'van' | 'sports';
export type FuelType = 'petrol' | 'diesel' | 'hybrid' | 'electric';
export type TransmissionType = 'manual' | 'automatic';
export type ReservationStatus = 'pending' | 'confirmed' | 'active' | 'completed' | 'cancelled' | 'rejected' | 'expired';

/** One driver of a rental and the result of their pick-up check (ADR 12). Personal fields are null once removed. */
export interface RentalDriver {
  id: string;
  reservation_id: string;
  is_primary: boolean;
  full_name: string | null;
  date_of_birth: string | null;
  licence_number: string | null;
  licence_country: string | null;
  licence_categories: string | null;
  licence_issued_on: string | null;
  licence_expires_on: string | null;
  id_document_type: 'kosovo_id' | 'passport' | null;
  id_document_number: string | null;
  id_document_expires_on: string | null;
  check_result: 'passed' | 'failed';
  check_failures: string[];
  checked_by: string | null;
  checked_by_email: string | null;
  checked_at: string;
  retention_hold: boolean;
  purged_at: string | null;
}

export interface RentalDriverList {
  reservation_id: string;
  reservation_status: ReservationStatus;
  ready_for_pickup: boolean;
  pickup_problems: string[];
  drivers: RentalDriver[];
}

export type DocumentScanKind = 'licence_front' | 'licence_back' | 'id_front' | 'id_back' | 'passport';

/** A photo of a driver's document (ADR 15 in nexorarent-api); the bytes come only from the file route. */
export interface DocumentScan {
  id: string;
  driver_id: string;
  kind: DocumentScanKind;
  byte_size: number;
  uploaded_by: string | null;
  uploaded_by_email: string | null;
  created_at: string;
}

export interface DocumentScanList {
  enabled: boolean;
  scans: DocumentScan[];
}
