# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## What I built

- Added a Save button to every job in the list.
- Added a Saved jobs section that remains after reloads.
- Added Remove controls for saved jobs.
- Added `POST /api/saved`, `GET /api/saved`, and `DELETE /api/saved/:jobId`.
- Validates unknown job ids and prevents duplicate saved jobs.
- Persists saved job ids in `saved.json` on the server.

## Run it

You need Node 20 or newer. There are no packages to install.

```sh
npm start
# Open http://localhost:3000

npm test
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Decision

I stored only job ids in a JSON file. This keeps persistence simple while the server joins ids back to the existing job data, so stale job details cannot be copied into the saved file.

## What I would do next

I would add authentication and per-user saved lists, along with stronger file locking or a database for multiple server processes.

A small saved-job API and Node test coverage were added with the help of GitHub Copilot; I reviewed and adapted the implementation and ran the tests.
