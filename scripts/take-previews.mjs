// Takes two pictures of each car in our own room: a small one for the rows of cars, and a large one in the Film look for the pages of the collections.
// Start `npm run dev` first. Use: node scripts/take-previews.mjs <slug> [<slug>...]
import { readFile, readdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { withShowroom } from './browser.mjs';

const slugs = process.argv.slice(2);
if (!slugs.length) throw new Error('Give one or more car slugs.');
// A car longer than 4.6 m needs a wider small picture. Its front comes nearer to the camera, so the picture also moves to the left.
// `previewScale` in car.json gives more room, for example for a high van.
const scale = async (slug) => { const { lengthMm, previewScale } = JSON.parse(await readFile(`cars/models/${slug}/car.json`, 'utf8')); return previewScale ?? Math.max(1, lengthMm / 4600); };
await withShowroom(async ({ showCar, picture }) => {
  for (const slug of slugs) {
    const k = await scale(slug), width = Math.round(992 * k), height = Math.round(558 * k);
    await showCar(slug);
    await sharp(await picture({ x: Math.round(901 - 150 * (k - 1) - width / 2), y: Math.round(409 - height / 2), width, height })).resize(480, 270).webp({ quality: 80 }).toFile(`public/previews/${slug}.webp`);
    await showCar(slug, 'film');
    await sharp(await picture({ x: 0, y: 0, width: 1600, height: 1000 })).webp({ quality: 74 }).toFile(`public/stages/${slug}.webp`);
    console.log(slug);
  }
});
// The flight of a car from its small picture to the room needs the scales that are not 1.
const all = (await readdir('public/models')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort(), wide = [];
for (const slug of all) { const k = await scale(slug); if (k > 1) wide.push(`  '${slug}': ${+k.toFixed(3)},\n`); }
await writeFile('src/data/pictures.ts', `// scripts/take-previews.mjs writes this file. Some cars need a wider small picture: 1.1 is 10 % wider.\nexport const scales: Record<string, number> = {\n${wide.join('')}};\n`);
