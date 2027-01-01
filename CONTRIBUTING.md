# Help with Legends Evolution

Legends Evolution is free and non-commercial: no ads, no sales, no paid features and no tracking. Do not add code from other servers that can follow visitors. The one exception is the SoundCloud player of the radio, and it loads only after the visitor says yes.

You can report an error, correct a number, or add a car. For a large change, open an issue first.

## Rights of a 3D model

We add a model only if the person who shares it also made it.

- The license must be CC BY or CC0. We change each model, so a license with "no derivatives" (ND) is not possible.
- A Creative Commons label is not proof. Read the page of the model, look at the other models of the uploader, and read the material names in the file.
- Do not use a model from a game or from a store. Names such as `super_signal_L` in the file show a game.
- If you have a doubt, do not use the model.

Our own name, logo, interface and sounds must not copy a game or a car brand.

## Add a car

1. Examine the rights.
2. Make the folder `cars/models/<slug>/` with two files: `source.glb`, the original model, and `car.json`, its settings. Look at the other cars for examples. The top of `scripts/prepare-car.mjs` explains each setting. Git ignores `source.glb`, because these files are large.
3. Run `node scripts/prepare-car.mjs <slug>`. It makes `public/models/<slug>.glb`.
4. Add the car to `src/data/cars.ts`, sorted by year. Use only numbers and paint codes that a source confirms, and add the sources.
5. Compare the car with the original model from the front, the side and the back. While `npm run dev` runs, `node scripts/take-views.mjs <slug> <folder>` takes pictures of our car. Examine the lamps, the glass, the paint, the wheels and the shape.
6. Run `node scripts/take-previews.mjs <slug>`. It makes the small picture for the timeline.
7. Measure the lamps on the front and back pictures, and add them to `src/data/lamps.ts`. Then look at the car at `/?look=night#<slug>`: only the lamps must give light.
8. Add the car to `CREDITS.md`, and write what you changed.

To see the speed of the page, add `?debug` to the address. It shows the frames per second, and the mean of each look.

The scripts that take pictures need Google Chrome. Set `CHROME` to its path if it is not in the usual folder of a Mac. Set `SITE` if the page has a different address than `http://localhost:5183`.

## Add a mix to the radio

The list is in `src/data/mixes.ts`. The address must be on the official account of the DJ, the label or the podcast series on SoundCloud. Music comes only from the SoundCloud player: do not add audio files or other scripts from SoundCloud.

## Write

Use short sentences and simple words. Many readers do not speak English as their first language.
