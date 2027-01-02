// The artist of the 3D model, next to the name of the car. A click shows the model, its license and the sources of the facts.
import { useEffect, useRef, useState } from 'react';
import { badge } from './badge';
import { terms, type Car } from './data/cars';

/** "ultimatecarpage.com", or for Wikipedia the name of the article: one car can have two of them. */
const source = (url: string) => {
  const { hostname, pathname } = new URL(url);
  return hostname.endsWith('wikipedia.org') ? `Wikipedia: ${decodeURIComponent(pathname.split('/').pop()!).replaceAll('_', ' ')}` : hostname.replace(/^www\./, '');
};

export function Credit({ car }: { car: Car }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLSpanElement>(null!), button = useRef<HTMLButtonElement>(null!);
  const { credit, sources } = car, { name, url } = terms(car.credit.license), mine = badge(car.slug);
  useEffect(() => setOpen(false), [car]);
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current.focus(); } };
    const focus = (e: FocusEvent) => { if (!box.current.contains(e.target as Node)) setOpen(false); }; // the search opens with a key
    addEventListener('pointerdown', press, true); addEventListener('keydown', key); addEventListener('focusin', focus);
    return () => { removeEventListener('pointerdown', press, true); removeEventListener('keydown', key); removeEventListener('focusin', focus); };
  }, [open]);
  return (
    <span className="by" ref={box}>
      <button type="button" ref={button} aria-expanded={open} onClick={() => setOpen((o) => !o)}><span>3D model by {credit.author}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5.5M12 7.5v.2" /></svg></button>
      {open && (
        <span className="panel model" role="group" aria-label="About the 3D model">
          <b>{credit.title}</b>
          <span>3D model by {credit.author}</span>
          <span className="quiet">License: <a href={url} target="_blank" rel="noopener">{name}</a>. We changed the model a little for this room.</span>
          <a className="go" href={credit.url} target="_blank" rel="noopener">See the original model<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg></a>
          {mine && <span className="quiet">{mine.other ? 'We did not find the correct badge, so this one comes from a different car' : 'Badge'}: {mine.shows}. {mine.photo ? <><a href={mine.photo.url} target="_blank" rel="noopener">Photo by {mine.photo.author}</a>, <a href={mine.photo.terms} target="_blank" rel="noopener">{mine.photo.license}</a>, cut out.</> : 'It is our own 3D model, made from photos of the real one.'}</span>}
          {sources.length > 0 && <span className="facts"><span className="quiet">Where the facts come from</span>{sources.map((s) => <a key={s} href={s} target="_blank" rel="noopener">{source(s)}</a>)}</span>}
        </span>
      )}
    </span>
  );
}
