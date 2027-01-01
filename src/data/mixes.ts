// The mixes of the radio. They play in the player of SoundCloud, and nothing comes from SoundCloud before the visitor says yes.
/** `page` is the address on the official account of the DJ, the label or the podcast series. With `start`, the mix begins at this second, and its sound fades in. */
export type Mix = { title: string; artist: string; page: string; start?: number };

const cloud = 'https://soundcloud.com/';

/** The list shows them in this order, and the first one plays first. */
export const mixes: Mix[] = [
  { title: 'Berg Audio Podcast 04', artist: 'Kolter', page: `${cloud}berg_audio/berg-audio-podcast-04-djoko-aka-kolter`, start: 60 },
  { title: 'LT Podcast 127', artist: 'Soela', page: `${cloud}lobster-theremin/lt-podcast-127-soela` },
  { title: 'Loser Podcast 019', artist: 'Soela', page: `${cloud}loserrecords/loser-podcast-019-soela` },
  { title: 'FATPOD-88', artist: 'Alex Albrecht', page: `${cloud}freudeamtanzen/fatpod-88-alex-albrecht` },
  { title: 'accepted. 036', artist: 'Crihan', page: `${cloud}accepted_label/accepted-036-crihan` },
  { title: 'Groove Estate Sessions 007', artist: 'Seraphim', page: `${cloud}grooveestaterecords/groove-estate-sessions-007-seraphim` },
  { title: 'hello strange podcast 350', artist: 'Kenneth Christiansen', page: `${cloud}hello_strange/kenneth-christiansen-echocord-hello-strange-podcast-350` },
];
