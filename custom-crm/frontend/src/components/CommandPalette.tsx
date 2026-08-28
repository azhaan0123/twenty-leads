import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, Upload, Settings, User, Mail, Play, CheckCircle2 } from 'lucide-react';
import { DPCLead } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  leads: DPCLead[];
  onSelectLead: (lead: DPCLead) => void;
  onOpenAddLead: () => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
  onFilterStage: (stage: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  leads,
  onSelectLead,
  onOpenAddLead,
  onOpenImport,
  onOpenSettings,
  onFilterStage,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else onClose(); // parent handles toggle
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredLeads = query.trim()
    ? leads.filter(
        (l) =>
          l.first_name.toLowerCase().includes(query.toLowerCase()) ||
          (l.last_name && l.last_name.toLowerCase().includes(query.toLowerCase())) ||
          (l.email && l.email.toLowerCase().includes(query.toLowerCase())) ||
          (l.phone && l.phone.includes(query)) ||
          l.lead_ref_id.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const actions = [
    {
      id: 'add-lead',
      title: 'Create New Lead',
      subtitle: 'Add a new prospective patient manually',
      icon: Plus,
      run: () => { onOpenAddLead(); onClose(); },
    },
    {
      id: 'import',
      title: 'Import Spreadsheet (CSV / Excel)',
      subtitle: 'Smart upload with auto column mapping and dry-run preview',
      icon: Upload,
      run: () => { onOpenImport(); onClose(); },
    },
    {
      id: 'settings',
      title: 'Practice & SMTP Settings',
      subtitle: 'Configure clinic credentials, schedule, and theme palette',
      icon: Settings,
      run: () => { onOpenSettings(); onClose(); },
    },
    {
      id: 'stage-signed',
      title: 'View Signed Up Patients (Enrolled)',
      subtitle: 'Filter table/board to enrolled members',
      icon: CheckCircle2,
      run: () => { onFilterStage('SIGNED_UP'); onClose(); },
    },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-card animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '560px',
          background: '#ffffff',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-xl)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '480px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', gap: '10px' }}>
          <Search size={18} color="var(--text-tertiary)" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a patient name, email, or command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              width: '100%',
              border: 'none',
              outline: 'none',
              fontSize: '14px',
              color: 'var(--text-primary)',
              background: 'transparent',
            }}
          />
          <kbd style={{ fontSize: '10px', background: '#f1f5f9', border: '1px solid var(--border-subtle)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-secondary)' }}>
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div style={{ overflowY: 'auto', padding: '8px' }}>
          {/* Matched Leads */}
          {filteredLeads.length > 0 && (
            <div style={{ marginBottom: '10px' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-tertiary)', padding: '6px 10px', textTransform: 'uppercase' }}>
                Leads & Patients ({filteredLeads.length})
              </div>
              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  onClick={() => { onSelectLead(lead); onClose(); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--brand-subtle)', color: 'var(--brand-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '11px' }}>
                      #{lead.lead_ref_id}
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {lead.first_name} {lead.last_name || ''}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        {lead.email || lead.phone || 'No direct contact'}
                      </div>
                    </div>
                  </div>
                  <span className="badge badge-source">{lead.nurture_status}</span>
                </div>
              ))}
            </div>
          )}

          {/* Quick Actions */}
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-tertiary)', padding: '6px 10px', textTransform: 'uppercase' }}>
              Quick Commands
            </div>
            {actions.map((act) => {
              const Icon = act.icon;
              return (
                <div
                  key={act.id}
                  onClick={act.run}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                >
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={14} color="var(--text-secondary)" />
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>{act.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{act.subtitle}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
