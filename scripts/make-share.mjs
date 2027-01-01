// Makes public/share.jpg, the picture that a chat shows when a person shares the link: the first car at night, with our logo.
// Start `npm run dev` first. Use: node scripts/make-share.mjs [<slug>] [<file>]
import sharp from 'sharp';
import { sleep, withShowroom } from './browser.mjs';

const [slug = 'alfa-romeo-33-stradale', file = 'public/share.jpg'] = process.argv.slice(2);
const clip = { x: 396, y: 112, width: 1040, height: 546 }; // 1200 x 630, the size that most chats expect
await withShowroom(async ({ showCar, run, picture }) => {
  await showCar(slug, 'night');
  await run(`document.body.insertAdjacentHTML('beforeend', '<img src="logo.webp" style="position:fixed;z-index:9;left:${clip.x + 38}px;top:${clip.y + 34}px;width:312px">')`);
  await sleep(1200);
  await sharp(await picture(clip)).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true }).toFile(file);
  console.log(file);
}, 2);
