# Backend API

The `server/` directory contains the Express 5 API, MySQL connection pool, request validation, and server startup code. The API uses CommonJS modules.

## Structure

- `src/server.js` loads environment variables, initializes the database schema, and starts the HTTP listener.
- `src/app.js` configures Helmet, JSON parsing, request logging, API routes, static frontend serving, and centralized error responses.
- `src/routes/health.routes.js` exposes database-aware health status.
- `src/routes/notes.routes.js` implements note CRUD, filtering, pin state, and batch deletion.
- `src/routes/tags.routes.js` implements tag CRUD and note counts.
- `src/config/database.js` creates the MySQL connection pool.
- `src/config/init-db.js` creates the three application tables when they do not exist.
- `src/utils/validation.js` owns reusable ID, note, partial-update, and tag validation.
- `src/utils/notes.js` maps database note rows and tag relationships into API response objects.
- `test/` contains isolated unit tests. Additional MySQL/API regression scripts are kept on dedicated `test/*` branches rather than mixed into normal feature changes on `main`.

## Run

Install dependencies at the repository root, configure `.env`, then run the server and its unit tests:

```bash
npm run dev --workspace server
npm start --workspace server
npm test --workspace server
```

`npm run dev --workspace server` uses Node's watch mode. The combined development command `npm run dev` at the repository root starts the frontend and backend together.

## Environment variables

The database connection prefers Railway-style variables and falls back to local `DB_*` variables:

| Variable | Purpose | Local example |
| --- | --- | --- |
| `PORT` | Express listener port | `4000` |
| `NODE_ENV` | Logging mode | `development` |
| `MYSQLHOST` / `DB_HOST` | MySQL host | `127.0.0.1` |
| `MYSQLPORT` / `DB_PORT` | MySQL port | `3306` |
| `MYSQLUSER` / `DB_USER` | Database user | `aurora_app` |
| `MYSQLPASSWORD` / `DB_PASSWORD` | Database password | Set privately in `.env` |
| `MYSQLDATABASE` / `DB_NAME` | Database name | `aurora_notes` |
| `DB_CONNECTION_LIMIT` | Connection pool size | `10` |

Never commit `.env` or production credentials.

## API routes

| Method | Path | Behaviour |
| --- | --- | --- |
| `GET` | `/api/health` | API and database health |
| `GET` | `/api/notes` | List notes; supports `search`, `tagId`, and `pinned` filters |
| `POST` | `/api/notes` | Create a note and optional tag links |
| `PATCH` | `/api/notes/:id` | Partially update note fields, pin state, or tag links |
| `DELETE` | `/api/notes/:id` | Delete one note |
| `POST` | `/api/notes/batch-delete` | Delete 1–200 selected note IDs |
| `GET` | `/api/tags` | List tags and note counts |
| `POST` | `/api/tags` | Create a tag |
| `PATCH` | `/api/tags/:id` | Rename or recolor a tag |
| `DELETE` | `/api/tags/:id` | Delete a tag; linked notes remain |

## Validation and errors

- Note titles are required and limited to 120 characters.
- Note content is text and limited to 20,000 characters.
- A note can have up to 30 tag IDs; duplicate IDs are normalized.
- Tag names are required and limited to 24 characters; colors must be six-digit hex values.
- JSON request bodies are limited to 1 MiB.
- Invalid input returns `400`; missing records return `404`; duplicate tag names return `409`; oversized request bodies return `413`.
- Unexpected server failures return a generic `500` response rather than exposing internal error details.
- SQL values use parameterized queries. Note creation and note updates use database transactions for their note/tag relationship changes.

## Important product limitation

This assignment build has no authentication, authorization, or per-user data separation. Every visitor to the deployed instance can access and modify the same notes and tags. It is a shared demonstration workspace, not a private multi-user notes service.

## Testing boundary

The production `main` branch keeps the normal unit tests and build checks. Broader MySQL/API regression scripts are developed and executed on dedicated `test/*` branches using a disposable MySQL database. Do not run destructive integration tests against a production database.
