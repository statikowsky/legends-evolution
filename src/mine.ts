// The favorites and the collections of the visitor. They are only in this browser: nothing goes to a server.
// The address of a collection contains its name and its cars, so a copied address shows the same collection to everybody.
import { useSyncExternalStore } from 'react';
import { at, cars } from './cars';
import type { Tour } from './tours';

export type Kept = { id: string; name: string; cars: string[] };
const KEY = 'mine', FAVORITES = 'favorites', NAME = 'Favorites', NEW = 'My collection';
const MOST = 60, SOME = 500; // the largest number of collections, and of cars in one of them
export const LONG = 40; // the longest name

/* ---- Names and cars that come from an address or from the saved data ---- */
/** A short text in one line, without the hidden characters that turn the direction of a text. */
const clean = (text: unknown) => (typeof text === 'string' ? [...text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim()].slice(0, LONG).join('').trim() : '');
/** The data can have a car that this page does not have, for example in the open source code. It stays in the data, and the page does not show it. */
const slugs = (list: unknown) => (Array.isArray(list) ? [...new Set(list.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,80}$/.test(s)))].slice(0, SOME) : []);

/* ---- The data ---- */
type State = { /** The favorites are always the first. */ sets: Kept[]; /** False if the browser does not let us save. */ saved: boolean };
const read = (): Kept[] => {
  let data: unknown = null;
  try { data = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* the data is damaged, or the browser refuses it */ }
  const list = Array.isArray(data) ? data.filter((s) => s && typeof s === 'object') : [], ids = new Set([FAVORITES]);
  const own = list.flatMap((s) => { const id = s.id, name = clean(s.name); if (typeof id !== 'string' || !/^\w{1,40}$/.test(id) || ids.has(id) || !name) return []; ids.add(id); return [{ id, name, cars: slugs(s.cars) }]; });
  return [{ id: FAVORITES, name: NAME, cars: slugs(list.find((s) => s.id === FAVORITES)?.cars) }, ...own.slice(0, MOST)];
};
let now: State = { sets: read(), saved: true };
const followers = new Set<() => void>();
const tell = () => followers.forEach((f) => f());
const save = (sets: Kept[]) => {
  let saved = true;
  try { localStorage.setItem(KEY, JSON.stringify(sets)); } catch { saved = false; }
  now = { sets, saved };
  tell();
};
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { now = { ...now, sets: read() }; tell(); } }); // a different tab
const change = (id: string, next: Partial<Kept>) => save(now.sets.map((s) => (s.id === id ? { ...s, ...next } : s)));
const of = (id: string | undefined) => now.sets.find((s) => s.id === id);

export const useMine = () => useSyncExternalStore((f) => { followers.add(f); return () => followers.delete(f); }, () => now);
export const mine = {
  /** Is this collection the favorites? It has no other name, and it stays. */
  favorites: (id: string | undefined) => id === FAVORITES,
  liked: (slug: string) => now.sets[0].cars.includes(slug),
  full: () => now.sets.length > MOST,
  toggle(slug: string, id = FAVORITES) { const s = of(id); if (s) change(id, { cars: s.cars.includes(slug) ? s.cars.filter((c) => c !== slug) : [...s.cars, slug] }); },
  /** Put a car at a different place. The places count only the cars that the page shows. */
  move(id: string, slug: string, to: number) {
    const s = of(id);
    if (!s) return;
    const shown = s.cars.filter((c) => at.has(c) && c !== slug), rest = s.cars.filter((c) => !at.has(c));
    shown.splice(to, 0, slug);
    change(id, { cars: [...shown, ...rest] });
  },
  name(id: string, text: string) { const name = clean(text); if (name) change(id, { name }); },
  make(text = '', list: string[] = []): Kept {
    let name = clean(text) || NEW;
    if (!clean(text)) for (let n = 2; now.sets.some((s) => s.name === name); n++) name = `${NEW} ${n}`;
    const made = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name, cars: list };
    save([...now.sets, made]);
    return made;
  },
  drop(id: string) { if (id !== FAVORITES) save(now.sets.filter((s) => s.id !== id)); },
  /** A new collection without a car and without its own name was only a try. */
  tidy() { const left = now.sets.filter((s) => s.id === FAVORITES || s.cars.length || !new RegExp(`^${NEW}( \\d+)?$`).test(s.name)); if (left.length < now.sets.length) save(left); },
  /** Keep a collection from an address. The favorites of this visitor come back if there are none now. */
  keep(set: Tour): Kept {
    const list = set.cars.map((i) => cars[i].slug);
    if (set.name !== NAME) return mine.make(set.name, list);
    if (now.sets[0].cars.length) return mine.make(`${NAME} of a friend`, list);
    change(FAVORITES, { cars: list });
    return now.sets[0];
  },
  /** The collection as the page shows it, or null if it is gone. */
  tour: (id: string | undefined) => { const s = of(id); return s ? tour(s) : null; },
};

/* ---- Addresses: collection/<name>/<car>.<car>.<car> ---- */
/** Some chats cut an address at one of these characters, so they also get a code. */
const code = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%20/g, '+');
const address = (name: string, list: number[]) => `collection/${code(name)}/${list.map((i) => cars[i].slug).join('.')}`;
const made = new WeakMap<Kept, Tour>(); // the same data always gives the same object
const tour = (s: Kept): Tour => {
  const old = made.get(s);
  if (old) return old;
  const list = s.cars.flatMap((slug) => at.get(slug) ?? []), t: Tour = { slug: address(s.name, list), name: s.name, text: '', cars: list, id: s.id };
  made.set(s, t);
  return t;
};
/** The collection in an address. It can come from a person that we do not know, so only cars that we have and a short name come through. */
export const collection = (name = '', list = ''): Tour | null => {
  let text = '';
  try { text = clean(decodeURIComponent(name.replace(/\+/g, ' '))); } catch { /* a damaged address */ }
  const own = [...new Set(list.split('.').flatMap((slug) => at.get(slug) ?? []))], slug = address(text || 'A collection', own);
  if (!own.length) return null;
  return now.sets.map(tour).find((t) => t.slug === slug) ?? { slug, name: text || 'A collection', text: '', cars: own };
};
