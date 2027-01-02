// The car flies between the room and its picture on a page.
import { room } from './room';
import { scales } from './data/pictures';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !('showPopover' in HTMLElement.prototype);
const base = import.meta.env.BASE_URL, ease = 'cubic-bezier(0.6, 0, 0.15, 1)';
export const small = (slug: string) => `${base}previews/${slug}.webp`, large = (slug: string) => `${base}stages/${slug}.webp`;

type Box = { x: number; y: number; w: number; h: number };
/* The large picture: its size, the middle of the car in it, and the pixels for one meter. scripts/take-previews.mjs takes both pictures with the same camera. */
const LARGE = { w: 1600, h: 1000, x: 912, y: 400, meter: 209.9 };
/** The part of the large picture that the small picture shows. */
const part = (slug: string): Box => { const k = scales[slug] ?? 1; return { x: 901 - 150 * (k - 1) - 496 * k, y: 409 - 279 * k, w: 992 * k, h: 558 * k }; };
/** The part of the large picture that an image on the page shows. */
const shows = (img: HTMLElement, r: DOMRect): Box => {
  if (!('wide' in img.dataset)) return part(img.dataset.slug!);
  const k = Math.max(r.width / LARGE.w, r.height / LARGE.h), [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100), w = r.width / k, h = r.height / k;
  return { x: (LARGE.w - w) * px, y: (LARGE.h - h) * py, w, h };
};
const find = (box: Element, slug: string) => [...box.querySelectorAll<HTMLElement>(`[data-slug="${slug}"]`)].find((e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.top > -r.height * 0.3 && r.bottom < innerHeight + r.height * 0.3 && r.left > -r.width * 0.3 && r.right < innerWidth + r.width * 0.3;
});

let flyer: HTMLElement | null = null, photo: { slug: string; picture: HTMLCanvasElement; at: ReturnType<typeof room.place>; w: number; h: number } | null = null, ready = () => {};
const clear = () => { flyer?.remove(); flyer = null; room.flying = false; };
/** A picture above all things, also above an open dialog. */
const lift = (picture: HTMLElement, x: number, y: number, w: number, h: number) => {
  clear();
  flyer = document.createElement('div'); flyer.className = 'flyer'; flyer.popover = 'manual'; flyer.ariaHidden = 'true';
  Object.assign(picture.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  flyer.append(picture); document.body.append(flyer); flyer.showPopover();
  return flyer;
};
/** The picture (w by h, at x and y) moves and is cut, so that its part "from" agrees with the rectangle "to". */
const pose = (x: number, y: number, w: number, h: number, from: Box, to: DOMRect) => {
  const k = to.width / from.w;
  return { transform: `translate(${to.x - x - from.x * k}px, ${to.y - y - from.y * k}px) scale(${k})`, clipPath: `inset(${from.y}px ${w - from.x - from.w}px ${h - from.y - from.h}px ${from.x}px round ${3 / k}px)` };
};
const flat = { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)' };
/** A part of the large picture, as a part of the photo of the room. */
const inPhoto = (b: Box, at: { x: number; y: number; meter: number }): Box => { const k = at.meter / LARGE.meter; return { x: at.x + (b.x - LARGE.x) * k, y: at.y + (b.y - LARGE.y) * k, w: b.w * k, h: b.h * k }; };

/** Before a page opens: keep a photo of the room. */
export const leaveRoom = (slug: string) => {
  const picture = still ? null : room.copy();
  photo = picture && { slug, picture, at: room.place(), w: innerWidth, h: innerHeight };
};

/** The page is open: the car flies from the room to its small picture, and the other pictures come from all sides. Gives false if there is no flight. */
export function toPage(box: HTMLElement): boolean {
  if (!photo) return false;
  const { slug, picture, at, w, h } = photo, goal = find(box, slug), f = lift(picture, 0, 0, w, h), r = goal?.getBoundingClientRect();
  const cx = r ? r.x + r.width / 2 : w / 2, cy = r ? r.y + r.height / 2 : h / 2;
  for (const e of box.querySelectorAll<HTMLElement>('.cell, .card')) {
    const b = e.getBoundingClientRect();
    if (b.top > h || b.bottom < 0 || b.left > w || b.right < 0 || e.contains(goal ?? null)) continue;
    const dx = b.x + b.width / 2 - cx, dy = b.y + b.height / 2 - cy;
    e.animate({ opacity: [0, 1], transform: [`translate(${dx * 0.9}px, ${dy * 0.9}px) scale(1.5)`, 'none'] }, { duration: 900, delay: 110 + Math.hypot(dx, dy) * 0.12, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'backwards' });
  }
  for (const e of box.querySelectorAll('header, .about, .wall nav, .groups h3, .hero > div, .items li')) if (!e.contains(goal ?? null)) e.animate({ opacity: [0, 1] }, { duration: 420, delay: 560, fill: 'backwards' });
  if (goal && r) {
    goal.style.visibility = 'hidden';
    const over = () => { goal.style.visibility = ''; };
    picture.animate([flat, pose(0, 0, w, h, inPhoto(shows(goal, r), at), r)], { duration: 920, easing: ease, fill: 'forwards' }).finished
      .then(() => { over(); return f.animate({ opacity: [1, 0] }, { duration: 240, fill: 'forwards' }).finished; }).then(() => { if (flyer === f) clear(); }).catch(over);
  } else picture.animate({ transform: ['none', 'scale(0.72)'], opacity: [1, 0], borderRadius: ['0px', '20px'] }, { duration: 560, easing: ease, fill: 'forwards' }).finished.then(() => { if (flyer === f) clear(); }).catch(() => {});
  return true;
}

/** A car on a page flies into the room. The picture stays until the 3D car is ready. `here` is the car that is in the room now. */
export function toRoom(from: HTMLElement | null, slug: string, here: string) {
  if (still || !from) return;
  const r = from.getBoundingClientRect(), same = slug === here && photo?.slug === slug && photo.w === innerWidth && photo.h === innerHeight, region = shows(from, r);
  let x = 0, y = 0, w = innerWidth, h = innerHeight, picture: HTMLElement, start: Box;
  if (same) { picture = photo!.picture; picture.getAnimations().forEach((a) => a.cancel()); start = inPhoto(region, photo!.at); }
  else {
    room.home();
    const at = room.place(), k = at.meter / LARGE.meter, p = part(slug);
    x = at.x - LARGE.x * k; y = at.y - LARGE.y * k; w = LARGE.w * k; h = LARGE.h * k;
    start = { x: region.x * k, y: region.y * k, w: region.w * k, h: region.h * k };
    picture = document.createElement('div'); picture.className = 'print';
    const near = new Image(), full = new Image(); near.src = small(slug); full.src = large(slug); // the small picture is there already
    Object.assign(near.style, { left: `${p.x * k}px`, top: `${p.y * k}px`, width: `${p.w * k}px`, height: `${p.h * k}px` });
    Object.assign(full.style, { left: '0', top: '0', width: '100%', height: '100%' });
    picture.append(near, full);
  }
  const f = lift(picture, x, y, w, h);
  room.flying = !same;
  const arrived = slug === here ? Promise.resolve() : new Promise<void>((done) => { ready = done; });
  const landed = picture.animate([pose(x, y, w, h, start, r), flat], { duration: 720, easing: ease, fill: 'forwards' }).finished.then(() => {
    if (flyer !== f) return;
    f.hidePopover(); f.removeAttribute('popover'); document.querySelector('.stage')!.append(f); // now the text and the buttons are above the picture
  });
  Promise.all([landed, arrived]).then(async () => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    if (flyer !== f) return;
    await f.animate({ opacity: [1, 0] }, { duration: 380, easing: 'ease-in-out', fill: 'forwards' }).finished;
    if (flyer === f) clear();
  }).catch(() => {});
}
/** The 3D car is in the room. */
export const arrived = () => ready();
/** The picture of this car on the page, if you can see it. */
export const pictureOf = (slug: string) => { const box = document.querySelector('dialog.all'); return box ? find(box, slug) ?? null : null; };
