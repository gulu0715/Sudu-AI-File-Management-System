# GitHub Actions and deployment

This directory contains the project's automated quality checks and documents how source control relates to the hosted deployment.

## Main-branch workflow

| Workflow | Trigger | Checks |
| --- | --- | --- |
| `workflows/ci.yml` | Push to `main`; pull request targeting `main` | Install dependencies, run server unit tests, and build the Vue frontend |

The main CI workflow does not connect to or modify the Railway MySQL production database.

## Production branch and Railway

`main` is the single source of truth for the production application. Normal feature, bug-fix, UI, and project-documentation changes belong in `main`.

The Railway Four-Point Star App service follows `main` and builds/deploys application changes from that branch. The separate Railway MySQL service stores the production notes, tags, and note/tag relationships. Test branches are not connected to the production deployment.

## Test-only branches

Dedicated `test/*` branches are used for additional test scripts and test-only workflows, such as MySQL integration tests and HTTP API regression tests. New test branches must be created from the latest `main` and should contain only test code or test workflow configuration.

Some older test branches were created before the branch rule was clarified and may contain historical application or documentation changes. They are not authoritative application branches and must not be merged wholesale into `main`. Do not use them as the base for new application work.

## Temporary database isolation

The database integration workflow on test branches starts a temporary MySQL 8.4 service container in GitHub Actions. It uses the isolated database name `aurora_notes_test` and requires `CI_MYSQL_INTEGRATION=true` before running destructive database tests.

This temporary CI database:
- exists only during the relevant GitHub Actions run;
- is separate from Railway's production MySQL service;
- is not installed or run on the developer's computer; and
- is discarded after the test job completes.

Never put Railway production credentials in GitHub Actions test variables or point integration tests at the live database.
