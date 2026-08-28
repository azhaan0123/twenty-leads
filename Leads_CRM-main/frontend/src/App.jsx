import { useState, useEffect, useRef } from 'react'
import './App.css'
import smartypantsLogo from './assets/smartypants.png'
import {
  saveSmtpConfig,
  fetchSmtpConfig,
  fetchKPIMetrics,
  fetchAutomationSchedule,
  updateAutomationSchedule,
  runAutomationNow,
  fetchLeads,
  createLead,
  updateLead,
  deleteLead,
  importLeadsCSV,
  sendLeadDripEmail
} from './services/api'
import { DRIP_TEMPLATES } from './data/dripTemplates'
import {
  Users,
  Building2,
  CheckCircle2,
  Search,
  Plus,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  FileSpreadsheet,
  Edit2,
  Mail,
  Send,
  Save,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  Home,
  UserCheck,
  Clock,
  TrendingDown,
  Minus,
  Paperclip,
  X,
  Settings,
  Palette,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  SlidersHorizontal
} from 'lucide-react'

// Mirrors the backend's US_TIMEZONE_CHOICES in email_outreach/models.py —
// keep these two in sync if the list of offered timezones ever changes.
const US_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern (New York, Virginia)' },
  { value: 'America/Chicago', label: 'Central (Chicago)' },
  { value: 'America/Denver', label: 'Mountain (Denver)' },
  { value: 'America/Phoenix', label: 'Mountain, no DST (Phoenix)' },
  { value: 'America/Los_Angeles', label: 'Pacific (Los Angeles)' },
  { value: 'America/Anchorage', label: 'Alaska (Anchorage)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (Honolulu)' },
]

const THEME_STORAGE_KEY = 'hc_primary_theme_color';
const DEFAULT_BRAND_COLOR = '#e61952';

const PRESET_COLORS = [
  { name: 'Navy Blue', hex: '#223e65' },
  { name: 'Berry Rose', hex: '#e61952' },
  { name: 'Royal Indigo', hex: '#4f46e5' },
  { name: 'Emerald Forest', hex: '#059669' },
  { name: 'Teal Cyan', hex: '#0891b2' },
  { name: 'Amber Orange', hex: '#ea580c' },
  { name: 'Deep Violet', hex: '#7c3aed' },
  { name: 'Slate Gray', hex: '#475569' }
];

// Helper to convert hex to hover/subtle/border shades
function hexToRgba(hex, alpha) {
  const cleanHex = hex.replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function adjustBrightness(hex, percent) {
  const cleanHex = hex.replace('#', '');
  let r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  let g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  let b = parseInt(cleanHex.substring(4, 6), 16) || 0;

  r = Math.min(255, Math.max(0, Math.round(r * (1 + percent / 100))));
  g = Math.min(255, Math.max(0, Math.round(g * (1 + percent / 100))));
  b = Math.min(255, Math.max(0, Math.round(b * (1 + percent / 100))));

  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function applyThemeColor(hex) {
  if (!hex) return;
  const root = document.documentElement;
  root.style.setProperty('--hc-brand', hex);
  root.style.setProperty('--hc-brand-hover', adjustBrightness(hex, -15));
  root.style.setProperty('--hc-brand-subtle', hexToRgba(hex, 0.08));
  root.style.setProperty('--hc-brand-border', hexToRgba(hex, 0.4));
}

function CustomSelect({ value, onChange, options, style, triggerStyle, menuStyle }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find(o => o.value === value) || options[0];

  return (
    <div className="custom-select-wrap" ref={dropdownRef} style={style}>
      <button
        className="custom-select-trigger"
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        style={triggerStyle}
      >
        <span>{selectedOption ? selectedOption.label : ''}</span>
        <svg className={`custom-select-caret ${isOpen ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {isOpen && (
        <div className="custom-select-menu" style={menuStyle}>
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              className={`custom-select-option ${value === opt.value ? 'selected' : ''}`}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Leads data state loaded from Django API
  const [leads, setLeads] = useState([]);

  useEffect(() => {
    async function loadData() {
      const data = await fetchLeads();
      const mapped = data.map((l) => ({
        ...l,
        name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
        type: l.source_tab || 'community',
        activities: l.activities_json || []
      }));
      setLeads(mapped);
    }
    loadData();
  }, []);

  // KPI trend data — real day-over-day % change vs. last night's snapshot.
  // Live counts (totalCount, communityCount, etc. below) come from `leads`
  // directly so they stay instantly reactive to add/edit/delete; this only
  // supplies the trend badge, which needs a server-side historical baseline.
  const [kpiMetrics, setKpiMetrics] = useState(null);

  useEffect(() => {
    fetchKPIMetrics().then((data) => {
      if (data) setKpiMetrics(data);
    });
  }, []);

  const renderKpiTrend = (metricKey) => {
    const m = kpiMetrics?.[metricKey];
    if (!m || m.trend === 'new') {
      return <span className="hc-kpi-trend flat" title="No prior-day snapshot yet"><Minus size={13} /> New</span>;
    }
    if (m.trend === 'up') {
      return <span className="hc-kpi-trend up" title="vs. last night's snapshot"><TrendingUp size={13} /> +{m.change_pct}%</span>;
    }
    if (m.trend === 'down') {
      return <span className="hc-kpi-trend down" title="vs. last night's snapshot"><TrendingDown size={13} /> {m.change_pct}%</span>;
    }
    return <span className="hc-kpi-trend flat" title="vs. last night's snapshot"><Minus size={13} /> No change</span>;
  };

  // SMTP Settings — loaded from backend on mount; password is never stored in the browser.
  const [smtp, setSmtp] = useState({
    senderName: '',
    senderEmail: '',
    platform: 'gmail',
    token: '', // never persisted; user re-enters when changing credentials
  });

  // Automation Schedule state (fixed daily run time, timezone & last run timestamp)
  const [automationSchedule, setAutomationSchedule] = useState({ run_at_time: '09:00:00', time_zone: 'America/New_York', last_run_at: null });
  const [editingRunAtTime, setEditingRunAtTime] = useState('09:00');
  const [editingTimeZone, setEditingTimeZone] = useState('America/New_York');
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [isRunningNow, setIsRunningNow] = useState(false);

  useEffect(() => {
    fetchSmtpConfig().then((config) => {
      if (config) {
        setSmtp(config);
        setTempSmtp(config);
      }
    });
    fetchAutomationSchedule().then((sched) => {
      if (sched) {
        setAutomationSchedule(sched);
        setEditingRunAtTime((sched.run_at_time || '09:00:00').slice(0, 5));
        setEditingTimeZone(sched.time_zone || 'America/New_York');
      }
    });
  }, []);

  // "09:00:00" -> "9:00 AM", for friendly display
  const formatTimeOfDay = (timeStr) => {
    if (!timeStr) return '—';
    const [h, m] = timeStr.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  };

  const timeZoneLabel = (tz) => US_TIMEZONES.find((z) => z.value === tz)?.label || tz;

  const [tempSmtp, setTempSmtp] = useState(smtp);
  const [userPopoverOpen, setUserPopoverOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Sync tempSmtp whenever popover opens
  const toggleUserPopover = () => {
    if (!userPopoverOpen) {
      setTempSmtp(smtp);
      setShowPassword(false);
    }
    setUserPopoverOpen(!userPopoverOpen);
  };

  // Filtering / Searching state
  const [currentFilter, setCurrentFilter] = useState("all");
  const [currentStatus, setCurrentStatus] = useState("all");
  const [currentSearch, setCurrentSearch] = useState("");
  const [showDueOnly, setShowDueOnly] = useState(false);
  const [contactFilter, setContactFilter] = useState("all"); // 'all' | 'contacted' | 'not_contacted'
  const [dateAddedFilter, setDateAddedFilter] = useState("all"); // 'all' | 'today' | '7days' | '30days' | 'this_month'
  const [lastEmailFilter, setLastEmailFilter] = useState("all"); // 'all' | 'sent' | 'never' | '7days'

  // Sorting state
  const [sortBy, setSortBy] = useState("date_added"); // 'date_added' | 'last_email_sent_at' | 'successful_contact' | 'name' | 'type' | 'nurture_status'
  const [sortDirection, setSortDirection] = useState("desc"); // 'asc' | 'desc'

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  // Reset pagination on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [currentFilter, currentStatus, currentSearch, showDueOnly, contactFilter, dateAddedFilter, lastEmailFilter, sortBy, sortDirection]);

  // Modals & Side drawer states
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [editLeadId, setEditLeadId] = useState(null);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [composeLeadId, setComposeLeadId] = useState(null);

  // Modal form field states (new spreadsheet schema)
  const [nlFirstName, setNlFirstName] = useState("");
  const [nlLastName, setNlLastName] = useState("");
  const [nlEmail, setNlEmail] = useState("");
  const [nlPhone, setNlPhone] = useState("");
  const [nlSex, setNlSex] = useState("");
  const [nlCity, setNlCity] = useState("");
  const [nlType, setNlType] = useState("community");
  const [nlFound, setNlFound] = useState("");
  const [nlContactDate, setNlContactDate] = useState("");
  const [nlStage, setNlStage] = useState("W1-Day1");
  const [nlInquiryType, setNlInquiryType] = useState("");
  const [nlSuccessContact, setNlSuccessContact] = useState(false);
  const [nlSmMember, setNlSmMember] = useState("");
  const [nlNotes, setNlNotes] = useState("");
  const [nlLeadRefId, setNlLeadRefId] = useState("");
  const [formSubmittedAttempt, setFormSubmittedAttempt] = useState(false);

  // Detailed page view states (notes edit text)
  const [noteText, setNoteText] = useState("");

  const formatActivityDate = (date = new Date()) => {
    const day = date.getDate();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year}, ${hours}:${minutes}`;
  };

  // Update noteText local state when selectedLeadId changes
  useEffect(() => {
    if (selectedLeadId !== null) {
      const lead = leads.find((l) => l.id === selectedLeadId);
      setNoteText(lead?.notes || "");
    } else {
      setNoteText("");
    }
  }, [selectedLeadId, leads]);

  // Email composer form field states
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeTemplateKey, setComposeTemplateKey] = useState("W1-Day1");
  const [composeAttachments, setComposeAttachments] = useState([]);

  // Unmapped columns confirmation dialog modal state
  const [unmappedModal, setUnmappedModal] = useState({
    open: false,
    columns: [],
    file: null,
    totalRows: 0
  });

  // Theme State
  const [primaryColor, setPrimaryColor] = useState(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_BRAND_COLOR;
  });
  const [settingsPopoverOpen, setSettingsPopoverOpen] = useState(false);
  const settingsPopoverRef = useRef(null);

  // Apply theme color on mount and when changed
  useEffect(() => {
    applyThemeColor(primaryColor);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, primaryColor);
    } catch (err) {
      console.warn("Failed to persist theme color:", err);
    }
  }, [primaryColor]);

  const handleSelectThemeColor = (hex) => {
    setPrimaryColor(hex);
    showToast(`Primary theme color set to ${hex}`, "success", 2500);
  };

  const handleResetThemeColor = () => {
    setPrimaryColor(DEFAULT_BRAND_COLOR);
    showToast("Primary theme color reset to default", "success", 2500);
  };

  // Toast state supporting type: 'success' | 'error' | 'warning'
  const [toast, setToast] = useState({ message: "", type: "success", open: false });
  const toastTimerRef = useRef(null);
  const popoverRef = useRef(null);
  const fileInputRef = useRef(null);
  const statusDropdownRef = useRef(null);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  // Enhanced Show Toast helper with type support
  const showToast = (message, type = "success", duration = 3500) => {
    setToast({ message, type, open: true });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, open: false }));
    }, duration);
  };

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Delete confirmation modal state
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({
    open: false,
    leadId: null,
    leadName: '',
  });

  // Handle click outside SMTP popover, settings popover, and stage dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        userPopoverOpen &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target) &&
        !event.target.closest("#userChip") &&
        !event.target.closest("#automationChip")
      ) {
        setUserPopoverOpen(false);
      }
      if (
        settingsPopoverOpen &&
        settingsPopoverRef.current &&
        !settingsPopoverRef.current.contains(event.target) &&
        !event.target.closest("#settingsBtn")
      ) {
        setSettingsPopoverOpen(false);
      }
      if (
        statusDropdownOpen &&
        statusDropdownRef.current &&
        !statusDropdownRef.current.contains(event.target)
      ) {
        setStatusDropdownOpen(false);
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [userPopoverOpen, settingsPopoverOpen, statusDropdownOpen]);

  // Handle ESC key to close active overlay in sequence
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        if (deleteConfirmModal.open) {
          setDeleteConfirmModal({ open: false, leadId: null, leadName: '' });
        } else if (settingsPopoverOpen) {
          setSettingsPopoverOpen(false);
        } else if (userPopoverOpen) {
          setUserPopoverOpen(false);
        } else if (composeLeadId !== null) {
          handleCloseCompose();
        } else if (isLeadModalOpen) {
          handleCloseLeadModal();
        } else if (selectedLeadId !== null) {
          setSelectedLeadId(null);
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [deleteConfirmModal.open, settingsPopoverOpen, userPopoverOpen, composeLeadId, isLeadModalOpen, selectedLeadId]);

  // SMTP actions: Save locally immediately & sync in background
  const isSmtpConnected = !!(smtp.senderEmail && smtp.platform);

  const handleSaveSmtp = async (e) => {
    if (e) e.preventDefault();

    // Field Validation
    if (!tempSmtp.senderEmail.trim()) {
      showToast("Please enter a Sender Email address.", "error", 4000);
      return;
    }
    if (!tempSmtp.platform) {
      showToast("Please select an Email Platform (Gmail, Outlook, or Yahoo).", "error", 4000);
      return;
    }
    if (!tempSmtp.token.trim()) {
      showToast("Please enter your App Password or API key.", "error", 4000);
      return;
    }

    // Strip spaces from App Passwords (e.g. "gbzi pbte ycdc rnaj" -> "gbzipbteycdcrnaj")
    const cleanedToken = tempSmtp.token.replace(/\s+/g, '');
    const payloadSmtp = {
      ...tempSmtp,
      senderEmail: tempSmtp.senderEmail.trim(),
      token: cleanedToken,
    };

    // Update local display state immediately (token is intentionally blanked after save)
    setSmtp({ ...payloadSmtp, token: '' });
    setUserPopoverOpen(false);

    // Persist to backend; show result in toast
    const res = await saveSmtpConfig(payloadSmtp);
    if (res.success) {
      showToast("Email settings saved successfully", "success", 3000);
    } else {
      showToast(`Could not save email settings: ${res.error}`, "error", 5000);
    }
  };


  const handleCancelSmtp = () => {
    setTempSmtp(smtp);
    setUserPopoverOpen(false);
  };

  const handleSaveAutomationSchedule = async () => {
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!editingRunAtTime || !timeRegex.test(editingRunAtTime)) {
      showToast("Invalid run time. Please specify a valid time between 00:00 and 23:59.", "error", 4500);
      return;
    }
    setIsSavingSchedule(true);
    const res = await updateAutomationSchedule(editingRunAtTime, editingTimeZone);
    setIsSavingSchedule(false);
    if (res.success) {
      setAutomationSchedule(res.data);
      showToast(`Auto-drips will now run daily at ${formatTimeOfDay(res.data.run_at_time)} ${timeZoneLabel(res.data.time_zone)}`, "success", 4000);
    } else {
      showToast(`Failed to update automation schedule: ${res.error}`, "error", 4500);
    }
  };

  const handleRunAutomationNow = async () => {
    setIsRunningNow(true);
    showToast("Checking for due leads and sending...", "warning", 2500);
    const res = await runAutomationNow();
    setIsRunningNow(false);
    if (res.success) {
      const { sent, failed, flipped_to_non_responsive } = res.data;
      showToast(
        `Sent ${sent} due email(s)${failed ? `, ${failed} failed` : ''}${flipped_to_non_responsive ? `, ${flipped_to_non_responsive} marked Non Responsive` : ''}.`,
        failed ? "warning" : "success",
        5000
      );
      fetchLeads().then((data) => {
        const mapped = data.map((l) => ({
          ...l,
          name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
          type: l.source_tab || 'community',
          activities: l.activities_json || []
        }));
        setLeads(mapped);
      });
      fetchAutomationSchedule().then((sched) => {
        if (sched) setAutomationSchedule(sched);
      });
    } else {
      showToast(`Failed to run automation: ${res.error}`, "error", 5000);
    }
  };

  // CSV Spreadsheet Ingestion
  const handleCSVUploadTrigger = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    showToast("Inspecting spreadsheet...", "warning", 2500);

    // Dry-run inspection to check for extra unmapped columns
    importLeadsCSV(file, false, true).then((inspectRes) => {
      if (inspectRes.success && inspectRes.data.inspect) {
        const unmapped = inspectRes.data.unmapped_columns || [];
        if (unmapped.length > 0) {
          setUnmappedModal({
            open: true,
            columns: unmapped,
            file: file,
            totalRows: inspectRes.data.total_rows || 0
          });
        } else {
          executeImport(file, false);
        }
      } else {
        executeImport(file, false);
      }
    });
    event.target.value = '';
  };

  const executeImport = (file, mergeIntoNotes) => {
    showToast("Importing leads...", "warning", 3000);
    importLeadsCSV(file, mergeIntoNotes, false).then((res) => {
      if (res.success) {
        const detail = res.data.detail || "Leads successfully imported";
        if (detail.includes(" 0 leads")) {
          const debugInfo = res.data.debug;
          let columnsMsg = "";
          if (debugInfo && debugInfo.headers) {
            columnsMsg = "\nColumns found: " + debugInfo.headers.join(", ") + 
                         "\nFirst Name index: " + (debugInfo.mapped_indices?.first_name_idx !== -1 ? debugInfo.mapped_indices?.first_name_idx : "Not mapped");
          }
          showToast(`Spreadsheet loaded, but 0 leads were imported. Ensure your file has a 'First Name' or 'Name' column.${columnsMsg}`, "warning", 8000);
        } else {
          showToast(detail, "success", 4000);
        }
        fetchLeads().then((data) => {
          const mapped = data.map((l) => ({
            ...l,
            name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
            type: l.source_tab || 'community',
            activities: l.activities_json || []
          }));
          setLeads(mapped);
        });
      } else {
        showToast("Import failed: " + res.error, "error", 5000);
      }
    });
    setUnmappedModal({ open: false, columns: [], file: null, totalRows: 0 });
  };



  // Helper to generate the next monotonic Lead Reference ID (L001, L002, L003...)
  const generateNextLeadRefId = (currentLeads = []) => {
    let maxNum = 0;
    if (Array.isArray(currentLeads)) {
      for (const l of currentLeads) {
        if (!l) continue;
        const ref = String(l.lead_ref_id || '').trim();
        const match = ref.match(/^L(\d+)$/i);
        if (match) {
          const parsed = parseInt(match[1], 10);
          if (!isNaN(parsed) && parsed > maxNum) {
            maxNum = parsed;
          }
        }
      }
    }
    const nextNum = maxNum + 1;
    return `L${String(nextNum).padStart(3, '0')}`;
  };

  // Add / Edit Lead Modal actions with validation
  const handleOpenAddLead = () => {
    setEditLeadId(null);
    setNlFirstName("");
    setNlLastName("");
    setNlEmail("");
    setNlPhone("");
    setNlSex("");
    setNlCity("");
    setNlType("community");
    setNlFound("");
    setNlContactDate("");
    setNlStage("W1-Day1");
    setNlInquiryType("");
    setNlSuccessContact(false);
    setNlSmMember("");
    setNlNotes("");
    const nextRefId = generateNextLeadRefId(leads);
    setNlLeadRefId(nextRefId);
    setFormSubmittedAttempt(false);
    setIsLeadModalOpen(true);
  };

  const handleOpenEditLead = (id) => {
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    setEditLeadId(id);
    setNlFirstName(l.first_name || "");
    setNlLastName(l.last_name || "");
    setNlEmail(l.email || "");
    setNlPhone(l.phone || "");
    setNlSex(l.sex || "");
    setNlCity(l.city || "");
    setNlType(l.source_tab || "community");
    setNlFound(l.how_they_found_us || "");
    setNlContactDate(l.initial_contact_date || "");
    setNlStage(l.nurture_status || "W1-Day1");
    setNlInquiryType(l.inquiry_type || "");
    setNlSuccessContact(l.successful_contact || false);
    setNlSmMember(l.sm_team_member || "");
    setNlNotes(l.notes || "");
    setNlLeadRefId(l.lead_ref_id || "");
    setFormSubmittedAttempt(false);
    setIsLeadModalOpen(true);
  };

  const handleCloseLeadModal = () => {
    setIsLeadModalOpen(false);
    setEditLeadId(null);
    setFormSubmittedAttempt(false);
  };

  // Validation helpers
  const isNameValid = (name) => {
    if (!name || !name.trim()) return false;
    return /^[a-zA-Z\s]+$/.test(name.trim());
  };

  const isEmailValid = (email) => {
    if (!email || !email.trim()) return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  };

  const isPhoneValid = (phone) => {
    if (!phone || !phone.trim()) return false;
    const clean = phone.trim();
    const digitsOnly = clean.replace(/\D/g, '');
    const validChars = /^[0-9+\-().\s]+$/;
    return validChars.test(clean) && digitsOnly.length >= 7 && digitsOnly.length <= 10;
  };

  // Input event sanitizers
  const handleFirstNameChange = (e) => {
    const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
    setNlFirstName(val);
  };

  const handleLastNameChange = (e) => {
    const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
    setNlLastName(val);
  };

  const handlePhoneChange = (e) => {
    const val = e.target.value;
    const digits = val.replace(/\D/g, '');
    if (digits.length <= 10) {
      setNlPhone(val);
    }
  };

  const handleSaveLead = (e) => {
    if (e) e.preventDefault();
    setFormSubmittedAttempt(true);
    const firstTrimmed = nlFirstName.trim();
    if (!firstTrimmed) {
      showToast("First Name is required.", "error", 4000);
      return;
    }
    if (!isNameValid(firstTrimmed)) {
      showToast("First Name can only contain letters (no numbers, symbols, or emojis).", "error", 4500);
      return;
    }
    const lastTrimmed = nlLastName.trim();
    if (!lastTrimmed) {
      showToast("Last Name is required.", "error", 4000);
      return;
    }
    if (!isNameValid(lastTrimmed)) {
      showToast("Last Name can only contain letters (no numbers, symbols, or emojis).", "error", 4500);
      return;
    }
    if (!nlEmail.trim()) {
      showToast("Email is required.", "error", 4000);
      return;
    }
    if (!isEmailValid(nlEmail)) {
      showToast(`Invalid email format ("${nlEmail.trim()}"). Please enter a valid address (e.g. name@example.com).`, "error", 4500);
      return;
    }
    const phoneClean = nlPhone.trim();
    if (!phoneClean) {
      showToast("Phone is required.", "error", 4000);
      return;
    }
    if (!isPhoneValid(phoneClean)) {
      showToast("Invalid phone number. Please enter a valid phone number (maximum 10 digits).", "error", 4500);
      return;
    }
    if (!nlFound.trim()) {
      showToast("'How they found us' is required.", "error", 4000);
      return;
    }
    if (!nlContactDate) {
      showToast("Initial contact date is required.", "error", 4000);
      return;
    }

    const finalLeadRefId = nlLeadRefId.trim() || generateNextLeadRefId(leads);

    const payload = {
      first_name: firstTrimmed,
      last_name: lastTrimmed,
      source_tab: nlType,
      email: nlEmail.trim(),
      phone: phoneClean,
      sex: nlSex,
      city: nlCity,
      how_they_found_us: nlFound.trim(),
      initial_contact_date: nlContactDate || null,
      nurture_status: nlStage,
      inquiry_type: nlInquiryType.trim(),
      successful_contact: nlSuccessContact,
      sm_team_member: nlSmMember.trim(),
      notes: nlNotes.trim(),
      lead_ref_id: finalLeadRefId
    };

    if (editLeadId !== null) {
      updateLead(editLeadId, payload).then((res) => {
        if (res.success) {
          const l = res.data;
          setLeads((prev) =>
            prev.map((x) =>
              x.id === editLeadId
                ? {
                    ...l,
                    name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
                    type: l.source_tab || 'community',
                    activities: l.activities_json || []
                  }
                : x
            )
          );
          showToast("Lead updated successfully", "success");
          handleCloseLeadModal();
        } else {
          showToast("Failed to update lead: " + res.error, "error", 4500);
        }
      });
    } else {
      createLead(payload).then((res) => {
        if (res.success) {
          const l = res.data;
          setLeads((prev) => [
            {
              ...l,
              name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
              type: l.source_tab || 'community',
              activities: l.activities_json || []
            },
            ...prev
          ]);
          
          // Reset filters so the new lead is immediately visible
          if (currentFilter !== "all" && currentFilter !== nlType) setCurrentFilter("all");
          if (currentStatus !== "all" && currentStatus !== nlStage) setCurrentStatus("all");
          if (currentSearch) setCurrentSearch("");

          showToast("Lead added successfully", "success");
          handleCloseLeadModal();
        } else {
          showToast("Failed to add lead: " + res.error, "error", 4500);
        }
      });
    }
  };

  const handleOpenDeleteConfirm = () => {
    if (editLeadId === null) return;
    const leadToDelete = leads.find((x) => x.id === editLeadId);
    const leadName = leadToDelete ? `${leadToDelete.first_name || ''} ${leadToDelete.last_name || ''}`.trim() : 'this lead';
    setDeleteConfirmModal({
      open: true,
      leadId: editLeadId,
      leadName: leadName || 'this lead',
    });
  };

  const handleConfirmDeleteLead = () => {
    if (!deleteConfirmModal.leadId) return;
    const idToDelete = deleteConfirmModal.leadId;
    deleteLead(idToDelete).then((success) => {
      if (success) {
        setLeads((prev) => prev.filter((x) => x.id !== idToDelete));
        setDeleteConfirmModal({ open: false, leadId: null, leadName: '' });
        handleCloseLeadModal();
        if (selectedLeadId === idToDelete) {
          setSelectedLeadId(null);
        }
        showToast("Lead deleted successfully", "warning");
      } else {
        showToast("Failed to delete lead", "error");
      }
    });
  };

  // Detailed View Operations
  const handleSaveNotes = () => {
    if (selectedLeadId === null) return;
    updateLead(selectedLeadId, { notes: noteText }).then((res) => {
      if (res.success) {
        const l = res.data;
        setLeads((prev) =>
          prev.map((x) =>
            x.id === selectedLeadId
              ? {
                  ...l,
                  name: `${l.first_name || ''} ${l.last_name || ''}`.trim(),
                  type: l.source_tab || 'community',
                  activities: l.activities_json || []
                }
              : x
          )
        );
        showToast("Notes saved successfully", "success");
      } else {
        showToast("Failed to save notes: " + res.error, "error");
      }
    });
  };

  // Compose Email actions with Pop-up Validation Notifications & Draft Editing.
  // For a fixed template, the backend re-sends that template's own text server-side
  // (subject/body here are a preview, not what's transmitted). For 'custom', the
  // backend sends exactly the subject/body typed here.
  const applyTemplateToCompose = (lead, key) => {
    setComposeTemplateKey(key);
    const firstName = lead.first_name || (lead.name || "").split(" ")[0] || "there";
    const tmpl = DRIP_TEMPLATES[key];
    if (tmpl) {
      setComposeSubject(tmpl.subject);
      setComposeBody(tmpl.body.replace(/\{\{firstName\}\}/g, firstName));
    } else {
      const sender = smtp.senderName || "Dr. Alvarez";
      setComposeSubject("Welcome to Smartypants Medicine");
      setComposeBody(
        `Hi ${firstName},\n\nThank you for your interest in Smartypants Medicine. We'd love to tell you more about our Direct Primary Care membership.\n\nWould you be open to a quick 15-minute call this week to answer any questions?\n\nWarm regards,\n${sender}\nSmartypants Medicine`
      );
    }
  };

  const handleOpenCompose = (id, templateKey = null) => {
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    setComposeLeadId(id);
    setComposeTo(l.email || "");

    const keyToUse = (templateKey && DRIP_TEMPLATES[templateKey])
      ? templateKey
      : (DRIP_TEMPLATES[l.nurture_status] ? l.nurture_status : "W1-Day1");
    applyTemplateToCompose(l, keyToUse);
  };

  const handleSelectComposeTemplate = (key) => {
    if (composeLeadId === null) return;
    const l = leads.find((x) => x.id === composeLeadId);
    if (l) {
      applyTemplateToCompose(l, key);
    }
  };

  const handleCloseCompose = () => {
    setComposeLeadId(null);
    setComposeAttachments([]);
  };

  const handleAddComposeAttachments = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setComposeAttachments((prev) => [...prev, ...files]);
  };

  const handleRemoveComposeAttachment = (index) => {
    setComposeAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSendCompose = async () => {
    if (composeLeadId === null) return;

    // Validate SMTP credentials
    if (!smtp.senderEmail || !smtp.platform) {
      showToast("Email cannot be sent! SMTP credentials are not configured. Click your profile (top right) to set them up.", "error", 5000);
      return;
    }

    const toTrimmed = composeTo.trim();
    if (!toTrimmed) {
      showToast("Email cannot be sent! Recipient email address is missing.", "error", 4500);
      return;
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(toTrimmed)) {
      showToast(`Email cannot be sent! Invalid email format ("${toTrimmed}").`, "error", 4500);
      return;
    }

    if (composeTemplateKey === 'custom' && !composeSubject.trim()) {
      showToast("Please enter an email subject line.", "warning", 3500);
      return;
    }

    setIsSendingEmail(true);
    showToast(`Connecting & sending email to ${toTrimmed}...`, "warning", 3000);

    // For a fixed template, the backend re-sends that template's own text —
    // composeSubject/composeBody are a preview only. For 'custom', the backend
    // sends exactly what's typed here.
    const res = await sendLeadDripEmail(composeLeadId, composeTemplateKey, composeAttachments, composeSubject, composeBody);

    setIsSendingEmail(false);

    if (res.success) {
      const updated = res.data;
      setLeads((prev) =>
        prev.map((x) =>
          x.id === composeLeadId
            ? {
                ...updated,
                name: `${updated.first_name || ''} ${updated.last_name || ''}`.trim(),
                type: updated.source_tab || 'community',
                activities: updated.activities_json || []
              }
            : x
        )
      );

      handleCloseCompose();
      showToast("Email sent successfully to " + toTrimmed, "success", 4000);
    } else {
      showToast(`Delivery Failed: ${res.error}`, "error", 6500);
    }
  };

  const handleSendDrip = (leadId) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    if (!lead.email) {
      showToast("Lead does not have an email address configured.", "error", 4500);
      return;
    }

    handleOpenCompose(leadId, lead.nurture_status);
  };

  // Mirrors the backend's STAGE_GAP_DAYS in email_outreach/services/drip.py —
  // keep these two in sync if the drip cadence ever changes.
  const STAGE_GAP_DAYS = { 'W1-Day3': 2, 'W1-Day7': 4, 'W1-Day14': 7 };
  const TERMINAL_STATUSES = ['SIGNED_UP', 'OPTED_OUT', 'NON_RESPONSIVE'];

  const isLeadDue = (l) => {
    if (!l.email || TERMINAL_STATUSES.includes(l.nurture_status)) return false;
    const now = new Date();
    if (l.nurture_status === 'W1-Day1' && !l.last_email_sent_at) {
      if (!l.date_added) return false;
      return new Date(l.date_added) <= now;
    }
    const gapDays = STAGE_GAP_DAYS[l.nurture_status];
    if (!gapDays || !l.last_email_sent_at) return false;
    const dueAt = new Date(l.last_email_sent_at);
    dueAt.setDate(dueAt.getDate() + gapDays);
    return now >= dueAt;
  };

  // Date filtering helpers
  const isWithinDays = (dateStr, days) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= days;
  };

  const isToday = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  };

  const isThisMonth = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth()
    );
  };

  // Sorting comparator supporting date_added, last_email_sent_at, successful_contact, name, type, stage
  const sortLeads = (a, b) => {
    if (sortBy === "date_added") {
      const timeA = a.date_added ? new Date(a.date_added).getTime() : (sortDirection === "asc" ? Infinity : -Infinity);
      const timeB = b.date_added ? new Date(b.date_added).getTime() : (sortDirection === "asc" ? Infinity : -Infinity);
      return sortDirection === "asc" ? timeA - timeB : timeB - timeA;
    }

    if (sortBy === "last_email_sent_at") {
      const timeA = a.last_email_sent_at ? new Date(a.last_email_sent_at).getTime() : (sortDirection === "asc" ? Infinity : -Infinity);
      const timeB = b.last_email_sent_at ? new Date(b.last_email_sent_at).getTime() : (sortDirection === "asc" ? Infinity : -Infinity);
      return sortDirection === "asc" ? timeA - timeB : timeB - timeA;
    }

    if (sortBy === "successful_contact") {
      const valA = a.successful_contact ? 1 : 0;
      const valB = b.successful_contact ? 1 : 0;
      return sortDirection === "asc" ? valA - valB : valB - valA;
    }

    if (sortBy === "name") {
      const nameA = (a.name || `${a.first_name || ''} ${a.last_name || ''}`).trim().toLowerCase();
      const nameB = (b.name || `${b.first_name || ''} ${b.last_name || ''}`).trim().toLowerCase();
      return sortDirection === "asc" ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
    }

    if (sortBy === "type") {
      const strA = (a.type || a.source_tab || '').toLowerCase();
      const strB = (b.type || b.source_tab || '').toLowerCase();
      return sortDirection === "asc" ? strA.localeCompare(strB) : strB.localeCompare(strA);
    }

    if (sortBy === "nurture_status") {
      const strA = (a.nurture_status || '').toLowerCase();
      const strB = (b.nurture_status || '').toLowerCase();
      return sortDirection === "asc" ? strA.localeCompare(strB) : strB.localeCompare(strA);
    }

    return 0;
  };

  // Header Sort Toggle Handler
  const handleSort = (field) => {
    if (sortBy === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      if (field === "date_added" || field === "last_email_sent_at" || field === "successful_contact") {
        setSortDirection("desc");
      } else {
        setSortDirection("asc");
      }
    }
  };

  // Render Sort Icon Helper
  const renderSortIcon = (field) => {
    if (sortBy !== field) {
      return <ArrowUpDown size={13} className="th-sort-icon th-sort-neutral" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp size={13} className="th-sort-icon th-sort-active" />
    ) : (
      <ArrowDown size={13} className="th-sort-icon th-sort-active" />
    );
  };

  const isAnyFilterActive =
    currentFilter !== "all" ||
    currentStatus !== "all" ||
    showDueOnly ||
    currentSearch !== "" ||
    contactFilter !== "all" ||
    dateAddedFilter !== "all" ||
    lastEmailFilter !== "all" ||
    sortBy !== "date_added" ||
    sortDirection !== "desc";

  const handleClearAllFilters = () => {
    setCurrentFilter("all");
    setCurrentStatus("all");
    setShowDueOnly(false);
    setCurrentSearch("");
    setContactFilter("all");
    setDateAddedFilter("all");
    setLastEmailFilter("all");
    setSortBy("date_added");
    setSortDirection("desc");
  };

  // Dynamic filter application + sorting
  const filteredLeads = leads
    .filter((l) => {
      if (currentFilter !== "all" && l.type !== currentFilter) return false;
      if (currentStatus !== "all" && l.nurture_status !== currentStatus) return false;
      if (showDueOnly && !isLeadDue(l)) return false;

      // Successful contact filter
      if (contactFilter === "contacted" && !l.successful_contact) return false;
      if (contactFilter === "not_contacted" && l.successful_contact) return false;

      // Date added filter
      if (dateAddedFilter === "today" && !isToday(l.date_added)) return false;
      if (dateAddedFilter === "7days" && !isWithinDays(l.date_added, 7)) return false;
      if (dateAddedFilter === "30days" && !isWithinDays(l.date_added, 30)) return false;
      if (dateAddedFilter === "this_month" && !isThisMonth(l.date_added)) return false;

      // Last email sent filter
      if (lastEmailFilter === "sent" && !l.last_email_sent_at) return false;
      if (lastEmailFilter === "never" && l.last_email_sent_at) return false;
      if (lastEmailFilter === "7days" && !isWithinDays(l.last_email_sent_at, 7)) return false;

      if (currentSearch) {
        const query = currentSearch.toLowerCase();
        const haystack = [
          l.first_name, l.last_name, l.name, l.email, l.phone,
          l.lead_ref_id, l.city, l.how_they_found_us, l.inquiry_type, l.notes
        ].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort(sortLeads);

  const dueNowCount = leads.filter(isLeadDue).length;
  const totalFilteredCount = filteredLeads.length;
  const totalPages = Math.ceil(totalFilteredCount / rowsPerPage) || 1;
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedLeads = filteredLeads.slice(startIndex, startIndex + rowsPerPage);

  // KPI Calculations (based on all leads, not filtered)
  const totalCount = leads.length;
  const communityCount = leads.filter((l) => l.type === "community").length;
  const employerCount = leads.filter((l) => l.type === "employer").length;
  const signedUpCount = leads.filter((l) => l.nurture_status === "SIGNED_UP").length;

  // Selected Lead details (Side panel)
  const selectedLead = leads.find((l) => l.id === selectedLeadId);

  // Stage label helper
  const stageLabels = {
    'W1-Day1': 'Day 1: Welcome',
    'W1-Day3': 'Day 3: Time & Money',
    'W1-Day7': 'Day 7: Ready to Enroll',
    'W1-Day14': 'Day 14: Last Note',
    'SIGNED_UP': 'Signed Up',
    'OPTED_OUT': 'Opted Out',
    'NON_RESPONSIVE': 'Non Responsive'
  };

  // Stage badge class helper
  const getStageBadgeClass = (status) => {
    if (status === 'SIGNED_UP') return 'badge badge-signed-up';
    if (status === 'OPTED_OUT') return 'badge badge-opted-out';
    if (status === 'NON_RESPONSIVE') return 'badge badge-non-responsive';
    return 'badge badge-active-drip';
  };

  return (
    <div className="crm-app">
      {/* Hidden File Input for Spreadsheet Ingestion */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".csv, .xlsx, .xls"
        style={{ display: 'none' }}
      />

      {/* ═══════════════════════════════════════════════════════════
          1. STICKY HEADER BAR
          ═══════════════════════════════════════════════════════════ */}
      <header className="hc-header">
        <div className="hc-brand" title="Smartypants Medicine">
          <img src={smartypantsLogo} alt="Smartypants Medicine" className="hc-brand-logo" />
        </div>

        <div className="hc-header-right">
          <div
            className="hc-user-chip hc-automation-chip"
            id="automationChip"
            onClick={toggleUserPopover}
            title="Click to manage automation schedule"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleUserPopover(); } }}
          >
            <Clock size={14} />
            <span>Auto-drips: Daily at {formatTimeOfDay(automationSchedule.run_at_time)}</span>
          </div>

          <div className="user-wrap">
            <div className="hc-user-chip" id="userChip" onClick={toggleUserPopover}>
              <span>{smtp.senderName || "Dr. Alvarez"}</span>
              <div className="hc-avatar">
                {(smtp.senderName || "DA").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
              </div>
              <ChevronDown size={14} className="hc-caret" />
            </div>

            {/* SMTP Settings Popover */}
            <div ref={popoverRef} className={`user-popover ${userPopoverOpen ? "open" : ""}`}>
              <div className="popover-head">
                <h3>Email Settings</h3>
                <span className={`smtp-status ${isSmtpConnected ? "connected" : ""}`} id="smtpStatus">
                  <span className="dot"></span>
                  {isSmtpConnected ? "Connected" : "Not connected"}
                </span>
              </div>
              <div className="popover-sub">Configure SMTP credentials used to send lead emails.</div>

              <form onSubmit={handleSaveSmtp}>
                <div className="field">
                  <label>Sender name</label>
                  <input
                    id="smtp-sender-name"
                    type="text"
                    value={tempSmtp.senderName}
                    onChange={(e) => setTempSmtp({ ...tempSmtp, senderName: e.target.value })}
                    placeholder="e.g. Dr. Alvarez"
                  />
                </div>
                <div className="field">
                  <label>Sender email (From)</label>
                  <input
                    id="smtp-sender-email"
                    type="email"
                    value={tempSmtp.senderEmail}
                    onChange={(e) => setTempSmtp({ ...tempSmtp, senderEmail: e.target.value })}
                    placeholder="name@company.com"
                  />
                </div>
                <div className="field">
                  <label>Email platform</label>
                  <CustomSelect
                    value={tempSmtp.platform}
                    onChange={(val) => setTempSmtp({ ...tempSmtp, platform: val })}
                    options={[
                      { value: '', label: 'Select platform…' },
                      { value: 'gmail', label: 'Gmail / Google Workspace' },
                      { value: 'outlook', label: 'Outlook / Office 365' },
                      { value: 'yahoo', label: 'Yahoo Mail' }
                    ]}
                  />
                </div>

                <div className="field">
                  <label>App Password / API key</label>
                  <div className="password-field-wrap">
                    <input
                      id="smtp-token"
                      type={showPassword ? "text" : "password"}
                      value={tempSmtp.token}
                      onChange={(e) => setTempSmtp({ ...tempSmtp, token: e.target.value })}
                      placeholder="Paste App Password"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="toggle-pwd-btn"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? "Hide password" : "Show password"}
                      style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{showPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                </div>

                <div className="modal-actions" style={{ marginTop: "12px" }}>
                  <button type="button" className="btn" id="smtpCancel" onClick={handleCancelSmtp}>Close</button>
                  <button type="submit" className="btn btn-primary" id="smtpSave">Save</button>
                </div>
              </form>

              {/* Automation Schedule Section */}
              <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--hc-border)' }}>
                <div className="popover-head">
                  <h3>Drip Automation</h3>
                  <span className="badge badge-active-drip" style={{ fontSize: '11px' }}>
                    <Clock size={12} style={{ marginRight: '4px' }} />
                    Daily at {formatTimeOfDay(automationSchedule.run_at_time)}
                  </span>
                </div>
                <div className="popover-sub" style={{ marginBottom: '8px' }}>
                  {timeZoneLabel(automationSchedule.time_zone)} · Last run: {automationSchedule.last_run_at ? new Date(automationSchedule.last_run_at).toLocaleString() : 'Never'}
                </div>
                <div className="field" style={{ marginBottom: '10px' }}>
                  <label>Run automatically at</label>
                  <input
                    type="time"
                    value={editingRunAtTime}
                    onChange={(e) => setEditingRunAtTime(e.target.value)}
                  />
                </div>
                <div className="field" style={{ marginBottom: '10px' }}>
                  <label>Timezone</label>
                  <CustomSelect
                    value={editingTimeZone}
                    onChange={setEditingTimeZone}
                    options={US_TIMEZONES}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isSavingSchedule}
                  onClick={handleSaveAutomationSchedule}
                  style={{ width: '100%', justifyContent: 'center', marginBottom: '8px' }}
                >
                  {isSavingSchedule ? 'Saving...' : 'Save Time'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isRunningNow}
                  onClick={handleRunAutomationNow}
                  title="Immediately send any drip emails that are currently due, without waiting for the scheduled time"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <Send size={13} />
                  {isRunningNow ? 'Sending…' : 'Send All Due Now'}
                </button>
              </div>
            </div>
          </div>

          {/* Settings Icon & Theme Preferences Popover */}
          <div className="settings-wrap">
            <button
              id="settingsBtn"
              className={`hc-settings-btn ${settingsPopoverOpen ? "active" : ""}`}
              onClick={() => setSettingsPopoverOpen(!settingsPopoverOpen)}
              title="Dashboard Settings & Theme"
              type="button"
            >
              <Settings size={19} />
            </button>

            <div ref={settingsPopoverRef} className={`settings-popover ${settingsPopoverOpen ? "open" : ""}`}>
              <div className="popover-head">
                <h3>Settings</h3>
                <button
                  type="button"
                  onClick={handleResetThemeColor}
                  className="btn btn-outline btn-sm"
                  style={{ padding: '3px 8px', fontSize: '11.5px', gap: '4px' }}
                  title="Reset primary color to default"
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              </div>
              <div className="popover-sub" style={{ marginBottom: '14px' }}>Customize your CRM dashboard appearance.</div>

              <div className="theme-section">
                <div className="theme-section-label">
                  <Palette size={14} />
                  <span>Primary Color Theme</span>
                </div>

                {/* Preset Color Swatches */}
                <div className="theme-presets-grid">
                  {PRESET_COLORS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      className={`theme-preset-btn ${primaryColor.toLowerCase() === preset.hex.toLowerCase() ? 'active' : ''}`}
                      style={{ backgroundColor: preset.hex }}
                      onClick={() => handleSelectThemeColor(preset.hex)}
                      title={`${preset.name} (${preset.hex})`}
                    >
                      {primaryColor.toLowerCase() === preset.hex.toLowerCase() && (
                        <CheckCircle2 size={18} strokeWidth={2.5} />
                      )}
                    </button>
                  ))}
                </div>

                {/* Custom Color Input */}
                <div className="theme-custom-row">
                  <div className="theme-custom-preview">
                    <div className="theme-color-input-wrap" style={{ backgroundColor: primaryColor }}>
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="theme-color-input"
                        title="Pick custom color"
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--hc-text-secondary)', fontWeight: 600 }}>Custom Hex</div>
                      <div className="theme-hex-code">{primaryColor}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)' }}>Live preview</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════
          2. MAIN CONTENT CANVAS
          ═══════════════════════════════════════════════════════════ */}
      <main className="hc-main">
        {selectedLead ? (
          /* ─── Detailed Lead Profile View ─── */
          <div>
            <button className="hc-back-link" onClick={() => setSelectedLeadId(null)}>
              <ArrowLeft size={16} /> Back to Leads
            </button>

            <div className="hc-detail-header">
              <h1 className="hc-detail-name">{selectedLead.name}</h1>
              <div className="hc-detail-badges">
                <span className={`badge badge-type badge-${selectedLead.type.toLowerCase()}`}>
                  {selectedLead.type.charAt(0).toUpperCase() + selectedLead.type.slice(1)}
                </span>
                <span className={getStageBadgeClass(selectedLead.nurture_status)}>
                  {stageLabels[selectedLead.nurture_status] || selectedLead.nurture_status}
                </span>
                <span className={`badge ${selectedLead.successful_contact ? 'badge-success-contact' : 'badge-no-contact'}`}>
                  {selectedLead.successful_contact ? 'Contacted Successfully' : 'No Successful Contact'}
                </span>
                <button
                  className="btn btn-sm"
                  onClick={() => handleOpenEditLead(selectedLead.id)}
                >
                  <Edit2 size={13} /> Edit Lead
                </button>
              </div>
            </div>

            <div className="hc-detail-grid">
              {/* Left Column */}
              <div>
                {/* Contact Card */}
                <div className="hc-detail-card">
                  <h3>Contact & Personal</h3>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Email</span>
                    <span className="hc-detail-value">{selectedLead.email || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Phone</span>
                    <span className="hc-detail-value">{selectedLead.phone || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">City</span>
                    <span className="hc-detail-value">{selectedLead.city || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Sex</span>
                    <span className="hc-detail-value">{selectedLead.sex || "—"}</span>
                  </div>
                </div>

                {/* Lead Attributes Card */}
                <div className="hc-detail-card">
                  <h3>Lead Attributes</h3>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Lead Ref ID</span>
                    <span className="hc-detail-value" style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}>{selectedLead.lead_ref_id || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">How They Found Us</span>
                    <span className="hc-detail-value">{selectedLead.how_they_found_us || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Initial Contact Date</span>
                    <span className="hc-detail-value">{selectedLead.initial_contact_date || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Inquiry Type</span>
                    <span className="hc-detail-value">{selectedLead.inquiry_type || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">SM Team Member</span>
                    <span className="hc-detail-value">{selectedLead.sm_team_member || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Date Added</span>
                    <span className="hc-detail-value">{selectedLead.date_added || "—"}</span>
                  </div>
                  <div className="hc-detail-row">
                    <span className="hc-detail-label">Last Email Sent At</span>
                    <span className="hc-detail-value">{selectedLead.last_email_sent_at ? new Date(selectedLead.last_email_sent_at).toLocaleString() : "Never"}</span>
                  </div>
                </div>

                {/* Custom / Extra Spreadsheet Attributes Card */}
                {selectedLead.extra_data && Object.keys(selectedLead.extra_data).length > 0 && (
                  <div className="hc-detail-card">
                    <h3>Custom Spreadsheet Attributes</h3>
                    {Object.entries(selectedLead.extra_data).map(([key, val]) => (
                      <div className="hc-detail-row" key={key}>
                        <span className="hc-detail-label">{key}</span>
                        <span className="hc-detail-value">{String(val) || "—"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column */}
              <div>
                {/* Notes Card */}
                <div className="hc-detail-card">
                  <h3>Notes & Comments</h3>
                  <textarea
                    className="notes-textarea"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add notes about this lead..."
                  />
                  <div className="notes-save-bar">
                    <button className="btn btn-primary" onClick={handleSaveNotes}>
                      <Save size={15} /> Save Notes
                    </button>
                  </div>
                </div>

                {/* Activity Timeline Card */}
                <div className="hc-detail-card" style={{ marginBottom: 0 }}>
                  <h3>Activity Timeline</h3>
                  <div className="timeline">
                    {selectedLead.activities && selectedLead.activities.map((act, index) => (
                      <div className="timeline-item" key={index}>
                        <div className="timeline-dot"></div>
                        <div className="timeline-content">
                          <span className="timeline-title">{act.text}</span>
                          {act.desc && <span className="timeline-desc">{act.desc}</span>}
                          <span className="timeline-date">{act.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ─── Leads Table List View ─── */
          <>
            <div className="hc-page-head">
              <div>
                <h1 className="hc-page-title">Leads</h1>
                <div className="hc-page-sub">Track community and employer leads for the practice.</div>
              </div>
            </div>

            {/* KPI Summary Cards */}
            <section className="hc-kpis">
              <div className="hc-kpi">
                <div className="hc-kpi-header">
                  <span className="hc-kpi-title">Total Leads</span>
                  <div className="hc-kpi-icon"><Users size={20} /></div>
                </div>
                <div className="hc-kpi-body">
                  <span className="hc-kpi-count" id="kpi-total">{totalCount}</span>
                  {renderKpiTrend('total_leads')}
                </div>
                <div className="hc-kpi-footer">
                  <span className="hc-kpi-desc">All registered leads</span>
                  <span className="hc-kpi-action" onClick={() => { setCurrentFilter("all"); setCurrentStatus("all"); setShowDueOnly(false); setCurrentSearch(""); }}>View All <ArrowRight size={13} /></span>
                </div>
              </div>

              <div className="hc-kpi">
                <div className="hc-kpi-header">
                  <span className="hc-kpi-title">Community</span>
                  <div className="hc-kpi-icon"><Home size={20} /></div>
                </div>
                <div className="hc-kpi-body">
                  <span className="hc-kpi-count" id="kpi-community">{communityCount}</span>
                  {renderKpiTrend('community_leads')}
                </div>
                <div className="hc-kpi-footer">
                  <span className="hc-kpi-desc">Direct community</span>
                  <span className="hc-kpi-action" onClick={() => { setCurrentFilter("community"); setCurrentStatus("all"); setShowDueOnly(false); setCurrentSearch(""); }}>Filter <ArrowRight size={13} /></span>
                </div>
              </div>

              <div className="hc-kpi">
                <div className="hc-kpi-header">
                  <span className="hc-kpi-title">Employer</span>
                  <div className="hc-kpi-icon"><Building2 size={20} /></div>
                </div>
                <div className="hc-kpi-body">
                  <span className="hc-kpi-count" id="kpi-employer">{employerCount}</span>
                  {renderKpiTrend('employer_leads')}
                </div>
                <div className="hc-kpi-footer">
                  <span className="hc-kpi-desc">Employer referrals</span>
                  <span className="hc-kpi-action" onClick={() => { setCurrentFilter("employer"); setCurrentStatus("all"); setShowDueOnly(false); setCurrentSearch(""); }}>Filter <ArrowRight size={13} /></span>
                </div>
              </div>

              <div className="hc-kpi">
                <div className="hc-kpi-header">
                  <span className="hc-kpi-title">Signed Up</span>
                  <div className="hc-kpi-icon"><CheckCircle2 size={20} /></div>
                </div>
                <div className="hc-kpi-body">
                  <span className="hc-kpi-count">{signedUpCount}</span>
                  {renderKpiTrend('signed_up_leads')}
                </div>
                <div className="hc-kpi-footer">
                  <span className="hc-kpi-desc">Completed enrollment</span>
                  <span className="hc-kpi-action" onClick={() => { setCurrentFilter("all"); setCurrentStatus("SIGNED_UP"); setShowDueOnly(false); setCurrentSearch(""); }}>Filter <ArrowRight size={13} /></span>
                </div>
              </div>
            </section>

            {/* Table Card containing Leads list */}
            <section className="hc-table-card">
              <div className="hc-table-toolbar">
                <div className="hc-toolbar-left">
                  <button
                    className={`hc-filter-pill ${currentFilter === "all" ? "active" : ""}`}
                    onClick={() => setCurrentFilter("all")}
                  >
                    All Leads
                  </button>
                  <button
                    className={`hc-filter-pill ${currentFilter === "community" ? "active" : ""}`}
                    onClick={() => setCurrentFilter("community")}
                  >
                    Community
                  </button>
                  <button
                    className={`hc-filter-pill ${currentFilter === "employer" ? "active" : ""}`}
                    onClick={() => setCurrentFilter("employer")}
                  >
                    Employer
                  </button>
                  <button
                    className={`hc-filter-pill ${showDueOnly ? "active" : ""}`}
                    onClick={() => setShowDueOnly((v) => !v)}
                    title="Show only leads whose next drip email is due right now"
                  >
                    Due Now ({dueNowCount})
                  </button>
                </div>
                <div className="hc-toolbar-right">
                  <div className="hc-search-wrap">
                    <Search size={16} className="hc-search-icon" />
                    <input
                      id="searchInput"
                      className="hc-search"
                      value={currentSearch}
                      onChange={(e) => setCurrentSearch(e.target.value)}
                      placeholder="Search name or contact..."
                    />
                  </div>

                  <button className="btn btn-outline" onClick={handleCSVUploadTrigger}>
                    <FileSpreadsheet size={15} />
                    Import Spreadsheet
                  </button>
                  <button className="btn btn-primary" id="addLeadBtn" onClick={handleOpenAddLead}>
                    <Plus size={16} />
                    Add Lead
                  </button>
                </div>
              </div>

              {/* Drill Down Filters & Sort Controls Bar */}
              <div className="hc-drilldown-bar">
                <div className="hc-drilldown-label">
                  <SlidersHorizontal size={14} />
                  <span>Drill Down:</span>
                </div>
                <div className="hc-drilldown-group">
                  {/* Stage / Status Filter */}
                  <CustomSelect
                    value={currentStatus}
                    onChange={setCurrentStatus}
                    options={[
                      { value: 'all', label: 'All Stages' },
                      { value: 'W1-Day1', label: 'Day 1: Welcome' },
                      { value: 'W1-Day3', label: 'Day 3: Time & Money' },
                      { value: 'W1-Day7', label: 'Day 7: Ready to Enroll' },
                      { value: 'W1-Day14', label: 'Day 14: Last Note' },
                      { value: 'SIGNED_UP', label: 'Signed Up' },
                      { value: 'OPTED_OUT', label: 'Opted Out' },
                      { value: 'NON_RESPONSIVE', label: 'Non Responsive' },
                    ]}
                  />

                  {/* Successful Contact Filter */}
                  <CustomSelect
                    value={contactFilter}
                    onChange={setContactFilter}
                    options={[
                      { value: 'all', label: 'Contact: All' },
                      { value: 'contacted', label: 'Contact: Yes (Contacted)' },
                      { value: 'not_contacted', label: 'Contact: No (Pending)' },
                    ]}
                  />

                  {/* Date Added Filter */}
                  <CustomSelect
                    value={dateAddedFilter}
                    onChange={setDateAddedFilter}
                    options={[
                      { value: 'all', label: 'Date Added: All Time' },
                      { value: 'today', label: 'Added: Today' },
                      { value: '7days', label: 'Added: Past 7 Days' },
                      { value: '30days', label: 'Added: Past 30 Days' },
                      { value: 'this_month', label: 'Added: This Month' },
                    ]}
                  />

                  {/* Last Email Sent Filter */}
                  <CustomSelect
                    value={lastEmailFilter}
                    onChange={setLastEmailFilter}
                    options={[
                      { value: 'all', label: 'Last Email: All' },
                      { value: 'sent', label: 'Last Email: Sent (Any Time)' },
                      { value: '7days', label: 'Last Email: Sent in Past 7 Days' },
                      { value: 'never', label: 'Last Email: Never Sent' },
                    ]}
                  />

                  {/* Sort By Dropdown */}
                  <CustomSelect
                    value={(() => {
                      if (sortBy === 'date_added') return sortDirection === 'asc' ? 'date_added_asc' : 'date_added_desc';
                      if (sortBy === 'last_email_sent_at') return sortDirection === 'asc' ? 'last_email_asc' : 'last_email_desc';
                      if (sortBy === 'successful_contact') return sortDirection === 'asc' ? 'contact_asc' : 'contact_desc';
                      if (sortBy === 'name') return sortDirection === 'asc' ? 'name_asc' : 'name_desc';
                      if (sortBy === 'nurture_status') return sortDirection === 'asc' ? 'stage_asc' : 'stage_desc';
                      if (sortBy === 'type') return sortDirection === 'asc' ? 'type_asc' : 'type_desc';
                      return 'date_added_desc';
                    })()}
                    onChange={(val) => {
                      switch (val) {
                        case 'date_added_desc': setSortBy('date_added'); setSortDirection('desc'); break;
                        case 'date_added_asc': setSortBy('date_added'); setSortDirection('asc'); break;
                        case 'last_email_desc': setSortBy('last_email_sent_at'); setSortDirection('desc'); break;
                        case 'last_email_asc': setSortBy('last_email_sent_at'); setSortDirection('asc'); break;
                        case 'contact_desc': setSortBy('successful_contact'); setSortDirection('desc'); break;
                        case 'contact_asc': setSortBy('successful_contact'); setSortDirection('asc'); break;
                        case 'name_asc': setSortBy('name'); setSortDirection('asc'); break;
                        case 'name_desc': setSortBy('name'); setSortDirection('desc'); break;
                        case 'type_asc': setSortBy('type'); setSortDirection('asc'); break;
                        case 'type_desc': setSortBy('type'); setSortDirection('desc'); break;
                        case 'stage_asc': setSortBy('nurture_status'); setSortDirection('asc'); break;
                        case 'stage_desc': setSortBy('nurture_status'); setSortDirection('desc'); break;
                        default: setSortBy('date_added'); setSortDirection('desc'); break;
                      }
                    }}
                    options={[
                      { value: 'date_added_desc', label: 'Sort: Date Added (Newest / Latest)' },
                      { value: 'date_added_asc', label: 'Sort: Date Added (Oldest / Earliest)' },
                      { value: 'last_email_desc', label: 'Sort: Last Email (Latest Sent)' },
                      { value: 'last_email_asc', label: 'Sort: Last Email (Oldest / Never)' },
                      { value: 'contact_desc', label: 'Sort: Contact (Yes First)' },
                      { value: 'contact_asc', label: 'Sort: Contact (No First)' },
                      { value: 'name_asc', label: 'Sort: Name (A → Z)' },
                      { value: 'name_desc', label: 'Sort: Name (Z → A)' },
                      { value: 'type_asc', label: 'Sort: Type (Community First)' },
                      { value: 'type_desc', label: 'Sort: Type (Employer First)' },
                      { value: 'stage_asc', label: 'Sort: Stage (Ascending)' },
                      { value: 'stage_desc', label: 'Sort: Stage (Descending)' },
                    ]}
                  />

                  {isAnyFilterActive && (
                    <button
                      type="button"
                      className="hc-clear-filters-btn"
                      onClick={handleClearAllFilters}
                      title="Reset all filters and sorting"
                    >
                      <RotateCcw size={13} />
                      <span>Reset Filters</span>
                    </button>
                  )}
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th
                        className={`th-sortable ${sortBy === 'name' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('name')}
                        title="Click to sort by Name (A-Z / Z-A)"
                      >
                        <div className="th-content">
                          <span>Name</span>
                          {renderSortIcon('name')}
                        </div>
                      </th>
                      <th
                        className={`th-sortable ${sortBy === 'type' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('type')}
                        title="Click to sort by Type (Community / Employer)"
                      >
                        <div className="th-content">
                          <span>Type</span>
                          {renderSortIcon('type')}
                        </div>
                      </th>
                      <th
                        className={`th-sortable ${sortBy === 'nurture_status' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('nurture_status')}
                        title="Click to sort by Stage / Status"
                      >
                        <div className="th-content">
                          <span>Stage / Status</span>
                          {renderSortIcon('nurture_status')}
                        </div>
                      </th>
                      <th
                        className={`th-sortable ${sortBy === 'successful_contact' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('successful_contact')}
                        title="Click to sort by Successful Contact (Yes / No)"
                      >
                        <div className="th-content">
                          <span>Successful Contact</span>
                          {renderSortIcon('successful_contact')}
                        </div>
                      </th>
                      <th
                        className={`th-sortable ${sortBy === 'date_added' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('date_added')}
                        title="Click to sort by Date Added (Latest / Oldest)"
                      >
                        <div className="th-content">
                          <span>Date Added</span>
                          {renderSortIcon('date_added')}
                        </div>
                      </th>
                      <th
                        className={`th-sortable ${sortBy === 'last_email_sent_at' ? 'th-sorted' : ''}`}
                        onClick={() => handleSort('last_email_sent_at')}
                        title="Click to sort by Last Email Sent (Latest / Oldest)"
                      >
                        <div className="th-content">
                          <span>Last Email Sent</span>
                          {renderSortIcon('last_email_sent_at')}
                        </div>
                      </th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody id="leadsBody">
                    {paginatedLeads.map((l) => {
                      return (
                        <tr key={l.id} onClick={() => setSelectedLeadId(l.id)}>
                          <td>
                            <div className="lead-name">{l.name}</div>
                            <div className="contact-secondary">{l.email || "—"}</div>
                          </td>
                          <td>
                            <span className={`badge badge-type badge-${l.type.toLowerCase()}`}>
                              {l.type.charAt(0).toUpperCase() + l.type.slice(1)}
                            </span>
                          </td>
                          <td>
                            <span className={getStageBadgeClass(l.nurture_status)}>
                              {stageLabels[l.nurture_status] || l.nurture_status}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${l.successful_contact ? 'badge-success-contact' : 'badge-no-contact'}`}>
                              {l.successful_contact ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td className="cell-date">{l.date_added || "—"}</td>
                          <td className="cell-date">{l.last_email_sent_at ? new Date(l.last_email_sent_at).toLocaleString() : "Never"}</td>
                          <td className="actions-cell">
                            <button
                              className="btn btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditLead(l.id);
                              }}
                            >
                              <Edit2 size={13} />
                              Edit
                            </button>
                            {['W1-Day1', 'W1-Day3', 'W1-Day7', 'W1-Day14'].includes(l.nurture_status) && (
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSendDrip(l.id);
                                }}
                              >
                                <Send size={13} />
                                Send Drip
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredLeads.length === 0 && (
                  <div className="empty" id="emptyState">
                    <div>No leads match your current filter and sort criteria.</div>
                    {isAnyFilterActive && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginTop: "12px", display: "inline-flex" }}
                        onClick={handleClearAllFilters}
                      >
                        <RotateCcw size={13} /> Clear all filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Pagination Controls */}
              {totalFilteredCount > 0 && (
                <div className="hc-pagination">
                  <span className="hc-pagination-info">
                    Showing <strong>{startIndex + 1}</strong> to <strong>{Math.min(startIndex + rowsPerPage, totalFilteredCount)}</strong> of <strong>{totalFilteredCount}</strong> leads
                  </span>
                  <div className="hc-pagination-controls">
                    <button
                      className="hc-page-btn"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    >
                      <ChevronLeft size={14} /> Previous
                    </button>
                    <span className="hc-pagination-page">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      className="hc-page-btn"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* ═══════════════════════════════════════════════════════════
          3. COMPLIANCE FOOTER
          ═══════════════════════════════════════════════════════════ */}
      <footer className="hc-footer">
        <div className="hc-footer-inner">
          {/* Left: Compliance Badges Image */}
          <div className="hc-footer-badges">
            <img
              src={complianceBadgesLogo}
              alt="HIPAA & AICPA SOC2 Compliant"
              className="hc-footer-badges-img"
            />
          </div>

          {/* Center: Copyright & Links */}
          <div className="hc-footer-links">
            <span>&copy; {new Date().getFullYear()} Healthcompiler, Inc.</span>
            <a
              href="https://www.healthcompiler.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
            <a
              href="https://www.healthcompiler.com/terms"
              target="_blank"
              rel="noopener noreferrer"
            >
              Terms of Service
            </a>
            <a
              href="https://intercom.help/health-compiler-inc/en"
              target="_blank"
              rel="noopener noreferrer"
            >
              Help
            </a>
          </div>

          {/* Right: Powered By Image */}
          <div className="hc-footer-powered">
            <a
              href="https://www.healthcompiler.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hc-footer-powered-link"
              title="HealthCompiler"
            >
              <img
                src={poweredByHcLogo}
                alt="Powered by HealthCompiler"
                className="hc-footer-powered-img"
              />
            </a>
          </div>
        </div>
      </footer>

      {/* ═══════════════════════════════════════════════════════════
          4. MODAL: Add / Edit Lead
          ═══════════════════════════════════════════════════════════ */}
      <div
        className={`backdrop ${isLeadModalOpen ? "open" : ""}`}
        id="modalBackdrop"
        onClick={handleCloseLeadModal}
      ></div>
      <div className={`modal ${isLeadModalOpen ? "open" : ""} large-modal`} id="leadModal">
        <h2 id="leadModalTitle">{editLeadId !== null ? "Edit Lead" : "Add New Lead"}</h2>
        <div className="modal-sub" id="leadModalSub">
          {editLeadId !== null ? "Update the details for this lead." : "Fill out the fields to register a new lead."}
        </div>
        <form onSubmit={handleSaveLead} noValidate>
          <div className="modal-grid-2">
            <div className="field">
              <label>First Name <span className="required-asterisk">*</span></label>
              <input
                id="nl-first-name"
                type="text"
                className={formSubmittedAttempt && (!nlFirstName.trim() || !isNameValid(nlFirstName)) ? "input-error" : ""}
                value={nlFirstName}
                onChange={handleFirstNameChange}
                placeholder="First Name"
                required
              />
              {formSubmittedAttempt && !nlFirstName.trim() && (
                <div className="field-error-msg">First name is required.</div>
              )}
              {formSubmittedAttempt && nlFirstName.trim() && !isNameValid(nlFirstName) && (
                <div className="field-error-msg">First name can only contain letters (no numbers, symbols, or emojis).</div>
              )}
            </div>
            <div className="field">
              <label>Last Name <span className="required-asterisk">*</span></label>
              <input
                id="nl-last-name"
                type="text"
                className={formSubmittedAttempt && (!nlLastName.trim() || !isNameValid(nlLastName)) ? "input-error" : ""}
                value={nlLastName}
                onChange={handleLastNameChange}
                placeholder="Last Name"
                required
              />
              {formSubmittedAttempt && !nlLastName.trim() && (
                <div className="field-error-msg">Last name is required.</div>
              )}
              {formSubmittedAttempt && nlLastName.trim() && !isNameValid(nlLastName) && (
                <div className="field-error-msg">Last name can only contain letters (no numbers, symbols, or emojis).</div>
              )}
            </div>
            <div className="field">
              <label>Email <span className="required-asterisk">*</span></label>
              <input
                id="nl-email"
                type="email"
                className={formSubmittedAttempt && (!nlEmail.trim() || !isEmailValid(nlEmail)) ? "input-error" : ""}
                value={nlEmail}
                onChange={(e) => setNlEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
              {formSubmittedAttempt && !nlEmail.trim() && (
                <div className="field-error-msg">Email address is required.</div>
              )}
              {formSubmittedAttempt && nlEmail.trim() && !isEmailValid(nlEmail) && (
                <div className="field-error-msg">Please enter a valid email format (e.g. name@example.com).</div>
              )}
            </div>
            <div className="field">
              <label>Phone <span className="required-asterisk">*</span></label>
              <input
                id="nl-phone"
                type="text"
                className={formSubmittedAttempt && (!nlPhone.trim() || !isPhoneValid(nlPhone)) ? "input-error" : ""}
                value={nlPhone}
                onChange={handlePhoneChange}
                placeholder="(555) 555-0000"
                maxLength={14}
                required
              />
              {formSubmittedAttempt && !nlPhone.trim() && (
                <div className="field-error-msg">Phone number is required.</div>
              )}
              {formSubmittedAttempt && nlPhone.trim() && !isPhoneValid(nlPhone) && (
                <div className="field-error-msg">Please enter a valid phone number (maximum 10 digits).</div>
              )}
            </div>
            <div className="field">
              <label>Sex</label>
              <CustomSelect
                value={nlSex}
                onChange={setNlSex}
                options={[
                  { value: '', label: 'Select Sex...' },
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                  { value: 'Other', label: 'Other' }
                ]}
              />
            </div>
            <div className="field">
              <label>City</label>
              <input
                id="nl-city"
                type="text"
                value={nlCity}
                onChange={(e) => setNlCity(e.target.value)}
                placeholder="City"
              />
            </div>
            <div className="field">
              <label>Source Tab (Type)</label>
              <CustomSelect
                value={nlType}
                onChange={setNlType}
                options={[
                  { value: 'community', label: 'Community' },
                  { value: 'employer', label: 'Employer' }
                ]}
              />
            </div>
            <div className="field">
              <label>How They Found Us <span className="required-asterisk">*</span></label>
              <input
                id="nl-found"
                type="text"
                className={formSubmittedAttempt && !nlFound.trim() ? "input-error" : ""}
                value={nlFound}
                onChange={(e) => setNlFound(e.target.value)}
                placeholder="e.g. Website, Referral, Facebook"
                required
              />
              {formSubmittedAttempt && !nlFound.trim() && (
                <div className="field-error-msg">'How they found us' is required.</div>
              )}
            </div>
            <div className="field">
              <label>Initial Contact Date <span className="required-asterisk">*</span></label>
              <input
                id="nl-contact-date"
                type="date"
                className={formSubmittedAttempt && !nlContactDate ? "input-error" : ""}
                value={nlContactDate}
                onChange={(e) => setNlContactDate(e.target.value)}
                required
              />
              {formSubmittedAttempt && !nlContactDate && (
                <div className="field-error-msg">Initial contact date is required.</div>
              )}
            </div>
            <div className="field">
              <label>Nurture Status</label>
              <CustomSelect
                value={nlStage}
                onChange={setNlStage}
                options={[
                  { value: 'W1-Day1', label: 'Day 1: Welcome (W1-Day1)' },
                  { value: 'W1-Day3', label: 'Day 3: Time & Money (W1-Day3)' },
                  { value: 'W1-Day7', label: 'Day 7: Ready to Enroll (W1-Day7)' },
                  { value: 'W1-Day14', label: 'Day 14: Last Note (W1-Day14)' },
                  { value: 'SIGNED_UP', label: 'Signed Up' },
                  { value: 'OPTED_OUT', label: 'Opted Out' },
                  { value: 'NON_RESPONSIVE', label: 'Non Responsive' }
                ]}
              />
            </div>
            <div className="field">
              <label>Inquiry Type</label>
              <input
                id="nl-inquiry-type"
                type="text"
                value={nlInquiryType}
                onChange={(e) => setNlInquiryType(e.target.value)}
                placeholder="e.g. Corporate Plan, Individual Plan"
              />
            </div>
            <div className="field">
              <label>SM Team Member</label>
              <input
                id="nl-sm-member"
                type="text"
                value={nlSmMember}
                onChange={(e) => setNlSmMember(e.target.value)}
                placeholder="Practice staff member name"
              />
            </div>
            <div className="field">
              <label>
                Lead Reference ID <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', fontWeight: 400 }}>(Auto-generated)</span>
              </label>
              <input
                id="nl-lead-ref-id"
                type="text"
                value={nlLeadRefId}
                readOnly
                disabled
                tabIndex={-1}
                placeholder="e.g. L001"
                style={{
                  backgroundColor: "var(--hc-bg-subtle, #f8fafc)",
                  cursor: "not-allowed",
                  color: "var(--hc-text-muted, #64748b)",
                  borderColor: "var(--hc-border, #e2e8f0)",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontWeight: 600,
                }}
              />
            </div>
            <div className="field" style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "20px" }}>
              <input
                id="nl-success-contact"
                type="checkbox"
                checked={nlSuccessContact}
                onChange={(e) => setNlSuccessContact(e.target.checked)}
                style={{ width: "auto" }}
              />
              <label htmlFor="nl-success-contact" style={{ display: "inline", cursor: "pointer", marginBottom: 0, textTransform: "none", letterSpacing: "normal", fontWeight: 500, fontSize: "12px" }}>Successful Contact?</label>
            </div>
          </div>
          
          <div className="field">
            <label>Notes</label>
            <textarea
              id="nl-notes"
              value={nlNotes}
              onChange={(e) => setNlNotes(e.target.value)}
              placeholder="Add staff notes and comments here..."
              style={{ minHeight: "70px" }}
            />
          </div>

          <div className="modal-actions">
            {editLeadId !== null && (
              <button type="button" className="btn btn-danger" id="deleteLead" onClick={handleOpenDeleteConfirm}>
                <Trash2 size={14} />
                Delete
              </button>
            )}
            <div className="spacer"></div>
            <button type="button" className="btn" id="cancelLead" onClick={handleCloseLeadModal}>Cancel</button>
            <button type="submit" className="btn btn-primary" id="saveLead">
              <Save size={15} />
              Save Lead
            </button>
          </div>
        </form>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          5. MODAL: Email Composer (Instant Dispatch)
          ═══════════════════════════════════════════════════════════ */}
      {composeLeadId !== null && (
        <>
          <div
            className="backdrop open"
            onClick={handleCloseCompose}
          ></div>
          <div className="modal compose open" id="composeModal">
            <h2>New Message</h2>
            <div className="modal-sub" id="compose-lead-name">
              {(() => {
                const l = leads.find((x) => x.id === composeLeadId);
                if (!l) return "—";
                return "To " + (l.type === "employer" ? `${l.contactPerson || l.name} <${l.email}>` : l.name);
              })()}
            </div>

            <div className="compose-meta">
              <span className="label">From</span>
              {smtp.senderEmail ? (
                <span className="value" id="compose-from">
                  {smtp.senderName ? `${smtp.senderName} <${smtp.senderEmail}>` : smtp.senderEmail}
                </span>
              ) : (
                <span className="value" id="compose-from" style={{ color: "var(--hc-brand)" }}>
                  Not configured — set up SMTP in the user menu
                </span>
              )}
            </div>
            <div className="compose-meta">
              <span className="label">To</span>
              <input
                id="compose-to"
                type="email"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
              />
            </div>
            <div className="compose-meta">
              <span className="label">Template</span>
              <CustomSelect
                value={composeTemplateKey}
                onChange={handleSelectComposeTemplate}
                options={[
                  { value: 'W1-Day1', label: 'W1-Day1: Welcome to Smartypants Medicine!' },
                  { value: 'W1-Day3', label: 'W1-Day3: How DPC saves you time and money' },
                  { value: 'W1-Day7', label: 'W1-Day7: Ready to enroll? Here\'s how it works!' },
                  { value: 'W1-Day14', label: 'W1-Day14: Last note from Smartypants Medicine' },
                  { value: 'custom', label: 'Custom / Freeform Email' }
                ]}
                style={{ width: '100%' }}
                triggerStyle={{
                  border: 'none',
                  background: 'transparent',
                  padding: '0',
                  minWidth: '0',
                  fontSize: '12px',
                  fontWeight: '600',
                  color: 'var(--hc-brand)',
                  justifyContent: 'flex-start',
                  gap: '4px'
                }}
                menuStyle={{
                  marginTop: '4px'
                }}
              />
            </div>
            <div className="compose-meta">
              <span className="label">Subject</span>
              <input
                id="compose-subject"
                type="text"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
              />
            </div>

            <textarea
              className="compose-body"
              id="compose-body"
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message…"
            ></textarea>
            {composeTemplateKey !== 'custom' && (
              <p style={{ fontSize: '11.5px', color: 'var(--hc-text-muted, #64748b)', margin: '-4px 0 12px' }}>
                Subject and body above are a preview — the email is sent using the selected template's text.
              </p>
            )}

            <div className="compose-attachments">
              <input
                id="compose-attachments-input"
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleAddComposeAttachments(e.target.files);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="compose-attachments-input"
                className="btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', width: 'fit-content' }}
              >
                <Paperclip size={14} />
                Attach files
              </label>
              {composeAttachments.length > 0 && (
                <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {composeAttachments.map((file, i) => (
                    <li
                      key={`${file.name}-${i}`}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px', background: 'var(--hc-surface-muted, #f1f5f9)', borderRadius: '6px', padding: '4px 8px' }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {file.name} <span style={{ color: 'var(--hc-text-muted, #64748b)' }}>({Math.ceil(file.size / 1024)} KB)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveComposeAttachment(i)}
                        aria-label={`Remove ${file.name}`}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', color: 'var(--hc-text-muted, #64748b)' }}
                      >
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn" id="cancelCompose" onClick={handleCloseCompose}>Discard</button>
              <button type="button" className="btn btn-primary" id="sendCompose" disabled={isSendingEmail} onClick={handleSendCompose}>
                <Send size={15} />
                {isSendingEmail ? "Sending..." : "Send Email"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════
          6. MODAL: Unmapped Extra Columns Confirmation
          ═══════════════════════════════════════════════════════════ */}
      {unmappedModal.open && (
        <>
          <div
            className="backdrop open"
            onClick={() => setUnmappedModal({ open: false, columns: [], file: null, totalRows: 0 })}
          ></div>
          <div className="modal open" style={{ width: "520px" }}>
            <h2>Extra Spreadsheet Columns Detected</h2>
            <div className="modal-sub">
              Your spreadsheet contains <strong>{unmappedModal.columns.length}</strong> extra column(s) that do not match standard CRM fields:
            </div>
            
            <div style={{
              background: "var(--hc-surface-recessed)",
              border: "1px solid var(--hc-border)",
              borderRadius: "var(--hc-radius-lg)",
              padding: "10px 12px",
              margin: "10px 0 16px",
              maxHeight: "120px",
              overflowY: "auto",
              fontSize: "12px"
            }}>
              {unmappedModal.columns.map((col, idx) => (
                <div key={idx} style={{ display: "inline-block", background: "white", border: "1px solid var(--hc-border)", borderRadius: "var(--hc-radius-pill)", padding: "2px 8px", margin: "2px", fontWeight: "600", fontSize: "11px" }}>
                  {col}
                </div>
              ))}
            </div>

            <div style={{ fontSize: "12px", color: "var(--hc-text-secondary)", marginBottom: "16px" }}>
              How would you like to handle these extra columns for the {unmappedModal.totalRows} lead(s)?
            </div>

            <div className="modal-actions" style={{ flexDirection: "column", gap: "8px" }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => executeImport(unmappedModal.file, false)}
              >
                Store as Custom Attributes (Separate Fields)
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => executeImport(unmappedModal.file, true)}
              >
                Merge into Notes Column
              </button>
              <button
                type="button"
                className="btn"
                style={{ width: "100%", justifyContent: "center", marginTop: "2px" }}
                onClick={() => setUnmappedModal({ open: false, columns: [], file: null, totalRows: 0 })}
              >
                Cancel Import
              </button>
            </div>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════
          7. MODAL: Native Delete Lead Confirmation Prompt
          ═══════════════════════════════════════════════════════════ */}
      {deleteConfirmModal.open && (
        <>
          <div
            className="backdrop open"
            style={{ zIndex: 110 }}
            onClick={() => setDeleteConfirmModal({ open: false, leadId: null, leadName: '' })}
          ></div>
          <div className="modal open" style={{ maxWidth: "460px", zIndex: 120 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
              <div style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "var(--hc-status-danger-bg)",
                color: "var(--hc-status-danger-accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}>
                <Trash2 size={20} />
              </div>
              <h2 style={{ margin: 0, fontSize: "18px" }}>Delete Lead</h2>
            </div>
            <div className="modal-sub" style={{ marginBottom: "20px", fontSize: "14px", lineHeight: "1.5" }}>
              Are you sure you want to permanently delete <strong>{deleteConfirmModal.leadName}</strong>? All associated email history and timeline activities will be removed. This action cannot be undone.
            </div>
            <div className="modal-actions" style={{ marginTop: "16px", paddingTop: "14px" }}>
              <button
                type="button"
                className="btn"
                onClick={() => setDeleteConfirmModal({ open: false, leadId: null, leadName: '' })}
              >
                Cancel
              </button>
              <div className="spacer"></div>
              <button
                type="button"
                className="btn btn-danger"
                id="confirmDeleteLeadBtn"
                onClick={handleConfirmDeleteLead}
              >
                <Trash2 size={14} />
                Permanently Delete
              </button>
            </div>
          </div>
        </>
      )}

      {/* Toast Alert Banner */}
      <div className={`toast ${toast.type || "success"} ${toast.open ? "open" : ""}`} id="toast">
        {toast.message}
      </div>
    </div>
  );
}
