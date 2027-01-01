import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { cars } from './cars';
import type { Paint } from './data/cars';
import { decades, names, pieces, places, steps, useFilm } from './film';
import { animations, type Animation } from './play/animations';

const label = (i: number) => `${cars[i].year} ${cars[i].make} ${cars[i].model}`;

function Key({ name, icon, on, open, as, onClick }: { name: string; icon: string; on?: boolean; open?: boolean; as: string; onClick: () => void }) {
  return <button type="button" className={`key ${as}`} aria-pressed={on} aria-expanded={open} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><span className="tag">{name}</span></button>;
}

type Props = {
  index: number; paint: Paint; turning: boolean; instant: boolean;
  onSelect: (index: number) => void; onPaint: (paint: Paint) => void; onTurn: () => void;
  animation: Animation | null; last: Animation; tour: boolean; onPlay: (animation: Animation) => void; onStop: () => void; onTour: (tour: boolean) => void;
};

/** Opens the list of animations. While one of them plays, the button stops it. */
function PlayMenu({ animation, last, tour, onPlay, onStop, onTour }: Pick<Props, 'animation' | 'last' | 'tour' | 'onPlay' | 'onStop' | 'onTour'>) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null!);
  useEffect(() => {
    if (!open) return;
    box.current.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    const outside = (e: Event) => { if (!box.current.contains(e.target as Node)) setOpen(false); };
    addEventListener('pointerdown', outside, true);
    return () => removeEventListener('pointerdown', outside, true);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    const items = [...box.current.querySelectorAll<HTMLElement>('.menu button, .menu input')], i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); e.preventDefault(); }
    if (e.key === 'Escape') { setOpen(false); box.current.querySelector<HTMLElement>('.play')?.focus(); e.nativeEvent.stopPropagation(); }
  };
  return (
    <div className="player" ref={box} onKeyDown={keys} onBlur={(e) => { if (e.relatedTarget && !box.current.contains(e.relatedTarget)) setOpen(false); }}>
      <Key as="play" name={animation ? 'Stop' : 'Play'} icon={animation ? 'M7 7h10v10H7z' : 'M8 5.5l10.5 6.5L8 18.5z'} on={animation ? true : undefined} open={animation ? undefined : open} onClick={() => (animation ? onStop() : setOpen((o) => !o))} />
      {open && !animation && (
        <div className="menu" role="group" aria-label="Animations">
          {animations.map((a) => <button key={a.id} type="button" aria-current={a.id === last || undefined} onClick={() => { setOpen(false); onPlay(a.id); }}>{a.name}</button>)}
          <label><input type="checkbox" role="switch" checked={tour} onChange={(e) => onTour(e.target.checked)} /><i />Tour of all cars</label>
        </div>
      )}
    </div>
  );
}

/** Paints, timeline and buttons. The row of car pictures opens above them when the pointer or the focus is on the timeline. */
export function Controls({ index, paint, turning, instant, onSelect, onPaint, onTurn, animation, last, tour, onPlay, onStop, onTour }: Props) {
  const { film, near } = useFilm(index, onSelect, instant);

  // The row also opens for a short time after a car change or a touch, so that people find it.
  const [hover, setHover] = useState(false), [focus, setFocus] = useState(false), [brief, setBrief] = useState(true), [drag, setDrag] = useState(false);
  const leaving = useRef(0), closing = useRef(0);
  const wake = useCallback(() => { setBrief(true); clearTimeout(closing.current); closing.current = window.setTimeout(() => setBrief(false), 2600); }, []);
  useEffect(() => { wake(); return () => clearTimeout(closing.current); }, [index, wake]);
  const open = hover || focus || brief || drag;
  const opens = {
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(leaving.current); setHover(true); } },
    onPointerLeave: () => { clearTimeout(leaving.current); leaving.current = window.setTimeout(() => setHover(false), 350); },
    onFocus: (e: FocusEvent) => setFocus(e.target.matches(':focus-visible')),
    onBlur: () => setFocus(false),
  };

  const belt = useRef<HTMLDivElement>(null!), line = useRef<HTMLDivElement>(null!), cap = useRef<HTMLDivElement>(null!), mark = useRef<HTMLDivElement>(null!);
  const pitch = () => { const [a, b] = belt.current.children as unknown as HTMLElement[]; return b ? b.offsetLeft - a.offsetLeft : a.offsetWidth; };
  useEffect(() => {
    const stop = film.follow(() => {
      belt.current.style.transform = `translateX(${-(film.pos * pitch() + (belt.current.children[0] as HTMLElement).offsetWidth / 2)}px)`;
      cap.current.style.left = `${film.on(places) * 100}%`;
      mark.current.style.left = `${film.on(steps) * 100}%`;
    });
    const resized = new ResizeObserver(film.emit);
    resized.observe(belt.current);
    return () => { stop(); resized.disconnect(); };
  }, [film]);

  // Pictures: grab and throw. Less than 6 pixels is a click, not a drag.
  const grab = useRef({ on: false, moved: false, x: 0, pos: 0, pitch: 1, lastX: 0, at: 0, speed: 0 });
  const rowDown = (e: PointerEvent) => { if (!e.button) grab.current = { on: true, moved: false, x: e.clientX, pos: film.pos, pitch: pitch(), lastX: e.clientX, at: e.timeStamp, speed: 0 }; };
  const rowMove = (e: PointerEvent) => {
    const g = grab.current;
    if (!g.on || (!g.moved && Math.abs(e.clientX - g.x) < 6)) return;
    if (!g.moved) { g.moved = true; e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); }
    g.speed = g.speed * 0.6 + ((g.lastX - e.clientX) / Math.max(1, e.timeStamp - g.at)) * 400;
    g.at = e.timeStamp; g.lastX = e.clientX;
    film.hold(g.pos + (g.x - e.clientX) / g.pitch);
  };
  const rowUp = (e: PointerEvent) => {
    const g = grab.current;
    if (!g.on) return;
    g.on = false;
    if (g.moved) { film.release(e.timeStamp - g.at > 90 ? 0 : g.speed / g.pitch); setDrag(false); wake(); }
  };

  // Timeline: press anywhere, or grab the cap.
  const sliding = useRef(false);
  const slide = (e: PointerEvent, scale = places, box: Element = line.current) => { const b = box.getBoundingClientRect(); film.hold(film.posAt(scale, (e.clientX - b.x) / b.width)); };
  const slideDown = (e: PointerEvent) => { if (e.button) return; sliding.current = true; e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); slide(e); };
  const slideUp = () => { if (!sliding.current) return; sliding.current = false; film.release(); setDrag(false); wake(); };
  // The left and right arrow keys work on the full page: see App.
  const slideKey = (e: KeyboardEvent) => { if (e.key === 'Home') onSelect(0); if (e.key === 'End') onSelect(cars.length - 1); };

  // Phones have the decades in place of the line: touch one to see its first car, or drag.
  const press = useRef({ on: false, moved: false, x: 0 });
  const pressMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p.on || (!p.moved && Math.abs(e.clientX - p.x) < 6)) return;
    if (!p.moved) { p.moved = true; e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); }
    slide(e, steps, e.currentTarget);
  };
  const pressUp = () => { const p = press.current; if (p.on && p.moved) { film.release(); setDrag(false); wake(); } p.on = false; };

  return (
    <>
      <div className={drag ? 'console dragging' : 'console'}>
        <fieldset className="paints">
          <legend className="tag">Paint: {paint.name} {paint.code}</legend>
          {cars[index].paints.map((p) => (
            <label key={p.name} style={{ '--c': p.color } as CSSProperties}>
              <input type="radio" name="paint" checked={p === paint} onChange={() => onPaint(p)} aria-label={p.name} />
            </label>
          ))}
        </fieldset>
        <div className="timeline" role="slider" tabIndex={0} aria-label="Car, by year" aria-valuemin={0} aria-valuemax={cars.length - 1} aria-valuenow={near} aria-valuetext={label(near)}
          {...opens} onKeyDown={slideKey} onPointerDown={slideDown} onPointerMove={(e) => sliding.current && slide(e)} onPointerUp={slideUp} onPointerCancel={slideUp}>
          <div className="line" ref={line}>
            {pieces.map((p) => <s key={p.from} className={p.jump ? 'jump' : undefined} style={{ left: `${p.from * 100}%`, width: `${(p.to - p.from) * 100}%` }} />)}
            {places.map((p, i) => <i key={cars[i].slug} style={{ left: `${p * 100}%` }} />)}
            <div className="cap" ref={cap} />
          </div>
          <div className="years">{names.map((d) => <span key={d.name} className="tag" style={{ left: `${d.place * 100}%` }}>{d.name}</span>)}</div>
        </div>
        <div className="decades" role="group" aria-label="Years" {...opens}
          onPointerDown={(e) => { if (!e.button) press.current = { on: true, moved: false, x: e.clientX }; }} onPointerMove={pressMove} onPointerUp={pressUp} onPointerCancel={pressUp}>
          {decades.map((d) => (
            <button key={d.from} type="button" aria-label={d.name} aria-current={(near >= d.from && near <= d.to) || undefined}
              onClick={(e) => { if (!(press.current.moved && e.detail)) { film.goTo(d.from); onSelect(d.from); wake(); } }}>{d.short}</button>
          ))}
          <div className="cap" ref={mark} />
        </div>
        <div className="keys">
          <Key as="previous" name="Previous" icon="M15 5l-7 7 7 7" onClick={() => onSelect(index - 1)} />
          <Key as="next" name="Next" icon="M9 5l7 7-7 7" onClick={() => onSelect(index + 1)} />
          <Key as="turn" name="Turntable" icon="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" on={turning} onClick={onTurn} />
          <PlayMenu {...{ animation, last, tour, onPlay, onStop, onTour }} />
        </div>
      </div>

      <nav className={`film${open ? ' open' : ''}${drag ? ' dragging' : ''}`} aria-label="Cars" {...opens} onPointerDown={rowDown} onPointerMove={rowMove} onPointerUp={rowUp} onPointerCancel={rowUp}>
        <div className="belt" ref={belt}>
          {cars.map((c, i) => (
            <button key={c.slug} type="button" tabIndex={open ? 0 : -1} className={i === near ? 'near' : undefined} aria-current={i === index || undefined}
              onClick={(e) => { if (!(grab.current.moved && e.detail)) { film.goTo(i); onSelect(i); } }}>
              <img src={`${import.meta.env.BASE_URL}previews/${c.slug}.webp`} alt="" draggable={false} /><span>{label(i)}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
