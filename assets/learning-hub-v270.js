// v1.0.270 — Learning hub (Admin).
// Replaces the Admin "Curriculum" overview (a grid of large chapter cards)
// with one compact page for everything about the learning process:
//   • each residency year is an expandable section,
//   • inside a year: its chapters (expand a chapter to see, add, edit, hide or
//     delete its knowledge points and skills in place) and that year's
//     minimum case requirements (edit the numbers in place),
//   • chapters themselves can be created, edited, hidden and deleted
//     (owner-only RPCs in sql/v270-chapter-editing.sql),
//   • one search box across every chapter, item and intervention,
//   • shortcuts to the other learning tools (assessment windows, progress…).
// Layered on assets/app.js: the chapter detail page (#curriculum:<id>), the
// export dialog, bulk paste and the AI tools are reused untouched.
import { sb } from "./supabase.js";

const YEARS = [1, 2, 3, 4, 5];
const MODES = [
  ["attended", "Attended"],
  ["assisted", "Assisted"],
  ["solo_unguided", "Unassisted"],
  ["supervised", "Supervise"],
];
const MODE_TITLES = {
  attended: "Attended",
  assisted: "Performed assisted",
  solo_unguided: "Performed unassisted",
  supervised: "Supervise",
};
const LEVELS = ["Observer", "Direct supervision", "Limited supervision", "Independent", "Expert / supervisor"];
const STORE_KEY = "learningHub.v270.open";

const ICON = {
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.5 4.9-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/></svg>',
  brain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h.5V3H9Zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-.5V3h.5Z"/></svg>',
  hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5a1.5 1.5 0 0 1 3 0v6m0-1V3.5a1.5 1.5 0 0 1 3 0V10m0-.5V5a1.5 1.5 0 0 1 3 0v8c0 4.4-2.7 8-7 8-3.3 0-5-2-6.5-4.5L2 13.3a1.6 1.6 0 0 1 2.6-1.8L8 14"/></svg>',
  target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  layers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clipboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>',
  logbook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h7M8 12h7M8 16h4"/></svg>',
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
};

const TOOLS = [
  ["schedule", "Assessment windows", "Open/close times, cohorts, assessors", "calendar"],
  ["owner-assessment-center", "Assessment center", "Results and assessment records", "clipboard"],
  ["progress", "Resident progress", "End-of-year progression", "chart"],
  ["owner-logbook-requirements", "Minimums table", "All years in one grid", "target"],
  ["owner-logbook-requirement-assessors", "Minimums assessors", "Who signs off each intervention", "users"],
  ["owner-logbook-center", "Logbooks", "Resident E-logbooks", "logbook"],
];

/* ------------------------------------------------------------------ utils */

const esc = (value) => String(value ?? "").replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);
const unwrap = (res) => { if (res?.error) throw res.error; return res?.data; };
const route = () => String(location.hash || "").replace(/^#/, "");
const norm = (value) => String(value ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function toast(message) {
  const node = document.querySelector("#toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("show");
  node.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.classList.remove("show"); node.style.display = ""; }, 2600);
}

function mark(text, query) {
  const safe = esc(text);
  if (!query) return safe;
  const plain = norm(text);
  const i = plain.indexOf(query);
  if (i < 0) return safe;
  const raw = String(text ?? "");
  return `${esc(raw.slice(0, i))}<mark>${esc(raw.slice(i, i + query.length))}</mark>${esc(raw.slice(i + query.length))}`;
}

function loadOpen() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null");
    if (saved && Array.isArray(saved.years)) return { years: new Set(saved.years), chapters: new Set(saved.chapters || []), tabs: saved.tabs || {} };
  } catch (_) { /* ignore */ }
  return { years: new Set([1]), chapters: new Set(), tabs: {} };
}
function saveOpen() {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ years: [...state.open.years], chapters: [...state.open.chapters], tabs: state.open.tabs }));
  } catch (_) { /* ignore */ }
}

/* ------------------------------------------------------------------ state */

const state = {
  root: null,
  data: null, // { chapters, knowledge, skills, minimums, interventions }
  loading: null,
  query: "",
  kind: "all", // all | knowledge | skill
  showHidden: false,
  open: loadOpen(),
  dirty: new Map(), // "year~intervention~mode" -> value
};

async function selectAll(table, columns) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = unwrap(await sb.from(table).select(columns).order("chapter_id").order("sort_order").order("id").range(from, from + 999)) || [];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

async function loadAll() {
  const [chapters, knowledge, skills, minimums] = await Promise.all([
    sb.rpc("owner_get_curriculum_overview_v1082").then(unwrap),
    selectAll("knowledge_items", "id,chapter_id,title,description,sort_order,is_active"),
    selectAll("skills", "id,chapter_id,title,description,sort_order,is_active,expected_level"),
    sb.rpc("owner_get_logbook_requirements_v1083").then(unwrap).catch((error) => { console.warn("[learning-hub] minimums", error); return null; }),
  ]);
  const interventions = [];
  const seen = new Set();
  const values = new Map();
  for (const row of minimums || []) {
    const name = String(row.intervention_name || "");
    if (!seen.has(name)) { seen.add(name); interventions.push({ name, sort: Number(row.sort_order) || 0 }); }
    values.set(`${row.residency_year}~${name}~${row.participation_mode}`, { value: Math.max(0, Number(row.minimum_required) || 0), note: String(row.timing_note || "") });
  }
  interventions.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return {
    chapters: (chapters || []).map((c) => ({ ...c, id: Number(c.id), year_from: Number(c.year_from) || 1, year_to: Number(c.year_to) || Number(c.year_from) || 1 })),
    knowledge,
    skills,
    minimumsAvailable: Array.isArray(minimums),
    interventions,
    values,
  };
}

async function reloadChapter(chapterId) {
  const [knowledge, skills] = await Promise.all([
    unwrap(await sb.from("knowledge_items").select("id,chapter_id,title,description,sort_order,is_active").eq("chapter_id", chapterId).order("sort_order").order("id")),
    unwrap(await sb.from("skills").select("id,chapter_id,title,description,sort_order,is_active,expected_level").eq("chapter_id", chapterId).order("sort_order").order("id")),
  ]);
  const d = state.data;
  d.knowledge = d.knowledge.filter((i) => Number(i.chapter_id) !== Number(chapterId)).concat(knowledge || []);
  d.skills = d.skills.filter((i) => Number(i.chapter_id) !== Number(chapterId)).concat(skills || []);
}

/* ------------------------------------------------------------------ derive */

const byOrder = (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) || Number(a.id) - Number(b.id);

function itemsOf(chapterId) {
  const d = state.data;
  const k = d.knowledge.filter((i) => Number(i.chapter_id) === chapterId).sort(byOrder);
  const s = d.skills.filter((i) => Number(i.chapter_id) === chapterId).sort(byOrder);
  return { knowledge: k, skills: s };
}

function matchItem(item, q) {
  return !q || norm(item.title).includes(q) || norm(item.description).includes(q);
}

function chapterView(chapter) {
  const q = state.query;
  const { knowledge, skills } = itemsOf(chapter.id);
  const visible = (list) => list.filter((i) => state.showHidden || i.is_active);
  const chapterHit = !!q && (norm(chapter.title).includes(q) || norm(chapter.description).includes(q));
  let k = visible(knowledge).filter((i) => matchItem(i, q));
  let s = visible(skills).filter((i) => matchItem(i, q));
  // A chapter that matches by its own name with no matching items shows everything in it.
  if (chapterHit && !k.length && !s.length) { k = visible(knowledge); s = visible(skills); }
  return {
    chapter,
    knowledge: state.kind === "skill" ? [] : k,
    skills: state.kind === "knowledge" ? [] : s,
    activeK: knowledge.filter((i) => i.is_active).length,
    activeS: skills.filter((i) => i.is_active).length,
    hiddenK: knowledge.length - knowledge.filter((i) => i.is_active).length,
    hiddenS: skills.length - skills.filter((i) => i.is_active).length,
    matches: !q || chapterHit || k.length + s.length > 0,
  };
}

function minimumValue(year, name, mode) {
  const key = `${year}~${name}~${mode}`;
  if (state.dirty.has(key)) return state.dirty.get(key);
  return state.data.values.get(key)?.value || 0;
}

function yearMinimumRows(year) {
  const q = state.query;
  return state.data.interventions
    .filter((iv) => !q || norm(iv.name).includes(q))
    .map((iv) => ({ ...iv, cells: MODES.map(([mode]) => ({ mode, value: minimumValue(year, iv.name, mode), note: state.data.values.get(`${year}~${iv.name}~${mode}`)?.note || "" })) }));
}

function yearMinimumCount(year) {
  let n = 0;
  for (const iv of state.data.interventions) for (const [mode] of MODES) if (minimumValue(year, iv.name, mode) > 0) n += 1;
  return n;
}

/* ------------------------------------------------------------------ render */

function itemRow(kind, item, index) {
  const q = state.query;
  const level = kind === "skill" && item.expected_level ? `<span class="lh-level" title="Expected independence: ${esc(LEVELS[Number(item.expected_level) - 1] || "")}">L${esc(item.expected_level)}</span>` : "";
  return `<li class="lh-item ${item.is_active ? "" : "is-hidden"}" data-lh-item="${kind}~${item.id}">
    <span class="lh-num">${index + 1}</span>
    <div class="lh-item-text">
      <b>${mark(item.title, q)}</b>${level}${item.is_active ? "" : '<span class="lh-tag-hidden">Hidden</span>'}
      ${item.description ? `<small>${mark(item.description, q)}</small>` : ""}
    </div>
    <div class="lh-item-actions">
      <button type="button" class="lh-icon" data-lh-edit="${kind}~${item.id}" title="Edit" aria-label="Edit">${ICON.edit}</button>
      <button type="button" class="lh-icon" data-lh-toggle="${kind}~${item.id}" title="${item.is_active ? "Hide from residents" : "Show to residents"}" aria-label="${item.is_active ? "Hide" : "Show"}">${item.is_active ? ICON.eye : ICON.eyeOff}</button>
      <button type="button" class="lh-icon danger" data-lh-delete="${kind}~${item.id}" title="Delete" aria-label="Delete">${ICON.trash}</button>
    </div>
  </li>`;
}

function itemColumn(kind, view) {
  const list = kind === "skill" ? view.skills : view.knowledge;
  const total = kind === "skill" ? view.activeS : view.activeK;
  const hidden = kind === "skill" ? view.hiddenS : view.hiddenK;
  const label = kind === "skill" ? "Skills" : "Knowledge points";
  return `<section class="lh-col lh-col-${kind}">
    <div class="lh-col-head">
      <span class="lh-col-ico">${kind === "skill" ? ICON.hand : ICON.brain}</span>
      <h4>${label}</h4>
      <span class="lh-count">${total}${hidden ? ` <em>+${hidden} hidden</em>` : ""}</span>
      <button type="button" class="lh-add" data-lh-add="${kind}" data-chapter-id="${view.chapter.id}">${ICON.plus}<span>Add</span></button>
    </div>
    ${list.length ? `<ol class="lh-items">${list.map((item, i) => itemRow(kind, item, i)).join("")}</ol>` : `<p class="lh-empty">${state.query ? "No matches in this list." : `No ${label.toLowerCase()} yet.`}</p>`}
  </section>`;
}

function chapterBlock(view) {
  const c = view.chapter;
  const open = !!state.query || state.open.chapters.has(c.id);
  const span = c.year_to > c.year_from ? `<span class="lh-span">Years ${c.year_from}–${c.year_to}</span>` : "";
  const cols = state.kind === "all" ? ["knowledge", "skill"] : [state.kind];
  return `<article class="lh-chapter ${open ? "open" : ""} ${c.is_active ? "" : "is-hidden"}" data-lh-chapter="${c.id}">
    <div class="lh-ch-head">
      <button type="button" class="lh-ch-toggle" data-lh-chapter-toggle="${c.id}" aria-expanded="${open}">
        <span class="lh-chev">${ICON.chevron}</span>
        <span class="lh-ch-title"><b>${mark(c.title, state.query)}</b>${span}${c.is_active ? "" : '<span class="lh-tag-hidden">Inactive</span>'}
          ${c.description ? `<small>${mark(c.description, state.query)}</small>` : ""}</span>
      </button>
      <span class="lh-pills"><span class="lh-pill k" title="Active knowledge points">${ICON.brain}${view.activeK}</span><span class="lh-pill s" title="Active skills">${ICON.hand}${view.activeS}</span></span>
      <span class="lh-ch-actions">
        <button type="button" class="lh-icon" data-lh-chapter-edit="${c.id}" title="Edit chapter (name, description, years, order)" aria-label="Edit chapter">${ICON.edit}</button>
        <button type="button" class="lh-icon" data-lh-chapter-active="${c.id}" title="${c.is_active ? "Hide chapter from residents" : "Show chapter to residents"}" aria-label="${c.is_active ? "Hide chapter" : "Show chapter"}">${c.is_active ? ICON.eye : ICON.eyeOff}</button>
        <button type="button" class="lh-icon danger" data-lh-chapter-delete="${c.id}" title="Delete chapter" aria-label="Delete chapter">${ICON.trash}</button>
        <button type="button" class="lh-icon" data-curriculum-chapter="${c.id}" title="Open full chapter page (AI from guideline, reset)" aria-label="Open full chapter page">${ICON.open}</button>
      </span>
    </div>
    ${open ? `<div class="lh-ch-body ${cols.length === 1 ? "single" : ""}">${cols.map((k) => itemColumn(k, view)).join("")}</div>` : ""}
  </article>`;
}

function minimumsPanel(year) {
  const d = state.data;
  if (!d.minimumsAvailable) return '<p class="lh-empty">Minimum requirements could not be loaded.</p>';
  const rows = yearMinimumRows(year);
  const dirtyHere = [...state.dirty.keys()].some((k) => k.startsWith(`${year}~`));
  return `<div class="lh-min">
    <div class="lh-min-bar">
      <p>Minimum <b>verified</b> cases a Year ${year} resident needs, per activity. Leave 0 for no requirement.</p>
      <div class="lh-min-actions">
        <button type="button" class="btn secondary small" data-cre-minimums="xlsx">Excel</button>
        <button type="button" class="btn secondary small" data-cre-minimums="docx">Word</button>
        <button type="button" class="btn small" data-lh-save-min="${year}" ${dirtyHere ? "" : "disabled"}>${dirtyHere ? `Save Year ${year} changes` : "Saved"}</button>
      </div>
    </div>
    ${rows.length ? `<div class="lh-min-scroll"><table class="lh-min-table">
      <thead><tr><th>Intervention</th>${MODES.map(([mode, label]) => `<th title="${esc(MODE_TITLES[mode])}">${esc(label)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr><th scope="row">${mark(row.name, state.query)}</th>${row.cells.map((cell) => {
        const key = `${year}~${row.name}~${cell.mode}`;
        return `<td class="${cell.value > 0 ? "set" : ""} ${state.dirty.has(key) ? "dirty" : ""}"><input type="number" min="0" max="9999" step="1" inputmode="numeric" value="${cell.value}" data-lh-min="${esc(key)}" aria-label="${esc(row.name)} · ${esc(MODE_TITLES[cell.mode])} · Year ${year}">${cell.note ? `<small title="${esc(cell.note)}">${esc(cell.note)}</small>` : ""}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="lh-empty">${state.query ? "No interventions match the search." : "No manual interventions are configured."}</p>`}
  </div>`;
}

function yearBlock(year, views) {
  const inYear = views.filter((v) => v.chapter.year_from <= year && year <= v.chapter.year_to);
  const shown = inYear.filter((v) => v.matches);
  const minRows = state.data.minimumsAvailable ? yearMinimumRows(year) : [];
  const q = state.query;
  if (q && !shown.length && !minRows.length) return "";
  const open = !!q || state.open.years.has(year);
  const tab = state.open.tabs[year] || (q && !shown.length && minRows.length ? "min" : "chapters");
  const k = inYear.reduce((n, v) => n + v.activeK, 0);
  const s = inYear.reduce((n, v) => n + v.activeS, 0);
  const mins = yearMinimumCount(year);
  return `<section class="lh-year y${year} ${open ? "open" : ""}" data-lh-year="${year}">
    <button type="button" class="lh-year-head" data-lh-year-toggle="${year}" aria-expanded="${open}">
      <span class="lh-year-badge"><small>Year</small>${year}</span>
      <span class="lh-year-copy"><b>Year ${year}</b>
        <span class="lh-year-meta"><span>${ICON.book}${plural(inYear.length, "chapter")}</span><span>${ICON.brain}${k} knowledge</span><span>${ICON.hand}${s} skills</span><span>${ICON.target}${mins} minimum target${mins === 1 ? "" : "s"}</span></span>
      </span>
      <span class="lh-chev big">${ICON.chevron}</span>
    </button>
    ${open ? `<div class="lh-year-body">
      <div class="lh-tabs" role="tablist">
        <button type="button" role="tab" class="${tab === "chapters" ? "active" : ""}" data-lh-tab="${year}~chapters">${ICON.book}Chapters<span>${q ? shown.length : inYear.length}</span></button>
        <button type="button" role="tab" class="${tab === "min" ? "active" : ""}" data-lh-tab="${year}~min">${ICON.target}Minimum requirements<span>${mins}</span></button>
        ${tab === "chapters" ? `<span class="lh-tabs-tools">${shown.length ? `<button type="button" class="lh-link" data-lh-chapters-all="${year}~open">Expand all</button><button type="button" class="lh-link" data-lh-chapters-all="${year}~close">Collapse</button>` : ""}<button type="button" class="lh-add" data-lh-chapter-new="${year}">${ICON.plus}<span>New chapter</span></button></span>` : ""}
      </div>
      ${tab === "min" ? minimumsPanel(year) : shown.length ? `<div class="lh-chapters">${shown.map(chapterBlock).join("")}</div>` : `<p class="lh-empty">${q ? "No chapters match the search in this year." : "No chapters are assigned to this year."}</p>`}
    </div>` : ""}
  </section>`;
}

function shell() {
  return `<div class="lead lh-lead"><div><h2>Learning hub</h2><p>Curriculum, yearly minimums and every learning tool, organised by residency year.</p></div>
      <div class="lead-actions"><button class="btn secondary" data-export-curriculum>Export curriculum</button><button class="btn bulk-paste-btn" data-bulk-curriculum>Bulk add by copy/paste</button></div></div>
    <div class="lh-root" data-learning-hub="1"><div class="lh-loading"><span></span><span></span><span></span></div></div>`;
}

function paint() {
  const root = state.root;
  if (!root?.isConnected || !state.data) return;
  const d = state.data;
  const views = d.chapters.map(chapterView);
  const activeChapters = d.chapters.filter((c) => c.is_active).length;
  const totalK = d.knowledge.filter((i) => i.is_active).length;
  const totalS = d.skills.filter((i) => i.is_active).length;
  const totalMin = YEARS.reduce((n, y) => n + yearMinimumCount(y), 0);
  const years = YEARS.map((y) => yearBlock(y, views)).join("");
  const focused = document.activeElement?.matches?.("[data-lh-search]");
  const caret = focused ? document.activeElement.selectionStart : null;

  root.innerHTML = `
    <div class="lh-stats">
      <div class="lh-stat"><span>${ICON.book}</span><b>${activeChapters}</b><small>Active chapters</small></div>
      <div class="lh-stat"><span>${ICON.brain}</span><b>${totalK}</b><small>Knowledge points</small></div>
      <div class="lh-stat"><span>${ICON.hand}</span><b>${totalS}</b><small>Practical skills</small></div>
      <div class="lh-stat"><span>${ICON.target}</span><b>${totalMin}</b><small>Minimum targets</small></div>
    </div>
    <nav class="lh-tools" aria-label="Learning tools"><span class="lh-tools-label">Related tools</span>${TOOLS.map(([go, title, sub, icon]) => `<button type="button" data-go="${go}" title="${esc(sub)}"><span class="lh-tool-ico">${ICON[icon]}</span>${title}</button>`).join("")}</nav>
    <div class="lh-toolbar">
      <label class="lh-search">${ICON.search}<input type="search" data-lh-search placeholder="Search chapters, knowledge, skills, interventions…" value="${esc(state.query)}"></label>
      <div class="lh-seg" role="group" aria-label="Show">
        ${[["all", "All"], ["knowledge", "Knowledge"], ["skill", "Skills"]].map(([k, l]) => `<button type="button" class="${state.kind === k ? "active" : ""}" data-lh-kind="${k}">${l}</button>`).join("")}
      </div>
      <label class="lh-check"><input type="checkbox" data-lh-hidden ${state.showHidden ? "checked" : ""}> Show hidden</label>
      <span class="lh-toolbar-end"><button type="button" class="lh-link" data-lh-years-all="open">Expand all years</button><button type="button" class="lh-link" data-lh-years-all="close">Collapse all</button></span>
    </div>
    <div class="lh-years">${years || '<div class="lh-empty big">Nothing matches your search.</div>'}</div>`;

  if (focused) {
    const input = root.querySelector("[data-lh-search]");
    input?.focus();
    try { input?.setSelectionRange(caret, caret); } catch (_) { /* ignore */ }
  }
}

async function mount(content) {
  const title = document.querySelector("#title");
  if (title) title.textContent = "Learning hub";
  content.innerHTML = shell();
  state.root = content.querySelector("[data-learning-hub]");
  try {
    if (!state.data || !state.loading) state.loading = loadAll();
    state.data = await state.loading;
    state.loading = null;
    paint();
  } catch (error) {
    state.loading = null;
    console.error("[learning-hub]", error);
    if (state.root?.isConnected) state.root.innerHTML = `<div class="lh-empty big">Could not load the learning hub: ${esc(error?.message || error)}</div>`;
  }
}

/* ------------------------------------------------------------------ editor dialog */

function findItem(key) {
  const [kind, id] = String(key).split("~");
  const list = kind === "skill" ? state.data.skills : state.data.knowledge;
  return { kind, id, item: list.find((i) => String(i.id) === String(id)) };
}

function openEditor(kind, chapterId, item) {
  const chapter = state.data.chapters.find((c) => c.id === Number(chapterId));
  const { knowledge, skills } = itemsOf(Number(chapterId));
  const list = kind === "skill" ? skills : knowledge;
  const nextOrder = list.reduce((m, i) => Math.max(m, Number(i.sort_order) || 0), 0) + 1;
  const dialog = ensureDialog();
  dialog.innerHTML = `<form id="lhItemForm" method="dialog">
    <header><div><small>${esc(chapter?.title || "Chapter")}</small><h3>${item ? "Edit" : "Add"} ${kind === "skill" ? "skill" : "knowledge point"}</h3></div><button type="button" class="lh-icon" data-lh-close aria-label="Close">×</button></header>
    <label>Title<input name="title" maxlength="180" required value="${esc(item?.title || "")}"></label>
    <label>Description<textarea name="description" maxlength="1200" rows="4">${esc(item?.description || "")}</textarea></label>
    <div class="lh-form-row">
      <label>Display order<input name="sort_order" type="number" min="0" step="1" value="${esc(item?.sort_order ?? nextOrder)}"></label>
      ${kind === "skill" ? `<label>Expected independence<select name="expected_level">${LEVELS.map((l, i) => `<option value="${i + 1}" ${Number(item?.expected_level || 1) === i + 1 ? "selected" : ""}>Level ${i + 1} · ${l}</option>`).join("")}</select></label>` : ""}
    </div>
    <label class="lh-check"><input type="checkbox" name="is_active" ${item?.is_active === false ? "" : "checked"}> Visible to residents</label>
    <input type="hidden" name="kind" value="${kind}"><input type="hidden" name="chapter_id" value="${esc(chapterId)}"><input type="hidden" name="item_id" value="${esc(item?.id || "")}">
    <footer>${item ? "" : '<label class="lh-check"><input type="checkbox" name="again"> Add another after saving</label>'}<span></span><button type="button" class="btn secondary" data-lh-close>Cancel</button><button type="submit" class="btn">${item ? "Save changes" : "Add item"}</button></footer>
  </form>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[name="title"]')?.focus();
}

async function saveEditor(form) {
  const data = new FormData(form);
  const kind = data.get("kind");
  const table = kind === "skill" ? "skills" : "knowledge_items";
  const chapterId = Number(data.get("chapter_id"));
  const row = {
    chapter_id: chapterId,
    title: String(data.get("title") || "").trim(),
    description: String(data.get("description") || "").trim() || null,
    sort_order: Number(data.get("sort_order")) || 0,
    is_active: data.get("is_active") === "on",
  };
  if (kind === "skill") row.expected_level = Number(data.get("expected_level")) || 1;
  if (!row.title) return;
  const id = data.get("item_id");
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    unwrap(id ? await sb.from(table).update(row).eq("id", id) : await sb.from(table).insert(row));
    await reloadChapter(chapterId);
    state.open.chapters.add(chapterId);
    paint();
    toast(id ? "Saved" : "Added");
    if (!id && data.get("again") === "on") { openEditor(kind, chapterId, null); form.ownerDocument.querySelector('#lhItemForm [name="again"]').checked = true; }
    else form.closest("dialog")?.close();
  } catch (error) {
    alert(`Could not save: ${error?.message || error}`);
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

/* ------------------------------------------------------------------ chapter editor */

function ensureDialog() {
  let dialog = document.querySelector("#lhDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "lhDialog";
    dialog.className = "lh-dialog";
    document.body.append(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-lh-close]")) dialog.close();
    });
  }
  return dialog;
}

function openChapterEditor(chapter, year) {
  const d = state.data;
  const from = chapter?.year_from || Number(year) || 1;
  const to = chapter?.year_to || from;
  const nextOrder = d.chapters.reduce((m, c) => Math.max(m, Number(c.sort_order) || 0), 0) + 1;
  const yearOptions = (sel) => YEARS.map((y) => `<option value="${y}" ${y === sel ? "selected" : ""}>Year ${y}</option>`).join("");
  const dialog = ensureDialog();
  dialog.innerHTML = `<form id="lhChapterForm" method="dialog">
    <header><div><small>Chapter</small><h3>${chapter ? "Edit chapter" : "New chapter"}</h3></div><button type="button" class="lh-icon" data-lh-close aria-label="Close">×</button></header>
    <label>Chapter name<input name="title" maxlength="180" required value="${esc(chapter?.title || "")}"></label>
    <label>Description<textarea name="description" maxlength="2000" rows="3">${esc(chapter?.description || "")}</textarea></label>
    <div class="lh-form-row three">
      <label>From<select name="year_from">${yearOptions(from)}</select></label>
      <label>To<select name="year_to">${yearOptions(to)}</select></label>
      <label>Display order<input name="sort_order" type="number" min="0" step="1" value="${esc(chapter?.sort_order ?? nextOrder)}"></label>
    </div>
    <label class="lh-check"><input type="checkbox" name="is_active" ${chapter?.is_active === false ? "" : "checked"}> Visible to residents</label>
    <p class="lh-form-note">Residents see a chapter from its first year onwards. A chapter that spans several years appears under each of them here.</p>
    <input type="hidden" name="chapter_id" value="${esc(chapter?.id || "")}">
    <footer><span></span><button type="button" class="btn secondary" data-lh-close>Cancel</button><button type="submit" class="btn">${chapter ? "Save chapter" : "Create chapter"}</button></footer>
  </form>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[name="title"]')?.focus();
}

async function reloadChapters() {
  const rows = unwrap(await sb.rpc("owner_get_curriculum_overview_v1082")) || [];
  state.data.chapters = rows.map((c) => ({ ...c, id: Number(c.id), year_from: Number(c.year_from) || 1, year_to: Number(c.year_to) || Number(c.year_from) || 1 }));
}

async function saveChapter(form) {
  const data = new FormData(form);
  const id = data.get("chapter_id") ? Number(data.get("chapter_id")) : null;
  let from = Number(data.get("year_from")) || 1;
  let to = Number(data.get("year_to")) || from;
  if (to < from) [from, to] = [to, from];
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const saved = unwrap(await sb.rpc("owner_save_chapter_v270", {
      p_id: id,
      p_title: String(data.get("title") || "").trim(),
      p_description: String(data.get("description") || "").trim() || null,
      p_year_from: from,
      p_year_to: to,
      p_sort_order: data.get("sort_order") === "" ? null : Number(data.get("sort_order")),
      p_is_active: data.get("is_active") === "on",
    }));
    await reloadChapters();
    const newId = Number(saved?.id || id);
    if (newId) state.open.chapters.add(newId);
    state.open.years.add(from);
    state.open.tabs[from] = "chapters";
    saveOpen();
    paint();
    form.closest("dialog")?.close();
    toast(id ? "Chapter saved" : "Chapter created · add its knowledge points and skills");
  } catch (error) {
    alert(`Could not save the chapter: ${error?.message || error}`);
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function toggleChapter(id) {
  const c = state.data.chapters.find((ch) => ch.id === Number(id));
  if (!c) return;
  try {
    unwrap(await sb.rpc("owner_save_chapter_v270", { p_id: c.id, p_title: c.title, p_description: c.description || null, p_year_from: c.year_from, p_year_to: c.year_to, p_sort_order: Number(c.sort_order) || 0, p_is_active: !c.is_active }));
    c.is_active = !c.is_active;
    paint();
    toast(c.is_active ? "Chapter visible to residents" : "Chapter hidden from residents");
  } catch (error) {
    alert(`Could not update the chapter: ${error?.message || error}`);
  }
}

async function deleteChapter(id) {
  const c = state.data.chapters.find((ch) => ch.id === Number(id));
  if (!c) return;
  const { knowledge, skills } = itemsOf(c.id);
  const msg = `Delete the chapter "${c.title}" with its ${plural(knowledge.length, "knowledge point")} and ${plural(skills.length, "skill")}?\n\nIf residents already have progress, logs, reviews or assessments linked to it, the chapter is hidden instead so their history is kept.`;
  if (!confirm(msg)) return;
  try {
    const result = unwrap(await sb.rpc("owner_delete_chapter_v270", { p_id: c.id }));
    await reloadChapters();
    if (result === "deleted") {
      state.data.knowledge = state.data.knowledge.filter((i) => Number(i.chapter_id) !== c.id);
      state.data.skills = state.data.skills.filter((i) => Number(i.chapter_id) !== c.id);
      state.open.chapters.delete(c.id);
    }
    paint();
    toast(result === "deleted" ? "Chapter deleted" : "Chapter hidden · resident history kept");
  } catch (error) {
    alert(`Could not delete the chapter: ${error?.message || error}`);
  }
}

/* ------------------------------------------------------------------ actions */

async function toggleItem(key) {
  const { kind, item } = findItem(key);
  if (!item) return;
  const table = kind === "skill" ? "skills" : "knowledge_items";
  try {
    unwrap(await sb.from(table).update({ is_active: !item.is_active }).eq("id", item.id));
    item.is_active = !item.is_active;
    paint();
    toast(item.is_active ? "Visible to residents" : "Hidden from residents");
  } catch (error) {
    alert(`Could not update: ${error?.message || error}`);
  }
}

async function deleteItem(key) {
  const { kind, item } = findItem(key);
  if (!item) return;
  if (!confirm(`Delete "${item.title}"? If residents already have linked evidence it will be archived (hidden) instead, so their history is kept.`)) return;
  try {
    const result = unwrap(await sb.rpc("owner_delete_curriculum_item", { p_kind: kind, p_item_id: String(item.id) }));
    await reloadChapter(Number(item.chapter_id));
    paint();
    toast(result === "deleted" ? "Deleted" : "Archived · resident history kept");
  } catch (error) {
    alert(`Could not delete: ${error?.message || error}`);
  }
}

async function saveMinimums(year, button) {
  const requirements = [];
  for (const [key, value] of state.dirty) {
    const [y, name, mode] = key.split("~");
    if (Number(y) !== year) continue;
    requirements.push({ intervention_name: name, residency_year: year, participation_mode: mode, minimum_required: value, timing_note: state.data.values.get(key)?.note || null });
  }
  if (!requirements.length) return;
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    unwrap(await sb.rpc("owner_save_logbook_requirements_v1083", { p_requirements: requirements }));
    for (const r of requirements) {
      const key = `${year}~${r.intervention_name}~${r.participation_mode}`;
      state.data.values.set(key, { value: r.minimum_required, note: r.timing_note || "" });
      state.dirty.delete(key);
    }
    paint();
    toast(`Year ${year} minimums saved`);
  } catch (error) {
    button.disabled = false;
    button.textContent = `Save Year ${year} changes`;
    alert(`Could not save minimums: ${error?.message || error}`);
  }
}

function inHub(target) {
  return state.root?.isConnected && state.root.contains(target);
}

document.addEventListener("click", (event) => {
  const t = event.target;
  if (!(t instanceof Element) || !inHub(t)) return;
  const btn = t.closest("button");
  if (!btn) return;
  const ds = btn.dataset;
  if (ds.lhYearToggle) {
    const y = Number(ds.lhYearToggle);
    if (state.query) return;
    state.open.years.has(y) ? state.open.years.delete(y) : state.open.years.add(y);
    saveOpen(); paint();
  } else if (ds.lhYearsAll) {
    state.open.years = new Set(ds.lhYearsAll === "open" ? YEARS : []);
    saveOpen(); paint();
  } else if (ds.lhChapterToggle) {
    const id = Number(ds.lhChapterToggle);
    if (state.query) return;
    state.open.chapters.has(id) ? state.open.chapters.delete(id) : state.open.chapters.add(id);
    saveOpen(); paint();
  } else if (ds.lhChaptersAll) {
    const [y, mode] = ds.lhChaptersAll.split("~");
    for (const c of state.data.chapters.filter((ch) => ch.year_from <= Number(y) && Number(y) <= ch.year_to)) mode === "open" ? state.open.chapters.add(c.id) : state.open.chapters.delete(c.id);
    saveOpen(); paint();
  } else if (ds.lhTab) {
    const [y, tab] = ds.lhTab.split("~");
    state.open.tabs[y] = tab;
    saveOpen(); paint();
  } else if (ds.lhKind) {
    state.kind = ds.lhKind; paint();
  } else if (ds.lhAdd) {
    openEditor(ds.lhAdd, ds.chapterId, null);
  } else if (ds.lhEdit) {
    const { kind, item } = findItem(ds.lhEdit);
    if (item) openEditor(kind, item.chapter_id, item);
  } else if (ds.lhToggle) {
    void toggleItem(ds.lhToggle);
  } else if (ds.lhDelete) {
    void deleteItem(ds.lhDelete);
  } else if (ds.lhSaveMin) {
    void saveMinimums(Number(ds.lhSaveMin), btn);
  } else if (ds.lhChapterEdit) {
    const c = state.data.chapters.find((ch) => ch.id === Number(ds.lhChapterEdit));
    if (c) openChapterEditor(c);
  } else if (ds.lhChapterActive) {
    void toggleChapter(ds.lhChapterActive);
  } else if (ds.lhChapterDelete) {
    void deleteChapter(ds.lhChapterDelete);
  }
});

// "New chapter" buttons (one per year, on the Chapters tab).
document.addEventListener("click", (event) => {
  const btn = event.target instanceof Element ? event.target.closest("[data-lh-chapter-new]") : null;
  if (!btn || !state.data || !state.root?.isConnected) return;
  event.preventDefault();
  openChapterEditor(null, Number(btn.dataset.lhChapterNew) || 1);
});

let searchTimer = null;
document.addEventListener("input", (event) => {
  const t = event.target;
  if (!(t instanceof Element) || !inHub(t)) return;
  if (t.matches("[data-lh-search]")) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.query = norm(t.value.trim()); paint(); }, 160);
  } else if (t.matches("[data-lh-min]")) {
    const key = t.dataset.lhMin;
    const value = Math.max(0, Math.min(9999, Math.floor(Number(t.value) || 0)));
    const saved = state.data.values.get(key)?.value || 0;
    if (value === saved) state.dirty.delete(key); else state.dirty.set(key, value);
    const td = t.closest("td");
    td?.classList.toggle("dirty", state.dirty.has(key));
    td?.classList.toggle("set", value > 0);
    const year = Number(key.split("~")[0]);
    const save = state.root.querySelector(`[data-lh-save-min="${year}"]`);
    const dirtyHere = [...state.dirty.keys()].some((k) => k.startsWith(`${year}~`));
    if (save) { save.disabled = !dirtyHere; save.textContent = dirtyHere ? `Save Year ${year} changes` : "Saved"; }
  }
});

document.addEventListener("change", (event) => {
  const t = event.target;
  if (t instanceof Element && inHub(t) && t.matches("[data-lh-hidden]")) { state.showHidden = t.checked; paint(); }
});

document.addEventListener("keydown", (event) => {
  const t = event.target;
  if (event.key === "Escape" && t instanceof Element && inHub(t) && t.matches("[data-lh-search]") && t.value) {
    t.value = ""; state.query = ""; paint();
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || (form.id !== "lhItemForm" && form.id !== "lhChapterForm")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  void (form.id === "lhChapterForm" ? saveChapter(form) : saveEditor(form));
}, true);

/* ------------------------------------------------------------------ takeover */

function relabelNav() {
  document.querySelectorAll('#nav [data-go="curriculum"]').forEach((button) => {
    for (const node of button.childNodes) {
      if (node.nodeType === 3 && node.textContent.trim() === "Curriculum") node.textContent = "Learning hub";
    }
  });
}

function check() {
  relabelNav();
  if (route() !== "curriculum") return;
  const content = document.querySelector("#content");
  if (!content || content.querySelector("[data-learning-hub]")) return;
  // The app's own owner overview (only rendered for Admin): swap it for the hub.
  if (!content.querySelector(".chapters [data-curriculum-chapter]")) return;
  state.data = null; // fresh data every time the page is opened
  state.dirty.clear();
  void mount(content);
}

addEventListener("beforeunload", (event) => {
  if (state.dirty.size && state.root?.isConnected) { event.preventDefault(); event.returnValue = ""; }
});

new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
check();
