# Four-Point Star

Four-Point Star is a full-stack notes application built for the SuDu AI full-stack development pre-task. The project demonstrates a Vue frontend, an Express REST API, MySQL persistence, and a live cloud deployment.

## Live application

**Live demo:** https://four-point-star.up.railway.app  
**Source code:** https://github.com/gulu0715/Sudu-AI-File-Management-System

The live demo is hosted online. The running application uses Railway for both the application service and the MySQL database; a local MySQL installation is not required to open or use the demo.

## Project scope

The implementation focuses on the notes workflows and supporting features in the pre-task:

- Create, edit, and delete notes. Selecting an existing note opens it directly in the editor.
- Create, rename, recolor, filter, and delete custom tags.
- Assign multiple tags to a note.
- Pin and unpin notes; pinned notes appear first.
- Search note titles and content.
- Switch between grid and list layouts.
- Choose page sizes of 2, 4, 6, 8, 10, 12, or `All` to display all matching notes without pagination.
- Select multiple notes with a long press, extend selection by dragging across cards, and delete selected notes in one action.
- Responsive layout for desktop and mobile screens.

## Technology

- **Frontend:** Vue 3, Vite, JavaScript (ES modules)
- **Backend:** Node.js, Express 5, JavaScript (CommonJS)
- **Database:** MySQL 8, mysql2
- **Hosting and deployment:** Railway
- **Source control and CI:** GitHub, GitHub Actions

## Hosted architecture

The production request flow is:

```text
Web browser
    |
    v
Railway - Four-Point Star App
  - Express serves the built Vue frontend
  - Express provides the REST API
    |
    v
Railway - MySQL
  - notes
  - tags
  - note_tags
```

The browser communicates with the application API. It does not connect directly to MySQL. Database connection values are supplied to the Railway application service through Railway environment variables; production credentials are not stored in this repository.

## Repository structure

- `client/` — Vue application and Vite configuration.
- `server/` — Express API, database connection, route handlers, validation, and unit tests.
- `database/schema.sql` — SQL reference schema for the three application tables.
- `.github/workflows/ci.yml` — main-branch quality checks.
- `.env.example` — template for optional local reproduction; it is not used by the hosted Railway deployment.

## Module documentation

- [Frontend](client/README.md) — Vue structure, API data flow, independent section refresh, fixed header, and note display options.
- [Backend API](server/README.md) — Express routes, runtime configuration, validation, and error handling.
- [Unit tests](server/test/README.md) — test commands and unit-test coverage.
- [Database](database/README.md) — Railway database usage, schema, relationships, and initialization.
- [GitHub Actions](.github/README.md) — CI checks, test-branch isolation, and deployment boundaries.

## Production deployment and database

The production application is deployed from `main` to Railway. The Railway application service serves the built Vue frontend and the Express API. It connects to the separate Railway MySQL service using Railway-provided `MYSQL*` variables.

When the backend starts, it runs `CREATE TABLE IF NOT EXISTS` for `notes`, `tags`, and `note_tags`. This initializes missing tables; it does not insert sample notes or tags. The SQL in `database/schema.sql` documents the same structure.

**The live project workflow uses the hosted Railway database.** The optional local instructions below are only for someone who independently wants to reproduce the project on their own machine; they do not describe the deployed environment or the database used by the live demo.

## Optional local reproduction

A separate local setup is possible for contributors who want to run their own copy. It requires Node.js 22.12 or newer, npm, and a separately configured MySQL 8.x instance.

1. Clone the repository and open its root folder.
2. Copy `.env.example` to `.env`.
   - PowerShell: `Copy-Item .env.example .env`
   - macOS/Linux: `cp .env.example .env`
3. Configure the `DB_*` values for that contributor's own MySQL database. Do not put Railway production credentials in a local file or share them.
4. Install dependencies from the repository root:

   ```bash
   npm install
   ```

5. Start the frontend and backend together:

   ```bash
   npm run dev
   ```

The Vite development server runs on port 5173 and proxies `/api` requests to the local Express server on port 4000. This optional setup is separate from the online Railway deployment.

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

Write requests are validated by the server. SQL values use parameterized queries, and note/tag assignments are protected by foreign keys and database transactions.

## Tests and continuous integration

Run the main-branch unit tests from the repository root:

```bash
npm test
```

The unit tests use Node.js's built-in test runner and do not require a MySQL server. The main-branch GitHub Actions workflow installs dependencies, runs `npm test`, and builds the Vue frontend on pushes to `main` and pull requests targeting `main`.

Additional MySQL and HTTP API regression scripts are run on dedicated test branches in GitHub Actions. Those workflows start a disposable MySQL 8.4 service container for the test run. That container is isolated from both the Railway production database and the developer's computer; it is not the database used by the live app.

## Security and assignment limitations

This pre-task implementation does not include user accounts, authentication, authorization, or per-user data separation. Visitors to the same live instance share the same notes and tags, and the public API allows changes. It is a shared demonstration workspace, not a private multi-user notes service. Do not enter passwords, personal information, or other sensitive content.

## AI-assisted development record

The following entries summarize representative AI-assisted tasks, the suggestions considered, the implementation work, and how the result was checked. They describe the development process rather than claiming that AI produced the whole project.

### 1. Notes and tags API

- **Prompt summary:** Implement note and tag CRUD endpoints using Express and MySQL, including pin state and tag assignment.
- **AI suggestion considered:** Separate note and tag route modules, use a junction table for the many-to-many relationship, and validate input on the server.
- **Implementation:** The API uses separate route modules, parameterized SQL, validation helpers, and transactions when note/tag relationships are changed.
- **Verification:** Note and tag workflows were exercised through the deployed application; server-side validation is covered by automated unit tests.

### 2. Vue application interactions

- **Prompt summary:** Connect the Vue notes interface to the REST API and support search, tags, pinning, grid/list views, and multi-selection.
- **AI suggestion considered:** Keep UI state in Vue, use computed filtering, and centralize API request handling.
- **Implementation:** The frontend includes note and tag management, long-press and drag selection, batch deletion, independent note/tag refresh paths, a viewport-fixed top bar, and an option to display all filtered notes.
- **Verification:** The core CRUD, tag, pin, selection, batch-delete, editing, and refresh workflows were manually checked in the live application. Browser-based E2E automation is not yet part of the main CI workflow.

### 3. Railway deployment and database initialization

- **Prompt summary:** Deploy the Vue/Express app with an online MySQL database without committing production credentials.
- **AI suggestion considered:** Build the Vue assets and serve them through Express, while reading database settings from the hosting environment.
- **Implementation:** Railway hosts the application and MySQL as separate services. The backend reads Railway-provided database variables and initializes missing tables at startup.
- **Verification:** The Railway production deployment was checked against the latest `main` commit, and the application and database services were reported online.

## Current status

The requested notes workflows are implemented and the live application is deployed. The main-branch CI verifies server unit tests and the Vue production build. Browser-based end-to-end automation is not included in the current CI workflow. Authentication, multi-user data isolation, and other commercial-product features are outside the current pre-task scope.
