import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/300.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import './style.css';
import { App } from './App';
import { fail } from './opening';

createRoot(document.getElementById('root')!, { onUncaughtError: fail }).render(<App />);
