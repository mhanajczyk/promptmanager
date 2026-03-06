#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_BASE = process.env.PM_API || 'https://prompt.aprohub.pl/api';
const PASSWORD = process.env.PM_PASSWORD || '1988';
const PROJECT_ID = process.env.PM_PROJECT_ID;
const DEFAULT_CATEGORY = process.env.PM_CATEGORY || null;

let authToken = null;

async function ensureAuth() {
  if (authToken) {
    const check = await fetch(`${API_BASE}/auth/check`, {
      headers: { 'x-auth-token': authToken }
    });
    if (check.ok) return authToken;
  }
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD })
  });
  if (!res.ok) throw new Error('Nie udalo sie zalogowac do Prompt Managera');
  const data = await res.json();
  authToken = data.token;
  return authToken;
}

async function apiCall(path, options = {}) {
  const token = await ensureAuth();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-auth-token': token,
      ...options.headers
    }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `API error: ${res.status}`);
  }
  return res.json();
}

const STATUS_LABELS = { new: 'Nowy', in_progress: 'W trakcie', resolved: 'Gotowy', rejected: 'Odrzucony' };

function formatSubtasks(subtasks) {
  if (!Array.isArray(subtasks) || subtasks.length === 0) return null;
  const lines = ['Subtaski:'];
  for (const st of subtasks) {
    const check = st.done ? '[x]' : '[ ]';
    lines.push(`  ${check} ${st.title}`);
    if (Array.isArray(st.links) && st.links.length > 0) {
      for (const l of st.links) {
        lines.push(`      Link: ${l.url}${l.name ? ' (' + l.name + ')' : ''}`);
      }
    }
    if (Array.isArray(st.attachments) && st.attachments.length > 0) {
      for (const a of st.attachments) {
        lines.push(`      Plik: ${a.name} (${a.url})`);
      }
    }
  }
  return lines.join('\n');
}

const server = new McpServer({
  name: 'prompt-manager',
  version: '1.1.0'
});

// List prompts
server.tool(
  'list_prompts',
  'Wyswietl liste promptow w projekcie. Pokazuje tytul, status, kategorie, date i postep subtaskow.',
  {
    project_id: z.string().optional().describe('ID projektu (domyslnie z PM_PROJECT_ID)'),
    status: z.enum(['all', 'new', 'in_progress', 'resolved', 'rejected']).optional().describe('Filtruj po statusie')
  },
  async ({ project_id, status }) => {
    const pid = project_id || PROJECT_ID;
    if (!pid) return { content: [{ type: 'text', text: 'Brak project_id. Ustaw PM_PROJECT_ID lub podaj project_id.' }] };

    let prompts = await apiCall(`/projects/${pid}/prompts`);
    if (status && status !== 'all') {
      prompts = prompts.filter(p => p.status === status);
    }

    const lines = prompts.map(p => {
      let subtaskInfo = '';
      if (Array.isArray(p.subtasks) && p.subtasks.length > 0) {
        const done = p.subtasks.filter(s => s.done).length;
        subtaskInfo = ` [subtaski: ${done}/${p.subtasks.length}]`;
      }
      return `[#${p.id}] ${STATUS_LABELS[p.status] || p.status} | ${p.title}${p.category_id ? ` [kat:${p.category_id}]` : ''}${subtaskInfo}`;
    });

    return {
      content: [{ type: 'text', text: lines.length > 0 ? lines.join('\n') : 'Brak promptow w projekcie.' }]
    };
  }
);

// Get single prompt
server.tool(
  'get_prompt',
  'Pobierz pelna tresc prompta po ID, w tym subtaski z ich linkami i zalacznikami.',
  {
    prompt_id: z.string().describe('ID prompta'),
    project_id: z.string().optional().describe('ID projektu (domyslnie z PM_PROJECT_ID)')
  },
  async ({ prompt_id, project_id }) => {
    const pid = project_id || PROJECT_ID;
    if (!pid) return { content: [{ type: 'text', text: 'Brak project_id.' }] };

    const prompts = await apiCall(`/projects/${pid}/prompts`);
    const prompt = prompts.find(p => String(p.id) === String(prompt_id));
    if (!prompt) return { content: [{ type: 'text', text: `Prompt #${prompt_id} nie znaleziony.` }] };

    let linksText = null;
    if (Array.isArray(prompt.links) && prompt.links.length > 0) {
      linksText = 'Linki:\n' + prompt.links.map(l => `  - ${l.url}${l.name ? ' (' + l.name + ')' : ''}`).join('\n');
    } else if (prompt.link) {
      linksText = `Link: ${prompt.link}`;
    }

    let attachText = null;
    if (Array.isArray(prompt.attachments) && prompt.attachments.length > 0) {
      attachText = 'Zalaczniki:\n' + prompt.attachments.map(a => `  - ${a.name} (${a.url})`).join('\n');
    }

    const subtasksText = formatSubtasks(prompt.subtasks);

    const parts = [
      `# ${prompt.title}`,
      `Status: ${STATUS_LABELS[prompt.status] || prompt.status}`,
      `Data: ${prompt.created_at}`,
      prompt.created_by_name ? `Autor: ${prompt.created_by_name}` : null,
      linksText,
      attachText,
      '',
      prompt.content || '(brak tresci)',
      subtasksText,
      prompt.solution ? `\n--- Rozwiazanie ---\n${prompt.solution}` : null
    ].filter(Boolean);

    return { content: [{ type: 'text', text: parts.join('\n') }] };
  }
);

// Create prompt
server.tool(
  'create_prompt',
  'Utworz nowy prompt w projekcie. Mozesz dodac subtaski z linkami i zalacznikami.',
  {
    title: z.string().describe('Tytul prompta'),
    content: z.string().optional().describe('Tresc prompta'),
    status: z.enum(['new', 'in_progress', 'resolved', 'rejected']).optional().describe('Status (domyslnie: new)'),
    link: z.string().optional().describe('Pojedynczy link (deprecated, uzywaj links)'),
    links: z.array(z.object({ url: z.string(), name: z.string().optional() })).optional().describe('Tablica linkow [{url, name}]'),
    subtasks: z.array(z.object({
      title: z.string().describe('Tytul subtaska'),
      done: z.boolean().optional().describe('Czy wykonany (domyslnie false)'),
      links: z.array(z.object({ url: z.string(), name: z.string().optional() })).optional().describe('Linki subtaska'),
      attachments: z.array(z.object({ name: z.string(), url: z.string() })).optional().describe('Zalaczniki subtaska')
    })).optional().describe('Lista subtaskow [{title, done, links, attachments}]'),
    category_id: z.string().optional().describe('ID kategorii'),
    project_id: z.string().optional().describe('ID projektu (domyslnie z PM_PROJECT_ID)')
  },
  async ({ title, content, status, link, links, subtasks, category_id, project_id }) => {
    const pid = project_id || PROJECT_ID;
    if (!pid) return { content: [{ type: 'text', text: 'Brak project_id.' }] };

    const body = { title, content: content || '' };
    if (status) body.status = status;
    if (links && links.length > 0) {
      body.links = links;
      body.link = links[0].url;
    } else if (link) {
      body.link = link;
      body.links = [{ url: link, name: '' }];
    }
    if (category_id) {
      body.category_id = category_id;
    } else if (DEFAULT_CATEGORY) {
      body.category_id = DEFAULT_CATEGORY;
    }

    const result = await apiCall(`/projects/${pid}/prompts`, {
      method: 'POST',
      body: JSON.stringify(body)
    });

    // If subtasks provided, update via PUT (since POST doesn't handle subtasks in DB insert)
    if (subtasks && subtasks.length > 0) {
      const formattedSubtasks = subtasks.map((st, i) => ({
        id: `st_${Date.now()}_${i}`,
        title: st.title,
        done: !!st.done,
        links: st.links || [],
        attachments: st.attachments || []
      }));
      await apiCall(`/projects/${pid}/prompts/${result.id}`, {
        method: 'PUT',
        body: JSON.stringify({ subtasks: formattedSubtasks })
      });
    }

    return {
      content: [{ type: 'text', text: `Utworzono prompt #${result.id}: "${result.title}"${subtasks ? ` z ${subtasks.length} subtaskami` : ''}` }]
    };
  }
);

// Update prompt
server.tool(
  'update_prompt',
  'Zaktualizuj istniejacy prompt - zmien status, dodaj rozwiazanie, edytuj tresc, zarzadzaj subtaskami.',
  {
    prompt_id: z.string().describe('ID prompta'),
    title: z.string().optional().describe('Nowy tytul'),
    content: z.string().optional().describe('Nowa tresc'),
    status: z.enum(['new', 'in_progress', 'resolved', 'rejected']).optional().describe('Nowy status'),
    solution: z.string().optional().describe('Rozwiazanie / notatki'),
    link: z.string().optional().describe('Pojedynczy link (deprecated, uzywaj links)'),
    links: z.array(z.object({ url: z.string(), name: z.string().optional() })).optional().describe('Tablica linkow [{url, name}]'),
    subtasks: z.array(z.object({
      id: z.string().optional().describe('ID subtaska (zachowaj istniejace ID przy edycji)'),
      title: z.string().describe('Tytul subtaska'),
      done: z.boolean().optional().describe('Czy wykonany'),
      links: z.array(z.object({ url: z.string(), name: z.string().optional() })).optional().describe('Linki subtaska'),
      attachments: z.array(z.object({ name: z.string(), url: z.string() })).optional().describe('Zalaczniki subtaska')
    })).optional().describe('Pelna lista subtaskow (zastepuje istniejace)'),
    category_id: z.string().optional().describe('ID kategorii'),
    project_id: z.string().optional().describe('ID projektu (domyslnie z PM_PROJECT_ID)')
  },
  async ({ prompt_id, title, content, status, solution, link, links, subtasks, category_id, project_id }) => {
    const pid = project_id || PROJECT_ID;
    if (!pid) return { content: [{ type: 'text', text: 'Brak project_id.' }] };

    const body = {};
    if (title !== undefined) body.title = title;
    if (content !== undefined) body.content = content;
    if (status !== undefined) body.status = status;
    if (solution !== undefined) body.solution = solution;
    if (links !== undefined) {
      body.links = links;
      body.link = links.length > 0 ? links[0].url : null;
    } else if (link !== undefined) {
      body.link = link;
    }
    if (category_id !== undefined) body.category_id = category_id;
    if (subtasks !== undefined) {
      body.subtasks = subtasks.map((st, i) => ({
        id: st.id || `st_${Date.now()}_${i}`,
        title: st.title,
        done: !!st.done,
        links: st.links || [],
        attachments: st.attachments || []
      }));
    }

    const result = await apiCall(`/projects/${pid}/prompts/${prompt_id}`, {
      method: 'PUT',
      body: JSON.stringify(body)
    });

    return {
      content: [{ type: 'text', text: `Zaktualizowano prompt #${result.id}: "${result.title}" [${STATUS_LABELS[result.status]}]` }]
    };
  }
);

// Search prompts
server.tool(
  'search_prompts',
  'Szukaj promptow po tresci we wszystkich projektach.',
  {
    query: z.string().describe('Fraza do wyszukania')
  },
  async ({ query }) => {
    const results = await apiCall(`/search?q=${encodeURIComponent(query)}`);

    if (results.length === 0) {
      return { content: [{ type: 'text', text: 'Brak wynikow.' }] };
    }

    const lines = results.map(r =>
      `[#${r.id}] ${STATUS_LABELS[r.status] || r.status} | ${r.title} (projekt: ${r.project_name})`
    );

    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }
);

// List categories
server.tool(
  'list_categories',
  'Wyswietl kategorie w projekcie.',
  {
    project_id: z.string().optional().describe('ID projektu (domyslnie z PM_PROJECT_ID)')
  },
  async ({ project_id }) => {
    const pid = project_id || PROJECT_ID;
    if (!pid) return { content: [{ type: 'text', text: 'Brak project_id.' }] };

    const cats = await apiCall(`/projects/${pid}/categories`);
    if (cats.length === 0) return { content: [{ type: 'text', text: 'Brak kategorii.' }] };

    const lines = cats.map(c => `[#${c.id}] ${c.name}`);
    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
