import React, { useState } from 'react';
import {
  X,
  Phone,
  Mail,
  Edit2,
  Trash2,
  Send,
  Calendar,
  Activity,
  Tag,
  Building2,
  User,
  Plus,
  Clock,
} from 'lucide-react';
import { DPCLead, NurtureStatus } from '../types';
import { ActivityTimeline } from './ActivityTimeline';

interface LeadDetailDrawerProps {
  lead: DPCLead | null;
  onClose: () => void;
  onEditLead: (lead: DPCLead) => void;
  onDeleteLead: (lead: DPCLead) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
  onUpdateLeadStatus: (lead: DPCLead, nextStatus: NurtureStatus) => void;
  onAddNote: (leadId: number, note: string) => Promise<void>;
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
  const [activeTab, setActiveTab] = useState<'details' | 'activities' | 'extra'>('details');
  const [newNoteText, setNewNoteText] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);

  if (!lead) return null;

  const handleAddQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    setIsAddingNote(true);
    try {
      await onAddNote(lead.id, newNoteText.trim());
      setNewNoteText('');
    } catch (err: any) {
      alert('Error adding note: ' + err.message);
    } finally {
      setIsAddingNote(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--hc-border)',
            backgroundColor: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 800,
                color: 'var(--hc-brand)',
                backgroundColor: 'var(--hc-brand-subtle)',
                padding: '3px 8px',
                borderRadius: 'var(--hc-radius)',
                border: '1px solid var(--hc-brand-border)',
                fontFamily: 'monospace',
              }}
            >
              #{lead.lead_ref_id}
            </span>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--hc-text-primary)' }}>
                {lead.first_name} {lead.last_name || ''}
              </h2>
              <span className="badge badge-source" style={{ fontSize: '10px' }}>
                {lead.source_tab || 'Community'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => onEditLead(lead)} title="Edit Record">
              <Edit2 size={13} />
            </button>
            <button
              className="btn btn-subtle btn-sm"
              onClick={() => { if (confirm(`Delete patient #${lead.lead_ref_id}?`)) onDeleteLead(lead); }}
              title="Delete Record"
              style={{ color: '#dc3545' }}
            >
              <Trash2 size={13} />
            </button>
            <button className="btn btn-subtle btn-icon" onClick={onClose} style={{ marginLeft: '4px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Quick Clinical Actions Strip */}
        <div
          style={{
            padding: '10px 20px',
            backgroundColor: 'var(--hc-surface-recessed)',
            borderBottom: '1px solid var(--hc-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {lead.email && (
              <button className="btn btn-primary btn-sm" onClick={() => onOpenSendEmail(lead)}>
                <Send size={12} />
                <span>Send DPC Email</span>
              </button>
            )}
            {lead.phone && (
              <a href={`tel:${lead.phone}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                <Phone size={12} />
                <span>Call Patient</span>
              </a>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', fontWeight: 600 }}>
              Stage:
            </span>
            <select
              value={lead.nurture_status}
              onChange={(e) => onUpdateLeadStatus(lead, e.target.value as NurtureStatus)}
              style={{
                border: '1px solid var(--hc-border)',
                borderRadius: 'var(--hc-radius)',
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 600,
                backgroundColor: '#ffffff',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="W1-Day1">Day 1: Welcome</option>
              <option value="W1-Day3">Day 3: Savings</option>
              <option value="W1-Day7">Day 7: Enroll</option>
              <option value="W1-Day14">Day 14: Last Note</option>
              <option value="SIGNED_UP">Signed Up 🏆</option>
              <option value="OPTED_OUT">Opted Out</option>
              <option value="NON_RESPONSIVE">Non Responsive</option>
            </select>
          </div>
        </div>

        {/* Tab Navigation Strip */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--hc-border)',
            backgroundColor: '#ffffff',
            padding: '0 20px',
          }}
        >
          {[
            { id: 'details', label: 'Patient Details' },
            { id: 'activities', label: `Activity History (${lead.activities_json?.length || 0})` },
            { id: 'extra', label: 'Custom Fields' },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  padding: '10px 14px',
                  fontSize: '12px',
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                  borderBottom: isSelected ? '2px solid var(--hc-brand)' : '2px solid transparent',
                  background: 'transparent',
                  borderTop: 'none',
                  borderLeft: 'none',
                  borderRight: 'none',
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Drawer Body Content */}
        <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'details' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Demographics Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  backgroundColor: 'var(--hc-surface-recessed)',
                  padding: '14px',
                  borderRadius: 'var(--hc-radius)',
                  border: '1px solid var(--hc-border)',
                }}
              >
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Email Address</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>{lead.email || '—'}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Phone Number</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>{lead.phone || '—'}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Location / City</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>{lead.city || '—'}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Referral Channel</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>{lead.how_they_found_us || '—'}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Date Added</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>{lead.date_added || '—'}</span>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--hc-text-muted)', display: 'block' }}>Last Email Dispatched</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--hc-text-primary)' }}>
                    {lead.last_email_sent_at ? new Date(lead.last_email_sent_at).toLocaleString() : 'Never'}
                  </span>
                </div>
              </div>

              {/* Clinical Intake Notes */}
              <div>
                <h4 style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--hc-text-heading)', marginBottom: '6px' }}>
                  Clinical Intake Notes
                </h4>
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--hc-border)',
                    borderRadius: 'var(--hc-radius)',
                    padding: '12px',
                    fontSize: '12px',
                    color: 'var(--hc-text-secondary)',
                    lineHeight: 1.5,
                    minHeight: '60px',
                  }}
                >
                  {lead.notes || 'No intake notes recorded for this patient.'}
                </div>
              </div>

              {/* Quick Note Composer */}
              <form onSubmit={handleAddQuickNote}>
                <h4 style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--hc-text-heading)', marginBottom: '6px' }}>
                  Log Care Coordination Note
                </h4>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Log a callback, consultation note, or clinical question..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={isAddingNote}>
                    <Plus size={14} />
                    <span>Log</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'activities' && (
            <ActivityTimeline
              activities={lead.activities_json || []}
              onAddNote={(note) => onAddNote(lead.id, note)}
            />
          )}

          {activeTab === 'extra' && (
            <div>
              {lead.extra_data && Object.keys(lead.extra_data).length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {Object.entries(lead.extra_data).map(([k, v]) => (
                    <div
                      key={k}
                      style={{
                        padding: '10px 12px',
                        backgroundColor: 'var(--hc-surface-recessed)',
                        borderRadius: 'var(--hc-radius)',
                        border: '1px solid var(--hc-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                      }}
                    >
                      <span style={{ fontWeight: 600, color: 'var(--hc-text-secondary)' }}>{k}</span>
                      <span style={{ color: 'var(--hc-text-primary)' }}>{String(v)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--hc-text-muted)', padding: '36px', fontSize: '12px' }}>
                  No custom spreadsheet fields present for this record.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
