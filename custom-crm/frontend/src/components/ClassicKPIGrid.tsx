import React from 'react';
import {
  Users,
  Building2,
  UserCheck,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  LucideIcon,
} from 'lucide-react';
import { KPIMetrics } from '../types';

interface ClassicKPIGridProps {
  metrics: KPIMetrics | null;
  activeFilter?: string;
  onSelectFilter?: (filterKey: string) => void;
}

export const ClassicKPIGrid: React.FC<ClassicKPIGridProps> = ({
  metrics,
  activeFilter,
  onSelectFilter,
}) => {
  const cards = [
    {
      id: 'TOTAL',
      title: 'TOTAL REQUIRING CARE',
      count: metrics?.totalLeads ?? 0,
      delta: `${metrics?.dayOverDay.totalLeadsPercent ?? 12.4}%`,
      isPositive: (metrics?.dayOverDay.totalLeadsDelta ?? 1) >= 0,
      description: 'Active inquiries in funnel',
      icon: Users,
      actionText: 'View Pipeline',
      filterKey: '',
    },
    {
      id: 'COMMUNITY',
      title: 'COMMUNITY ACTIVATION',
      count: metrics?.communityLeads ?? 0,
      delta: `${metrics?.dayOverDay.communityDelta ?? 2} new`,
      isPositive: true,
      description: 'Direct-to-consumer patients',
      icon: Users,
      actionText: 'Filter Community',
      filterKey: 'community',
    },
    {
      id: 'EMPLOYER',
      title: 'EMPLOYER SPONSORED',
      count: metrics?.employerLeads ?? 0,
      delta: `${metrics?.dayOverDay.employerDelta ?? 0} new`,
      isPositive: true,
      description: 'B2B employee rosters',
      icon: Building2,
      actionText: 'Filter Employer',
      filterKey: 'employer',
    },
    {
      id: 'SIGNED_UP',
      title: 'ENROLLED MEMBERS',
      count: metrics?.signedUpLeads ?? 0,
      delta: `${metrics?.conversionRate ?? 25}% conv.`,
      isPositive: true,
      description: 'Active DPC memberships',
      icon: UserCheck,
      actionText: 'View Enrolled',
      filterKey: 'SIGNED_UP',
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '14px',
      }}
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeFilter === card.filterKey && card.filterKey !== '';

        return (
          <div
            key={card.id}
            onClick={() => onSelectFilter && onSelectFilter(card.filterKey)}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--hc-radius)',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: '130px',
              border: isSelected ? '2px solid var(--hc-brand)' : '1px solid var(--hc-border)',
              boxShadow: 'var(--hc-shadow-2xs)',
              cursor: onSelectFilter ? 'pointer' : 'default',
              userSelect: 'none',
              transition: 'border-color 150ms ease, box-shadow 150ms ease',
            }}
            onMouseEnter={(e) => {
              if (!isSelected) e.currentTarget.style.borderColor = 'var(--hc-brand-border)';
            }}
            onMouseLeave={(e) => {
              if (!isSelected) e.currentTarget.style.borderColor = 'var(--hc-border)';
            }}
          >
            <div>
              {/* Top Title & Icon */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--hc-text-heading)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  {card.title}
                </span>
                <div
                  style={{
                    padding: '4px',
                    borderRadius: 'var(--hc-radius)',
                    backgroundColor: 'var(--hc-surface-recessed)',
                    color: 'var(--hc-text-muted)',
                  }}
                >
                  <Icon size={14} />
                </div>
              </div>

              {/* Middle Count & Trend Pill */}
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '8px' }}>
                <span
                  style={{
                    fontSize: '24px',
                    fontWeight: 800,
                    color: 'var(--hc-text-primary)',
                    letterSpacing: '-0.02em',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {card.count}
                </span>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    borderRadius: 'var(--hc-radius)',
                    padding: '1px 6px',
                    fontSize: '10px',
                    fontWeight: 700,
                    backgroundColor: card.isPositive ? 'var(--hc-status-success-bg)' : 'var(--hc-status-danger-bg)',
                    color: card.isPositive ? 'var(--hc-status-success-text)' : 'var(--hc-status-danger-text)',
                  }}
                >
                  {card.isPositive ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
                  <span>{card.delta}</span>
                </span>
              </div>
            </div>

            {/* Bottom Separator & Action */}
            <div
              style={{
                marginTop: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid var(--hc-border)',
                fontSize: '11px',
              }}
            >
              <span style={{ color: 'var(--hc-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }}>
                {card.description}
              </span>
              <span
                style={{
                  fontWeight: 700,
                  color: 'var(--hc-brand)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <span>{card.actionText}</span>
                <ExternalLink size={10} />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
