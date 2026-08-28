export type NurtureStatus =
  | 'W1-Day1'
  | 'W1-Day3'
  | 'W1-Day7'
  | 'W1-Day14'
  | 'SIGNED_UP'
  | 'OPTED_OUT'
  | 'NON_RESPONSIVE';

export type SourceTab = 'community' | 'employer' | 'website' | 'manual' | 'referral' | string;

export interface LeadActivity {
  type: 'system' | 'email' | 'note' | 'status_change' | 'import';
  text: string;
  desc?: string;
  date: string;
  metadata?: Record<string, any>;
}

export interface DPCLead {
  id: number;
  lead_ref_id: string; // e.g. L001
  source_tab: SourceTab;
  first_name: string;
  last_name?: string;
  sex?: string;
  city?: string;
  phone?: string;
  email?: string;
  how_they_found_us?: string;
  initial_contact_date?: string; // YYYY-MM-DD
  nurture_status: NurtureStatus;
  date_added?: string; // YYYY-MM-DD
  last_email_sent_at?: string; // ISO DateTime
  inquiry_type?: string;
  successful_contact: boolean;
  sm_team_member?: string;
  notes?: string;
  activities_json: LeadActivity[];
  extra_data: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ClientSMTPConfig {
  id?: number;
  client_id: string;
  clinic_name: string;
  from_address: string;
  host: string;
  port: number;
  username: string;
  password?: string; // Encrypted in DB
  use_ssl: boolean;
  is_active: boolean;
}

export interface EmailSendLog {
  id?: number;
  client_id: string;
  patient_reference_id: string;
  reminder_type: string;
  interval_day?: number;
  target_event_date: string;
  sent_at?: string;
  status: 'SUCCESS' | 'FAILED';
  error_message?: string;
}

export interface AutomationSchedule {
  job_key: string;
  run_at_time: string; // "09:00:00"
  time_zone: string; // "America/New_York"
  last_run_at?: string;
}

export interface LeadMetricsSnapshot {
  id?: number;
  snapshot_date: string; // YYYY-MM-DD
  total_leads: number;
  community_leads: number;
  employer_leads: number;
  signed_up_leads: number;
  created_at?: string;
}

export interface KPIMetrics {
  totalLeads: number;
  communityLeads: number;
  employerLeads: number;
  signedUpLeads: number;
  conversionRate: number;
  dayOverDay: {
    totalLeadsDelta: number;
    totalLeadsPercent: number;
    communityDelta: number;
    employerDelta: number;
    signedUpDelta: number;
  };
  stagesCount: Record<NurtureStatus, number>;
}
