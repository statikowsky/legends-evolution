import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Car, Paint } from './data/cars';
import { own, toHex, toHue, type Hue } from './paint';

type Props = { car: Car; paint: Paint; onPaint: (paint: Paint) => void };

/** The paints of the maker, and one more for the color of the visitor. */
export function Paints({ car, paint, onPaint }: Props) {
  const [open, setOpen] = useState(false), box = useRef<HTMLFieldSetElement>(null!), mine = own.is(paint);
  useEffect(() => {
    if (!open) return;
    // The car can turn while the panel is open: this shows the color in the light. All other places close the panel.
    const outside = (e: Event) => { const at = e.target as Element; if (!box.current.contains(at) && !at.closest?.('.stage')) setOpen(false); };
    addEventListener('pointerdown', outside, true);
    return () => removeEventListener('pointerdown', outside, true);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); box.current.querySelector<HTMLElement>('.own input')?.focus(); e.nativeEvent.stopPropagation(); }
  };
  const count = car.paints.length + (car.fixed ? 0 : 1), ready = own.of(car.slug);

  return (
    <fieldset className="paints" ref={box} onKeyDown={keys} style={{ '--n': count } as CSSProperties}>
      <legend className="tag">Paint: {paint.name} {paint.code}</legend>
      {car.paints.map((p) => (
        <label key={p.name} style={{ '--c': p.color } as CSSProperties}>
          <input type="radio" name="paint" checked={p === paint} onChange={() => { setOpen(false); onPaint(p); }} aria-label={p.name} />
        </label>
      ))}
      {!car.fixed && (
        <label className={ready ? 'own made' : 'own'} style={{ '--c': ready?.color } as CSSProperties} title="Your color">
          <input type="radio" name="paint" checked={mine} aria-label="Your color" aria-expanded={open} onChange={() => onPaint(ready ?? own.mix(paint.color, paint.metalness))} onClick={() => setOpen((o) => !(o && mine))} />
        </label>
      )}
      {open && mine && <Mixer paint={paint} onPaint={onPaint} onDone={() => { setOpen(false); box.current.querySelector<HTMLElement>('.own input')?.focus({ preventScroll: true }); }} />}
    </fieldset>
  );
}

/** Three lines for the color, and the finish. The car shows each change at once. */
function Mixer({ paint, onPaint, onDone }: { paint: Paint; onPaint: (paint: Paint) => void; onDone: () => void }) {
  const [hue, setHue] = useState<Hue>(() => toHue(paint.color)), [h, s, v] = hue; // a gray has no hue: this keeps the last one
  const set = (part: number, value: number) => { const next = hue.map((old, i) => (i === part ? value : old)) as Hue; setHue(next); onPaint(own.mix(toHex(next), paint.metalness)); };
  const lines: [name: string, value: number, most: number, line: string][] = [
    ['Color', h, 359, 'linear-gradient(90deg, #c33, #bb3 17%, #3a3 33%, #3aa 50%, #44c 67%, #b3b 83%, #c33)'],
    ['Strength', s, 1, `linear-gradient(90deg, ${toHex([h, 0, Math.max(v, 0.25)])}, ${toHex([h, 1, Math.max(v, 0.25)])})`],
    ['Brightness', v, 1, `linear-gradient(90deg, #000, ${toHex([h, s, 1])})`],
  ];
  const shiny = paint.metalness > 0.2;

  return (
    <div className="panel mixer" role="group" aria-label="Your color" onKeyDown={(e) => { if (/^(Arrow|Home|End)/.test(e.key)) e.nativeEvent.stopPropagation(); }}>
      {lines.map(([name, value, most, line], i) => (
        <div className="line" key={name}><span className="tag">{name}</span><input type="range" aria-label={name} min="0" max={most} step={most / 359} value={value} style={{ '--line': line } as CSSProperties} onChange={(e) => set(i, e.target.valueAsNumber)} /></div>
      ))}
      <div className="finish">
        {(['Solid', 'Metallic'] as const).map((name) => <button key={name} type="button" aria-pressed={shiny === (name === 'Metallic')} onClick={() => onPaint(own.mix(paint.color, name === 'Metallic' ? 0.6 : 0))}>{name}</button>)}
        <button type="button" className="done" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
