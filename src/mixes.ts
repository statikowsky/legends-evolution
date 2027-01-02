// The radio plays mixes in the player of SoundCloud. Nothing from SoundCloud is on the page before the visitor says yes. Radio.tsx shows it.
import { useSyncExternalStore } from 'react';
import { mixes, type Mix } from './data/mixes';

const KEY = 'radio', PLAYER = 'https://w.soundcloud.com';
const MOST = 10; // the largest number of mixes that a visitor can add
/** iOS does not let a page set the volume, so there is no slider. */
export const canVolume = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

/* ---- Addresses from a visitor ---- */
const HOSTS = ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'];
const NOT_USERS = ['discover', 'search', 'stream', 'you', 'charts', 'upload', 'pages', 'settings', 'tags', 'stations', 'people', 'jobs', 'feed', 'messages', 'notifications'];
const NOT_MIXES = ['sets', 'tracks', 'albums', 'reposts', 'likes', 'followers', 'following', 'popular-tracks', 'toptracks', 'spotlight', 'comments'];
const parts = (page: string) => new URL(page).pathname.split('/').filter(Boolean);
/** Gives the clean address of a track or a set on SoundCloud, or null. All other things are not permitted, and the query is not kept. */
export const clean = (text: unknown): string | null => {
  if (typeof text !== 'string') return null;
  let url: URL;
  try { url = new URL(text.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || !HOSTS.includes(url.host) || url.username || url.password) return null;
  const path = url.pathname.split('/').filter(Boolean), [user, second, third] = path, set = second === 'sets';
  if (path.length !== (set ? 3 : 2) || !path.every((p) => /^[\w-]{1,200}$/.test(p)) || NOT_USERS.includes(user) || NOT_MIXES.includes(set ? third : second)) return null;
  return `https://${HOSTS[0]}/${path.join('/')}`;
};
/** Did the visitor add this mix? */
export const own = (mix: Mix) => !mixes.includes(mix);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** "deep-night-mix" becomes "Deep night mix". */
const words = (text: string) => { const t = text.replace(/[-_]+/g, ' ').trim() || text; return t[0].toUpperCase() + t.slice(1); };
const line = (text: unknown) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, 120) : '');
/** Without a name from the player, the mix gets one from its address. */
const mine = (page: string, title?: unknown, artist?: unknown): Mix => { const p = parts(page); return { page, title: line(title) || words(p[p.length - 1]), artist: line(artist) || words(p[0]) }; };

/* ---- The state. The device keeps the answer, the volume, the last mix and the mixes of the visitor ---- */
type State = {
  open: boolean;
  /** The visitor said yes to SoundCloud. `asked`: there is an answer, yes or no. */
  cloud: boolean; asked: boolean;
  /** The question came by itself. On a computer it is the panel, and on a phone it is one line. */
  offer: boolean;
  /** The music was on when the visitor left. Then it comes back on the next visit. */
  on: boolean;
  /** All mixes: ours, and then those of the visitor. `page` is the selected one. */
  list: Mix[]; page: string;
  /** The mix in the player. Without it, there is no player on the page. `auto`: it starts by itself, because a person asked for music. */
  loaded: string | null; auto: boolean;
  /** Does the player answer our messages? It is undefined for the first seconds. Without an answer, only its own buttons work. */
  talks: boolean | undefined;
  /** The browser wants a press in the player itself before it permits sound. */
  blocked: boolean;
  /** The account that has the mix. SoundCloud wants to see its name. */
  by: string;
  playing: boolean; volume: number;
};
const read = (): Record<string, unknown> => { try { const k = JSON.parse(localStorage.getItem(KEY) ?? ''); return k && typeof k === 'object' ? k : {}; } catch { return {}; } };
const begin = (): State => {
  const { cloud, asked, on, volume, page, own: added } = read(), list = [...mixes]; // these values can be damaged, or another program changed them
  for (const m of Array.isArray(added) ? added : []) {
    const at = clean(m?.page);
    if (at && list.length < mixes.length + MOST && !list.some((x) => same(x.page, at))) list.push(mine(at, m.title, m.artist));
  }
  return {
    open: false, cloud: cloud === true, asked: asked === true || cloud === true, offer: false, on: on !== false, list, page: (list.find((m) => m.page === page) ?? list[0])?.page ?? '', loaded: null, auto: false, talks: undefined, blocked: false, by: '', playing: false,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : 0.7,
  };
};
let now = begin();
const followers = new Set<() => void>();
const set = (next: Partial<State>, keep = false) => {
  now = { ...now, ...next };
  if (keep) try { localStorage.setItem(KEY, JSON.stringify({ cloud: now.cloud, asked: now.asked, on: now.on, volume: now.volume, page: now.page, own: now.list.slice(mixes.length).map(({ page, title, artist }) => ({ page, title, artist })) })); } catch { /* a browser can refuse this */ }
  followers.forEach((f) => f());
};
export const useRadio = () => useSyncExternalStore((f) => { followers.add(f); return () => followers.delete(f); }, () => now);

/* ---- The player. We do not load the script of SoundCloud: the page and the iframe only send messages to each other ---- */
/** The host is always the same one. The address of the mix is only a value in the query. */
export const player = (page: string, auto: boolean) => `${PLAYER}/player/?${new URLSearchParams({ url: page, auto_play: `${auto}`, visual: 'false', hide_related: 'true', show_comments: 'false', show_reposts: 'false', show_teaser: 'false', show_playcount: 'false', buying: 'false', sharing: 'false', download: 'false', liking: 'false' })}`;
let frame: HTMLIFrameElement | null = null, waits = 0, silent = 0, after = 0, started = false;
/** The second where the mix must begin. It is 0 when the mix is there. */
let from = 0, tries = 0, seeks = 0, fades = 0;
const send = (method: string, value: unknown = null) => frame?.contentWindow?.postMessage(JSON.stringify({ method, value }), PLAYER);
const loud = (part = 1) => { if (canVolume) send('setVolume', now.volume * part * 100); };
/** The sound comes slowly, during four seconds. */
const fadeIn = () => {
  const begin = performance.now();
  clearInterval(fades);
  fades = window.setInterval(() => { const t = Math.min(1, (performance.now() - begin) / 4000); loud(t * t); if (t === 1) clearInterval(fades); }, 100);
};
/** The player can ignore the first jump, so we ask for the position until it is correct. If the person already went to a different place, the mix stays there. */
const ask = () => { send('getPosition'); seeks = window.setTimeout(() => { from = 0; fadeIn(); }, 3000); }; // without an answer, the sound must still come
const arrive = (at: number) => {
  clearTimeout(seeks);
  const start = from * 1000, moved = !tries && at > 5000, near = at > start - 1000;
  if (moved || at > start + 50 || tries > 30) { from = 0; if (moved) loud(); else fadeIn(); return; }
  tries++;
  if (!near) send('seekTo', start);
  seeks = window.setTimeout(ask, near ? 100 : 300); // it is there, but the sound does not move before it is loaded
};
const calm = () => { clearTimeout(seeks); clearInterval(fades); };
/** If no sound comes, the browser blocks it: then the person must press the button of the player. */
const expect = () => { clearTimeout(silent); silent = window.setTimeout(() => { if (now.loaded && now.talks && !now.playing) set({ blocked: true }); }, 4000); };

addEventListener('message', (e) => {
  if (e.origin !== PLAYER || !frame || e.source !== frame.contentWindow || typeof e.data !== 'string') return;
  let method: unknown, value: any;
  try { ({ method, value } = JSON.parse(e.data)); } catch { return; }
  if (!now.talks) {
    set({ talks: true });
    for (const name of ['play', 'pause', 'finish']) send('addEventListener', name);
    loud(from ? 0 : 1);
    send('isPaused'); // it can play already
    if (!now.loaded!.includes('/sets/')) send('getCurrentSound'); // in a set, this is the name of one track only
    if (wanted) { wanted = false; radio.press(); } else if (now.auto) expect();
  }
  if (method === 'play' || (method === 'isPaused' && value === false)) {
    clearTimeout(after); clearTimeout(silent);
    if (!started && from) ask();
    started = true;
    disarm();
    set({ playing: true, blocked: false, on: true }, !now.on);
  }
  if (method === 'getPosition' && from && typeof value === 'number') arrive(value);
  if (method === 'pause') { const on = document.hidden && now.on; set({ playing: false, on }, on !== now.on); } // a phone can pause the music when the page is not visible: that is not a choice of the visitor
  // A set goes on by itself. If nothing plays after a moment, the next mix comes.
  if (method === 'finish') { clearTimeout(after); after = window.setTimeout(() => { if (now.loaded && !now.playing) radio.next(); }, 1500); }
  if (method === 'getCurrentSound') {
    set({ by: line(value?.user?.username) });
    const at = now.list.findIndex((m) => m.page === now.loaded && own(m)), m = mine(now.loaded!, value?.title, value?.user?.username);
    if (at >= 0 && value && (m.title !== now.list[at].title || m.artist !== now.list[at].artist)) set({ list: now.list.map((old, i) => (i === at ? m : old)) }, true);
  }
});

/* On the next visit, the player loads by itself. A browser permits sound only after a click or a key, so the music waits for the first one. */
let begun = false, wanted = false, idle = false, armed = false; // `idle`: a player that the panel loaded, and that nobody started
const play = () => { disarm(); if (now.talks) radio.press(); else wanted = true; };
const first = (e: Event) => {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // for example the Escape key
  if ((e.target instanceof Element && e.target.closest('.radio, .mix-bar, .mix-line, .stop-mix')) || (e instanceof KeyboardEvent && e.key.toLowerCase() === 'm')) return; // these have their own work
  play();
};
const disarm = () => { armed = false; removeEventListener('pointerup', first, true); removeEventListener('keydown', first, true); };
const arm = () => { armed = true; addEventListener('pointerup', first, true); addEventListener('keydown', first, true); };

/** Puts the selected mix in the player. */
const load = (auto: boolean) => {
  disarm(); begun = true; wanted = false; idle = !auto;
  clearTimeout(after); clearTimeout(silent); calm(); started = false; tries = 0;
  from = now.list.find((m) => m.page === now.page)?.start ?? 0;
  set({ loaded: now.page, auto, talks: undefined, blocked: false, by: '', playing: false });
};
const stop = () => { calm(); disarm(); wanted = false; clearTimeout(waits); clearTimeout(after); clearTimeout(silent); set({ loaded: null, playing: false, talks: undefined, blocked: false }); };

export const radio = {
  /** Opens or closes the panel. Without a yes, it shows only the question. A player that nobody started goes away with the panel. */
  show(open: boolean) {
    set({ open, offer: false });
    if (open && now.cloud && !now.loaded) load(false);
    if (!open && now.loaded && now.talks && idle && !started) stop();
  },
  /** One time for each visit, when the car is there. A new visitor gets the question, and after a yes on an earlier visit the music comes back. */
  begin(line: boolean) {
    if (begun) return;
    begun = true;
    if (now.open || now.loaded) return;
    if (!now.asked) set({ offer: true, open: !line });
    else if (now.cloud && now.on) {
      if (navigator.userActivation?.hasBeenActive) load(true);
      else { load(false); idle = false; arm(); }
    }
  },
  /** Takes the question away without an answer. It comes again on the next visit. */
  later() { set({ offer: false }); },
  /** The M key: music on or off. */
  toggle() {
    if (!now.cloud) radio.show(!now.open);
    else if (!now.loaded) load(true);
    else if (armed) play();
    else if (!now.talks || now.blocked) radio.stop();
    else radio.press();
  },
  /** The button of our bar. Before the player answers, it remembers the press. */
  tap: () => play(),
  press() { idle = false; clearTimeout(silent); if (!now.playing) expect(); send(now.playing ? 'pause' : 'play'); },
  yes() { set({ cloud: true, asked: true, offer: false }, true); load(true); },
  no() { set({ asked: true, offer: false, open: false }, true); },
  /** The player goes away, and it does not come back by itself. The answer stays. */
  stop() { stop(); set({ on: false }, true); },
  turnOff() { stop(); set({ cloud: false, open: false }, true); },
  /** Selects a mix and plays it. The player waits a moment, so that quick clicks load only the last mix. */
  choose(page: string) {
    set({ page }, true);
    clearTimeout(waits); clearTimeout(after);
    waits = window.setTimeout(() => { if (now.cloud && now.loaded !== now.page) load(true); }, 400);
  },
  next() { const { list, page } = now; radio.choose(list[(list.findIndex((m) => m.page === page) + 1) % list.length].page); },
  volume(volume: number) { clearInterval(fades); set({ volume }, true); loud(); },
  /** Gives a message if the address is not good. */
  add(text: string): string | null {
    const page = clean(text);
    if (!page) return /^\s*(https?:\/\/)?on\.soundcloud\.com\//i.test(text) ? 'This is a short link. Open it, and then copy the address of the page.' : 'This address does not work here. Copy the address of one mix, such as https://soundcloud.com/name/mix';
    if (now.list.some((m) => same(m.page, page))) return 'This mix is on the radio already.';
    if (now.list.length >= mixes.length + MOST) return `You can add ${MOST} mixes. Remove one of yours first.`;
    set({ list: [...now.list, mine(page)] });
    radio.choose(page);
    return null;
  },
  /** Takes a mix of the visitor away. The one before it comes, but it does not play by itself. */
  remove(page: string) {
    const at = now.list.findIndex((m) => m.page === page);
    if (at < mixes.length) return;
    clearTimeout(waits);
    set({ list: now.list.filter((m) => m.page !== page), page: now.list[at - 1].page }, true);
    load(false);
  },
  /** React gives the iframe here. */
  frame(e: HTMLIFrameElement | null) {
    frame = e;
    if (e) { const mix = now.loaded; window.setTimeout(() => { if (now.loaded === mix && now.talks === undefined) set({ talks: false }); }, 10000); }
  },
};
