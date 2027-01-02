// Written by scripts/make-badges.mjs. Photos of real badges. Their files are only on the website, because the badges are trademarks.
export type Badge = { size: [width: number, height: number]; shows: string; author: string; url: string; license: string; terms: string };
export const badges: Record<string, Badge> = {};
/** The badge of each car. A car without a badge from its time is not in this list. */
export const badgeOf: Record<string, string> = {};
