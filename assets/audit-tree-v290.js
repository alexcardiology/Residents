import { sb } from "./supabase.js";

/*
 * Audit hierarchy v290
 * Replaces the full-screen "Manual & Logbook Audit Hierarchy" overlay with a
 * normal portal page (#audit-hierarchy), so the sidebar stays visible.
 * Each field is drawn as a top-down tree:
 *   Field → Level 1 professors (final approval) → Level 2 lecturers (first audit) → manuals.
 * Same RPCs and rules as before (owner_get/save_logbook_audit_hierarchy_v116).
 */

const ROUTE = "audit-hierarchy";
const PARENT_ROUTE = "owner-logbook-center";
const MAX_PROF = 2;
const MAX_FAC = 8;
const MIN_FAC = 2;

const RANK_LABEL = {
  professor: "Professor",
  associate_professor: "Associate Professor",
  lecturer: "Lecturer",
  assistant_lecturer: "Assistant Lecturer",
  senior_resident: "Senior Resident",
  fellow: "Fellow",
};
const RANK_GROUP = {
  professor: "senior",
  associate_professor: "senior",
  lecturer: "faculty",
  assistant_lecturer: "faculty",
};
const GROUPS = [
  ["senior", "Professors & associate professors"],
  ["faculty", "Lecturers & assistant lecturers"],
  ["other", "Other assessors"],
];

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const ICON = {
  back: svg('<path d="M15 18 9 12l6-6"/>'),
  field: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  crown: svg('<path d="M4 18h16"/><path d="M4 15 3 7l5 4 4-6 4 6 5-4-1 8z"/>'),
  shield: svg('<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>'),
  doc: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>'),
  grip: svg('<circle cx="9" cy="7" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="15" cy="17" r="1"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>'),
  warn: svg('<path d="M12 4 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>'),
  arrowUp: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  rank: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
};

const esc = (value) => String(value ?? "").replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);
const unwrap = (res) => { if (res?.error) throw res.error; return res?.data; };
const route = () => String(location.hash || "").replace(/^#/, "").split(":")[0];
const norm = (v) => String(v ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const initials = (name) => String(name || "?")
  .replace(/\b(professor|prof|dr)\.?(?=\s|$)/gi, "")
  .trim().split(/\s+/).filter(Boolean).slice(0, 2)
  .map((p) => p.charAt(0).toUpperCase()).join("") || "?";

function toast(message) {
  const node = document.querySelector("#toast");
  if (!node) return;
  node.textContent = message;
  node.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.style.display = ""; }, 2800);
}

/* ------------------------------------------------------------------ state */

const state = {
  owner: false,
  data: null,       // { people, fields }
  people: new Map(),
  tree: new Map(),  // field_key -> { prof: [ids], fac: [ids] }
  saved: "",        // signature of last saved tree
  field: "",
  query: "",
  picked: "",       // person picked for tap-to-place
  drag: null,       // { id, from: {tier, index} | null }
  loading: null,
  saving: false,
  error: "",
  root: null,
};

const fields = () => [...(state.data?.fields || [])].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
const fieldOf = (key) => fields().find((f) => f.field_key === key);
const person = (id) => state.people.get(String(id));
const nameOf = (p) => p?.display_name || p?.username || "Assessor";
const signature = () => JSON.stringify(fields().map((f) => [f.field_key, state.tree.get(f.field_key)]));
const isDirty = () => Boolean(state.data) && signature() !== state.saved;

function adopt(data) {
  state.data = data || { people: [], fields: [] };
  state.people = new Map((state.data.people || []).map((p) => [String(p.id), p]));
  state.tree = new Map();
  for (const f of state.data.fields || []) {
    const sorted = [...(f.assignments || [])].sort((a, b) => Number(a.position || 0) - Number(b.position || 0));
    for (const a of sorted) if (!state.people.has(String(a.assessor_id))) state.people.set(String(a.assessor_id), { id: a.assessor_id, display_name: a.display_name, username: a.username, avatar_url: a.avatar_url, academic_rank: a.academic_rank, inactive: true });
    state.tree.set(f.field_key, {
      prof: sorted.filter((a) => a.tier === "lead_professor").map((a) => String(a.assessor_id)).slice(0, MAX_PROF),
      fac: sorted.filter((a) => a.tier === "faculty_auditor").map((a) => String(a.assessor_id)).slice(0, MAX_FAC),
    });
  }
  state.saved = signature();
  if (!fieldOf(state.field)) state.field = fields()[0]?.field_key || "";
}

async function load() {
  adopt(unwrap(await sb.rpc("owner_get_logbook_audit_hierarchy_v116")));
}

function counts(key) {
  const t = state.tree.get(key) || { prof: [], fac: [] };
  return { prof: t.prof.length, fac: t.fac.length, total: t.prof.length + t.fac.length };
}

function status(key) {
  const c = counts(key);
  if (!c.total) return { cls: "empty", label: "Not configured", note: "No one assigned yet" };
  const missing = [];
  if (c.prof < 1) missing.push("1 professor");
  if (c.fac < MIN_FAC) missing.push(`${MIN_FAC - c.fac} first-level auditor${MIN_FAC - c.fac === 1 ? "" : "s"}`);
  if (missing.length) return { cls: "warn", label: "Incomplete", note: `Add ${missing.join(" and ")}` };
  return { cls: "ok", label: "Ready", note: "Hierarchy complete" };
}

/* ----------------------------------------------------------------- render */

function avatar(p, cls = "") {
  if (p?.avatar_url) return `<span class="aht-av ${cls}"><img src="${esc(p.avatar_url)}" alt=""></span>`;
  return `<span class="aht-av admin-on-red-surface ${cls}">${esc(initials(nameOf(p)))}</span>`;
}

function rankText(p) {
  return RANK_LABEL[p?.academic_rank] || "Rank not set";
}

function cell(inner, cls = "") {
  return `<div class="aht-cell ${cls}"><span class="aht-stem" aria-hidden="true"></span>${inner}<span class="aht-dstem" aria-hidden="true"></span></div>`;
}

function memberNode(id, tier, index) {
  const p = person(id);
  const mismatch = tier === "prof"
    ? p?.academic_rank && RANK_GROUP[p.academic_rank] !== "senior"
    : p?.academic_rank && RANK_GROUP[p.academic_rank] === "senior";
  return cell(`<div class="aht-node member ${tier}" draggable="true" data-ah-person="${esc(id)}" data-ah-from="${tier}~${index}" data-ah-drop="${tier}~${index}" title="Drag to move · drop someone here to swap">
    ${avatar(p)}
    <span class="aht-node-copy"><b>${esc(nameOf(p))}</b><small class="${mismatch ? "aht-rank-off" : ""}">${esc(rankText(p))}${p?.inactive ? " · inactive" : ""}</small></span>
    <button type="button" class="aht-remove" data-ah-remove="${tier}~${index}" aria-label="Remove ${esc(nameOf(p))}" title="Remove from this field">${ICON.x}</button>
  </div>`);
}

function emptyNode(tier, index) {
  const label = tier === "prof" ? "Add professor" : "Add first-level auditor";
  const picked = state.picked ? " is-armed" : "";
  return cell(`<button type="button" class="aht-node empty ${tier}${picked}" data-ah-drop="${tier}~${index}" data-ah-empty="${tier}">
    <span class="aht-plus">${ICON.plus}</span><span class="aht-node-copy"><b>${label}</b><small>${state.picked ? "Tap to place " + esc(nameOf(person(state.picked))) : "Drag a name here"}</small></span>
  </button>`, "is-empty");
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function perRow() {
  const area = state.root?.querySelector(".tier-2 .aht-rows");
  const w = area?.clientWidth || 700;
  const node = state.root?.querySelector(".tier-2 .aht-node");
  const nodeW = node?.offsetWidth || 200;
  const gap = parseFloat(getComputedStyle(state.root || document.body).getPropertyValue("--aht-gap")) || 16;
  return Math.max(1, Math.min(4, Math.floor((w + gap) / (nodeW + gap))));
}

function renderTree(f) {
  const t = state.tree.get(f.field_key);
  const c = counts(f.field_key);
  const st = status(f.field_key);
  const manuals = Array.isArray(f.manuals) ? f.manuals : [];

  const profCells = t.prof.map((id, i) => memberNode(id, "prof", i));
  if (t.prof.length < MAX_PROF) profCells.push(emptyNode("prof", t.prof.length));

  const facCells = t.fac.map((id, i) => memberNode(id, "fac", i));
  if (t.fac.length < MAX_FAC) facCells.push(emptyNode("fac", t.fac.length));
  state.usedPerRow = perRow();
  const rows = chunk(facCells, state.usedPerRow);

  return `<div class="aht-tree" data-ah-field-tree="${esc(f.field_key)}">
    <div class="aht-tier tier-0">
      <div class="aht-row single has-down">${cell(`<div class="aht-node root admin-on-red-surface">
        <span class="aht-root-ico">${ICON.field}</span>
        <span class="aht-node-copy"><small>Audit field</small><b>${esc(f.field_label)}</b><em>${manuals.length} manual${manuals.length === 1 ? "" : "s"} · ${c.prof + c.fac} assessor${c.prof + c.fac === 1 ? "" : "s"}</em></span>
        <span class="aht-root-status ${st.cls}">${st.cls === "ok" ? ICON.check : st.cls === "warn" ? ICON.warn : ""}${esc(st.label)}</span>
      </div>`)}</div>
    </div>

    <div class="aht-tier tier-1">
      <div class="aht-tier-label"><span class="aht-lvl">Level 1</span><b>${ICON.crown}Final approval · Professors / Associate professors</b><small>${c.prof}/${MAX_PROF} · any 1 approval completes the field</small></div>
      <div class="aht-row has-down${profCells.length === 1 ? " single" : ""}">${profCells.join("")}</div>
    </div>

    <div class="aht-tier tier-2">
      <div class="aht-tier-label"><span class="aht-lvl">Level 2</span><b>${ICON.shield}First audit · Lecturers / Assistant lecturers</b><small>${c.fac}/${MAX_FAC} · ${MIN_FAC} required · any 2 approvals per manual</small></div>
      <div class="aht-rows">${rows.map((r, i) => `<div class="aht-row ${i === rows.length - 1 ? "has-down" : "through"}${r.length === 1 ? " single" : ""}">${r.join("")}</div>`).join("")}</div>
    </div>

    <div class="aht-tier tier-3">
      <div class="aht-tier-label"><span class="aht-lvl">Scope</span><b>${ICON.doc}Manuals audited in this field</b><small>${manuals.length} manual${manuals.length === 1 ? "" : "s"}</small></div>
      <div class="aht-row single">${cell(`<div class="aht-manuals">${manuals.map((m) => `<span>${esc(m.intervention_name)}</span>`).join("") || '<span class="none">No manuals mapped to this field</span>'}</div>`, "wide")}</div>
    </div>
  </div>`;
}

function renderFlow() {
  return `<div class="aht-flow" aria-label="How approval moves up the tree">
    <span class="aht-flow-ico">${ICON.arrowUp}</span>
    <ol>
      <li><b>Manual submitted</b><small>Resident evidence in a field's manual</small></li>
      <li><b>Level 2 audit</b><small>Any 2 first-level auditors approve each manual</small></li>
      <li><b>Level 1 approval</b><small>Any 1 professor approves the whole field</small></li>
      <li><b>Field verified</b><small>Feeds Prior Experience and minimum-requirement review</small></li>
    </ol>
  </div>`;
}

function renderBank() {
  const t = state.tree.get(state.field) || { prof: [], fac: [] };
  const inTree = new Set([...t.prof, ...t.fac]);
  const q = norm(state.query);
  const people = [...state.people.values()].filter((p) => !p.inactive);
  const groups = GROUPS.map(([key, label]) => {
    const list = people.filter((p) => (RANK_GROUP[p.academic_rank] || "other") === key && (!q || norm(`${nameOf(p)} ${p.username || ""} ${rankText(p)}`).includes(q)));
    if (!list.length) return "";
    return `<div class="aht-bank-group"><h4>${esc(label)}<span>${list.length}</span></h4>${list.map((p) => {
      const id = String(p.id);
      const placed = inTree.has(id);
      return `<div class="aht-chip${placed ? " is-placed" : ""}${state.picked === id ? " is-picked" : ""}" draggable="true" data-ah-person="${esc(id)}" data-ah-pick="${esc(id)}" role="button" tabindex="0" title="${placed ? "Already in this field · drag to move" : "Drag onto the tree, or tap then tap a slot"}">
        ${avatar(p, "sm")}<span class="aht-chip-copy"><b>${esc(nameOf(p))}</b><small>${esc(rankText(p))}</small></span>
        ${placed ? `<span class="aht-chip-tag">${ICON.check}In tree</span>` : `<span class="aht-grip">${ICON.grip}</span>`}
      </div>`;
    }).join("")}</div>`;
  }).join("");
  return `<div class="aht-bank">
    <div class="aht-bank-head">
      <div><b>Assessors</b><small>${people.length} active</small></div>
      <button type="button" class="aht-link" data-open-assessor-ranks>${ICON.rank}Manage ranks</button>
    </div>
    <label class="aht-search">${ICON.search}<input type="search" placeholder="Search name or rank…" value="${esc(state.query)}" data-ah-search></label>
    <p class="aht-bank-hint">${state.picked ? `<b>${esc(nameOf(person(state.picked)))}</b> selected. Tap an empty slot in the tree, or tap the name again to cancel.` : "Drag a name onto the tree. On a phone, tap a name and then tap an empty slot."}</p>
    <div class="aht-bank-list">${groups || '<div class="aht-empty">No assessor matches your search.</div>'}</div>
  </div>`;
}

function renderTabs() {
  return `<div class="aht-tabs" role="tablist">${fields().map((f) => {
    const st = status(f.field_key);
    const c = counts(f.field_key);
    return `<button type="button" role="tab" aria-selected="${f.field_key === state.field}" class="aht-tab ${f.field_key === state.field ? "active" : ""}" data-ah-field="${esc(f.field_key)}">
      <span class="aht-dot ${st.cls}"></span><span class="aht-tab-copy"><b>${esc(f.field_label)}</b><small>${c.prof} prof · ${c.fac} lecturer${c.fac === 1 ? "" : "s"}</small></span>
    </button>`;
  }).join("")}</div>`;
}

function paint() {
  const root = state.root;
  if (!root?.isConnected) return;
  if (state.error) {
    root.innerHTML = `<div class="aht-empty big">Could not load the audit hierarchy: ${esc(state.error)}</div>`;
    return;
  }
  if (!state.data) {
    root.innerHTML = '<div class="aht-loading"><span></span><span></span><span></span></div>';
    return;
  }
  const f = fieldOf(state.field);
  const dirty = isDirty();
  const scrollBank = root.querySelector(".aht-bank-list")?.scrollTop || 0;
  const focused = document.activeElement?.matches?.("[data-ah-search]");
  const caret = focused ? document.activeElement.selectionStart : null;
  const st = f ? status(f.field_key) : null;

  root.innerHTML = `
    <div class="aht-head">
      <div class="aht-head-copy">
        <button type="button" class="aht-back" data-ah-back>${ICON.back}Logbook centre</button>
        <p>Who audits each field's manuals, from the final approver at the top down to the first-level auditors. This is the only assignment source for manual and logbook audit.</p>
      </div>
      <div class="aht-actions">
        <span class="aht-save-state ${dirty ? "dirty" : ""}">${dirty ? "Unsaved changes" : `${ICON.check}All changes saved`}</span>
        ${dirty ? '<button type="button" class="btn secondary" data-ah-discard>Discard</button>' : ""}
        <button type="button" class="btn" data-ah-save ${dirty && !state.saving ? "" : "disabled"}>${state.saving ? "Saving…" : "Save hierarchy"}</button>
      </div>
    </div>
    ${renderTabs()}
    <div class="aht-layout">
      <section class="aht-canvas">
        ${f ? `<div class="aht-canvas-head"><div><h3>${esc(f.field_label)} hierarchy</h3><small>${esc(st.note)}</small></div>${counts(f.field_key).total ? '<button type="button" class="aht-link danger" data-ah-clear>Clear this field</button>' : ""}</div>${renderTree(f)}` : '<div class="aht-empty big">No audit fields are configured.</div>'}
        ${f ? renderFlow() : ""}
      </section>
      ${renderBank()}
    </div>`;

  const list = root.querySelector(".aht-bank-list");
  if (list) list.scrollTop = scrollBank;
  if (focused) {
    const input = root.querySelector("[data-ah-search]");
    input?.focus();
    try { input?.setSelectionRange(caret, caret); } catch (_) { /* ignore */ }
  }
  if (f && !paint.again && perRow() !== state.usedPerRow) { paint.again = true; paint(); paint.again = false; return; }
}

/* ---------------------------------------------------------------- editing */

function place(id, tier, index) {
  const t = state.tree.get(state.field);
  if (!t || !id) return;
  id = String(id);
  const list = t[tier];
  const max = tier === "prof" ? MAX_PROF : MAX_FAC;
  const fromTier = t.prof.includes(id) ? "prof" : t.fac.includes(id) ? "fac" : "";
  const fromIndex = fromTier ? t[fromTier].indexOf(id) : -1;
  const occupant = list[index];

  if (occupant && occupant !== id) {
    // Dropped on someone: swap with them (or replace when coming from the bank).
    list[index] = id;
    if (fromTier) t[fromTier][fromIndex] = occupant;
  } else if (!occupant) {
    if (fromTier) t[fromTier].splice(fromIndex, 1);
    if (list.length >= max) { toast(tier === "prof" ? "Level 1 holds at most 2 professors" : "Level 2 holds at most 8 auditors"); paint(); return; }
    list.push(id);
  }
  state.picked = "";
  paint();
}

function removeAt(tier, index) {
  const t = state.tree.get(state.field);
  if (!t?.[tier]) return;
  t[tier].splice(index, 1);
  paint();
}

function collect() {
  const rows = [];
  for (const [field_key, t] of state.tree.entries()) {
    t.prof.forEach((assessor_id, i) => rows.push({ field_key, assessor_id, tier: "lead_professor", position: i + 1 }));
    t.fac.forEach((assessor_id, i) => rows.push({ field_key, assessor_id, tier: "faculty_auditor", position: i + 1 }));
  }
  return rows;
}

async function save() {
  const problems = fields().map((f) => ({ f, st: status(f.field_key) })).filter((x) => x.st.cls === "warn");
  if (problems.length) {
    state.field = problems[0].f.field_key;
    paint();
    toast(`${problems[0].f.field_label}: ${problems[0].st.note.toLowerCase()} before saving`);
    return;
  }
  state.saving = true;
  paint();
  try {
    const keep = state.field;
    adopt(unwrap(await sb.rpc("owner_save_logbook_audit_hierarchy_v116", { p_assignments: collect() })));
    state.field = fieldOf(keep) ? keep : state.field;
    toast("Audit hierarchy saved");
  } catch (error) {
    toast(error?.message || "Could not save the audit hierarchy");
  } finally {
    state.saving = false;
    paint();
  }
}

/* ----------------------------------------------------------------- events */

const inPage = (el) => el instanceof Element && Boolean(el.closest("[data-ah-tree-root]"));

// Take over the old entry points before audit-hierarchy.js opens its overlay.
window.addEventListener("click", (event) => {
  const t = event.target;
  if (!(t instanceof Element) || !state.owner) return;
  if (!t.closest(".audit-hierarchy-tile, .audit-hierarchy-nav")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (route() === ROUTE) check(); else location.hash = ROUTE;
}, true);

document.addEventListener("click", (event) => {
  const t = event.target;
  if (!inPage(t)) return;
  let el;
  if ((el = t.closest("[data-ah-back]"))) { location.hash = PARENT_ROUTE; return; }
  if ((el = t.closest("[data-ah-field]"))) { state.field = el.dataset.ahField; state.picked = ""; paint(); return; }
  if ((el = t.closest("[data-ah-remove]"))) { event.stopPropagation(); const [tier, i] = el.dataset.ahRemove.split("~"); removeAt(tier, Number(i)); return; }
  if (t.closest("[data-ah-save]")) { void save(); return; }
  if (t.closest("[data-ah-discard]")) { const keep = state.field; void refresh(true).then(() => { state.field = fieldOf(keep) ? keep : state.field; paint(); }); return; }
  if (t.closest("[data-ah-clear]")) {
    const f = fieldOf(state.field);
    if (f && confirm(`Remove everyone from the ${f.field_label} hierarchy? Nothing changes until you press Save.`)) { state.tree.set(f.field_key, { prof: [], fac: [] }); paint(); }
    return;
  }
  if ((el = t.closest("[data-ah-pick]"))) { state.picked = state.picked === el.dataset.ahPick ? "" : el.dataset.ahPick; paint(); return; }
  if ((el = t.closest("[data-ah-empty]")) && state.picked) { const [tier, i] = el.dataset.ahDrop.split("~"); place(state.picked, tier, Number(i)); return; }
});

document.addEventListener("keydown", (event) => {
  const t = event.target;
  if (!inPage(t)) return;
  if ((event.key === "Enter" || event.key === " ") && t.matches("[data-ah-pick]")) { event.preventDefault(); t.click(); }
  if (event.key === "Escape" && state.picked) { state.picked = ""; paint(); }
});

document.addEventListener("input", (event) => {
  const t = event.target;
  if (inPage(t) && t.matches("[data-ah-search]")) { state.query = t.value; paint(); }
});

document.addEventListener("dragstart", (event) => {
  const t = event.target;
  if (!inPage(t)) return;
  const card = t.closest("[data-ah-person]");
  if (!card) return;
  state.drag = { id: card.dataset.ahPerson };
  card.classList.add("is-dragging");
  state.root?.classList.add("is-dragging");
  try { event.dataTransfer.setData("text/plain", state.drag.id); event.dataTransfer.effectAllowed = "move"; } catch (_) { /* ignore */ }
});

document.addEventListener("dragend", () => {
  state.drag = null;
  state.root?.classList.remove("is-dragging");
  state.root?.querySelectorAll(".is-dragging,.drag-over").forEach((n) => n.classList.remove("is-dragging", "drag-over"));
});

document.addEventListener("dragover", (event) => {
  const t = event.target;
  if (!inPage(t) || !state.drag) return;
  const slot = t.closest("[data-ah-drop]");
  if (!slot) return;
  event.preventDefault();
  state.root.querySelectorAll(".drag-over").forEach((n) => n !== slot && n.classList.remove("drag-over"));
  slot.classList.add("drag-over");
  try { event.dataTransfer.dropEffect = "move"; } catch (_) { /* ignore */ }
});

document.addEventListener("drop", (event) => {
  const t = event.target;
  if (!inPage(t)) return;
  const slot = t.closest("[data-ah-drop]");
  if (!slot) return;
  event.preventDefault();
  let id = state.drag?.id;
  try { id = event.dataTransfer.getData("text/plain") || id; } catch (_) { /* ignore */ }
  state.drag = null;
  state.root?.classList.remove("is-dragging");
  const [tier, i] = slot.dataset.ahDrop.split("~");
  if (id) place(id, tier, Number(i));
});

// Academic ranks are edited in the existing ranks dialog; pick up changes when it closes.
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-close-assessor-ranks]")) return;
  if (route() !== ROUTE || !state.data) return;
  setTimeout(async () => {
    try {
      const fresh = unwrap(await sb.rpc("owner_get_logbook_audit_hierarchy_v116"));
      for (const p of fresh?.people || []) { const old = state.people.get(String(p.id)); if (old) old.academic_rank = p.academic_rank; else state.people.set(String(p.id), p); }
      paint();
    } catch (_) { /* ignore */ }
  }, 50);
});

let lastWidthRow = 0;
addEventListener("resize", () => {
  if (route() !== ROUTE || !state.root?.isConnected) return;
  const n = perRow();
  if (n !== lastWidthRow) { lastWidthRow = n; paint(); }
});

addEventListener("beforeunload", (event) => {
  if (route() === ROUTE && isDirty()) { event.preventDefault(); event.returnValue = ""; }
});

/* ---------------------------------------------------------------- routing */

async function refresh(force = false) {
  if (!force && state.data) return;
  if (!state.loading) state.loading = load().catch((e) => { state.error = e?.message || String(e); }).finally(() => { state.loading = null; });
  await state.loading;
}

let needFresh = true;
let painting = false;

function markNav() {
  document.querySelectorAll("#nav [data-go]").forEach((b) => b.classList.toggle("active", b.dataset.go === PARENT_ROUTE));
  const title = document.querySelector("#title");
  if (title && title.textContent !== "Audit hierarchy") title.textContent = "Audit hierarchy";
  const crumb = document.querySelector("#crumb");
  if (crumb && crumb.textContent !== "Logbook governance") crumb.textContent = "Logbook governance";
}

function check() {
  if (painting || !state.owner || route() !== ROUTE) return;
  const content = document.querySelector("#content");
  if (!content) return;
  markNav();
  if (content.querySelector("[data-ah-tree-root]")) return;
  painting = true;
  content.classList.remove("mail-content");
  content.innerHTML = '<div class="aht-root" data-ah-tree-root></div>';
  state.root = content.querySelector("[data-ah-tree-root]");
  painting = false;
  paint();
  // Fresh data once per visit, unless there are unsaved edits to keep.
  const fresh = needFresh && (!isDirty() || !state.data);
  needFresh = false;
  if (fresh && !state.loading) {
    state.error = "";
    void refresh(true).then(() => { lastWidthRow = perRow(); paint(); });
  } else {
    lastWidthRow = perRow();
    paint();
  }
}

let lastRoute = route();
window.addEventListener("hashchange", () => {
  const now = route();
  if (lastRoute === ROUTE && now !== ROUTE) state.picked = "";
  if (now === ROUTE && lastRoute !== ROUTE) needFresh = true;
  lastRoute = now;
  setTimeout(check, 0);
});

async function resolveOwner() {
  try {
    const { data } = await sb.auth.getSession();
    const uid = data?.session?.user?.id;
    if (!uid) return false;
    const profile = unwrap(await sb.from("profiles").select("role,is_active").eq("id", uid).maybeSingle());
    return String(profile?.role || "").toLowerCase() === "owner" && profile?.is_active !== false;
  } catch (_) {
    return false;
  }
}

let checkTimer = 0;
new MutationObserver(() => { clearTimeout(checkTimer); checkTimer = setTimeout(check, 30); })
  .observe(document.documentElement, { childList: true, subtree: true });

state.owner = await resolveOwner();
check();
sb.auth.onAuthStateChange(async () => { state.owner = await resolveOwner(); check(); });
