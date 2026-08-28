import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar, WorkspaceTab } from './components/Sidebar';
import { KPIDashboard } from './components/KPIDashboard';
import { ViewSwitcher } from './components/ViewSwitcher';
import { KanbanView } from './components/KanbanView';
import { TableView } from './components/TableView';
import { AllLeadsView } from './components/AllLeadsView';
import { TasksView } from './components/TasksView';
import { NotesView } from './components/NotesView';
import { AnalyticsView } from './components/AnalyticsView';
import { LeadDetailDrawer } from './components/LeadDetailDrawer';
import { LeadModal } from './components/LeadModal';
import { TaskModal } from './components/TaskModal';
import { NoteModal } from './components/NoteModal';
import { SmartImportModal } from './components/SmartImportModal';
import { SendEmailModal } from './components/SendEmailModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { CommandPalette } from './components/CommandPalette';
import { ThemeColorPicker } from './components/ThemeColorPicker';
import { DPCLead, KPIMetrics, NurtureStatus, TaskItem, NoteItem, TaskStatus } from './types';
import {
  fetchLeads,
  fetchKPIMetrics,
  createLead,
  updateLead,
  deleteLead,
  addLeadActivity,
  fetchTasks,
  createTask,
  updateTask,
  deleteTask,
  fetchNotes,
  createNote,
  updateNote,
  deleteNote,
} from './services/api';
import { Plus, Upload, Settings as SettingsIcon, Bell } from 'lucide-react';

const THEME_STORAGE_KEY = 'twenty_leads_theme_color';
const DEFAULT_BRAND_COLOR = '#e61952';

export function applyThemeColor(hex: string) {
  if (!hex) return;
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', hex);

  const cleanHex = hex.replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) || 0;

  root.style.setProperty('--brand-subtle', `rgba(${r}, ${g}, ${b}, 0.08)`);
  root.style.setProperty('--brand-border', `rgba(${r}, ${g}, ${b}, 0.35)`);

  const hoverR = Math.max(0, r - 25);
  const hoverG = Math.max(0, g - 25);
  const hoverB = Math.max(0, b - 25);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  root.style.setProperty('--brand-hover', `#${toHex(hoverR)}${toHex(hoverG)}${toHex(hoverB)}`);

  localStorage.setItem(THEME_STORAGE_KEY, hex);
}

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('pipeline');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [leads, setLeads] = useState<DPCLead[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [metrics, setMetrics] = useState<KPIMetrics | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Theme
  const [themeHex, setThemeHex] = useState(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_BRAND_COLOR;
  });

  // Pipeline Filter / View Mode
  const [pipelineViewMode, setPipelineViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  // Modals & Drawers
  const [selectedLead, setSelectedLead] = useState<DPCLead | null>(null);
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<DPCLead | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [emailModalLead, setEmailModalLead] = useState<DPCLead | null>(null);

  // Task & Note Modals
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

  // Initialize theme
  useEffect(() => {
    applyThemeColor(themeHex);
  }, [themeHex]);

  const handleThemeChange = (hex: string) => {
    setThemeHex(hex);
    applyThemeColor(hex);
  };

  // Load All CRM Data
  const loadAllData = useCallback(async () => {
    try {
      const [leadsRes, metricsRes, tasksRes, notesRes] = await Promise.all([
        fetchLeads({
          search: searchQuery,
          status: statusFilter,
          source: sourceFilter,
          sort_by: sortBy,
          sort_dir: sortDir,
        }),
        fetchKPIMetrics(),
        fetchTasks(),
        fetchNotes(),
      ]);
      setLeads(leadsRes);
      setMetrics(metricsRes);
      setTasks(tasksRes);
      setNotes(notesRes);

      if (selectedLead) {
        const fresh = leadsRes.find((l) => l.id === selectedLead.id);
        if (fresh) setSelectedLead(fresh);
      }
    } catch (err) {
      console.error('Error loading CRM data:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [searchQuery, statusFilter, sourceFilter, sortBy, sortDir, selectedLead]);

  useEffect(() => {
    loadAllData();
  }, [searchQuery, statusFilter, sourceFilter, sortBy, sortDir]);

  // Global Shortcut for Command Palette (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    loadAllData();
  };

  // --- Lead Handlers ---
  const handleSaveLead = async (data: Partial<DPCLead>) => {
    if (editingLead) {
      await updateLead(editingLead.id, data);
    } else {
      await createLead(data);
    }
    loadAllData();
  };

  const handleUpdateStatus = async (lead: DPCLead, nextStatus: NurtureStatus) => {
    try {
      const updated = await updateLead(lead.id, { nurture_status: nextStatus });
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? updated : l)));
      if (selectedLead && selectedLead.id === lead.id) {
        setSelectedLead(updated);
      }
      fetchKPIMetrics().then(setMetrics).catch(console.error);
    } catch (err: any) {
      alert('Error updating status: ' + err.message);
    }
  };

  const handleDeleteLead = async (lead: DPCLead) => {
    try {
      await deleteLead(lead.id);
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
      if (selectedLead && selectedLead.id === lead.id) {
        setSelectedLead(null);
      }
      fetchKPIMetrics().then(setMetrics).catch(console.error);
    } catch (err: any) {
      alert('Error deleting lead: ' + err.message);
    }
  };

  const handleAddNoteToLead = async (leadId: number, noteText: string) => {
    await addLeadActivity(leadId, {
      type: 'note',
      text: 'Activity Note Logged',
      desc: noteText,
    });
    loadAllData();
  };

  const handleSortChange = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  // --- Task Handlers ---
  const handleSaveTask = async (data: Partial<TaskItem>) => {
    if (editingTask) {
      await updateTask(editingTask.id, data);
    } else {
      await createTask(data);
    }
    loadAllData();
  };

  const handleUpdateTaskStatus = async (task: TaskItem, newStatus: TaskStatus) => {
    await updateTask(task.id, { status: newStatus });
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
  };

  const handleDeleteTask = async (task: TaskItem) => {
    await deleteTask(task.id);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  // --- Note Handlers ---
  const handleSaveNote = async (data: Partial<NoteItem>) => {
    if (editingNote) {
      await updateNote(editingNote.id, data);
    } else {
      await createNote(data);
    }
    loadAllData();
  };

  const handleTogglePinNote = async (note: NoteItem) => {
    const updated = await updateNote(note.id, { is_pinned: !note.is_pinned });
    setNotes((prev) => prev.map((n) => (n.id === note.id ? updated : n)));
  };

  const handleDeleteNote = async (note: NoteItem) => {
    await deleteNote(note.id);
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
  };

  const getBreadcrumbTitle = () => {
    switch (activeTab) {
      case 'pipeline': return 'Pipeline & Funnel Stages';
      case 'leads': return 'All Leads & Prospective Members';
      case 'tasks': return 'Tasks & Clinical Follow-ups';
      case 'notes': return 'Clinical Notes & Intake Logs';
      case 'analytics': return 'Analytics & Cohorts';
      case 'settings': return 'Practice & CRM Settings';
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-app)' }}>
      {/* Left Workspace Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenImport={() => setIsImportOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        counts={{
          leads: leads.length,
          tasks: tasks.filter((t) => t.status !== 'DONE').length,
          notes: notes.length,
        }}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />

      {/* Main Workspace Body */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflowX: 'hidden' }}>
        {/* Top Navbar with Breadcrumbs & Actions */}
        <nav
          style={{
            height: '64px',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid var(--border-subtle)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 30,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-tertiary)' }}>Workspace</span>
            <span style={{ fontSize: '13px', color: 'var(--text-tertiary)' }}>/</span>
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {getBreadcrumbTitle()}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Dynamic Theme Color Customizer */}
            <ThemeColorPicker currentHex={themeHex} onSelectColor={handleThemeChange} />

            <button
              className="btn btn-secondary btn-icon"
              onClick={() => setIsSettingsOpen(true)}
              title="Practice Settings"
            >
              <SettingsIcon size={16} color="var(--text-secondary)" />
            </button>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => { setEditingLead(null); setIsAddLeadOpen(true); }}
            >
              <Plus size={14} />
              <span>New Lead</span>
            </button>
          </div>
        </nav>

        {/* Global KPI Metrics Bar (for Pipeline & Leads tabs) */}
        {(activeTab === 'pipeline' || activeTab === 'leads') && (
          <KPIDashboard
            metrics={metrics}
            activeSourceFilter={sourceFilter}
            onSelectSourceFilter={(src) => {
              if (src === 'SIGNED_UP') {
                setStatusFilter('SIGNED_UP');
                setSourceFilter('');
              } else {
                setSourceFilter(src);
                setStatusFilter('');
              }
            }}
          />
        )}

        {/* Dynamic Workspace Tab Content */}
        <div style={{ flex: 1, paddingTop: '16px' }}>
          {activeTab === 'pipeline' && (
            <div>
              <ViewSwitcher
                viewMode={pipelineViewMode}
                onToggleViewMode={setPipelineViewMode}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                sourceFilter={sourceFilter}
                onSourceChange={setSourceFilter}
                statusFilter={statusFilter}
                onStatusChange={setStatusFilter}
                onRefresh={handleManualRefresh}
                isRefreshing={isRefreshing}
                totalCount={leads.length}
              />
              {pipelineViewMode === 'kanban' ? (
                <KanbanView
                  leads={leads}
                  onSelectLead={setSelectedLead}
                  onUpdateLeadStatus={handleUpdateStatus}
                  onOpenSendEmail={setEmailModalLead}
                />
              ) : (
                <TableView
                  leads={leads}
                  onSelectLead={setSelectedLead}
                  onUpdateLeadStatus={handleUpdateStatus}
                  onOpenSendEmail={setEmailModalLead}
                  onDeleteLead={handleDeleteLead}
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSortChange={handleSortChange}
                />
              )}
            </div>
          )}

          {activeTab === 'leads' && (
            <AllLeadsView
              leads={leads}
              onSelectLead={setSelectedLead}
              onOpenAddLead={() => { setEditingLead(null); setIsAddLeadOpen(true); }}
              onOpenImport={() => setIsImportOpen(true)}
              onUpdateLeadStatus={handleUpdateStatus}
              onOpenSendEmail={setEmailModalLead}
              onDeleteLead={handleDeleteLead}
              sortBy={sortBy}
              sortDir={sortDir}
              onSortChange={handleSortChange}
              onRefresh={handleManualRefresh}
              isRefreshing={isRefreshing}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              leads={leads}
              onOpenCreateTask={() => { setEditingTask(null); setIsTaskModalOpen(true); }}
              onEditTask={(task) => { setEditingTask(task); setIsTaskModalOpen(true); }}
              onUpdateStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
              onSelectLead={setSelectedLead}
            />
          )}

          {activeTab === 'notes' && (
            <NotesView
              notes={notes}
              leads={leads}
              onOpenCreateNote={() => { setEditingNote(null); setIsNoteModalOpen(true); }}
              onEditNote={(note) => { setEditingNote(note); setIsNoteModalOpen(true); }}
              onTogglePin={handleTogglePinNote}
              onDeleteNote={handleDeleteNote}
              onSelectLead={setSelectedLead}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              metrics={metrics}
              leads={leads}
              onRefresh={handleManualRefresh}
            />
          )}

          {activeTab === 'settings' && (
            <div style={{ padding: '0 24px 24px 24px' }}>
              <div className="glass-card" style={{ padding: '24px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
                  Practice Configuration & Settings
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                  Manage clinic SMTP credentials, automated nurture schedule, BigQuery streams, and custom brand theme.
                </p>
                <button className="btn btn-primary" onClick={() => setIsSettingsOpen(true)}>
                  <SettingsIcon size={15} />
                  <span>Open Configuration Drawer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slide-out Lead Detail Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onEditLead={(lead) => { setEditingLead(lead); setIsAddLeadOpen(true); }}
        onDeleteLead={handleDeleteLead}
        onOpenSendEmail={setEmailModalLead}
        onUpdateLeadStatus={handleUpdateStatus}
        onAddNote={handleAddNoteToLead}
      />

      {/* Create / Edit Lead Modal */}
      <LeadModal
        isOpen={isAddLeadOpen}
        onClose={() => { setIsAddLeadOpen(false); setEditingLead(null); }}
        onSave={handleSaveLead}
        lead={editingLead}
      />

      {/* Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => { setIsTaskModalOpen(false); setEditingTask(null); }}
        onSave={handleSaveTask}
        task={editingTask}
        leads={leads}
      />

      {/* Note Modal */}
      <NoteModal
        isOpen={isNoteModalOpen}
        onClose={() => { setIsNoteModalOpen(false); setEditingNote(null); }}
        onSave={handleSaveNote}
        note={editingNote}
        leads={leads}
      />

      {/* Smart CSV/Excel Import Wizard Modal */}
      <SmartImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportCompleted={loadAllData}
      />

      {/* Send Drip Email Modal */}
      <SendEmailModal
        isOpen={Boolean(emailModalLead)}
        onClose={() => setEmailModalLead(null)}
        lead={emailModalLead}
        onEmailSent={loadAllData}
      />

      {/* Practice Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentThemeHex={themeHex}
        onThemeChange={handleThemeChange}
      />

      {/* Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        leads={leads}
        onSelectLead={setSelectedLead}
        onOpenAddLead={() => { setEditingLead(null); setIsAddLeadOpen(true); }}
        onOpenImport={() => setIsImportOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onFilterStage={(st) => setStatusFilter(st)}
      />
    </div>
  );
}

export default App;
