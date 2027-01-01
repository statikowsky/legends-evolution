import { useEffect, useState } from 'react';

const names = (text: string) => [...text.matchAll(/assets\/index-[\w-]+\.(?:js|css)/g)].map((m) => m[0]).sort().join();
const FIRST = 10 * 60e3, AGAIN = 30 * 60e3; // ms

/** Looks sometimes if there is a new version of the page, and offers it. It reads only our own start file, and it never opens the page again by itself. */
export function Update() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const mine = names(document.head.innerHTML);
    if (!mine || ready) return; // the development server has no such files
    let last = Date.now();
    const look = async () => {
      if (document.hidden || Date.now() - last < FIRST) return;
      last = Date.now();
      try {
        const answer = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' }), now = answer.ok ? names(await answer.text()) : '';
        if (now && now !== mine) setReady(true);
      } catch { /* no network: try again later */ }
    };
    const timer = setInterval(look, AGAIN);
    document.addEventListener('visibilitychange', look); // a person comes back to the tab
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [ready]);
  return (
    <div className="update" role="status">
      {ready && <p>A new version is ready. <button type="button" onClick={() => location.reload()}>Refresh</button>
        <button type="button" className="later" aria-label="Close this message" onClick={() => setReady(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></p>}
    </div>
  );
}
