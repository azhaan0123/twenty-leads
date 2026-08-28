import React, { useState, useEffect, useCallback } from 'react';
import { ClassicHeader } from './components/ClassicHeader';
import { ClassicKPIGrid } from './components/ClassicKPIGrid';
import { ClassicFilterBar } from './components/ClassicFilterBar';
import { ClassicKanbanView } from './components/ClassicKanbanView';
import { ClassicAllLeadsTable } from './components/ClassicAllLeadsTable';
import { ClassicFooter } from './components/ClassicFooter';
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
import {
  Download,
  Upload,
  Plus,
  Settings as SettingsIcon,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { WorkspaceTab } from './components/Sidebar';

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('pipeline');

  const [leads, setLeads] = useState<DPCLead[]>([]);
  const [metrics, setMetrics] = useState<KPIMetrics | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters & Sorting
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

  // Load All CRM Data
  const loadAllData = useCallback(async () => {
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

  // Global Command Palette (Cmd+K / Ctrl+K)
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
      text: 'Care Coordination Note Logged',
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

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--hc-canvas)', display: 'flex', flexDirection: 'column' }}>
      {/* 1. TOP GLOBAL STICKY HEADER (Logo Only) */}
      <ClassicHeader onLogoClick={() => setActiveTab('pipeline')} />

      {/* 2. MAIN CONTAINER CANVAS (Spacious horizontal padding) */}
      <main
        style={{
          flex: 1,
          padding: '18px 36px',
          maxWidth: '1720px',
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* Care Hub Sub-Navigation Strip */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid var(--hc-border)',
            borderRadius: 'var(--hc-radius)',
            padding: '6px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: 'var(--hc-shadow-2xs)',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--hc-brand)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Care Hub
            </span>
            <span style={{ color: 'var(--hc-border)' }}>|</span>
            <button
              onClick={() => setActiveTab('pipeline')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                fontWeight: activeTab === 'pipeline' ? 700 : 500,
                color: activeTab === 'pipeline' ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <LayoutDashboard size={13} />
              <span>Pipeline Funnel</span>
            </button>
            <span style={{ color: 'var(--hc-border)' }}>•</span>
            <button
              onClick={() => setActiveTab('leads')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                fontWeight: activeTab === 'leads' ? 700 : 500,
                color: activeTab === 'leads' ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Users size={13} />
              <span>All Leads Directory ({leads.length})</span>
            </button>
            <span style={{ color: 'var(--hc-border)' }}>•</span>
            <button
              onClick={() => setActiveTab('settings')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                fontWeight: activeTab === 'settings' ? 700 : 500,
                color: activeTab === 'settings' ? 'var(--hc-brand)' : 'var(--hc-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <SettingsIcon size={13} />
              <span>Settings & SMTP</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#28a745' }} />
            <span style={{ fontSize: '11px', color: 'var(--hc-text-secondary)', fontWeight: 600 }}>
              DPC Outreach Engine Active
            </span>
          </div>
        </div>

        {/* Title Bar & Top Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h1
              style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--hc-brand)',
                letterSpacing: '-0.02em',
                margin: 0,
              }}
            >
              {activeTab === 'pipeline' ? 'Direct Primary Care Lead Pipeline' : activeTab === 'leads' ? 'All Leads & Patient Directory' : 'Practice & CRM Configuration'}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              className="btn btn-secondary"
              onClick={() => {
                alert('Generating Comprehensive Direct Primary Care Utilization & Conversion Report...');
              }}
              style={{ position: 'relative' }}
            >
              <Download size={13} color="var(--hc-text-muted)" />
              <span>Generate Report</span>
              <span
                style={{
                  position: 'absolute',
                  top: '-5px',
                  right: '-4px',
                  backgroundColor: '#28a745',
                  color: '#ffffff',
                  fontSize: '8px',
                  fontWeight: 800,
                  padding: '1px 4px',
                  borderRadius: '2px',
                }}
              >
                BETA
              </span>
            </button>

            <button className="btn btn-secondary" onClick={() => setIsImportOpen(true)}>
              <Upload size={13} />
              <span>Smart Import</span>
            </button>

            <button
              className="btn btn-primary"
              onClick={() => { setEditingLead(null); setIsAddLeadOpen(true); }}
            >
              <Plus size={14} />
              <span>New Patient Lead</span>
            </button>
          </div>
        </div>

        {/* Global Filter Pills Strip */}
        <ClassicFilterBar
          sourceFilter={sourceFilter}
          onSourceChange={setSourceFilter}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={handleManualRefresh}
          isRefreshing={isRefreshing}
          totalCount={leads.length}
        />

        {/* Subtitle Note */}
        <p style={{ fontSize: '11px', color: 'var(--hc-text-secondary)', margin: 0 }}>
          Note: Click any patient card or directory row to inspect clinical notes, dispatch nurture drip templates, and view audit timelines.
        </p>

        {/* 4-Column Operational Summary KPI Grid */}
        <ClassicKPIGrid
          metrics={metrics}
          activeFilter={sourceFilter || statusFilter}
          onSelectFilter={(filterKey) => {
            if (filterKey === 'SIGNED_UP') {
              setStatusFilter('SIGNED_UP');
              setSourceFilter('');
            } else {
              setSourceFilter(filterKey);
              setStatusFilter('');
            }
          }}
        />

        {/* Main Content View */}
        <div style={{ marginTop: '4px' }}>
          {activeTab === 'pipeline' && (
            <ClassicKanbanView
              leads={leads}
              onSelectLead={setSelectedLead}
              onUpdateLeadStatus={handleUpdateStatus}
              onOpenSendEmail={setEmailModalLead}
            />
          )}

          {activeTab === 'leads' && (
            <ClassicAllLeadsTable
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

          {activeTab === 'settings' && (
            <div className="classic-card" style={{ padding: '20px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--hc-text-heading)', marginBottom: '8px' }}>
                Practice & CRM Settings
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--hc-text-secondary)', marginBottom: '16px' }}>
                Manage practice SMTP credentials, daily automated nurture schedules, BigQuery analytics sync, and practice branding.
              </p>
              <button className="btn btn-primary" onClick={() => setIsSettingsOpen(true)}>
                <SettingsIcon size={14} />
                <span>Open Practice Configuration Drawer</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* 3. CLASSIC ENTERPRISE COMPLIANCE FOOTER */}
      <ClassicFooter />

      {/* Slide-out Action Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onEditLead={(lead) => { setEditingLead(lead); setIsAddLeadOpen(true); }}
        onDeleteLead={handleDeleteLead}
        onOpenSendEmail={setEmailModalLead}
        onUpdateLeadStatus={handleUpdateStatus}
        onAddNote={handleAddNoteToLead}
      />

      {/* Create / Edit Patient Lead Modal */}
      <LeadModal
        isOpen={isAddLeadOpen}
        onClose={() => { setIsAddLeadOpen(false); setEditingLead(null); }}
        onSave={handleSaveLead}
        lead={editingLead}
      />

      {/* Smart CSV/Excel Import Wizard */}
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

      {/* Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentThemeHex="#e61952"
        onThemeChange={() => {}}
      />

      {/* Command Palette */}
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
