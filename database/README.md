# Database

Aurora Notes uses MySQL 8 and the `mysql2` promise client. The current schema is intentionally small and contains three application tables.

## Schema files

- `schema.sql` is the human-readable SQL reference for a fresh database.
- `../server/src/config/init-db.js` is the runtime schema initializer. It uses `CREATE TABLE IF NOT EXISTS` when the backend starts.

Keep both definitions aligned whenever the schema changes.

## Tables

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `notes` | Stores note title, content, pin state, and timestamps | Primary key; index on pin state and update time |
| `tags` | Stores reusable tag names and hex colors | Primary key; unique tag name |
| `note_tags` | Junction table for the many-to-many note/tag relationship | Composite primary key `(note_id, tag_id)`; foreign keys to both parent tables |

`note_tags` uses `ON DELETE CASCADE` for both parent relationships. Deleting a note or tag removes only the relevant junction rows; deleting a tag does not delete its notes.

## Local setup

Create a local database named `aurora_notes`, configure the connection values in the repository `.env` file, and start the backend. The server creates missing tables automatically. No demo records are inserted at startup.

## Integrity checks

Broader MySQL regression checks are maintained on dedicated `test/*` branches. They use a disposable database named `aurora_notes_test` to check schema initialization, unique constraints, foreign keys, cascade rules, and transactional rollback. They must never run against production.

## Scope and limitations

The schema has no users, ownership columns, or row-level tenant boundaries because this assignment version is a shared workspace. Authentication and per-user data isolation would require a deliberate schema and API design change.