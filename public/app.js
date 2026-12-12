const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const savedStatus = document.getElementById("saved-status");
const jobsStatus = document.getElementById("jobs-status");
let savedIds = new Set();
const savingIds = new Set();

function jobDescription(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

async function responseJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function loadSaved() {
  savedStatus.textContent = "Loading saved jobs...";
  try {
    const res = await fetch("/api/saved");
    if (!res.ok) {
      const error = await responseJson(res);
      throw new Error(error.error || "Could not load saved jobs");
    }
    const jobs = await res.json();
    savedIds = new Set(jobs.map((job) => job.id));
    savedList.innerHTML = "";

    if (jobs.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No saved jobs yet.";
      savedList.append(empty);
      savedStatus.textContent = "";
      return true;
    }

    for (const job of jobs) {
      const li = document.createElement("li");
      const text = document.createElement("span");
      text.textContent = jobDescription(job);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.disabled = savingIds.has(`remove:${job.id}`);
      remove.addEventListener("click", async () => {
        const key = `remove:${job.id}`;
        if (savingIds.has(key)) return;
        savingIds.add(key);
        remove.disabled = true;
        savedStatus.textContent = "Removing saved job...";
        try {
          const response = await fetch(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
          if (!response.ok) {
            const error = await responseJson(response);
            throw new Error(error.error || "Could not remove saved job");
          }
          await loadSaved();
          await show(search.value);
        } catch (error) {
          savedStatus.textContent = error.message || "Could not remove saved job";
          remove.disabled = false;
        } finally {
          savingIds.delete(key);
        }
      });

      li.append(text, remove);
      savedList.append(li);
    }
    savedStatus.textContent = "";
    return true;
  } catch (error) {
    savedIds = new Set();
    savedList.innerHTML = "";
    const failed = document.createElement("li");
    failed.textContent = "Could not load saved jobs. Please try again.";
    savedList.append(failed);
    savedStatus.textContent = error.message || "Could not load saved jobs";
    return false;
  }
}

async function show(query = "") {
  jobsStatus.textContent = "Loading jobs...";
  list.innerHTML = "";
  try {
    const res = await fetch(`/api/jobs?q=${encodeURIComponent(query)}`);
    if (!res.ok) {
      const error = await responseJson(res);
      throw new Error(error.error || "Could not load jobs");
    }
    const jobs = await res.json();
    jobsStatus.textContent = jobs.length === 0 ? "No jobs matched your search." : "";

    for (const job of jobs) {
      const li = document.createElement("li");
      const text = document.createElement("span");
      text.textContent = jobDescription(job);

      const save = document.createElement("button");
      save.type = "button";
      const saved = savedIds.has(job.id);
      save.textContent = saved ? "Saved" : "Save";
      save.disabled = saved || savingIds.has(`save:${job.id}`);
      save.addEventListener("click", async () => {
        const key = `save:${job.id}`;
        if (savingIds.has(key)) return;
        savingIds.add(key);
        save.disabled = true;
        save.textContent = "Saving...";
        jobsStatus.textContent = "";
        try {
          const response = await fetch("/api/saved", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jobId: job.id }),
          });
          if (!response.ok) {
            const error = await responseJson(response);
            throw new Error(error.error || "Could not save job");
          }
          await loadSaved();
          await show(search.value);
        } catch (error) {
          jobsStatus.textContent = error.message || "Could not save job. Check your connection and try again.";
          save.disabled = false;
          save.textContent = "Save";
        } finally {
          savingIds.delete(key);
        }
      });

      li.append(text, save);
      list.append(li);
    }
  } catch (error) {
    jobsStatus.textContent = error.message || "Could not load jobs. Please try again.";
  }
}

search.addEventListener("input", () => show(search.value));
await loadSaved();
await show();
