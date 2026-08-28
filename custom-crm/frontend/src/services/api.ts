import {
  DPCLead,
  KPIMetrics,
  ClientSMTPConfig,
  AutomationSchedule,
  ImportInspectionResult,
} from '../types';

const API_BASE = '/api';

export async function fetchLeads(params?: {
  search?: string;
  status?: string;
  source?: string;
  sort_by?: string;
  sort_dir?: string;
}): Promise<DPCLead[]> {
  const query = new URLSearchParams();
  if (params?.search) query.append('search', params.search);
  if (params?.status) query.append('status', params.status);
  if (params?.source) query.append('source', params.source);
  if (params?.sort_by) query.append('sort_by', params.sort_by);
  if (params?.sort_dir) query.append('sort_dir', params.sort_dir);

  const res = await fetch(`${API_BASE}/leads?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to fetch leads' }));
    throw new Error(errorData.error || 'Failed to fetch leads');
  }
  return res.json();
}

export async function createLead(leadData: Partial<DPCLead>): Promise<DPCLead> {
  const res = await fetch(`${API_BASE}/leads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(leadData),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to create lead' }));
    throw new Error(errorData.error || 'Failed to create lead');
  }
  return res.json();
}

export async function updateLead(id: number | string, updates: Partial<DPCLead>): Promise<DPCLead> {
  const res = await fetch(`${API_BASE}/leads/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to update lead' }));
    throw new Error(errorData.error || 'Failed to update lead');
  }
  return res.json();
}

export async function deleteLead(id: number | string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/leads/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to delete lead' }));
    throw new Error(errorData.error || 'Failed to delete lead');
  }
  return res.json();
}

export async function sendLeadDripEmail(
  id: number | string,
  payload: { template_key?: string; custom_subject?: string; custom_body?: string }
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/leads/${id}/drip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({ success: false, message: 'Server error' }));
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Failed to send email');
  }
  return data;
}

export async function addLeadActivity(
  id: number | string,
  activity: { type?: string; text: string; desc?: string }
): Promise<any> {
  const res = await fetch(`${API_BASE}/leads/${id}/activities`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activity),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to add activity' }));
    throw new Error(err.error || 'Failed to add activity');
  }
  return res.json();
}

export async function fetchKPIMetrics(): Promise<KPIMetrics> {
  const res = await fetch(`${API_BASE}/metrics/kpi`);
  if (!res.ok) throw new Error('Failed to fetch KPI metrics');
  return res.json();
}

export async function fetchDripTemplates(): Promise<Record<string, { subject: string; body: string }>> {
  const res = await fetch(`${API_BASE}/drip-templates`);
  if (!res.ok) throw new Error('Failed to fetch drip templates');
  return res.json();
}

export async function inspectSpreadsheetFile(file: File, mapping?: Record<string, string>): Promise<ImportInspectionResult> {
  const formData = new FormData();
  formData.append('file', file);
  if (mapping) {
    formData.append('mapping', JSON.stringify(mapping));
  }

  const res = await fetch(`${API_BASE}/imports/inspect`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to inspect file' }));
    throw new Error(errorData.error || 'Failed to inspect spreadsheet');
  }
  return res.json();
}

export async function commitSpreadsheetImport(
  inspectionResult: ImportInspectionResult,
  skipDuplicates = true
): Promise<{ success: boolean; message: string; insertedCount: number; skippedCount: number }> {
  const res = await fetch(`${API_BASE}/imports/commit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      inspection_result: inspectionResult,
      skip_duplicates: skipDuplicates,
    }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to commit import' }));
    throw new Error(errorData.error || 'Failed to commit spreadsheet import');
  }
  return res.json();
}

export async function fetchSmtpConfig(): Promise<ClientSMTPConfig> {
  const res = await fetch(`${API_BASE}/smtp/config`);
  if (!res.ok) throw new Error('Failed to fetch SMTP configuration');
  return res.json();
}

export async function saveSmtpConfig(config: Partial<ClientSMTPConfig>): Promise<any> {
  const res = await fetch(`${API_BASE}/smtp/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to save SMTP configuration' }));
    throw new Error(errorData.error || 'Failed to save SMTP config');
  }
  return res.json();
}

export async function testSmtpConnection(): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/smtp/test`, { method: 'POST' });
  const data = await res.json().catch(() => ({ success: false, error: 'Server error' }));
  if (!res.ok) {
    throw new Error(data.error || 'SMTP Connection test failed');
  }
  return data;
}

export async function fetchAutomationSchedule(): Promise<AutomationSchedule> {
  const res = await fetch(`${API_BASE}/schedule`);
  if (!res.ok) throw new Error('Failed to fetch automation schedule');
  return res.json();
}

export async function updateAutomationSchedule(schedule: Partial<AutomationSchedule>): Promise<any> {
  const res = await fetch(`${API_BASE}/schedule`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(schedule),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Failed to update schedule' }));
    throw new Error(errorData.error || 'Failed to update schedule');
  }
  return res.json();
}

export async function runAutomationNow(): Promise<{ success: boolean; message: string; processedCount: number; sentCount: number }> {
  const res = await fetch(`${API_BASE}/schedule/run-now`, { method: 'POST' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Automation run failed' }));
    throw new Error(err.error || 'Failed to run automation');
  }
  return res.json();
}

export async function syncBigQueryAll(): Promise<{ success: boolean; message: string; totalCount: number }> {
  const res = await fetch(`${API_BASE}/bigquery/sync-all`, { method: 'POST' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'BigQuery sync failed' }));
    throw new Error(err.error || 'BigQuery synchronization failed');
  }
  return res.json();
}
