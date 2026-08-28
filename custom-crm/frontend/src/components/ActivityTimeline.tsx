import React, { useState } from 'react';
import { Mail, Clock, FileText, CheckCircle2, Upload, MessageSquare, Send, Plus } from 'lucide-react';
import { LeadActivity } from '../types';

interface ActivityTimelineProps {
  activities: LeadActivity[];
  onAddNote: (noteText: string) => Promise<void>;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ activities, onAddNote }) => {
  const [noteInput, setNoteInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onAddNote(noteInput.trim());
      setNoteInput('');
    } catch (err) {
      alert('Failed to log note');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'email':
        return <Mail size={14} color="#3b82f6" />;
      case 'status_change':
        return <CheckCircle2 size={14} color="#059669" />;
      case 'import':
        return <Upload size={14} color="#8b5cf6" />;
      case 'note':
        return <MessageSquare size={14} color="#ea580c" />;
      default:
        return <Clock size={14} color="var(--text-tertiary)" />;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Quick Add Note Box */}
      <form onSubmit={handleAddNote} className="glass-card" style={{ padding: '12px', borderRadius: 'var(--radius-md)' }}>
        <textarea
          className="input-field"
          rows={2}
          placeholder="Log an interaction, phone call notes, or follow-up task..."
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          style={{ resize: 'vertical', marginBottom: '8px', fontSize: '13px' }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!noteInput.trim() || isSubmitting}>
            <Send size={12} />
            <span>{isSubmitting ? 'Logging...' : 'Log Activity Note'}</span>
          </button>
        </div>
      </form>

      {/* Timeline Feed */}
      <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', paddingLeft: '16px' }}>
        {/* Timeline vertical bar */}
        <div
          style={{
            position: 'absolute',
            left: '6px',
            top: '8px',
            bottom: '8px',
            width: '2px',
            backgroundColor: 'var(--border-subtle)',
          }}
        />

        {activities.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '12px' }}>
            No activity logged yet.
          </div>
        ) : (
          activities.map((act, index) => (
            <div
              key={index}
              style={{
                position: 'relative',
                marginBottom: '16px',
                paddingLeft: '16px',
              }}
            >
              {/* Bullet Node */}
              <div
                style={{
                  position: 'absolute',
                  left: '-16px',
                  top: '2px',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--border-medium)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {getActivityIcon(act.type)}
              </div>

              {/* Event Content */}
              <div className="glass-card" style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {act.text}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                    {act.date}
                  </span>
                </div>
                {act.desc && (
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, whiteSpace: 'pre-wrap' }}>
                    {act.desc}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
