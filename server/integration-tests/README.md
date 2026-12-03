# MySQL and API integration tests

These tests exercise the real MySQL schema, foreign keys, transaction behaviour, Express routes, middleware, and HTTP responses. They are separate from the fast unit tests.

## Safety requirement

The test runner refuses to start unless both conditions are true:

- `CI_MYSQL_INTEGRATION=true`
- `MYSQLDATABASE=aurora_notes_test` (or `DB_NAME=aurora_notes_test`)

Use a disposable MySQL database named exactly `aurora_notes_test`. The tests create and delete fixtures and call `pool.end()` when finished. Never point this suite at Railway, production, or a database containing user data.

## Run in CI

The `Database integration tests` GitHub Actions workflow starts an ephemeral MySQL 8.4 service container, creates `aurora_notes_test`, and runs:

```bash
npm install
npm run test:integration --workspace server
npm test
npm run build
```

The workflow runs on pushes to branches matching `test/**`. It also runs for pull requests targeting `main` when server files or this workflow change.

## Coverage

- `mysql.integration.test.js` verifies idempotent schema creation, InnoDB tables, note/tag mapping, unique relationship constraints, cascading deletes, rollback behaviour, and the notes/tags HTTP APIs.
- `security.integration.test.js` verifies Helmet response headers, API 404 handling, malformed and oversized JSON responses, duplicate tag rename handling, repeated search parameters, invalid IDs, and batch-delete boundaries.

All integration tests use random fixture prefixes so records from separate runs do not collide.