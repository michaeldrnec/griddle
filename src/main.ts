import '@fontsource/unbounded/latin-700.css';
import '@fontsource-variable/figtree/index.css';
import './style.css';
import { CATALOG, STARTERS, type Game } from './games';
import * as S from './store';

const KEY = 'griddle';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function load(): S.State {
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw && S.parse(JSON.parse(raw));
    if (saved) return saved;
    // Unreadable data: set it aside rather than overwrite it.
    if (raw) localStorage.setItem(`${KEY}-unreadable`, raw);
  } catch (e) { console.error('Could not read saved games', e); }
  return S.initial(STARTERS);
}

let state = load();
const all = (): Game[] => [...CATALOG, ...state.custom];
const find = (id: string) => all().find((g) => g.id === id);

/** Saves and redraws. Returns false, changing nothing, if the browser refuses to save. */
function commit(next: S.State): boolean {
  next = S.withPick(next, [...CATALOG, ...next.custom], Date.now());
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    toast('Your browser is out of space for Griddle, so that wasn\'t saved.');
    return false;
  }
  state = next;
  render();
  return true;
}

let toastTimer = 0;
function toast(text: string, undo?: S.State) {
  const el = $('toast');
  el.textContent = text;
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.onclick = () => { commit(undo); el.classList.remove('on'); };
    el.append(b);
  }
  // Inside an open dialog, so Undo stays clickable.
  (document.querySelector('dialog[open]') ?? document.body).append(el);
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), 7000);
}

const icon = (d: string) => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const DOTS = icon('<circle cx="4" cy="10" r="1.7"/><circle cx="10" cy="10" r="1.7"/><circle cx="16" cy="10" r="1.7"/>');
const PIN = icon('<path d="M7 2h6l-1 6 3 3v1.6h-4.2L10 18l-.8-5.4H5V11l3-3z"/>');
const CHECK = icon('<path d="M4.5 10.5l3.7 3.7 7.3-8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>');

const shot = (g: Game) =>
  `<span class="shot"><b aria-hidden="true">${esc(g.name.slice(0, 1).toUpperCase())}</b>${g.img ? `<img src="${esc(g.img)}" alt="" draggable="false">` : ''}</span>`;
const link = (g: Game, inner: string) =>
  `<a href="${esc(g.url)}" target="_blank" rel="noopener" data-play="${esc(g.id)}">${inner}</a>`;
const act = (name: string, g: Game, label: string, cls = '') =>
  `<button type="button" class="${cls}" data-act="${name}" data-id="${esc(g.id)}">${label}</button>`;

function card(g: Game): string {
  const e = S.entry(state, g.id);
  const today = e.last > 0 && S.dayOf(e.last) === S.dayOf(Date.now());
  return `<article class="card">
    ${link(g, `${shot(g)}<span class="name">${esc(g.name)}</span>`)}
    <span class="meta">${e.pinned ? `<span class="pin" title="Pinned">${PIN}</span>` : ''}<span class="count" title="Times opened">${e.plays}<span class="sr"> plays</span></span></span>
    ${today ? `<span class="today" title="Opened today">${CHECK}<span class="sr">Opened today</span></span>` : ''}
    <details class="menu"><summary aria-label="Options for ${esc(g.name)}">${DOTS}</summary><div>
      ${act('pin', g, e.pinned ? 'Unpin' : 'Pin to top')}${act('hide', g, 'Hide')}${act('remove', g, 'Remove')}
    </div></details>
  </article>`;
}

function render() {
  const games = S.library(state, all());
  const pick = state.pick && find(state.pick.id);
  const popular = S.popular(state, CATALOG, 12);
  const addTile = '<button type="button" class="add-tile" data-act="open-add"><span aria-hidden="true">+</span>Add a game</button>';
  const [first, ...others] = games;
  const mid = others.slice(0, 4), rest = others.slice(4);
  $('app').innerHTML = `
    <main>
      <header class="top"><h1>Griddle</h1><button type="button" class="btn" data-act="open-add">Add game</button></header>
      ${first ? `<section class="mosaic" aria-label="Your games">
        <div class="big">${card(first)}</div>
        <div class="mid">${mid.map(card).join('')}${mid.length < 4 ? addTile : ''}</div>
      </section>` : `<section class="empty"><p>No games here yet.</p>${addTile}</section>`}
      ${rest.length ? `<section class="small" aria-label="More of your games">${rest.map(card).join('')}</section>` : ''}
    </main>
    <div class="discover"><div>
      ${pick ? `<section class="pick">${link(pick, shot(pick))}
        <div><h2>Today's random pick</h2><h3>${esc(pick.name)}</h3><p>${esc(pick.desc)}</p>
        <div class="row">${link(pick, 'Play').replace('<a ', '<a class="btn" ')}
        ${S.entry(state, pick.id).added ? '<span class="added">In your games</span>' : act('add', pick, 'Add to my games', 'btn soft') + act('dismiss', pick, 'Not for me', 'text')}</div></div>
      </section>` : ''}
      ${popular.length ? `<section><h2>Popular games to try</h2><div class="popular">${popular.map((g) => `<article>
        ${link(g, `${shot(g)}<span class="name">${esc(g.name)}</span>`)}<p>${esc(g.desc)}</p>
        <div class="row">${act('add', g, 'Add', 'btn soft')}${act('dismiss', g, 'Not for me', 'text')}</div></article>`).join('')}</div></section>` : ''}
      <footer><button type="button" class="text" data-act="open-manage">Hidden games and backup</button>
      <span>Game list and screenshots from <a href="https://github.com/aukspot/dles" target="_blank" rel="noopener">The Dles</a>. Popularity from Chrome traffic data.</span></footer>
    </div></div>`;
  if ($<HTMLDialogElement>('add').open) renderResults();
  if ($<HTMLDialogElement>('manage').open) renderManage();
}

function renderResults() {
  const q = $<HTMLInputElement>('q').value;
  const found = q.trim() ? S.search(all(), q, 40) : S.popular(state, CATALOG, 12);
  $('results').innerHTML = found.map((g) => {
    const e = S.entry(state, g.id);
    return `<li>${shot(g)}<span><strong>${esc(g.name)}</strong><small>${esc(g.desc || g.category)}</small></span>${
      e.added && !e.hidden ? '<span class="added">Added</span>' : act('add', g, e.added ? 'Unhide' : 'Add', 'btn soft')}</li>`;
  }).join('') || '<li class="none">No match. You can add it yourself below.</li>';
}

function renderManage() {
  const games = S.hidden(state, all());
  $('hidden').innerHTML = games.map((g) => `<li>${shot(g)}<strong>${esc(g.name)}</strong>${act('unhide', g, 'Unhide', 'btn soft')}</li>`).join('')
    || '<li class="none">No hidden games.</li>';
  const n = state.dismissed.length;
  $('dismissed').innerHTML = n ? `${n} ${n === 1 ? 'suggestion' : 'suggestions'} marked "Not for me". <button type="button" class="text" data-act="undismiss">Suggest them again</button>` : '';
}

function openDialog(id: 'add' | 'manage') {
  const d = $<HTMLDialogElement>(id);
  if (id === 'add') { $<HTMLInputElement>('q').value = ''; $<HTMLDetailsElement>('own').open = false; renderResults(); } else renderManage();
  d.showModal();
}

function run(name: string, id: string) {
  const g = find(id), before = state, label = g?.name ?? '';
  switch (name) {
    case 'open-add': return openDialog('add');
    case 'open-manage': return openDialog('manage');
    case 'close': document.querySelectorAll('dialog').forEach((d) => d.close()); return;
    case 'add': if (commit(S.add(state, id))) toast(`${label} added.`, before); return;
    case 'unhide': commit(S.patch(state, id, { hidden: false })); return;
    case 'pin': commit(S.patch(state, id, { pinned: !S.entry(state, id).pinned })); return;
    case 'hide': if (commit(S.patch(state, id, { hidden: true }))) toast(`${label} hidden.`, before); return;
    case 'remove': if (commit(S.remove(state, id))) toast(`${label} removed.`, before); return;
    case 'dismiss': if (commit(S.dismiss(state, id))) toast(`${label} won't be suggested again.`, before); return;
    case 'undismiss': commit({ ...state, dismissed: [] }); return;
    case 'export': {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
      a.download = `griddle-backup-${S.dayOf(Date.now())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  }
}

function played(e: MouseEvent) {
  const id = (e.target as Element).closest<HTMLElement>('[data-play]')?.dataset.play;
  // Redraw after the browser has followed the link.
  if (id && (e.button === 0 || e.button === 1)) setTimeout(() => commit(S.play(state, id, Date.now())));
}
document.addEventListener('auxclick', played);
document.addEventListener('click', (e) => {
  const t = e.target as Element;
  played(e);
  document.querySelectorAll<HTMLDetailsElement>('.menu[open]').forEach((m) => { if (!m.contains(t)) m.open = false; });
  const b = t.closest<HTMLElement>('[data-act]');
  if (b) run(b.dataset.act!, b.dataset.id ?? '');
  else if (t instanceof HTMLDialogElement) t.close();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelectorAll<HTMLDetailsElement>('.menu[open]').forEach((m) => { m.open = false; m.querySelector('summary')?.focus(); });
});
// A missing preview falls back to the game's first letter.
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);

$('q').addEventListener('input', renderResults);

/** Crops to 4:3 and shrinks, so images fit in browser storage. */
async function preview(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const w = 800, h = 600, k = Math.max(w / bmp.width, h / bmp.height);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, (w - bmp.width * k) / 2, (h - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
  return c.toDataURL('image/webp', 0.8);
}

$('custom').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('c-name').value.trim(), url = $<HTMLInputElement>('c-url').value.trim();
  const file = $<HTMLInputElement>('c-img').files?.[0], error = $('c-error');
  error.textContent = '';
  if (!name) { error.textContent = 'Give the game a name.'; return; }
  if (!S.isWebUrl(url)) { error.textContent = 'The link needs to start with http:// or https://.'; return; }
  const same = all().find((g) => S.urlKey(g.url) === S.urlKey(url));
  if (same) { error.textContent = `That link is already listed as ${same.name}. Search for it above.`; return; }
  let img = '';
  try { if (file) img = await preview(file); } catch { error.textContent = 'That image couldn\'t be read. Try a PNG or JPEG.'; return; }
  const before = state;
  if (commit(S.addCustom(state, { id: `own-${Date.now()}`, name, url, desc: '', category: 'Yours', img }))) {
    (e.target as HTMLFormElement).reset();
    $<HTMLDialogElement>('add').close();
    toast(`${name} added.`, before);
  }
});

$('import').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement, file = input.files?.[0], before = state;
  if (!file) return;
  let next: S.State | null = null;
  try { next = S.parse(JSON.parse(await file.text())); } catch { /* reported below */ }
  input.value = '';
  $<HTMLDialogElement>('manage').close();
  if (!next) toast('That file isn\'t a Griddle backup.');
  else if (commit(next)) toast('Backup restored.', before);
});

// Another Griddle tab saved something.
addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); render(); } });
// Coming back on a new day: reset checkmarks and draw a new pick.
let shownDay = S.dayOf(Date.now());
document.addEventListener('visibilitychange', () => {
  const day = S.dayOf(Date.now());
  if (!document.hidden && day !== shownDay) { shownDay = day; commit(state); }
});

if (!commit(state)) render();
