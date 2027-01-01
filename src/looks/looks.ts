// The looks: each one is a set (room, street, night), a camera and a picture style.
export type Look = 'studio' | 'film' | 'sunny' | 'night' | 'tv';
export const looks: { id: Look; name: string }[] = [
  { id: 'studio', name: 'Studio' }, { id: 'film', name: 'Film' }, { id: 'sunny', name: 'Sunny' }, { id: 'night', name: 'Night' }, { id: 'tv', name: '2004' },
];
/** The look of the page when the address does not name one. */
export const FIRST: Look = 'night';
/** What the camera does now, for the blur of the picture: the distance that is sharp (m), and the strength. */
export type Lens = { focus: number; aperture: number };
