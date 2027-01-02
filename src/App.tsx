import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { badge } from './badge';
import { at, cars } from './cars';
import { terms, type Paint } from './data/cars';
import { own } from './paint';
import { Pace } from './pace';
import { Update } from './Update';
import { Radio } from './Radio';
import { preload } from './memory';
import { Studio } from './Studio';
import { Controls } from './Controls';
import { Looks, Menu } from './Menu';
import { AllCars } from './AllCars';
import { collection, mine, useMine } from './mine';
import { tours, type Tour } from './tours';
import { Credit } from './Credit';
import { Title, preloadBadge } from './Title';
import { Search } from './Search';
import { canFull, toggleFull, useFull } from './full';
import { arrived, leaveRoom, pictureOf, toRoom } from './flight';
import { FIRST, looks, type Look } from './looks/looks';
import type { Animation } from './play/animations';
import { open } from './opening';
import { start, wins, type Game, type Pair } from './duel/game';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const asked = new URLSearchParams(location.search).get('look');
const Debug = new URLSearchParams(location.search).has('debug') ? lazy(() => import('./Debug')) : null;
const DuelRoom = lazy(() => import('./duel/DuelRoom').then((m) => ({ default: m.DuelRoom }))), Duel = lazy(() => import('./duel/Duel').then((m) => ({ default: m.Duel })));
const DUEL = '#duel'; // the address of the duel
const DEFAULTS = ['alfa-romeo-33-stradale', 'porsche-911-turbo-930']; // the first car. The open source code does not have the Alfa Romeo, so it starts with the Porsche.
type Page = 'all' | 'about' | Tour | null; // the page that covers the room
type Edit = 'all' | 'page' | null; // the visitor changes an own collection. The value is the page before, for the Back button
/** The address has the place: #porsche-959 (a car), #rally-winners/porsche-959 (a car in a collection), #rally-winners (the page of the collection), #all or #about.
 * A collection of a visitor is in the address with its name and its cars: src/mine.ts. The history also has its `id`, because the name and the cars can change. */
const place = (i: number, set: Tour | null) => `#${set ? `${set.slug}/` : ''}${cars[i].slug}`;
const fromAddress = (): { index: number; page: Page; edit: Edit; set: Tour | null } => {
  const [a, ...more] = location.hash.slice(1).split('/'), own = a === 'collection', id: string | undefined = own ? history.state?.id : undefined, last = own ? more[2] : more[0];
  const tour = id ? mine.tour(id) : own ? collection(more[0], more[1]) : tours.find((t) => t.slug === a) ?? null, gone = !!id && !tour; // the visitor deleted this collection
  const i = at.get(tour || own ? last : a) ?? -1, start = tour?.cars[0] ?? at.get(DEFAULTS.find((slug) => at.has(slug))!)!;
  const page = a === 'all' || a === 'about' ? a : i >= 0 ? null : gone ? 'all' : tour, set = tour?.cars.includes(i) ? tour : null;
  const edit = page && typeof page === 'object' && page.id ? history.state?.edit ?? (page.cars.length ? null : 'all') : null;
  if (tour?.id || gone) history.replaceState({ ...history.state, id: gone ? undefined : tour!.id, edit: edit ?? undefined }, '', page ? `#${typeof page === 'object' ? page.slug : page}` : place(i, set)); // the collection can have a new name
  return { index: i >= 0 ? i : start, page, edit, set };
};
const first = fromAddress();

/** style.css knows the layouts. On phones, the controls go away when you turn the car. */
const phone = () => getComputedStyle(document.documentElement).getPropertyValue('--phone').trim() === '1';

export function App() {
  const [index, setIndex] = useState(first.index);
  const [chosen, setChosen] = useState<Record<string, Paint>>(own.worn); // each car keeps its paint
  const [turning, setTurning] = useState(!reduced);
  const [details, setDetails] = useState(false); // phone only: on a large screen the details are always open
  const [menu, setMenu] = useState(false); // phone only
  const [bare, setBare] = useState(false); // only the car, without the interface
  const [look, setLook] = useState<Look>(looks.find((l) => l.id === asked)?.id ?? FIRST);
  const [drawn, setDrawn] = useState(look), sharp = drawn === 'studio' || drawn === 'tv'; // the look that the room shows now. The other looks are soft and have grain, so 1.5 pixels for each point look the same as 2
  const [animation, setAnimation] = useState<Animation | null>(null), [last, setLast] = useState<Animation>('slow'), [tour, setTour] = useState(false);
  const [set, setSet] = useState(first.set), [touring, setTouring] = useState(false); // the collection that the room shows, and its tour
  const [now, setPage] = useState(first.page), [edit, setEdit] = useState(first.edit); useMine();
  const page = (typeof now === 'object' && mine.tour(now?.id)) || now; // a collection of the visitor can change while its page is open
  const [leaving, setLeaving] = useState(false); // each page has its own step in the history, so that the Back button of a phone closes it
  const [news, setNews] = useState<Look | null>(null); // the name of a new look, for a moment, when the controls are hidden
  useEffect(() => setNews(null), [bare]);
  useEffect(() => { if (bare || now) setMenu(false); }, [bare, now]);
  const [awake, setAwake] = useState(true); // while an animation plays, the button goes away when the pointer rests
  const pressed = useRef({ x: 0, y: 0 });
  const [here, setHere] = useState(''); // the car that is in the room
  const [game, setGame] = useState<Game | null>(() => (location.hash === DUEL ? start(cars) : null)), [met, setMet] = useState<Pair | null>(null); // the duel, and the two cars that are in the room
  const [seen, setSeen] = useState(false), haunt = useCallback(() => setSeen(true), []); // the room shows the ghost of the first car
  useEffect(() => { if (here || page || met || seen) open(); }); // the logo goes away
  const car = cars[index], license = terms(car.credit.license), sign = badge(car.slug);
  const paint = chosen[car.slug] ?? car.paints[0];

  const go = useCallback((i: number) => {
    const next = (i + cars.length) % cars.length;
    history.replaceState(history.state, '', place(next, set));
    setIndex(next);
  }, [set]);

  const see = useCallback((l: Look) => { setLook(l); setNews(l); history.replaceState(history.state, '', `${location.pathname}${[l !== FIRST && `look=${l}`, Debug && 'debug'].filter(Boolean).join('&').replace(/^(?=.)/, '?')}${location.hash}`); }, []);
  const play = useCallback((a: Animation, whole = false) => { setLast(a); setAnimation(a); setTouring(whole); setBare(true); setDetails(false); }, []);
  const stop = useCallback(() => { setAnimation(null); setTouring(false); setBare(false); }, []);
  /** The car before or after this one. In a collection, it is the next car of the collection. */
  const beside = useCallback((step: 1 | -1) => {
    const at = set ? set.cars.indexOf(index) : -1;
    return set && at >= 0 ? set.cars[(at + step + set.cars.length) % set.cars.length] : (index + step + cars.length) % cars.length;
  }, [index, set]);
  const next = useCallback(() => go(beside(1)), [go, beside]);

  /* The pages above the room. In the history, `up` is the number of pages above the room, and `page` is true if the room came from the page of its collection. */
  const full = useFull(), gone = useRef(0), [ask, setAsk] = useState<string | null>(null); // the words for the search of the page "All cars"
  const openPage = useCallback((to: NonNullable<Page>, up: number) => {
    if (!page) leaveRoom(car.slug);
    const own = (typeof to === 'object' && mine.tour(to.id)) || to, empty = typeof own === 'object' && !own.cars.length; // the room can have an old copy
    history.pushState({ up, id: typeof own === 'object' ? own.id : undefined, edit: empty ? 'all' : undefined }, '', `#${typeof own === 'string' ? own : own.slug}`);
    clearTimeout(gone.current); setLeaving(false); setPage(own); setEdit(empty ? 'all' : null); setAsk(null);
  }, [page, car]);
  const openAll = useCallback((text: string | null = null) => { openPage('all', 1); setAsk(text); }, [openPage]);
  /** A car from the search. If it is not in the collection of the room, the room leaves the collection. */
  const choose = useCallback((i: number) => {
    if (!set || set.cars.includes(i)) return go(i);
    history.replaceState(null, '', place(i, null)); setSet(null); setIndex(i);
  }, [go, set]);
  const leave = useCallback(() => { setLeaving(true); clearTimeout(gone.current); gone.current = window.setTimeout(() => { setPage(null); setEdit(null); setLeaving(false); }, reduced ? 0 : 360); }, []);
  const closePage = useCallback(() => {
    if (history.state?.up) return history.go(-history.state.up);
    history.replaceState(null, '', place(index, null)); setSet(null); leave();
  }, [index, leave]);
  const pageBack = useCallback(() => {
    if (history.state?.up === 2) return history.back();
    history.replaceState({ up: history.state?.up }, '', '#all'); setPage('all'); setEdit(null);
  }, []);

  /* The duel has its own step in the history, so that the Back button leaves it. */
  const startDuel = useCallback(() => { history.pushState({ duel: true }, '', DUEL); setMet(null); setGame(start(cars)); }, []);
  const leaveDuel = useCallback(() => { if (history.state?.duel) return history.back(); history.replaceState(null, '', place(index, null)); setSet(null); setGame(null); }, [index]);
  const leaveFor = useCallback((i: number) => { history.replaceState(null, '', place(i, null)); setSet(null); setIndex(i); setGame(null); }, []);

  /* The collections of the visitor. */
  const change = useCallback((to: Tour) => {
    const before = typeof page === 'object' ? 'page' : 'all', up = history.state?.up;
    history.pushState({ up: up ? up + 1 : 0, id: to.id, edit: before }, '', `#${to.slug}`); setPage(to); setEdit(before);
  }, [page]);
  /** A collection that is empty or deleted has no page, so Back goes over it. */
  const editBack = useCallback((over = typeof page !== 'object' || !page?.cars.length) => { if (edit === 'page') history.go(over && history.state?.up === 3 ? -2 : -1); else pageBack(); }, [edit, page, pageBack]);
  const editDone = useCallback(() => {
    if (edit === 'page' || typeof page !== 'object' || !page?.cars.length) return editBack();
    history.replaceState({ ...history.state, edit: undefined }, '', `#${page.slug}`); setEdit(null);
  }, [edit, page, editBack]);
  const remove = useCallback(() => {
    if (typeof page === 'object' && page?.id) mine.drop(page.id);
    editBack(true);
  }, [page, editBack]);
  const keep = useCallback((to: Tour) => {
    const own = mine.tour(mine.keep(to).id)!;
    history.replaceState({ ...history.state, id: own.id }, '', `#${own.slug}`); setPage(own);
    return own.id!;
  }, []);
  useEffect(() => { if (!edit) mine.tidy(); }, [edit]);
  const enter = useCallback((i: number, to: Tour | null, from: HTMLElement | null) => {
    if (to) history.pushState({ page: typeof page === 'object', id: to.id }, '', place(i, to)); else history.replaceState(null, '', place(i, null)); // Back goes to the car before
    toRoom(from, cars[i].slug, here);
    setIndex(i); setSet(to); leave();
  }, [page, here, leave]);
  useEffect(() => { if (here === car.slug) arrived(); }, [here, car]);
  useEffect(() => {
    if (!animation) return;
    let timer = 0, lock: WakeLockSentinel | undefined, over = false;
    const wake = () => { setAwake(true); clearTimeout(timer); timer = window.setTimeout(() => setAwake(false), 2200); };
    wake();
    addEventListener('pointermove', wake); addEventListener('keydown', wake);
    navigator.wakeLock?.request('screen').then((l) => { if (over) l.release(); else lock = l; }).catch(() => {}); // the screen must not go off during a tour
    return () => { over = true; clearTimeout(timer); setAwake(true); lock?.release(); removeEventListener('pointermove', wake); removeEventListener('keydown', wake); };
  }, [animation]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement || page || game || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowRight') go(beside(1));
      if (e.key === 'ArrowLeft') go(beside(-1));
      if (e.key === '/' && !e.repeat) { e.preventDefault(); openAll(''); } // on a large screen, Search takes this key
      if (e.key.toLowerCase() === 'h' && !e.repeat) setBare((b) => !b);
      if (e.key.toLowerCase() === 'f' && !e.repeat && canFull) toggleFull();
      if (e.key === 'Escape') stop();
      if (e.key.toLowerCase() === 'l' && !e.repeat) see(looks[(looks.findIndex((x) => x.id === look) + 1) % looks.length].id);
      if (e.key.toLowerCase() === 'p' && !e.repeat) { if (animation) stop(); else play(last); }
    };
    const address = () => {
      if (location.hash === DUEL) { stop(); setPage(null); setEdit(null); setLeaving(false); setMet(null); return setGame(start(cars)); }
      setGame(null);
      const to = fromAddress();
      if (to.page) { if (!page) { stop(); leaveRoom(car.slug); } clearTimeout(gone.current); setLeaving(false); setPage(to.page); setEdit(to.edit); return; }
      if (page) { toRoom(pictureOf(cars[to.index].slug), cars[to.index].slug, here); leave(); }
      setIndex(to.index); setSet(to.set);
    };
    addEventListener('keydown', key);
    addEventListener('popstate', address); // also for a new name after # in the address
    return () => { removeEventListener('keydown', key); removeEventListener('popstate', address); };
  }, [go, beside, look, see, animation, last, play, stop, page, car, here, leave, openAll, game]);

  useEffect(() => { // the cars of the next round
    const next = game && met === game.pairs[game.round] && game.pairs[game.round + 1];
    if (next) for (const c of next) { preload(c.slug); preloadBadge(at.get(c.slug)!); }
  }, [game, met]);
  useEffect(() => {
    if (here !== car.slug || game) return; // the car comes alone, then its neighbors
    for (const i of [beside(1), beside(-1)]) { preload(cars[i].slug); preloadBadge(i); }
  }, [car, beside, here, game]);

  // The name of the site is first, for bookmarks. The first car has no name until a person selects a car.
  const above = leaving ? null : page;
  useEffect(() => {
    document.title = `Legends Evolution: ${above === 'about' ? 'About' : above === 'all' ? 'All cars' : above ? above.name : game ? 'Duel' : location.hash ? `${car.make} ${car.model}` : 'the history of cars in 3D'}`;
  }, [car, above, !!game]); // eslint-disable-line

  return (
    <>
      {/* A click on the stage brings the interface back. During an animation, a second click hides it again. A drag only turns the camera. */}
      <div className={awake ? 'stage' : 'stage resting'} data-look={game ? 'night' : look} onPointerDown={(e) => { pressed.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { if (!bare && !game && e.buttons && Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) > 10 && phone() && !document.querySelector('.mixer')) setBare(true); }}
        onClick={(e) => { if (Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) < 6 && !game) setBare((b) => animation !== null && !b); }}>
        <Canvas frameloop="never" shadows="percentage" dpr={[1, sharp && !game ? 2 : 1.5]} camera={{ fov: 17, near: 0.5, far: 90, position: [7.6, 1.75, 13] }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}>
          <color attach="background" args={['#0b0c0e']} />
          {game ? <Suspense fallback={null}><DuelRoom pair={game.pairs[game.round]} after={game.pairs[game.round + 1]} loser={game.told ? (wins(game.pairs[game.round], game.picks[game.round]) ? 1 : 0) : null} instant={reduced} onReady={setMet} /></Suspense>
            : <Studio car={car} paint={paint} turning={turning} instant={reduced} bare={bare} details={details || menu} look={look} animation={animation} onNext={animation && (tour || touring) ? next : undefined} onArrive={setHere} onGhost={haunt} onSet={setDrawn} />}
          <Pace page={!!page && !!here && !leaving && !game} turning={turning} />
          {Debug && <Suspense fallback={null}><Debug look={look} slug={here} /></Suspense>}
        </Canvas>
      </div>
      <Update />

      {page && <AllCars page={page} edit={edit} index={index} leaving={leaving} ask={ask} onSelect={enter} onPage={(t) => openPage(t, history.state?.up ? history.state.up + 1 : 0)} onBack={() => (edit ? editBack() : pageBack())} onClose={closePage} onEdit={change} onDone={editDone} onDelete={remove} onKeep={keep} onTour={(t) => { enter(t.cars[0], t, null); play(last, true); }} />}

      {game && <Suspense fallback={null}><Duel game={game} ready={met === game.pairs[game.round]} instant={reduced} onGame={setGame} onLeave={leaveDuel} onCar={leaveFor} /></Suspense>}
      {!game && <><div className={`ui${set ? ' in' : ''}${bare ? ' bare' : ''}`} inert={bare}>
        <header className="top">
          <button type="button" className="mark" title="About Legends Evolution" onClick={() => openPage('about', 1)}><img src={`${import.meta.env.BASE_URL}logo.webp`} alt="About Legends Evolution" width="172" height="64" /></button>
          {/* On phones, in the details. On a large screen, Credit shows this next to the name of the car. */}
          <p className="credit">3D model: <a href={car.credit.url} target="_blank" rel="noopener">{car.credit.author}</a>, <a href={license.url} target="_blank" rel="noopener">{license.name}</a>, modified{sign && <span>{sign.other ? 'Badge of a different car' : 'Badge'}: {sign.photo ? <>photo by <a href={sign.photo.url} target="_blank" rel="noopener">{sign.photo.author}</a>, <a href={sign.photo.terms} target="_blank" rel="noopener">{sign.photo.license}</a>, cut out</> : 'our 3D model, made from photos'}</span>}</p>
        </header>
        <Search hidden={bare || !!page} onSelect={choose} onAll={openAll} />

        {here && here !== car.slug && <p className="loading" role="status" aria-label="The car is loading" />}

        <main key={car.slug} className={details ? 'details' : undefined}>
          <Title car={car} onAsk={openAll}>
            <button type="button" className="more" aria-expanded={details} onClick={() => setDetails((d) => !d)}>{details ? 'Close' : 'Details'}</button><Credit car={car} />
          </Title>
          <dl className="specs">
            {car.specs.map(([label, value, unit]) => (
              <div key={label}><dt>{label}</dt><dd>{value}{unit && <small> {unit}</small>}</dd></div>
            ))}
          </dl>
        </main>

        {/* On phones, the menu has the looks and the full screen. */}
        <Looks name="look" look={look} onLook={see} />
        {canFull && <button type="button" className="full-screen" aria-label={full ? 'Leave the full screen' : 'Full screen'} aria-keyshortcuts="F" title={`${full ? 'Leave the full screen' : 'Full screen'} (F)`} onClick={toggleFull}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={full ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} /></svg></button>}

        <Controls index={index} set={set} paint={paint} turning={turning} instant={reduced} onSelect={go} onPrevious={() => go(beside(-1))} onNext={next} onAll={() => openAll()}
          onPage={() => { if (history.state?.page) history.back(); else if (set) openPage(set, 1); }} onLeave={() => { history.replaceState(null, '', place(index, null)); setSet(null); }}
          onPaint={(p) => { own.wear(car.slug, p); setChosen((c) => ({ ...c, [car.slug]: p })); }} onTurn={() => setTurning((t) => !t)}
          animation={animation} last={last} tour={tour} onPlay={play} onStop={stop} onTour={setTour} onDuel={startDuel} />
        <Menu open={menu} onOpen={(o) => { setMenu(o); if (o) setDetails(false); }} look={look} onLook={see} turning={turning} onTurn={() => setTurning((t) => !t)} set={set} last={last} tour={tour} onPlay={play} onTour={setTour} onDuel={startDuel} onAbout={() => openPage('about', 1)} />
      </div>
      {bare && <p className="caption" key={car.slug} role="status"><span>{car.year}</span>{car.make} {car.model}{set && <small>{set.name}, {set.cars.indexOf(index) + 1} of {set.cars.length}</small>}</p>}
      {bare && news && <p className="look-name" key={news} role="status">{looks.find((l) => l.id === news)!.name}</p>}
      <button type="button" className="key hide" aria-label={bare ? 'Show the controls' : 'Hide the controls'} aria-keyshortcuts="H" title={`${bare ? 'Show' : 'Hide'} the controls (H)`} onClick={() => setBare((b) => !b)}
        onPointerDown={(e) => { pressed.current = { x: e.clientX, y: e.clientY }; }} onPointerMove={(e) => { if (bare && e.buttons && pressed.current.y - e.clientY > 16 && phone()) setBare(false); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={`M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12zM9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0${bare ? '' : 'M4 20L20 4'}`} /></svg><span className="tag">{bare ? 'Show' : 'Hide'}</span>
        {/* On phones, this is at the edge, above the line of decades. */}
        <span className="edge"><i>{car.year}</i><b>{car.make} {car.model}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg></span>
      </button></>}
      <Radio bare={bare || !!game} page={page && (page === 'all' ? page : 'other')} ready={!!here || !!page} phone={phone} />
    </>
  );
}
