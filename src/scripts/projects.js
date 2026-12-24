/* Projects dialog: save / open / export / import / share whole workspaces.
   A workspace is the localStorage state every page already keeps:
   System configuration, per-tool settings and the calculator query. */
import { BASE } from '../lib/url.js';
import { PROJECTS_KEY, STORAGE_KEYS, makeProject, parseProject, upsertProject, removeProject, readProjectList, encodeProject, decodeProject } from '../lib/projects.js';
import { toast } from './toast.js';

const dialog = document.getElementById('projects-dialog');
const list = document.getElementById('projects-list');
const msg = document.getElementById('projects-msg');

const store = (() => { try { return window.localStorage; } catch { return null; } })();
const read = (key) => store?.getItem(key) ?? null;
const write = (key, value) => { try { store?.setItem(key, value); return true; } catch { return false; } };
const parseJson = (raw, fallback) => { try { return JSON.parse(raw) ?? fallback; } catch { return fallback; } };

const projects = () => readProjectList(read(PROJECTS_KEY));
const saveList = (items) => write(PROJECTS_KEY, JSON.stringify(items));

function currentWorkspace(name) {
  return makeProject(name, {
    system: parseJson(read(STORAGE_KEYS.system), {}),
    tools: parseJson(read(STORAGE_KEYS.tools), {}),
    calculator: read(STORAGE_KEYS.calculator) || '',
    requirements: parseJson(read(STORAGE_KEYS.requirements), {}),
    results: parseJson(read(STORAGE_KEYS.results), {}),
  });
}

/** Make a project the live workspace, keeping a backup of what was there. */
function openProject(project) {
  saveList(upsertProject(projects(), currentWorkspace('Autosave before opening “' + project.name + '”')));
  write(STORAGE_KEYS.system, JSON.stringify(project.system));
  write(STORAGE_KEYS.tools, JSON.stringify(project.tools));
  write(STORAGE_KEYS.calculator, project.calculator);
  write(STORAGE_KEYS.requirements, JSON.stringify(project.requirements ?? {}));
  write(STORAGE_KEYS.results, JSON.stringify(project.results ?? {}));
  // Reload without query or hash so the stored workspace, not the old URL, applies.
  window.location.href = window.location.pathname;
}

function download(project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = project.name.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.fovlab.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function copyLink(project) {
  const url = window.location.origin + BASE + 'tools/#project=' + encodeProject(project);
  try { await navigator.clipboard.writeText(url); toast('Project link copied'); }
  catch { window.prompt('Copy this project link:', url); }
}

function render() {
  const items = projects();
  list.replaceChildren();
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'projects-empty';
    li.textContent = 'No saved projects yet.';
    list.append(li);
    return;
  }
  for (const p of items) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = p.name;
    const meta = document.createElement('span');
    meta.className = 'projects-meta';
    const tools = Object.keys(p.tools).length;
    meta.textContent = new Date(p.savedAt).toLocaleString() + ' · ' + p.system.width + '×' + p.system.height + ' · ' + p.system.pitch + ' µm · ' + p.system.focal + ' mm · ' + (tools ? tools + ' tool setup' + (tools === 1 ? '' : 's') : 'tool defaults');
    info.append(name, meta);
    const actions = document.createElement('div');
    actions.className = 'projects-actions';
    const button = (label, title, fn, cls = 'btn btn-sm') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', fn);
      actions.append(b);
    };
    button('Open', 'Load this workspace', () => openProject(p), 'btn btn-sm btn-primary');
    button('Link', 'Copy a share link', () => copyLink(p));
    button('Export', 'Download as a .json file', () => download(p));
    button('Delete', 'Delete this project', () => {
      if (window.confirm('Delete project “' + p.name + '”?')) { saveList(removeProject(projects(), p.name)); render(); }
    }, 'btn btn-sm btn-ghost');
    li.append(info, actions);
    list.append(li);
  }
}

if (dialog && list) {
  document.getElementById('projects-open')?.addEventListener('click', () => { render(); dialog.showModal(); });
  document.getElementById('projects-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.getElementById('projects-save')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('projects-name');
    const name = input.value.trim();
    if (!name) return;
    const exists = projects().some((p) => p.name === name);
    if (exists && !window.confirm('Replace the saved project “' + name + '”?')) return;
    if (!saveList(upsertProject(projects(), currentWorkspace(name)))) { msg.textContent = 'Could not save: browser storage is unavailable.'; return; }
    input.value = '';
    msg.textContent = 'Saved “' + name + '”.';
    render();
  });
  document.getElementById('projects-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 200000) throw new Error('File is too large to be a FOVLab project.');
      const project = parseProject(await file.text());
      saveList(upsertProject(projects(), project));
      msg.textContent = 'Imported “' + project.name + '”. Press Open to load it.';
      render();
    } catch (err) {
      msg.textContent = 'Import failed: ' + (err instanceof Error ? err.message : 'invalid file');
    }
    e.target.value = '';
  });

  // Shared link: #project=… → confirm, then save and open.
  const m = window.location.hash.match(/^#project=([A-Za-z0-9_-]+)$/);
  if (m) {
    try {
      const project = decodeProject(m[1]);
      history.replaceState(null, '', window.location.pathname + window.location.search);
      if (window.confirm('Open the shared FOVLab project “' + project.name + '”?\nYour current workspace is kept as an autosave in Projects.')) {
        saveList(upsertProject(projects(), project));
        openProject(project);
      }
    } catch {
      toast('This project link is invalid or damaged.');
    }
  }
}
