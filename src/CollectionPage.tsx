// The page of one collection: a large picture, and then each car with its story.
import { cars } from './cars';
import type { Tour } from './AllCars';
import { large } from './flight';

type Props = { set: Tour; index: number; onEnter: (index: number, from: HTMLElement | null) => void; onPlay: () => void; onBack: () => void; onClose: () => void };
const picture = (e: { currentTarget: Element }) => e.currentTarget.closest('li, .hero')!.querySelector('img');

export function CollectionPage({ set, index, onEnter, onPlay, onBack, onClose }: Props) {
  const years = set.cars.map((i) => cars[i].year), [first] = set.cars;
  return (
    <>
      <div className="over">
        <button type="button" className="back" onClick={onBack}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>All cars</button>
        <button type="button" className="shut" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
      <section className="hero">
        <img className={cars[first].height ? 'high' : undefined} src={large(cars[first].slug)} alt="" width="1600" height="1000" data-wide data-slug={cars[first].slug} draggable={false} />
        <div>
          <h2 id="all" tabIndex={-1}>{set.name}</h2>
          <p>{set.text} {set.cars.length} cars from {Math.min(...years)} to {Math.max(...years)}.</p>
          <button type="button" className="pill full" onClick={(e) => onEnter(first, picture(e))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" /></svg>Explore in the showroom</button>
          <button type="button" className="pill" onClick={onPlay}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10.5 6.5L8 18.5z" /></svg>Play the tour</button>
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
