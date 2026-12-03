# Backend API

The `server/` directory contains the Express 5 API, MySQL connection pool, request validation, and server startup code. The API uses CommonJS modules.

## Hosted runtime

The production backend runs as the Four-Point Star App service on Railway. It serves the built Vue frontend and provides the REST API from the same application origin. It connects to the separate Railway MySQL service using Railway-provided `MYSQL*` environment variables.

The live backend does not depend on a MySQL server installed on the developer's computer. The browser also does not connect directly to MySQL; all database access is handled by the Express API.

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
- `test/` contains isolated unit tests. Additional MySQL/API regression scripts are kept on dedicated `test/*` branches rather than mixed into the normal application changes on `main`.

## Optional local reproduction

The following commands are for someone who wants to run a separate local copy. They are not required to use the live Railway application.

Install dependencies at the repository root, configure a separate database connection in `.env`, then run:

```bash
npm run dev --workspace server
npm start --workspace server
npm test --workspace server
```

`npm run dev --workspace server` uses Node's watch mode. The combined development command `npm run dev` at the repository root starts the frontend and backend together. A local backend needs a reachable MySQL instance configured by the contributor; it must not be pointed at the production database for experimentation.

## Environment variables

The database connection reads Railway-style variables first and falls back to local `DB_*` variables for optional local reproduction.

| Variable | Purpose | Hosted deployment | Optional local example |
| --- | --- | --- | --- |
| `PORT` | Express listener port | Supplied/configured by Railway | `4000` |
| `NODE_ENV` | Logging mode | `production` | `development` |
| `MYSQLHOST` / `DB_HOST` | MySQL host | Railway MySQL service reference | `127.0.0.1` |
| `MYSQLPORT` / `DB_PORT` | MySQL port | Railway MySQL service reference | `3306` |
| `MYSQLUSER` / `DB_USER` | Database user | Railway MySQL service reference | Your local MySQL user |
| `MYSQLPASSWORD` / `DB_PASSWORD` | Database password | Railway secret variable reference | Set privately in `.env` |
| `MYSQLDATABASE` / `DB_NAME` | Database name | Railway MySQL service reference | `aurora_notes` |
| `DB_CONNECTION_LIMIT` | Connection pool size | Optional/configured value | `10` |

Never commit `.env`, database passwords, or production credentials.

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

## Assignment limitations

This implementation has no authentication, authorization, or per-user data separation. Every visitor to the deployed instance can access and modify the same notes and tags. It is a shared pre-task demonstration workspace, not a private multi-user notes service.

## Testing boundary

The production `main` branch keeps the normal unit tests and build checks. Broader MySQL/API regression scripts are executed on dedicated `test/*` branches using a disposable MySQL 8.4 service container in GitHub Actions. That temporary database is independent of Railway production and does not run on the developer's computer. Never point destructive integration tests at the production database.
