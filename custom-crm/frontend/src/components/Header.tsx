import React from 'react';
import { Plus, Upload, Settings, Search, Sparkles } from 'lucide-react';
import smartypantsLogo from '../assets/smartypants.png';
import { ThemeColorPicker } from './ThemeColorPicker';

interface HeaderProps {
  onOpenAddLead: () => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
  onOpenCommandPalette: () => void;
  currentThemeHex: string;
  onThemeChange: (hex: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenAddLead,
  onOpenImport,
  onOpenSettings,
  onOpenCommandPalette,
  currentThemeHex,
  onThemeChange,
}) => {
  return (
    <header className="glass-card" style={{ margin: '16px 20px 0 20px', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: '16px' }}>
      {/* Brand & Workspace Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <img
          src={smartypantsLogo}
          alt="Smartypants Medicine"
          style={{ height: '36px', objectFit: 'contain' }}
          onError={(e) => {
            // Fallback if image not rendered
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Smartypants Medicine
            </h1>
            <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', background: 'var(--brand-subtle)', color: 'var(--brand-primary)', borderRadius: '4px', border: '1px solid var(--brand-border)' }}>
              TWENTY CRM CORE
            </span>
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', margin: 0 }}>
            Direct Primary Care & Outreach Platform
          </p>
        </div>
      </div>

      {/* Center Search / Cmd+K Trigger */}
      <button
        onClick={onOpenCommandPalette}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-subtle)',
          padding: '7px 14px',
          borderRadius: '20px',
          color: 'var(--text-secondary)',
          fontSize: '13px',
          cursor: 'pointer',
          minWidth: '260px',
          justifyContent: 'space-between',
          transition: 'all 150ms ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--border-medium)';
          e.currentTarget.style.background = '#ffffff';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = 'var(--border-subtle)';
          e.currentTarget.style.background = 'var(--bg-subtle)';
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Search size={14} color="var(--text-tertiary)" />
          <span>Search leads, actions, stages...</span>
        </span>
        <kbd style={{ fontSize: '10px', background: '#ffffff', border: '1px solid var(--border-medium)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-secondary)' }}>
          ⌘K
        </kbd>
      </button>

      {/* Right Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* Dynamic Theme Color Picker */}
        <ThemeColorPicker currentHex={currentThemeHex} onSelectColor={onThemeChange} />

        {/* Import CSV/Excel */}
        <button className="btn btn-secondary" onClick={onOpenImport} title="Import CSV or Excel spreadsheet">
          <Upload size={15} />
          <span>Import</span>
        </button>

        {/* Add Lead */}
        <button className="btn btn-primary" onClick={onOpenAddLead} title="Add prospective patient">
          <Plus size={16} />
          <span>New Lead</span>
        </button>

        {/* Settings Drawer */}
        <button className="btn btn-secondary btn-icon" onClick={onOpenSettings} title="Settings & Practice SMTP">
          <Settings size={17} color="var(--text-secondary)" />
        </button>
      </div>
    </header>
  );
};
