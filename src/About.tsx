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
          <a className="pill" href={code} target="_blank" rel="noopener"><svg className="mark-github" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>Code on GitHub</a>
        </div>
      </section>
      <div className="tell">
        <section>
          <h3>Why it is here</h3>
          <div>
            <p>In old car games, the showroom was the cozy place. You could look at the cars for a whole evening and not drive at all. We missed that feeling, so we made this room.</p>
            <p>It is also a place for history. Most of these cars stand in museums and private garages. Here everybody can walk around them, at any time, on a phone or a computer.</p>
            <p>There are no ads, there is nothing to buy, and we do not track you. Your favorites and your collections stay in your browser. The <a href={code} target="_blank" rel="noopener">code is open</a>.</p>
            <p>Only the music on the radio comes from a different place. It is from SoundCloud, and SoundCloud can follow you, so nothing loads from there before you say yes. After a yes, it also loads on your next visits, until you turn it off in the radio.</p>
            <p>Legends Evolution is not connected with the car makers. Their names and badges belong to them, and we show them only to tell the history of each car.</p>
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
