// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { addSavedId, loadSavedIds, removeSavedId } from "./lib/saved.js";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);

const MAX_JSON_BODY_BYTES = 100_000;

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > MAX_JSON_BODY_BYTES) {
      const error = new Error("Request body is too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(buffer);
  }

  const body = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(body || "{}");
  } catch {
    const error = new Error("Invalid JSON body");
    error.statusCode = 400;
    throw error;
  }
}

export function createApp({ savedPath } = {}) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const ids = await loadSavedIds(savedPath);
        return sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let payload;
        try {
          payload = await readJsonBody(req);
        } catch (err) {
          return sendJson(res, err.statusCode ?? 400, { error: err.message });
        }
        if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
          return sendJson(res, 400, { error: "Request body must be a JSON object" });
        }
        if (typeof payload.jobId !== "string" || !payload.jobId.trim()) {
          return sendJson(res, 400, { error: "jobId must be a non-empty string" });
        }
        const jobId = payload.jobId.trim();
        const jobs = await loadJobs();
        const job = findJob(jobs, jobId);
        if (!job) return sendJson(res, 404, { error: `Unknown job id: ${jobId}` });
        await addSavedId(jobId, savedPath);
        return sendJson(res, 200, job);
      }
      if (req.method === "DELETE" && url.pathname.startsWith("/api/saved/")) {
        let jobId;
        try {
          jobId = decodeURIComponent(url.pathname.slice("/api/saved/".length));
        } catch {
          return sendJson(res, 400, { error: "Invalid job id encoding" });
        }
        if (!jobId) return sendJson(res, 400, { error: "jobId is required" });
        const jobs = await loadJobs();
        if (!findJob(jobs, jobId)) return sendJson(res, 404, { error: `Unknown job id: ${jobId}` });
        const ids = await loadSavedIds(savedPath);
        if (!ids.includes(jobId)) return sendJson(res, 404, { error: `Saved job not found: ${jobId}` });
        await removeSavedId(jobId, savedPath);
        return sendJson(res, 200, { jobId });
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`,
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
          "referrer-policy": "strict-origin-when-cross-origin",
          "cache-control": file.endsWith(".html") ? "no-cache" : "public, max-age=300",
        });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
