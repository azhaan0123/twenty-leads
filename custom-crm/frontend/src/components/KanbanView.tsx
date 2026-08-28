import React from 'react';
import confetti from 'canvas-confetti';
import { Mail, Phone, MapPin, Clock, ArrowRight, ArrowLeft, CheckCircle2, MoreHorizontal } from 'lucide-react';
import { DPCLead, NurtureStatus } from '../types';

export const STAGES_CONFIG: { id: NurtureStatus; label: string; badgeClass: string; color: string }[] = [
  { id: 'W1-Day1', label: 'Day 1: Welcome', badgeClass: 'badge-w1-day1', color: '#1d4ed8' },
  { id: 'W1-Day3', label: 'Day 3: Savings', badgeClass: 'badge-w1-day3', color: '#4338ca' },
  { id: 'W1-Day7', label: 'Day 7: Enroll', badgeClass: 'badge-w1-day7', color: '#7e22ce' },
  { id: 'W1-Day14', label: 'Day 14: Last Note', badgeClass: 'badge-w1-day14', color: '#c2410c' },
  { id: 'SIGNED_UP', label: 'Signed Up 🏆', badgeClass: 'badge-signed-up', color: '#047857' },
  { id: 'NON_RESPONSIVE', label: 'Non Responsive', badgeClass: 'badge-non-responsive', color: '#475569' },
  { id: 'OPTED_OUT', label: 'Opted Out', badgeClass: 'badge-opted-out', color: '#be123c' },
];

interface KanbanViewProps {
  leads: DPCLead[];
  onSelectLead: (lead: DPCLead) => void;
  onUpdateLeadStatus: (lead: DPCLead, nextStatus: NurtureStatus) => void;
  onOpenSendEmail: (lead: DPCLead) => void;
}

export const KanbanView: React.FC<KanbanViewProps> = ({
  leads,
  onSelectLead,
  onUpdateLeadStatus,
  onOpenSendEmail,
}) => {
  const handleStageChange = (lead: DPCLead, newStatus: NurtureStatus) => {
    if (newStatus === 'SIGNED_UP' && lead.nurture_status !== 'SIGNED_UP') {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });
    }
    onUpdateLeadStatus(lead, newStatus);
  };

  const getNextStage = (current: NurtureStatus): NurtureStatus | null => {
    switch (current) {
      case 'W1-Day1': return 'W1-Day3';
      case 'W1-Day3': return 'W1-Day7';
      case 'W1-Day7': return 'W1-Day14';
      case 'W1-Day14': return 'SIGNED_UP';
      default: return null;
    }
  };

  const getPrevStage = (current: NurtureStatus): NurtureStatus | null => {
    switch (current) {
      case 'W1-Day3': return 'W1-Day1';
      case 'W1-Day7': return 'W1-Day3';
      case 'W1-Day14': return 'W1-Day7';
      case 'SIGNED_UP': return 'W1-Day14';
      default: return null;
    }
  };

  return (
    <div
      style={{
        margin: '0 20px 24px 20px',
        display: 'flex',
        gap: '16px',
        overflowX: 'auto',
        paddingBottom: '16px',
      }}
    >
      {STAGES_CONFIG.map((stage) => {
        const stageLeads = leads.filter((l) => l.nurture_status === stage.id);

        return (
          <div
            key={stage.id}
            style={{
              minWidth: '290px',
              maxWidth: '320px',
              flex: '1 0 290px',
              background: '#f8fafc',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'calc(100vh - 270px)',
            }}
          >
            {/* Column Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
                paddingBottom: '8px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: stage.color,
                  }}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {stage.label}
                </span>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: '#ffffff',
                  color: 'var(--text-secondary)',
                  padding: '2px 7px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {stageLeads.length}
              </span>
            </div>

            {/* Column Cards List */}
            <div
              style={{
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                flex: 1,
                paddingRight: '2px',
              }}
            >
              {stageLeads.length === 0 ? (
                <div
                  style={{
                    padding: '28px 12px',
                    textAlign: 'center',
                    color: 'var(--text-tertiary)',
                    fontSize: '12px',
                    border: '1px dashed var(--border-medium)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  No leads in this stage
                </div>
              ) : (
                stageLeads.map((lead) => {
                  const nextStage = getNextStage(lead.nurture_status);
                  const prevStage = getPrevStage(lead.nurture_status);

                  return (
                    <div
                      key={lead.id}
                      className="glass-card animate-fade-in"
                      style={{
                        padding: '14px',
                        cursor: 'pointer',
                        transition: 'transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease',
                        position: 'relative',
                      }}
                      onClick={() => onSelectLead(lead)}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                        e.currentTarget.style.borderColor = 'var(--brand-border)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                        e.currentTarget.style.borderColor = 'var(--border-subtle)';
                      }}
                    >
                      {/* Top Row: Ref ID + Source Badge */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--brand-primary)' }}>
                          #{lead.lead_ref_id}
                        </span>
                        <span className="badge badge-source">
                          {lead.source_tab || 'Community'}
                        </span>
                      </div>

                      {/* Patient Name */}
                      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                        {lead.first_name} {lead.last_name || ''}
                      </div>

                      {/* Contact Info Snippets */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                        {lead.email && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <Mail size={12} color="var(--text-tertiary)" />
                            <span>{lead.email}</span>
                          </div>
                        )}
                        {lead.phone && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Phone size={12} color="var(--text-tertiary)" />
                            <span>{lead.phone}</span>
                          </div>
                        )}
                        {lead.city && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <MapPin size={12} color="var(--text-tertiary)" />
                            <span>{lead.city}</span>
                          </div>
                        )}
                      </div>

                      {/* Notes / Attribution Snippet */}
                      {lead.how_they_found_us && (
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontStyle: 'italic', marginBottom: '10px', background: '#f8fafc', padding: '4px 8px', borderRadius: '4px' }}>
                          Found: {lead.how_they_found_us}
                        </div>
                      )}

                      {/* Card Bottom Bar: Quick Action Buttons */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderTop: '1px solid var(--border-subtle)',
                          paddingTop: '8px',
                          marginTop: '4px',
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div style={{ display: 'flex', gap: '4px' }}>
                          {lead.email && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => onOpenSendEmail(lead)}
                              title="Send Email / Drip"
                              style={{ padding: '4px 6px' }}
                            >
                              <Mail size={12} />
                            </button>
                          )}
                          {lead.nurture_status !== 'SIGNED_UP' && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleStageChange(lead, 'SIGNED_UP')}
                              title="Quick Enroll Lead 🏆"
                              style={{ padding: '4px 6px', color: '#059669' }}
                            >
                              <CheckCircle2 size={12} />
                            </button>
                          )}
                        </div>

                        {/* Stage Shifters */}
                        <div style={{ display: 'flex', gap: '4px' }}>
                          {prevStage && (
                            <button
                              className="btn btn-subtle btn-sm"
                              onClick={() => handleStageChange(lead, prevStage)}
                              title={`Move back to ${prevStage}`}
                              style={{ padding: '4px 6px' }}
                            >
                              <ArrowLeft size={12} />
                            </button>
                          )}
                          {nextStage && (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleStageChange(lead, nextStage)}
                              title={`Advance to ${nextStage}`}
                              style={{ padding: '4px 8px', fontSize: '11px' }}
                            >
                              <span>Next</span>
                              <ArrowRight size={11} />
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
