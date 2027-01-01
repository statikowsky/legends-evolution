// Takes the front, the side and the back of a car in our room, to compare with the original model. Start `npm run dev` first.
// Use: node scripts/take-views.mjs <slug> <folder>
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withShowroom } from './browser.mjs';

const [slug, folder] = process.argv.slice(2);
if (!slug || !folder) throw new Error('Give the slug of the car and a folder for the pictures.');
await mkdir(folder, { recursive: true });
await withShowroom(async ({ showCar, drag, picture }) => {
  await showCar(slug);
  for (const [name, degrees] of [['three-quarter', 0], ['front', 50], ['side', 90], ['back', 90], ['back-three-quarter', 35]]) {
    if (degrees) await drag(degrees);
    const file = join(folder, `${slug}-${name}.png`);
    await writeFile(file, await picture({ x: 300, y: 120, width: 1200, height: 640 }));
    console.log(file);
  }
});
