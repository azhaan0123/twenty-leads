import React from 'react';
import { Search, Filter, RefreshCw } from 'lucide-react';
import { SourceTab } from '../types';

interface ClassicFilterBarProps {
  sourceFilter: string;
  onSourceChange: (val: string) => void;
  statusFilter: string;
  onStatusChange: (val: string) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  totalCount: number;
}

export const ClassicFilterBar: React.FC<ClassicFilterBarProps> = ({
  sourceFilter,
  onSourceChange,
  statusFilter,
  onStatusChange,
  searchQuery,
  onSearchChange,
  onRefresh,
  isRefreshing,
  totalCount,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        padding: '6px 0',
      }}
    >
      {/* Left: Filter Pills Strip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {/* Date Filter Pill */}
        <div className="filter-pill">
          <span className="filter-pill-key">Reporting Period:</span>
          <span className="filter-pill-val">01-01-2023 - 07-01-2026</span>
        </div>

        {/* Source Filter Select Pill */}
        <div className="filter-pill" style={{ padding: '2px 6px' }}>
          <span className="filter-pill-key">Source:</span>
          <select
            value={sourceFilter}
            onChange={(e) => onSourceChange(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              fontWeight: 600,
              fontSize: '12px',
              color: 'var(--hc-text-primary)',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="">All Sources</option>
            <option value="community">Community (D2C)</option>
            <option value="employer">Employer Sponsored</option>
          </select>
        </div>

        {/* Stage Filter Select Pill */}
        <div className="filter-pill" style={{ padding: '2px 6px' }}>
          <span className="filter-pill-key">Nurture Stage:</span>
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              fontWeight: 600,
              fontSize: '12px',
              color: 'var(--hc-text-primary)',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="">All Active Stages</option>
            <option value="W1-Day1">Day 1: Welcome</option>
            <option value="W1-Day3">Day 3: Savings</option>
            <option value="W1-Day7">Day 7: Enroll</option>
            <option value="W1-Day14">Day 14: Last Note</option>
            <option value="SIGNED_UP">Signed Up (Enrolled)</option>
            <option value="OPTED_OUT">Opted Out</option>
            <option value="NON_RESPONSIVE">Non Responsive</option>
          </select>
        </div>

        {/* Primary Physician Pill */}
        <div className="filter-pill">
          <span className="filter-pill-key">Primary Physician:</span>
          <span className="filter-pill-val">Dr. Miller (Primary)</span>
        </div>
      </div>

      {/* Right: Search & Refresh */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ position: 'relative', width: '220px' }}>
          <Search
            size={13}
            color="var(--hc-text-muted)"
            style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="input-field"
            placeholder="Search patients or IDs..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{ paddingLeft: '28px', height: '30px', fontSize: '12px' }}
          />
        </div>

        <button
          className="btn btn-secondary btn-icon"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Refresh patient records"
          style={{ height: '30px', width: '30px' }}
        >
          <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  );
};
