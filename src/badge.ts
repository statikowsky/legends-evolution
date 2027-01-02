import { badges as files } from 'virtual:models';
import { badgeOf, badges } from './data/badges';

/** The badge of a car, or nothing. The open source code does not have the pictures, because the badges are trademarks of the makers. */
export const badge = (slug: string) => { const key = badgeOf[slug]; return files.includes(key) ? { ...badges[key], src: `${import.meta.env.BASE_URL}badges/${key}.webp` } : undefined; };
