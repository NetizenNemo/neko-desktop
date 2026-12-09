# GIF pack

The animated stickers used by the **Stickers** window are **not** included in this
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

The window auto-rotates through the list every 7 seconds and also supports
manual switching.
