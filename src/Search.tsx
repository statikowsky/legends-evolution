// The search at the top of the room. It shows some cars at once, and the page "All cars" has all of them.
import { useEffect, useRef, useState } from 'react';
import { cars } from './cars';
import { find } from './find';
import { small } from './flight';

const SOME = 5, tries = ['Porsche', 'Japan', '1960s', 'James Bond'];

export function Search({ hidden, onSelect, onAll }: { hidden: boolean; onSelect: (index: number) => void; onAll: (text: string) => void }) {
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null!), input = useRef<HTMLInputElement>(null!);
  const asked = text.trim() !== '', { found, told } = find(text), some = found.slice(0, SOME), more = found.length > SOME, last = some.length - (more ? 0 : 1);
  const close = () => { setOpen(false); setText(''); setAt(0); input.current.blur(); };
  const take = (i: number) => { if (i < some.length) onSelect(some[i]); else if (more) onAll(text.trim()); else return; close(); };

  useEffect(() => { if (hidden) close(); }, [hidden]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { // "/" starts the search. On a phone, this line is not there, and App opens the page "All cars".
      if (e.key !== '/' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]') || !input.current.offsetParent) return;
      e.preventDefault(); e.stopImmediatePropagation(); input.current.focus();
    };
    const press = (e: PointerEvent) => { if (!box.current.contains(e.target as Node)) setOpen(false); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', press, true);
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', press, true); };
  }, []);

  return (
    <div className="find" ref={box} role="search" onBlur={(e) => { if (e.relatedTarget && !box.current.contains(e.relatedTarget)) setOpen(false); }}>
      <label>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.3 15.3L20.5 20.5" /></svg>
        <input ref={input} type="text" value={text} placeholder={`Search ${cars.length} cars`} aria-label="Find a car" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
          role="combobox" aria-expanded={open && asked} aria-controls="found" aria-activedescendant={open && asked && last >= 0 ? `found-${at}` : undefined}
          onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setAt(0); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
            else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, Math.min(last, at + (e.key === 'ArrowDown' ? 1 : -1)))); }
            else if (e.key === 'Enter' && asked) { e.preventDefault(); take(at); }
          }} />
        <kbd aria-hidden="true">/</kbd>
      </label>
      {open && !asked && (
        <div className="panel tries"><p>Try a name, a year or a country</p>
          {tries.map((t) => <button type="button" key={t} onClick={() => { setText(t); setAt(0); input.current.focus(); }}>{t}</button>)}
        </div>
      )}
      {open && asked && (
        <div className="panel found-list" id="found" role="listbox" aria-label="Cars">
          {some.map((i, n) => (
            <button type="button" key={cars[i].slug} id={`found-${n}`} role="option" aria-selected={n === at} tabIndex={-1} onPointerMove={() => { if (n !== at) setAt(n); }} onClick={() => take(n)}>
              <img src={small(cars[i].slug)} alt="" width="84" height="47" /><span>{cars[i].model}{cars[i].chassis && ` ${cars[i].chassis}`}<small>{cars[i].year} {cars[i].make}, {cars[i].country}</small></span>
            </button>
          ))}
          {more && <button type="button" className="rest" id={`found-${SOME}`} role="option" aria-selected={at === SOME} tabIndex={-1} onPointerMove={() => { if (at !== SOME) setAt(SOME); }} onClick={() => take(SOME)}>See all {found.length} cars</button>}
          {told && found.length > 0 && <p>These words are in the descriptions.</p>}
          {!found.length && <p role="status">No car found. Try a name, a year or a country.</p>}
        </div>
      )}
    </div>
  );
}
