import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Gives the page a list of the files in public/models and public/badges, so that it shows only the cars and badges that it has. */
function models(): Plugin {
  const id = '\0virtual:models';
  let folder = '', badges = '';
  const list = (from: string, end: string) => JSON.stringify(existsSync(from) ? readdirSync(from).filter((f) => f.endsWith(end)).map((f) => f.slice(0, -end.length)) : []);
  return {
    name: 'models',
    configResolved(config) { folder = join(config.publicDir, 'models'); badges = join(config.publicDir, 'badges'); },
    resolveId: (name) => (name === 'virtual:models' ? id : undefined),
    load: (name) => (name === id ? `export default ${list(folder, '.glb')}; export const badges = ${list(badges, '.webp')};` : undefined),
    configureServer(server) {
      const changed = (file: string) => {
        const own = server.moduleGraph.getModuleById(id);
        if (!own || !((file.startsWith(folder) && file.endsWith('.glb')) || (file.startsWith(badges) && file.endsWith('.webp')))) return;
        server.moduleGraph.invalidateModule(own);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', changed).on('unlink', changed);
    },
  };
}

// The relative base lets the page work in a folder, for example on GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react(), models()],
  server: { watch: { ignored: ['**/.claude/**', '**/.publish/**'] } },
  build: { chunkSizeWarningLimit: 1400, license: true },
});
