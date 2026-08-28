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
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { DPCLead, NurtureStatus } from '../types';

interface ClassicAllLeadsTableProps {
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

export const ClassicAllLeadsTable: React.FC<ClassicAllLeadsTableProps> = ({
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
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);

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

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / recordsPerPage));
  const paginatedLeads = filteredLeads.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage);

  const handleExportCSV = () => {
    if (filteredLeads.length === 0) {
      alert('No patient records to export.');
      return;
    }

    const headers = ['Patient ID', 'First Name', 'Last Name', 'Email', 'Phone', 'City', 'Sex', 'Source', 'Stage', 'Date Added', 'Notes'];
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
    link.setAttribute('download', `smartypants_dpc_patients_${new Date().toISOString().split('T')[0]}.csv`);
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
          fontWeight: 700,
          color: isSorted ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
          cursor: 'pointer',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          borderBottom: '1px solid var(--hc-border)',
          backgroundColor: 'var(--hc-surface-recessed)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span>{title}</span>
          <ArrowUpDown size={11} color={isSorted ? 'var(--hc-brand)' : 'var(--hc-text-muted)'} />
        </div>
      </th>
    );
  };

  const getStageBadge = (st: NurtureStatus) => {
    switch (st) {
      case 'SIGNED_UP':
        return <span className="badge badge-success">Signed Up 🏆</span>;
      case 'OPTED_OUT':
        return <span className="badge badge-danger">Opted Out</span>;
      case 'NON_RESPONSIVE':
        return <span className="badge badge-warning">Non Responsive</span>;
      default:
        return <span className="badge badge-info">{st}</span>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Search & Action Bar */}
      <div
        className="classic-card"
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Search Box */}
          <div style={{ position: 'relative', width: '240px' }}>
            <Search
              size={13}
              color="var(--hc-text-muted)"
              style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="input-field"
              placeholder="Search patients or IDs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '28px', height: '30px', fontSize: '12px' }}
            />
          </div>

          {/* Source Filter Select */}
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', height: '30px', padding: '4px 8px', fontSize: '12px' }}
          >
            <option value="">All Sources</option>
            <option value="community">Community (D2C)</option>
            <option value="employer">Employer Sponsored</option>
          </select>

          {/* Stage Filter Select */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', height: '30px', padding: '4px 8px', fontSize: '12px' }}
          >
            <option value="">All Stages</option>
            <option value="W1-Day1">Day 1: Welcome</option>
            <option value="W1-Day3">Day 3: Savings</option>
            <option value="W1-Day7">Day 7: Enroll</option>
            <option value="W1-Day14">Day 14: Last Note</option>
            <option value="SIGNED_UP">Signed Up (Enrolled)</option>
            <option value="OPTED_OUT">Opted Out</option>
            <option value="NON_RESPONSIVE">Non Responsive</option>
          </select>
        </div>

        {/* Right Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--hc-text-muted)', marginRight: '6px' }}>
            Showing <strong>{filteredLeads.length}</strong> patient records
          </span>
          <button className="btn btn-secondary" onClick={handleExportCSV} title="Export CSV spreadsheet">
            <Download size={13} />
            <span>Export CSV</span>
          </button>
          <button className="btn btn-secondary" onClick={onOpenImport} title="Import CSV/Excel file">
            <Upload size={13} />
            <span>Smart Import</span>
          </button>
          <button className="btn btn-primary" onClick={onOpenAddLead}>
            <Plus size={14} />
            <span>New Patient</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Strip */}
      {selectedIds.length > 0 && (
        <div
          style={{
            padding: '8px 14px',
            backgroundColor: 'var(--hc-brand-subtle)',
            border: '1px solid var(--hc-brand-border)',
            borderRadius: 'var(--hc-radius)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--hc-brand)' }}>
            {selectedIds.length} patients selected
          </span>
          <button className="btn btn-subtle btn-sm" onClick={() => setSelectedIds([])}>
            Clear Selection
          </button>
        </div>
      )}

      {/* Dense High-Contrast Data Table Container */}
      <div className="classic-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr>
                <th style={{ width: '38px', padding: '10px 14px', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredLeads.length && filteredLeads.length > 0}
                    onChange={handleSelectAll}
                  />
                </th>
                {renderSortHeader('Patient ID', 'lead_ref_id')}
                {renderSortHeader('Patient Name', 'first_name')}
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--hc-text-secondary)', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  Funnel Stage
                </th>
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--hc-text-secondary)', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  Source
                </th>
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--hc-text-secondary)', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  Contact (Email & Phone)
                </th>
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--hc-text-secondary)', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  Location
                </th>
                {renderSortHeader('Date Added', 'date_added')}
                <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--hc-text-secondary)', textAlign: 'right', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--hc-border)', backgroundColor: 'var(--hc-surface-recessed)' }}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '36px', textAlign: 'center', color: 'var(--hc-text-muted)' }}>
                    No patient records found matching current criteria.
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => {
                  const isSelected = selectedIds.includes(lead.id);

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead)}
                      style={{
                        borderBottom: '1px solid var(--hc-border)',
                        backgroundColor: isSelected ? 'var(--hc-brand-subtle)' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'background-color 100ms ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--hc-surface-recessed)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = '#ffffff';
                      }}
                    >
                      <td style={{ padding: '10px 14px' }} onClick={(e) => handleToggleOne(lead.id, e)}>
                        <input type="checkbox" checked={isSelected} readOnly />
                      </td>

                      <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--hc-brand)', fontFamily: 'monospace' }}>
                        #{lead.lead_ref_id}
                      </td>

                      <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--hc-text-primary)' }}>
                        {lead.first_name} {lead.last_name || ''}
                      </td>

                      <td style={{ padding: '10px 14px' }} onClick={(e) => e.stopPropagation()}>
                        <select
                          value={lead.nurture_status}
                          onChange={(e) => onUpdateLeadStatus(lead, e.target.value as NurtureStatus)}
                          style={{
                            border: '1px solid var(--hc-border)',
                            borderRadius: 'var(--hc-radius)',
                            padding: '2px 6px',
                            background: '#ffffff',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            outline: 'none',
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

                      <td style={{ padding: '10px 14px' }}>
                        <span className="badge badge-source">{lead.source_tab || 'community'}</span>
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--hc-text-secondary)' }}>
                        <div>{lead.email || '—'}</div>
                        <div style={{ fontSize: '11px', color: 'var(--hc-text-muted)' }}>{lead.phone || ''}</div>
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--hc-text-secondary)' }}>
                        {lead.city || '—'}
                      </td>

                      <td style={{ padding: '10px 14px', color: 'var(--hc-text-muted)' }}>
                        {lead.date_added || '—'}
                      </td>

                      <td style={{ padding: '10px 14px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                          {lead.email && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => onOpenSendEmail(lead)}
                              title="Send DPC Email"
                              style={{ padding: '3px 6px' }}
                            >
                              <Mail size={12} color="var(--hc-brand)" />
                            </button>
                          )}
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => onSelectLead(lead)}
                            title="View Clinical Details"
                            style={{ padding: '3px 6px' }}
                          >
                            <Eye size={12} />
                          </button>
                          <button
                            className="btn btn-subtle btn-sm"
                            onClick={() => { if (confirm(`Delete patient record #${lead.lead_ref_id}?`)) onDeleteLead(lead); }}
                            title="Delete Record"
                            style={{ padding: '3px 6px', color: '#dc3545' }}
                          >
                            <Trash2 size={12} />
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

        {/* Table Pagination Bar */}
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--hc-surface-recessed)',
            borderTop: '1px solid var(--hc-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: 'var(--hc-text-secondary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Records per page:</span>
            <select
              value={recordsPerPage}
              onChange={(e) => { setRecordsPerPage(Number(e.target.value)); setCurrentPage(1); }}
              style={{
                border: '1px solid var(--hc-border)',
                borderRadius: 'var(--hc-radius)',
                padding: '2px 6px',
                fontSize: '12px',
                background: '#ffffff',
                outline: 'none',
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              style={{ padding: '3px 6px' }}
            >
              <ChevronLeft size={13} />
            </button>
            <button
              className="btn btn-secondary btn-sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              style={{ padding: '3px 6px' }}
            >
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
