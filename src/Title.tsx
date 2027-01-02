// The name of the car and the badge of its maker. The year, the maker and the country open all cars that agree with them.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { badge } from './badge';
import { cars } from './cars';
import type { Car } from './data/cars';
import { decade, find } from './find';
import { Flag } from './Flag';
import { Keep } from './Keep';

const found = new Map<string, number>();
const count = (text: string) => { if (!found.has(text)) found.set(text, find(text).found.length); return found.get(text)!; };
const from = (country: string) => `from ${/^(United|Soviet)/.test(country) ? 'the ' : ''}${country}`;

export function Title({ car, onAsk, children }: { car: Car; onAsk: (text: string) => void; children: ReactNode }) {
  const mine = badge(car.slug), years = decade(car.year), name = useRef<HTMLHeadingElement>(null!);
  /* A name with two lines gets the width of its longest line, so that the heart, and the badge on phones, stay next to it. */
  useLayoutEffect(() => {
    const fit = () => { const h = name.current, r = document.createRange(); h.style.width = ''; r.selectNodeContents(h); if (h.offsetHeight > 1.5 * parseFloat(getComputedStyle(h).lineHeight)) h.style.width = `${Math.ceil(r.getBoundingClientRect().width)}px`; };
    fit(); document.fonts.ready.then(fit); addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [car]); // eslint-disable-line
  /* A link that shows only this car is of no use, so then it is a normal text. */
  const way = (text: string, hint: string, inside: ReactNode, name?: string) => (count(text) > 1
    ? <button type="button" className={name ? `way ${name}` : 'way'} title={`See all ${count(text)} cars ${hint}`} onClick={() => onAsk(text)}>{inside}</button>
    : <span className={name}>{inside}</span>);
  const picture = mine && <img src={mine.src} alt="" width={mine.size[0]} height={mine.size[1]} draggable={false} />;
  const look = mine && { '--w': mine.size[0], '--h': mine.size[1] } as React.CSSProperties;
  return (
    <section className={mine ? 'title badged' : 'title'} aria-live="polite">
      <p className="year">{way(years, `from ${car.year < 1900 ? '' : 'the '}${years}`, car.year)}</p>
      <h1 ref={name}>{car.model}</h1>
      {mine && (count(car.make) > 1 ? <button type="button" className="badge" style={look} tabIndex={-1} aria-hidden="true" title={`See all ${count(car.make)} cars of ${car.make}`} onClick={() => onAsk(car.make)}>{picture}</button> : <span className="badge" style={look}>{picture}</span>)}
      <Keep car={car} />
      <p className="sub">
        {way(car.make, `of ${car.make}`, car.make)}{car.chassis && ` ${car.chassis}`}
        {way(car.country, from(car.country), <><Flag country={car.country} /><span>{car.country}</span></>, /^United/.test(car.country) ? 'land long' : 'land')}
        {children}
      </p>
      <p className="story">{car.story}</p>
    </section>
  );
}

/** The badge of the next car loads before you need it. */
export const preloadBadge = (i: number) => { const b = badge(cars[i].slug); if (b) new Image().src = b.src; };
