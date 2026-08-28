import React, { useState, useEffect } from 'react';
import { X, Save, FileText, Pin, User } from 'lucide-react';
import { NoteItem, DPCLead } from '../types';

interface NoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<NoteItem>) => Promise<void>;
  note?: NoteItem | null;
  leads: DPCLead[];
  defaultLeadId?: number;
}

export const NoteModal: React.FC<NoteModalProps> = ({
  isOpen,
  onClose,
  onSave,
  note,
  leads,
  defaultLeadId,
}) => {
  const [formData, setFormData] = useState<Partial<NoteItem>>({
    title: '',
    body: '',
    lead_id: undefined,
    author: 'Dr. Miller (Primary Provider)',
    is_pinned: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (note) {
      setFormData({
        title: note.title || '',
        body: note.body || '',
        lead_id: note.lead_id,
        author: note.author || 'Dr. Miller (Primary Provider)',
        is_pinned: Boolean(note.is_pinned),
      });
    } else {
      setFormData({
        title: '',
        body: '',
        lead_id: defaultLeadId,
        author: 'Dr. Miller (Primary Provider)',
        is_pinned: false,
      });
    }
    setErrorMsg('');
  }, [note, isOpen, defaultLeadId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim() || !formData.body?.trim()) {
      setErrorMsg('Note title and content are required');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await onSave(formData);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save note');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '620px' }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} color="var(--brand-primary)" />
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              {note ? 'Edit Clinical / Intake Note' : 'New Clinical / Intake Note'}
            </h3>
          </div>
          <button className="btn btn-subtle btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, overflowY: 'auto' }}>
            {errorMsg && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '13px' }}>
                {errorMsg}
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Note Title *
              </label>
              <input
                type="text"
                required
                className="input-field"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Discovery Call - Pediatric Membership & Lab Inquiries"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Link to Patient / Lead
                </label>
                <select
                  className="input-field"
                  value={formData.lead_id || ''}
                  onChange={(e) => setFormData({ ...formData, lead_id: e.target.value ? Number(e.target.value) : undefined })}
                >
                  <option value="">-- General Practice Note --</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      #{l.lead_ref_id} - {l.first_name} {l.last_name || ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Author / Provider
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.author}
                  onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  placeholder="Dr. Miller or Care Coordinator"
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Clinical & Intake Details *
              </label>
              <textarea
                className="input-field"
                rows={6}
                required
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                placeholder="Document clinical discussion, requested wholesale lab panels, family member names, or medical history..."
                style={{ resize: 'vertical', lineHeight: 1.5 }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer', fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={formData.is_pinned}
                  onChange={(e) => setFormData({ ...formData, is_pinned: e.target.checked })}
                />
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Pin size={13} color="var(--brand-primary)" />
                  Pin note to top of workspace
                </span>
              </label>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '14px 20px',
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '10px',
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              <Save size={14} />
              <span>{isSubmitting ? 'Saving...' : note ? 'Save Changes' : 'Create Note'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
