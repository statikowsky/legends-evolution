// The page with all cars: collections, years, makers, countries and a search. A collection also has its own page, and the project has the page "About".
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cars } from './cars';
import { collections } from './data/collections';
import { About } from './About';
import { CollectionPage } from './CollectionPage';
import { large, small, toPage } from './flight';

const at = new Map(cars.map((c, i) => [c.slug, i]));
/** The collections with the numbers of their cars. The open source code does not have each car. */
export const tours = collections.map((c) => ({ ...c, cars: c.cars.flatMap((slug) => at.get(slug) ?? []) })).filter((c) => c.cars.length > 2);
export type Tour = (typeof tours)[number];

const decade = (year: number) => (year < 1900 ? `${year}` : `${Math.floor(year / 10)}0s`);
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

/* The search looks at the start of each word, without accents. If no name agrees, it looks in the stories: "bond" finds the DB5. */
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9½]+/).filter(Boolean);
const names = cars.map((c) => words(`${c.make} ${c.model} ${c.chassis ?? ''} ${c.year} ${decade(c.year)} ${c.country}`)), stories = cars.map((c) => words(c.story));
const also: Record<string, string> = { vw: 'volkswagen', chevy: 'chevrolet', usa: 'states', us: 'states', america: 'states', uk: 'kingdom', britain: 'kingdom', england: 'kingdom', datsun: 'fairlady', jeep: 'willys' };
const search = (text: string): Group[] => {
  const asked = words(text), find = (of: string[][]) => everyone.filter((i) => asked.every((a) => of[i].some((w) => w.startsWith(a) || (also[a] && w === also[a]))));
  const byName = find(names), found = byName.length ? byName : find(stories);
  return found.length ? [{ name: byName.length ? 'Found' : 'Found in the descriptions', cars: found }] : [];
};
const count = (n: number) => `${n} ${n === 1 ? 'car' : 'cars'}`;
/** Short names for the narrow list on phones: "60s", "B", "Fr", "UK". */
const short = (way: Way, name: string) => (way === 'years' ? (name.length > 4 ? name.slice(2) : name) : way === 'makers' ? name[0] : name.includes(' ') ? name.split(' ').map((w) => w[0]).join('') : name.slice(0, 2));

type Props = {
  page: 'all' | 'about' | Tour; index: number; leaving: boolean;
  /** A car goes to the room. In a collection, the room shows only that collection. */
  onSelect: (index: number, set: Tour | null, from: HTMLElement | null) => void;
  onPage: (to: 'about' | Tour) => void; onBack: () => void; onTour: (set: Tour) => void; onClose: () => void;
};

export function AllCars({ page, index, leaving, onSelect, onPage, onBack, onTour, onClose }: Props) {
  const [way, setWay] = useState(kept), [text, setText] = useState(''), [now, setNow] = useState(0);
  const box = useRef<HTMLDialogElement>(null!), input = useRef<HTMLInputElement>(null!), list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const d = box.current; d.querySelector('h2')!.setAttribute('autofocus', ''); d.showModal(); return () => d.close(); }, []);

  const wide = page !== 'all', spot = page === 'all' ? 'sets' : page === 'about' ? page : page.slug;
  const asked = text.trim() !== '', shown = useMemo(() => (asked ? search(text) : way === 'sets' ? [] : groups[way]), [asked, text, way]);
  const sections = () => [...list.current!.querySelectorAll<HTMLElement>('section')];
  // Years, makers and countries start at the car that is in the room.
  useLayoutEffect(() => {
    const scroller = box.current.querySelector(wide ? '.theme' : '.sets');
    if (scroller) {
      scroller.scrollTo({ top: spots[spot] ?? 0, behavior: 'instant' });
      for (const e of scroller.querySelectorAll('.row [aria-current]')) { const r = e.getBoundingClientRect(), row = e.parentElement!; if (r.right > innerWidth) row.scrollTo({ left: r.left - row.firstElementChild!.getBoundingClientRect().left, behavior: 'instant' }); }
    }
    if (!list.current) return;
    const k = asked ? 0 : Math.max(0, shown.findIndex((g) => g.cars.includes(index)));
    list.current.scrollTo({ top: k ? sections()[k].offsetTop : 0, behavior: 'instant' });
    setNow(k);
  }, [shown, page]); // eslint-disable-line
  // The car flies from the room to its picture. Without a flight, the page comes up softly.
  useLayoutEffect(() => { if (toPage(box.current)) box.current.style.animation = 'none'; }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else box.current.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true }); }, [page]);
  const scrolled = () => { const top = list.current!.scrollTop + 60; setNow(Math.max(0, sections().filter((s) => s.offsetTop <= top).length - 1)); };

  const pick = (i: number, set: Tour | null = null) => (
    <button key={i} type="button" className="pick" aria-current={i === index || undefined} onPointerEnter={() => { new Image().src = large(cars[i].slug); }} onClick={(e) => onSelect(i, set, e.currentTarget.querySelector('img'))}>
      <img src={small(cars[i].slug)} alt="" width="480" height="270" loading="lazy" data-slug={cars[i].slug} draggable={false} />
      <span>{cars[i].model}</span><span>{cars[i].year} {cars[i].make}</span>
    </button>
  );
  // Start to type at any place, and the search gets the text.
  const type = (e: KeyboardEvent) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && input.current && e.target !== input.current) input.current.focus(); };

  return (
    <dialog className={leaving ? 'all gone' : 'all'} ref={box} aria-labelledby="all" onKeyDown={type} onCancel={(e) => { e.preventDefault(); if (wide) onBack(); else onClose(); }}>
      {wide ? <div className="theme" key={spot} onScroll={(e) => { spots[spot] = e.currentTarget.scrollTop; }}>{page === 'about' ? <About onBack={onBack} onClose={onClose} /> : <CollectionPage set={page} index={index} onEnter={(i, from) => onSelect(i, page, from)} onPlay={() => onTour(page)} onBack={onBack} onClose={onClose} />}</div> : <>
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
    </dialog>
  );
}
