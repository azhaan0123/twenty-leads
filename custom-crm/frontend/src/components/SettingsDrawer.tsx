import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Mail,
  Clock,
  Database,
  Save,
  Play,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Palette,
} from 'lucide-react';
import { ClientSMTPConfig, AutomationSchedule } from '../types';
import {
  fetchSmtpConfig,
  saveSmtpConfig,
  testSmtpConnection,
  fetchAutomationSchedule,
  updateAutomationSchedule,
  runAutomationNow,
  syncBigQueryAll,
} from '../services/api';
import { ThemeColorPicker, PRESET_THEMES } from './ThemeColorPicker';

export const US_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern (New York, Virginia)' },
  { value: 'America/Chicago', label: 'Central (Chicago)' },
  { value: 'America/Denver', label: 'Mountain (Denver)' },
  { value: 'America/Phoenix', label: 'Mountain, no DST (Phoenix)' },
  { value: 'America/Los_Angeles', label: 'Pacific (Los Angeles)' },
  { value: 'America/Anchorage', label: 'Alaska (Anchorage)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (Honolulu)' },
];

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentThemeHex: string;
  onThemeChange: (hex: string) => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  currentThemeHex,
  onThemeChange,
}) => {
  const [activeTab, setActiveTab] = useState<'smtp' | 'scheduler' | 'bigquery' | 'theme'>('smtp');

  // SMTP State
  const [smtpForm, setSmtpForm] = useState<Partial<ClientSMTPConfig>>({
    clinic_name: 'Smartypants Medicine',
    from_address: '',
    host: 'smtp.gmail.com',
    port: 587,
    username: '',
    password: '',
    has_password: false,
    use_ssl: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpStatusMsg, setSmtpStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Schedule State
  const [scheduleForm, setScheduleForm] = useState<Partial<AutomationSchedule>>({
    run_at_time: '09:00:00',
    time_zone: 'America/New_York',
  });
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);

  // BigQuery State
  const [bqLoading, setBqLoading] = useState(false);
  const [bqMsg, setBqMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchSmtpConfig().then(setSmtpForm).catch(console.error);
      fetchAutomationSchedule().then(setScheduleForm).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleProviderPreset = (provider: 'gmail' | 'outlook' | 'yahoo') => {
    if (provider === 'gmail') {
      setSmtpForm((prev) => ({ ...prev, host: 'smtp.gmail.com', port: 587, use_ssl: true }));
    } else if (provider === 'outlook') {
      setSmtpForm((prev) => ({ ...prev, host: 'smtp.office365.com', port: 587, use_ssl: true }));
    } else if (provider === 'yahoo') {
      setSmtpForm((prev) => ({ ...prev, host: 'smtp.mail.yahoo.com', port: 587, use_ssl: true }));
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmtpLoading(true);
    setSmtpStatusMsg(null);
    try {
      await saveSmtpConfig(smtpForm);
      setSmtpStatusMsg({ type: 'success', text: 'SMTP settings saved and encrypted with AES-256 GCM.' });
      const updated = await fetchSmtpConfig();
      setSmtpForm(updated);
    } catch (err: any) {
      setSmtpStatusMsg({ type: 'error', text: err.message || 'Failed to save SMTP' });
    } finally {
      setSmtpLoading(false);
    }
  };

  const handleTestSmtp = async () => {
    setSmtpLoading(true);
    setSmtpStatusMsg(null);
    try {
      const res = await testSmtpConnection();
      setSmtpStatusMsg({ type: 'success', text: res.message });
    } catch (err: any) {
      setSmtpStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSmtpLoading(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduleLoading(true);
    setScheduleMsg(null);
    try {
      await updateAutomationSchedule(scheduleForm);
      setScheduleMsg('Automation schedule updated successfully.');
    } catch (err: any) {
      alert('Failed to update schedule: ' + err.message);
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleRunAutomationNow = async () => {
    setScheduleLoading(true);
    try {
      const res = await runAutomationNow();
      alert(res.message);
    } catch (err: any) {
      alert('Automation run error: ' + err.message);
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleSyncBigQuery = async () => {
    setBqLoading(true);
    setBqMsg(null);
    try {
      const res = await syncBigQueryAll();
      setBqMsg(res.message);
    } catch (err: any) {
      setBqMsg('BigQuery error: ' + err.message);
    } finally {
      setBqLoading(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" style={{ maxWidth: '620px' }} onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={20} color="var(--brand-primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Practice & CRM Configuration
            </h2>
          </div>
          <button className="btn btn-subtle btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', padding: '0 20px', backgroundColor: '#f8fafc' }}>
          {[
            { id: 'smtp', label: 'Practice SMTP', icon: Mail },
            { id: 'scheduler', label: 'Automation Schedule', icon: Clock },
            { id: 'bigquery', label: 'BigQuery Analytics', icon: Database },
            { id: 'theme', label: 'Brand Theme', icon: Palette },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '12px 14px',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--brand-primary)' : 'var(--text-secondary)',
                  border: 'none',
                  borderBottom: isActive ? '2px solid var(--brand-primary)' : '2px solid transparent',
                  background: 'none',
                  cursor: 'pointer',
                  marginBottom: '-1px',
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
          {/* TAB 1: SMTP CONFIG */}
          {activeTab === 'smtp' && (
            <form onSubmit={handleSaveSmtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Configure clinic outbound email server credentials. Passwords are encrypted at rest with AES-256 authenticated encryption.
              </div>

              {smtpStatusMsg && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '13px',
                    backgroundColor: smtpStatusMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                    color: smtpStatusMsg.type === 'success' ? '#047857' : '#b91c1c',
                    border: `1px solid ${smtpStatusMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
                  }}
                >
                  {smtpStatusMsg.text}
                </div>
              )}

              {/* Provider Quick Presets */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Quick Preset:
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleProviderPreset('gmail')}>
                    Google / Gmail (App Password)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleProviderPreset('outlook')}>
                    Microsoft Outlook / 365
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleProviderPreset('yahoo')}>
                    Yahoo Mail
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Clinic Sender Name
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={smtpForm.clinic_name || ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, clinic_name: e.target.value })}
                  placeholder="Smartypants Medicine"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  From Email Address
                </label>
                <input
                  type="email"
                  required
                  className="input-field"
                  value={smtpForm.from_address || ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, from_address: e.target.value })}
                  placeholder="care@smartypantsmedicine.com"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    SMTP Host
                  </label>
                  <input
                    type="text"
                    required
                    className="input-field"
                    value={smtpForm.host || ''}
                    onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Port
                  </label>
                  <input
                    type="number"
                    required
                    className="input-field"
                    value={smtpForm.port || 587}
                    onChange={(e) => setSmtpForm({ ...smtpForm, port: parseInt(e.target.value) || 587 })}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  SMTP Username
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={smtpForm.username || ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value })}
                  placeholder="username or email"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Password / App Password {smtpForm.has_password && <span style={{ color: '#059669', fontWeight: 400 }}>(Saved securely ✓)</span>}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input-field"
                    value={smtpForm.password || ''}
                    onChange={(e) => setSmtpForm({ ...smtpForm, password: e.target.value })}
                    placeholder={smtpForm.has_password ? '•••••••••••••••• (Leave blank to keep saved)' : 'Enter 16-character App Password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="btn btn-primary" disabled={smtpLoading}>
                  <Save size={14} />
                  <span>{smtpLoading ? 'Saving...' : 'Save Configuration'}</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleTestSmtp} disabled={smtpLoading}>
                  <span>Test Connection</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: AUTOMATION SCHEDULER */}
          {activeTab === 'scheduler' && (
            <form onSubmit={handleSaveSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Configures when daily automated DPC nurture drip emails are sent out to eligible leads across clinical stages.
              </div>

              {scheduleMsg && (
                <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '13px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                  {scheduleMsg}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Daily Execution Time
                </label>
                <input
                  type="time"
                  className="input-field"
                  value={scheduleForm.run_at_time?.slice(0, 5) || '09:00'}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, run_at_time: e.target.value + ':00' })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Practice Time Zone
                </label>
                <select
                  className="input-field"
                  value={scheduleForm.time_zone || 'America/New_York'}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, time_zone: e.target.value })}
                >
                  {US_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="btn btn-primary" disabled={scheduleLoading}>
                  <Save size={14} />
                  <span>{scheduleLoading ? 'Saving...' : 'Update Schedule'}</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleRunAutomationNow} disabled={scheduleLoading}>
                  <Play size={14} />
                  <span>Run Drip Automation Now</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: BIGQUERY ANALYTICS */}
          {activeTab === 'bigquery' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Real-time streaming integration with Google Cloud BigQuery for clinical cohort intelligence and conversion analysis.
              </div>

              <div className="glass-card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginBottom: '4px' }}>Target BigQuery Table:</div>
                <div style={{ fontSize: '13px', fontWeight: 600, fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                  spry-optics-429007-h5.leads_generation_test.crm_leads
                </div>
              </div>

              <div className="glass-card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginBottom: '4px' }}>Streaming Mode:</div>
                <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                  Active (post_mutation event listeners stream inserts/updates automatically with <code>lead_ref_id</code> row deduplication).
                </div>
              </div>

              {bqMsg && (
                <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '13px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                  {bqMsg}
                </div>
              )}

              <div>
                <button className="btn btn-primary" onClick={handleSyncBigQuery} disabled={bqLoading}>
                  <Database size={14} />
                  <span>{bqLoading ? 'Syncing...' : 'Trigger Full BigQuery Batch Sync'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: BRAND THEME */}
          {activeTab === 'theme' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Choose your practice branding theme palette or customize with your clinic's brand hex color.
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {PRESET_THEMES.map((theme) => {
                  const isSelected = currentThemeHex.toLowerCase() === theme.hex.toLowerCase();
                  return (
                    <button
                      key={theme.hex}
                      onClick={() => onThemeChange(theme.hex)}
                      className="glass-card"
                      style={{
                        padding: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        cursor: 'pointer',
                        borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                        boxShadow: isSelected ? '0 0 0 2px var(--brand-subtle)' : 'var(--shadow-sm)',
                        textAlign: 'left',
                      }}
                    >
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          backgroundColor: theme.hex,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {theme.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
