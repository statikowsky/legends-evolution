// The page of one collection: a large picture, and then each car with its story. The visitor can share and change an own collection, and keep a shared one.
import { useState } from 'react';
import { cars } from './cars';
import { large } from './flight';
import { count, Icon } from './icons';
import { tours, type Tour } from './tours';

type Props = { set: Tour; index: number; onEnter: (index: number, from: HTMLElement | null) => void; onPlay: () => void; onBack: () => void; onClose: () => void; onEdit: () => void; onKeep: () => void; /** The visitor kept this collection a moment ago. */ kept: boolean };
const picture = (e: { currentTarget: Element }) => e.currentTarget.closest('li, .hero')!.querySelector('img');

/** Shares the address of a collection with the menu of the phone. On a computer, it goes to the clipboard. */
function Share({ set }: { set: Tour }) {
  const [state, setState] = useState<'copied' | 'shown' | null>(null), url = `${location.origin}${location.pathname}#${set.slug}`;
  const share = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: `${set.name}, a collection of cars`, url }).catch(() => {}); // the person can close the menu
    try { await navigator.clipboard.writeText(url); setState('copied'); window.setTimeout(() => setState((s) => (s === 'copied' ? null : s)), 2600); } catch { setState('shown'); }
  };
  return (
    <>
      <button type="button" className="pill" onClick={share}><Icon name={state === 'copied' ? 'check' : 'share'} /><span role="status">{state === 'copied' ? 'Link copied' : 'Share'}</span></button>
      {state === 'shown' && <input className="link" readOnly value={url} aria-label="Copy this link" autoFocus onFocus={(e) => e.target.select()} />}
    </>
  );
}

export function CollectionPage({ set, index, onEnter, onPlay, onBack, onClose, onEdit, onKeep, kept }: Props) {
  const years = set.cars.map((i) => cars[i].year), [first] = set.cars, from = Math.min(...years), to = Math.max(...years);
  const shared = !set.id && !tours.includes(set);
  return (
    <>
      <div className="over">
        <button type="button" className="back" onClick={onBack}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>All cars</button>
        <button type="button" className="shut" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
      <section className="hero">
        <img className={cars[first].height ? 'high' : undefined} src={large(cars[first].slug)} alt="" width="1600" height="1000" data-wide data-slug={cars[first].slug} draggable={false} />
        <div>
          {(shared || kept) && <p className="who" role="status"><Icon name={shared ? 'gift' : 'check'} />{shared ? 'Somebody shared this collection with you' : 'You have this collection now'}</p>}
          <h2 id="all" tabIndex={-1}>{set.name}</h2>
          <p>{set.text} {count(set.cars.length)} from {from === to ? from : `${from} to ${to}`}.</p>
          <button type="button" className="pill full" onClick={(e) => onEnter(first, picture(e))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" /></svg>Explore in the showroom</button>
          <button type="button" className="pill" onClick={onPlay}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10.5 6.5L8 18.5z" /></svg>Play the tour</button>
          {shared && <button type="button" className="pill" onClick={onKeep}><Icon name="plus" />Keep this collection</button>}
          {set.id && <><Share set={set} /><button type="button" className="pill" onClick={onEdit}><Icon name="pen" />Edit</button></>}
        </div>
      </section>
      <ol className="items">
        {set.cars.map((i) => (
          <li key={i} aria-current={i === index || undefined}>
            <img src={large(cars[i].slug)} alt="" width="1600" height="1000" loading="lazy" data-wide data-slug={cars[i].slug} draggable={false} />
            <div><p className="when">{cars[i].year}, {cars[i].country}</p>
              <h3><button type="button" onClick={(e) => onEnter(i, picture(e))}>{cars[i].make} {cars[i].model}</button></h3>
              <p>{cars[i].story}</p></div>
          </li>
        ))}
      </ol>
    </>
  );
}
