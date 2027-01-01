// Makes public/share.jpg (the picture for a shared link), and brand/banner.jpg and brand/page.jpg (for README.md).
// Start `npm run dev` first. Use: node scripts/make-share-picture.mjs
import sharp from 'sharp';
import { withShowroom } from './browser.mjs';

await withShowroom(async ({ showCar, run, picture }) => {
  await showCar('ford-gt40', 'film');
  await run(`document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;z-index:9;left:84px;top:118px;font:400 33px Barlow;color:#d3d8dd"><img id="big" src="/brand/logo.png" width="560" style="display:block;margin-bottom:20px"><span style="margin-left:12px">The history of cars in 3D</span></div>'); document.getElementById('big').decode()`);
  await sharp(await picture({ x: 0, y: 40, width: 1600, height: 840 })).resize(1200, 630).jpeg({ quality: 86 }).toFile('public/share.jpg');

  await showCar('porsche-911-turbo-930', 'film');
  await run(`document.head.lastElementChild.remove()`); // shows the interface again
  await sharp(await picture({ x: 0, y: 0, width: 1600, height: 1000 })).jpeg({ quality: 86 }).toFile('brand/page.jpg');
});
const back = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="480"><defs><radialGradient id="a" cy="0.3" r="0.7"><stop stop-color="#3d4650"/><stop offset="1" stop-color="#14181c"/></radialGradient></defs><rect width="1600" height="480" fill="url(#a)"/></svg>');
await sharp(back).composite([{ input: await sharp('brand/logo.png').resize(880).toBuffer() }]).jpeg({ quality: 90 }).toFile('brand/banner.jpg');
console.log('share.jpg, banner.jpg, page.jpg');
