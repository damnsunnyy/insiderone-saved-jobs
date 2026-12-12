const $ = (selector) => document.querySelector(selector);
const state = { jobs: [], saved: new Set(), view: "all", query: "", location: "all", sort: "recommended", api: false, busy: new Set() };
const money = (value) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Number(value) || 0);
const safeText = (value) => String(value ?? "");
const escapeHtml = (value) => safeText(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const storageKey = "fieldnotes.saved.v1";

function readLocalSaved() {
  try { const parsed = JSON.parse(localStorage.getItem(storageKey) || "[]"); return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []; }
  catch { return []; }
}
function writeLocalSaved() { try { localStorage.setItem(storageKey, JSON.stringify([...state.saved])); } catch { showToast("This browser could not save local changes."); } }
async function jsonOrEmpty(response) { try { return await response.json(); } catch { return {}; } }
async function loadJobs() {
  try {
    const response = await fetch("/api/jobs");
    if (response.ok) { state.api = true; return await response.json(); }
  } catch { /* Static hosting has no Node API; use the published sample data. */ }
  const response = await fetch("./jobs.json");
  if (!response.ok) throw new Error("The job list could not be loaded. Refresh the page to try again.");
  state.api = false;
  return response.json();
}
async function loadSaved() {
  if (!state.api) { state.saved = new Set(readLocalSaved()); return; }
  const response = await fetch("/api/saved");
  if (!response.ok) throw new Error("Saved jobs could not be loaded.");
  const jobs = await response.json();
  state.saved = new Set(jobs.map((job) => job.id));
}
function showToast(message) {
  const toast = $("#toast"); toast.textContent = message; toast.classList.add("visible");
  clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove("visible"), 2600);
}
function categoryFor(job) {
  const title = job.title.toLowerCase();
  if (title.includes("design")) return "Design";
  if (title.includes("data")) return "Data";
  if (title.includes("backend") || title.includes("frontend") || title.includes("developer")) return "Engineering";
  if (title.includes("finance")) return "Finance";
  if (title.includes("marketing")) return "Marketing";
  if (title.includes("writer") || title.includes("content")) return "Content";
  return "Operations";
}
function initials(company) { return safeText(company).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase(); }
function visibleJobs() {
  const query = state.query.trim().toLowerCase();
  let jobs = state.jobs.filter((job) => {
    const matchesQuery = !query || [job.title, job.company, job.location, categoryFor(job)].some((value) => safeText(value).toLowerCase().includes(query));
    const isRemote = safeText(job.location).toLowerCase().includes("remote");
    const matchesLocation = state.location === "all" || (state.location === "remote" ? isRemote : !isRemote);
    const matchesView = state.view !== "saved" || state.saved.has(job.id);
    return matchesQuery && matchesLocation && matchesView;
  });
  if (state.sort === "stipend-desc") jobs.sort((a, b) => b.stipend - a.stipend);
  if (state.sort === "stipend-asc") jobs.sort((a, b) => a.stipend - b.stipend);
  if (state.sort === "title") jobs.sort((a, b) => a.title.localeCompare(b.title));
  if (state.sort === "company") jobs.sort((a, b) => a.company.localeCompare(b.company));
  return jobs;
}
function updateStats() {
  const remote = state.jobs.filter((job) => safeText(job.location).toLowerCase().includes("remote")).length;
  const average = state.jobs.length ? state.jobs.reduce((sum, job) => sum + Number(job.stipend || 0), 0) / state.jobs.length : 0;
  $("#stat-total").textContent = state.jobs.length;
  $("#stat-remote").textContent = remote;
  $("#stat-saved").textContent = state.saved.size;
  $("#stat-average").textContent = average ? "₹" + money(average) : "—";
  $("#nav-saved-count").textContent = state.saved.size;
  $("#saved-tab-count").textContent = state.saved.size;
  $("#all-tab-count").textContent = state.jobs.length;
  $("#saved-summary-count").textContent = state.saved.size;
  $("#export-saved").disabled = state.saved.size === 0;
  $("#connection-label").textContent = state.api ? "Live board" : "Browser mode";
  $("#connection-label").parentElement.classList.toggle("offline", !state.api);
}
function render() {
  const jobs = visibleJobs();
  const grid = $("#job-grid"); grid.innerHTML = "";
  $("#board-count").textContent = jobs.length + (jobs.length === 1 ? " role" : " roles");
  $("#status").textContent = state.jobs.length ? "" : "No opportunities are available right now.";
  $("#empty-state").hidden = jobs.length > 0;
  $("#job-grid").hidden = jobs.length === 0;
  $("#clear-search").hidden = !state.query;
  $("#search").value = state.query;
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.view === state.view; tab.classList.toggle("active", active); tab.setAttribute("aria-selected", String(active));
  });
  updateStats();
  for (const job of jobs) {
    const saved = state.saved.has(job.id), busy = state.busy.has(job.id);
    const card = document.createElement("article"); card.className = "job-card";
    card.innerHTML = `
      <div class="card-top"><span class="company-mark">${escapeHtml(initials(job.company))}</span><span class="category-tag">${escapeHtml(categoryFor(job))}</span><button class="save-icon ${saved ? "is-saved" : ""}" type="button" data-action="save" data-id="${escapeHtml(job.id)}" aria-label="${saved ? "Remove from saved jobs" : "Save job"}" title="${saved ? "Remove from saved jobs" : "Save job"}" ${busy ? "disabled" : ""}>${saved ? "♥" : "♡"}</button></div>
      <div class="card-main"><p class="company-name">${escapeHtml(job.company)}</p><h3>${escapeHtml(job.title)}</h3><p class="job-location"><span>⌖</span> ${escapeHtml(job.location)}</p></div>
      <div class="card-bottom"><div><span class="stipend-label">MONTHLY STIPEND</span><strong>₹${money(job.stipend)}<small> / month</small></strong></div><div class="card-actions"><button class="details-button" type="button" data-action="details" data-id="${escapeHtml(job.id)}">Details <span>↗</span></button><button class="save-button ${saved ? "saved" : ""}" type="button" data-action="save" data-id="${escapeHtml(job.id)}" ${busy ? "disabled" : ""}>${busy ? "Saving…" : saved ? "Saved" : "Save role"}</button></div></div>`;
    grid.append(card);
  }
}
async function toggleSaved(id) {
  if (state.busy.has(id)) return;
  const wasSaved = state.saved.has(id); state.busy.add(id); render();
  try {
    if (state.api) {
      const response = await fetch(wasSaved ? `/api/saved/${encodeURIComponent(id)}` : "/api/saved", {
        method: wasSaved ? "DELETE" : "POST",
        headers: wasSaved ? {} : { "content-type": "application/json" },
        body: wasSaved ? undefined : JSON.stringify({ jobId: id })
      });
      if (!response.ok) { const data = await jsonOrEmpty(response); throw new Error(data.error || "That change could not be saved."); }
    }
    if (wasSaved) state.saved.delete(id); else state.saved.add(id);
    if (!state.api) writeLocalSaved();
    showToast(wasSaved ? "Removed from your shortlist." : "Added to your shortlist.");
  } catch (error) { showToast(error.message || "Something went wrong. Try again."); }
  finally { state.busy.delete(id); render(); }
}
function openDetails(id) {
  const job = state.jobs.find((item) => item.id === id); if (!job) return;
  const saved = state.saved.has(id);
  $("#dialog-content").innerHTML = `
    <p class="section-kicker"><i></i> ROLE DETAILS</p><span class="dialog-category">${escapeHtml(categoryFor(job))}</span>
    <h2>${escapeHtml(job.title)}</h2><p class="dialog-company">${escapeHtml(job.company)}</p>
    <div class="detail-grid"><div><span>LOCATION</span><strong>${escapeHtml(job.location)}</strong></div><div><span>MONTHLY STIPEND</span><strong>₹${money(job.stipend)}</strong></div><div><span>WORK ARRANGEMENT</span><strong>${safeText(job.location).toLowerCase().includes("remote") ? "Remote" : "Location-based"}</strong></div><div><span>LISTING ID</span><strong>${escapeHtml(job.id.toUpperCase())}</strong></div></div>
    <p class="dialog-note">This board contains sample opportunities for demonstration. Confirm role details with the hiring organisation before making an application.</p>
    <button class="primary-button dialog-save" type="button" data-action="save" data-id="${escapeHtml(id)}">${saved ? "Remove from saved" : "Save this role"}</button>`;
  $("#job-dialog").showModal();
}
function exportSaved() {
  const jobs = state.jobs.filter((job) => state.saved.has(job.id));
  if (!jobs.length) return;
  const columns = ["id", "title", "company", "location", "stipend"];
  const csv = [columns.join(","), ...jobs.map((job) => columns.map((key) => '"' + safeText(job[key]).replace(/"/g, '""') + '"').join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "fieldnotes-saved-jobs.csv"; link.click(); URL.revokeObjectURL(url);
  showToast("Your saved roles have been exported.");
}
function resetFilters() { state.query = ""; state.location = "all"; state.sort = "recommended"; $("#location-filter").value = "all"; $("#sort").value = "recommended"; render(); }
document.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]"); if (!action) return;
  const id = action.dataset.id;
  if (action.dataset.action === "save") toggleSaved(id);
  if (action.dataset.action === "details") openDetails(id);
});
$("#search").addEventListener("input", (event) => { state.query = event.target.value; render(); });
$("#clear-search").addEventListener("click", () => { state.query = ""; render(); $("#search").focus(); });
$("#location-filter").addEventListener("change", (event) => { state.location = event.target.value; render(); });
$("#sort").addEventListener("change", (event) => { state.sort = event.target.value; render(); });
$("#reset-filters").addEventListener("click", resetFilters);
$("#empty-reset").addEventListener("click", () => { state.view = "all"; resetFilters(); });
document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => { state.view = tab.dataset.view; render(); }));
$("#export-saved").addEventListener("click", exportSaved);
$("#view-saved-link").addEventListener("click", () => { state.view = "saved"; render(); });
$("#footer-year").textContent = new Date().getFullYear();
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && !$("#job-dialog").open) { event.preventDefault(); $("#search").focus(); }
  if (event.key === "Escape" && $("#job-dialog").open) $("#job-dialog").close();
});
$("#job-dialog").addEventListener("click", (event) => { if (event.target === $("#job-dialog")) $("#job-dialog").close(); });
$("#job-dialog").addEventListener("click", (event) => { if (event.target.closest(".dialog-save")) $("#job-dialog").close(); });

async function start() {
  $("#status").textContent = "Loading opportunities…";
  try {
    state.jobs = await loadJobs();
    try { await loadSaved(); } catch (error) { $("#status").textContent = error.message; state.saved = new Set(readLocalSaved()); }
    render();
  } catch (error) { $("#status").textContent = error.message || "The board could not be loaded."; $("#job-grid").hidden = true; }
}
start();
