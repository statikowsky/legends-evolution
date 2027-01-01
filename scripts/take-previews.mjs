// Takes the small car pictures in our own room, for the row of cars. Start `npm run dev` first.
// Use: node scripts/take-previews.mjs <slug> [<slug>...]
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { withShowroom } from './browser.mjs';

const slugs = process.argv.slice(2);
if (!slugs.length) throw new Error('Give one or more car slugs.');
await withShowroom(async ({ showCar, picture }) => {
  for (const slug of slugs) {
    await showCar(slug);
    // A car longer than 4.6 m needs a wider picture. Its front comes nearer to the camera, so the picture also moves to the left.
    // `previewScale` in car.json gives more room, for example for a high van.
    const { lengthMm, previewScale } = JSON.parse(await readFile(`cars/models/${slug}/car.json`, 'utf8')), k = previewScale ?? Math.max(1, lengthMm / 4600);
    const width = Math.round(992 * k), height = Math.round(558 * k);
    await sharp(await picture({ x: Math.round(901 - 150 * (k - 1) - width / 2), y: Math.round(409 - height / 2), width, height })).resize(480, 270).webp({ quality: 80 }).toFile(`public/previews/${slug}.webp`);
    console.log(slug);
  }
});
