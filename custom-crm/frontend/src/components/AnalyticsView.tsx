import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  Building2,
  UserCheck,
  Sparkles,
  Database,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { KPIMetrics, DPCLead } from '../types';
import { STAGES_CONFIG } from './KanbanView';
import { syncBigQueryAll } from '../services/api';

interface AnalyticsViewProps {
  metrics: KPIMetrics | null;
  leads: DPCLead[];
  onRefresh: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ metrics, leads, onRefresh }) => {
  const [bqLoading, setBqLoading] = useState(false);
  const [bqMsg, setBqMsg] = useState<string | null>(null);

  const handleSyncBigQuery = async () => {
    setBqLoading(true);
    setBqMsg(null);
    try {
      const res = await syncBigQueryAll();
      setBqMsg(res.message);
      onRefresh();
    } catch (err: any) {
      setBqMsg('Error: ' + err.message);
    } finally {
      setBqLoading(false);
    }
  };

  // Group by channel
  const channelCounts: Record<string, number> = {};
  leads.forEach((l) => {
    const src = l.source_tab || 'Community';
    channelCounts[src] = (channelCounts[src] || 0) + 1;
  });

  const totalLeads = leads.length || 1;

  return (
    <div style={{ padding: '0 24px 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Cohort Analytics & DPC Conversion Velocity
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', margin: 0 }}>
            Direct Primary Care conversion funnel, channel yield, and BigQuery sync streams
          </p>
        </div>

        <button className="btn btn-secondary" onClick={onRefresh}>
          <RefreshCw size={14} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* Top Conversion Funnel Bar */}
      <div className="glass-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '16px' }}>
          Direct Primary Care Nurture Stage Funnel
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {STAGES_CONFIG.map((stage) => {
            const count = leads.filter((l) => l.nurture_status === stage.id).length;
            const pct = Math.round((count / totalLeads) * 100);

            return (
              <div key={stage.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{stage.label}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <strong>{count}</strong> leads ({pct}%)
                  </span>
                </div>
                <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${pct}%`,
                      backgroundColor: stage.color,
                      borderRadius: '4px',
                      transition: 'width 300ms ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Column Grid: Acquisition Channels + BigQuery Streaming */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        {/* Channel Breakdown */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '14px' }}>
            Lead Acquisition Channels
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {Object.entries(channelCounts).map(([channel, count]) => {
              const pct = Math.round((count / totalLeads) * 100);
              return (
                <div key={channel} style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ textTransform: 'capitalize', fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
                      {channel}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <strong>{count}</strong> ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* BigQuery Real-Time Streaming Ledger */}
        <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Google Cloud BigQuery Sync
              </h3>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#047857', background: '#ecfdf5', padding: '2px 8px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                STREAMING ACTIVE
              </span>
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '16px' }}>
              All lead creations and stage updates stream directly to Google Cloud BigQuery with <code>row_ids</code> deduplication.
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '10px 12px', fontSize: '12px', fontFamily: 'monospace', marginBottom: '16px' }}>
              spry-optics-429007-h5.leads_generation_test.crm_leads
            </div>

            {bqMsg && (
              <div style={{ padding: '8px 12px', background: '#ecfdf5', color: '#047857', borderRadius: 'var(--radius-md)', fontSize: '12px', marginBottom: '12px' }}>
                {bqMsg}
              </div>
            )}
          </div>

          <button className="btn btn-primary" onClick={handleSyncBigQuery} disabled={bqLoading}>
            <Database size={14} />
            <span>{bqLoading ? 'Syncing with BigQuery...' : 'Trigger Full BigQuery Sync'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
