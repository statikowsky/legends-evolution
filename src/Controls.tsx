import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { cars } from './cars';
import type { Paint } from './data/cars';
import type { Tour } from './tours';
import { decades, everyone, useFilm } from './film';
import { canFull, toggleFull, useFull } from './full';
import { small } from './flight';
import { animations, type Animation } from './play/animations';
import { radio, useRadio } from './mixes';

const label = (i: number) => `${cars[i].year} ${cars[i].make} ${cars[i].model}`;

/** `lit` is a second part of the icon, which can have the color of a lamp. */
function Key({ name, icon, lit, on, open, as, onClick }: { name: string; icon: string; lit?: string; on?: boolean; open?: boolean; as: string; onClick: () => void }) {
  return <button type="button" className={`key ${as}`} aria-pressed={on} aria-expanded={open} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} />{lit && <path className="lit" d={lit} />}</svg><span className="tag">{name}</span></button>;
}

/** Opens the panel of the radio (src/Radio.tsx). The needle has light while music plays. If the player does not answer, the needle has light while the player is there. */
function RadioKey() {
  const { open, playing, loaded, talks, list } = useRadio();
  return list.length ? <Key as={playing || (loaded && talks === false) ? 'tune playing' : 'tune'} name="Radio" icon="M3.5 9h17v9.5h-17zM6.5 13.75h11M7.5 9L16 4.5" lit="M14.5 11.3v4.9" open={open} onClick={() => radio.show(!open)} /> : null;
}

type Props = {
  index: number; set: Tour | null; paint: Paint; turning: boolean; instant: boolean;
  onSelect: (index: number) => void; onPrevious: () => void; onNext: () => void; onAll: () => void; onSearch: () => void; onPage: () => void; onLeave: () => void; onPaint: (paint: Paint) => void; onTurn: () => void;
  animation: Animation | null; last: Animation; tour: boolean; onPlay: (animation: Animation) => void; onStop: () => void; onTour: (tour: boolean) => void; onDuel: () => void;
};

/** Opens the list of animations. While one of them plays, the button stops it. */
function PlayMenu({ set, animation, last, tour, onPlay, onStop, onTour, onDuel }: Pick<Props, 'set' | 'animation' | 'last' | 'tour' | 'onPlay' | 'onStop' | 'onTour' | 'onDuel'>) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null!), full = useFull();
  useEffect(() => {
    if (!open) return;
    box.current.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    const outside = (e: Event) => { if (!box.current.contains(e.target as Node)) setOpen(false); };
    addEventListener('pointerdown', outside, true);
    return () => removeEventListener('pointerdown', outside, true);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    const items = [...box.current.querySelectorAll<HTMLElement>('.menu button, .menu input')].filter((e) => e.offsetParent), i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); e.preventDefault(); }
    if (e.key === 'Escape') { setOpen(false); box.current.querySelector<HTMLElement>('.play')?.focus(); e.nativeEvent.stopPropagation(); }
  };
  return (
    <div className="player" ref={box} onKeyDown={keys} onBlur={(e) => { if (e.relatedTarget && !box.current.contains(e.relatedTarget)) setOpen(false); }}>
      <Key as="play" name={animation ? 'Stop' : 'Play'} icon={animation ? 'M7 7h10v10H7z' : 'M8 5.5l10.5 6.5L8 18.5z'} on={animation ? true : undefined} open={animation ? undefined : open} onClick={() => (animation ? onStop() : setOpen((o) => !o))} />
      {open && !animation && (
        <div className="menu" role="group" aria-label="Animations">
          {animations.map((a) => <button key={a.id} type="button" aria-current={a.id === last || undefined} onClick={() => { setOpen(false); onPlay(a.id); }}>{a.name}</button>)}
          <label><input type="checkbox" role="switch" checked={tour} onChange={(e) => onTour(e.target.checked)} /><i />{set ? 'Tour of the collection' : 'Tour of all cars'}</label>
          <button type="button" onClick={() => { setOpen(false); onDuel(); }}>Duel<small>car against car</small></button>
          {canFull && <label className="menu-full"><input type="checkbox" role="switch" checked={full} onChange={() => { setOpen(false); toggleFull(); }} /><i />Full screen</label>}
        </div>
      )}
    </div>
  );
}

/** Paints, timeline and buttons. The row of car pictures opens above them when the pointer or the focus is on the timeline. */
export function Controls({ index, set, paint, turning, instant, onSelect, onPrevious, onNext, onAll, onSearch, onPage, onLeave, onPaint, onTurn, animation, last, tour, onPlay, onStop, onTour, onDuel }: Props) {
  const list = set?.cars ?? everyone, { film, near } = useFilm(list, index, onSelect, instant);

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

  const belt = useRef<HTMLDivElement>(null!), cap = useRef<HTMLDivElement>(null!);
  const pitch = () => { const [a, b] = belt.current.children as unknown as HTMLElement[]; return b ? b.offsetLeft - a.offsetLeft : a.offsetWidth; };
  useEffect(() => {
    const stop = film.follow(() => {
      belt.current.style.transform = `translateX(${-(film.pos * pitch() + (belt.current.children[0] as HTMLElement).offsetWidth / 2)}px)`;
      cap.current.style.left = `${film.place * 100}%`;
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

  // Timeline: press a decade to see its first car, or drag.
  const press = useRef({ on: false, moved: false, x: 0 });
  const pressMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p.on || (!p.moved && Math.abs(e.clientX - p.x) < 6)) return;
    if (!p.moved) { p.moved = true; e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); }
    const b = e.currentTarget.getBoundingClientRect();
    film.hold(film.posAt((e.clientX - b.x) / b.width));
  };
  // The left and right arrow keys work on the full page: see App.
  const ends = (e: KeyboardEvent) => { if (e.key === 'Home') onSelect(list[0]); if (e.key === 'End') onSelect(list[list.length - 1]); };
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
        <div className={set ? `decades own${set.cars.length > 40 ? ' many' : ''}` : 'decades'} role="group" aria-label={set?.name ?? 'Years'} {...opens} onKeyDown={ends}
          onPointerDown={(e) => { if (!e.button) press.current = { on: true, moved: false, x: e.clientX }; }} onPointerMove={pressMove} onPointerUp={pressUp} onPointerCancel={pressUp}>
          {set ? set.cars.map((i, k) => (
            <button key={i} type="button" aria-label={label(i)} aria-current={k === near || undefined} onClick={(e) => { if (!(press.current.moved && e.detail)) { film.goTo(k); onSelect(i); } }} />
          )) : decades.map((d) => (
            <button key={d.from} type="button" aria-label={d.name} aria-current={(near >= d.from && near <= d.to) || undefined}
              onClick={(e) => { if (!(press.current.moved && e.detail)) { film.goTo(d.from); onSelect(d.from); wake(); } }}><span><i>{d.name.slice(0, -d.short.length)}</i>{d.short}</span></button>
          ))}
          <div className="cap" ref={cap} />
          {set && (
            <span className="own-line" onPointerDown={(e) => e.stopPropagation()}>
              <button type="button" onClick={onPage}>{set.name}<svg className="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button><i>{near + 1} of {set.cars.length}</i>
              <button type="button" className="out" onClick={onLeave} aria-label={`Leave the collection: ${set.name}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>Leave</button>
            </span>
          )}
        </div>
        <div className="keys">
          <Key as={cars[index].paints.length > 6 ? 'every slim' : 'every'} name="All cars" icon="M3.5 5.5h7v5.5h-7zM13.5 5.5h7v5.5h-7zM3.5 13.5h7V19h-7zM13.5 13.5h7V19h-7z" onClick={onAll} />
          <Key as="look-up" name="Search" icon="M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.3 15.3L20.5 20.5" onClick={onSearch} />
          {/* On a phone in portrait, this button takes the place of "All cars" and of the "Leave" above: two buttons for almost the same thing were too near to each other. */}
          {set && <Key as={cars[index].paints.length > 6 ? 'every slim leave' : 'every leave'} name="Leave" icon="M5 5l14 14M19 5L5 19" onClick={onLeave} />}
          <Key as="previous" name="Previous" icon="M15 5l-7 7 7 7" onClick={onPrevious} />
          <Key as="next" name="Next" icon="M9 5l7 7-7 7" onClick={onNext} />
          <Key as="turn" name="Turntable" icon="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" on={turning} onClick={onTurn} />
          <PlayMenu {...{ set, animation, last, tour, onPlay, onStop, onTour, onDuel }} />
          <RadioKey />
        </div>
      </div>

      <nav className={`film${set ? ' kept' : ''}${open ? ' open' : ''}${drag ? ' dragging' : ''}`} aria-label="Cars" {...opens} onPointerDown={rowDown} onPointerMove={rowMove} onPointerUp={rowUp} onPointerCancel={rowUp}>
        <div className="belt" ref={belt}>
          {list.map((i, k) => (
            <button key={cars[i].slug} type="button" tabIndex={open || set ? 0 : -1} className={k === near ? 'near' : undefined} aria-current={i === index || undefined}
              onClick={(e) => { if (!(grab.current.moved && e.detail)) { film.goTo(k); onSelect(i); } }}>
              <img src={small(cars[i].slug)} alt="" draggable={false} /><span>{label(i)}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
