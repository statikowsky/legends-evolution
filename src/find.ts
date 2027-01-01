// The search for a car. The line at the top of the room and the page "All cars" use it, so both find the same cars.
import { cars } from './cars';

export const decade = (year: number) => (year < 1900 ? `${year}` : `${Math.floor(year / 10)}0s`);

/* The search looks at the start of each word, without accents. If no name agrees, it looks in the stories: "bond" finds the DB5. */
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9½]+/).filter(Boolean);
const names = cars.map((c) => words(`${c.make} ${c.model} ${c.chassis ?? ''} ${c.year} ${decade(c.year)} ${c.country}`)), stories = cars.map((c) => words(c.story));
const also: Record<string, string> = { vw: 'volkswagen', chevy: 'chevrolet', usa: 'states', us: 'states', america: 'states', uk: 'kingdom', britain: 'kingdom', england: 'kingdom', datsun: 'fairlady', jeep: 'willys' };

/** The numbers of the cars. `told` is true if only the stories have the words. */
export const find = (text: string): { found: number[]; told: boolean } => {
  const asked = words(text), look = (of: string[][]) => cars.flatMap((_, i) => (asked.every((a) => of[i].some((w) => w.startsWith(a) || (also[a] && w === also[a]))) ? i : []));
  if (!asked.length) return { found: [], told: false };
  const byName = look(names);
  return byName.length ? { found: byName, told: false } : { found: look(stories), told: true };
};
