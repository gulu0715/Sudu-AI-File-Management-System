# Aurora Notes

A full-stack note and file-style content management application created for the SuDu AI pre-interview assignment.

## Technology

- **Frontend:** Vue 3, Vite, JavaScript (ES modules)
- **Backend:** Node.js, Express 5, JavaScript (CommonJS)
- **Database:** MySQL 8, mysql2
- **Deployment:** Railway

## Features

- Create, view, edit, and delete notes.
- Create, rename, recolor, filter, and delete custom tags.
- Assign multiple tags to one note.
- Pin and unpin notes; pinned notes are sorted first.
- Search note titles and content.
- Switch between grid and list layouts.
- Choose page sizes of 2, 4, 6, 8, 10, 12, or `无` (show all matching notes without pagination).
- Select multiple notes with a long press, extend the selection by dragging across cards, and delete selected notes in one action.
- Responsive layout for desktop and mobile screens.

## Repository structure

- `client/` — Vue application and Vite configuration.
- `server/` — Express API, database connection, route handlers, and validation tests.
- `database/schema.sql` — SQL reference schema.
- `.env.example` — local environment variable template.

## Module documentation

- [Frontend](client/README.md) — Vue application structure, data refresh behaviour, fixed header, and note display options.
- [Backend API](server/README.md) — Express routes, environment variables, validation, and error handling.
- [Unit tests](server/test/README.md) — local test commands and unit-test coverage.
- [Database](database/README.md) — schema, table relationships, and initialization.
- [GitHub Actions](.github/README.md) — main-branch CI and the separate test-branch workflow.

## Run locally

### Requirements

- Node.js 22.12 or newer.
- npm.
- MySQL 8.x.

### Setup

1. Clone this repository and open its root folder.
2. Copy `.env.example` to `.env`.
   - PowerShell: `Copy-Item .env.example .env`
   - macOS/Linux: `cp .env.example .env`
3. Set the MySQL connection values in `.env`. The default database name is `aurora_notes`; create that database and use a MySQL account with permission to create and modify tables.
4. Install dependencies from the repository root:

   ```bash
   npm install
   ```

5. Start the frontend and API together:

   ```bash
   npm run dev
   ```

The Vite development server runs on port 5173 and proxies `/api` requests to Express on port 4000.

### Production build

Build the Vue frontend and start the Express server:

```bash
npm run build
npm start
```

When `client/dist` exists, Express serves the built frontend and the API from the same origin.

## Database initialization

The server runs `CREATE TABLE IF NOT EXISTS` statements at startup for the `notes`, `tags`, and `note_tags` tables. No sample records are inserted automatically. The SQL file in `database/schema.sql` documents the same table structure and can also be used for manual setup.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check API and database connectivity |
| GET | `/api/notes` | List notes; supports `search`, `tagId`, and `pinned` query parameters |
| POST | `/api/notes` | Create a note |
| PATCH | `/api/notes/:id` | Update note fields, pin state, or tag assignments |
| DELETE | `/api/notes/:id` | Delete one note |
| POST | `/api/notes/batch-delete` | Delete multiple notes |
| GET | `/api/tags` | List tags and their note counts |
| POST | `/api/tags` | Create a tag |
| PATCH | `/api/tags/:id` | Rename or recolor a tag |
| DELETE | `/api/tags/:id` | Delete a tag without deleting its notes |

Write requests are validated on the server. SQL values are passed through parameterized queries, and note/tag assignments are protected by database foreign keys and transactions.

## Tests

Run the automated server validation tests from the repository root:

```bash
npm test
```

The tests use Node.js's built-in test runner and cover ID parsing, note creation and partial-update validation, tag validation, and note-to-tag response mapping. Additional MySQL/API regression scripts are maintained on dedicated `test/*` branches and are kept separate from production application changes.

GitHub Actions runs the same test suite and the production frontend build on pushes to `main` and pull requests targeting `main`.

## Deployment

The production application is deployed on Railway. The app service reads Railway's `MYSQL*` environment variables through service variable references. Do not commit production credentials or local `.env` files.

## Security and demo limitations

This assignment version does **not** include user accounts, authentication, or per-user data separation. All visitors to the same deployed instance share the same notes and tags, and the public API permits data changes. Do not enter passwords, personal information, or other sensitive content. A production multi-user product would need authentication, authorization, and per-user data isolation.

## AI-assisted development record

The following entries summarize actual AI-assisted development tasks and the changes reviewed or made during implementation. They are summaries of the prompts and work, not invented benchmark results.

### 1. Notes and tags API

- **Prompt summary:** Build a notes CRUD API with Express and MySQL, including tags, pin state, and server-side validation.
- **AI suggestion:** Use separate Express route modules, parameterized SQL, and a junction table for the many-to-many note/tag relationship.
- **Changes reviewed or made:** Kept note and tag routes separate; used transactions when creating or updating note/tag links; added checks that referenced tag IDs exist; supported partial note updates.
- **Verification:** The deployed application was manually exercised for note creation, editing, deletion, tag operations, and pin/unpin. Automated input-validation tests have also been added for repeatable checks.

### 2. Vue application interactions

- **Prompt summary:** Implement the approved Vue 3 notes interface and connect its note, tag, search, pin, view, and selection actions to the API.
- **AI suggestion:** Use Vue Composition API state and computed filtering, with reusable request handling for the REST endpoints.
- **Changes reviewed or made:** Kept the approved visual design separate from API behavior; implemented CRUD actions, tag assignment, pagination, and batch deletion; completed the long-press and drag-across selection interaction.
- **Verification:** The user confirmed that CRUD, tag operations, long-press selection, drag selection, batch deletion, editing, and list refresh all work. The frontend now refreshes notes and tags independently.

### 3. Railway deployment and database startup

- **Prompt summary:** Deploy the Vue/Express application with MySQL on Railway without hardcoding production credentials.
- **AI suggestion:** Build the Vue assets during deployment, serve them from Express, and read the database connection from service-provided environment variables.
- **Changes reviewed or made:** Configured the app to use Railway's MySQL variable references and initialize missing tables on server startup.
- **Verification:** Railway reported the application and MySQL services online, and the public application was manually tested.

## Current status

The user-confirmed note and tag workflows are working. The frontend uses independent note/tag refresh paths, a viewport-fixed top action bar, and an optional unpaginated notes view. Visual refinement remains a separate follow-up task.
