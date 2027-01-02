// The icons for the favorites, the collections of the visitor and the menu of the phones.
const paths = {
  heart: 'M12 20.3s-8.3-4.9-8.3-10.9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.3 2.4c0 6-8.3 10.9-8.3 10.9z',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7',
  pen: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5', share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8',
  gift: 'M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C9 7.5 7.5 6 8 4.7S11 4 12 7.5c1-3.5 3.5-4 4-2.8S15 7.5 12 7.5',
  menu: 'M4 7h16M4 12h16M4 17h16', go: 'M9 5l7 7-7 7', play: 'M8 5.5l10.5 6.5L8 18.5z', turn: 'M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5', radio: 'M3.5 9h17v9.5h-17zM6.5 13.75h11M7.5 9L16 4.5M14.5 11.3v4.9',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', duel: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4', about: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5.5M12 7.5v.2',
  grip: 'M9 6.5v.01M9 12v.01M9 17.5v.01M15 6.5v.01M15 12v.01M15 17.5v.01',
};
export const Icon = ({ name }: { name: keyof typeof paths }) => <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
export const count = (n: number) => `${n} ${n === 1 ? 'car' : 'cars'}`;
