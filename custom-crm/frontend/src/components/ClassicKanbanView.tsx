import React from 'react';
import {
  Mail,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DPCLead, NurtureStatus } from '../types';

export interface StageConfig {
  id: NurtureStatus;
  label: string;
  sublabel: string;
  subtleBorderColor: string;
  badgeBg: string;
  badgeColor: string;
}

export const CLASSIC_STAGES: StageConfig[] = [
  { id: 'W1-Day1', label: 'Day 1: Welcome', sublabel: 'Initial Outreach', subtleBorderColor: 'rgba(0, 123, 255, 0.25)', badgeBg: '#cce5ff', badgeColor: '#004085' },
  { id: 'W1-Day3', label: 'Day 3: Savings', sublabel: 'Cost Comparison', subtleBorderColor: 'rgba(0, 123, 255, 0.25)', badgeBg: '#cce5ff', badgeColor: '#004085' },
  { id: 'W1-Day7', label: 'Day 7: Enroll', sublabel: 'Membership Call', subtleBorderColor: 'rgba(255, 193, 7, 0.35)', badgeBg: '#fff3cd', badgeColor: '#856404' },
  { id: 'W1-Day14', label: 'Day 14: Last Note', sublabel: 'Final Touchpoint', subtleBorderColor: 'rgba(255, 193, 7, 0.35)', badgeBg: '#fff3cd', badgeColor: '#856404' },
  { id: 'SIGNED_UP', label: 'Signed Up 🏆', sublabel: 'Enrolled Members', subtleBorderColor: 'rgba(40, 167, 69, 0.3)', badgeBg: '#d4edda', badgeColor: '#155724' },
  { id: 'OPTED_OUT', label: 'Opted Out', sublabel: 'Unsubscribed', subtleBorderColor: 'rgba(230, 25, 82, 0.25)', badgeBg: '#f8d7da', badgeColor: '#721c24' },
  { id: 'NON_RESPONSIVE', label: 'Non Responsive', sublabel: 'Dormant Archive', subtleBorderColor: 'rgba(108, 117, 125, 0.22)', badgeBg: '#e9ecef', badgeColor: '#495057' },
];

interface ClassicKanbanViewProps {
  leads: DPCLead[];
  onSelectLead: (lead: DPCLead) => void;
  onUpdateLeadStatus: (lead: DPCLead, nextStatus: NurtureStatus) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
}

export const ClassicKanbanView: React.FC<ClassicKanbanViewProps> = ({
  leads,
  onSelectLead,
  onUpdateLeadStatus,
  onOpenSendEmail,
}) => {
  const getNextStage = (curr: NurtureStatus): NurtureStatus | null => {
    switch (curr) {
      case 'W1-Day1': return 'W1-Day3';
      case 'W1-Day3': return 'W1-Day7';
      case 'W1-Day7': return 'W1-Day14';
      case 'W1-Day14': return 'SIGNED_UP';
      default: return null;
    }
  };

  const getPrevStage = (curr: NurtureStatus): NurtureStatus | null => {
    switch (curr) {
      case 'W1-Day3': return 'W1-Day1';
      case 'W1-Day7': return 'W1-Day3';
      case 'W1-Day14': return 'W1-Day7';
      case 'SIGNED_UP': return 'W1-Day14';
      default: return null;
    }
  };

  const handleAdvance = (lead: DPCLead, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = getNextStage(lead.nurture_status);
    if (next) {
      if (next === 'SIGNED_UP') {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#e61952', '#28a745', '#007bff', '#ffc107'],
        });
      }
      onUpdateLeadStatus(lead, next);
    }
  };

  const handleReverse = (lead: DPCLead, e: React.MouseEvent) => {
    e.stopPropagation();
    const prev = getPrevStage(lead.nurture_status);
    if (prev) {
      onUpdateLeadStatus(lead, prev);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        gap: '10px',
        overflowX: 'auto',
        paddingBottom: '12px',
        minHeight: '520px',
      }}
    >
      {CLASSIC_STAGES.map((stage) => {
        const stageLeads = leads.filter((l) => l.nurture_status === stage.id);

        return (
          <div
            key={stage.id}
            style={{
              flex: '0 0 270px',
              backgroundColor: 'var(--hc-surface-recessed)',
              border: `1px solid ${stage.subtleBorderColor}`,
              borderRadius: 'var(--hc-radius)',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '75vh',
            }}
          >
            {/* Stage Column Header - Clean without heavy top border */}
            <div
              style={{
                padding: '9px 12px',
                borderBottom: '1px solid var(--hc-border)',
                backgroundColor: '#ffffff',
                borderTopLeftRadius: 'var(--hc-radius)',
                borderTopRightRadius: 'var(--hc-radius)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--hc-text-heading)' }}>
                  {stage.label}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--hc-text-muted)' }}>
                  {stage.sublabel}
                </div>
              </div>

              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 'var(--hc-radius)',
                  backgroundColor: stage.badgeBg,
                  color: stage.badgeColor,
                }}
              >
                {stageLeads.length}
              </span>
            </div>

            {/* Stage Lead Cards */}
            <div
              style={{
                padding: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                overflowY: 'auto',
                flex: 1,
              }}
            >
              {stageLeads.length === 0 ? (
                <div
                  style={{
                    padding: '20px 10px',
                    textAlign: 'center',
                    color: 'var(--hc-text-muted)',
                    fontSize: '11px',
                    border: '1px dashed var(--hc-border)',
                    borderRadius: 'var(--hc-radius)',
                    backgroundColor: '#ffffff',
                  }}
                >
                  No patients in this stage
                </div>
              ) : (
                stageLeads.map((lead) => {
                  const nextStage = getNextStage(lead.nurture_status);
                  const prevStage = getPrevStage(lead.nurture_status);

                  return (
                    <div
                      key={lead.id}
                      onClick={() => onSelectLead(lead)}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--hc-border)',
                        borderRadius: 'var(--hc-radius)',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        boxShadow: 'var(--hc-shadow-2xs)',
                        cursor: 'pointer',
                        transition: 'border-color 150ms ease, box-shadow 150ms ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--hc-brand-border)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'var(--hc-border)';
                      }}
                    >
                      {/* Top Row: Ref ID + Source Badge */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--hc-brand)' }}>
                          #{lead.lead_ref_id}
                        </span>
                        <span className="badge badge-source" style={{ fontSize: '10px' }}>
                          {lead.source_tab || 'Community'}
                        </span>
                      </div>

                      {/* Patient Name */}
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--hc-text-primary)' }}>
                          {lead.first_name} {lead.last_name || ''}
                        </div>
                        {lead.city && (
                          <div style={{ fontSize: '11px', color: 'var(--hc-text-muted)' }}>
                            {lead.city}
                          </div>
                        )}
                      </div>

                      {/* Clinical Notes Snippet */}
                      {lead.notes && (
                        <div
                          style={{
                            fontSize: '11px',
                            color: 'var(--hc-text-secondary)',
                            backgroundColor: 'var(--hc-surface-recessed)',
                            padding: '3px 6px',
                            borderRadius: 'var(--hc-radius)',
                            border: '1px solid var(--hc-border)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {lead.notes}
                        </div>
                      )}

                      {/* Card Footer: Email trigger + Prev/Next Stage */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderTop: '1px solid var(--hc-border)',
                          paddingTop: '6px',
                          marginTop: '2px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {lead.email && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={(e) => { e.stopPropagation(); onOpenSendEmail(lead); }}
                              title="Send DPC Email"
                              style={{ padding: '2px 5px' }}
                            >
                              <Mail size={12} color="var(--hc-brand)" />
                            </button>
                          )}
                          <span style={{ fontSize: '10px', color: 'var(--hc-text-muted)' }}>
                            {lead.date_added || 'Recent'}
                          </span>
                        </div>

                        {/* Stage Progression Buttons */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                          {prevStage && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={(e) => handleReverse(lead, e)}
                              title="Revert stage"
                              style={{ padding: '2px 5px' }}
                            >
                              <ArrowLeft size={11} />
                            </button>
                          )}
                          {nextStage && (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={(e) => handleAdvance(lead, e)}
                              title={`Advance to ${nextStage}`}
                              style={{ padding: '2px 7px', fontSize: '10px' }}
                            >
                              <span>Next</span>
                              <ArrowRight size={10} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
