import React, { useRef, useEffect, useState } from 'react';
import { LayoutDashboard, Users, Settings as SettingsIcon } from 'lucide-react';
import { WorkspaceTab } from './Sidebar';

interface CareHubSegmentedSwitchProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  leadsCount: number;
}

export const CareHubSegmentedSwitch: React.FC<CareHubSegmentedSwitchProps> = ({
  activeTab,
  onSelectTab,
  leadsCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  const tabs: { id: WorkspaceTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'pipeline', label: 'Pipeline Funnel', icon: LayoutDashboard },
    { id: 'leads', label: 'All Leads Directory', icon: Users, badge: leadsCount },
    { id: 'settings', label: 'Settings & SMTP', icon: SettingsIcon },
  ];

  const updateSlider = () => {
    if (!containerRef.current) return;
    const activeIndex = tabs.findIndex((t) => t.id === activeTab);
    const buttons = containerRef.current.querySelectorAll<HTMLButtonElement>('.switch-tab-btn');
    const targetBtn = buttons[activeIndex];

    if (targetBtn) {
      setSliderStyle({
        left: targetBtn.offsetLeft,
        width: targetBtn.offsetWidth,
      });
    }
  };

  useEffect(() => {
    updateSlider();
    window.addEventListener('resize', updateSlider);
    return () => window.removeEventListener('resize', updateSlider);
  }, [activeTab, leadsCount]);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}
    >
      {/* Care Hub Tag */}
      <span
        style={{
          fontSize: '11px',
          fontWeight: 800,
          color: 'var(--hc-brand)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          userSelect: 'none',
        }}
      >
        Care Hub
      </span>

      <span style={{ color: 'var(--hc-border)', fontWeight: 300 }}>|</span>

      {/* Segmented Switch Slider Container */}
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          display: 'inline-flex',
          backgroundColor: '#f1f5f9',
          borderRadius: '6px',
          padding: '3px',
          border: '1px solid var(--hc-border)',
          boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
          userSelect: 'none',
        }}
      >
        {/* Animated Bouncy Sliding Indicator */}
        <div
          style={{
            position: 'absolute',
            top: '3px',
            bottom: '3px',
            left: `${sliderStyle.left}px`,
            width: `${sliderStyle.width}px`,
            backgroundColor: '#ffffff',
            borderRadius: '4px',
            boxShadow: '0 2px 5px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04)',
            transition: 'all 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        {/* Tab Buttons */}
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className="switch-tab-btn"
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: isSelected ? 700 : 500,
                color: isSelected ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                backgroundColor: 'transparent',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                transition: 'color 180ms ease, transform 150ms ease',
                transform: isSelected ? 'scale(1.02)' : 'scale(1)',
              }}
              onMouseEnter={(e) => {
                if (!isSelected) e.currentTarget.style.color = 'var(--hc-text-primary)';
              }}
              onMouseLeave={(e) => {
                if (!isSelected) e.currentTarget.style.color = 'var(--hc-text-secondary)';
              }}
            >
              <Icon
                size={13}
                style={{
                  color: isSelected ? 'var(--hc-brand)' : 'var(--hc-text-muted)',
                  transition: 'color 180ms ease, transform 200ms ease',
                  transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                }}
              />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '1px 5px',
                    borderRadius: '10px',
                    backgroundColor: isSelected ? 'var(--hc-brand-subtle)' : '#e2e8f0',
                    color: isSelected ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                    transition: 'all 200ms ease',
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
