import React, { useState } from 'react';
import {
  ArrowUpDown,
  Mail,
  MoreVertical,
  Eye,
  Trash2,
  CheckCircle2,
  ChevronDown,
  Clock,
} from 'lucide-react';
import { DPCLead, NurtureStatus } from '../types';

interface TableViewProps {
  leads: DPCLead[];
  onSelectLead: (lead: DPCLead) => void;
  onUpdateLeadStatus: (lead: DPCLead, nextStatus: NurtureStatus) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
  onDeleteLead: (lead: DPCLead) => void;
  sortBy: string;
  sortDir: string;
  onSortChange: (col: string) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  leads,
  onSelectLead,
  onUpdateLeadStatus,
  onOpenSendEmail,
  onDeleteLead,
  sortBy,
  sortDir,
  onSortChange,
}) => {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(leads.map((l) => l.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleOne = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const getStageBadgeClass = (status: NurtureStatus) => {
    switch (status) {
      case 'W1-Day1': return 'badge-w1-day1';
      case 'W1-Day3': return 'badge-w1-day3';
      case 'W1-Day7': return 'badge-w1-day7';
      case 'W1-Day14': return 'badge-w1-day14';
      case 'SIGNED_UP': return 'badge-signed-up';
      case 'OPTED_OUT': return 'badge-opted-out';
      case 'NON_RESPONSIVE': return 'badge-non-responsive';
      default: return 'badge-source';
    }
  };

  const renderSortHeader = (title: string, colKey: string) => {
    const isSorted = sortBy === colKey;
    return (
      <th
        onClick={() => onSortChange(colKey)}
        style={{
          padding: '10px 14px',
          textAlign: 'left',
          fontSize: '11px',
          fontWeight: 600,
          color: isSorted ? 'var(--brand-primary)' : 'var(--text-secondary)',
          cursor: 'pointer',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: '#f8fafc',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span>{title}</span>
          <ArrowUpDown size={12} color={isSorted ? 'var(--brand-primary)' : 'var(--text-tertiary)'} />
        </div>
      </th>
    );
  };

  return (
    <div className="glass-card" style={{ margin: '0 20px 24px 20px', overflow: 'hidden' }}>
      {/* Bulk Action Bar (when rows selected) */}
      {selectedIds.length > 0 && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--brand-subtle)',
            borderBottom: '1px solid var(--brand-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--brand-primary)' }}>
            {selectedIds.length} {selectedIds.length === 1 ? 'lead' : 'leads'} selected
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                alert(`Batch email modal for ${selectedIds.length} leads.`);
              }}
            >
              <Mail size={13} />
              <span>Bulk Email</span>
            </button>
            <button className="btn btn-subtle btn-sm" onClick={() => setSelectedIds([])}>
              Clear selection
            </button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr>
              <th style={{ width: '40px', padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                <input
                  type="checkbox"
                  checked={selectedIds.length === leads.length && leads.length > 0}
                  onChange={handleSelectAll}
                  style={{ cursor: 'pointer' }}
                />
              </th>
              {renderSortHeader('Lead Ref', 'lead_ref_id')}
              {renderSortHeader('Patient Name', 'first_name')}
              <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                Stage
              </th>
              <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                Source
              </th>
              <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                Contact Info
              </th>
              <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                City
              </th>
              {renderSortHeader('Date Added', 'date_added')}
              <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {leads.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                  No leads found matching current filters.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const isSelected = selectedIds.includes(lead.id);

                return (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead)}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      backgroundColor: isSelected ? 'var(--brand-subtle)' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'background-color 100ms ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.backgroundColor = '#ffffff';
                    }}
                  >
                    <td style={{ padding: '12px 14px' }} onClick={(e) => handleToggleOne(lead.id, e)}>
                      <input type="checkbox" checked={isSelected} readOnly style={{ cursor: 'pointer' }} />
                    </td>

                    {/* Ref ID */}
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--brand-primary)' }}>
                      #{lead.lead_ref_id}
                    </td>

                    {/* Name */}
                    <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {lead.first_name} {lead.last_name || ''}
                    </td>

                    {/* Stage Dropdown */}
                    <td style={{ padding: '12px 14px' }} onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.nurture_status}
                        onChange={(e) => onUpdateLeadStatus(lead, e.target.value as NurtureStatus)}
                        className={`badge ${getStageBadgeClass(lead.nurture_status)}`}
                        style={{ border: 'none', cursor: 'pointer', outline: 'none' }}
                      >
                        <option value="W1-Day1">Day 1: Welcome</option>
                        <option value="W1-Day3">Day 3: Savings</option>
                        <option value="W1-Day7">Day 7: Enroll</option>
                        <option value="W1-Day14">Day 14: Last Note</option>
                        <option value="SIGNED_UP">Signed Up 🏆</option>
                        <option value="OPTED_OUT">Opted Out</option>
                        <option value="NON_RESPONSIVE">Non Responsive</option>
                      </select>
                    </td>

                    {/* Source */}
                    <td style={{ padding: '12px 14px' }}>
                      <span className="badge badge-source">{lead.source_tab || 'community'}</span>
                    </td>

                    {/* Email & Phone */}
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>
                      <div>{lead.email || '—'}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{lead.phone || ''}</div>
                    </td>

                    {/* City */}
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>
                      {lead.city || '—'}
                    </td>

                    {/* Date Added */}
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', fontSize: '12px' }}>
                      {lead.date_added || '—'}
                    </td>

                    {/* Action buttons */}
                    <td style={{ padding: '12px 14px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                        {lead.email && (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenSendEmail(lead)}
                            title="Send Email / Drip"
                            style={{ padding: '5px 8px' }}
                          >
                            <Mail size={13} />
                          </button>
                        )}
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectLead(lead)}
                          title="View Details"
                          style={{ padding: '5px 8px' }}
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          className="btn btn-subtle btn-sm"
                          onClick={() => {
                            if (confirm(`Delete lead #${lead.lead_ref_id} (${lead.first_name})?`)) {
                              onDeleteLead(lead);
                            }
                          }}
                          title="Delete Lead"
                          style={{ padding: '5px 8px', color: '#dc2626' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
