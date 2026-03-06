import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProjects, createProject, updateProject, deleteProject, uploadLogo, uploadSignature, searchPrompts, getRecentPrompts, getCategories, logout, getCurrentUser, getUsers, createUser, updateUser, deleteUser, setUserProjects } from '../api';
import ProjectCard from '../components/ProjectCard';
import { useSystemUI } from '../components/SystemUI';

const COLORS = ['#1B2A4A', '#2563EB', '#0F766E', '#7C3AED', '#BE185D', '#B45309', '#DC2626', '#4B5563'];

const STATUS_META = {
  new: { label: 'Nowy', color: '#1B2A4A' },
  in_progress: { label: 'W trakcie', color: '#B45309' },
  resolved: { label: 'Gotowy', color: '#0F766E' },
  rejected: { label: 'Odrzucony', color: '#DC2626' }
};

export default function Dashboard({ onLogout, user, theme, toggleTheme }) {
  const [projects, setProjects] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [formData, setFormData] = useState({ name: '', description: '', color: '#1B2A4A' });
  const [logoFile, setLogoFile] = useState(null);
  const [signatureFile, setSignatureFile] = useState(null);
  // Settings modal
  const [showSettings, setShowSettings] = useState(false);
  const [settingsProjectId, setSettingsProjectId] = useState('');
  const [settingsCategoryId, setSettingsCategoryId] = useState('');
  const [settingsCategories, setSettingsCategories] = useState([]);
  const [configCopied, setConfigCopied] = useState(false);
  const [projectDropOpen, setProjectDropOpen] = useState(false);
  const [catDropOpen, setCatDropOpen] = useState(false);
  const projectDropRef = useRef(null);
  const catDropRef = useRef(null);
  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchTimeout = useRef(null);
  const searchRef = useRef(null);
  // Users management
  const [showUsers, setShowUsers] = useState(false);
  const [users, setUsers] = useState([]);
  const [newUserName, setNewUserName] = useState('');
  const [newUserPin, setNewUserPin] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPin, setEditUserPin] = useState('');
  const currentUser = user || getCurrentUser();
  const navigate = useNavigate();
  const { toast, confirm } = useSystemUI();

  const loadData = async () => {
    try {
      const [proj, rec] = await Promise.all([getProjects(), getRecentPrompts()]);
      setProjects(proj);
      setRecent(rec);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (projectDropRef.current && !projectDropRef.current.contains(e.target)) {
        setProjectDropOpen(false);
      }
      if (catDropRef.current && !catDropRef.current.contains(e.target)) {
        setCatDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSearch = (q) => {
    setSearchQuery(q);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!q.trim()) { setSearchResults([]); setSearchOpen(false); return; }
    setSearchOpen(true);
    setSearching(true);
    searchTimeout.current = setTimeout(async () => {
      try {
        const results = await searchPrompts(q);
        setSearchResults(results);
      } catch { setSearchResults([]); }
      setSearching(false);
    }, 300);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      let project;
      if (editingProject) {
        project = await updateProject(editingProject.id, formData);
      } else {
        project = await createProject(formData);
      }
      if (logoFile && project?.id) {
        await uploadLogo(project.id, logoFile);
      }
      if (signatureFile && project?.id) {
        await uploadSignature(project.id, signatureFile);
      }
      setShowForm(false);
      setEditingProject(null);
      setFormData({ name: '', description: '', url: '', color: '#1B2A4A' });
      setLogoFile(null);
      setSignatureFile(null);
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleEdit = (project) => {
    setEditingProject(project);
    setFormData({ name: project.name, description: project.description || '', url: project.url || '', color: project.color || '#1B2A4A' });
    setLogoFile(null);
    setSignatureFile(null);
    setShowForm(true);
  };

  const handleDelete = async (project) => {
    if (!(await confirm(`Usunąć projekt "${project.name}" i wszystkie jego prompty?`))) return;
    try {
      await deleteProject(project.id);
      loadData();
    } catch (err) {
      toast(err.message);
    }
  };

  const openUsersModal = async () => {
    setShowUsers(true);
    try {
      const u = await getUsers();
      setUsers(u);
    } catch (err) {
      toast(err.message);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserPin.trim()) return;
    try {
      await createUser({ name: newUserName.trim(), pin: newUserPin.trim() });
      setNewUserName('');
      setNewUserPin('');
      const u = await getUsers();
      setUsers(u);
    } catch (err) {
      toast(err.message);
    }
  };

  const handleUpdateUser = async (id) => {
    if (!editUserName.trim()) return;
    try {
      const data = { name: editUserName.trim() };
      if (editUserPin.trim()) data.pin = editUserPin.trim();
      await updateUser(id, data);
      setEditingUser(null);
      const u = await getUsers();
      setUsers(u);
    } catch (err) {
      toast(err.message);
    }
  };

  const handleDeleteUser = async (usr) => {
    if (!(await confirm(`Usunąć użytkownika "${usr.name}"?`))) return;
    try {
      await deleteUser(usr.id);
      const u = await getUsers();
      setUsers(u);
    } catch (err) {
      toast(err.message);
    }
  };

  const handleLogout = () => {
    logout();
    onLogout();
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' });
  };

  const formatTime = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  };

  const getProjectName = (projectId) => {
    const p = projects.find(pr => pr.id === projectId);
    return p ? p.name : '';
  };

  const getLead = (text, max = 300) => {
    if (!text) return '';
    return text.length > max ? text.substring(0, max) + '...' : text;
  };

  if (loading) return <div className="pm-loading">Ładowanie...</div>;

  return (
    <div className="pm-dashboard">
      <header className="pm-header">
        <div className="pm-header-left">
          <svg className="pm-logo" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <div>
            <h1 className="pm-title">Prompt <span>Manager</span></h1>
          </div>
        </div>
        <div className="pm-header-center" ref={searchRef}>
          <div className="pm-search-box">
            <svg className="pm-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="pm-search-input"
              placeholder="Szukaj promptów..."
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              onFocus={() => { if (searchQuery.trim()) setSearchOpen(true); }}
            />
            {searchQuery && (
              <button className="pm-search-clear" onClick={() => { setSearchQuery(''); setSearchResults([]); setSearchOpen(false); }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            )}
          </div>
          {searchOpen && (
            <div className="pm-search-results">
              {searching ? (
                <div className="pm-search-empty">Szukanie...</div>
              ) : searchResults.length === 0 ? (
                <div className="pm-search-empty">Brak wyników</div>
              ) : (
                searchResults.map(r => {
                  const st = STATUS_META[r.status] || STATUS_META.new;
                  return (
                    <div key={r.id} className="pm-search-result" onClick={() => { setSearchOpen(false); navigate(`/project/${r.project_id}?prompt=${r.id}`); }}>
                      <div className="pm-search-result-top">
                        <span className="pm-search-result-dot" style={{ background: st.color }} />
                        <span className="pm-search-result-title">{r.title}</span>
                      </div>
                      <span className="pm-search-result-project">{getProjectName(r.project_id)}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
        <div className="pm-header-actions">
          <button className="pm-btn pm-btn-primary" onClick={() => { setEditingProject(null); setFormData({ name: '', description: '', url: '', color: '#1B2A4A' }); setLogoFile(null); setSignatureFile(null); setShowForm(true); }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Nowy projekt
          </button>
          {currentUser?.isAdmin && (
            <button className="pm-btn-icon" title="Użytkownicy" onClick={openUsersModal}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </button>
          )}
          <button className="pm-btn-icon" title="Ustawienia MCP" onClick={() => setShowSettings(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button className="pm-btn-icon" title={theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'} onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
            )}
          </button>
          <button className="pm-btn-icon" title="Wyloguj" onClick={handleLogout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      {showForm && (
        <div className="pm-modal-overlay" onClick={() => setShowForm(false)}>
          <form className="pm-modal" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
            <h2>{editingProject ? 'Edytuj projekt' : 'Nowy projekt'}</h2>
            <label className="pm-label">Nazwa</label>
            <input className="pm-input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} autoFocus required />
            <label className="pm-label">Opis</label>
            <textarea className="pm-input pm-textarea" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} rows={3} />
            <label className="pm-label">Link do projektu</label>
            <input className="pm-input" value={formData.url} onChange={e => setFormData({ ...formData, url: e.target.value })} placeholder="https://..." />
            <label className="pm-label">Kolor</label>
            <div className="pm-color-picker">
              {COLORS.map(c => (
                <button type="button" key={c} className={`pm-color-dot ${formData.color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setFormData({ ...formData, color: c })} />
              ))}
              <div className="pm-color-hex">
                <input
                  type="color"
                  value={formData.color || '#1B2A4A'}
                  onChange={e => setFormData({ ...formData, color: e.target.value })}
                  className="pm-color-native"
                />
                <input
                  className="pm-input pm-color-hex-input"
                  value={formData.color || ''}
                  onChange={e => {
                    const v = e.target.value;
                    if (/^#[0-9A-Fa-f]{0,6}$/.test(v) || v === '') {
                      setFormData({ ...formData, color: v });
                    }
                  }}
                  placeholder="#HEX"
                  maxLength={7}
                />
              </div>
            </div>
            <div className="pm-upload-row">
              <div className="pm-upload-field">
                <label className="pm-label">Sygnatura (kwadrat w liscie)</label>
                <div className="pm-logo-upload">
                  {editingProject?.signature_url && !signatureFile && (
                    <img className="pm-signature-preview" src={editingProject.signature_url} alt="" />
                  )}
                  <input type="file" accept="image/*" onChange={e => setSignatureFile(e.target.files[0] || null)} />
                </div>
              </div>
              <div className="pm-upload-field">
                <label className="pm-label">Logo (widok projektu)</label>
                <div className="pm-logo-upload">
                  {editingProject?.logo_url && !logoFile && (
                    <img className="pm-logo-preview" src={editingProject.logo_url} alt="" />
                  )}
                  <input type="file" accept="image/*" onChange={e => setLogoFile(e.target.files[0] || null)} />
                </div>
              </div>
            </div>
            <div className="pm-modal-actions">
              {editingProject ? (
                <button type="button" className="pm-btn pm-btn-danger" onClick={() => { setShowForm(false); handleDelete(editingProject); }}>Usuń</button>
              ) : <div />}
              <div className="pm-modal-actions-right">
                <button type="button" className="pm-btn pm-btn-ghost" onClick={() => setShowForm(false)}>Anuluj</button>
                <button type="submit" className="pm-btn pm-btn-primary">{editingProject ? 'Zapisz' : 'Utwórz'}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {showSettings && (
        <div className="pm-modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="pm-modal pm-modal-wide" onClick={e => e.stopPropagation()}>
            <div className="pm-modal-header">
              <h2>Konfiguracja MCP</h2>
              <button className="pm-btn-icon" onClick={() => setShowSettings(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="pm-modal-body">
              <p className="pm-settings-desc">Wygeneruj konfigurację MCP dla Claude Code. Skopiuj do pliku <code>.claude/settings.json</code> w katalogu projektu.</p>

              <label className="pm-label">Projekt</label>
              <div className="pm-dropdown" ref={projectDropRef}>
                <button type="button" className={`pm-dropdown-trigger ${projectDropOpen ? 'open' : ''} ${!settingsProjectId ? 'placeholder' : ''}`} onClick={() => { setProjectDropOpen(!projectDropOpen); setCatDropOpen(false); }}>
                  {settingsProjectId ? projects.find(p => String(p.id) === String(settingsProjectId))?.name || '...' : '-- Wybierz projekt --'}
                  <svg className="pm-dropdown-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                {projectDropOpen && (
                  <div className="pm-dropdown-list">
                    {projects.map(p => (
                      <div key={p.id} className={`pm-dropdown-option ${String(p.id) === String(settingsProjectId) ? 'selected' : ''}`} onClick={async () => {
                        setSettingsProjectId(String(p.id));
                        setSettingsCategoryId('');
                        setProjectDropOpen(false);
                        try {
                          const cats = await getCategories(p.id);
                          setSettingsCategories(cats);
                        } catch { setSettingsCategories([]); }
                      }}>
                        <span className="pm-dropdown-option-dot" style={{ width: 8, height: 8, background: p.color || '#1B2A4A', flexShrink: 0 }} />
                        {p.name}
                        <span className="pm-dropdown-option-id">ID: {p.id}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {settingsCategories.length > 0 && (
                <>
                  <label className="pm-label">Kategoria (opcjonalnie)</label>
                  <div className="pm-dropdown" ref={catDropRef}>
                    <button type="button" className={`pm-dropdown-trigger ${catDropOpen ? 'open' : ''} ${!settingsCategoryId ? 'placeholder' : ''}`} onClick={() => { setCatDropOpen(!catDropOpen); setProjectDropOpen(false); }}>
                      {settingsCategoryId ? settingsCategories.find(c => String(c.id) === String(settingsCategoryId))?.name || '...' : '-- Bez kategorii --'}
                      <svg className="pm-dropdown-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                    </button>
                    {catDropOpen && (
                      <div className="pm-dropdown-list">
                        <div className={`pm-dropdown-option ${!settingsCategoryId ? 'selected' : ''}`} onClick={() => { setSettingsCategoryId(''); setCatDropOpen(false); }}>
                          Bez kategorii
                        </div>
                        {settingsCategories.map(c => (
                          <div key={c.id} className={`pm-dropdown-option ${String(c.id) === String(settingsCategoryId) ? 'selected' : ''}`} onClick={() => { setSettingsCategoryId(String(c.id)); setCatDropOpen(false); }}>
                            {c.name}
                            <span className="pm-dropdown-option-id">ID: {c.id}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {settingsProjectId && (() => {
                const proj = projects.find(p => String(p.id) === String(settingsProjectId));
                const cat = settingsCategories.find(c => String(c.id) === String(settingsCategoryId));
                const configJson = JSON.stringify({
                  mcpServers: {
                    "prompt-manager": {
                      command: "node",
                      args: ["/var/www/apps/prompt-manager/mcp-server/index.js"],
                      env: {
                        PM_API: "https://prompt.aprohub.pl/api",
                        PM_PASSWORD: "1988",
                        PM_PROJECT_ID: settingsProjectId,
                        ...(settingsCategoryId ? { PM_CATEGORY: settingsCategoryId } : {})
                      }
                    }
                  }
                }, null, 2);
                const claudeMd = `# Prompt Manager

Ten projekt jest polaczony z Prompt Managerem (prompt.aprohub.pl).
Projekt: ${proj ? proj.name : '...'} (ID: ${settingsProjectId})${cat ? `\nKategoria: ${cat.name} (ID: ${settingsCategoryId})` : ''}

## Narzedzia MCP (prompt-manager)

Masz dostep do nastepujacych narzedzi MCP:

- **list_prompts** - lista promptow w projekcie z postepem subtaskow (opcjonalny filtr statusu: new, in_progress, resolved, rejected)
- **get_prompt** - szczegoly prompta po ID, w tym subtaski z linkami i zalacznikami
- **create_prompt** - tworzenie nowego prompta (title, content, status, links, subtasks[{title, done, links, attachments}], category_id)
- **update_prompt** - aktualizacja prompta (title, content, status, solution, links, subtasks[{id, title, done, links, attachments}], category_id)
- **search_prompts** - wyszukiwanie promptow po tresci
- **list_categories** - lista kategorii w projekcie

## Kiedy uzywac

- Gdy napotkasz problem lub zadanie do zanotowania -> create_prompt
- Aby sprawdzic istniejace prompty -> list_prompts lub search_prompts
- Aby zaktualizowac status lub dodac rozwiazanie -> update_prompt
- Statusy: new (nowy), in_progress (w trakcie), resolved (gotowy), rejected (odrzucony)`;
                const fullText = `=== .claude/settings.json ===

${configJson}

=== CLAUDE.md (dodaj do istniejacego lub utworz nowy) ===

${claudeMd}`;
                return (
                  <>
                    <label className="pm-label">Konfiguracja</label>
                    <p className="pm-settings-desc">Zawiera <code>.claude/settings.json</code> + sekcje do <code>CLAUDE.md</code></p>
                    <div className="pm-config-block">
                      <pre className="pm-config-code">{fullText}</pre>
                      <button className={`pm-btn pm-btn-ghost pm-btn-sm ${configCopied ? 'copied' : ''}`} onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(fullText);
                          setConfigCopied(true);
                          setTimeout(() => setConfigCopied(false), 2000);
                        } catch {}
                      }}>
                        {configCopied ? 'Skopiowano!' : 'Kopiuj wszystko'}
                      </button>
                    </div>
                    <p className="pm-settings-path">
                      Zapisz JSON jako <code>.claude/settings.json</code>, tekst dodaj do <code>CLAUDE.md</code>
                    </p>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {showUsers && (
        <div className="pm-modal-overlay" onClick={() => setShowUsers(false)}>
          <div className="pm-modal pm-modal-wide" onClick={e => e.stopPropagation()}>
            <div className="pm-modal-header">
              <h2>Użytkownicy</h2>
              <button className="pm-btn-icon" onClick={() => setShowUsers(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="pm-modal-body">
              <div className="pm-users-list">
                {users.map(usr => (
                  <div key={usr.id} className="pm-user-card">
                    <div className="pm-user-item">
                      {editingUser === usr.id ? (
                        <form className="pm-user-edit-form" onSubmit={e => { e.preventDefault(); handleUpdateUser(usr.id); }}>
                          <input className="pm-input pm-input-sm" value={editUserName} onChange={e => setEditUserName(e.target.value)} placeholder="Nazwa" autoFocus />
                          <input className="pm-input pm-input-sm pm-input-pin" value={editUserPin} onChange={e => setEditUserPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Nowy PIN (4 cyfry)" maxLength={4} />
                          <button type="submit" className="pm-btn-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0F766E" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg></button>
                          <button type="button" className="pm-btn-icon" onClick={() => setEditingUser(null)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button>
                        </form>
                      ) : (
                        <>
                          <div className="pm-user-info">
                            <span className="pm-user-name">{usr.name}</span>
                            <span className="pm-user-pin">PIN: {usr.pin}</span>
                            {usr.is_admin ? <span className="pm-user-badge">Admin</span> : null}
                          </div>
                          <div className="pm-user-actions">
                            <button className="pm-btn-icon" onClick={() => { setEditingUser(usr.id); setEditUserName(usr.name); setEditUserPin(''); }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                            </button>
                            {!usr.is_admin && (
                              <button className="pm-btn-icon pm-btn-icon-danger" onClick={() => handleDeleteUser(usr)}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    {!usr.is_admin && projects.length > 0 && (
                      <div className="pm-user-projects">
                        <span className="pm-user-projects-label">Projekty:</span>
                        <div className="pm-user-projects-list">
                          {projects.map(p => {
                            const assigned = (usr.project_ids || []).includes(p.id);
                            return (
                              <label key={p.id} className={`pm-user-project-check ${assigned ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={assigned}
                                  onChange={async () => {
                                    const newIds = assigned
                                      ? usr.project_ids.filter(id => id !== p.id)
                                      : [...(usr.project_ids || []), p.id];
                                    try {
                                      await setUserProjects(usr.id, newIds);
                                      const u = await getUsers();
                                      setUsers(u);
                                    } catch (err) { toast(err.message); }
                                  }}
                                />
                                <span className="pm-user-project-dot" style={{ background: p.color || '#1B2A4A' }} />
                                {p.name}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {usr.is_admin && (
                      <div className="pm-user-projects">
                        <span className="pm-user-projects-label pm-user-projects-all">Dostep do wszystkich projektow</span>
                      </div>
                    )}
                  </div>
                ))}
                {users.length === 0 && <p className="pm-cat-empty">Brak użytkowników</p>}
              </div>
              <form className="pm-user-add-form" onSubmit={handleAddUser}>
                <input className="pm-input pm-input-sm" value={newUserName} onChange={e => setNewUserName(e.target.value)} placeholder="Nazwa użytkownika" />
                <input className="pm-input pm-input-sm pm-input-pin" value={newUserPin} onChange={e => setNewUserPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="PIN (4 cyfry)" maxLength={4} />
                <button type="submit" className="pm-btn pm-btn-primary pm-btn-sm">Dodaj</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="pm-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.3">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
          <p>Brak projektów</p>
          <p className="pm-empty-sub">Kliknij "Nowy projekt" aby zacząć</p>
        </div>
      ) : (
        <div className="pm-dashboard-split">
          <div className="pm-dashboard-left">
            {projects.map(p => (
              <ProjectCard
                key={p.id}
                project={p}
                onClick={() => navigate(`/project/${p.id}`)}
                onEdit={() => handleEdit(p)}
              />
            ))}
          </div>
          <div className="pm-dashboard-right">
            <h2 className="pm-section-title">Najnowsze wpisy</h2>
            {recent.length === 0 ? (
              <p className="pm-empty-sub">Brak aktywności</p>
            ) : (
              <div className="pm-recent-list">
                {recent.map(r => {
                  const st = STATUS_META[r.status] || STATUS_META.new;
                  return (
                    <div key={r.id} className="pm-recent-item" onClick={() => navigate(`/project/${r.project_id}?prompt=${r.id}`)}>
                      <div className="pm-recent-item-header">
                        <div className="pm-recent-item-title-row">
                          <span className="pm-recent-dot" style={{ background: st.color }} />
                          <span className="pm-recent-item-title">{r.title}</span>
                        </div>
                        <span className="pm-status-label" style={{ background: st.color, borderColor: st.color, color: '#fff' }}>{st.label}</span>
                      </div>
                      {r.content && (
                        <p className="pm-recent-lead">{getLead(r.content)}</p>
                      )}
                      <div className="pm-recent-item-meta">
                        <span className="pm-recent-project">{r.project_name || getProjectName(r.project_id)}</span>
                        {r.created_by_name && <span className="pm-recent-user">{r.created_by_name}</span>}
                        <span className="pm-recent-date">{formatDate(r.updated_at)} {formatTime(r.updated_at)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
