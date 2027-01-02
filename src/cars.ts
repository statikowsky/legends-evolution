import models from 'virtual:models';
import { all } from './data/cars';

/** The cars on the page. A car without a file in public/models is not shown: the open source code does not have the files of the "site only" cars. */
export const cars = all.filter((car) => models.includes(car.slug));
/** The number of each car. */
export const at = new Map(cars.map((c, i) => [c.slug, i]));
