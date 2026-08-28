import React from 'react';
import { LayoutGrid, Table, Search, RefreshCw, Filter } from 'lucide-react';
import { NurtureStatus } from '../types';

interface ViewSwitcherProps {
  viewMode: 'kanban' | 'table';
  onToggleViewMode: (mode: 'kanban' | 'table') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sourceFilter: string;
  onSourceChange: (s: string) => void;
  statusFilter: string;
  onStatusChange: (st: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  totalCount: number;
}

export const ViewSwitcher: React.FC<ViewSwitcherProps> = ({
  viewMode,
  onToggleViewMode,
  searchQuery,
  onSearchChange,
  sourceFilter,
  onSourceChange,
  statusFilter,
  onStatusChange,
  onRefresh,
  isRefreshing,
  totalCount,
}) => {
  return (
    <div
      style={{
        margin: '0 20px 16px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
      }}
    >
      {/* Left: Source Tabs & Status Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {/* Source Segmented Control */}
        <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          {[
            { id: '', label: 'All Sources' },
            { id: 'community', label: 'Community' },
            { id: 'employer', label: 'Employer' },
          ].map((tab) => {
            const isActive = sourceFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSourceChange(tab.id)}
                style={{
                  padding: '5px 12px',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  backgroundColor: isActive ? '#ffffff' : 'transparent',
                  border: 'none',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Stage Filter Dropdown */}
        <select
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          className="input-field"
          style={{ width: 'auto', padding: '6px 12px', fontSize: '12px', height: '34px', cursor: 'pointer' }}
        >
          <option value="">All Stages</option>
          <option value="W1-Day1">Day 1: Welcome</option>
          <option value="W1-Day3">Day 3: Savings</option>
          <option value="W1-Day7">Day 7: Enroll</option>
          <option value="W1-Day14">Day 14: Last Note</option>
          <option value="SIGNED_UP">Signed Up 🏆</option>
          <option value="OPTED_OUT">Opted Out</option>
          <option value="NON_RESPONSIVE">Non Responsive</option>
        </select>

        <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginLeft: '4px' }}>
          ({totalCount} {totalCount === 1 ? 'lead' : 'leads'})
        </span>
      </div>

      {/* Right: Search + Refresh + Kanban/Table Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* Search Field */}
        <div style={{ position: 'relative', width: '220px' }}>
          <Search
            size={14}
            color="var(--text-tertiary)"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="input-field"
            placeholder="Search leads..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{ paddingLeft: '32px', height: '34px', fontSize: '12px' }}
          />
        </div>

        {/* Refresh Button */}
        <button
          className="btn btn-secondary btn-icon"
          onClick={onRefresh}
          title="Refresh Data"
          disabled={isRefreshing}
          style={{ height: '34px', width: '34px' }}
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} color="var(--text-secondary)" />
        </button>

        {/* View Mode Toggle */}
        <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <button
            onClick={() => onToggleViewMode('kanban')}
            title="Kanban Pipeline View"
            style={{
              padding: '5px 8px',
              backgroundColor: viewMode === 'kanban' ? '#ffffff' : 'transparent',
              color: viewMode === 'kanban' ? 'var(--brand-primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              boxShadow: viewMode === 'kanban' ? 'var(--shadow-sm)' : 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            onClick={() => onToggleViewMode('table')}
            title="Table Grid View"
            style={{
              padding: '5px 8px',
              backgroundColor: viewMode === 'table' ? '#ffffff' : 'transparent',
              color: viewMode === 'table' ? 'var(--brand-primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              boxShadow: viewMode === 'table' ? 'var(--shadow-sm)' : 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Table size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
