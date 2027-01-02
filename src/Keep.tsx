// The heart next to the name of the car. The first click keeps the car in the favorites. Then the heart opens the list of collections.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import type { Car } from './data/cars';
import { count, Icon } from './icons';
import { LONG, mine, useMine } from './mine';

export function Keep({ car }: { car: Car }) {
  useMine();
  const [news, setNews] = useState(false), [open, setOpen] = useState(false), timer = useRef(0), heart = useRef<HTMLButtonElement>(null!);
  const liked = mine.liked(car.slug);
  const wait = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setNews(false), 6000); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const like = () => { if (liked) return setOpen(true); mine.toggle(car.slug); setNews(true); wait(); };
  return (
    <div className={liked ? 'keep liked' : 'keep'}>
      <button type="button" className="heart-key" ref={heart} aria-haspopup={liked ? 'dialog' : undefined} title={liked ? 'In your favorites' : 'Keep in your favorites'}
        aria-label={liked ? `The ${car.model} is in your favorites. Select its collections` : `Keep the ${car.model} in your favorites`} onClick={like}><Icon name="heart" /></button>
      <div className="keep-news" role="status" onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={wait}>
        {news && liked && <><span><Icon name="heart" />In your favorites</span><button type="button" onFocus={() => clearTimeout(timer.current)} onBlur={wait} onClick={() => { setNews(false); setOpen(true); }}><Icon name="plus" />Add to a collection</button></>}
      </div>
      {open && <Choose car={car} heart={heart} onClose={() => { flushSync(() => setOpen(false)); heart.current?.focus({ preventScroll: true }); }} />}
    </div>
  );
}

/** The list of collections, with a check mark for each one that has this car. On phones, it comes from the bottom. */
function Choose({ car, heart, onClose }: { car: Car; heart: { current: HTMLElement }; onClose: () => void }) {
  const { sets } = useMine(), [naming, setNaming] = useState(false), box = useRef<HTMLDialogElement>(null!), pull = useRef<number | null>(null);
  useLayoutEffect(() => {
    const d = box.current;
    d.showModal();
    /* Right of the heart. If that place is too small, the list goes to the left. */
    const put = () => { const r = heart.current.getBoundingClientRect(), b = d.getBoundingClientRect(); d.style.setProperty('--x', `${Math.max(12, Math.min(r.right + 12, innerWidth - b.width - 12))}px`); d.style.setProperty('--y', `${Math.max(12, Math.min(r.bottom + 30 - b.height, innerHeight - b.height - 12))}px`); };
    const look = new ResizeObserver(put);
    look.observe(d); addEventListener('resize', put);
    return () => { look.disconnect(); removeEventListener('resize', put); d.close(); };
  }, [heart]);
  const make = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); mine.make(new FormData(e.currentTarget).get('name') as string, [car.slug]); flushSync(() => setNaming(false)); [...box.current.querySelectorAll('input')].pop()!.focus(); };
  // On phones, a pull down closes the list.
  const pulled = (e: PointerEvent) => Math.max(0, e.clientY - pull.current!);
  const drop = (e: PointerEvent) => { if (pull.current === null) return; const far = pulled(e) > 60; pull.current = null; box.current.style.translate = ''; if (far) onClose(); };
  return (
    <dialog className="choose" ref={box} aria-labelledby="choose" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }} onKeyDown={(e) => e.nativeEvent.stopPropagation()}>
      <div className="inside">
        <div className="grab" onPointerDown={(e) => { if (e.pointerType === 'mouse') return; pull.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (pull.current !== null) box.current.style.translate = `0 ${pulled(e)}px`; }} onPointerUp={drop} onPointerCancel={drop}>
          <h3 id="choose">Keep the {car.model} in</h3>
        </div>
        <ul>
          {sets.map((s) => <li key={s.id}><label><input type="checkbox" checked={s.cars.includes(car.slug)} onChange={() => mine.toggle(car.slug, s.id)} /><i><Icon name="check" /></i><span>{s.name}</span><small>{count(mine.tour(s.id)!.cars.length)}</small></label></li>)}
        </ul>
        {naming
          ? <form onSubmit={make}><input name="name" autoFocus maxLength={LONG} placeholder="Name of the collection" aria-label="Name of the collection" autoComplete="off" enterKeyHint="done" /><button type="submit">Add</button></form>
          : !mine.full() && <button type="button" className="new" onClick={() => setNaming(true)}><Icon name="plus" />New collection</button>}
      </div>
    </dialog>
  );
}
