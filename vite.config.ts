import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Gives the page a list of the files in public/models, so that it shows only the cars that it has. */
function models(): Plugin {
  const id = '\0virtual:models';
  let folder = '';
  return {
    name: 'models',
    configResolved(config) { folder = join(config.publicDir, 'models'); },
    resolveId: (name) => (name === 'virtual:models' ? id : undefined),
    load: (name) => (name === id ? `export default ${JSON.stringify(readdirSync(folder).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)))};` : undefined),
    configureServer(server) {
      const changed = (file: string) => {
        const list = server.moduleGraph.getModuleById(id);
        if (!list || !file.startsWith(folder) || !file.endsWith('.glb')) return;
        server.moduleGraph.invalidateModule(list);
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
