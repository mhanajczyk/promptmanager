import React, { useState, useRef, useEffect } from 'react';
import { uploadAttachment } from '../api';

const STATUS_META = {
  new: { label: 'Nowy', color: '#1B2A4A' },
  in_progress: { label: 'W trakcie', color: '#B45309' },
  resolved: { label: 'Gotowy', color: '#0F766E' },
  rejected: { label: 'Odrzucony', color: '#DC2626' }
};

function CatDropdown({ categories, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = categories.find(c => String(c.id) === String(value));

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="pm-dropdown" ref={ref}>
      <button type="button" className="pm-dropdown-trigger" onClick={() => setOpen(!open)}>
        <span>{selected ? selected.name : '-- Bez kategorii --'}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="pm-dropdown-list">
          <div className={`pm-dropdown-option ${!value ? 'active' : ''}`} onClick={() => { onChange(''); setOpen(false); }}>
            -- Bez kategorii --
          </div>
          {categories.map(cat => (
            <div key={cat.id} className={`pm-dropdown-option ${String(cat.id) === String(value) ? 'active' : ''}`}
              onClick={() => { onChange(cat.id); setOpen(false); }}>
              {cat.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LinksEditor({ links, onChange }) {
  const add = () => onChange([...links, { url: '', name: '' }]);
  const remove = (i) => onChange(links.filter((_, idx) => idx !== i));
  const update = (i, field, val) => {
    const copy = [...links];
    copy[i] = { ...copy[i], [field]: val };
    onChange(copy);
  };

  return (
    <div className="pm-links-editor">
      {links.map((link, i) => (
        <div key={i} className="pm-links-row">
          <input className="pm-input" placeholder="https://..." value={link.url} onChange={e => update(i, 'url', e.target.value)} />
          <input className="pm-input" placeholder="Opis linku" value={link.name} onChange={e => update(i, 'name', e.target.value)} />
          <button type="button" className="pm-btn-icon pm-btn-icon-danger" onClick={() => remove(i)} title="Usuń link">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
      ))}
      <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={add}>+ Dodaj link</button>
    </div>
  );
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ============ SUBTASKS EDITOR (edit mode) ============

function SubtasksEditor({ subtasks, onChange, projectId, promptId, onReload }) {
  const fileRefs = useRef({});

  const addSubtask = () => {
    onChange([...subtasks, { id: `st_${Date.now()}`, title: '', done: false, links: [], attachments: [] }]);
  };

  const removeSubtask = (i) => onChange(subtasks.filter((_, idx) => idx !== i));

  const updateSubtask = (i, field, val) => {
    const copy = [...subtasks];
    copy[i] = { ...copy[i], [field]: val };
    onChange(copy);
  };

  const addSubtaskLink = (i) => {
    const copy = [...subtasks];
    copy[i] = { ...copy[i], links: [...(copy[i].links || []), { url: '', name: '' }] };
    onChange(copy);
  };

  const updateSubtaskLink = (si, li, field, val) => {
    const copy = [...subtasks];
    const links = [...(copy[si].links || [])];
    links[li] = { ...links[li], [field]: val };
    copy[si] = { ...copy[si], links };
    onChange(copy);
  };

  const removeSubtaskLink = (si, li) => {
    const copy = [...subtasks];
    copy[si] = { ...copy[si], links: copy[si].links.filter((_, idx) => idx !== li) };
    onChange(copy);
  };

  const handleSubtaskFile = async (si, e) => {
    const files = Array.from(e.target.files);
    if (!files.length || !projectId || !promptId) return;
    try {
      for (const file of files) {
        const result = await uploadAttachment(projectId, promptId, file);
        const copy = [...subtasks];
        copy[si] = { ...copy[si], attachments: [...(copy[si].attachments || []), result] };
        onChange(copy);
      }
      if (onReload) onReload();
    } catch (err) {
      console.error('Subtask upload error:', err);
    }
    if (fileRefs.current[si]) fileRefs.current[si].value = '';
  };

  const removeSubtaskAttachment = (si, ai) => {
    const copy = [...subtasks];
    copy[si] = { ...copy[si], attachments: copy[si].attachments.filter((_, idx) => idx !== ai) };
    onChange(copy);
  };

  return (
    <div className="pm-subtasks-editor">
      {subtasks.map((st, i) => (
        <div key={st.id || i} className="pm-subtask-edit-item">
          <div className="pm-subtask-edit-header">
            <label className="pm-subtask-checkbox">
              <input type="checkbox" checked={st.done} onChange={e => updateSubtask(i, 'done', e.target.checked)} />
              <span className={`pm-subtask-check ${st.done ? 'checked' : ''}`}>
                {st.done && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>}
              </span>
            </label>
            <input
              className="pm-input pm-subtask-title-input"
              placeholder="Tytuł subtaska..."
              value={st.title}
              onChange={e => updateSubtask(i, 'title', e.target.value)}
            />
            <button type="button" className="pm-btn-icon pm-btn-icon-danger" onClick={() => removeSubtask(i)} title="Usuń subtask">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>

          {/* Subtask links */}
          {(st.links || []).length > 0 && (
            <div className="pm-subtask-extras">
              {st.links.map((link, li) => (
                <div key={li} className="pm-links-row pm-links-row-sm">
                  <input className="pm-input pm-input-sm" placeholder="https://..." value={link.url} onChange={e => updateSubtaskLink(i, li, 'url', e.target.value)} />
                  <input className="pm-input pm-input-sm" placeholder="Opis" value={link.name || ''} onChange={e => updateSubtaskLink(i, li, 'name', e.target.value)} />
                  <button type="button" className="pm-btn-icon pm-btn-icon-danger" onClick={() => removeSubtaskLink(i, li)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Subtask attachments */}
          {(st.attachments || []).length > 0 && (
            <div className="pm-subtask-extras">
              <div className="pm-attachments-list">
                {st.attachments.map((att, ai) => (
                  <div key={ai} className="pm-attachment-chip">
                    <a href={att.url} target="_blank" rel="noopener noreferrer" className="pm-attachment-link">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      <span>{att.name}</span>
                    </a>
                    <button type="button" className="pm-btn-icon-xs" onClick={() => removeSubtaskAttachment(i, ai)}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Subtask add link/file buttons */}
          <div className="pm-subtask-add-row">
            <button type="button" className="pm-btn pm-btn-ghost pm-btn-xs" onClick={() => addSubtaskLink(i)}>+ Link</button>
            <input
              type="file"
              ref={el => fileRefs.current[i] = el}
              onChange={e => handleSubtaskFile(i, e)}
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.doc,.docx,.xls,.xlsx,.txt,.csv"
              style={{ display: 'none' }}
            />
            <button type="button" className="pm-btn pm-btn-ghost pm-btn-xs" onClick={() => fileRefs.current[i]?.click()}>+ Plik</button>
          </div>
        </div>
      ))}
      <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={addSubtask}>+ Dodaj subtask</button>
    </div>
  );
}

// ============ SUBTASKS VIEW (read-only) ============

function SubtasksView({ subtasks }) {
  if (!Array.isArray(subtasks) || subtasks.length === 0) return null;
  const done = subtasks.filter(s => s.done).length;

  return (
    <>
      <label className="pm-label">
        Subtaski
        <span className="pm-subtasks-progress">{done}/{subtasks.length}</span>
      </label>
      <div className="pm-subtasks-view">
        {/* Progress bar */}
        <div className="pm-subtasks-bar">
          <div className="pm-subtasks-bar-fill" style={{ width: `${subtasks.length > 0 ? (done / subtasks.length) * 100 : 0}%` }} />
        </div>
        {subtasks.map((st, i) => (
          <div key={st.id || i} className={`pm-subtask-view-item ${st.done ? 'done' : ''}`}>
            <span className={`pm-subtask-check ${st.done ? 'checked' : ''}`}>
              {st.done && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>}
            </span>
            <div className="pm-subtask-view-content">
              <span className={`pm-subtask-view-title ${st.done ? 'done' : ''}`}>{st.title}</span>
              {Array.isArray(st.links) && st.links.length > 0 && (
                <div className="pm-subtask-view-links">
                  {st.links.filter(l => l.url).map((link, li) => (
                    <a key={li} href={link.url} target="_blank" rel="noopener noreferrer" className="pm-view-link">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                      {link.name || link.url}
                    </a>
                  ))}
                </div>
              )}
              {Array.isArray(st.attachments) && st.attachments.length > 0 && (
                <div className="pm-attachments-list" style={{ marginTop: 4 }}>
                  {st.attachments.map((att, ai) => (
                    <div key={ai} className="pm-attachment-chip">
                      <a href={att.url} target="_blank" rel="noopener noreferrer" className="pm-attachment-link">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                        <span>{att.name}</span>
                        {att.size && <span className="pm-attachment-size">{formatFileSize(att.size)}</span>}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ============ VIEW MODE ============

function PromptView({ prompt, categories, onEdit, onClose }) {
  const [copied, setCopied] = useState(false);
  const statusMeta = STATUS_META[prompt.status] || STATUS_META.new;
  const category = categories.find(c => String(c.id) === String(prompt.category_id));
  const links = Array.isArray(prompt.links) ? prompt.links.filter(l => l.url) : (prompt.link ? [{ url: prompt.link, name: '' }] : []);
  const attachments = Array.isArray(prompt.attachments) ? prompt.attachments : [];
  const subtasks = Array.isArray(prompt.subtasks) ? prompt.subtasks : [];

  const handleCopy = async () => {
    const text = `${prompt.title}\n\n${prompt.content || ''}${prompt.solution ? '\n\n--- Rozwiązanie ---\n' + prompt.solution : ''}`;
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="pm-modal-overlay" onClick={onClose}>
      <div className="pm-modal pm-modal-wide" onClick={e => e.stopPropagation()}>
        <div className="pm-modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pm-status-label active" style={{ background: statusMeta.color, borderColor: statusMeta.color, color: '#fff', fontSize: '0.7rem', padding: '2px 10px' }}>
              {statusMeta.label}
            </span>
            {prompt.title}
          </h2>
          <div className="pm-modal-header-actions">
            <button className={`pm-btn-icon ${copied ? 'copied' : ''}`} onClick={handleCopy} title="Kopiuj wszystko">
              {copied ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F766E" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="0" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
              )}
            </button>
            <button className="pm-btn-icon" onClick={onClose}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </div>

        <div className="pm-modal-body">
          {prompt.content && (
            <>
              <label className="pm-label">Treść prompta</label>
              <div className="pm-view-block">{prompt.content}</div>
            </>
          )}

          <SubtasksView subtasks={subtasks} />

          {category && (
            <>
              <label className="pm-label">Kategoria</label>
              <div className="pm-view-inline">{category.name}</div>
            </>
          )}

          {links.length > 0 && (
            <>
              <label className="pm-label">Linki</label>
              <div className="pm-view-links">
                {links.map((link, i) => (
                  <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" className="pm-view-link">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                    {link.name || link.url}
                  </a>
                ))}
              </div>
            </>
          )}

          {attachments.length > 0 && (
            <>
              <label className="pm-label">Załączniki</label>
              <div className="pm-attachments-list">
                {attachments.map((att, i) => (
                  <div key={i} className="pm-attachment-chip">
                    <a href={att.url} target="_blank" rel="noopener noreferrer" className="pm-attachment-link">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      <span>{att.name}</span>
                      {att.size && <span className="pm-attachment-size">{formatFileSize(att.size)}</span>}
                    </a>
                  </div>
                ))}
              </div>
            </>
          )}

          {prompt.solution && (
            <>
              <label className="pm-label">Rozwiązanie / Notatki</label>
              <div className="pm-view-block pm-view-solution">{prompt.solution}</div>
            </>
          )}

          <div className="pm-modal-meta">
            {prompt.created_by_name && <span>Autor: {prompt.created_by_name} &middot; </span>}
            {formatDate(prompt.created_at)} &middot; Ostatnia zmiana: {formatDate(prompt.updated_at)}
            {prompt.updated_by_name && <span> ({prompt.updated_by_name})</span>}
          </div>
        </div>

        <div className="pm-modal-actions">
          <div></div>
          <div className="pm-modal-actions-right">
            <button className="pm-btn pm-btn-ghost" onClick={onClose}>Zamknij</button>
            <button className="pm-btn pm-btn-primary" onClick={onEdit}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 6 }}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              Edytuj
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ EDIT MODE ============

function PromptEdit({ prompt, categories, projectId, onSave, onDelete, onClose, onReload, onBack }) {
  const [title, setTitle] = useState(prompt.title);
  const [content, setContent] = useState(prompt.content || '');
  const [status, setStatus] = useState(prompt.status);
  const [solution, setSolution] = useState(prompt.solution || '');
  const [categoryId, setCategoryId] = useState(prompt.category_id || '');
  const [links, setLinks] = useState(() => {
    if (Array.isArray(prompt.links) && prompt.links.length > 0) return prompt.links;
    if (prompt.link) return [{ url: prompt.link, name: '' }];
    return [];
  });
  const [attachments, setAttachments] = useState(() => {
    return Array.isArray(prompt.attachments) ? prompt.attachments : [];
  });
  const [subtasks, setSubtasks] = useState(() => {
    return Array.isArray(prompt.subtasks) ? prompt.subtasks : [];
  });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleSave = () => {
    const cleanLinks = links.filter(l => l.url.trim());
    const cleanSubtasks = subtasks.filter(s => s.title.trim()).map(s => ({
      ...s,
      links: (s.links || []).filter(l => l.url.trim())
    }));
    onSave({
      title, content, status, solution,
      category_id: categoryId || null,
      link: cleanLinks.length > 0 ? cleanLinks[0].url : null,
      links: cleanLinks,
      attachments,
      subtasks: cleanSubtasks
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length || !projectId) return;
    setUploading(true);
    try {
      for (const file of files) {
        const result = await uploadAttachment(projectId, prompt.id, file);
        setAttachments(prev => [...prev, result]);
      }
      if (onReload) onReload();
    } catch (err) {
      console.error('Upload error:', err);
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeAttachment = (i) => {
    setAttachments(prev => prev.filter((_, idx) => idx !== i));
  };

  return (
    <div className="pm-modal-overlay" onClick={onClose}>
      <div className="pm-modal pm-modal-wide" onClick={e => e.stopPropagation()}>
        <div className="pm-modal-header">
          <h2>Edycja prompta</h2>
          <div className="pm-modal-header-actions">
            <button className="pm-btn-icon" onClick={onClose}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </div>

        <div className="pm-modal-body">
          <label className="pm-label">Tytuł</label>
          <input className="pm-input" value={title} onChange={e => setTitle(e.target.value)} />

          <label className="pm-label">Treść prompta</label>
          <textarea className="pm-input pm-textarea pm-textarea-tall" value={content} onChange={e => setContent(e.target.value)} rows={8} />

          <label className="pm-label">Subtaski</label>
          <SubtasksEditor
            subtasks={subtasks}
            onChange={setSubtasks}
            projectId={projectId}
            promptId={prompt.id}
            onReload={onReload}
          />

          {categories.length > 0 && (
            <>
              <label className="pm-label">Kategoria</label>
              <CatDropdown categories={categories} value={categoryId} onChange={setCategoryId} />
            </>
          )}

          <label className="pm-label">Linki</label>
          <LinksEditor links={links} onChange={setLinks} />

          <label className="pm-label">Załączniki</label>
          <div className="pm-attachments-section">
            {attachments.length > 0 && (
              <div className="pm-attachments-list">
                {attachments.map((att, i) => (
                  <div key={i} className="pm-attachment-chip">
                    <a href={att.url} target="_blank" rel="noopener noreferrer" className="pm-attachment-link">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      <span>{att.name}</span>
                      {att.size && <span className="pm-attachment-size">{formatFileSize(att.size)}</span>}
                    </a>
                    <button type="button" className="pm-btn-icon-xs" onClick={() => removeAttachment(i)} title="Usuń">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="pm-attachments-upload">
              <input type="file" ref={fileRef} onChange={handleFileUpload} multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.doc,.docx,.xls,.xlsx,.txt,.csv" style={{ display: 'none' }} />
              <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? 'Wysyłanie...' : '+ Dodaj plik'}
              </button>
            </div>
          </div>

          <label className="pm-label">Status</label>
          <div className="pm-status-labels pm-status-labels-modal">
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                className={`pm-status-label ${status === key ? 'active' : ''}`}
                style={status === key ? { background: meta.color, borderColor: meta.color, color: '#fff' } : { borderColor: '#D1D5DB', color: '#6B7280' }}
                onClick={() => setStatus(key)}
              >
                {meta.label}
              </button>
            ))}
          </div>

          <label className="pm-label">Rozwiązanie / Notatki</label>
          <textarea className="pm-input pm-textarea pm-textarea-tall" value={solution} onChange={e => setSolution(e.target.value)} rows={6} placeholder="Wpisz rozwiązanie, notatki lub odpowiedź..." />

          <div className="pm-modal-meta">
            {formatDate(prompt.created_at)} &middot; Ostatnia zmiana: {formatDate(prompt.updated_at)}
          </div>
        </div>

        <div className="pm-modal-actions">
          <button className="pm-btn pm-btn-danger" onClick={onDelete}>Usuń</button>
          <div className="pm-modal-actions-right">
            <button className="pm-btn pm-btn-ghost" onClick={onBack}>Anuluj</button>
            <button className="pm-btn pm-btn-primary" onClick={handleSave}>Zapisz</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ MAIN MODAL (switches between view/edit) ============

export default function PromptModal({ prompt, categories = [], onSave, onDelete, onClose, projectId, onReload }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <PromptEdit
        prompt={prompt}
        categories={categories}
        projectId={projectId}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
        onReload={onReload}
        onBack={() => setEditing(false)}
      />
    );
  }

  return (
    <PromptView
      prompt={prompt}
      categories={categories}
      onEdit={() => setEditing(true)}
      onClose={onClose}
    />
  );
}
