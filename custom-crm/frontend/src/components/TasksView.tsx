import React, { useState } from 'react';
import {
  CheckSquare,
  Plus,
  Search,
  Calendar,
  User,
  Clock,
  CheckCircle2,
  Circle,
  MoreVertical,
  Trash2,
  Edit2,
  Flag,
  ArrowRight,
} from 'lucide-react';
import { TaskItem, TaskPriority, TaskStatus, DPCLead } from '../types';

interface TasksViewProps {
  tasks: TaskItem[];
  leads: DPCLead[];
  onOpenCreateTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onUpdateStatus: (task: TaskItem, newStatus: TaskStatus) => void;
  onDeleteTask: (task: TaskItem) => void;
  onSelectLead: (lead: DPCLead) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  leads,
  onOpenCreateTask,
  onEditTask,
  onUpdateStatus,
  onDeleteTask,
  onSelectLead,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.lead_name && t.lead_name.toLowerCase().includes(q)) ||
        (t.assigned_to && t.assigned_to.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const getPriorityBadge = (priority: TaskPriority) => {
    switch (priority) {
      case 'URGENT':
        return <span style={{ fontSize: '11px', fontWeight: 700, color: '#b91c1c', background: '#fef2f2', padding: '2px 6px', borderRadius: '4px', border: '1px solid #fecaca' }}>🔴 Urgent</span>;
      case 'HIGH':
        return <span style={{ fontSize: '11px', fontWeight: 600, color: '#c2410c', background: '#fff7ed', padding: '2px 6px', borderRadius: '4px', border: '1px solid #ffedd5' }}>🟠 High</span>;
      case 'MEDIUM':
        return <span style={{ fontSize: '11px', fontWeight: 600, color: '#1d4ed8', background: '#eff6ff', padding: '2px 6px', borderRadius: '4px', border: '1px solid #dbeafe' }}>🔵 Medium</span>;
      case 'LOW':
        return <span style={{ fontSize: '11px', fontWeight: 500, color: '#475569', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>⚪ Low</span>;
    }
  };

  const isOverdue = (dueDateStr?: string) => {
    if (!dueDateStr) return false;
    const due = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due < today;
  };

  return (
    <div style={{ padding: '0 24px 24px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Workspace Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Tasks & Clinical Follow-ups
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', margin: 0 }}>
            Track patient intake tasks, doctor callbacks, and discovery consultations
          </p>
        </div>

        <button className="btn btn-primary" onClick={onOpenCreateTask}>
          <Plus size={15} />
          <span>New Task</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        {/* Status Tabs */}
        <div style={{ display: 'flex', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          {[
            { id: 'ALL', label: `All (${tasks.length})` },
            { id: 'TODO', label: `To Do (${tasks.filter((t) => t.status === 'TODO').length})` },
            { id: 'IN_PROGRESS', label: `In Progress (${tasks.filter((t) => t.status === 'IN_PROGRESS').length})` },
            { id: 'DONE', label: `Completed (${tasks.filter((t) => t.status === 'DONE').length})` },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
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
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Priority Select */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="input-field"
            style={{ width: 'auto', padding: '5px 10px', fontSize: '12px', height: '34px' }}
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {/* Search */}
          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} color="var(--text-tertiary)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '30px', height: '34px', fontSize: '12px' }}
            />
          </div>
        </div>
      </div>

      {/* Task List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {filteredTasks.length === 0 ? (
          <div className="glass-card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '13px' }}>
            No tasks found matching current filters.
          </div>
        ) : (
          filteredTasks.map((t) => {
            const isDone = t.status === 'DONE';
            const overdue = isOverdue(t.due_date) && !isDone;
            const linkedLead = t.lead_id ? leads.find((l) => l.id === t.lead_id || l.lead_ref_id === t.lead_ref_id) : null;

            return (
              <div
                key={t.id}
                className="glass-card animate-fade-in"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  opacity: isDone ? 0.65 : 1,
                  transition: 'all 120ms ease',
                }}
              >
                {/* Left: Checkmark + Title + Desc */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                  <button
                    onClick={() => onUpdateStatus(t, isDone ? 'TODO' : 'DONE')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                    title={isDone ? 'Mark uncompleted' : 'Mark completed'}
                  >
                    {isDone ? (
                      <CheckCircle2 size={20} color="#059669" />
                    ) : (
                      <Circle size={20} color="var(--border-medium)" />
                    )}
                  </button>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: 600,
                          color: isDone ? 'var(--text-secondary)' : 'var(--text-primary)',
                          textDecoration: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {t.title}
                      </span>
                      {getPriorityBadge(t.priority)}
                    </div>

                    {t.description && (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.description}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Lead Link + Due Date + Assigned Staff + Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                  {/* Linked Lead */}
                  {t.lead_name && (
                    <button
                      onClick={() => linkedLead && onSelectLead(linkedLead)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                        fontWeight: 600,
                        color: 'var(--brand-primary)',
                        backgroundColor: 'var(--brand-subtle)',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        border: '1px solid var(--brand-border)',
                        cursor: linkedLead ? 'pointer' : 'default',
                      }}
                    >
                      <span>#{t.lead_ref_id || 'Lead'}</span>
                      <span>{t.lead_name}</span>
                    </button>
                  )}

                  {/* Due Date */}
                  {t.due_date && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                        fontWeight: 500,
                        color: overdue ? '#dc2626' : 'var(--text-secondary)',
                      }}
                    >
                      <Calendar size={13} color={overdue ? '#dc2626' : 'var(--text-tertiary)'} />
                      <span>{t.due_date}</span>
                      {overdue && <span style={{ color: '#dc2626', fontWeight: 700 }}>(Overdue)</span>}
                    </div>
                  )}

                  {/* Assigned To */}
                  {t.assigned_to && (
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <User size={12} />
                      <span>{t.assigned_to}</span>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => onEditTask(t)} title="Edit Task" style={{ padding: '4px 6px' }}>
                      <Edit2 size={13} />
                    </button>
                    <button
                      className="btn btn-subtle btn-sm"
                      onClick={() => { if (confirm(`Delete task "${t.title}"?`)) onDeleteTask(t); }}
                      title="Delete Task"
                      style={{ padding: '4px 6px', color: '#dc2626' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
