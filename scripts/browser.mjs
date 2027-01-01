// Opens a page of the dev server in a hidden Chrome, for scripts that take pictures.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const site = process.env.SITE ?? 'http://localhost:5183', port = Number(process.env.CHROME_PORT ?? 9700);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Calls work({ showCar, run, drag, picture }) and then closes the browser. The window is 1600 x 1000. A density of 2 gives pictures with twice the pixels. */
export async function withShowroom(work, density = 1) {
  const profile = await mkdtemp(join(tmpdir(), 'showroom-'));
  const browser = spawn(chrome, ['--headless=new', '--no-first-run', '--use-angle=metal', '--force-prefers-reduced-motion', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
  const closed = new Promise((r) => browser.on('exit', r));
  try {
    let page;
    for (let i = 0; i < 40 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
    if (!page) throw new Error('Chrome did not start.');
    const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
    await new Promise((r) => (socket.onopen = r));
    socket.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.method === 'Runtime.exceptionThrown') console.error('Page error:', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
      waiting.get(d.id)?.(d.result);
    };
    let id = 0;
    const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params })); });
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: density, mobile: false });
    const mouse = (type, x, buttons) => send('Input.dispatchMouseEvent', { type, x, y: 300, button: 'left', buttons, clickCount: 1 });
    await work({
      /** Shows one car without the interface. */
      async showCar(slug, look = 'studio') {
        await send('Page.navigate', { url: 'about:blank' });
        await send('Page.navigate', { url: `${site}/?look=${look}#${slug}` });
        await sleep(5000);
        const { result } = await send('Runtime.evaluate', { expression: 'location.hash' });
        if (result.value !== `#${slug}`) throw new Error(`The page does not show this car: ${slug}`);
        await send('Runtime.evaluate', { expression: `document.head.insertAdjacentHTML('beforeend', '<style>.ui,.hide,.radio,.offer,.mix-bar,.stage::after{display:none!important}</style>')` });
        await sleep(300);
      },
      /** Runs code in the page. */
      run: (expression) => send('Runtime.evaluate', { expression, awaitPromise: true }),
      /** Moves the camera around the car. A positive angle goes toward the front. */
      async drag(degrees) {
        const dx = (degrees / 360) * 1000, from = 800 - dx / 2;
        await mouse('mousePressed', from, 1);
        for (let k = 1; k <= 12; k++) { await mouse('mouseMoved', from + (dx * k) / 12, 1); await sleep(16); }
        await mouse('mouseReleased', from + dx, 0);
        await sleep(1200);
      },
      async picture(clip) { return Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).data, 'base64'); },
    });
  } finally {
    browser.kill();
    await closed;
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
