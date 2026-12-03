# Unit tests

This directory contains fast tests that do not require a running MySQL server or an HTTP listener.

## Run

From the repository root:

```bash
npm test
```

Or run the server workspace tests:

```bash
npm test --workspace server
```

The server test script explicitly runs `test/validation.test.js` and `test/notes.test.js`.

## Coverage

- `validation.test.js` checks positive/safe ID parsing, note creation validation, partial note updates, tag ID normalization, title/content limits, tag-count limits, and tag color/name validation.
- `notes.test.js` checks empty-result handling and mapping database note/tag rows into API response values, including numeric IDs and boolean pin state.

These are unit tests. Broader database and HTTP regression scripts are maintained on separate `test/*` branches, so the production source branch remains focused on application code and its normal unit tests.