import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/300.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import './style.css';
import { App } from './App';
import { fail } from './opening';

// Only on the development server: /?wait=4 loads each car 4 seconds later, to look at its ghost.
const wait = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('wait')) * 1000 : 0;
if (wait) { const get = window.fetch; window.fetch = async (what, how) => { if ((what instanceof Request ? what.url : String(what)).endsWith('.glb')) await new Promise((done) => setTimeout(done, wait)); return get(what, how); }; }

createRoot(document.getElementById('root')!, { onUncaughtError: fail }).render(<App />);
