# Unit tests

This directory contains fast server-side tests that do not require a running MySQL server, an HTTP listener, or access to the Railway production database.

## Run

From the repository root:

```bash
npm test
```

Or run the server workspace tests:

```bash
npm test --workspace server
```

The server test script runs `test/validation.test.js` and `test/notes.test.js`.

## Coverage

- `validation.test.js` checks positive/safe ID parsing, note creation validation, partial note updates, tag ID normalization, title/content limits, tag-count limits, and tag color/name validation.
- `notes.test.js` checks empty-result handling and mapping database note/tag rows into API response values, including numeric IDs and boolean pin state.

These unit tests use Node.js's built-in test runner and mock the database interaction where needed. They do not modify online data.

## Separate database/API regression tests

Broader MySQL and HTTP API regression scripts are maintained on dedicated `test/*` branches. Their GitHub Actions workflow starts a disposable MySQL 8.4 service container, uses the isolated `aurora_notes_test` database name, and enables an explicit integration-test safety flag.

That temporary database exists only for the GitHub Actions run. It is not a local database, is not the Railway production database, and is not used by the live application. Test branches are for test scripts and test-only workflows; do not merge their historical application experiments into `main`.
