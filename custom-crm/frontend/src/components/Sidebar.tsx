import React from 'react';
import {
  Kanban,
  Users,
  Settings,
  Upload,
  Search,
  ChevronLeft,
  ChevronRight,
  Database,
} from 'lucide-react';
import smartypantsLogo from '../assets/smartypants.png';

export type WorkspaceTab = 'pipeline' | 'leads' | 'settings';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenImport: () => void;
  onOpenCommandPalette: () => void;
  leadsCount: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenImport,
  onOpenCommandPalette,
  leadsCount,
  isCollapsed,
  onToggleCollapse,
}) => {
  return (
    <aside
      style={{
        width: isCollapsed ? '68px' : '240px',
        backgroundColor: '#ffffff',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        transition: 'width 200ms cubic-bezier(0.4, 0, 0.2, 1)',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {/* Workspace Header */}
      <div
        style={{
          padding: isCollapsed ? '16px 10px' : '16px 18px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          height: '64px',
        }}
      >
        {!isCollapsed ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
            <img
              src={smartypantsLogo}
              alt="Smartypants Medicine"
              style={{ width: '28px', height: '28px', objectFit: 'contain' }}
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                Smartypants Medicine
              </div>
              <div style={{ fontSize: '10px', color: 'var(--brand-primary)', fontWeight: 600 }}>
                DPC WORKSPACE
              </div>
            </div>
          </div>
        ) : (
          <img
            src={smartypantsLogo}
            alt="Smartypants Medicine"
            style={{ width: '28px', height: '28px', objectFit: 'contain' }}
            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
          />
        )}
      </div>

      {/* Quick Search Button (⌘K) */}
      <div style={{ padding: isCollapsed ? '12px 10px' : '12px 14px' }}>
        <button
          onClick={onOpenCommandPalette}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'space-between',
            gap: '8px',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '7px 10px',
            color: 'var(--text-secondary)',
            fontSize: '12px',
            cursor: 'pointer',
            transition: 'all 150ms ease',
          }}
          title="Search leads & actions (⌘K)"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Search size={14} color="var(--text-tertiary)" />
            {!isCollapsed && <span>Search CRM...</span>}
          </div>
          {!isCollapsed && (
            <kbd style={{ fontSize: '9px', background: '#ffffff', border: '1px solid var(--border-medium)', padding: '1px 5px', borderRadius: '4px', color: 'var(--text-tertiary)' }}>
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Navigation Section */}
      <div style={{ padding: '0 10px', flex: 1, overflowY: 'auto' }}>
        {!isCollapsed && (
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-tertiary)', padding: '8px 8px 4px 8px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Workspace
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {/* Pipeline */}
          <button
            onClick={() => onSelectTab('pipeline')}
            title={isCollapsed ? 'Pipeline' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              width: '100%',
              padding: isCollapsed ? '10px' : '8px 12px',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              backgroundColor: activeTab === 'pipeline' ? 'var(--brand-subtle)' : 'transparent',
              color: activeTab === 'pipeline' ? 'var(--brand-primary)' : 'var(--text-secondary)',
              fontWeight: activeTab === 'pipeline' ? 600 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'all 120ms ease',
            }}
            onMouseEnter={(e) => {
              if (activeTab !== 'pipeline') e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
            }}
            onMouseLeave={(e) => {
              if (activeTab !== 'pipeline') e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Kanban size={16} color={activeTab === 'pipeline' ? 'var(--brand-primary)' : 'var(--text-secondary)'} />
              {!isCollapsed && <span>Pipeline</span>}
            </div>
          </button>

          {/* All Leads */}
          <button
            onClick={() => onSelectTab('leads')}
            title={isCollapsed ? 'All Leads' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              width: '100%',
              padding: isCollapsed ? '10px' : '8px 12px',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              backgroundColor: activeTab === 'leads' ? 'var(--brand-subtle)' : 'transparent',
              color: activeTab === 'leads' ? 'var(--brand-primary)' : 'var(--text-secondary)',
              fontWeight: activeTab === 'leads' ? 600 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'all 120ms ease',
            }}
            onMouseEnter={(e) => {
              if (activeTab !== 'leads') e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
            }}
            onMouseLeave={(e) => {
              if (activeTab !== 'leads') e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Users size={16} color={activeTab === 'leads' ? 'var(--brand-primary)' : 'var(--text-secondary)'} />
              {!isCollapsed && <span>All Leads</span>}
            </div>

            {!isCollapsed && leadsCount > 0 && (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  backgroundColor: activeTab === 'leads' ? '#ffffff' : '#f1f5f9',
                  color: activeTab === 'leads' ? 'var(--brand-primary)' : 'var(--text-secondary)',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {leadsCount}
              </span>
            )}
          </button>
        </div>

        {/* Management Section */}
        <div style={{ marginTop: '20px' }}>
          {!isCollapsed && (
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-tertiary)', padding: '8px 8px 4px 8px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Data & Settings
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {/* Import Data */}
            <button
              onClick={onOpenImport}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                gap: '10px',
                width: '100%',
                padding: isCollapsed ? '10px' : '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
                fontWeight: 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-hover)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              title="Import Spreadsheet (CSV / Excel)"
            >
              <Upload size={16} color="var(--text-secondary)" />
              {!isCollapsed && <span>Import Data</span>}
            </button>

            {/* Settings */}
            <button
              onClick={() => onSelectTab('settings')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                gap: '10px',
                width: '100%',
                padding: isCollapsed ? '10px' : '8px 12px',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                backgroundColor: activeTab === 'settings' ? 'var(--brand-subtle)' : 'transparent',
                color: activeTab === 'settings' ? 'var(--brand-primary)' : 'var(--text-secondary)',
                fontWeight: activeTab === 'settings' ? 600 : 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                if (activeTab !== 'settings') e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
              }}
              onMouseLeave={(e) => {
                if (activeTab !== 'settings') e.currentTarget.style.backgroundColor = 'transparent';
              }}
              title="Settings & Practice SMTP"
            >
              <Settings size={16} color={activeTab === 'settings' ? 'var(--brand-primary)' : 'var(--text-secondary)'} />
              {!isCollapsed && <span>Settings</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Sidebar Footer */}
      <div
        style={{
          padding: '12px 14px',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
        }}
      >
        {!isCollapsed ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#059669', boxShadow: '0 0 6px #059669' }} />
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              BigQuery <strong>Streaming</strong>
            </div>
          </div>
        ) : (
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#059669' }} title="BigQuery Live Streaming Active" />
        )}

        <button
          onClick={onToggleCollapse}
          className="btn btn-subtle btn-icon"
          style={{ padding: '4px' }}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>
    </aside>
  );
};
