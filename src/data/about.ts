// The data of the page "About": the places for messages, and the cars that have no good free model yet.
const form = (name: string) => `https://github.com/statikowsky/legends-evolution/issues/new?template=${name}.yml`;

export const contact = {
  model: form('share-a-model'), fact: form('wrong-fact'), problem: form('problem'), car: form('missing-car'),
  /** The text below the forms. */
  hint: 'The form is on GitHub, and you need a free account. All answers are public.',
};
export const code = 'https://github.com/statikowsky/legends-evolution';

export const wanted: [year: number, name: string][] = [
  [1957, 'Ferrari 250 Testa Rossa'], [1965, 'Shelby Cobra 427'], [1966, 'Lamborghini Miura'], [1967, 'Toyota 2000GT'], [1973, 'BMW 2002 Turbo'], [1983, 'Audi Sport Quattro S1'],
  [1985, 'Peugeot 205 Turbo 16'], [1987, 'Ferrari F40'], [1991, 'Mazda 787B'], [1994, 'McLaren F1'], [1998, 'Subaru Impreza 22B'], [2003, 'Porsche Carrera GT'],
];
