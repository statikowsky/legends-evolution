// What the page needs to know about the 3D room. Studio fills it in.
type Place = { x: number; y: number; meter: number };
export const room = {
  /** True while a picture of the car covers the room: the car changes at once, without the dark moment. */
  flying: false,
  /** Puts the camera at its first position. */
  home: () => {},
  /** Where the middle of the car is in the window, and the number of pixels for one meter. */
  place: (): Place => ({ x: innerWidth / 2, y: innerHeight / 2, meter: innerHeight / 5 }),
  /** A picture of the room as it is now. */
  copy: (): HTMLCanvasElement | null => null,
};
