// The page about the project: the reason for it, how to share a model, how to send a message, and the artists.
import { useRef } from 'react';
import { cars } from './cars';
import { code, contact, wanted } from './data/about';
import { large } from './flight';

const first = cars[0], years = cars.map((c) => c.year); // the cars are in the sequence of their years
const made = new Map<string, number>();
for (const c of cars) { const name = c.credit.author.replace(/ (\(|\|).*/, ''); made.set(name, (made.get(name) ?? 0) + 1); }
const artists = [...made].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name), museums = artists.filter((name) => name.includes('Museum')).length;

const Out = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>;

export function About({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  const model = useRef<HTMLHeadingElement>(null!), message = useRef<HTMLHeadingElement>(null!);
  const to = (e: HTMLElement) => { e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); e.focus({ preventScroll: true }); };
  const way = (title: string, text: string) => <li><h4>{title}</h4><p>{text}</p></li>;
  const send = (href: string, title: string) => (
    <>
      <a className="pill full" href={href} target="_blank" rel="noopener">{title}<Out /></a>
      <p className="hint">The form is on Tally. You need no account, and your answers are not public. You can also <a href={contact.github} target="_blank" rel="noopener">write on GitHub</a>, where everybody can read them.</p>
    </>
  );
  return (
    <>
      <div className="over">
        <button type="button" className="back" onClick={onBack}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>All cars</button>
        <button type="button" className="shut" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>
      <section className="hero">
        <img className={first.height ? 'high' : undefined} src={large(first.slug)} alt={`${first.make} ${first.model}`} width="1600" height="1000" data-wide data-slug={first.slug} draggable={false} />
        <div>
          <h2 id="all" tabIndex={-1}>A free showroom for the history of cars</h2>
          <p>{cars.length} cars from {years[0]} to {years.at(-1)}. It starts with this {first.make}.</p>
          <button type="button" className="pill full" onClick={() => to(model.current)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" /></svg>Share a model</button>
          <button type="button" className="pill" onClick={() => to(message.current)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H10l-4 3.5v-3.5H4z" /></svg>Send feedback</button>
        </div>
      </section>
      <div className="tell">
        <section>
          <h3>Why it is here</h3>
          <div>
            <p>In old car games, the showroom was the cozy place. You could look at the cars for a whole evening and not drive at all. We missed that feeling, so we made this room.</p>
            <p>It is also a place for history. Most of these cars stand in museums and private garages. Here everybody can walk around them, at any time, on a phone or a computer.</p>
            <p>There are no ads, there is nothing to buy, and nobody tracks you. The <a href={code} target="_blank" rel="noopener">code is open</a>.</p>
          </div>
        </section>
        <section>
          <h3 ref={model} tabIndex={-1}>Share a model</h3>
          <div>
            <p>Did you make a 3D model of a car? We would like to show it here, with your name, a link to your page and your license.</p>
            <ul className="rules">
              <li>You made the model. It does not come from a game or a store.</li>
              <li>It shows the car as it left the factory or stood on the track.</li>
              <li>You give it a Creative Commons license. CC BY is the best one for us.</li>
            </ul>
            {send(contact.model, 'Share a model')}
            <div className="want"><h4>Cars that we look for</h4><ul>{wanted.map(([year, name]) => <li key={name}><span>{year}</span>{name}</li>)}</ul></div>
          </div>
        </section>
        <section>
          <h3 ref={message} tabIndex={-1}>Send feedback</h3>
          <div>
            <ul className="ways">
              {way('A fact is wrong', 'Tell us the car and, if you can, where you read the correct fact.')}
              {way('Something does not work', 'Tell us what you did, and which phone or browser you use.')}
              {way('A car is missing', 'Tell us which car, and why people still know it.')}
            </ul>
            {send(contact.feedback, 'Send feedback')}
          </div>
        </section>
        <section>
          <h3>Thank you</h3>
          <div>
            <p>{artists.length - museums} artists{museums ? ' and one museum' : ''} share their 3D models with everybody. Without them, this room is empty.</p>
            <p className="makers">{artists.join(', ')}</p>
            <p><a href={`${code}/blob/main/CREDITS.md`} target="_blank" rel="noopener">All models, licenses and changes</a></p>
          </div>
        </section>
      </div>
    </>
  );
}
