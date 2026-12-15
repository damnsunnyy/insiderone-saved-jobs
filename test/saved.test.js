import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";
import { loadSavedIds } from "../lib/saved.js";

let tempDir;
let savedPath;
let server;
let baseUrl;

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "job-board-test-"));
  savedPath = join(tempDir, "saved.json");
  await writeFile(savedPath, "[]\n", "utf8");
  server = await startServer();
});

after(async () => {
  await stopServer();
  await rm(tempDir, { recursive: true, force: true });
});

async function startServer() {
  const running = createApp({ savedPath }).listen(0, "127.0.0.1");
  await new Promise((resolve) => running.once("listening", resolve));
  const address = running.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
  return running;
}

async function stopServer() {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  server = null;
}

async function postRaw(body) {
  return fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

async function post(jobId) {
  return postRaw(JSON.stringify({ jobId }));
}

async function resetSaved(content = "[]\n") {
  await writeFile(savedPath, content, "utf8");
}

test("missing saved.json is treated as an empty list", async () => {
  await unlink(savedPath);
  assert.deepEqual(await loadSavedIds(savedPath), []);
  const response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);

  const saveResponse = await post("j1");
  assert.equal(saveResponse.status, 200);
  assert.equal((await saveResponse.json()).id, "j1");
});

test("empty saved.json is treated as an empty list", async () => {
  await resetSaved("");
  assert.deepEqual(await loadSavedIds(savedPath), []);
  const response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test("invalid JSON in saved.json is treated as an empty list", async () => {
  await resetSaved("{broken");
  assert.deepEqual(await loadSavedIds(savedPath), []);
  const response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test("non-array saved.json is treated as an empty list", async () => {
  await resetSaved('{"jobId":"j1"}\n');
  assert.deepEqual(await loadSavedIds(savedPath), []);
  const response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test("valid saved IDs are preserved and deduplicated", async () => {
  await resetSaved('["j1", "j1", "j2", 123, null, ""]\n');
  assert.deepEqual(await loadSavedIds(savedPath), ["j1", "j2"]);
});

test("duplicate POSTs save a known job only once", async () => {
  await resetSaved();
  let response = await post("j2");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, "j2");

  response = await post("j2");
  assert.equal(response.status, 200);
  const saved = await (await fetch(`${baseUrl}/api/saved`)).json();
  assert.deepEqual(saved.map((job) => job.id), ["j2"]);
});

test("POST rejects an unknown job ID with a clear 404", async () => {
  await resetSaved();
  const response = await post("not-a-job");
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Unknown job id/);
});

test("POST rejects malformed JSON with 400", async () => {
  await resetSaved();
  const response = await postRaw('{broken');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Invalid JSON body/);
});

test("POST rejects a null request body with 400", async () => {
  await resetSaved();
  const response = await postRaw("null");
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /JSON object/);
});

test("POST rejects missing and invalid jobId values with 400", async () => {
  await resetSaved();
  for (const body of ["{}", '{"jobId":null}', '{"jobId":123}', '{"jobId":""}', '["j1"]', '"j1"', "42"]) {
    const response = await postRaw(body);
    assert.equal(response.status, 400, `body: ${body}`);
  }
});

test("DELETE rejects an unknown job ID with a clear 404", async () => {
  await resetSaved();
  const response = await fetch(`${baseUrl}/api/saved/not-a-job`, { method: "DELETE" });
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Unknown job id/);
});

test("DELETE rejects an unsaved job consistently", async () => {
  await resetSaved('["j1"]\n');
  const response = await fetch(`${baseUrl}/api/saved/j2`, { method: "DELETE" });
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Saved job not found/);
});

test("deleting the same saved job twice returns 404 on the second delete", async () => {
  await resetSaved('["j1"]\n');
  let response = await fetch(`${baseUrl}/api/saved/j1`, { method: "DELETE" });
  assert.equal(response.status, 200);
  response = await fetch(`${baseUrl}/api/saved/j1`, { method: "DELETE" });
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Saved job not found/);
});

test("saved jobs persist across server restart", async () => {
  await resetSaved();
  let response = await post("j3");
  assert.equal(response.status, 200);

  await stopServer();
  server = await startServer();

  response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).map((job) => job.id), ["j3"]);
});

test("POST recovers and saves successfully after missing storage", async () => {
  await unlink(savedPath);
  let response = await post("j4");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, "j4");

  const saved = await (await fetch(`${baseUrl}/api/saved`)).json();
  assert.deepEqual(saved.map((job) => job.id), ["j4"]);
});

test("POST enforces the JSON request limit in bytes, including multibyte UTF-8", async () => {
  await resetSaved();
  const response = await postRaw(JSON.stringify({ jobId: "é".repeat(60_000) }));
  assert.equal(response.status, 413);
  assert.match((await response.json()).error, /too large/i);
});

test("API responses include no-store and content-type protection headers", async () => {
  const response = await fetch(`${baseUrl}/api/saved`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("static pages include framing and referrer protections", async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
});
