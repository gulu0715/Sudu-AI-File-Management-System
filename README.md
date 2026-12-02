# Aurora Notes

A full-stack notes management system built for the SuDu AI pre-interview task.

## Stack
- Frontend: Vue 3 + Vite (JavaScript)
- Backend: Node.js + Express REST API
- Database: MySQL
- Deployment: Railway

## Approved product scope
- Note CRUD (title and text content)
- User-created tags (name and color), multi-tag assignment, and tag filtering
- Built-in Pinned state displayed in the unified tag area
- Search by title and content
- Grid and list views
- Page sizes: 2, 4, 6, 8, 10, 12
- Long-press and drag-across multi-selection on touch devices
- Batch delete with confirmation
- Responsive Aurora Notes design

## Repository structure
- `client/`: Vue frontend
- `server/`: Express API and MySQL access
- `database/`: SQL schema
- `.env.example`: required environment variable names (no secrets)

## Local development
Requirements: Node.js 24 LTS and npm.

1. Copy `.env.example` to `.env` and enter the MySQL connection values.
2. Install dependencies: `npm install`.
3. Create the tables by running `database/schema.sql` against the project database.
4. Start client and server: `npm run dev`.

The Vite development server proxies `/api` requests to Express. In production, Express serves the built Vue app from `client/dist`.

## Security
- Never commit `.env`, passwords, tokens, or production credentials.
- Use a dedicated database user, not the MySQL root account.
- Validate all write input on the server and use parameterized SQL.

## AI-assisted development process
This section will record 2–3 actual AI prompts, the suggestions received, the edits made, and how each change was verified. Entries will be added during implementation rather than fabricated afterwards.

## Project status
Initial project scaffold. CRUD, tag persistence, full UI integration, automated tests, and deployment are the next implementation steps.
