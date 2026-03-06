import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { getProjects, getPrompts, createPrompt, updatePrompt, deletePrompt, reorderPrompts, uploadAttachment, getCategories, createCategory, updateCategory, deleteCategory, getPromptLogs } from '../api';
import PromptModal from '../components/PromptModal';
import { useSystemUI } from '../components/SystemUI';

const STATUS_META = {
  new: { label: 'Nowy', color: '#1B2A4A', bg: '#E8EBF0' },
  in_progress: { label: 'W trakcie', color: '#B45309', bg: '#FEF3C7' },
  resolved: { label: 'Gotowy', color: '#0F766E', bg: '#D1FAE5' },
  rejected: { label: 'Odrzucony', color: '#DC2626', bg: '#FEE2E2' }
};

const FILTER_LABELS = {
  all: 'Wszystkie',
  new: 'Nowe',
  in_progress: 'W trakcie',
  resolved: 'Gotowe',
  rejected: 'Odrzucone'
};

function CatDropdown({ categories, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const selected = categories.find(c => String(c.id) === String(value));
  return (
    <div className="pm-dropdown" ref={ref}>
      <button type="button" className={`pm-dropdown-trigger ${open ? 'open' : ''} ${!value ? 'placeholder' : ''}`} onClick={() => setOpen(!open)}>
        {selected ? selected.name : '-- Bez kategorii --'}
        <svg className="pm-dropdown-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="pm-dropdown-list">
          <div className={`pm-dropdown-option ${!value ? 'selected' : ''}`} onClick={() => { onChange(''); setOpen(false); }}>Bez kategorii</div>
          {categories.map(c => (
            <div key={c.id} className={`pm-dropdown-option ${String(c.id) === String(value) ? 'selected' : ''}`} onClick={() => { onChange(String(c.id)); setOpen(false); }}>{c.name}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function LinksEditor({ links, onChange }) {
  const addLink = () => onChange([...links, { url: '', name: '' }]);
  const updateLink = (i, field, val) => {
    const next = [...links];
    next[i] = { ...next[i], [field]: val };
    onChange(next);
  };
  const removeLink = (i) => onChange(links.filter((_, idx) => idx !== i));

  return (
    <div className="pm-links-editor">
      {links.map((lnk, i) => (
        <div key={i} className="pm-links-row">
          <input className="pm-input pm-input-sm" placeholder="https://..." value={lnk.url} onChange={e => updateLink(i, 'url', e.target.value)} />
          <input className="pm-input pm-input-sm" placeholder="Opis linku..." value={lnk.name} onChange={e => updateLink(i, 'name', e.target.value)} />
          <button type="button" className="pm-btn-icon pm-btn-icon-danger" onClick={() => removeLink(i)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
      ))}
      <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={addLink}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        Dodaj link
      </button>
    </div>
  );
}

function NewSubtasksEditor({ subtasks, onChange }) {
  const addSubtask = () => onChange([...subtasks, { id: `st_${Date.now()}`, title: '', done: false, links: [] }]);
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
            <button type="button" className="pm-btn-icon pm-btn-icon-danger" onClick={() => removeSubtask(i)} title="Usuń">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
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
          <div className="pm-subtask-add-row">
            <button type="button" className="pm-btn pm-btn-ghost pm-btn-xs" onClick={() => addSubtaskLink(i)}>+ Link</button>
          </div>
        </div>
      ))}
      <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={addSubtask}>+ Dodaj subtask</button>
    </div>
  );
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

const LOG_ACTIONS = {
  created: 'Utworzono',
  status_change: 'Zmiana statusu',
  edit: 'Edycja'
};

const LOG_FIELDS = {
  title: 'Tytuł',
  content: 'Treść',
  solution: 'Rozwiązanie',
  status: 'Status',
  category: 'Kategoria'
};

function ActionLogModal({ projectId, prompt, onClose }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPromptLogs(projectId, prompt.id)
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [projectId, prompt.id]);

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="pm-modal-overlay" onClick={onClose}>
      <div className="pm-modal pm-modal-wide" onClick={e => e.stopPropagation()}>
        <div className="pm-modal-header">
          <h2>Historia zmian</h2>
          <button className="pm-btn-icon" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div className="pm-modal-body">
          <div className="pm-log-prompt-title">{prompt.title}</div>
          {loading ? (
            <p className="pm-log-empty">Ładowanie...</p>
          ) : logs.length === 0 ? (
            <p className="pm-log-empty">Brak wpisów w historii</p>
          ) : (
            <div className="pm-log-list">
              {logs.map(log => (
                <div key={log.id} className="pm-log-item">
                  <div className="pm-log-item-header">
                    <span className={`pm-log-action pm-log-action-${log.action}`}>
                      {LOG_ACTIONS[log.action] || log.action}
                    </span>
                    {log.field_name && (
                      <span className="pm-log-field">{LOG_FIELDS[log.field_name] || log.field_name}</span>
                    )}
                    <span className="pm-log-date">{formatDate(log.created_at)}</span>
                  </div>
                  {log.user_name && (
                    <span className="pm-log-user">{log.user_name}</span>
                  )}
                  {(log.old_value || log.new_value) && (
                    <div className="pm-log-values">
                      {log.old_value && <span className="pm-log-old">{log.old_value}</span>}
                      {log.old_value && log.new_value && <span className="pm-log-arrow">&rarr;</span>}
                      {log.new_value && <span className="pm-log-new">{log.new_value}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Project({ theme, toggleTheme }) {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast, confirm } = useSystemUI();
  const [project, setProject] = useState(null);
  const [prompts, setPrompts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newLinks, setNewLinks] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [newSubtasks, setNewSubtasks] = useState([]);
  const newFileRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedForm, setExpandedForm] = useState(false);
  const expandedFormRef = useRef(null);
  // Category management
  const [showCatManager, setShowCatManager] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [editCatName, setEditCatName] = useState('');
  // Action log
  const [logPrompt, setLogPrompt] = useState(null);
  // Expanded resolved prompts (collapsed by default)
  const [expandedResolved, setExpandedResolved] = useState(new Set());
  // Sort & view mode
  const [sortOrder, setSortOrder] = useState('newest');
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('pm_view_mode') || 'list');

  useEffect(() => {
    if (expandedForm && expandedFormRef.current) {
      setTimeout(() => {
        expandedFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
    }
  }, [expandedForm]);

  const loadData = async () => {
    try {
      const [projects, promptsList, catsList] = await Promise.all([
        getProjects(),
        getPrompts(projectId),
        getCategories(projectId)
      ]);
      const proj = projects.find(p => p.id === Number(projectId));
      setProject(proj || null);
      setPrompts(promptsList);
      setCategories(catsList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [projectId]);

  // Auto-open prompt from query param (e.g. from dashboard click)
  useEffect(() => {
    const promptId = searchParams.get('prompt');
    if (promptId && prompts.length > 0 && !showModal) {
      const found = prompts.find(p => p.id === Number(promptId));
      if (found) {
        setEditingPrompt(found);
        setShowModal(true);
        setSearchParams({}, { replace: true });
      }
    }
  }, [prompts, searchParams]);

  const handleAddPrompt = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || submitting) return;
    setSubmitting(true);
    try {
      const validLinks = newLinks.filter(l => l.url.trim());
      const result = await createPrompt(projectId, {
        title: newTitle,
        content: newContent,
        category_id: newCategoryId || null,
        links: validLinks.length > 0 ? validLinks : null
      });
      for (const file of newFiles) {
        await uploadAttachment(projectId, result.id, file);
      }
      // Save subtasks if any
      const cleanSubtasks = newSubtasks.filter(s => s.title.trim()).map(s => ({
        ...s,
        links: (s.links || []).filter(l => l.url.trim())
      }));
      if (cleanSubtasks.length > 0) {
        await updatePrompt(projectId, result.id, { subtasks: cleanSubtasks });
      }
      setNewTitle('');
      setNewContent('');
      setNewCategoryId('');
      setNewLinks([]);
      setNewFiles([]);
      setNewSubtasks([]);
      setShowNewForm(false);
      loadData();
    } catch (err) {
      console.error('Create prompt error:', err);
      toast(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePrompt = async (data) => {
    try {
      await updatePrompt(projectId, editingPrompt.id, data);
      setShowModal(false);
      setEditingPrompt(null);
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleDeletePrompt = async (id) => {
    if (!(await confirm('Usunąć ten prompt?'))) return;
    try {
      await deletePrompt(projectId, id);
      setShowModal(false);
      setEditingPrompt(null);
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleStatusChange = async (prompt, newStatus) => {
    try {
      await updatePrompt(projectId, prompt.id, { status: newStatus });
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleCopy = async (prompt, e) => {
    e.stopPropagation();
    const text = `${prompt.title}\n\n${prompt.content || ''}${prompt.solution ? '\n\n--- Rozwiązanie ---\n' + prompt.solution : ''}`;
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopiedId(prompt.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {}
  };

  // Category management
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await createCategory(projectId, newCatName.trim());
      setNewCatName('');
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleUpdateCategory = async (id) => {
    if (!editCatName.trim()) return;
    try {
      await updateCategory(projectId, id, editCatName.trim());
      setEditingCat(null);
      setEditCatName('');
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!(await confirm('Usunąć kategorię? Prompty w niej pozostaną bez kategorii.'))) return;
    try {
      await deleteCategory(projectId, id);
      if (categoryFilter === String(id)) setCategoryFilter('all');
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  // Drag & drop
  const handleDragStart = (idx) => setDragIdx(idx);
  const handleDragOver = (e, idx) => { e.preventDefault(); setDragOverIdx(idx); };
  const handleDragEnd = () => { setDragIdx(null); setDragOverIdx(null); };
  const handleDrop = async (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) { handleDragEnd(); return; }
    const filtered = getFiltered();
    const newList = [...filtered];
    const [moved] = newList.splice(dragIdx, 1);
    newList.splice(targetIdx, 0, moved);
    const order = newList.map(p => p.id);
    handleDragEnd();
    try {
      await reorderPrompts(projectId, order);
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const getFiltered = () => {
    let result = prompts;
    if (filter !== 'all') result = result.filter(p => p.status === filter);
    if (categoryFilter !== 'all') {
      if (categoryFilter === 'none') {
        result = result.filter(p => !p.category_id);
      } else {
        result = result.filter(p => p.category_id === Number(categoryFilter));
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p =>
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.content && p.content.toLowerCase().includes(q)) ||
        (p.solution && p.solution.toLowerCase().includes(q))
      );
    }
    // Sort by date
    result = [...result].sort((a, b) => {
      // Resolved always at the end
      if (a.status === 'resolved' && b.status !== 'resolved') return 1;
      if (a.status !== 'resolved' && b.status === 'resolved') return -1;
      // Date sort within same resolved/non-resolved group
      const da = new Date(a.created_at).getTime();
      const db = new Date(b.created_at).getTime();
      return sortOrder === 'newest' ? db - da : da - db;
    });
    return result;
  };

  const getCounts = () => {
    const counts = { all: prompts.length, new: 0, in_progress: 0, resolved: 0, rejected: 0 };
    prompts.forEach(p => { if (counts[p.status] !== undefined) counts[p.status]++; });
    return counts;
  };

  const getCatName = (catId) => {
    const cat = categories.find(c => c.id === catId);
    return cat ? cat.name : null;
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatTime = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  };

  const resetNewForm = () => {
    setShowNewForm(false);
    setExpandedForm(false);
    setNewTitle('');
    setNewContent('');
    setNewCategoryId('');
    setNewLinks([]);
    setNewFiles([]);
    setNewSubtasks([]);
  };

  if (loading) return <div className="pm-loading">Ładowanie...</div>;
  if (!project) return <div className="pm-loading">Projekt nie znaleziony</div>;

  const filtered = getFiltered();
  const counts = getCounts();

  return (
    <div className="pm-project">
      <header className="pm-header">
        <div className="pm-header-left">
          <button className="pm-btn-icon" onClick={() => navigate('/')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <div className="pm-header-title-group">
            {project.signature_url ? (
              <img className="pm-header-logo" src={project.signature_url} alt="" />
            ) : project.logo_url ? (
              <img className="pm-header-logo" src={project.logo_url} alt="" />
            ) : (
              <span className="pm-header-dot" style={{ background: project.color }} />
            )}
            <div>
              <h1 className="pm-title">{project.name}</h1>
              {(project.description || project.url) && (
                <div className="pm-project-info">
                  {project.description && <span className="pm-project-desc">{project.description}</span>}
                  {project.url && (
                    <a className="pm-project-url" href={project.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                      {project.url.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="pm-header-actions">
          <button className="pm-btn pm-btn-ghost" onClick={() => setShowCatManager(!showCatManager)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
            Kategorie
          </button>
          <button className="pm-btn pm-btn-primary" onClick={() => setShowNewForm(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Nowy prompt
          </button>
          <button className="pm-btn-icon" onClick={toggleTheme} title={theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}>
            {theme === 'dark' ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
            )}
          </button>
        </div>
      </header>

      {/* Category manager modal */}
      {showCatManager && (
        <div className="pm-modal-overlay" onClick={() => setShowCatManager(false)}>
          <div className="pm-modal" onClick={e => e.stopPropagation()}>
            <div className="pm-modal-header">
              <h2>Kategorie</h2>
              <button className="pm-btn-icon" onClick={() => setShowCatManager(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="pm-modal-body">
              <div className="pm-cat-list">
                {categories.map(cat => (
                  <div key={cat.id} className="pm-cat-item">
                    {editingCat === cat.id ? (
                      <form className="pm-cat-edit-form" onSubmit={(e) => { e.preventDefault(); handleUpdateCategory(cat.id); }}>
                        <input className="pm-input pm-input-sm" value={editCatName} onChange={e => setEditCatName(e.target.value)} autoFocus />
                        <button type="submit" className="pm-btn-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0F766E" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg></button>
                        <button type="button" className="pm-btn-icon" onClick={() => setEditingCat(null)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button>
                      </form>
                    ) : (
                      <>
                        <span className="pm-cat-name">{cat.name}</span>
                        <div className="pm-cat-actions">
                          <button className="pm-btn-icon" onClick={() => { setEditingCat(cat.id); setEditCatName(cat.name); }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg></button>
                          <button className="pm-btn-icon pm-btn-icon-danger" onClick={() => handleDeleteCategory(cat.id)}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg></button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
                {categories.length === 0 && <p className="pm-cat-empty">Brak kategorii</p>}
              </div>
              <form className="pm-cat-add" onSubmit={handleAddCategory}>
                <input className="pm-input pm-input-sm" placeholder="Nowa kategoria..." value={newCatName} onChange={e => setNewCatName(e.target.value)} />
                <button type="submit" className="pm-btn pm-btn-primary pm-btn-sm">Dodaj</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Unified toolbar: status filters + category filters + search */}
      <div className="pm-filters">
        <div className="pm-filters-group">
          {Object.entries(FILTER_LABELS).map(([key, label]) => {
            const isActive = filter === key;
            const meta = STATUS_META[key];
            return (
              <button
                key={key}
                className={`pm-filter-btn ${isActive ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {key !== 'all' && (
                  <span className="pm-filter-dot" style={{ borderRadius: '50%', background: meta.color }} />
                )}
                {label}
                <span className="pm-filter-count">{counts[key]}</span>
              </button>
            );
          })}
        </div>
        {categories.length > 0 && (
          <>
            <span className="pm-toolbar-divider" />
            <div className="pm-filters-group">
              <button
                className={`pm-filter-btn ${categoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('all')}
              >
                Wszystkie kat.
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  className={`pm-filter-btn ${categoryFilter === String(cat.id) ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(String(cat.id))}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="pm-project-search pm-project-search-wide">
          <svg className="pm-project-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="pm-project-search-input"
            placeholder="Szukaj w projekcie..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="pm-project-search-clear" onClick={() => setSearchQuery('')}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          )}
        </div>
        <button
          className="pm-btn-icon pm-sort-btn"
          onClick={() => setSortOrder(s => s === 'newest' ? 'oldest' : 'newest')}
          title={sortOrder === 'newest' ? 'Najnowsze pierwsze' : 'Najstarsze pierwsze'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {sortOrder === 'newest' ? (
              <><path d="M12 5v14" /><path d="M19 12l-7 7-7-7" /></>
            ) : (
              <><path d="M12 19V5" /><path d="M5 12l7-7 7 7" /></>
            )}
          </svg>
          <span className="pm-sort-label">{sortOrder === 'newest' ? 'Najnowsze' : 'Najstarsze'}</span>
        </button>
        <button
          className={`pm-btn-icon pm-view-toggle ${viewMode === 'grid' ? 'active' : ''}`}
          onClick={() => {
            const next = viewMode === 'list' ? 'grid' : 'list';
            setViewMode(next);
            localStorage.setItem('pm_view_mode', next);
          }}
          title={viewMode === 'list' ? 'Widok siatki' : 'Widok listy'}
        >
          {viewMode === 'list' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          )}
        </button>
      </div>

      {/* Quick-add / full form */}
      {showNewForm && (
        <form onSubmit={handleAddPrompt}>
          <div className={`pm-quick-add ${expandedForm ? 'pm-quick-add-expanded' : ''}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, color: 'var(--text-muted)' }}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            <input
              className="pm-quick-add-input"
              placeholder="Tytuł prompta..."
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onFocus={() => setExpandedForm(true)}
              autoFocus
              required
            />
            {!expandedForm && (
              <button type="submit" className="pm-btn pm-btn-primary pm-btn-sm" disabled={submitting}>Dodaj</button>
            )}
            <button type="button" className="pm-btn-icon" onClick={resetNewForm} title="Anuluj">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
          {expandedForm && (
            <div className="pm-new-form-expanded" ref={expandedFormRef}>
              <label className="pm-label">Treść</label>
              <textarea
                className="pm-input pm-textarea"
                placeholder="Treść prompta (opcjonalnie)..."
                value={newContent}
                onChange={e => setNewContent(e.target.value)}
                rows={4}
              />
              {categories.length > 0 && (
                <>
                  <label className="pm-label">Kategoria</label>
                  <CatDropdown categories={categories} value={newCategoryId} onChange={setNewCategoryId} />
                </>
              )}
              <label className="pm-label">Subtaski</label>
              <NewSubtasksEditor subtasks={newSubtasks} onChange={setNewSubtasks} />
              <label className="pm-label">Linki</label>
              <LinksEditor links={newLinks} onChange={setNewLinks} />
              <label className="pm-label">Załączniki</label>
              <div className="pm-attachments-section">
                {newFiles.length > 0 && (
                  <div className="pm-attachments-list">
                    {newFiles.map((f, i) => (
                      <div key={i} className="pm-attachment-chip">
                        <span className="pm-attachment-link">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                          <span>{f.name}</span>
                          <span className="pm-attachment-size">{formatFileSize(f.size)}</span>
                        </span>
                        <button type="button" className="pm-btn-icon-xs" onClick={() => setNewFiles(prev => prev.filter((_, idx) => idx !== i))}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="pm-attachments-upload">
                  <input type="file" ref={newFileRef} accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.doc,.docx,.xls,.xlsx,.txt,.csv" multiple onChange={e => {
                    setNewFiles(prev => [...prev, ...Array.from(e.target.files)]);
                    e.target.value = '';
                  }} style={{ display: 'none' }} />
                  <button type="button" className="pm-btn pm-btn-ghost pm-btn-sm" onClick={() => newFileRef.current?.click()}>+ Dodaj plik</button>
                </div>
              </div>
              <div className="pm-new-form-actions">
                <button type="button" className="pm-btn pm-btn-ghost" onClick={resetNewForm}>Anuluj</button>
                <button type="submit" className="pm-btn pm-btn-primary" disabled={submitting}>{submitting ? 'Dodawanie...' : 'Dodaj'}</button>
              </div>
            </div>
          )}
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="pm-empty">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.25">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <p>{filter === 'all' && categoryFilter === 'all' ? 'Brak promptów' : 'Brak promptów z tymi filtrami'}</p>
        </div>
      ) : (
        <div className={`pm-timeline ${viewMode === 'grid' ? 'pm-timeline-grid' : ''}`}>
          <div className="pm-timeline-line" />
          {filtered.map((prompt, idx) => {
            const st = STATUS_META[prompt.status] || STATUS_META.new;
            const catName = getCatName(prompt.category_id);
            const promptLinks = Array.isArray(prompt.links) ? prompt.links : [];
            const promptAttachments = Array.isArray(prompt.attachments) ? prompt.attachments : [];
            const isResolved = prompt.status === 'resolved';
            const isCollapsed = isResolved && !expandedResolved.has(prompt.id);
            return (
              <div
                key={prompt.id}
                className={`pm-timeline-item ${dragOverIdx === idx ? 'drag-over' : ''} ${isCollapsed ? 'pm-timeline-collapsed' : ''}`}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragEnd={handleDragEnd}
                onDrop={() => handleDrop(idx)}
                onClick={() => { setEditingPrompt(prompt); setShowModal(true); }}
              >
                <div className="pm-timeline-node">
                  <span className="pm-timeline-dot" style={{ background: st.color }} />
                </div>
                <div className="pm-timeline-card" style={{ borderLeftColor: st.color }}>
                  <div className="pm-timeline-card-header">
                    <div className="pm-timeline-card-meta">
                      <span className="pm-timeline-status-badge" style={{ background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                      <span className="pm-timeline-date">{formatDate(prompt.created_at)}</span>
                      <span className="pm-timeline-time">{formatTime(prompt.created_at)}</span>
                      {catName && <span className="pm-timeline-cat">{catName}</span>}
                      {prompt.created_by_name && <span className="pm-timeline-user">{prompt.created_by_name}</span>}
                    </div>
                    <div className="pm-timeline-card-actions" onClick={e => e.stopPropagation()}>
                      {isResolved && (
                        <button
                          className="pm-btn-icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedResolved(prev => {
                              const next = new Set(prev);
                              if (next.has(prompt.id)) next.delete(prompt.id);
                              else next.add(prompt.id);
                              return next;
                            });
                          }}
                          title={isCollapsed ? 'Rozwiń' : 'Zwiń'}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: isCollapsed ? 'rotate(0deg)' : 'rotate(180deg)', transition: 'transform 0.15s' }}>
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>
                      )}
                      <button
                        className="pm-btn-icon"
                        onClick={(e) => { e.stopPropagation(); setLogPrompt(prompt); }}
                        title="Historia zmian"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                      </button>
                      <button
                        className={`pm-btn-icon pm-btn-copy ${copiedId === prompt.id ? 'copied' : ''}`}
                        onClick={(e) => handleCopy(prompt, e)}
                        title="Kopiuj treść"
                      >
                        {copiedId === prompt.id ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="0" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <h3 className="pm-timeline-title">{prompt.title}</h3>
                  {isCollapsed && prompt.solution && (
                    <span className="pm-collapsed-hint">
                      {prompt.solution.substring(0, 80)}{prompt.solution.length > 80 ? '...' : ''}
                    </span>
                  )}
                  {Array.isArray(prompt.subtasks) && prompt.subtasks.length > 0 && (() => {
                    const total = prompt.subtasks.length;
                    const done = prompt.subtasks.filter(s => s.done).length;
                    const pct = Math.round((done / total) * 100);
                    return (
                      <div className="pm-timeline-subtasks-bar">
                        <div className="pm-timeline-subtasks-track">
                          <div className="pm-timeline-subtasks-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="pm-timeline-subtasks-label">{done}/{total}</span>
                      </div>
                    );
                  })()}
                  {!isCollapsed && (
                    <>
                      {prompt.content && (
                        <div className="pm-timeline-content">{prompt.content}</div>
                      )}
                      {/* Links & attachments in a side section */}
                      {(promptLinks.length > 0 || promptAttachments.length > 0 || (prompt.link && !promptLinks.length)) && (
                        <div className="pm-timeline-extras" onClick={e => e.stopPropagation()}>
                          {/* Old single link (backward compat) */}
                          {prompt.link && !promptLinks.length && (
                            <div className="pm-timeline-link">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                              <a href={prompt.link} target="_blank" rel="noopener noreferrer">{prompt.link}</a>
                            </div>
                          )}
                          {/* Multi links */}
                          {promptLinks.length > 0 && (
                            <div className="pm-timeline-links">
                              {promptLinks.map((lnk, i) => (
                                <div key={i} className="pm-timeline-link">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                                  <a href={lnk.url} target="_blank" rel="noopener noreferrer">{lnk.name || lnk.url}</a>
                                </div>
                              ))}
                            </div>
                          )}
                          {/* Attachments */}
                          {promptAttachments.length > 0 && (
                            <div className="pm-timeline-attachments">
                              {promptAttachments.map((att, i) => (
                                <a key={i} className="pm-timeline-attachment" href={att.url} target="_blank" rel="noopener noreferrer">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                                  <span>{att.name}</span>
                                  {att.size && <span className="pm-timeline-attachment-size">{formatFileSize(att.size)}</span>}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {prompt.solution && (
                        <div className="pm-timeline-solution">
                          <span className="pm-timeline-solution-label">Rozwiązanie</span>
                          <div className="pm-timeline-solution-text">{prompt.solution}</div>
                        </div>
                      )}
                      <div className="pm-timeline-footer">
                        <div className="pm-status-btns" onClick={e => e.stopPropagation()}>
                          {Object.entries(STATUS_META).map(([key, meta]) => (
                            <button
                              key={key}
                              className={`pm-status-btn ${prompt.status === key ? 'active' : ''}`}
                              style={prompt.status === key ? { background: meta.color, color: '#fff' } : {}}
                              onClick={() => handleStatusChange(prompt, key)}
                            >
                              <span className="pm-status-btn-dot" style={{ background: prompt.status === key ? '#fff' : meta.color }} />
                              {meta.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && editingPrompt && (
        <PromptModal
          prompt={editingPrompt}
          projectId={projectId}
          categories={categories}
          onSave={handleUpdatePrompt}
          onDelete={() => handleDeletePrompt(editingPrompt.id)}
          onClose={() => { setShowModal(false); setEditingPrompt(null); }}
          onReload={loadData}
        />
      )}

      {logPrompt && (
        <ActionLogModal
          projectId={projectId}
          prompt={logPrompt}
          onClose={() => setLogPrompt(null)}
        />
      )}

    </div>
  );
}
