// A sheet from the bottom of a phone closes when you pull it down. Give the result to the handle of the sheet.
import { useRef, type PointerEvent, type RefObject } from 'react';

export function usePull(sheet: RefObject<HTMLElement>, onClose: () => void) {
  const from = useRef<number | null>(null), pulled = (e: PointerEvent) => Math.max(0, e.clientY - from.current!);
  const drop = (e: PointerEvent) => { if (from.current === null) return; const far = pulled(e) > 60; from.current = null; sheet.current.style.translate = ''; if (far) onClose(); };
  return {
    onPointerDown: (e: PointerEvent) => { if (e.pointerType === 'mouse') return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: PointerEvent) => { if (from.current !== null) sheet.current.style.translate = `0 ${pulled(e)}px`; },
    onPointerUp: drop, onPointerCancel: drop,
  };
}
