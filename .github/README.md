# GitHub Actions

This directory contains the project's automated quality checks.

## Workflows

| Workflow | Trigger | Checks |
| --- | --- | --- |
| `workflows/ci.yml` | Push to `main`; pull request targeting `main` | Install dependencies, run unit tests, build the Vue frontend |
| `workflows/database-integration.yml` | Push to `test/**`; pull request targeting `main` when server/workflow files change | Start MySQL 8.4, run MySQL/API integration tests, run unit tests, build frontend |

## Branch and deployment boundary

`main` remains the production source branch. The `test/**` branches are isolated development and regression-test branches; their pushes trigger GitHub Actions but do not change the Railway production source branch.

Changes should only reach production through an explicitly reviewed merge to `main`. A passing test-branch workflow does not deploy the branch to Railway.

## Test database isolation

The database workflow uses a temporary MySQL 8.4 service container and the database name `aurora_notes_test`. The integration test code checks that database name and the `CI_MYSQL_INTEGRATION=true` flag before it performs any database work.