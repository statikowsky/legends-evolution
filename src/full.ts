// Full screen. The browser also ends it with Esc. Safari on the iPhone does not have it for a page, so there is no button.
import { useEffect, useState } from 'react';

export const canFull = !!document.fullscreenEnabled;
export const toggleFull = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); };

export function useFull() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  return full;
}
