import React, { useState } from 'react';
import {
  X,
  Mail,
  Phone,
  MapPin,
  Calendar,
  User,
  Edit2,
  Trash2,
  CheckCircle2,
  Send,
  Building2,
  Sparkles,
  Layers,
  Activity,
  FileSpreadsheet,
} from 'lucide-react';
import { DPCLead, NurtureStatus } from '../types';
import { ActivityTimeline } from './ActivityTimeline';
import { STAGES_CONFIG } from './KanbanView';

interface LeadDetailDrawerProps {
  lead: DPCLead | null;
  onClose: () => void;
  onEditLead: (lead: DPCLead) => void;
  onDeleteLead: (lead: DPCLead) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
  onUpdateLeadStatus: (lead: DPCLead, status: NurtureStatus) => void;
  onAddNote: (leadId: number, noteText: string) => Promise<void>;
}

export const LeadDetailDrawer: React.FC<LeadDetailDrawerProps> = ({
  lead,
  onClose,
  onEditLead,
  onDeleteLead,
  onOpenSendEmail,
  onUpdateLeadStatus,
  onAddNote,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'extra'>('overview');

  if (!lead) return null;

  const currentStageConfig = STAGES_CONFIG.find((s) => s.id === lead.nurture_status) || STAGES_CONFIG[0];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            background: '#ffffff',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--brand-primary)' }}>
                #{lead.lead_ref_id}
              </span>
              <span className="badge badge-source">{lead.source_tab || 'Community'}</span>
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {lead.first_name} {lead.last_name || ''}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button className="btn btn-secondary btn-icon" onClick={() => onEditLead(lead)} title="Edit Lead">
              <Edit2 size={15} color="var(--text-secondary)" />
            </button>
            <button
              className="btn btn-secondary btn-icon"
              onClick={() => {
                if (confirm(`Delete lead #${lead.lead_ref_id}?`)) {
                  onDeleteLead(lead);
                  onClose();
                }
              }}
              title="Delete Lead"
            >
              <Trash2 size={15} color="#dc2626" />
            </button>
            <button className="btn btn-subtle btn-icon" onClick={onClose} title="Close drawer">
              <X size={18} color="var(--text-secondary)" />
            </button>
          </div>
        </div>

        {/* Stage Progress Bar & Switcher */}
        <div
          style={{
            padding: '12px 24px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Current Funnel Stage:
          </div>
          <select
            value={lead.nurture_status}
            onChange={(e) => onUpdateLeadStatus(lead, e.target.value as NurtureStatus)}
            className={`badge ${currentStageConfig.badgeClass}`}
            style={{ border: 'none', cursor: 'pointer', outline: 'none', padding: '4px 10px', fontSize: '12px' }}
          >
            {STAGES_CONFIG.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Action Bar */}
        <div style={{ padding: '12px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: '10px' }}>
          {lead.email && (
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => onOpenSendEmail(lead)}
            >
              <Mail size={14} />
              <span>Send Drip Email</span>
            </button>
          )}
          {lead.phone && (
            <a
              href={`tel:${lead.phone}`}
              className="btn btn-secondary"
              style={{ textDecoration: 'none' }}
            >
              <Phone size={14} />
              <span>Call</span>
            </a>
          )}
        </div>

        {/* Tab Switcher */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', padding: '0 24px' }}>
          {[
            { id: 'overview', label: 'Lead Details', icon: User },
            { id: 'timeline', label: `Activity (${lead.activities_json?.length || 0})`, icon: Activity },
            { id: 'extra', label: `Custom Fields (${Object.keys(lead.extra_data || {}).length})`, icon: FileSpreadsheet },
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
                  fontSize: '13px',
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

        {/* Drawer Body Content */}
        <div style={{ padding: '20px 24px', flex: 1, overflowY: 'auto' }}>
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Contact Information Card */}
              <div className="glass-card" style={{ padding: '16px' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>
                  Contact Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '13px' }}>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Email Address</div>
                    <div style={{ fontWeight: 500, color: lead.email ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
                      {lead.email || 'None provided'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Phone Number</div>
                    <div style={{ fontWeight: 500, color: lead.phone ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
                      {lead.phone || 'None provided'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>City / Location</div>
                    <div style={{ fontWeight: 500 }}>{lead.city || '—'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Gender / Sex</div>
                    <div style={{ fontWeight: 500 }}>{lead.sex || '—'}</div>
                  </div>
                </div>
              </div>

              {/* Attribution & Intake */}
              <div className="glass-card" style={{ padding: '16px' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>
                  Attribution & Intake Info
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '13px' }}>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>How They Found Us</div>
                    <div style={{ fontWeight: 500 }}>{lead.how_they_found_us || '—'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Initial Contact Date</div>
                    <div style={{ fontWeight: 500 }}>{lead.initial_contact_date || '—'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Assigned Care Coordinator</div>
                    <div style={{ fontWeight: 500 }}>{lead.sm_team_member || 'Unassigned'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>Last Email Sent</div>
                    <div style={{ fontWeight: 500 }}>
                      {lead.last_email_sent_at ? new Date(lead.last_email_sent_at).toLocaleDateString() : 'Never'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Clinical & Intake Notes */}
              <div className="glass-card" style={{ padding: '16px' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
                  Notes & Details
                </h3>
                <p style={{ fontSize: '13px', color: lead.notes ? 'var(--text-secondary)' : 'var(--text-tertiary)', margin: 0, whiteSpace: 'pre-wrap' }}>
                  {lead.notes || 'No internal notes added yet.'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'timeline' && (
            <ActivityTimeline
              activities={lead.activities_json || []}
              onAddNote={(note) => onAddNote(lead.id, note)}
            />
          )}

          {activeTab === 'extra' && (
            <div>
              {Object.keys(lead.extra_data || {}).length === 0 ? (
                <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '12px' }}>
                  No extra custom fields imported for this lead.
                </div>
              ) : (
                <div className="glass-card" style={{ padding: '16px' }}>
                  <table style={{ width: '100%', fontSize: '13px' }}>
                    <tbody>
                      {Object.entries(lead.extra_data).map(([k, v]) => (
                        <tr key={k} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '8px 0', fontWeight: 600, color: 'var(--text-secondary)', width: '40%' }}>
                            {k.replace(/_/g, ' ')}
                          </td>
                          <td style={{ padding: '8px 0', color: 'var(--text-primary)' }}>
                            {String(v)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
