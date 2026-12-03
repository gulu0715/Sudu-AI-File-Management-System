# Frontend

The `client/` directory contains the Four-Point Star browser application. It uses Vue 3, the Composition API, and Vite.

## Entry points

- `index.html` provides the page shell and mounts the app at `#app`.
- `src/main.js` creates the Vue application, imports the global stylesheet, and mounts `App.vue`.
- `src/App.vue` currently contains the main page state, note/tag interactions, dialogs, filtering, pagination, and selection behaviour.
- `src/style.css` contains the responsive visual system and component styles.
- `vite.config.js` configures the Vite development server and its API proxy.

Most interaction logic is currently kept in the single `App.vue` component. It has not yet been split into reusable view or composable modules; future refactoring should preserve the working interactions before changing the layout.

## Hosted runtime

The live frontend is built by Vite and served by the Express application on Railway. The browser sends same-origin requests such as `/api/notes` and `/api/tags` to the hosted application. Express handles those requests and communicates with the Railway MySQL service.

The browser never connects directly to the database. Opening or using the live demo does not require a local frontend server or a local MySQL installation.

## Optional local frontend development

For a contributor who wants to run a separate local copy, Vite runs on port `5173`. The development proxy forwards `/api` requests to an Express server at `http://127.0.0.1:4000`.

From the repository root:

```bash
npm run dev --workspace client
npm run build --workspace client
```

Or start both client and server together with `npm run dev` at the repository root. A locally running backend still needs its own valid database connection configuration. This optional workflow is separate from the deployed Railway environment and is not required to use the live application.

## Data flow

The UI loads notes and tags from the API, then performs text filtering, tag filtering, and page slicing in Vue state. Search history is held in component memory and is not persisted across page reloads.

## Independent section refresh

The frontend keeps note data and tag metadata on separate refresh paths:

- Note create, edit, pin/unpin, single delete, and batch delete refresh `/api/notes` only.
- Tag create, rename/recolor, and delete refresh `/api/tags` only.
- Note refresh recalculates each tag's displayed note count locally from the returned note/tag relationships.
- Tag refresh synchronizes tag names and colors inside note cards and the open detail view without requesting the notes endpoint again.
- Separate request sequence guards prevent an older notes or tags response from overwriting newer state.
- Quiet mutation refreshes do not switch the notes area back to its initial loading screen.

## Header and note display

The top application bar uses a viewport-fixed wrapper, independent of document scrolling, so the New note action remains visible while the notes list moves underneath it. The main content reserves space for the fixed bar, including a mobile safe-area offset, to avoid covering the first content row.

The note display-size selector offers 2, 4, 6, 8, 10, 12, and `无`. Selecting `无` disables client-side pagination and displays all notes matching the current search/tag filters in one continuous page scroll.

## Current boundaries

- There is no frontend authentication flow or account switching.
- There is no automated browser/E2E test suite in the current main-branch CI; the CI checks the production bundle build and server unit tests.
- Do not treat frontend validation as a substitute for server-side validation.
