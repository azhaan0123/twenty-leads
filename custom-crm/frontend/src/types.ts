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
  type: 'system' | 'email' | 'note' | 'status_change' | 'import' | 'task';
  text: string;
  desc?: string;
  date: string;
  metadata?: Record<string, any>;
}

export interface DPCLead {
  id: number;
  lead_ref_id: string;
  source_tab: SourceTab;
  first_name: string;
  last_name?: string;
  sex?: string;
  city?: string;
  phone?: string;
  email?: string;
  how_they_found_us?: string;
  initial_contact_date?: string;
  nurture_status: NurtureStatus;
  date_added?: string;
  last_email_sent_at?: string;
  inquiry_type?: string;
  successful_contact: boolean;
  sm_team_member?: string;
  notes?: string;
  activities_json: LeadActivity[];
  extra_data: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface TaskItem {
  id: number;
  title: string;
  description?: string;
  due_date?: string;
  priority: TaskPriority;
  status: TaskStatus;
  lead_id?: number;
  lead_ref_id?: string;
  lead_name?: string;
  assigned_to?: string;
  created_at: string;
  updated_at: string;
}

export interface NoteItem {
  id: number;
  title: string;
  body: string;
  lead_id?: number;
  lead_ref_id?: string;
  lead_name?: string;
  author: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientSMTPConfig {
  client_id: string;
  clinic_name: string;
  from_address: string;
  host: string;
  port: number;
  username: string;
  password?: string;
  has_password?: boolean;
  use_ssl: boolean;
  is_active: boolean;
}

export interface AutomationSchedule {
  job_key: string;
  run_at_time: string;
  time_zone: string;
  last_run_at?: string;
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

export interface IngestionPreviewRow {
  rowNumber: number;
  leadRefId?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  city?: string;
  sex?: string;
  sourceTab: SourceTab;
  nurtureStatus: NurtureStatus;
  howTheyFoundUs?: string;
  notes?: string;
  extraData: Record<string, any>;
  isDuplicate?: boolean;
  duplicateReason?: string;
  validationErrors?: string[];
}

export interface ImportInspectionResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  detectedHeaders: string[];
  mappedFields: Record<string, string>;
  unmappedHeaders: string[];
  previewRows: IngestionPreviewRow[];
}
