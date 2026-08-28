import React, { useState, useEffect } from 'react';
import { X, Send, Mail, Sparkles, FileText, CheckCircle2 } from 'lucide-react';
import { DPCLead } from '../types';
import { fetchDripTemplates, sendLeadDripEmail } from '../services/api';

interface SendEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: DPCLead | null;
  onEmailSent: () => void;
}

export const SendEmailModal: React.FC<SendEmailModalProps> = ({
  isOpen,
  onClose,
  lead,
  onEmailSent,
}) => {
  const [templates, setTemplates] = useState<Record<string, { subject: string; body: string }>>({});
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('W1-Day1');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchDripTemplates()
        .then((res) => {
          setTemplates(res);
          const initialKey = lead?.nurture_status && res[lead.nurture_status] ? lead.nurture_status : 'W1-Day1';
          setSelectedTemplateKey(initialKey);
          if (res[initialKey] && lead) {
            setSubject(res[initialKey].subject);
            setBody(res[initialKey].body.replace(/{{firstName}}/g, lead.first_name || 'there'));
          }
        })
        .catch(console.error);
    }
    setErrorMsg('');
  }, [isOpen, lead]);

  const handleTemplateChange = (key: string) => {
    setSelectedTemplateKey(key);
    if (key === 'custom') {
      setSubject('');
      setBody('');
    } else if (templates[key] && lead) {
      setSubject(templates[key].subject);
      setBody(templates[key].body.replace(/{{firstName}}/g, lead.first_name || 'there'));
    }
  };

  if (!isOpen || !lead) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) {
      setErrorMsg('Subject and Body cannot be empty');
      return;
    }

    setIsSending(true);
    setErrorMsg('');
    try {
      await sendLeadDripEmail(lead.id, {
        template_key: selectedTemplateKey,
        custom_subject: subject,
        custom_body: body,
      });
      alert(`Email "${subject}" successfully dispatched to ${lead.email}!`);
      onEmailSent();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to dispatch email');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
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
            <Mail size={18} color="var(--brand-primary)" />
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Direct Outreach to {lead.first_name} {lead.last_name || ''}
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', margin: 0 }}>
                Recipient: {lead.email || 'No email address'}
              </p>
            </div>
          </div>
          <button className="btn btn-subtle btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            {errorMsg && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '13px' }}>
                {errorMsg}
              </div>
            )}

            {/* Template Selector */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                DPC Nurture Template
              </label>
              <select
                className="input-field"
                value={selectedTemplateKey}
                onChange={(e) => handleTemplateChange(e.target.value)}
              >
                <option value="W1-Day1">Stage 1: Welcome to Smartypants Medicine (Day 1)</option>
                <option value="W1-Day3">Stage 2: How DPC Saves You Time and Money (Day 3)</option>
                <option value="W1-Day7">Stage 3: Ready to Enroll? Here's How (Day 7)</option>
                <option value="W1-Day14">Stage 4: Last Note from Smartypants (Day 14)</option>
                <option value="custom">✏️ Custom Email Composition</option>
              </select>
            </div>

            {/* Subject */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Subject Line
              </label>
              <input
                type="text"
                className="input-field"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject..."
                required
              />
            </div>

            {/* Body */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Email Message Body
              </label>
              <textarea
                className="input-field"
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                style={{ resize: 'vertical', fontFamily: 'inherit', fontSize: '13px', lineHeight: 1.6 }}
                required
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div
            style={{
              padding: '14px 20px',
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
              Dispatches directly through configured practice SMTP with TLS encryption.
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSending}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSending || !lead.email}>
                <Send size={14} />
                <span>{isSending ? 'Sending...' : 'Send Email Now'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
