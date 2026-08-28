import React, { useState, useEffect } from 'react';
import { X, Save, User } from 'lucide-react';
import { DPCLead, NurtureStatus, SourceTab } from '../types';

interface LeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<DPCLead>) => Promise<void>;
  lead?: DPCLead | null;
}

export const LeadModal: React.FC<LeadModalProps> = ({ isOpen, onClose, onSave, lead }) => {
  const [formData, setFormData] = useState<Partial<DPCLead>>({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    city: '',
    sex: '',
    source_tab: 'community',
    nurture_status: 'W1-Day1',
    how_they_found_us: '',
    sm_team_member: '',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (lead) {
      setFormData({
        first_name: lead.first_name || '',
        last_name: lead.last_name || '',
        email: lead.email || '',
        phone: lead.phone || '',
        city: lead.city || '',
        sex: lead.sex || '',
        source_tab: lead.source_tab || 'community',
        nurture_status: lead.nurture_status || 'W1-Day1',
        how_they_found_us: lead.how_they_found_us || '',
        sm_team_member: lead.sm_team_member || '',
        notes: lead.notes || '',
      });
    } else {
      setFormData({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        city: '',
        sex: '',
        source_tab: 'community',
        nurture_status: 'W1-Day1',
        how_they_found_us: '',
        sm_team_member: '',
        notes: '',
      });
    }
    setErrorMsg('');
  }, [lead, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.first_name?.trim()) {
      setErrorMsg('First Name is required');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await onSave(formData);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save lead');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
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
            <User size={18} color="var(--brand-primary)" />
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {lead ? `Edit Lead (#${lead.lead_ref_id})` : 'New Prospective Patient / Lead'}
            </h3>
          </div>
          <button className="btn btn-subtle btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            {errorMsg && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '13px' }}>
                {errorMsg}
              </div>
            )}

            {/* Name Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  placeholder="e.g. Sarah"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Last Name
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  placeholder="e.g. Jenkins"
                />
              </div>
            </div>

            {/* Contact Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Email Address
                </label>
                <input
                  type="email"
                  className="input-field"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="sarah@example.com"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Phone Number
                </label>
                <input
                  type="tel"
                  className="input-field"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="(540) 555-0142"
                />
              </div>
            </div>

            {/* Stage and Source Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Source Channel
                </label>
                <select
                  className="input-field"
                  value={formData.source_tab}
                  onChange={(e) => setFormData({ ...formData, source_tab: e.target.value as SourceTab })}
                >
                  <option value="community">Community (Individual/Family)</option>
                  <option value="employer">Employer / B2B</option>
                  <option value="website">Website Form</option>
                  <option value="referral">Physician / Patient Referral</option>
                  <option value="manual">Manual Entry</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Nurture Funnel Stage
                </label>
                <select
                  className="input-field"
                  value={formData.nurture_status}
                  onChange={(e) => setFormData({ ...formData, nurture_status: e.target.value as NurtureStatus })}
                >
                  <option value="W1-Day1">Day 1: Welcome</option>
                  <option value="W1-Day3">Day 3: Savings</option>
                  <option value="W1-Day7">Day 7: Enroll</option>
                  <option value="W1-Day14">Day 14: Last Note</option>
                  <option value="SIGNED_UP">Signed Up 🏆</option>
                  <option value="OPTED_OUT">Opted Out</option>
                  <option value="NON_RESPONSIVE">Non Responsive</option>
                </select>
              </div>
            </div>

            {/* City & Sex */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  City / Location
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Richmond, VA"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Sex / Gender
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.sex}
                  onChange={(e) => setFormData({ ...formData, sex: e.target.value })}
                  placeholder="e.g. Female / Male"
                />
              </div>
            </div>

            {/* Referral / Attribution */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                How They Found Us
              </label>
              <input
                type="text"
                className="input-field"
                value={formData.how_they_found_us}
                onChange={(e) => setFormData({ ...formData, how_they_found_us: e.target.value })}
                placeholder="e.g. Google Search, Podcast, Chamber of Commerce"
              />
            </div>

            {/* Internal Notes */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Clinical & Intake Notes
              </label>
              <textarea
                className="input-field"
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Intake preferences, requested wholesale lab tests, pediatric needs..."
                style={{ resize: 'vertical' }}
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
              justifyContent: 'flex-end',
              gap: '10px',
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              <Save size={14} />
              <span>{isSubmitting ? 'Saving...' : lead ? 'Save Changes' : 'Create Lead'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
