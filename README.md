# neko-desktop

Source code of **[nekonemo.cn](https://nekonemo.cn)** — a ChromeOS-style personal homepage
with a window-managed desktop and a separate mobile launcher UI.

## Stack

Vite · React 19 · MUI 6 (Material 3) · MUI Icons · Python stdlib for the tiny API

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # -> dist/
```

The API is optional — needed only for the check-in counter and live Coolapk data:

```bash
python server/nekonemo_api.py     # 127.0.0.1:8787
```

## Deploy

Serve `dist/` as static files. `server/` contains the systemd unit and the nginx site
config used in production (`/api/` is reverse-proxied to the Python service).

## Notes

- GitHub data (repos, stars, file trees, READMEs) is fetched live from the browser.
- Coolapk data is proxied server-side because its API has no CORS and needs request signing.
- Everything degrades to bundled snapshots if an upstream is unreachable.
- Animated stickers are not included — see [`public/gifs/README.md`](public/gifs/README.md).

## License

[MIT](LICENSE)
