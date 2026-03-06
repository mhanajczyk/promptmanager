import React from 'react';

const STATUS_META = {
  new: { label: 'Nowe', color: '#1B2A4A' },
  in_progress: { label: 'W trakcie', color: '#B45309' },
  resolved: { label: 'Gotowe', color: '#0F766E' },
  rejected: { label: 'Odrzucone', color: '#DC2626' }
};

export default function ProjectCard({ project, onClick, onEdit, onDelete, recentPrompts = [] }) {
  const counts = project.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="pm-project-card" onClick={onClick}>
      <div className="pm-project-card-bar" style={{ background: project.color }} />
      <div className="pm-project-card-body">
        <div className="pm-project-card-top">
          <div className="pm-project-card-title-row">
            {project.signature_url ? (
              <img className="pm-project-card-logo" src={project.signature_url} alt="" />
            ) : project.logo_url ? (
              <img className="pm-project-card-logo" src={project.logo_url} alt="" />
            ) : (
              <span className="pm-project-card-color-dot" style={{ background: project.color }} />
            )}
            <div>
              <h3 className="pm-project-card-name">{project.name}</h3>
              {project.description && <p className="pm-project-card-desc">{project.description}</p>}
            </div>
          </div>
          <div className="pm-project-card-actions" onClick={e => e.stopPropagation()}>
            <button className="pm-btn-icon" onClick={onEdit} title="Edytuj">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
            </button>
          </div>
        </div>
        <div className="pm-project-card-stats">
          {total > 0 ? (
            Object.entries(STATUS_META).map(([key, meta]) => (
              (counts[key] || 0) > 0 && (
                <span key={key} className="pm-stat" style={{ color: meta.color }}>
                  <span className="pm-stat-dot" style={{ background: meta.color }} />
                  {meta.label} {counts[key]}
                </span>
              )
            ))
          ) : (
            <span className="pm-stat pm-stat-muted">Brak promptów</span>
          )}
        </div>
        {recentPrompts.length > 0 && (
          <div className="pm-project-card-recent">
            {recentPrompts.map(r => {
              const st = STATUS_META[r.status] || STATUS_META.new;
              return (
                <div key={r.id} className="pm-project-card-recent-item">
                  <span className="pm-project-card-recent-dot" style={{ background: st.color }} />
                  <span className="pm-project-card-recent-title">{r.title}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
