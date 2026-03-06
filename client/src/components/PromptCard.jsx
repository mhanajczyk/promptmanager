import React from 'react';

const STATUS_CONFIG = {
  new: { label: 'Nowy', color: '#3B82F6', bg: '#EFF6FF' },
  in_progress: { label: 'W trakcie', color: '#F59E0B', bg: '#FFFBEB' },
  resolved: { label: 'Rozwiazany', color: '#10B981', bg: '#ECFDF5' },
  rejected: { label: 'Odrzucony', color: '#EF4444', bg: '#FEF2F2' }
};

export default function PromptCard({ prompt, index, projectColor, onDragStart, onDragOver, onDrop, onClick, onStatusChange }) {
  const status = STATUS_CONFIG[prompt.status] || STATUS_CONFIG.new;

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  return (
    <div
      className="pm-prompt-card"
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onClick}
    >
      <div className="pm-prompt-card-drag">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.3">
          <circle cx="9" cy="6" r="1.5" fill="currentColor" /><circle cx="15" cy="6" r="1.5" fill="currentColor" />
          <circle cx="9" cy="12" r="1.5" fill="currentColor" /><circle cx="15" cy="12" r="1.5" fill="currentColor" />
          <circle cx="9" cy="18" r="1.5" fill="currentColor" /><circle cx="15" cy="18" r="1.5" fill="currentColor" />
        </svg>
      </div>
      <div className="pm-prompt-card-body">
        <div className="pm-prompt-card-top">
          <span className="pm-prompt-card-number" style={{ color: projectColor }}>#{index + 1}</span>
          <h4 className="pm-prompt-card-title">{prompt.title}</h4>
        </div>
        {prompt.content && <p className="pm-prompt-card-preview">{prompt.content.substring(0, 120)}{prompt.content.length > 120 ? '...' : ''}</p>}
        <div className="pm-prompt-card-footer">
          <span className="pm-status-badge" style={{ background: status.bg, color: status.color }}>{status.label}</span>
          <span className="pm-prompt-card-date">{formatDate(prompt.created_at)}</span>
          {prompt.solution && <span className="pm-solution-indicator" title="Ma rozwiązanie">Rozwiązanie</span>}
        </div>
      </div>
      <div className="pm-prompt-card-quick-status" onClick={e => e.stopPropagation()}>
        <select
          value={prompt.status}
          onChange={e => onStatusChange(e.target.value)}
          className="pm-status-select"
          style={{ borderColor: status.color }}
        >
          <option value="new">Nowy</option>
          <option value="in_progress">W trakcie</option>
          <option value="resolved">Rozwiazany</option>
          <option value="rejected">Odrzucony</option>
        </select>
      </div>
    </div>
  );
}
