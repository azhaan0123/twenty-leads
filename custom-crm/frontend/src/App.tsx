import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { KPIDashboard } from './components/KPIDashboard';
import { ViewSwitcher } from './components/ViewSwitcher';
import { KanbanView } from './components/KanbanView';
import { TableView } from './components/TableView';
import { LeadDetailDrawer } from './components/LeadDetailDrawer';
import { LeadModal } from './components/LeadModal';
import { SmartImportModal } from './components/SmartImportModal';
import { SendEmailModal } from './components/SendEmailModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { CommandPalette } from './components/CommandPalette';
import { DPCLead, KPIMetrics, NurtureStatus } from './types';
import {
  fetchLeads,
  fetchKPIMetrics,
  createLead,
  updateLead,
  deleteLead,
  addLeadActivity,
} from './services/api';

const THEME_STORAGE_KEY = 'twenty_leads_theme_color';
const DEFAULT_BRAND_COLOR = '#e61952';

export function applyThemeColor(hex: string) {
  if (!hex) return;
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', hex);

  // Derive subtle & border tints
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
  const [leads, setLeads] = useState<DPCLead[]>([]);
  const [metrics, setMetrics] = useState<KPIMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Theme
  const [themeHex, setThemeHex] = useState(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_BRAND_COLOR;
  });

  // View & Filter States
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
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

  // Initialize theme
  useEffect(() => {
    applyThemeColor(themeHex);
  }, [themeHex]);

  const handleThemeChange = (hex: string) => {
    setThemeHex(hex);
    applyThemeColor(hex);
  };

  // Load Data
  const loadData = useCallback(async () => {
    try {
      const [leadsRes, metricsRes] = await Promise.all([
        fetchLeads({
          search: searchQuery,
          status: statusFilter,
          source: sourceFilter,
          sort_by: sortBy,
          sort_dir: sortDir,
        }),
        fetchKPIMetrics(),
      ]);
      setLeads(leadsRes);
      setMetrics(metricsRes);

      // Keep selected lead state in sync
      if (selectedLead) {
        const fresh = leadsRes.find((l) => l.id === selectedLead.id);
        if (fresh) setSelectedLead(fresh);
      }
    } catch (err) {
      console.error('Error loading CRM data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [searchQuery, statusFilter, sourceFilter, sortBy, sortDir, selectedLead]);

  useEffect(() => {
    loadData();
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
    loadData();
  };

  const handleSaveLead = async (data: Partial<DPCLead>) => {
    if (editingLead) {
      await updateLead(editingLead.id, data);
    } else {
      await createLead(data);
    }
    loadData();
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

  const handleAddNote = async (leadId: number, noteText: string) => {
    await addLeadActivity(leadId, {
      type: 'note',
      text: 'Activity Note Logged',
      desc: noteText,
    });
    loadData();
  };

  const handleSortChange = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-app)' }}>
      {/* Top Header */}
      <Header
        onOpenAddLead={() => { setEditingLead(null); setIsAddLeadOpen(true); }}
        onOpenImport={() => setIsImportOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        currentThemeHex={themeHex}
        onThemeChange={handleThemeChange}
      />

      {/* KPI Metric Dashboard */}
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

      {/* View Switcher & Filters */}
      <ViewSwitcher
        viewMode={viewMode}
        onToggleViewMode={setViewMode}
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

      {/* Main Board / Table Area */}
      <main style={{ flex: 1 }}>
        {viewMode === 'kanban' ? (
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
      </main>

      {/* Lead Detail Flyout Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onEditLead={(lead) => { setEditingLead(lead); setIsAddLeadOpen(true); }}
        onDeleteLead={handleDeleteLead}
        onOpenSendEmail={setEmailModalLead}
        onUpdateLeadStatus={handleUpdateStatus}
        onAddNote={handleAddNote}
      />

      {/* Create / Edit Lead Modal */}
      <LeadModal
        isOpen={isAddLeadOpen}
        onClose={() => { setIsAddLeadOpen(false); setEditingLead(null); }}
        onSave={handleSaveLead}
        lead={editingLead}
      />

      {/* Smart CSV/Excel Import Wizard Modal */}
      <SmartImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportCompleted={loadData}
      />

      {/* Send Drip Email Modal */}
      <SendEmailModal
        isOpen={Boolean(emailModalLead)}
        onClose={() => setEmailModalLead(null)}
        lead={emailModalLead}
        onEmailSent={loadData}
      />

      {/* Practice Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentThemeHex={themeHex}
        onThemeChange={handleThemeChange}
      />

      {/* Global Command Palette (Cmd+K) */}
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
