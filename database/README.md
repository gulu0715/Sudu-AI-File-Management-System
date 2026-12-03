# Database

Aurora Notes uses MySQL 8 and the `mysql2` promise client. The application schema contains three tables.

## Actual production database

The live application uses the MySQL service hosted on Railway. The Railway application service connects to it through Railway-provided `MYSQL*` environment variables.

A local MySQL installation is **not** used by the live deployment and is not required to open or use the hosted demo. The browser sends requests to the Express API; the backend alone accesses the database.

## Schema files

- `schema.sql` is the human-readable SQL reference for the application schema.
- `../server/src/config/init-db.js` is the runtime schema initializer. When the backend starts, it runs `CREATE TABLE IF NOT EXISTS` for the application tables.

Keep both definitions aligned whenever the schema changes. The SQL reference file does not mean the production database is hosted locally or manually started on the developer's computer.

## Tables

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `notes` | Stores note title, content, pin state, and timestamps | Primary key; index on pin state and update time |
| `tags` | Stores reusable tag names and hex colors | Primary key; unique tag name |
| `note_tags` | Junction table for the many-to-many note/tag relationship | Composite primary key `(note_id, tag_id)`; foreign keys to both parent tables |

`note_tags` uses `ON DELETE CASCADE` for both parent relationships. Deleting a note or tag removes only the relevant junction rows; deleting a tag does not delete its notes.

## Initialization and sample data

The backend initializes missing tables when the Railway application service starts. It does not automatically insert sample notes or tags. The live database is managed through the Railway service; the application reads its connection settings from the Railway environment.

## Optional local reproduction

Someone reproducing the project independently can create a separate MySQL database, configure local `DB_*` values in `.env`, and start the backend. This is an optional development setup only. It is separate from the deployed application and must never use production credentials for experimentation.

## Automated integrity checks

Broader MySQL regression checks run on dedicated `test/*` branches through GitHub Actions. Each run starts a disposable MySQL 8.4 service container and uses the `aurora_notes_test` database name with an explicit safety flag. The container is created for that CI run and is discarded afterwards.

The test database is neither local to the developer's computer nor connected to Railway production. Integration tests must never target the live database.

## Scope and limitations

The schema has no users, ownership columns, or row-level tenant boundaries because this pre-task version is a shared workspace. Authentication and per-user data isolation would require a separate product-scope and schema change.
