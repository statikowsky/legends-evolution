// The collections as the page uses them: with the numbers of their cars.
import { at } from './cars';
import { collections } from './data/collections';

/** `id` is only there for a collection that the visitor keeps in this browser (src/mine.ts). */
export type Tour = { slug: string; name: string; text: string; cars: number[]; id?: string };

/** Our collections. The open source code does not have each car. */
export const tours: Tour[] = collections.map((c) => ({ ...c, cars: c.cars.flatMap((slug) => at.get(slug) ?? []) })).filter((c) => c.cars.length > 2);
