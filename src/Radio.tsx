// The panel of the radio, and the player of SoundCloud. src/mixes.ts has the list, the addresses and the messages to the player.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent as KeyEvent, type RefObject } from 'react';
import { contact } from './data/about';
import { canVolume, own, player, radio, useRadio } from './mixes';
import { usePull } from './pull';

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
/** The button that opened the panel: on phones, it is the menu. */
const opener = () => [...document.querySelectorAll<HTMLElement>('.tune, .menu-key')].find((e) => e.getClientRects().length)?.focus({ preventScroll: true });
const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(e.target.type);

/** The small player. The player of SoundCloud is behind it, and it gets messages from our buttons. If these messages cannot start the music, the person sees the player of SoundCloud, and only the button that takes it away is ours.
 * SoundCloud wants the name of the account, its own name and a link to the mix in each player. A page has its own bar, because a dialog blocks all things outside it. */
export function MixBar() {
  const { open, loaded, list, playing, talks, blocked, by } = useRadio(), mix = list.find((m) => m.page === loaded);
  if (!mix || open) return null;
  const stop = <button type="button" className="stop-mix" aria-label="Stop the mix" title="Stop the mix" onClick={radio.stop}><Icon d="M6 6l12 12M18 6L6 18" /></button>;
  if (talks === false || blocked) return stop;
  return (
    <div className="mix-line" role="group" aria-label="Radio">
      <button type="button" aria-label={playing ? 'Pause' : 'Play'} title={`${playing ? 'Pause' : 'Play'} (M)`} onClick={radio.tap}><Icon d={playing ? 'M8.5 6v12M15.5 6v12' : 'M8 5.5l10.5 6.5L8 18.5z'} /></button>
      <a href={mix.page} target="_blank" rel="noopener" title="Open this mix on SoundCloud"><b>{mix.title}</b><small>{by && by !== mix.artist ? <><span className="artist">{`${mix.artist}, `}</span><span><i>from </i>{by}</span></> : <span>{mix.artist}</span>}<span className="cloud"><i> on </i>SoundCloud</span></small></a>
      {stop}
    </div>
  );
}

/** All mixes with their names. A click plays a mix, and a click on the present one is pause or play. */
function List() {
  const { list, page, loaded, talks, playing } = useRadio(), box = useRef<HTMLUListElement>(null!);
  useLayoutEffect(() => { // the present mix must be visible
    const all = box.current, row = all.querySelector<HTMLElement>('[aria-current]')!.parentElement!, top = row.offsetTop - all.offsetTop;
    all.scrollTop = Math.min(top, Math.max(all.scrollTop, top + row.offsetHeight - all.clientHeight));
  }, [list, page]);
  const walk = (e: KeyEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = [...box.current.querySelectorAll<HTMLElement>('.mix')], i = rows.indexOf((e.target as Element).closest('li')!.querySelector<HTMLElement>('.mix')!);
    rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length].focus();
    e.preventDefault();
  };
  return (
    <ul className="mixes" aria-label="Mixes" ref={box} onKeyDown={walk}>
      {list.map((m) => {
        const here = m.page === page, name = `${m.title}, ${m.artist}`, verb = playing ? 'Pause' : 'Play';
        return (
          <li key={m.page}>
            <button type="button" className="mix" aria-current={here || undefined} aria-label={here && talks ? `${verb} ${name}` : name} title={here && talks ? `${verb} (M)` : undefined}
              onClick={() => { if (loaded !== m.page) radio.choose(m.page); else if (talks) radio.press(); }}>
              <b>{m.title}</b><span>{m.artist}</span>{here && talks !== false && <Icon d={playing ? 'M8.5 6v12M15.5 6v12' : 'M8 5.5l10.5 6.5L8 18.5z'} />}
            </button>
            {own(m) && <button type="button" className="remove" aria-label={`Remove ${m.title}`} title="Remove" onClick={() => radio.remove(m.page)}><Icon d="M6 6l12 12M18 6L6 18" /></button>}
          </li>
        );
      })}
    </ul>
  );
}

/** The visitor adds a mix. It stays on this device. A mix for everybody is only a link to our form: nothing goes there by itself. */
function Add({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState(''), [fault, setFault] = useState<string | null>(null), input = useRef<HTMLInputElement>(null!);
  useEffect(() => input.current.focus({ preventScroll: true }), []);
  const add = (e: FormEvent) => {
    e.preventDefault();
    const fault = radio.add(text);
    if (fault) { setFault(fault); input.current.focus(); } else onDone();
  };
  return (
    <form className="add" noValidate onSubmit={add}>
      <label htmlFor="mix-address">Address of a mix on SoundCloud</label>
      <div><input ref={input} id="mix-address" type="text" inputMode="url" value={text} maxLength={500} placeholder="https://soundcloud.com/..." autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="done"
        aria-invalid={!!fault} aria-describedby="mix-note" onChange={(e) => { setText(e.target.value); setFault(null); }} /><button type="submit">Add</button></div>
      <p id="mix-note" role={fault ? 'alert' : undefined}>{fault ?? 'Only you see it. It stays in this browser.'}</p>
      <p><a href={contact.feedback} target="_blank" rel="noopener">Suggest a mix for everyone</a>: we get it and choose.</p>
    </form>
  );
}

/** On a phone, the question is one line, because the panel covers the car. */
function Line() {
  return (
    <section className="offer" aria-label="Radio">
      <p><b>Play music from SoundCloud?</b> It can follow you, and it then loads on each visit.</p>
      <button type="button" onClick={radio.yes}>Yes</button><button type="button" onClick={radio.no}>No</button>
    </section>
  );
}

/** `page`: a page covers the room. In "All cars", the letters go to the search. `ready`: the first car is there. */
export function Radio({ bare, page: above, ready, phone }: { bare: boolean; page: 'all' | 'other' | null; ready: boolean; phone: () => boolean }) {
  const { open, cloud, asked, offer, list, page, loaded, auto, talks, blocked, volume } = useRadio(), theirs = talks === false || blocked; // the person needs the buttons of SoundCloud
  const [adding, setAdding] = useState(false), box = useRef<HTMLElement>(null), adds = useRef<HTMLButtonElement>(null), pull = usePull(box as RefObject<HTMLElement>, () => radio.show(false));
  useEffect(() => { if (open && (bare || above)) radio.show(false); }, [bare, above]); // eslint-disable-line
  const room = asked || (!bare && !above); // the question needs the room, but the music does not
  useEffect(() => {
    if (!ready || !room) return;
    const timer = window.setTimeout(() => radio.begin(phone()), 1200); // first the car, alone
    return () => clearTimeout(timer);
  }, [ready, room]); // eslint-disable-line
  useEffect(() => { if (!open) setAdding(false); }, [open]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'm' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !typing(e) && above !== 'all') radio.toggle();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [above]);

  useEffect(() => { if (open && !offer) box.current!.focus({ preventScroll: true }); }, [open]); // eslint-disable-line -- a question that comes by itself does not take the focus
  useEffect(() => {
    if (!open) return;
    const press = (e: Event) => { const t = e.target as Element; if (!box.current?.contains(t) && !t.closest(offer ? '.looks, .tune, .stage' : '.looks, .tune')) radio.show(false); }; // a visitor can turn the car and answer later
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (typing(e) && !adding)) return;
      e.stopPropagation();
      if (adding) { setAdding(false); adds.current?.focus(); } else { radio.show(false); opener(); }
    };
    addEventListener('pointerdown', press, true); addEventListener('keydown', key, true);
    return () => { removeEventListener('pointerdown', press, true); removeEventListener('keydown', key, true); };
  }, [open, adding, offer]);
  useEffect(() => {
    if (!offer || open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') radio.later(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [offer, open]);
  useEffect(() => { if (open && !offer && document.activeElement === document.body) box.current!.focus({ preventScroll: true }); }, [open, cloud, adding, page, blocked]); // the button that had the focus went away

  // A page is a dialog in the top layer. If the player of SoundCloud must be visible, it goes above the page. It stays at its place in the document, because a move loads it again.
  useLayoutEffect(() => {
    const e = box.current;
    if (!e || !loaded || !above || !theirs || !('showPopover' in e)) return;
    e.popover = 'manual'; e.showPopover();
    return () => { e.hidePopover(); e.removeAttribute('popover'); };
  }, [!loaded, above, theirs]); // eslint-disable-line

  if (!list.length || (!open && !loaded)) return offer && !bare && !above && list.length ? <Line /> : null;
  return (
    <section className={open ? 'panel radio' : theirs ? 'mix-bar' : 'mix-bar ours'} ref={box} tabIndex={-1} aria-label={open ? 'Radio' : 'The SoundCloud player'} onKeyDown={(e) => { if (/^(Arrow|Home|End)/.test(e.key)) e.nativeEvent.stopPropagation(); }}>
      {/* This must stay the first element, in the panel and in the bar: then it is the same iframe, and the mix continues. Each mix has a new iframe, because a new address in the old one adds a step to the Back button. */}
      {loaded && <iframe key={loaded} ref={radio.frame} src={player(loaded, auto)} title="SoundCloud player" tabIndex={open || theirs ? undefined : -1} allow="autoplay" referrerPolicy="strict-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" />}
      {open && <div className="grab" {...pull} />}
      {open && !cloud && (
        <div className="ask">
          <h3>Load SoundCloud?</h3>
          <p>The music comes from SoundCloud, not from us. SoundCloud gets your IP address, stores data in your browser and can follow you. After a yes, it also loads on your next visits, until you turn it off.</p>
          <div><button type="button" onClick={radio.yes}>Load SoundCloud</button><button type="button" onClick={() => { radio.no(); opener(); }}>No music</button></div>
        </div>
      )}
      {open && cloud && (
        <>
          {blocked && <p className="note" role="status">Press play in the player above.</p>}
          {adding ? <Add onDone={() => setAdding(false)} /> : (
            <>
              <List />
              {canVolume && talks !== false && <div className="volume"><Icon d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /><input type="range" aria-label="Volume" min="0" max="1" step="0.01" value={volume} style={{ '--v': `${volume * 100}%` } as CSSProperties} onChange={(e) => radio.volume(e.target.valueAsNumber)} /></div>}
            </>
          )}
          <div className="under"><button type="button" ref={adds} onClick={() => setAdding((a) => !a)}>{adding ? 'Cancel' : 'Add a mix'}</button>{/* On phones, the small player has no place for this. */}{loaded && <button type="button" className="stop-here" onClick={() => { radio.stop(); radio.show(false); opener(); }}>Stop the mix</button>}<button type="button" onClick={radio.turnOff}>Turn off SoundCloud</button></div>
        </>
      )}
      {!open && blocked && <span className="tap" role="status">Press play</span>}
      {!above && <MixBar />}
    </section>
  );
}
