# GIF pack

The animated stickers shown in the **caomao (草猫猫)** window are **not** included in this
repository (third-party artwork + 32 MB of binaries).

To enable them locally, drop your own `.gif` files here as `gif01.gif` … `gif17.gif`,
or edit `src/gifs.js` to point at any URLs you like:

```js
// src/gifs.js
export const GIFS = [
  { src: '/gifs/gif01.gif', name: 'first sticker' },
  { src: 'https://example.com/some.gif', name: 'remote sticker' },
];
```

The window rotates through the list every 7 seconds, and you can click the image to
switch manually or hit the corner button to pause.
