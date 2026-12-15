# Contributing

This repository is a small Node.js job-board work sample. It uses only built-in Node modules and JSON files; keep it dependency-light.

## Local checks

```bash
node --check server.js
node --check lib/jobs.js
node --check lib/saved.js
node --check public/app.js
npm test
```

## Engineering guidelines

- Keep API validation explicit and return stable HTTP status codes.
- Enforce request-body limits in bytes, not JavaScript string characters.
- Preserve atomic file replacement and serialized writes for saved-job persistence.
- Use temporary directories in tests; never mutate the checked-in sample data.
- Keep sample job listings clearly labelled as sample data.
- Do not claim user-specific storage or authentication; those are not implemented.

## Pull requests

Describe the affected API route, persistence behaviour, and tests performed.
