import type { Game } from './games';

export interface Entry {
  plays: number;
  /** Time of the last click, in ms. 0 = never. */
  last: number;
  added: boolean;
  pinned: boolean;
  hidden: boolean;
}
export interface State {
  v: 1;
  entries: Record<string, Entry>;
  custom: Game[];
  /** Suggestions marked "not for me". */
  dismissed: string[];
  pick: { day: string; id: string } | null;
  recentPicks: string[];
}

const blank = (): Entry => ({ plays: 0, last: 0, added: false, pinned: false, hidden: false });

export function initial(starters: string[]): State {
  return {
    v: 1,
    entries: Object.fromEntries(starters.map((id) => [id, { ...blank(), added: true }])),
    custom: [], dismissed: [], pick: null, recentPicks: [],
  };
}

export const isWebUrl = (s: string): boolean => {
  try { return /^https?:$/.test(new URL(s).protocol); } catch { return false; }
};

/** Compares links while ignoring http/https, www and trailing slashes. */
export const urlKey = (s: string): string => {
  const u = new URL(s);
  return u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search;
};

/** Local calendar day, so checkmarks reset at the user's own midnight. */
export const dayOf = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** Checks saved or imported data. Returns null if it isn't Griddle data. */
export function parse(raw: unknown): State | null {
  const o = raw as Partial<State> | null;
  if (!o || typeof o !== 'object' || o.v !== 1 || !o.entries || typeof o.entries !== 'object') return null;
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);
  const strings = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
  const entries: State['entries'] = {};
  for (const [id, e] of Object.entries(o.entries)) {
    if (e && typeof e === 'object') {
      entries[id] = { plays: Math.floor(num(e.plays)), last: num(e.last), added: !!e.added, pinned: !!e.pinned, hidden: !!e.hidden };
    }
  }
  const custom = (Array.isArray(o.custom) ? o.custom : [])
    .filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string' && typeof g.url === 'string' && isWebUrl(g.url))
    .map((g) => ({ id: g.id, name: g.name, url: g.url, desc: '', category: 'Yours', img: typeof g.img === 'string' ? g.img : '' }));
  const pick = o.pick && typeof o.pick.day === 'string' && typeof o.pick.id === 'string' ? { day: o.pick.day, id: o.pick.id } : null;
  return { v: 1, entries, custom, dismissed: strings(o.dismissed), pick, recentPicks: strings(o.recentPicks) };
}

export const entry = (s: State, id: string): Entry => s.entries[id] ?? blank();
export const patch = (s: State, id: string, p: Partial<Entry>): State =>
  ({ ...s, entries: { ...s.entries, [id]: { ...entry(s, id), ...p } } });

export const play = (s: State, id: string, now: number): State =>
  patch(s, id, { plays: entry(s, id).plays + 1, last: now });
export const add = (s: State, id: string): State => patch(s, id, { added: true, hidden: false });
export const addCustom = (s: State, g: Game): State => add({ ...s, custom: [...s.custom, g] }, g.id);
/** Catalog games keep their count, in case they're added again. */
export const remove = (s: State, id: string): State =>
  ({ ...patch(s, id, { added: false, pinned: false, hidden: false }), custom: s.custom.filter((g) => g.id !== id) });
export const dismiss = (s: State, id: string): State =>
  ({ ...s, dismissed: [...s.dismissed, id], pick: s.pick?.id === id ? null : s.pick });

/** Pinned first, then most clicked, then most recently played. */
export function library(s: State, all: Game[]): Game[] {
  return all
    .filter((g) => entry(s, g.id).added && !entry(s, g.id).hidden)
    .sort((a, b) => {
      const x = entry(s, a.id), y = entry(s, b.id);
      return Number(y.pinned) - Number(x.pinned) || y.plays - x.plays || y.last - x.last;
    });
}
export const hidden = (s: State, all: Game[]): Game[] => all.filter((g) => entry(s, g.id).added && entry(s, g.id).hidden);

const suggestable = (s: State, all: Game[]) => {
  const no = new Set(s.dismissed);
  return all.filter((g) => !entry(s, g.id).added && !no.has(g.id));
};

/** Most popular games not in the library. Equal tiers favor categories you already play; one game per site. */
export function popular(s: State, all: Game[], count: number): Game[] {
  const mine = new Map<string, number>();
  for (const g of library(s, all)) mine.set(g.category, (mine.get(g.category) ?? 0) + 1);
  const sites = new Set<string>();
  return suggestable(s, all)
    .filter((g) => g.popularity)
    .sort((a, b) => a.popularity! - b.popularity! || (mine.get(b.category) ?? 0) - (mine.get(a.category) ?? 0) || a.name.localeCompare(b.name))
    .filter((g) => {
      const host = new URL(g.url).host;
      // The Times has several distinct hits, so it's exempt.
      if (host === 'www.nytimes.com') return true;
      return !sites.has(host) && !!sites.add(host);
    })
    .slice(0, count);
}

/** Keeps today's pick, or draws a new one that hasn't come up recently. */
export function withPick(s: State, all: Game[], now: number, random: () => number = Math.random): State {
  const day = dayOf(now);
  if (s.pick?.day === day && all.some((g) => g.id === s.pick!.id)) return s;
  const pool = suggestable(s, all);
  const fresh = pool.filter((g) => !s.recentPicks.includes(g.id));
  const from = fresh.length ? fresh : pool;
  const g = from[Math.floor(random() * from.length)];
  if (!g) return { ...s, pick: null };
  return { ...s, pick: { day, id: g.id }, recentPicks: [...s.recentPicks, g.id].slice(-200) };
}

export function search(all: Game[], query: string, count: number): Game[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (g: Game) => {
    const n = g.name.toLowerCase();
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(q)) return 2;
    return `${g.category} ${g.desc} ${g.url}`.toLowerCase().includes(q) ? 3 : 9;
  };
  return all.map((g) => [score(g), g] as const).filter(([n]) => n < 9)
    .sort((a, b) => a[0] - b[0] || (a[1].popularity ?? 9e9) - (b[1].popularity ?? 9e9))
    .slice(0, count).map(([, g]) => g);
}
