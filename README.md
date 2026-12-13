# Emma's blog: frontend

A personal blog that combines seven open web standards: **RSS**, **Webmention**, **ActivityPub**, **Linked data & SPARQL**, **OpenLayers & OSM**, **interactive projection mapping** and **tinySSB**.

This repository is the **Vue frontend**, the site for people. The protocols themselves (feeds, webmentions, ActivityPub, RDF) live in the Laravel backend: [`webtopics-backend`](https://github.com/Ell-mp3/webtopics-backend).

Made by Emma De Clercq for the course *Web Topics* (Bachelor ICT, Odisee, 2026–2027).

**Live:** https://emma.the-hivemind.be/webtopics/

## What's on the site

| Page | What you see | Topic |
|---|---|---|
| **Posts** | All posts with cover image; a post shows its likes, replies, reposts and mentions from other websites | Webmention |
| **Reader** | External blogs and YouTube playlists merged into one list, sorted by date, filterable per source | RSS |
| **Queries** | SPARQL queries over my own data and Wikidata, with their results in a table | Linked data & SPARQL |
| **Places I've been** | OpenLayers map with OpenStreetMap tiles: one marker per place, a popup with its posts, a category filter and a layer with places from a SPARQL query | OpenLayers & OSM |
| **RSS** | Link to the feed (also discoverable through `<link rel="alternate">`) | RSS |
| `/projection` | Full-screen map for the beamer: polls for new posts and highlights them | Projection mapping |

You can follow the blog from Mastodon as `@blog@emma.the-hivemind.be` (ActivityPub).

## Projection mapping and gestures

The whole site can be projected onto a surface and controlled by hand gestures in front of a webcam, without a mouse or keyboard.

| Key | Action |
|---|---|
| **B** | Beamer mode on/off (the site is warped onto the surface) |
| **C** | Edit the corners: drag points 1–4 to the corners of the surface |
| **M** | Edit the mask: click to add points, drag to move them, Backspace removes the last one |
| **R** | Reset the corners / clear the mask (while editing) |
| **Esc** | Stop editing |
| **G** | Gesture control on/off (or the ✋ button in the header) |
| **F** | Full screen (projection page) |
| **H** | Home (on pages without navigation) |

The corner and mask settings are saved in the browser.

Gestures are recognised with TensorFlow.js (handpose) and replace the keyboard:

| Gesture | Works like |
|---|---|
| Index finger pointing right | Tab (next element; repeats while held) |
| Index finger pointing left | Shift+Tab (previous element) |
| Open hand | Enter (activate the focused element) |

The camera only starts after you confirm in a dialog. Video stays in the browser; nothing is uploaded.

## Tech stack

- Vue 3 + TypeScript, Vue Router, Pinia, Vite
- OpenLayers + OpenStreetMap
- TensorFlow.js with `@tensorflow-models/handpose`
- Vitest (jsdom), ESLint, Prettier
- pnpm

## Local setup

You need Node.js, pnpm and the backend running locally (see the backend README).

```bash
git clone git@github.com:Ell-mp3/webtopics-frontend.git
cd webtopics-frontend
pnpm install
pnpm dev
```

The app runs under the base path `/webtopics/` (see `vite.config.ts`). During development, Vite forwards the API requests to the local backend. If your backend doesn't run on the default address, change the proxy target in `vite.config.ts`.

The webcam only works on `localhost` or over HTTPS.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build-only` | Production build in `dist/` |
| `pnpm type-check` | TypeScript check (`vue-tsc`) |
| `pnpm test:unit:run` | Unit tests once (Vitest) |
| `pnpm lint` / `pnpm lint-check` | ESLint, with or without fixing |
| `pnpm format` / `pnpm format-check` | Prettier, with or without fixing |

## Project structure

```
src/
  views/        pages (posts, reader, map, queries, projection, …)
  components/   reusable parts, incl. GestureControl.vue and ProjectionStage.vue
  utils/        gestures.ts (gesture classifier), focus.ts (Tab/Enter emulation),
                perspective.ts (corner warp), externalLinks.ts
  types/        shared TypeScript types for the API
  __tests__/    unit tests
```

## Deployment

Every push to `staging` runs a GitHub Actions workflow: lint, format check, type check, unit tests, build, and an rsync of `dist/` to the Hetzner server, where nginx serves it under `/webtopics/` with a fallback to `index.html`.

Required repository secrets: `SERVER_IP`, `SSH_USER`, `SSH_PRIVATE_KEY`.

## License

The code is released under the [MIT License](LICENSE).