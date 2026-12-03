# GitHub Actions

This directory contains the project's automated quality checks.

## Workflows

| Workflow | Trigger | Checks |
| --- | --- | --- |
| `workflows/ci.yml` | Push to `main`; pull request targeting `main` | Install dependencies, run unit tests, build the Vue frontend |
| Database integration workflow (on test branches) | Push to a dedicated `test/**` branch | Start a temporary MySQL 8.4 service, run isolated database/API regression tests, run unit tests, build frontend |

## Branch and deployment boundary

`main` is the only production application branch. Normal feature and UI changes belong directly in `main`; Railway follows `main`.

Dedicated `test/**` branches are only for test scripts and test-only workflows. They are not used to hold normal application feature changes and are not connected to the production Railway service. Test-branch changes are not merged wholesale into `main`.

## Test database isolation

Test-branch database workflows use a temporary MySQL 8.4 service container and the database name `aurora_notes_test`. Integration test code checks that database name and the `CI_MYSQL_INTEGRATION=true` flag before it performs any database work. Production credentials must never be used by a test workflow.