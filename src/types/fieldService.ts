export type BusinessType = 'condo' | 'appliance' | 'factory';

export type TicketStatusCode =
  | 'pending'
  | 'assigned'
  | 'en_route'
  | 'in_progress'
  | 'completed';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export type TechnicianStatus = 'available' | 'en_route' | 'working' | 'off_duty';

export type SourceChannel = 'web' | 'line_liff' | 'call_center';

export interface TicketStatusMeta {
  code: TicketStatusCode;
  label_th: string;
  sort_order: number;
  color_token: 'amber' | 'blue' | 'indigo' | 'orange' | 'emerald';
  description: string;
}

export interface Technician {
  id: string;
  name: string;
  phone: string;
  specialty: string;
  business_focus: BusinessType | 'all';
  current_status: TechnicianStatus;
  current_lat: number;
  current_lng: number;
  avatar_url?: string | null;
  line_user_id?: string | null;
  updated_at: string;
}

export interface RepairTicket {
  id: string;
  ticket_code: string;
  title: string;
  description: string;
  business_type: BusinessType;
  priority: TicketPriority;
  status_code: TicketStatusCode;
  technician_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_line_id?: string | null;
  location_label: string;
  lat: number;
  lng: number;
  scheduled_at: string;
  image_url?: string | null;
  source_channel: SourceChannel;
  created_at: string;
  updated_at: string;
}

export interface AppointmentNotification {
  id: string;
  ticket_id: string;
  target_audience: 'technician_app' | 'customer_line' | 'both';
  channel: 'push_app' | 'line_push' | 'both';
  message: string;
  scheduled_for: string;
  sent_at: string | null;
  delivery_status: 'queued' | 'sent' | 'failed';
}

export interface LineWebhookEvent {
  id: string;
  ticket_id: string | null;
  event_type: string;
  line_user_id: string;
  payload_summary: string;
  response_status: string;
  created_at: string;
}

export interface DashboardMetrics {
  totalTickets: number;
  pendingCount: number;
  activeFieldCount: number;
  completedCount: number;
  urgentCount: number;
  availableTechs: number;
  avgEtaMinutes: number;
}

export type DataSourceMode = 'supabase_live' | 'local_sandbox';
