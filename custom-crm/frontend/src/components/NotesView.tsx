import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Pin,
  User,
  Calendar,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react';
import { NoteItem, DPCLead } from '../types';

interface NotesViewProps {
  notes: NoteItem[];
  leads: DPCLead[];
  onOpenCreateNote: () => void;
  onEditNote: (note: NoteItem) => void;
  onTogglePin: (note: NoteItem) => void;
  onDeleteNote: (note: NoteItem) => void;
  onSelectLead: (lead: DPCLead) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  leads,
  onOpenCreateNote,
  onEditNote,
  onTogglePin,
  onDeleteNote,
  onSelectLead,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredNotes = notes.filter((n) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        (n.lead_name && n.lead_name.toLowerCase().includes(q)) ||
        (n.author && n.author.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const pinnedNotes = filteredNotes.filter((n) => n.is_pinned);
  const regularNotes = filteredNotes.filter((n) => !n.is_pinned);

  return (
    <div style={{ padding: '0 24px 24px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Clinical Notes & Intake Logs
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', margin: 0 }}>
            Document medical history discussions, discovery call takeaways, and wholesale lab notes
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Search */}
          <div style={{ position: 'relative', width: '240px' }}>
            <Search size={14} color="var(--text-tertiary)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Search clinical notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '30px', height: '34px', fontSize: '12px' }}
            />
          </div>

          <button className="btn btn-primary" onClick={onOpenCreateNote}>
            <Plus size={15} />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Pinned Notes Section */}
      {pinnedNotes.length > 0 && (
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
            <Pin size={13} color="var(--brand-primary)" />
            <span>Pinned Notes ({pinnedNotes.length})</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '14px' }}>
            {pinnedNotes.map((note) => renderNoteCard(note))}
          </div>
        </div>
      )}

      {/* Regular Notes Section */}
      <div>
        {pinnedNotes.length > 0 && (
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '10px' }}>
            All Notes ({regularNotes.length})
          </div>
        )}

        {regularNotes.length === 0 && pinnedNotes.length === 0 ? (
          <div className="glass-card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '13px' }}>
            No clinical notes found. Click "New Note" to create one.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '14px' }}>
            {regularNotes.map((note) => renderNoteCard(note))}
          </div>
        )}
      </div>
    </div>
  );

  function renderNoteCard(note: NoteItem) {
    const linkedLead = note.lead_id ? leads.find((l) => l.id === note.lead_id || l.lead_ref_id === note.lead_ref_id) : null;

    return (
      <div
        key={note.id}
        className="glass-card animate-fade-in"
        style={{
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderLeft: note.is_pinned ? '3px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
          transition: 'all var(--transition-fast)',
        }}
      >
        <div>
          {/* Top Row: Title + Pin Button */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.3 }}>
              {note.title}
            </h3>
            <button
              onClick={() => onTogglePin(note)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: note.is_pinned ? 'var(--brand-primary)' : 'var(--text-tertiary)' }}
              title={note.is_pinned ? 'Unpin note' : 'Pin note to top'}
            >
              <Pin size={15} />
            </button>
          </div>

          {/* Linked Lead Tag */}
          {note.lead_name && (
            <div style={{ marginBottom: '10px' }}>
              <button
                onClick={() => linkedLead && onSelectLead(linkedLead)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--brand-primary)',
                  backgroundColor: 'var(--brand-subtle)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  border: '1px solid var(--brand-border)',
                  cursor: linkedLead ? 'pointer' : 'default',
                }}
              >
                <span>#{note.lead_ref_id || 'Lead'}</span>
                <span>{note.lead_name}</span>
                {linkedLead && <ExternalLink size={10} />}
              </button>
            </div>
          )}

          {/* Body Content */}
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-wrap' }}>
            {note.body}
          </p>
        </div>

        {/* Card Footer: Author + Date + Edit/Delete */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '10px',
            marginTop: '14px',
            fontSize: '11px',
            color: 'var(--text-tertiary)',
          }}
        >
          <div>
            <span>By <strong>{note.author}</strong></span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button className="btn btn-subtle btn-sm" onClick={() => onEditNote(note)} title="Edit Note" style={{ padding: '3px 6px' }}>
              <Edit2 size={12} />
            </button>
            <button
              className="btn btn-subtle btn-sm"
              onClick={() => { if (confirm(`Delete note "${note.title}"?`)) onDeleteNote(note); }}
              title="Delete Note"
              style={{ padding: '3px 6px', color: '#dc2626' }}
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </div>
    );
  }
};
