const BASE = '/api';

function getToken() {
  return localStorage.getItem('pm_token');
}

function authHeaders() {
  const token = getToken();
  return token ? { 'x-auth-token': token, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

// ============ Auth ============

export async function login(password) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  if (!res.ok) throw new Error('Nieprawidłowy kod');
  const data = await res.json();
  localStorage.setItem('pm_token', data.token);
  if (data.user) localStorage.setItem('pm_user', JSON.stringify(data.user));
  return data;
}

export async function checkAuth() {
  const res = await fetch(`${BASE}/auth/check`, { headers: authHeaders() });
  if (!res.ok) return false;
  const data = await res.json();
  if (data.user) localStorage.setItem('pm_user', JSON.stringify(data.user));
  return data.authenticated;
}

export function logout() {
  localStorage.removeItem('pm_token');
  localStorage.removeItem('pm_user');
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('pm_user'));
  } catch { return null; }
}

// ============ Users ============

export async function getUsers() {
  const res = await fetch(`${BASE}/users`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Błąd pobierania użytkowników');
  return res.json();
}

export async function createUser(data) {
  const res = await fetch(`${BASE}/users`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Błąd tworzenia użytkownika');
  }
  return res.json();
}

export async function updateUser(id, data) {
  const res = await fetch(`${BASE}/users/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Błąd aktualizacji użytkownika');
  }
  return res.json();
}

export async function deleteUser(id) {
  const res = await fetch(`${BASE}/users/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Błąd usuwania użytkownika');
  }
  return res.json();
}

export async function setUserProjects(userId, projectIds) {
  const res = await fetch(`${BASE}/users/${userId}/projects`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ project_ids: projectIds })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Błąd przypisywania projektów');
  }
  return res.json();
}

// ============ Projects ============

export async function getProjects() {
  const res = await fetch(`${BASE}/projects`, { headers: authHeaders() });
  if (!res.ok) throw new Error('B\u0142\u0105d pobierania projekt\u00f3w');
  return res.json();
}

export async function createProject(data) {
  const res = await fetch(`${BASE}/projects`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'B\u0142\u0105d tworzenia projektu');
  }
  return res.json();
}

export async function updateProject(id, data) {
  const res = await fetch(`${BASE}/projects/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('B\u0142\u0105d aktualizacji projektu');
  return res.json();
}

export async function deleteProject(id) {
  const res = await fetch(`${BASE}/projects/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  if (!res.ok) throw new Error('B\u0142\u0105d usuwania projektu');
  return res.json();
}

export async function uploadLogo(projectId, file) {
  const formData = new FormData();
  formData.append('logo', file);
  const token = getToken();
  const res = await fetch(`${BASE}/projects/${projectId}/logo`, {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: formData
  });
  if (!res.ok) throw new Error('B\u0142\u0105d uploadu logo');
  return res.json();
}

export async function uploadSignature(projectId, file) {
  const formData = new FormData();
  formData.append('logo', file);
  const token = getToken();
  const res = await fetch(`${BASE}/projects/${projectId}/signature`, {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: formData
  });
  if (!res.ok) throw new Error('B\u0142\u0105d uploadu sygnatury');
  return res.json();
}

// ============ Prompts ============

export async function getPrompts(projectId) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts`, { headers: authHeaders() });
  if (!res.ok) throw new Error('B\u0142\u0105d pobierania prompt\u00f3w');
  return res.json();
}

export async function createPrompt(projectId, data) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Błąd tworzenia prompta');
  }
  return res.json();
}

export async function updatePrompt(projectId, id, data) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('B\u0142\u0105d aktualizacji prompta');
  return res.json();
}

export async function reorderPrompts(projectId, order) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts/reorder`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ order })
  });
  if (!res.ok) throw new Error('B\u0142\u0105d zmiany kolejno\u015bci');
  return res.json();
}

export async function deletePrompt(projectId, id) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  if (!res.ok) throw new Error('B\u0142\u0105d usuwania prompta');
  return res.json();
}

// ============ Categories ============

export async function getCategories(projectId) {
  const res = await fetch(`${BASE}/projects/${projectId}/categories`, { headers: authHeaders() });
  if (!res.ok) throw new Error('B\u0142\u0105d pobierania kategorii');
  return res.json();
}

export async function createCategory(projectId, name) {
  const res = await fetch(`${BASE}/projects/${projectId}/categories`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ name })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'B\u0142\u0105d tworzenia kategorii');
  }
  return res.json();
}

export async function updateCategory(projectId, id, name) {
  const res = await fetch(`${BASE}/projects/${projectId}/categories/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ name })
  });
  if (!res.ok) throw new Error('B\u0142\u0105d aktualizacji kategorii');
  return res.json();
}

export async function deleteCategory(projectId, id) {
  const res = await fetch(`${BASE}/projects/${projectId}/categories/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  if (!res.ok) throw new Error('B\u0142\u0105d usuwania kategorii');
  return res.json();
}

// ============ Attachments ============

export async function uploadAttachment(projectId, promptId, file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('name', file.name);
  const token = getToken();
  const res = await fetch(`${BASE}/projects/${projectId}/prompts/${promptId}/attachments`, {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: formData
  });
  if (!res.ok) throw new Error('B\u0142\u0105d uploadu pliku');
  return res.json();
}

// ============ Logs ============

export async function getPromptLogs(projectId, promptId) {
  const res = await fetch(`${BASE}/projects/${projectId}/prompts/${promptId}/logs`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Błąd pobierania logów');
  return res.json();
}

// ============ Search & Recent ============

export async function searchPrompts(query) {
  const res = await fetch(`${BASE}/search?q=${encodeURIComponent(query)}`, { headers: authHeaders() });
  if (!res.ok) throw new Error('B\u0142\u0105d wyszukiwania');
  return res.json();
}

export async function getRecentPrompts() {
  const res = await fetch(`${BASE}/recent`, { headers: authHeaders() });
  if (!res.ok) throw new Error('B\u0142\u0105d pobierania ostatnich');
  return res.json();
}
