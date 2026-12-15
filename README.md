# Saved Jobs

[![Saved Jobs CI](https://github.com/damnsunnyy/insiderone-saved-jobs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/damnsunnyy/insiderone-saved-jobs/actions/workflows/ci.yml)

This project adds a saved-jobs feature to the starter job board provided for the InsiderOne Python Development Intern work sample.

The job listings and company names in the app are sample data. They are included to demonstrate the feature and do not represent real vacancies.

## What I built

You can save a job from the job list, view your saved jobs on the same page, and remove a job from your saved list.

The feature is supported by three API routes:

- `GET /api/saved` returns the jobs that have been saved.
- `POST /api/saved` saves a job. Send a JSON body such as `{ "jobId": "j1" }`.
- `DELETE /api/saved/:jobId` removes a job from the saved list.

The server checks that a job exists before saving it, and saving the same job more than once does not create duplicate entries. Saved job IDs are stored in `saved.json`, so they remain available after the page or server is restarted. Invalid requests and unknown job IDs receive an error response instead of crashing the server. JSON request bodies are capped at 100,000 bytes (including multi-byte UTF-8 input), and API responses use no-store caching and content-type protection headers.

## Run the project

You need Node.js 20 or newer. No additional packages are required.

From the project directory, start the server:

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

To run the tests:

```bash
npm test
```

The tests use Node's built-in test runner and temporary storage files. GitHub Actions runs syntax checks and the full API/persistence suite on each pull request.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) for the engineering boundaries and local-only security model.

## A decision I made

I used a JSON file to store saved job IDs rather than adding a database. The brief only needs a small amount of data to persist, and file storage keeps the implementation straightforward without introducing extra dependencies. The server looks up the saved IDs against the existing job list when returning saved jobs.

## What I would do next

If this were going beyond the work sample, I would add user accounts so each person has their own saved list. If the app needed to support multiple server instances or heavier use, I would move the saved data to a database and use storage designed for concurrent writes.

## Tool use

GitHub Copilot assisted with parts of the saved-jobs implementation and test-writing. I reviewed and adjusted the changes, checked the API behaviour and persistence, and ran the test suite before submitting.
