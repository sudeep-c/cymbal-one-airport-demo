export interface CardInfo {
  name: string;
  variant: string;
  masked_number: string;
  earn_rate_pct: number;
  lounge_quota_total: number;
  lounge_quota_remaining: number;
  pranaam_vouchers_remaining: number;
  porter_vouchers_remaining: number;
  valet_vouchers_remaining: number;
  bnpl_limit_inr: number;
}

export interface Persona {
  id: 'rohan' | 'priya' | 'vikram';
  name: string;
  first_name: string;
  role: string;
  tier: 'Gold' | 'Silver' | 'Classic';
  tier_progress_pct: number;
  points_balance: number;
  points_value_inr: number;
  card: CardInfo;
  travelers: { name: string; type: string }[];
  avatar_initials: string;
  past_history?: {
    logged_in: boolean;
    trips_last_6m: number;
    usual_fnb: string;
    preferred_lane: string;
    whatsapp_opt_in: boolean;
    en_route_eta_mins: number;
    summary: string;
  };
}

export interface FlightInfo {
  flight_number: string;
  airline: string;
  origin: string;
  origin_city: string;
  destination: string;
  destination_city: string;
  airport_code: string;
  terminal: string;
  scheduled_departure: string;
  estimated_departure: string;
  boarding_time: string;
  gate: string;
  gate_walk_mins: number;
  status: 'ON_TIME' | 'DELAYED' | 'BOARDING_SOON';
  delay_mins: number;
  security_wait_mins: number;
  digiyatra_wait_mins: number;
  dwell_time_mins: number;
  journey_phase: string;
  baggage_belt: string;
  pnr: string;
}

export interface BookingPass {
  booking_id: string;
  service_type: 'lounge' | 'pranaam' | 'duty_free' | 'fnb' | 'valet' | 'cab';
  title: string;
  subtitle: string;
  slot: string;
  status: string;
  price_inr: number;
  covered_by: string;
  qr_code: string;
}

export interface CartItem {
  sku: string;
  name: string;
  price_inr: number;
  liters: number;
  qty: number;
  added_by: string;
  emoji: string;
}

export interface ProposalItem {
  action_type: string;
  title: string;
  subtitle: string;
  slot: string;
  price_inr: number;
  perk_savings_inr: number;
  badge: string;
  uses_card_perk?: boolean;
  guests?: number;
  selected?: boolean;
}

export interface Proposal {
  proposal_id: string;
  proposal_type: string;
  title: string;
  subtitle: string;
  status: 'PENDING_APPROVAL' | 'APPROVED';
  created_at: string;
  approved_at?: string;
  items: ProposalItem[];
  gross_inr: number;
  perks_savings_inr: number;
  points_burned: number;
  points_discount_inr: number;
  net_payable_inr: number;
  points_earned: number;
  payment_method: string;
  bnpl_eligible: boolean;
}

export interface ProactiveAlert {
  alert_id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  proposal_id: string | null;
  status: 'ACTIVE' | 'RESOLVED';
  timestamp: string;
}

export interface AdkTrace {
  id: string;
  timestamp: string;
  agent: string;
  event_type: string;
  summary: string;
  tool?: string | null;
  system?: string | null;
  policy: string;
  latency_ms?: number | null;
  details?: Record<string, unknown>;
}

export interface PerishableItem {
  item_id: string;
  name: string;
  outlet: string;
  stock: number;
  expiry_mins: number;
  status: 'NORMAL' | 'SURPLUS_EXPIRING' | 'LOW_SCARCITY';
  base_price_inr: number;
  offer_price_inr: number;
  discount_pct: number;
  emoji: string;
  diet: string;
}

export interface RetailStockItem {
  sku: string;
  name: string;
  category: string;
  stock: number;
  status: 'OUT_OF_STOCK' | 'BACK_IN_STOCK' | 'OVERSTOCK' | 'LOW_STOCK' | 'NORMAL';
  base_price_inr: number;
  offer_price_inr: number;
  discount_pct: number;
  emoji: string;
  wishlist_match: boolean;
}

export interface PersonalizedOffer {
  offer_id: string;
  category: string;
  headline: string;
  reason: string;
  price_inr: number;
  mrp_inr: number;
  discount_pct: number;
  proposal_id: string;
  timestamp: string;
}

export interface TerminalOpsState {
  east_lounge_occ_pct: number;
  east_lounge_wait_mins: number;
  west_lounge_occ_pct: number;
  west_lounge_walk_mins: number;
  fnb_throughput_delta_pct: number;
  fnb_backlog_mins: number;
  underutilized_outlets: string;
  sentiment_score: number;
  sentiment_label: 'POSITIVE' | 'NEGATIVE' | 'RECOVERED';
  sentiment_quotes: string[];
  playbook_status: 'IDLE' | 'ALERT_READY' | 'EXECUTED' | 'RECOVERED';
  diverted_flyers_count: number;
  vouchers_issued_count: number;
  last_playbook_action: string;
}

export interface WhatsAppMessage {
  id: string;
  sender: 'bot' | 'user';
  timestamp: string;
  text: string;
  quick_replies?: Array<{ id: string; label: string }>;
  qr_code?: string | null;
  qr_title?: string | null;
  wayfinder_poi_id?: string | null;
}

export interface WhatsAppState {
  unread_count: number;
  active_banner: {
    id: string;
    title: string;
    preview: string;
    timestamp: string;
  } | null;
  messages: WhatsAppMessage[];
}

export interface HealthResponse {
  status: string;
  project: string;
  location: string;
  text_model: string;
  live_voice_model: string;
  adc_valid: boolean;
  adc_message: string;
}

export interface EcosystemState {
  persona: Persona;
  flight: FlightInfo;
  bookings: BookingPass[];
  duty_free_cart: {
    cart_id: string;
    share_link: string;
    shared_with: string[];
    pickup_slot: string;
    items: CartItem[];
    customs_limit_inr: number;
    customs_limit_liters: number;
  };
  duty_free_summary: {
    total_inr: number;
    total_liters: number;
    within_customs_inr: boolean;
    within_customs_liters: boolean;
    item_count: number;
  };
  fnb_orders: Array<{
    order_id: string;
    outlet: string;
    item: string;
    delivery_target: string;
    eta: string;
    status: string;
    price_inr: number;
  }>;
  systems: {
    aodb: {
      status: string;
      last_signal: string;
      security_queue_status: string;
      active_alerts: string[];
    };
    lounge_one: {
      lounge_name: string;
      occupancy_pct: number;
      active_passes: Array<{ pass_id: string; guest: string; window: string; status: string }>;
      last_event: string;
    };
    pranaam_dispatch: {
      available_officers: number;
      active_dispatches: Array<{ dispatch_id: string; guest: string; officer: string; type: string; status: string }>;
      last_event: string;
    };
    duty_free_oms: {
      counter_status: string;
      reserved_orders: Array<{ order_id: string; item: string; pickup_slot: string; status: string }>;
      last_event: string;
    };
    fnb_kitchen: {
      active_orders: Array<{ order_id: string; item: string; gate: string; eta: string; status: string }>;
      gate_runners_online: number;
      last_event: string;
    };
    rewards_engine: {
      last_event: string;
      ledger: Array<{ time: string; label: string; points: string; type: string }>;
    };
  };
  proposals: Proposal[];
  proactive_alerts: ProactiveAlert[];
  traces: AdkTrace[];
  system_pulse: Record<string, string>;
  supply_chain: {
    perishables: PerishableItem[];
    retail_stock: RetailStockItem[];
    active_offers: PersonalizedOffer[];
  };
  terminal_ops: TerminalOpsState;
  whatsapp: WhatsAppState;
}

export interface DutyFreeCatalogItem {
  sku: string;
  name: string;
  category: string;
  brand: string;
  price_inr: number;
  mrp_inr: number;
  liters: number;
  terminal: string;
  counter: string;
  stock: number;
  image_emoji: string;
  accent: string;
}

export interface FnbCatalogItem {
  item_id: string;
  outlet: string;
  name: string;
  price_inr: number;
  prep_mins: number;
  gate_delivery_available: boolean;
  diet: string;
  emoji: string;
}

export interface CatalogResponse {
  duty_free: DutyFreeCatalogItem[];
  fnb: FnbCatalogItem[];
}

export interface WayfinderLink {
  poi_id: string;
  label: string;
  walk_mins: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
  imagePreview?: string;
  imageLabel?: string;
  proposalIds?: string[];
  wayfinderLink?: WayfinderLink | null;
}
