import { sb } from "./supabase.js";

/*
 * Resident file v260
 * Clicking a resident on the Residents page opens a full "resident file" in a
 * large pop-out window instead of the small profile card: profile and contact
 * details, headline numbers, a recent-activity timeline, every observer
 * comment, assessments, E-logbook entries, yearly minimum requirements and
 * penalties. Admin and assessors see everything the database already lets
 * them see; residents browsing a colleague see only the public profile.
 *
 * It intercepts clicks on [data-directory-resident] in the capture phase, so
 * app.js is left untouched.
 */

const PRIVILEGED = new Set(["owner", "assessor"]);
let viewer = null;
let viewerPromise = null;
let dialog = null;
let openToken = 0;

/* ---------------------------------------------------------------- helpers */

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const fmtDate = (value) => {
  if (!value) return "—";
  const date = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return esc(value);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const timeOf = (value) => {
  const time = value ? new Date(String(value).length === 10 ? `${value}T00:00:00` : value).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
};

const trainingLabel = (year) => {
  const n = Number(year);
  if (n === 6) return "Visitor resident";
  if (n === 7) return "Fellow";
  return n >= 1 && n <= 5 ? `Year ${n} resident` : "Resident";
};
const yearClass = (year) => (Number(year) === 6 ? "year-visitor" : Number(year) === 7 ? "year-fellow" : `year-${Math.max(1, Math.min(5, Number(year) || 1))}`);
const yearChip = (year) => `<span class="year-chip ${yearClass(year)}">${esc(Number(year) === 6 ? "Visitor" : Number(year) === 7 ? "Fellow" : `Year ${Number(year) || "?"}`)}</span>`;

const initials = (name) =>
  String(name || "R")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "R";

const avatar = (row, cls) =>
  row?.avatar_url
    ? `<img class="${cls}" src="${esc(row.avatar_url)}" alt="">`
    : `<span class="${cls} rf-avatar-fallback">${esc(initials(row?.display_name || row?.username))}</span>`;

const MODE_LABELS = {
  attended: "Attended",
  assisted: "Assisted",
  solo_unguided: "Solo (unguided)",
  supervised: "Supervised",
  observed: "Observed",
  performed: "Performed",
};
const humanize = (value) => {
  const key = String(value || "").trim();
  if (!key) return "";
  if (MODE_LABELS[key]) return MODE_LABELS[key];
  return key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
};

const STATUS_TONE = {
  approved: "good",
  verified: "good",
  passed: "good",
  appeal_overturned: "neutral",
  rejected: "bad",
  pending: "warn",
  pending_owner: "warn",
  appeal_pending: "warn",
  appeal_upheld: "bad",
};
const pill = (label, tone = "neutral") => `<span class="rf-pill rf-pill-${tone}">${esc(label)}</span>`;
const statusPill = (status) => pill(humanize(status) || "—", STATUS_TONE[String(status)] || "neutral");

const ICON = {
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9.5 8h6M9.5 12h6M9.5 16h3"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>',
};

/* ----------------------------------------------------------------- viewer */

async function loadViewer() {
  if (viewer) return viewer;
  if (!viewerPromise) {
    viewerPromise = (async () => {
      const { data: auth } = await sb.auth.getUser();
      const id = auth?.user?.id;
      if (!id) return { id: null, role: null };
      const { data } = await sb.from("profiles").select("id,role").eq("id", id).single();
      return { id, role: data?.role || null };
    })()
      .then((value) => (viewer = value))
      .catch(() => ({ id: null, role: null }))
      .finally(() => {
        viewerPromise = null;
      });
  }
  return viewerPromise;
}

/* ------------------------------------------------------------------- data */

const settle = (promise) =>
  Promise.resolve(promise).then(
    (result) => (result?.error ? { error: result.error, data: null } : { error: null, data: result?.data ?? null }),
    (error) => ({ error, data: null }),
  );

async function loadFile(row, role) {
  const id = row.id;
  const year = Number(row.residency_year);
  const isOwner = role === "owner";
  const tasks = {
    profile: settle(sb.from("profiles").select("id,display_name,username,residency_year,progression_status,reassessment_due,created_at,academic_rank").eq("id", id).single()),
    reviews: settle(sb.rpc("get_visible_observer_reviews", { p_resident_id: id })),
    assessments: settle(sb.from("assessments").select("*").eq("resident_id", id).order("assessment_date", { ascending: false })),
    logbook: settle(sb.rpc("get_logbook_entries_v1073", { p_resident_id: id, p_status: null, p_activity_category: null })),
    minimums: year >= 1 && year <= 5 ? settle(sb.rpc("get_logbook_minimum_progress_v1096", { p_resident_id: id })) : Promise.resolve({ data: [], error: null }),
    penalties: isOwner ? settle(sb.rpc("get_penalty_admin_rows_v1071")) : settle(sb.rpc("get_resident_penalties_for_assessment_v1071", { p_resident_id: id })),
  };
  const keys = Object.keys(tasks);
  const values = await Promise.all(keys.map((key) => tasks[key]));
  const out = Object.fromEntries(keys.map((key, i) => [key, values[i]]));

  // head:true count queries return the count on the response, not in data.
  const counted = async (key, query) => {
    try {
      const { count, error } = await query;
      out[key] = error ? { error, data: null } : { error: null, data: count ?? 0 };
    } catch (error) {
      out[key] = { error, data: null };
    }
  };
  await Promise.all([
    counted("knowledge", sb.from("knowledge_progress").select("knowledge_item_id", { count: "exact", head: true }).eq("resident_id", id).eq("status", "completed")),
    counted("skills", sb.from("skill_logs").select("id", { count: "exact", head: true }).eq("resident_id", id)),
  ]);

  const list = (key) => (Array.isArray(out[key].data) ? out[key].data : []);
  out.reviews.data = list("reviews").filter((r) => String(r.resident_id) === String(id));
  out.logbook.data = list("logbook").filter((r) => String(r.resident_id) === String(id));
  out.penalties.data = list("penalties").filter((r) => String(r.resident_id) === String(id));
  out.minimums.data = list("minimums").sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  return out;
}

/* --------------------------------------------------------------- sections */

const emptyState = (text) => `<div class="rf-empty">${esc(text)}</div>`;
const unavailable = (error) =>
  `<div class="rf-empty rf-empty-muted">Not available for your account${error?.message ? ` <small>(${esc(error.message)})</small>` : ""}.</div>`;

function kpi(icon, label, value, sub, tab) {
  return `<button type="button" class="rf-kpi" data-rf-tab="${tab}"><span class="rf-kpi-icon">${icon}</span><span class="rf-kpi-copy"><small>${esc(label)}</small><b>${value}</b><em>${sub}</em></span></button>`;
}

function minimumSummary(rows) {
  const total = rows.length;
  const met = rows.filter((r) => r.requirement_met).length;
  const required = rows.reduce((sum, r) => sum + (Number(r.minimum_required) || 0), 0);
  const verified = rows.reduce((sum, r) => sum + Math.min(Number(r.verified_count) || 0, Number(r.minimum_required) || 0), 0);
  const pct = required ? Math.round((verified / required) * 100) : 0;
  return { total, met, pct };
}

function renderKpis(file) {
  const reviews = file.reviews.data || [];
  const good = reviews.filter((r) => r.sentiment !== "negative").length;
  const assessments = file.assessments.data || [];
  const passed = assessments.filter((a) => a.overall_pass).length;
  const logbook = file.logbook.data || [];
  const approved = logbook.filter((r) => r.status === "approved").length;
  const min = minimumSummary(file.minimums.data || []);
  const penalties = (file.penalties.data || []).filter((p) => ["approved", "appeal_pending", "appeal_upheld"].includes(String(p.status)));
  return `<div class="rf-kpis">
    ${kpi(ICON.chat, "Comments", file.reviews.error ? "—" : reviews.length, file.reviews.error ? "Not available" : `<i class="rf-dot good"></i>${good} good · <i class="rf-dot bad"></i>${reviews.length - good} bad`, "comments")}
    ${kpi(ICON.star, "Assessments", file.assessments.error ? "—" : assessments.length, assessments.length ? `${passed} passed · ${assessments.length - passed} failed` : "None recorded", "assessments")}
    ${kpi(ICON.book, "E-logbook", file.logbook.error ? "—" : logbook.length, `${approved} approved · ${logbook.length - approved} pending`, "logbook")}
    ${kpi(ICON.target, "Yearly minimums", min.total ? `${min.pct}%` : "—", min.total ? `${min.met} of ${min.total} requirements met` : "No targets for this year", "minimums")}
    ${kpi(ICON.flag, "Penalties", file.penalties.error ? "—" : penalties.length, penalties.length ? "Active on record" : "Clean record", "penalties")}
  </div>`;
}

function timeline(file) {
  const items = [];
  (file.reviews.data || []).forEach((r) =>
    items.push({
      t: timeOf(r.observed_on || r.updated_at),
      date: r.observed_on || r.updated_at,
      tone: r.sentiment === "negative" ? "bad" : "good",
      kind: "Comment",
      title: `${r.sentiment === "negative" ? "Negative" : "Positive"} ${String(r.category).toLowerCase() === "attitude" ? "behavioural" : esc(String(r.category || "clinical").toLowerCase())} comment`,
      body: r.comment,
      by: r.display_observer || r.observer_signature,
    }),
  );
  (file.assessments.data || []).forEach((a) =>
    items.push({
      t: timeOf(a.assessment_date || a.created_at),
      date: a.assessment_date || a.created_at,
      tone: a.overall_pass ? "good" : "bad",
      kind: "Assessment",
      title: `Year ${esc(a.assessed_year)} ${esc(a.assessment_type || "assessment")} · ${a.overall_pass ? "Passed" : "Failed"} (${esc(a.total_score ?? "—")}/30)`,
      body: a.assessor_notes,
      by: a.assessor_signature,
    }),
  );
  (file.logbook.data || []).forEach((r) =>
    items.push({
      t: timeOf(r.activity_date || r.created_at),
      date: r.activity_date || r.created_at,
      tone: r.status === "approved" ? "info" : "warn",
      kind: "E-logbook",
      title: esc(r.procedure_name || r.title || humanize(r.activity_type) || "Logbook entry"),
      body: [humanize(r.participation_mode || r.conference_participation), r.hospital].filter(Boolean).join(" · "),
      by: r.status === "approved" ? "Approved" : "Awaiting verification",
    }),
  );
  (file.penalties.data || []).forEach((p) =>
    items.push({
      t: timeOf(p.created_at),
      date: p.created_at,
      tone: "bad",
      kind: "Penalty",
      title: esc([p.category, p.problem].filter(Boolean).join(" · ") || "Penalty"),
      body: p.details,
      by: p.issuer_name,
    }),
  );
  items.sort((a, b) => b.t - a.t);
  if (!items.length) return emptyState("No activity recorded yet.");
  return `<ol class="rf-timeline">${items
    .slice(0, 14)
    .map(
      (it) => `<li class="rf-tl-${it.tone}"><span class="rf-tl-dot"></span><div class="rf-tl-card"><div class="rf-tl-head"><span class="rf-tl-kind">${it.kind}</span><time>${fmtDate(it.date)}</time></div><b>${it.title}</b>${it.body ? `<p>${esc(it.body)}</p>` : ""}${it.by ? `<small>${esc(it.by)}</small>` : ""}</div></li>`,
    )
    .join("")}</ol>${items.length > 14 ? `<p class="rf-more">Showing the latest 14 of ${items.length} events. Use the tabs above for the full history.</p>` : ""}`;
}

function minimumBars(rows, limit = Infinity) {
  if (!rows.length) return emptyState("No yearly minimum targets apply to this resident.");
  return `<div class="rf-min-list">${rows
    .slice(0, limit)
    .map((r) => {
      const req = Number(r.minimum_required) || 0;
      const ver = Number(r.verified_count) || 0;
      const pend = Number(r.pending_count) || 0;
      const vPct = req ? Math.min(100, (ver / req) * 100) : 100;
      const pPct = req ? Math.min(100 - vPct, (pend / req) * 100) : 0;
      return `<div class="rf-min-row ${r.requirement_met ? "is-met" : ""}">
        <div class="rf-min-label"><b>${esc(r.intervention_name)}</b><span>${ver}/${req}${pend ? ` <em>+${pend} pending</em>` : ""}${r.requirement_met ? ' <i class="rf-check">✓</i>' : ""}</span></div>
        <div class="rf-bar"><span class="rf-bar-v" style="width:${vPct}%"></span><span class="rf-bar-p" style="width:${pPct}%"></span></div>
      </div>`;
    })
    .join("")}</div>`;
}

function renderOverview(row, file, privileged) {
  const p = file.profile.data || {};
  const details = [
    ["Training status", trainingLabel(row.residency_year)],
    ["Progression", p.progression_status ? humanize(p.progression_status) : null],
    ["Reassessment due", p.reassessment_due ? fmtDate(p.reassessment_due) : null],
    ["Knowledge topics completed", file.knowledge.error ? null : file.knowledge.data],
    ["Skill logs", file.skills.error ? null : file.skills.data],
    ["Member since", p.created_at ? fmtDate(p.created_at) : null],
    ["Duty schedule name", row.faculty_schedule_name || null],
  ].filter(([, v]) => v !== null && v !== undefined && v !== "");
  const facts = `<section class="rf-panel"><h3>Profile</h3><dl class="rf-facts">${details.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>`;
  if (!privileged) return `<div class="rf-overview rf-overview-single">${facts}</div>`;
  const mins = file.minimums.data || [];
  return `<div class="rf-overview">
    <div class="rf-overview-side">${facts}
      <section class="rf-panel"><div class="rf-panel-head"><h3>Yearly minimums</h3>${mins.length ? `<button type="button" class="rf-link" data-rf-tab="minimums">See all</button>` : ""}</div>${file.minimums.error ? unavailable(file.minimums.error) : minimumBars(mins.filter((m) => !m.requirement_met).concat(mins.filter((m) => m.requirement_met)), 6)}</section>
    </div>
    <section class="rf-panel"><h3>Recent activity</h3>${timeline(file)}</section>
  </div>`;
}

function renderComments(file) {
  if (file.reviews.error) return unavailable(file.reviews.error);
  const rows = (file.reviews.data || []).slice().sort((a, b) => timeOf(b.observed_on || b.updated_at) - timeOf(a.observed_on || a.updated_at));
  if (!rows.length) return emptyState("No comments have been written about this resident yet.");
  const count = (fn) => rows.filter(fn).length;
  const chips = [
    ["all", "All", rows.length],
    ["good", "👍 Good", count((r) => r.sentiment !== "negative")],
    ["bad", "👎 Bad", count((r) => r.sentiment === "negative")],
    ["clinical", "Clinical", count((r) => String(r.category).toLowerCase() !== "attitude")],
    ["behavioural", "Behavioural", count((r) => String(r.category).toLowerCase() === "attitude")],
  ];
  const cards = rows
    .map((r) => {
      const tone = r.sentiment === "negative" ? "bad" : "good";
      const domain = String(r.category).toLowerCase() === "attitude" ? "behavioural" : "clinical";
      const category = String(r.category || "review").toLowerCase() === "attitude" ? "Behavioural" : humanize(r.category);
      const recon = String(r.reconsideration_status || "none");
      const author = r.display_observer || r.observer_signature || "Reviewer";
      const actual = r.is_anonymous && r.actual_observer_name && r.actual_observer_name !== author ? ` <em>(actually ${esc(r.actual_observer_name)})</em>` : "";
      return `<article class="rf-comment rf-${tone}" data-rf-filter="${tone} ${domain}">
        <header><span class="rf-tone">${tone === "good" ? "👍 Good" : "👎 Bad"}</span>${pill(category, domain === "behavioural" ? "violet" : "info")}${r.is_anonymous ? pill("Anonymous", "neutral") : ""}<time>${fmtDate(r.observed_on || r.updated_at)}</time></header>
        <p class="rf-comment-text">${esc(r.comment || "—")}</p>
        <footer><span>✍️ ${esc(author)}${actual}</span>${r.place ? `<span>📍 ${esc(r.place)}</span>` : ""}</footer>
        ${
          recon !== "none"
            ? `<div class="rf-recon"><b>${recon === "requested" ? "Reconsideration requested" : recon === "accepted" ? "Modified after reconsideration" : recon === "upheld" ? "Original review upheld" : humanize(recon)}</b>${r.reconsideration_text ? `<p>Resident: ${esc(r.reconsideration_text)}</p>` : ""}${r.reconsideration_note ? `<p>Reviewer: ${esc(r.reconsideration_note)}</p>` : ""}</div>`
            : ""
        }
      </article>`;
    })
    .join("");
  return `<div class="rf-chips" role="group" aria-label="Filter comments">${chips
    .map(([key, label, n], i) => `<button type="button" class="rf-chip${i === 0 ? " is-active" : ""}" data-rf-comment-filter="${key}">${label}<span>${n}</span></button>`)
    .join("")}</div><div class="rf-comment-list">${cards}</div>`;
}

function scoreBar(label, score, pass) {
  const value = Number(score);
  const pct = Number.isFinite(value) ? Math.max(0, Math.min(100, value * 10)) : 0;
  return `<div class="rf-score"><span>${label}</span><div class="rf-bar"><span class="rf-bar-v ${pass === false ? "is-fail" : ""}" style="width:${pct}%"></span></div><b>${Number.isFinite(value) ? value : "—"}/10</b></div>`;
}

function renderAssessments(file) {
  if (file.assessments.error) return unavailable(file.assessments.error);
  const rows = file.assessments.data || [];
  if (!rows.length) return emptyState("No assessments have been recorded for this resident yet.");
  return `<div class="rf-assess-list">${rows
    .map(
      (a) => `<article class="rf-assess ${a.overall_pass ? "is-pass" : "is-fail"}">
      <header><div><h4>Year ${esc(a.assessed_year)} · ${esc(humanize(a.assessment_type) || "Assessment")}</h4><small>${fmtDate(a.assessment_date)} · Assessor: ${esc(a.assessor_signature || "—")}</small></div><div class="rf-assess-total"><b>${esc(a.total_score ?? "—")}</b><small>/30</small>${pill(a.overall_pass ? "Passed" : "Failed", a.overall_pass ? "good" : "bad")}</div></header>
      ${scoreBar("Knowledge", a.knowledge_score, a.knowledge_pass)}${scoreBar("Skills", a.skills_score, a.skills_pass)}${scoreBar("Attitude", a.attitude_score, a.attitude_pass)}
      ${["knowledge", "skills", "attitude"].map((k) => (a[`${k}_justification`] ? `<p class="rf-note"><b>${humanize(k)}:</b> ${esc(a[`${k}_justification`])}</p>` : "")).join("")}
      ${a.assessor_notes ? `<p class="rf-note"><b>Assessor notes:</b> ${esc(a.assessor_notes)}</p>` : ""}
      ${!a.overall_pass && a.reassessment_due ? `<p class="rf-warn">Reassessment due ${fmtDate(a.reassessment_due)}</p>` : ""}
    </article>`,
    )
    .join("")}</div>`;
}

function renderLogbook(file) {
  if (file.logbook.error) return unavailable(file.logbook.error);
  const rows = (file.logbook.data || []).slice().sort((a, b) => timeOf(b.activity_date || b.created_at) - timeOf(a.activity_date || a.created_at));
  if (!rows.length) return emptyState("No E-logbook entries yet.");
  return `<div class="rf-toolbar"><input type="search" class="rf-search" data-rf-logbook-search placeholder="Search procedure, hospital or supervisor"><select data-rf-logbook-status><option value="">All statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></div>
  <div class="rf-table-wrap"><table class="rf-table"><thead><tr><th>Date</th><th>Activity</th><th>Role</th><th>Cases</th><th>Hospital</th><th>Verification</th><th>Status</th></tr></thead><tbody>${rows
    .map((r) => {
      const name = r.procedure_name || r.title || humanize(r.activity_type) || "Entry";
      const isConference = String(r.activity_category) === "conference";
      const verifiers = [r.senior_resident_name && `Senior: ${r.senior_resident_name}`, r.assessor_name && `Assessor: ${r.assessor_name}`].filter(Boolean).join(" · ");
      const search = `${name} ${r.hospital || ""} ${verifiers} ${r.description || ""}`.toLowerCase();
      return `<tr data-rf-search="${esc(search)}" data-rf-status="${esc(r.status)}">
        <td data-label="Date">${fmtDate(r.activity_date || r.created_at)}</td>
        <td data-label="Activity"><b>${esc(name)}</b>${isConference ? `<small>Conference${r.title && r.procedure_name ? ` · ${esc(r.title)}` : ""}</small>` : ""}</td>
        <td data-label="Role">${esc(humanize(r.participation_mode || r.conference_participation) || "—")}</td>
        <td data-label="Cases">${esc(r.case_count || 1)}</td>
        <td data-label="Hospital">${esc(r.hospital || "—")}</td>
        <td data-label="Verification"><small>${esc(verifiers || "—")}</small></td>
        <td data-label="Status">${statusPill(r.status)}</td>
      </tr>`;
    })
    .join("")}</tbody></table></div><div class="rf-empty" data-rf-logbook-empty hidden>No entries match these filters.</div>`;
}

function renderPenalties(file) {
  if (file.penalties.error) return unavailable(file.penalties.error);
  const rows = (file.penalties.data || []).slice().sort((a, b) => timeOf(b.created_at) - timeOf(a.created_at));
  if (!rows.length) return emptyState("No penalties on record. 🎉");
  return `<div class="rf-pen-list">${rows
    .map(
      (p) => `<article class="rf-pen">
      <header><div><h4>${esc(p.category || "Penalty")}${p.problem ? ` · ${esc(p.problem)}` : ""}</h4><small>${fmtDate(p.created_at)} · Signed by ${esc(p.issuer_name || "—")}${p.issuer_role ? ` (${esc(humanize(p.issuer_role))})` : ""}</small></div>${statusPill(p.status)}</header>
      ${p.punishment ? `<p><b>Punishment:</b> ${esc(p.punishment)}</p>` : ""}
      ${p.details ? `<p class="rf-note">${esc(p.details)}</p>` : ""}
      ${p.owner_note ? `<p class="rf-note"><b>Admin note:</b> ${esc(p.owner_note)}</p>` : ""}
      ${p.complaint_text ? `<p class="rf-note"><b>Resident complaint:</b> ${esc(p.complaint_text)}</p>` : ""}
    </article>`,
    )
    .join("")}</div>`;
}

/* ----------------------------------------------------------------- dialog */

function ensureDialog() {
  if (dialog && document.body.contains(dialog)) return dialog;
  dialog = document.createElement("dialog");
  dialog.className = "rf-dialog";
  dialog.setAttribute("aria-label", "Resident file");
  document.body.appendChild(dialog);

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) return closeDialog();
    const closer = event.target.closest("[data-rf-close]");
    if (closer) return closeDialog();
    const tab = event.target.closest("[data-rf-tab]");
    if (tab) return selectTab(tab.dataset.rfTab);
    const chip = event.target.closest("[data-rf-comment-filter]");
    if (chip) return filterComments(chip);
    // Links into the main app (full record, E-logbook page, portfolio PDF):
    // close the pop-out and let app.js handle the click.
    if (event.target.closest("[data-candidate],[data-candidate-logbook]")) closeDialog();
  });
  dialog.addEventListener("input", (event) => {
    if (event.target.matches("[data-rf-logbook-search]")) filterLogbook();
  });
  dialog.addEventListener("change", (event) => {
    if (event.target.matches("[data-rf-logbook-status]")) filterLogbook();
  });
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("rf-open");
    openToken += 1;
  });
  return dialog;
}

function closeDialog() {
  if (dialog?.open) dialog.close();
}

function selectTab(name) {
  if (!dialog) return;
  dialog.querySelectorAll(".rf-tabs [data-rf-tab]").forEach((btn) => {
    const on = btn.dataset.rfTab === name;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
  dialog.querySelectorAll("[data-rf-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.rfPane !== name;
  });
  dialog.querySelector(".rf-body")?.scrollTo({ top: 0 });
}

function filterComments(chip) {
  const key = chip.dataset.rfCommentFilter;
  dialog.querySelectorAll("[data-rf-comment-filter]").forEach((c) => c.classList.toggle("is-active", c === chip));
  dialog.querySelectorAll(".rf-comment").forEach((card) => {
    card.hidden = key !== "all" && !String(card.dataset.rfFilter).split(" ").includes(key);
  });
}

function filterLogbook() {
  const q = (dialog.querySelector("[data-rf-logbook-search]")?.value || "").trim().toLowerCase();
  const status = dialog.querySelector("[data-rf-logbook-status]")?.value || "";
  let shown = 0;
  dialog.querySelectorAll("tr[data-rf-search]").forEach((tr) => {
    const ok = (!q || tr.dataset.rfSearch.includes(q)) && (!status || tr.dataset.rfStatus === status);
    tr.hidden = !ok;
    if (ok) shown += 1;
  });
  const empty = dialog.querySelector("[data-rf-logbook-empty]");
  if (empty) empty.hidden = shown > 0;
}

function headerHtml(row, privileged) {
  const name = row.display_name || row.username || "Resident";
  const wa = String(row.whatsapp || "").replace(/[^\d]/g, "");
  const contacts = [
    privileged && row.email ? `<a class="rf-contact" href="mailto:${esc(row.email)}">${ICON.mail}${esc(row.email)}</a>` : "",
    privileged && row.whatsapp ? `<a class="rf-contact" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${ICON.phone}${esc(row.whatsapp)}</a>` : "",
  ].join("");
  const actions = privileged
    ? `<div class="rf-actions">
        <button type="button" class="rf-btn" data-candidate="${esc(row.id)}~">Full assessment record</button>
        <button type="button" class="rf-btn" data-candidate-logbook="${esc(row.id)}">E-logbook page</button>
        <button type="button" class="rf-btn" data-export-assessment-portfolio="${esc(row.id)}">Portfolio PDF</button>
      </div>`
    : "";
  return `<header class="rf-hero ${yearClass(row.residency_year)}">
    <button type="button" class="rf-close" data-rf-close aria-label="Close">${ICON.close}</button>
    <div class="rf-hero-main">
      ${avatar(row, "rf-photo")}
      <div class="rf-hero-copy">
        <span class="rf-eyebrow">Resident file</span>
        <h2>${esc(name)}</h2>
        <div class="rf-hero-meta">${yearChip(row.residency_year)}<span>${esc(trainingLabel(row.residency_year))}</span>${row.username ? `<span>@${esc(row.username)}</span>` : ""}</div>
        ${contacts ? `<div class="rf-contacts">${contacts}</div>` : ""}
      </div>
    </div>
    ${actions}
  </header>`;
}

const TABS = [
  ["overview", "Overview", ICON.pulse],
  ["comments", "Comments", ICON.chat],
  ["assessments", "Assessments", ICON.star],
  ["logbook", "E-logbook", ICON.book],
  ["minimums", "Minimums", ICON.target],
  ["penalties", "Penalties", ICON.flag],
];

function skeleton() {
  return `<div class="rf-skeleton"><div class="rf-kpis">${'<div class="rf-kpi rf-shimmer"></div>'.repeat(5)}</div><div class="rf-shimmer rf-sk-block"></div><div class="rf-shimmer rf-sk-block short"></div></div>`;
}

async function openResidentFile(row) {
  if (!row) return;
  const token = ++openToken;
  const dlg = ensureDialog();
  const role = (await loadViewer())?.role;
  if (token !== openToken) return;
  const privileged = PRIVILEGED.has(role);

  dlg.classList.toggle("rf-compact", !privileged);
  dlg.innerHTML = `<div class="rf-shell">${headerHtml(row, privileged)}<div class="rf-body">${skeleton()}</div></div>`;
  document.documentElement.classList.add("rf-open");
  if (!dlg.open) dlg.showModal();
  dlg.querySelector(".rf-close")?.focus();

  let file;
  if (privileged) {
    file = await loadFile(row, role);
  } else {
    const profile = await settle(sb.from("profiles").select("id,created_at").eq("id", row.id).maybeSingle());
    file = { profile, knowledge: { error: true }, skills: { error: true } };
  }
  if (token !== openToken || !dlg.open) return;

  const body = dlg.querySelector(".rf-body");
  if (!privileged) {
    body.innerHTML = renderOverview(row, file, false) + `<p class="rf-more">Comments, assessments and logbook details are visible to the Admin and assessors only.</p>`;
    return;
  }
  const counts = {
    comments: file.reviews.data?.length,
    assessments: file.assessments.data?.length,
    logbook: file.logbook.data?.length,
    minimums: file.minimums.data?.length,
    penalties: file.penalties.data?.length,
  };
  body.innerHTML = `${renderKpis(file)}
    <nav class="rf-tabs" role="tablist">${TABS.map(
      ([key, label, icon], i) =>
        `<button type="button" role="tab" class="${i === 0 ? "is-active" : ""}" aria-selected="${i === 0}" data-rf-tab="${key}">${icon}<span>${label}</span>${counts[key] ? `<em>${counts[key]}</em>` : ""}</button>`,
    ).join("")}</nav>
    <section data-rf-pane="overview">${renderOverview(row, file, true)}</section>
    <section data-rf-pane="comments" hidden>${renderComments(file)}</section>
    <section data-rf-pane="assessments" hidden>${renderAssessments(file)}</section>
    <section data-rf-pane="logbook" hidden>${renderLogbook(file)}</section>
    <section data-rf-pane="minimums" hidden>${file.minimums.error ? unavailable(file.minimums.error) : minimumBars(file.minimums.data || [])}</section>
    <section data-rf-pane="penalties" hidden>${renderPenalties(file)}</section>`;
}

/* ------------------------------------------------------------ intercept */

document.addEventListener(
  "click",
  (event) => {
    const trigger = event.target.closest("[data-directory-resident]");
    if (!trigger || trigger.closest(".rf-dialog")) return;
    if (selectState.on && trigger.closest("#residentDirectoryGrid")) return; // handled by select mode
    const row = window.residentDirectoryRows?.get(String(trigger.dataset.directoryResident));
    if (!row) return; // let app.js handle anything we cannot resolve
    event.preventDefault();
    event.stopImmediatePropagation();
    openResidentFile(row).catch((error) => {
      console.error("Resident file failed", error);
      const body = dialog?.querySelector(".rf-body");
      if (body) body.innerHTML = `<div class="rf-empty">The resident file could not load. ${esc(error?.message || "")}</div>`;
    });
  },
  true,
);

// Update the page subtitle so it matches the new behaviour.
const SUBTITLE_OLD = "Select a resident to open their profile card.";
/* ------------------------------------------- directory grouped by year */

const YEAR_ORDER = ["1", "2", "3", "4", "5", "6", "7"];
const COLLAPSE_KEY = "residentsDirectoryCollapsedV300";
const yearTitle = (year) => (year === "6" ? "Visitor residents" : year === "7" ? "Fellows" : `Year ${year}`);
const canUpgrade = (year) => ["1", "2", "3", "4"].includes(String(year));
const selectState = { on: false, ids: new Set(), confirming: false, busy: false };

const loadCollapsed = () => {
  try { return new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]")); } catch { return new Set(); }
};
const saveCollapsed = (set) => {
  try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...set])); } catch { /* ignore */ }
};
const CHEVRON = '<svg class="rf-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function toast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.style.display = "none"; }, 4000);
}

function buildYearSections(grid) {
  const cards = [...grid.querySelectorAll(".resident-directory-card")];
  grid.querySelectorAll(".rf-year-group").forEach((section) => section.remove());
  const collapsed = loadCollapsed();
  const byYear = new Map();
  cards.forEach((card) => {
    const year = String(card.dataset.directoryYear || "");
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(card);
  });
  const years = [...byYear.keys()].sort((a, b) => {
    const ia = YEAR_ORDER.indexOf(a), ib = YEAR_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const frag = document.createDocumentFragment();
  years.forEach((year) => {
    const list = byYear.get(year).sort((a, b) => (a.title || a.textContent).trim().localeCompare((b.title || b.textContent).trim()));
    const section = document.createElement("section");
    const isCollapsed = collapsed.has(year);
    section.className = `rf-year-group ${yearClass(year)}${isCollapsed ? " is-collapsed" : ""}`;
    section.dataset.rfYear = year;
    section.innerHTML = `<div class="rf-year-head">
        <button type="button" class="rf-year-toggle" data-rf-year-toggle aria-expanded="${!isCollapsed}">${CHEVRON}<span class="rf-year-mark"></span><h3>${esc(yearTitle(year))}</h3><span class="rf-year-count" data-rf-year-count>${list.length}</span></button>
        ${canUpgrade(year) ? `<button type="button" class="rf-year-selectall" data-rf-select-year="${esc(year)}">Select all</button>` : ""}
      </div><div class="rf-year-grid"></div>`;
    const inner = section.querySelector(".rf-year-grid");
    list.forEach((card) => {
      const name = card.querySelector(".resident-directory-copy b");
      if (name && !card.title) card.title = name.textContent;
      if (!card.querySelector(".rf-check-box")) card.insertAdjacentHTML("afterbegin", '<span class="rf-check-box" aria-hidden="true"></span>');
      inner.appendChild(card);
    });
    frag.appendChild(section);
  });
  grid.appendChild(frag);
}

function ensureUpgradeToolbar(grid) {
  if (viewer?.role !== "owner") return;
  const panel = grid.closest(".resident-directory-panel") || grid.parentElement;
  if (panel.querySelector(".rf-upgrade-bar")) return;
  const toolbar = panel.querySelector(".resident-directory-toolbar");
  const bar = document.createElement("div");
  bar.className = "rf-upgrade-bar";
  bar.innerHTML = `<button type="button" class="rf-upgrade-start" data-rf-select-mode>⬆ Upgrade residents to next year</button>
    <div class="rf-upgrade-actions" hidden>
      <span class="rf-upgrade-info" data-rf-selected-label>Select residents (Year 1 to 4)</span>
      <button type="button" class="rf-upgrade-go" data-rf-upgrade disabled>Upgrade</button>
      <button type="button" class="rf-upgrade-cancel" data-rf-select-cancel>Cancel</button>
    </div>`;
  (toolbar || grid).insertAdjacentElement(toolbar ? "afterend" : "beforebegin", bar);
}

function renderSelection() {
  const grid = document.getElementById("residentDirectoryGrid");
  if (!grid) return;
  grid.classList.toggle("rf-selecting", selectState.on);
  grid.querySelectorAll(".resident-directory-card").forEach((card) => {
    const id = String(card.dataset.directoryResident);
    card.classList.toggle("is-selected", selectState.ids.has(id));
    card.classList.toggle("rf-not-upgradable", !canUpgrade(card.dataset.directoryYear));
  });
  const bar = document.querySelector(".rf-upgrade-bar");
  if (!bar) return;
  bar.classList.toggle("is-active", selectState.on);
  bar.querySelector("[data-rf-select-mode]").hidden = selectState.on;
  bar.querySelector(".rf-upgrade-actions").hidden = !selectState.on;
  const n = selectState.ids.size;
  const label = bar.querySelector("[data-rf-selected-label]");
  const go = bar.querySelector("[data-rf-upgrade]");
  label.textContent = n ? `${n} resident${n === 1 ? "" : "s"} selected` : "Tap residents to select them (Year 1 to 4)";
  go.disabled = !n || selectState.busy;
  go.classList.toggle("is-confirm", selectState.confirming);
  go.textContent = selectState.busy ? "Upgrading…" : selectState.confirming ? `Confirm: move ${n} up one year` : `Upgrade ${n || ""} to next year`.replace("  ", " ");
}

function applyYearChange(ids, step) {
  ids.forEach((id) => {
    const row = window.residentDirectoryRows?.get(String(id));
    if (row) row.residency_year = Number(row.residency_year) + step;
    document.querySelectorAll(`.resident-directory-card[data-directory-resident="${CSS.escape(String(id))}"]`).forEach((card) => {
      const year = Number(card.dataset.directoryYear) + step;
      card.dataset.directoryYear = String(year);
      card.className = card.className.replace(/\byear-(\d|visitor|fellow)\b/, yearClass(year));
      const chip = card.querySelector(".year-chip");
      if (chip) { chip.className = `year-chip ${yearClass(year)}`; chip.textContent = `Year ${year}`; }
    });
  });
  const grid = document.getElementById("residentDirectoryGrid");
  if (grid) { buildYearSections(grid); renderSelection(); syncYearGroups(); }
}

async function runUpgrade(ids, step) {
  const { data, error } = await sb.rpc("owner_promote_residents_v300", { p_resident_ids: ids, p_step: step });
  if (error) throw error;
  const moved = (data?.moved_ids || []).map(String);
  applyYearChange(moved, step);
  return { moved, skipped: data?.skipped || 0 };
}

function showUndo(moved) {
  const bar = document.querySelector(".rf-upgrade-bar");
  if (!bar) return;
  bar.querySelector(".rf-upgrade-undo")?.remove();
  const note = document.createElement("div");
  note.className = "rf-upgrade-undo";
  note.innerHTML = `<span>✓ ${moved.length} resident${moved.length === 1 ? "" : "s"} moved up one year.</span><button type="button" data-rf-undo>Undo</button>`;
  note.querySelector("[data-rf-undo]").addEventListener("click", async (event) => {
    event.currentTarget.disabled = true;
    try {
      const { moved: back } = await runUpgrade(moved, -1);
      note.innerHTML = `<span>Undone: ${back.length} resident${back.length === 1 ? "" : "s"} moved back.</span>`;
      setTimeout(() => note.remove(), 4000);
    } catch (error) {
      toast(`Undo failed: ${error.message || error}`);
      event.currentTarget.disabled = false;
    }
  });
  bar.appendChild(note);
}

function exitSelectMode() {
  selectState.on = false;
  selectState.ids.clear();
  selectState.confirming = false;
  renderSelection();
}

document.addEventListener(
  "click",
  async (event) => {
    const grid = document.getElementById("residentDirectoryGrid");
    if (!grid) return;
    const toggle = event.target.closest("[data-rf-year-toggle]");
    if (toggle && grid.contains(toggle)) {
      const section = toggle.closest(".rf-year-group");
      const collapsed = loadCollapsed();
      const now = !section.classList.contains("is-collapsed");
      section.classList.toggle("is-collapsed", now);
      toggle.setAttribute("aria-expanded", String(!now));
      if (now) collapsed.add(section.dataset.rfYear); else collapsed.delete(section.dataset.rfYear);
      saveCollapsed(collapsed);
      return;
    }
    if (event.target.closest("[data-rf-select-mode]")) {
      selectState.on = true;
      selectState.confirming = false;
      document.querySelector(".rf-upgrade-undo")?.remove();
      return renderSelection();
    }
    if (event.target.closest("[data-rf-select-cancel]")) return exitSelectMode();
    const all = event.target.closest("[data-rf-select-year]");
    if (all && grid.contains(all)) {
      if (!selectState.on) selectState.on = true;
      const cards = [...all.closest(".rf-year-group").querySelectorAll(".resident-directory-card:not([hidden])")];
      const ids = cards.map((c) => String(c.dataset.directoryResident));
      const every = ids.every((id) => selectState.ids.has(id));
      ids.forEach((id) => (every ? selectState.ids.delete(id) : selectState.ids.add(id)));
      selectState.confirming = false;
      all.closest(".rf-year-group").classList.remove("is-collapsed");
      return renderSelection();
    }
    const go = event.target.closest("[data-rf-upgrade]");
    if (go) {
      if (!selectState.ids.size || selectState.busy) return;
      if (!selectState.confirming) { selectState.confirming = true; return renderSelection(); }
      selectState.busy = true;
      renderSelection();
      try {
        const { moved, skipped } = await runUpgrade([...selectState.ids], 1);
        exitSelectMode();
        showUndo(moved);
        if (skipped) toast(`${skipped} selected resident${skipped === 1 ? " was" : "s were"} not moved (only Year 1 to 4 can move up).`);
      } catch (error) {
        toast(`Upgrade failed: ${error.message || error}`);
      } finally {
        selectState.busy = false;
        renderSelection();
      }
    }
  },
);

// In select mode a card click selects instead of opening the file.
document.addEventListener(
  "click",
  (event) => {
    if (!selectState.on) return;
    const card = event.target.closest("#residentDirectoryGrid .resident-directory-card");
    if (!card) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!canUpgrade(card.dataset.directoryYear)) return toast("Only Year 1 to 4 residents can move up a year.");
    const id = String(card.dataset.directoryResident);
    if (selectState.ids.has(id)) selectState.ids.delete(id); else selectState.ids.add(id);
    selectState.confirming = false;
    renderSelection();
  },
  true,
);

async function groupDirectoryByYear() {
  const grid = document.getElementById("residentDirectoryGrid");
  if (!grid || grid.dataset.rfGrouped) return;
  if (!grid.querySelector(".resident-directory-card")) return;
  grid.dataset.rfGrouped = "1";
  grid.classList.add("rf-grouped");
  selectState.on = false;
  selectState.ids.clear();
  selectState.confirming = false;
  buildYearSections(grid);
  syncYearGroups();
  await loadViewer();
  if (document.body.contains(grid)) {
    ensureUpgradeToolbar(grid);
    renderSelection();
  }
}

function syncYearGroups() {
  document.querySelectorAll("#residentDirectoryGrid .rf-year-group").forEach((section) => {
    const visible = section.querySelectorAll(".resident-directory-card:not([hidden])").length;
    section.hidden = visible === 0;
    const count = section.querySelector("[data-rf-year-count]");
    if (count) count.textContent = visible;
  });
}

// app.js filters by toggling [hidden] on cards; re-count sections afterwards.
const resync = (event) => {
  if (event.target?.id === "residentDirectorySearch" || event.target?.id === "residentDirectoryYear") queueMicrotask(syncYearGroups);
};
document.addEventListener("input", resync);
document.addEventListener("change", resync);

const content = document.getElementById("content");
if (content) {
  new MutationObserver(() => {
    const p = content.querySelector(":scope > .lead p");
    if (p && p.textContent.includes(SUBTITLE_OLD)) p.textContent = p.textContent.replace(SUBTITLE_OLD, "Select a resident to open their full file.");
    groupDirectoryByYear();
  }).observe(content, { childList: true });
  groupDirectoryByYear();
}

sb.auth.onAuthStateChange?.(() => {
  viewer = null;
});

window.openResidentFileV260 = openResidentFile;
