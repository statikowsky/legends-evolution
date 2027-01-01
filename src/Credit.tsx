// The artist of the 3D model, next to the name of the car. A click shows the model, its license and the sources of the facts.
import { useEffect, useRef, useState } from 'react';
import type { Car } from './data/cars';

/** "ultimatecarpage.com", or for Wikipedia the name of the article: one car can have two of them. */
const source = (url: string) => {
  const { hostname, pathname } = new URL(url);
  return hostname.endsWith('wikipedia.org') ? `Wikipedia: ${decodeURIComponent(pathname.split('/').pop()!).replaceAll('_', ' ')}` : hostname.replace(/^www\./, '');
};

export function license({ credit }: Car) {
  const name = credit.license ?? 'CC BY';
  return name === 'CC0' ? { name, url: 'https://creativecommons.org/publicdomain/zero/1.0/' } : { name: `${name} 4.0`, url: `https://creativecommons.org/licenses/${name.slice(3).toLowerCase()}/4.0/` };
}

export function Credit({ car }: { car: Car }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLSpanElement>(null!), button = useRef<HTMLButtonElement>(null!);
  const { credit, sources } = car, { name, url } = license(car);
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
          {sources.length > 0 && <span className="facts"><span className="quiet">Where the facts come from</span>{sources.map((s) => <a key={s} href={s} target="_blank" rel="noopener">{source(s)}</a>)}</span>}
        </span>
      )}
    </span>
  );
}
