import React, { useState } from 'react';
import {
  Users,
  Plus,
  Upload,
  Download,
  Search,
  RefreshCw,
  Mail,
  Trash2,
  Eye,
  CheckCircle2,
  ArrowUpDown,
  Filter,
} from 'lucide-react';
import { DPCLead, NurtureStatus, SourceTab } from '../types';

interface AllLeadsViewProps {
  leads: DPCLead[];
  onSelectLead: (lead: DPCLead) => void;
  onOpenAddLead: () => void;
  onOpenImport: () => void;
  onUpdateLeadStatus: (lead: DPCLead, nextStatus: NurtureStatus) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
  onDeleteLead: (lead: DPCLead) => void;
  sortBy: string;
  sortDir: string;
  onSortChange: (col: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const AllLeadsView: React.FC<AllLeadsViewProps> = ({
  leads,
  onSelectLead,
  onOpenAddLead,
  onOpenImport,
  onUpdateLeadStatus,
  onOpenSendEmail,
  onDeleteLead,
  sortBy,
  sortDir,
  onSortChange,
  onRefresh,
  isRefreshing,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const filteredLeads = leads.filter((lead) => {
    if (sourceFilter && lead.source_tab !== sourceFilter) return false;
    if (statusFilter && lead.nurture_status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        lead.first_name.toLowerCase().includes(q) ||
        (lead.last_name && lead.last_name.toLowerCase().includes(q)) ||
        (lead.email && lead.email.toLowerCase().includes(q)) ||
        (lead.phone && lead.phone.includes(q)) ||
        lead.lead_ref_id.toLowerCase().includes(q) ||
        (lead.city && lead.city.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleExportCSV = () => {
    if (filteredLeads.length === 0) {
      alert('No leads to export.');
      return;
    }

    const headers = ['Lead ID', 'First Name', 'Last Name', 'Email', 'Phone', 'City', 'Sex', 'Source', 'Stage', 'Date Added', 'Notes'];
    const rows = filteredLeads.map((l) => [
      l.lead_ref_id,
      l.first_name,
      l.last_name || '',
      l.email || '',
      l.phone || '',
      l.city || '',
      l.sex || '',
      l.source_tab || '',
      l.nurture_status,
      l.date_added || '',
      `"${(l.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `smartypants_leads_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(filteredLeads.map((l) => l.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleOne = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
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
    <div style={{ padding: '0 24px 24px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            All Leads & Prospective Members
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', margin: 0 }}>
            Comprehensive directory of all community and employer inquiries ({filteredLeads.length} total)
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button className="btn btn-secondary" onClick={handleExportCSV} title="Export to CSV spreadsheet">
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button className="btn btn-secondary" onClick={onOpenImport}>
            <Upload size={14} />
            <span>Import</span>
          </button>
          <button className="btn btn-primary" onClick={onOpenAddLead}>
            <Plus size={15} />
            <span>New Lead</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Source Tabs */}
          <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
            {[
              { id: '', label: 'All Sources' },
              { id: 'community', label: 'Community' },
              { id: 'employer', label: 'Employer' },
            ].map((tab) => {
              const isActive = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSourceFilter(tab.id)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: isActive ? 600 : 500,
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    backgroundColor: isActive ? '#ffffff' : 'transparent',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Stage Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', padding: '5px 10px', fontSize: '12px', height: '32px' }}
          >
            <option value="">All Stages</option>
            <option value="W1-Day1">Day 1: Welcome</option>
            <option value="W1-Day3">Day 3: Savings</option>
            <option value="W1-Day7">Day 7: Enroll</option>
            <option value="W1-Day14">Day 14: Last Note</option>
            <option value="SIGNED_UP">Signed Up 🏆</option>
            <option value="OPTED_OUT">Opted Out</option>
            <option value="NON_RESPONSIVE">Non Responsive</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} color="var(--text-tertiary)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Search leads..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '30px', height: '32px', fontSize: '12px' }}
            />
          </div>

          <button className="btn btn-secondary btn-icon" onClick={onRefresh} disabled={isRefreshing} style={{ height: '32px', width: '32px' }}>
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div style={{ padding: '10px 16px', backgroundColor: 'var(--brand-subtle)', border: '1px solid var(--brand-border)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--brand-primary)' }}>
            {selectedIds.length} leads selected
          </span>
          <button className="btn btn-subtle btn-sm" onClick={() => setSelectedIds([])}>
            Clear
          </button>
        </div>
      )}

      {/* Table Grid */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr>
                <th style={{ width: '40px', padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredLeads.length && filteredLeads.length > 0}
                    onChange={handleSelectAll}
                  />
                </th>
                {renderSortHeader('Lead Ref', 'lead_ref_id')}
                {renderSortHeader('Patient Name', 'first_name')}
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                  Funnel Stage
                </th>
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                  Source
                </th>
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc' }}>
                  Email & Phone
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
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
                    No leads found matching current filters.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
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
                        <input type="checkbox" checked={isSelected} readOnly />
                      </td>

                      <td style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--brand-primary)' }}>
                        #{lead.lead_ref_id}
                      </td>

                      <td style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {lead.first_name} {lead.last_name || ''}
                      </td>

                      <td style={{ padding: '12px 14px' }} onClick={(e) => e.stopPropagation()}>
                        <select
                          value={lead.nurture_status}
                          onChange={(e) => onUpdateLeadStatus(lead, e.target.value as NurtureStatus)}
                          className="badge"
                          style={{
                            border: '1px solid var(--border-subtle)',
                            cursor: 'pointer',
                            padding: '3px 8px',
                            background: '#ffffff',
                            color: 'var(--text-primary)',
                            fontSize: '11px',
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
                      </td>

                      <td style={{ padding: '12px 14px' }}>
                        <span className="badge badge-source">{lead.source_tab || 'community'}</span>
                      </td>

                      <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>
                        <div>{lead.email || '—'}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{lead.phone || ''}</div>
                      </td>

                      <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>
                        {lead.city || '—'}
                      </td>

                      <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', fontSize: '12px' }}>
                        {lead.date_added || '—'}
                      </td>

                      <td style={{ padding: '12px 14px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                          {lead.email && (
                            <button className="btn btn-secondary btn-sm" onClick={() => onOpenSendEmail(lead)} title="Send Email">
                              <Mail size={13} />
                            </button>
                          )}
                          <button className="btn btn-secondary btn-sm" onClick={() => onSelectLead(lead)} title="View Details">
                            <Eye size={13} />
                          </button>
                          <button
                            className="btn btn-subtle btn-sm"
                            onClick={() => { if (confirm(`Delete lead #${lead.lead_ref_id}?`)) onDeleteLead(lead); }}
                            title="Delete Lead"
                            style={{ color: '#dc2626' }}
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
    </div>
  );
};
