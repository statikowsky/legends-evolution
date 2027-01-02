// The page where a visitor changes a collection: its name, its cars and their order. Each change is saved immediately.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Press } from 'react';
import { cars } from './cars';
import { find } from './find';
import { small } from './flight';
import { count, Icon } from './icons';
import { LONG, mine } from './mine';
import type { Tour } from './tours';

const everyone = cars.map((_, i) => i);
const label = (i: number) => `${cars[i].make} ${cars[i].model}`;
type Drag = { slug: string; x: number; y: number; dx: number; dy: number };

type Props = { set: Tour; /** The name of the page before this one. */ before: string; onBack: () => void; onDone: () => void; onDelete: () => void; onClose: () => void };

export function EditPage({ set, before, onBack, onDone, onDelete, onClose }: Props) {
  const id = set.id!, fixed = mine.favorites(id), [name, setName] = useState(set.name), [text, setText] = useState(''), [sure, setSure] = useState(false), [told, setTold] = useState('');
  const grid = useRef<HTMLOListElement>(null!), adds = useRef<HTMLElement>(null!), input = useRef<HTMLInputElement>(null!);
  const scroller = () => grid.current.closest<HTMLElement>('.theme')!;

  /* ---- The order of the cars. `places` has the place of each picture before the last change, so that the pictures move softly ---- */
  const drag = useRef<Drag | null>(null), press = useRef<{ x: number; y: number; timer: number; tile: HTMLElement; touch: boolean } | null>(null), places = useRef(new Map<string, { x: number; y: number }>()), focus = useRef('');
  const [held, setHeld] = useState<string | null>(null);
  const tiles = () => [...grid.current.querySelectorAll<HTMLElement>('[data-car]')];
  /** The lifted picture stays below the pointer. */
  const follow = () => {
    const d = drag.current, tile = d && tiles().find((t) => t.dataset.car === d.slug);
    if (!d || !tile) return;
    const g = grid.current.getBoundingClientRect();
    tile.style.translate = `${d.x - d.dx - g.x - tile.offsetLeft}px ${d.y - d.dy - g.y - tile.offsetTop}px`;
  };
  /** The lifted picture takes the place that is the nearest to it. */
  const settle = () => {
    const d = drag.current;
    if (!d) return;
    const g = grid.current.getBoundingClientRect(), all = tiles(), far = all.map((t) => Math.hypot(d.x - d.dx - g.x - t.offsetLeft, d.y - d.dy - g.y - t.offsetTop)), to = far.indexOf(Math.min(...far));
    if (all[to] && all[to].dataset.car !== d.slug) mine.move(id, d.slug, to);
    follow();
  };
  const lift = (tile: HTMLElement, x: number, y: number, pointer: number) => {
    const r = tile.getBoundingClientRect();
    drag.current = { slug: tile.dataset.car!, x, y, dx: x - r.x, dy: y - r.y };
    try { grid.current.setPointerCapture(pointer); } catch { /* the finger is gone */ }
    setHeld(tile.dataset.car!);
  };
  const down = (e: Press) => {
    const on = e.target as HTMLElement, tile = on.closest<HTMLElement>('[data-car]');
    if (!tile || e.button || on.closest('.cross-key')) return;
    const { clientX: x, clientY: y, pointerId } = e, touch = e.pointerType !== 'mouse';
    clearTimeout(press.current?.timer);
    // A finger scrolls the page, so it lifts the picture with the handle at once, or with a long touch.
    if (touch && on.closest('.grip-key')) return lift(tile, x, y, pointerId);
    press.current = { x, y, tile, touch, timer: touch ? window.setTimeout(() => { press.current = null; lift(tile, x, y, pointerId); navigator.vibrate?.(12); }, 320) : 0 };
  };
  const move = (e: Press) => {
    const p = press.current, d = drag.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) { clearTimeout(p.timer); press.current = null; if (!p.touch) lift(p.tile, p.x, p.y, e.pointerId); }
    if (d) { d.x = e.clientX; d.y = e.clientY; settle(); }
  };
  const up = () => {
    clearTimeout(press.current?.timer); press.current = null;
    const d = drag.current, tile = d && tiles().find((t) => t.dataset.car === d.slug);
    drag.current = null; setHeld(null);
    if (!d || !tile) return;
    const from = tile.style.translate;
    tile.style.translate = '';
    tile.animate({ translate: [from, '0px 0px'] }, { duration: 180, easing: 'ease-out' });
    setTold(`${label(set.cars[tiles().indexOf(tile)])} is number ${tiles().indexOf(tile) + 1} of ${set.cars.length}.`);
  };
  useEffect(() => { // while a picture is lifted, a finger must not scroll the page
    const g = grid.current, still = (e: Event) => { if (drag.current) e.preventDefault(); };
    g.addEventListener('touchmove', still, { passive: false });
    return () => g.removeEventListener('touchmove', still);
  }, []);
  useEffect(() => { // near the top and the bottom of the screen, the page scrolls
    if (!held) return;
    let frame = requestAnimationFrame(function tick() {
      const d = drag.current, s = scroller(), edge = 90, by = !d ? 0 : d.y < edge ? d.y - edge : d.y > innerHeight - edge ? d.y - innerHeight + edge : 0;
      if (by) { const was = s.scrollTop; s.scrollTop += by * 0.16; if (s.scrollTop !== was) settle(); }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [held]); // eslint-disable-line
  useLayoutEffect(() => {
    const next = new Map<string, { x: number; y: number }>();
    for (const t of tiles()) {
      const slug = t.dataset.car!, was = places.current.get(slug), x = t.offsetLeft, y = t.offsetTop;
      next.set(slug, { x, y });
      if (was && (was.x !== x || was.y !== y) && slug !== drag.current?.slug && !matchMedia('(prefers-reduced-motion: reduce)').matches) t.animate({ transform: [`translate(${was.x - x}px, ${was.y - y}px)`, 'none'] }, { duration: 200, easing: 'ease-out' });
      if (slug === focus.current) { t.querySelector<HTMLElement>('.grip-key')!.focus(); focus.current = ''; }
    }
    places.current = next;
    follow();
  }, [set.cars]); // eslint-disable-line
  const keys = (e: KeyboardEvent, i: number, k: number) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], to = k + (step ?? 0);
    if (!step) return;
    e.preventDefault();
    if (to < 0 || to >= set.cars.length) return;
    focus.current = cars[i].slug; mine.move(id, cars[i].slug, to); setTold(`${label(i)} is number ${to + 1} of ${set.cars.length}.`);
  };

  /* ---- Add cars. The list is below the collection, and it must not jump when the collection gets a new row ---- */
  const top = useRef<number | null>(null);
  const toggle = (i: number) => { top.current = adds.current.getBoundingClientRect().top; mine.toggle(cars[i].slug, id); };
  useLayoutEffect(() => { if (top.current !== null) { scroller().scrollTop += adds.current.getBoundingClientRect().top - top.current; top.current = null; } }, [set.cars]); // eslint-disable-line
  const { found } = find(text), list = text.trim() ? found : everyone;

  return (
    <>
      <div className="over">
        <button type="button" className="back" onClick={onBack}><Icon name="back" /><span>{before}</span></button>
        <button type="button" className="shut" aria-label="Close" onClick={onClose}><Icon name="cross" /></button>
      </div>
      <div className="edit">
      <div className="edit-top">
        <h2 id="all" tabIndex={-1} className={fixed ? undefined : 'hush'}>{fixed ? set.name : `Change the collection ${set.name}`}</h2>
        {!fixed && <input className="edit-name" value={name} maxLength={LONG} aria-label="Name of the collection" autoComplete="off" spellCheck={false} enterKeyHint="done"
          onChange={(e) => { setName(e.target.value); mine.name(id, e.target.value); }} onFocus={(e) => e.target.select()} onBlur={() => setName(set.name)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />}
        <button type="button" className="pill full" onClick={onDone}><Icon name="check" />Done</button>
        {!fixed && (sure
          ? <p className="sure" role="group" aria-label="Delete this collection?"><span>Delete it?</span><button type="button" autoFocus onClick={onDelete}>Delete</button><button type="button" onClick={() => setSure(false)}>Keep it</button></p>
          : <button type="button" className="delete" onClick={() => setSure(true)}>Delete this collection</button>)}
      </div>
      <p className="hint">{set.cars.length ? 'Drag the cars into your order. The first car gives the large picture.' : 'There are no cars here. Select them in the list below.'}</p>
      <ol className={held ? 'tiles moving' : 'tiles'} ref={grid} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => { if (drag.current || press.current?.touch) e.preventDefault(); }}>
        {set.cars.map((i, k) => (
          <li key={cars[i].slug} data-car={cars[i].slug} className={held === cars[i].slug ? 'lifted' : undefined}>
            <img src={small(cars[i].slug)} alt="" width="480" height="270" draggable={false} />
            <button type="button" className="grip-key" aria-label={`${label(i)}, number ${k + 1} of ${set.cars.length}. Move it with the arrow keys`} onKeyDown={(e) => keys(e, i, k)}><span><Icon name="grip" />{k + 1}</span></button>
            <button type="button" className="cross-key" aria-label={`Remove ${label(i)}`} title="Remove" onClick={() => { mine.toggle(cars[i].slug, id); setTold(`${label(i)} is removed.`); }}><span><Icon name="cross" /></span></button>
            <b>{cars[i].model}</b><small>{cars[i].year} {cars[i].make}</small>
          </li>
        ))}
        <li className="plus"><button type="button" onClick={() => { adds.current.scrollIntoView({ behavior: 'smooth' }); if (matchMedia('(pointer: fine)').matches) input.current.focus({ preventScroll: true }); }}><span><Icon name="plus" /></span>Add a car</button></li>
      </ol>
      <section className="adds" ref={adds}>
        <h3>Add cars</h3>
        <label className="search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.3 15.3L20.5 20.5" /></svg><input ref={input} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, year or country" aria-label="Find a car to add" autoComplete="off" spellCheck={false} enterKeyHint="search" /></label>
        <div className="grid">
          {list.map((i) => { const on = set.cars.includes(i); return (
            <button key={i} type="button" className="pick" aria-pressed={on} onClick={() => toggle(i)}><img src={small(cars[i].slug)} alt="" width="480" height="270" loading="lazy" draggable={false} /><span>{cars[i].model}</span><span>{cars[i].year} {cars[i].make}</span><i className="tick"><Icon name={on ? 'check' : 'plus'} /></i></button>
          ); })}
        </div>
        {!list.length && <p className="hint" role="status">No car agrees with “{text.trim()}”. Try a maker, a year or a country.</p>}
      </section>
      <p className="hush" role="status">{told || count(set.cars.length)}</p>
      </div>
    </>
  );
}
