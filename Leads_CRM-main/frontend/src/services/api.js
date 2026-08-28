/**
 * Backend API Client for Django email_outreach service endpoints
 */

const API_BASE = ''; // Uses Vite proxy rules (/internal/ and /api/)

/**
 * Unwraps DRF and backend JSON error structures into clean, human-readable sentences.
 * Handles strings, arrays, nested field objects, and {"error": "..."} payloads.
 */
export function formatApiError(rawError) {
  if (!rawError) return 'An unexpected error occurred.';
  if (typeof rawError === 'string') {
    const trimmed = rawError.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const parsed = JSON.parse(trimmed);
        return formatApiError(parsed);
      } catch (e) {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (Array.isArray(rawError)) {
    return rawError.map((item) => formatApiError(item)).join(' ');
  }
  if (typeof rawError === 'object') {
    if (rawError.error) return formatApiError(rawError.error);
    if (rawError.detail) return formatApiError(rawError.detail);

    const messages = [];
    for (const [field, val] of Object.entries(rawError)) {
      const fieldClean = field.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      const valStr = formatApiError(val);
      if (field === 'non_field_errors') {
        messages.push(valStr);
      } else {
        messages.push(`${fieldClean}: ${valStr}`);
      }
    }
    return messages.length > 0 ? messages.join(' ') : 'An unexpected validation error occurred.';
  }
  return String(rawError);
}

export async function saveSmtpConfig(smtpConfig) {
  try {
    const host =
      smtpConfig.platform === 'outlook' ? 'smtp.office365.com' :
      smtpConfig.platform === 'yahoo' ? 'smtp.mail.yahoo.com' :
      'smtp.gmail.com';

    const port = 587;
    const username = smtpConfig.senderEmail ? smtpConfig.senderEmail.trim() : '';
    // Strip spaces from App Passwords (e.g. "gbzi pbte ycdc rnaj" -> "gbzipbteycdcrnaj")
    const cleanedPassword = (smtpConfig.token || '').replace(/\s+/g, '');

    const response = await fetch(`${API_BASE}/internal/smtp/config/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: JSON.stringify({
        client_id: '00000000-0000-0000-0000-000000000001',
        from_address: username,
        host: host,
        port: port,
        username: username,
        password: cleanedPassword,
        clinic_name: smtpConfig.senderName || 'DPC Practice',
      }),
    });

    const text = await response.text();
    let data = {};
    try { data = JSON.parse(text); } catch (e) {}

    if (response.ok) {
      return { success: true, data };
    } else {
      return {
        success: false,
        error: data.error || data.detail || (typeof text === 'string' && text.length < 200 ? text : null) || `Backend HTTP ${response.status} Error`
      };
    }
  } catch (err) {
    console.warn('API Error (saving SMTP config):', err);
    return {
      success: false,
      error: `Network Error: ${err.message}. Ensure Django backend server is running.`
    };
  }
}

/**
 * Fetch saved SMTP display config from backend (no password returned).
 * Uses the GET /internal/smtp/config/?client_id=... endpoint.
 */
export async function fetchSmtpConfig() {
  try {
    const response = await fetch(
      `${API_BASE}/internal/smtp/config/?client_id=00000000-0000-0000-0000-000000000001`,
      {
        headers: {
          'Authorization': 'Bearer dev-internal-token',
          'X-Internal-Token': 'dev-internal-token',
        },
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    // Map backend fields to the shape App.jsx expects
    return {
      senderName: data.clinic_name || '',
      senderEmail: data.from_address || '',
      // platform inferred from host; password is NOT returned by the backend
      platform:
        (data.host || '').includes('office365') ? 'outlook' :
        (data.host || '').includes('yahoo') ? 'yahoo' : 'gmail',
      token: '', // never stored/returned; user re-enters when changing
    };
  } catch (err) {
    console.warn('API Error (fetching SMTP config):', err);
    return null;
  }
}



export async function fetchKPIMetrics() {
  try {
    const response = await fetch(`${API_BASE}/internal/metrics/kpis/`, {
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
    });
    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (err) {
    console.warn('API Error (fetching KPI metrics):', err);
    return null;
  }
}

export async function fetchAutomationSchedule() {
  try {
    const response = await fetch(`${API_BASE}/internal/automation-schedule/`, {
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
    });
    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (err) {
    console.warn('API Error (fetching automation schedule):', err);
    return null;
  }
}

export async function updateAutomationSchedule(runAtTime, timeZone) {
  try {
    const response = await fetch(`${API_BASE}/internal/automation-schedule/`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: JSON.stringify({ run_at_time: runAtTime, time_zone: timeZone }),
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const text = await response.text();
    return { success: false, error: formatApiError(text) };
  } catch (err) {
    console.warn('API Error (updating automation schedule):', err);
    return { success: false, error: err.message };
  }
}

/**
 * "Send All" manual trigger — runs the same due-lead logic as the scheduled
 * job immediately (still respecting each lead's 2/4/7-day stage gaps).
 */
export async function runAutomationNow() {
  try {
    const response = await fetch(`${API_BASE}/internal/automation-schedule/run-now/`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const text = await response.text();
    return { success: false, error: formatApiError(text) };
  } catch (err) {
    console.warn('API Error (running automation now):', err);
    return { success: false, error: err.message };
  }
}

export async function fetchLeads() {
  try {
    const response = await fetch(`${API_BASE}/api/leads/`, {
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      }
    });
    if (response.ok) {
      return await response.json();
    }
    return [];
  } catch (err) {
    console.warn('API Error (fetching leads):', err);
    return [];
  }
}

export async function createLead(leadData) {
  try {
    const response = await fetch(`${API_BASE}/api/leads/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: JSON.stringify(leadData)
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const text = await response.text();
    return { success: false, error: formatApiError(text) };
  } catch (err) {
    console.warn('API Error (creating lead):', err);
    return { success: false, error: err.message };
  }
}

export async function updateLead(id, leadData) {
  try {
    const response = await fetch(`${API_BASE}/api/leads/${id}/`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: JSON.stringify(leadData)
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const text = await response.text();
    return { success: false, error: formatApiError(text) };
  } catch (err) {
    console.warn('API Error (updating lead):', err);
    return { success: false, error: err.message };
  }
}

export async function deleteLead(id) {
  try {
    const response = await fetch(`${API_BASE}/api/leads/${id}/`, {
      method: 'DELETE',
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      }
    });
    return response.ok;
  } catch (err) {
    console.warn('API Error (deleting lead):', err);
    return false;
  }
}

export async function importLeadsCSV(file, mergeIntoNotes = false, inspectOnly = false) {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (mergeIntoNotes) {
      formData.append('merge_extra_into_notes', 'true');
    }
    if (inspectOnly) {
      formData.append('inspect_only', 'true');
    }
    const response = await fetch(`${API_BASE}/api/leads/import/`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: formData
    });
    const text = await response.text();
    let data = {};
    try { data = JSON.parse(text); } catch (e) {}
    if (response.ok) {
      return { success: true, data };
    }
    return { success: false, error: formatApiError(data.error || text) };
  } catch (err) {
    console.warn('API Error (importing CSV):', err);
    return { success: false, error: err.message };
  }
}

export async function sendLeadDripEmail(id, templateName, attachments = [], customSubject = null, customBody = null) {
  try {
    const formData = new FormData();
    formData.append('template_name', templateName);
    if (templateName === 'custom') {
      formData.append('subject', customSubject || '');
      formData.append('body', customBody || '');
    }
    for (const file of attachments) {
      formData.append('attachments', file);
    }

    const response = await fetch(`${API_BASE}/api/leads/${id}/send-drip/`, {
      method: 'POST',
      headers: {
        // No Content-Type here — the browser sets the multipart boundary itself.
        'Authorization': 'Bearer dev-internal-token',
        'X-Internal-Token': 'dev-internal-token',
      },
      body: formData
    });
    const text = await response.text();
    let data = {};
    try { data = JSON.parse(text); } catch (e) {}
    if (response.ok) {
      return { success: true, data };
    }
    return { success: false, error: formatApiError(data.error || text) };
  } catch (err) {
    console.warn('API Error (sending drip email):', err);
    return { success: false, error: err.message };
  }
}

