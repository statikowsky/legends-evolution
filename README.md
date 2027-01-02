![Legends Evolution](brand/banner.jpg)

# Legends Evolution

The history of cars in 3D. Legends Evolution is a free web page where you look at iconic cars, one at a time, in a quiet showroom.

**Open it here: [statikowsky.github.io/legends-evolution](https://statikowsky.github.io/legends-evolution/)**

There are no ads and no sales, and we do not track you. Your favorites and your collections stay in your browser, and a shared link contains the collection itself. The music on the radio comes from SoundCloud, which can follow you, so nothing loads from there before you say yes. After a yes, it also loads on your next visits, until you turn it off.

![A Porsche 911 Turbo on the page](brand/page.jpg)

## What you can do

- Select a car on a timeline that starts in 1886, search for it (key `/`), or open the page with all cars: collections, years, makers and countries.
- Explore a collection, such as rally winners: read its page, or see only its cars in the showroom.
- Keep your favorites with the heart, make your own collections, and share them with a link.
- Mix your own paint color for almost each car, solid or metallic.
- Turn the car, go closer, and change the paint. The colors are real colors of that car.
- Read a short story and the specifications. Each number has a source.
- Change the look of the room: Studio, Film, Sunny, Night or 2004.
- Play a camera animation, a tour of all cars, or a tour of a collection, such as rally winners.
- Turn on the radio: long DJ mixes from SoundCloud. You can add your own mixes, and only you see them.

It works on a computer and on a phone.

## Start it

You need Node.js and a browser with WebGL 2.

```sh
npm install
npm run dev
```

Then open the address that the command shows.

## Keys

| Key | Function |
|---|---|
| Left, Right | Previous or next car |
| L | Next look |
| P | Play or stop the animation |
| M | Music on or off |
| H | Hide or show the controls |
| Esc | Stop the animation, show the controls |

## Add a car

[CONTRIBUTING.md](CONTRIBUTING.md) has the full procedure and the rules for the rights of a model. In short:

1. Examine the license and the origin of the 3D model.
2. Put `source.glb` and `car.json` in `cars/models/<slug>/`, and run `node scripts/prepare-car.mjs <slug>`.
3. Add the car to `src/data/cars.ts`, with a source for each number.
4. Compare the car with the original model from the front, the side and the back.

## Credits

Artists made the 3D models and share them with a Creative Commons license. The page shows the artist, a link and the license for each car. [CREDITS.md](CREDITS.md) has the full list, and tells what we changed.

A few cars are only on the website, because their licenses do not allow all types of use. `CREDITS.md` lists them. The code works without them: the page shows each car that has a file in `public/models/`.

The font is [Barlow](https://github.com/jpt/barlow) by Jeremy Tribby. The 3D view uses [three.js](https://threejs.org) and [React Three Fiber](https://github.com/pmndrs/react-three-fiber).

## License

The code has the [MIT license](LICENSE). This license is not for the 3D models: each model keeps the license of its artist, as [CREDITS.md](CREDITS.md) shows. It is also not for the name and the logo of Legends Evolution.

Legends Evolution is not connected with the car makers. Their names and badges belong to them. The pictures of the badges are only on the website, and the code works without them.
