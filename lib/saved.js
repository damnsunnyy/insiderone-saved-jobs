import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SAVED_PATH = new URL("../saved.json", import.meta.url);
let writeQueue = Promise.resolve();

export async function loadSavedIds(path = SAVED_PATH) {
  const storagePath = path instanceof URL ? fileURLToPath(path) : path;
  let raw;
  try {
    raw = await readFile(storagePath, "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return [];
    throw err;
  }

  if (!raw.trim()) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return [...new Set(parsed.filter((id) => typeof id === "string" && id.trim()).map((id) => id.trim()))];
}

async function updateSavedIds(update, path = SAVED_PATH) {
  const operation = writeQueue.then(async () => {
    const ids = await loadSavedIds(path);
    const next = update(ids);
    const unique = [...new Set(next.filter((id) => typeof id === "string" && id.trim()).map((id) => id.trim()))];
    const storagePath = path instanceof URL ? fileURLToPath(path) : path;
    const temporaryPath = `${storagePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(temporaryPath, `${JSON.stringify(unique, null, 2)}\n`, "utf8");
    await rename(temporaryPath, storagePath);
    return unique;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

export function addSavedId(jobId, path = SAVED_PATH) {
  return updateSavedIds((ids) => (ids.includes(jobId) ? ids : [...ids, jobId]), path);
}

export function removeSavedId(jobId, path = SAVED_PATH) {
  return updateSavedIds((ids) => ids.filter((id) => id !== jobId), path);
}
