import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Activity,
  FileText,
  BadgeDollarSign,
  ClipboardCheck,
  MessageSquare,
  LayoutGrid,
  ChevronDown,
  HelpCircle,
  Settings,
} from 'lucide-react';
import { WorkspaceTab } from './Sidebar';

interface ClassicHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenSettings: () => void;
}

export const ClassicHeader: React.FC<ClassicHeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
}) => {
  const [isAppsMenuOpen, setIsAppsMenuOpen] = useState(false);

  const navItems = [
    { id: 'pipeline' as WorkspaceTab, icon: LayoutDashboard, label: 'Pipeline Funnel' },
    { id: 'leads' as WorkspaceTab, icon: Users, label: 'All Leads Directory' },
    { id: 'settings' as WorkspaceTab, icon: Settings, label: 'Practice & SMTP Settings' },
  ];

  return (
    <header
      style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid var(--hc-border)',
        padding: '0 24px',
        height: '56px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: 'var(--hc-shadow-2xs)',
      }}
    >
      {/* Left: Brand Identity */}
      <div
        onClick={() => onSelectTab('pipeline')}
        style={{
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          lineHeight: 1.1,
          userSelect: 'none',
        }}
      >
        <span
          style={{
            color: 'var(--hc-brand)',
            fontWeight: 800,
            fontSize: '18px',
            fontFamily: 'var(--font-serif)',
            fontStyle: 'italic',
            letterSpacing: '-0.02em',
          }}
        >
          SMARTYPANTS DPC
        </span>
        <span style={{ fontSize: '10px', color: 'var(--hc-text-muted)', fontWeight: 500, letterSpacing: '0.04em' }}>
          Action Centre Classic
        </span>
      </div>

      {/* Center: Magenta Active Nav Strip */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: '4px', height: '100%' }}>
        {navItems.map((item) => {
          const isSelected = activeTab === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              title={item.label}
              style={{
                height: '100%',
                padding: '0 16px',
                background: 'transparent',
                border: 'none',
                borderBottom: isSelected ? '2px solid var(--hc-brand)' : '2px solid transparent',
                color: isSelected ? 'var(--hc-brand)' : 'var(--hc-text-muted)',
                fontWeight: isSelected ? 700 : 500,
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'all 120ms ease',
              }}
              onMouseEnter={(e) => {
                if (!isSelected) e.currentTarget.style.color = 'var(--hc-brand)';
              }}
              onMouseLeave={(e) => {
                if (!isSelected) e.currentTarget.style.color = 'var(--hc-text-muted)';
              }}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Controls & Profile Cluster */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Workspace Portal Pill */}
        <button
          onClick={() => onSelectTab('pipeline')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 700,
            padding: '6px 12px',
            borderRadius: 'var(--hc-radius)',
            backgroundColor: 'var(--hc-brand)',
            color: '#ffffff',
            border: 'none',
            boxShadow: 'var(--hc-shadow-2xs)',
            cursor: 'pointer',
          }}
          title="Direct Primary Care Workspace"
        >
          <LayoutGrid size={14} />
          <span>DPC Portal</span>
        </button>

        {/* Org Switcher */}
        <button
          onClick={onOpenSettings}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: 'var(--hc-radius)',
            border: '1px solid var(--hc-brand)',
            backgroundColor: '#ffffff',
            color: 'var(--hc-brand)',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>Smartypants Health</span>
          <ChevronDown size={14} />
        </button>

        {/* Help Button */}
        <a
          href="https://intercom.help/health-compiler-inc/en"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            border: '1px solid var(--hc-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--hc-text-muted)',
            textDecoration: 'none',
          }}
          title="HealthCompiler Help & Knowledgebase"
        >
          <HelpCircle size={15} />
        </a>

        {/* User Profile Avatar */}
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            backgroundColor: 'var(--hc-brand)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--hc-shadow-2xs)',
            userSelect: 'none',
          }}
          title="Care Coordinator (Primary Admin)"
        >
          SM
        </div>
      </div>
    </header>
  );
};
