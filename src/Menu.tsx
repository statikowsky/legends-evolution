// The menu of the phones: the looks, the animations and everything else that has its own place on a large screen.
import { useEffect, useRef, useState } from 'react';
import { Moves, type Props } from './Controls';
import { canFull, toggleFull, useFull } from './full';
import { Icon } from './icons';
import { looks, type Look } from './looks/looks';
import { radio, useRadio } from './mixes';
import { usePull } from './pull';

/** Two lists of looks can be on the page, and each one needs its own `name`. */
export const Looks = ({ name, look, onLook }: { name: string; look: Look; onLook: (look: Look) => void }) => (
  <fieldset className="looks" aria-label="Look">
    {looks.map((l) => <label key={l.id}><input type="radio" name={name} checked={l.id === look} onChange={() => onLook(l.id)} />{l.name}</label>)}
  </fieldset>
);

type Own = { open: boolean; onOpen: (open: boolean) => void; look: Look; onLook: (look: Look) => void; onAbout: () => void };

export function Menu({ open, onOpen, look, onLook, turning, onTurn, set, last, tour, onPlay, onTour, onDuel, onAbout }: Own & Pick<Props, 'turning' | 'onTurn' | 'set' | 'last' | 'tour' | 'onPlay' | 'onTour' | 'onDuel'>) {
  const [moves, setMoves] = useState(false), box = useRef<HTMLDivElement>(null!), key = useRef<HTMLButtonElement>(null!); // `moves`: the list of animations
  const close = () => onOpen(false), pull = usePull(box, close), full = useFull(), { list } = useRadio();
  useEffect(() => {
    if (!open) return;
    setMoves(false);
    const press = (e: PointerEvent) => { const t = e.target as Node; if (!box.current.contains(t) && !key.current.contains(t) && !(t as Element).closest?.('.mix-bar')) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); close(); key.current.focus({ preventScroll: true }); };
    addEventListener('pointerdown', press, true); addEventListener('keydown', esc, true);
    return () => { removeEventListener('pointerdown', press, true); removeEventListener('keydown', esc, true); };
  }, [open]); // eslint-disable-line
  const then = (work: () => void) => () => { close(); work(); };
  return (
    <>
      <button type="button" className="menu-key" ref={key} aria-label={open ? 'Close the menu' : 'Menu'} aria-expanded={open} aria-controls="menu" onClick={() => onOpen(!open)}><Icon name={open ? 'cross' : 'menu'} /></button>
      <div className={open ? 'sheet up' : 'sheet'} id="menu" role="group" aria-label="Menu" ref={box} inert={!open}>
        <div className="grab" {...pull} />
        {moves ? (
          <>
            <button type="button" className="moves" autoFocus onClick={() => setMoves(false)}><Icon name="back" />Animations</button>
            <div className="choices"><Moves set={set} last={last} tour={tour} onPlay={(a) => { close(); onPlay(a); }} onTour={onTour} /></div>
          </>
        ) : (
          <>
            <Looks name="menu-look" look={look} onLook={onLook} />
            <div className="choices">
              <button type="button" onClick={() => setMoves(true)}><Icon name="play" />Animations<Icon name="go" /></button>
              <label><Icon name="turn" />Turntable<input type="checkbox" role="switch" checked={turning} onChange={onTurn} /><i /></label>
              {list.length > 0 && <button type="button" onClick={then(() => radio.show(true))}><Icon name="radio" />Radio</button>}
              {canFull && <label><Icon name="full" />Full screen<input type="checkbox" role="switch" checked={full} onChange={() => { close(); toggleFull(); }} /><i /></label>}
              <button type="button" onClick={then(onDuel)}><Icon name="duel" />Duel</button>
              <button type="button" onClick={then(onAbout)}><Icon name="about" />About</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
