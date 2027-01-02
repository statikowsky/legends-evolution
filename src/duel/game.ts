// The rules of the duel: car against car. You see your five numbers, and you select the one that is better than the number of the other car.
// You can use each number only one time in five rounds. There are no points to collect and nothing to buy.
import type { Car } from '../data/cars';

export type Fact = 'year' | 'engine' | 'power' | 'weight' | 'ratio';
/** `best`: 1 if the higher number wins, -1 if the lower one wins. */
export const facts: { id: Fact; name: string; unit: string; best: 1 | -1; rule: string }[] = [
  { id: 'year', name: 'Year', unit: '', best: -1, rule: 'older wins' },
  { id: 'engine', name: 'Engine', unit: 'L', best: 1, rule: 'larger wins' },
  { id: 'power', name: 'Power', unit: 'kW', best: 1, rule: 'higher wins' },
  { id: 'weight', name: 'Weight', unit: 'kg', best: -1, rule: 'lighter wins' },
  { id: 'ratio', name: 'Power per ton', unit: 'kW', best: 1, rule: 'higher wins' },
];
export type Pair = [mine: Car, other: Car];
/** `long`: null until the person selects the length. `picks`: the number of each round. `told`: the page shows who won this round. */
export type Game = { long: boolean | null; pairs: Pair[]; round: number; picks: Fact[]; told: boolean; over: boolean };
export const SET = 5;

const spec = (car: Car, name: string) => { const s = car.specs.find(([label]) => label === name); return s ? { value: parseFloat(s[1].replace(/,/g, '')), unit: s[2] ?? '' } : undefined; };
/** The number that the page shows, so two cars that look equal are equal. */
export function value(car: Car, fact: Fact): number {
  if (fact === 'year') return car.year;
  if (fact === 'engine') { const e = spec(car, 'Engine')!; return Math.round((e.unit.startsWith('cc') ? e.value / 1000 : e.value) * 10) / 10; }
  if (fact === 'power') return spec(car, 'Power')!.value;
  const weight = spec(car, 'Weight')!.value;
  return fact === 'weight' ? weight : Math.round((spec(car, 'Power')!.value / weight) * 1000);
}
export const show = (n: number, fact: Fact) => (fact === 'year' ? String(n) : fact === 'engine' ? n.toFixed(1) : n.toLocaleString('en-US'));
export const wins = ([mine, other]: Pair, fact: Fact) => (value(mine, fact) - value(other, fact)) * facts.find((f) => f.id === fact)!.best > 0;
export const score = (game: Game) => { const won = game.picks.filter((fact, i) => (i < game.round || game.told) && wins(game.pairs[i], fact)).length; return { won, lost: (game.told ? game.picks.length : game.round) - won }; };
/** The numbers that are not free now, with the round that used them. */
export const used = (game: Game) => { const from = Math.floor(game.round / SET) * SET; return new Map(game.picks.slice(from, game.round).map((fact, i) => [fact, from + i])); };

/** A car can play if we know all its numbers. */
export const canPlay = (car: Car) => !!(spec(car, 'Engine') && spec(car, 'Power') && spec(car, 'Weight'));
/** A fair pair: each car wins two or three of the five numbers, no number is equal, and one car is not much stronger or heavier than the other. */
const near = (a: number, b: number, most: number) => Math.max(a, b) / Math.min(a, b) <= most;
export function fair(pair: Pair) {
  const [a, b] = pair, n = facts.filter((f) => wins(pair, f.id)).length;
  return (n === 2 || n === 3) && a.make !== b.make && facts.every((f) => value(a, f.id) !== value(b, f.id)) && near(value(a, 'power'), value(b, 'power'), 2.2) && near(value(a, 'weight'), value(b, 'weight'), 1.7);
}
/** True if the person can win all of these rounds, with a different number in each one. */
export const open = (pairs: Pair[], left: Fact[] = facts.map((f) => f.id)): boolean => !pairs.length || left.some((fact) => wins(pairs[0], fact) && open(pairs.slice(1), left.filter((f) => f !== fact)));

const shuffle = <T,>(list: T[]) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
/** How different two cars are. Cars of the same time and the same strength are good rivals. */
const far = (a: Car, b: Car) => Math.abs(a.year - b.year) / 12 + Math.abs(Math.log(value(a, 'power') / value(b, 'power'))) * 2 + Math.random() * 1.5;

/** Pairs from these cars, in sets of five. Each car plays one time. `most`: the number of sets. */
export function deal(list: readonly Car[], most = Infinity): Pair[] {
  const rest = new Set(shuffle(list.filter(canPlay))), pairs: Pair[] = [];
  // The cars with few possible rivals come first, so that few cars stay without a rival.
  const rivals = new Map([...rest].map((a) => [a, [...rest].filter((b) => a !== b && fair([a, b]))]));
  const order = most === Infinity ? [...rest].sort((a, b) => rivals.get(a)!.length - rivals.get(b)!.length) : [...rest];
  for (const a of order) {
    if (!rest.has(a) || (most < Infinity && pairs.length >= most * SET * 2)) continue;
    const b = rivals.get(a)!.filter((c) => rest.has(c)).sort((x, y) => far(a, x) - far(a, y))[0];
    if (b) { rest.delete(a); rest.delete(b); pairs.push(Math.random() < 0.5 ? [a, b] : [b, a]); }
  }
  // Sets of five that the person can win completely.
  let left = shuffle(pairs); const sets: Pair[] = [];
  for (let tries = 0; left.length >= SET && sets.length < most * SET && tries < 400; tries++) {
    const set = left.slice(0, SET);
    if (open(set)) { sets.push(...set); left = left.slice(SET); } else left = shuffle(left);
  }
  return sets;
}

export const start = (list: readonly Car[]): Game => ({ long: null, pairs: deal(list, 1), round: 0, picks: [], told: false, over: false });
/** The long game keeps the first five pairs, because the person sees them already. */
export const more = (list: readonly Car[], first: Pair[]) => { const taken = new Set(first.flat()); return [...first, ...deal(list.filter((c) => !taken.has(c)))]; };
