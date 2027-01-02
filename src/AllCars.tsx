// The page with all cars: collections, years, makers, countries and a search. A collection also has its own page, and the project has the page "About".
// The collections of the visitor are above ours, after the first car is in the favorites.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cars } from './cars';
import { About } from './About';
import { CollectionPage } from './CollectionPage';
import { EditPage } from './EditPage';
import { decade, find } from './find';
import { large, small, toPage } from './flight';
import { count, Icon } from './icons';
import { mine, useMine } from './mine';
import { MixBar } from './Radio';
import { tours, type Tour } from './tours';

const ways = { sets: 'Collections', years: 'Years', makers: 'Makers', countries: 'Countries' };
type Way = keyof typeof ways;
type Group = { name: string; cars: number[] };
let kept: Way = 'sets'; // the page opens as you left it
const spots: Record<string, number> = {}; // how far you were down the collections, and down the page of each collection

const group = (list: number[], of: (c: (typeof cars)[number]) => string): Group[] => {
  const groups = new Map<string, number[]>();
  for (const i of list) { const name = of(cars[i]), own = groups.get(name); if (own) own.push(i); else groups.set(name, [i]); }
  return [...groups].map(([name, own]) => ({ name, cars: own }));
};
const everyone = cars.map((_, i) => i);
const groups: Record<Exclude<Way, 'sets'>, Group[]> = {
  years: group(everyone, (c) => decade(c.year)),
  makers: group(everyone, (c) => c.make).sort((a, b) => a.name.localeCompare(b.name)),
  countries: group(everyone, (c) => c.country).sort((a, b) => b.cars.length - a.cars.length),
};

const search = (text: string): Group[] => { const { found, told } = find(text); return found.length ? [{ name: told ? 'Found in the descriptions' : 'Found', cars: found }] : []; };
/** Short names for the narrow list on phones: "60s", "B", "Fr", "UK". */
const short = (way: Way, name: string) => (way === 'years' ? (name.length > 4 ? name.slice(2) : name) : way === 'makers' ? name[0] : name.includes(' ') ? name.split(' ').map((w) => w[0]).join('') : name.slice(0, 2));

type Props = {
  page: 'all' | 'about' | Tour; index: number; leaving: boolean;
  /** The visitor changes this collection. The value is the page before. */
  edit: 'all' | 'page' | null;
  /** The words from the search in the room. An empty text only puts the cursor in the search. */
  ask: string | null;
  /** A car goes to the room. In a collection, the room shows only that collection. */
  onSelect: (index: number, set: Tour | null, from: HTMLElement | null) => void;
  onPage: (to: 'about' | Tour) => void; onBack: () => void; onTour: (set: Tour) => void; onClose: () => void;
  onEdit: (set: Tour) => void; onDone: () => void; onDelete: () => void; /** Gives the id of the new collection. */
  onKeep: (set: Tour) => string;
};

/** A collection of the visitor, with the pictures of its first cars. */
function Card({ set, onOpen }: { set: Tour; onOpen: () => void }) {
  const some = set.cars.slice(0, 3);
  return (
    <button type="button" className="card" onClick={onOpen}>
      <span className={`pics of-${some.length}`}>{some.map((i) => <img key={i} src={small(cars[i].slug)} alt="" draggable={false} />)}</span>
      <span>{mine.favorites(set.id) && <Icon name="heart" />}{set.name}</span><small>{set.cars.length ? count(set.cars.length) : 'No cars now'}</small>
    </button>
  );
}

export function AllCars({ page, edit, index, leaving, ask, onSelect, onPage, onBack, onTour, onClose, onEdit, onDone, onDelete, onKeep }: Props) {
  const { sets, saved } = useMine(), own = sets.map((s) => mine.tour(s.id)!);
  const [news, setNews] = useState(''), [way, setWay] = useState(kept), [text, setText] = useState(ask ?? ''), [now, setNow] = useState(0);
  const box = useRef<HTMLDialogElement>(null!), input = useRef<HTMLInputElement>(null!), list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const d = box.current; (ask === null || (ask && matchMedia('(pointer: coarse)').matches) ? d.querySelector('h2')! : input.current).setAttribute('autofocus', ''); d.showModal(); return () => d.close(); }, []);

  const wide = page !== 'all', spot = page === 'all' ? 'sets' : page === 'about' ? page : `${page.id ?? page.slug}${edit ? '/edit' : ''}`;
  const asked = text.trim() !== '', shown = useMemo(() => (asked ? search(text) : way === 'sets' ? [] : groups[way]), [asked, text, way]);
  const sections = () => [...list.current!.querySelectorAll<HTMLElement>('section')];
  // Years, makers and countries start at the car that is in the room.
  useLayoutEffect(() => {
    const scroller = box.current.querySelector(wide ? '.theme' : '.sets');
    if (scroller) {
      scroller.scrollTo({ top: spots[spot] ?? 0, behavior: 'instant' });
      for (const e of scroller.querySelectorAll('.row [aria-current]')) { const r = e.getBoundingClientRect(), row = e.closest('.row')!; if (r.right > innerWidth) row.scrollTo({ left: r.left - row.firstElementChild!.getBoundingClientRect().left, behavior: 'instant' }); }
    }
    if (!list.current) return;
    const k = asked ? 0 : Math.max(0, shown.findIndex((g) => g.cars.includes(index)));
    list.current.scrollTo({ top: k ? sections()[k].offsetTop : 0, behavior: 'instant' });
    setNow(k);
  }, [shown, spot]); // eslint-disable-line
  // The car flies from the room to its picture. Without a flight, the page comes up softly.
  useLayoutEffect(() => { if (toPage(box.current)) box.current.style.animation = 'none'; }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else box.current.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true }); }, [spot]);
  const scrolled = () => { const top = list.current!.scrollTop + 60; setNow(Math.max(0, sections().filter((s) => s.offsetTop <= top).length - 1)); };

  const pick = (i: number, set: Tour | null = null) => (
    <div key={i} className={mine.liked(cars[i].slug) ? 'cell kept' : 'cell'}><button type="button" className="pick" aria-current={i === index || undefined} onPointerEnter={() => { new Image().src = large(cars[i].slug); }} onClick={(e) => onSelect(i, set, e.currentTarget.querySelector('img'))}>
      <img src={small(cars[i].slug)} alt="" width="480" height="270" loading="lazy" data-slug={cars[i].slug} draggable={false} />
      <span>{cars[i].model}</span><span>{cars[i].year} {cars[i].make}</span>
    </button>
    {/* With a mouse, a click keeps the car. On a touch screen, the heart only shows that the car is in the favorites. */}
    <button type="button" className="pin" tabIndex={-1} aria-pressed={mine.liked(cars[i].slug)} aria-label={`Keep ${cars[i].make} ${cars[i].model} in your favorites`} title={mine.liked(cars[i].slug) ? 'Take out of your favorites' : 'Keep in your favorites'} onClick={() => mine.toggle(cars[i].slug)}><Icon name="heart" /></button></div>
  );
  // Start to type at any place, and the search gets the text.
  const type = (e: KeyboardEvent) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && input.current && e.target !== input.current) input.current.focus(); };

  return (
    <dialog className={leaving ? 'all gone' : 'all'} ref={box} aria-labelledby="all" onKeyDown={type} onCancel={(e) => { e.preventDefault(); if (wide) onBack(); else onClose(); }}>
      {wide ? <div className="theme" key={spot} onScroll={(e) => { spots[spot] = e.currentTarget.scrollTop; }}>{page === 'about' ? <About onBack={onBack} onClose={onClose} /> : edit ? <EditPage set={page} before={edit === 'page' ? page.name : 'All cars'} {...{ onBack, onDone, onDelete, onClose }} />
        : <CollectionPage set={page} index={index} onEnter={(i, from) => onSelect(i, page, from)} onPlay={() => onTour(page)} onBack={onBack} onClose={onClose} onEdit={() => { setNews(''); onEdit(page); }} onKeep={() => setNews(onKeep(page))} kept={!!news && news === page.id} />}</div> : <>
      <header>
        <img className="all-mark" src={`${import.meta.env.BASE_URL}logo.webp`} alt="" width="150" height="56" />
        <h2 id="all" tabIndex={-1}>All {cars.length} cars</h2>
        <label className="search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.3 15.3L20.5 20.5" /></svg><input ref={input} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, year or country" aria-label="Find a car" autoComplete="off" spellCheck={false} enterKeyHint="search"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (shown[0]?.cars.length === 1) onSelect(shown[0].cars[0], null, list.current!.querySelector('img')); else list.current?.querySelector<HTMLElement>('.pick')?.focus(); } }} /></label>
        <fieldset aria-label="Order">
          {(Object.keys(ways) as Way[]).map((w) => <label key={w}><input type="radio" name="way" checked={!asked && w === way} onChange={() => { setText(''); setWay((kept = w)); }} />{ways[w]}</label>)}
        </fieldset>
        <button type="button" className="to-about" onClick={() => onPage('about')}>About</button>
        <button type="button" className="shut" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </header>

      {!asked && way === 'sets' ? (
        <div className="sets" onScroll={(e) => { spots.sets = e.currentTarget.scrollTop; }}>
          {(own.length > 1 || sets[0].cars.length > 0) && (
            <section className="yours">
              <div className="about"><h3>Yours</h3><p>{saved ? 'Only in this browser. Share a collection with a link.' : 'This browser does not save them. Share a collection with a link to keep it.'}</p></div>
              <div className="row">
                {own.map((t) => <Card key={t.id} set={t} onOpen={() => onPage(t)} />)}
                {!mine.full() && <button type="button" className="card new" onClick={() => onEdit(mine.tour(mine.make().id)!)}><span className="pics"><Icon name="plus" /></span><span>New collection</span><small>Give it a name, then add cars</small></button>}
              </div>
            </section>
          )}
          {tours.map((t) => (
            <section key={t.slug}>
              <div className="about"><h3><button type="button" onClick={() => onPage(t)}>{t.name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button></h3><p>{t.text}</p>
                <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onPage(t)}>Explore</button></div>
              <div className="row">{t.cars.map((i) => pick(i, t))}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className={asked ? 'wall found' : 'wall'}>
          {!asked && (
            <nav aria-label={ways[way]}>
              {shown.map((g, k) => (
                <button key={g.name} type="button" aria-current={k === now || undefined} className={way === 'makers' && shown[k - 1]?.name[0] === g.name[0] ? 'same' : undefined}
                  onClick={() => list.current!.scrollTo({ top: sections()[k].offsetTop })}><span>{g.name}</span><i>{g.cars.length}</i><b aria-hidden="true">{short(way, g.name)}</b></button>
              ))}
            </nav>
          )}
          <div className="groups" ref={list} onScroll={scrolled}>
            {shown.map((g) => <section key={g.name}><h3>{g.name}<span>{count(g.cars.length)}</span></h3><div className="grid">{g.cars.map((i) => pick(i))}</div></section>)}
            {!shown.length && <p role="status">No car agrees with “{text.trim()}”. Try a maker, a year or a country.</p>}
          </div>
        </div>
      )}
      </>}
      <MixBar />
    </dialog>
  );
}
