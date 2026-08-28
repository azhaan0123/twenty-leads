import React from 'react';
import { Users, Building2, UserCheck, TrendingUp, TrendingDown, Minus, Sparkles } from 'lucide-react';
import { KPIMetrics } from '../types';

interface KPIDashboardProps {
  metrics: KPIMetrics | null;
  activeSourceFilter: string;
  onSelectSourceFilter: (source: string) => void;
}

export const KPIDashboard: React.FC<KPIDashboardProps> = ({
  metrics,
  activeSourceFilter,
  onSelectSourceFilter,
}) => {
  if (!metrics) {
    return (
      <div style={{ margin: '16px 20px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="glass-card" style={{ height: '90px', padding: '16px', animation: 'pulseSubtle 1.5s infinite' }} />
        ))}
      </div>
    );
  }

  const { totalLeads, communityLeads, employerLeads, signedUpLeads, conversionRate, dayOverDay } = metrics;

  const renderDelta = (delta: number, percent?: number) => {
    if (delta > 0) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', fontWeight: 600, color: '#059669', background: '#ecfdf5', padding: '2px 6px', borderRadius: '4px' }}>
          <TrendingUp size={12} />
          +{delta} {percent !== undefined ? `(+${percent}%)` : ''} vs yesterday
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', fontWeight: 600, color: '#dc2626', background: '#fef2f2', padding: '2px 6px', borderRadius: '4px' }}>
          <TrendingDown size={12} />
          {delta} vs yesterday
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', fontWeight: 500, color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
        <Minus size={12} />
        0 vs yesterday
      </span>
    );
  };

  const cards = [
    {
      id: '',
      title: 'Total Active Leads',
      value: totalLeads,
      delta: renderDelta(dayOverDay.totalLeadsDelta, dayOverDay.totalLeadsPercent),
      icon: Users,
      color: '#3b82f6',
      bg: '#eff6ff',
    },
    {
      id: 'community',
      title: 'Community Inquiries',
      value: communityLeads,
      delta: renderDelta(dayOverDay.communityDelta),
      icon: Users,
      color: '#8b5cf6',
      bg: '#faf5ff',
    },
    {
      id: 'employer',
      title: 'Employer Inquiries',
      value: employerLeads,
      delta: renderDelta(dayOverDay.employerDelta),
      icon: Building2,
      color: '#0891b2',
      bg: '#ecfeff',
    },
    {
      id: 'SIGNED_UP',
      title: 'Signed Up Members',
      value: signedUpLeads,
      delta: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', fontWeight: 700, color: '#047857', background: '#ecfdf5', padding: '2px 6px', borderRadius: '4px' }}>
          <Sparkles size={12} />
          {conversionRate}% Conversion Rate
        </span>
      ),
      icon: UserCheck,
      color: '#059669',
      bg: '#ecfdf5',
    },
  ];

  return (
    <div style={{ margin: '16px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeSourceFilter === card.id;

        return (
          <div
            key={card.title}
            className="glass-card"
            onClick={() => onSelectSourceFilter(card.id)}
            style={{
              padding: '16px 18px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
              boxShadow: isSelected ? '0 0 0 2px var(--brand-subtle)' : 'var(--shadow-sm)',
              transition: 'all var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              if (!isSelected) e.currentTarget.style.borderColor = 'var(--border-medium)';
            }}
            onMouseLeave={(e) => {
              if (!isSelected) e.currentTarget.style.borderColor = 'var(--border-subtle)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {card.title}
              </span>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: card.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={16} color={card.color} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '10px' }}>
              <span style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'Outfit, sans-serif' }}>
                {card.value}
              </span>
            </div>

            <div>{card.delta}</div>
          </div>
        );
      })}
    </div>
  );
};
