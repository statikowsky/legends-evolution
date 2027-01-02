// The duel: the numbers, the names and the score above the room with two cars. The rules are in game.ts.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { badge } from '../badge';
import { at, cars } from '../cars';
import { terms, type Car } from '../data/cars';
import { small } from '../flight';
import { ghost } from '../ghosts';
import { Icon } from '../icons';
import { mine as kept, useMine } from '../mine';
import { facts, more, score, SET, show, start, used, value, wins, type Fact, type Game } from './game';
import './duel.css';

const COUNT = 750; // ms: the number of the other car counts up

type Props = { game: Game; ready: boolean; instant: boolean; onGame: (game: Game) => void; onLeave: () => void; onCar: (index: number) => void };

export function Duel({ game, ready, instant, onGame, onLeave, onCar }: Props) {
  const { long, pairs, round, picks, told, over } = game, pair = pairs[round], [mine, other] = pair, picked = picks[round] as Fact | undefined;
  const taken = used(game), from = Math.floor(round / SET) * SET, last = round + 1 >= pairs.length, { won, lost } = score(game);
  useEffect(() => { for (const c of pairs.slice(from, from + SET).flat()) ghost(c.slug); }, [pairs, from]);
  const next = useRef<HTMLButtonElement>(null), all = useMemo(() => (long === null ? more(cars, pairs) : pairs), [long, pairs]);

  const pick = (fact: Fact) => { if (ready && !picked && !taken.has(fact)) onGame({ ...game, picks: [...picks, fact] }); };
  const go = () => onGame(last ? { ...game, over: true } : { ...game, round: round + 1, told: false });
  const play = (whole: boolean) => onGame({ ...game, long: whole, pairs: whole ? all : pairs });
  const leave = () => (long && !over && won + lost ? onGame({ ...game, over: true }) : onLeave()); // the long game shows its result first
  useEffect(() => {
    if (!picked || told) return;
    const timer = setTimeout(() => onGame({ ...game, told: true }), instant ? 0 : COUNT + 150);
    return () => clearTimeout(timer);
  }, [game, picked, told, instant, onGame]);
  useEffect(() => { if (told) next.current?.focus({ preventScroll: true }); }, [told]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'Escape') leave();
      if (long !== null && !over && facts[+e.key - 1]) pick(facts[+e.key - 1].id);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  if (over) return <Ending game={game} onAgain={() => onGame(start(cars))} onLeave={onLeave} onCar={onCar} />;
  const won1 = picked && wins(pair, picked);
  return (
    <section className={`duel${long === null ? ' begin' : ''}${ready ? '' : ' wait'}`} aria-label="Duel">
      <header>
        <p><b>Duel</b>{long !== null && <span>Round {round + 1} of {pairs.length}</span>}</p>
        {long !== null && <p className="score" aria-label={`${won} won, ${lost} lost`}>{long && <span>{won} won, {lost} lost</span>}
          <i className="dots">{pairs.slice(from, from + SET).map((p, k) => { const i = from + k, done = i < round || (i === round && told); return <i key={i} className={done ? (wins(p, picks[i]) ? 'won' : 'lost') : undefined} />; })}</i></p>}
        <button type="button" onClick={leave}>{long && won + lost ? 'Finish' : 'Leave'}</button>
      </header>

      <Who key={mine.slug} car={mine} side="mine" year out={told && !won1} />
      <Who key={other.slug} car={other} side="other" year={told} out={told && !!won1} />

      <div className="board" key={round}>
        {long === null ? (
          <div className="intro">
            <p>Select a number that beats the other car. Its numbers are hidden. In five rounds, you can use each number only one time.</p>
            <div><button type="button" className="main" onClick={() => play(false)}>{SET} rounds</button><button type="button" onClick={() => play(true)}>All cars, {all.length} rounds</button></div>
          </div>
        ) : <>
          <p className="ask" role="status">
            {told ? <><b className={won1 ? 'won' : undefined}>{won1 ? 'You win the round' : `The ${other.make} wins the round`}</b><button type="button" ref={next} onClick={go}>{last ? 'See the result' : 'Next round'}<Arrow /></button></>
              : picked ? '' : <>{round > 0 && round === from && <span>All five numbers are free again.</span>}<span>Which number beats the {other.make}?</span></>}
          </p>
          <div className={`numbers${picked ? ' picked' : ''}${told ? ' told' : ''}`}>
            {facts.map(({ id, name, unit, rule }, i) => {
              const a = value(mine, id), b = value(other, id), gone = taken.get(id), now = picked === id, open = told || now;
              return (
                <button key={id} type="button" className={now ? 'now' : gone !== undefined ? 'gone' : undefined} disabled={!!picked || gone !== undefined} onClick={() => pick(id)} aria-keyshortcuts={String(i + 1)}>
                  <span className={told ? (wins(pair, id) ? 'best' : 'less') : undefined}>{show(a, id)}{unit && <small> {unit}</small>}</span>
                  <em>{name}<small>{gone !== undefined ? `used in round ${gone + 1}` : rule}</small></em>
                  <span className={open ? (told ? (wins(pair, id) ? 'less' : 'best') : undefined) : 'secret'}>{open ? <>{now && !instant ? <Count to={b} fact={id} /> : show(b, id)}{unit && <small> {unit}</small>}</> : <i aria-label="hidden">?</i>}</span>
                </button>
              );
            })}
          </div>
        </>}
        <ol className="pairs" aria-label="The pairs of these five rounds">
          {pairs.slice(from, from + SET).map(([a, b], k) => { const i = from + k, done = i < round || (i === round && told); return (
            <li key={i} className={`${i < round ? 'old' : i === round ? 'now' : ''}${done ? (wins(pairs[i], picks[i]) ? ' won' : ' lost') : ''}`} aria-current={i === round || undefined}>
              <p><img src={small(a.slug)} alt={`${a.make} ${a.model}`} draggable={false} /><img src={small(b.slug)} alt={`${b.make} ${b.model}`} draggable={false} /></p><span>Round {i + 1}</span>
            </li>); })}
        </ol>
      </div>
    </section>
  );
}

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>;

/** The name of a car, its badge and the maker of the 3D model. The year of the other car is one of the hidden numbers. */
function Who({ car, side, out, year }: { car: Car; side: 'mine' | 'other'; out: boolean; year: boolean }) {
  const b = badge(car.slug), license = terms(car.credit.license);
  return (
    <div className={`who ${side}${out ? ' out' : ''}`}>
      {b && <img src={b.src} alt="" style={{ '--w': b.size[0], '--h': b.size[1] } as CSSProperties} draggable={false} />}
      <div>
        <p>{year && `${car.year} `}{car.make}</p>
        <h2>{car.model}</h2>
        <p className="made">{side === 'mine' && <b>Your car</b>}<span>3D model: <a href={car.credit.url} target="_blank" rel="noopener">{car.credit.author}</a>, <a href={license.url} target="_blank" rel="noopener">{license.name}</a></span></p>
      </div>
    </div>
  );
}

function Count({ to, fact }: { to: number; fact: Fact }) {
  const first = fact === 'year' ? 1886 : 0, [now, setNow] = useState(first); // our oldest car is from 1886
  useEffect(() => {
    let frame = 0; const from = performance.now();
    const step = (t: number) => { const k = Math.min(1, Math.max(0, t - from) / COUNT); setNow(first + (to - first) * (1 - (1 - k) ** 3)); if (k < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, first]);
  return <>{show(fact === 'engine' ? now : Math.round(now), fact)}</>;
}

/** The result, with all cars of the duel. A click on a car opens it in the room. */
function Ending({ game, onAgain, onLeave, onCar }: { game: Game; onAgain: () => void; onLeave: () => void; onCar: (index: number) => void }) {
  const { won, lost } = score(game), list = game.picks.slice(0, won + lost), again = useRef<HTMLButtonElement>(null); useMine();
  useEffect(() => again.current?.focus({ preventScroll: true }), []);
  const side = (car: Car, out: boolean) => (
    <div className={out ? 'side out' : 'side'}>
      <button type="button" onClick={() => onCar(at.get(car.slug)!)} title={`See the ${car.make} ${car.model} in the room`}><img src={small(car.slug)} alt="" draggable={false} /><span>{car.make} {car.model}</span></button>
      <button type="button" className={kept.liked(car.slug) ? 'like liked' : 'like'} aria-pressed={kept.liked(car.slug)} aria-label={`${car.make} ${car.model}: in your favorites`} title={kept.liked(car.slug) ? 'In your favorites' : 'Keep in your favorites'} onClick={() => kept.toggle(car.slug)}><Icon name="heart" /></button>
    </div>
  );
  return (
    <section className="duel ending" aria-label="The result of the duel">
      <div className="inside">
        <h2>{won > lost ? 'You win' : won < lost ? 'The other cars win' : 'Nobody wins'}<small>{Math.max(won, lost)} to {Math.min(won, lost)}</small></h2>
        <div className="ways"><button type="button" className="main" ref={again} onClick={onAgain}>Play again</button><button type="button" onClick={onLeave}>Leave</button></div>
        <p className="sides"><span>Your cars</span><span>The other cars</span></p>
        <ol>
          {list.map((fact, i) => { const pair = game.pairs[i], { name, unit } = facts.find((f) => f.id === fact)!, good = wins(pair, fact); return (
            <li key={i}>{side(pair[0], !good)}
              <p className={good ? 'won' : undefined}><b>{show(value(pair[0], fact), fact)}<i>:</i>{show(value(pair[1], fact), fact)}{unit && <small> {unit}</small>}</b><span>{name}</span></p>
              {side(pair[1], good)}</li>); })}
        </ol>
      </div>
    </section>
  );
}
