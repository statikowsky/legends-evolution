// The icons for the favorites and the collections of the visitor.
const paths = {
  heart: 'M12 20.3s-8.3-4.9-8.3-10.9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.3 2.4c0 6-8.3 10.9-8.3 10.9z',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7',
  pen: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5', share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8',
  gift: 'M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C9 7.5 7.5 6 8 4.7S11 4 12 7.5c1-3.5 3.5-4 4-2.8S15 7.5 12 7.5',
  grip: 'M9 6.5v.01M9 12v.01M9 17.5v.01M15 6.5v.01M15 12v.01M15 17.5v.01',
};
export const Icon = ({ name }: { name: keyof typeof paths }) => <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
export const count = (n: number) => `${n} ${n === 1 ? 'car' : 'cars'}`;
