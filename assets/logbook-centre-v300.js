/*
 * Logbook centre v300 (Admin)
 * Replaces the long stack of tiles, notes and the separate access-control card
 * with four compact, clearly labelled sections that fit on one screen:
 *   1. Daily work        – resident logbooks, requests, overdue requests
 *   2. Standards & audit – minimums, audit hierarchy, academic ranks, fairness audit
 *   3. Prior experience  – resident access switch + status tracker
 *   4. Maintenance       – message cleanup
 * Presentation only: every row keeps the original entry point (data-go routes,
 * .audit-hierarchy-tile, data-open-assessor-ranks) and the existing feature-gate
 * switch is moved into section 3, so no data or handler changes.
 */

const ROUTE = "owner-logbook-center";
const PRIOR_GATE = '[data-feature-admin-control="prior_experience_logbook"]';

const svg = (body) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'),
  inbox: svg('<path d="M4 13h4l1.5 3h5L16 13h4"/><path d="M5.5 5h13L20 13v6H4v-6z"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  scale: svg('<path d="M12 4v16M7 20h10"/><path d="M5 8h14"/><path d="m5 8-2.5 6a3 3 0 0 0 5 0z"/><path d="m19 8-2.5 6a3 3 0 0 0 5 0z"/>'),
  target: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>'),
  tree: svg('<rect x="9" y="3" width="6" height="5" rx="1.2"/><rect x="3" y="16" width="6" height="5" rx="1.2"/><rect x="15" y="16" width="6" height="5" rx="1.2"/><path d="M12 8v4M6 16v-2h12v2"/>'),
  rank: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
  history: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>'),
  broom: svg('<path d="M14 4 9.5 11"/><path d="M6 12h8l2 8H4z"/><path d="M8 16v4M12 16v4"/>'),
  day: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  shield: svg('<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>'),
  wrench: svg('<path d="M14.5 5.5a4 4 0 0 0 4.9 5L20 11l-9 9-3-3 9-9 .5-.6a4 4 0 0 0-3-1.9z"/>'),
  chevron: svg('<path d="m9 6 6 6-6 6"/>'),
};

const row = ({ icon, title, desc, attrs = "", cls = "", tag = "" }) =>
  `<button type="button" class="lbc-row ${cls}" ${attrs}>
    <span class="lbc-ico">${icon}</span>
    <span class="lbc-copy"><b>${title}</b><small>${desc}</small></span>
    ${tag ? `<span class="lbc-tag">${tag}</span>` : ""}
    <span class="lbc-chev">${ICON.chevron}</span>
  </button>`;

const section = (key, icon, title, sub, body) =>
  `<section class="lbc-sec lbc-sec-${key}" id="lbc-${key}" aria-labelledby="lbc-${key}-h">
    <header class="lbc-sec-head"><span class="lbc-sec-ico">${icon}</span><div><h3 id="lbc-${key}-h">${title}</h3><p>${sub}</p></div></header>
    <div class="lbc-rows">${body}</div>
  </section>`;

function markup() {
  const PRIOR = section("prior", ICON.history, "Prior experience", "Retrospective logbook: two senior verifiers, then the audit hierarchy.",
        `<div class="lbc-gate" data-lbc-gate-slot></div>` +
        row({ icon: ICON.history, title: "Prior experience status", desc: "Draft, senior review, faculty and professor audit, verified", attrs: 'data-go="owner-prior-experience-status"' }));
  return `<div class="lbc300" data-lbc300>
    <nav class="lbc-jump" aria-label="Logbook centre sections">
      <a href="#lbc-daily" data-lbc-jump="daily">${ICON.day}Daily work</a>
      <a href="#lbc-standards" data-lbc-jump="standards">${ICON.shield}Standards &amp; audit</a>
      <a href="#lbc-prior" data-lbc-jump="prior">${ICON.history}Prior experience</a>
      <a href="#lbc-maint" data-lbc-jump="maint">${ICON.wrench}Maintenance</a>
    </nav>
    <div class="lbc-grid">
      <div class="lbc-col">
      ${section("daily", ICON.day, "Daily work", "Resident logbooks and the approvals waiting on faculty.",
        row({ icon: ICON.book, title: "Resident logbooks", desc: "Review, export or reset any resident's logbook", attrs: 'data-go="logbook"' }) +
        row({ icon: ICON.inbox, title: "Logbook requests", desc: "Senior, faculty and professor audit requests", attrs: 'data-go="logbook-requests" data-lbc-requests' }) +
        row({ icon: ICON.clock, title: "Pending requests", desc: "Unanswered approvals and overdue follow-up", attrs: 'data-go="owner-pending-requests"', cls: "warn", tag: "48h" }))}
      ${PRIOR}
      </div>
      <div class="lbc-col">
      ${section("standards", ICON.shield, "Standards &amp; audit", "Targets, who audits what, and fairness checks.",
        row({ icon: ICON.target, title: "Minimum requirements", desc: "Yearly targets per intervention and mode", attrs: 'data-go="owner-logbook-requirements"' }) +
        row({ icon: ICON.tree, title: "Audit hierarchy", desc: "Professors and lecturers for each of the 4 fields", cls: "audit-hierarchy-tile" }) +
        row({ icon: ICON.rank, title: "Assessor academic ranks", desc: "Professor to Fellow, sets hierarchy eligibility", attrs: "data-open-assessor-ranks" }) +
        row({ icon: ICON.scale, title: "Intervention audit", desc: "Compare exposure, trials and outcomes by year", attrs: 'data-go="owner-intervention-audit"' }))}
      ${section("maint", ICON.wrench, "Maintenance", "Housekeeping that never changes resident evidence.",
        row({ icon: ICON.broom, title: "Message cleanup", desc: "Clear message copies only", attrs: 'data-go="message-cleanup"' }))}
      </div>
    </div>
  </div>`;
}

const route = () => String(location.hash || "").replace(/^#/, "").split(":")[0];
const onPage = () => route() === ROUTE
  && String(document.querySelector("#title")?.textContent || "").trim() === "Logbook centre";

function syncRequestsCount(root) {
  const target = root.querySelector("[data-lbc-requests]");
  if (!target) return;
  const badge = document.querySelector('#nav [data-sb-badge="logbook-requests"]');
  const count = badge && !badge.hidden ? Number(badge.dataset.count || 0) : 0;
  let tag = target.querySelector(".lbc-tag");
  if (!count) { tag?.remove(); return; }
  const text = `${count > 99 ? "99+" : count} new`;
  if (!tag) {
    tag = document.createElement("span");
    tag.className = "lbc-tag new";
    target.querySelector(".lbc-chev")?.before(tag);
  }
  if (tag.textContent !== text) tag.textContent = text;
}

let busy = false;
function mount() {
  if (busy || !onPage()) return;
  const content = document.querySelector("#content");
  if (!content) return;
  // Wait until app.js has drawn the page (its tiles or the v120 sections).
  const old = content.querySelector(".hub-grid, .admin-logbook-unified");
  let root = content.querySelector("[data-lbc300]");
  if (!root && !old) return;
  busy = true;
  try {
    if (!root) {
      const lead = content.querySelector(":scope > .lead");
      const wrap = document.createElement("div");
      wrap.innerHTML = markup();
      root = wrap.firstElementChild;
      if (lead) lead.after(root); else content.append(root);
      const p = lead?.querySelector("p");
      if (p) p.textContent = "Everything about resident logbooks, in four sections.";
    }
    content.querySelectorAll(".hub-grid, .admin-logbook-unified, .admin-logbook-workflow-note").forEach((n) => n.remove());
    content.classList.add("lbc300-page");
    const gate = content.querySelector(PRIOR_GATE);
    const slot = root.querySelector("[data-lbc-gate-slot]");
    if (gate && slot && gate.parentElement !== slot) slot.append(gate);
    syncRequestsCount(root);
  } finally {
    busy = false;
  }
}

document.addEventListener("click", (event) => {
  const link = event.target instanceof Element && event.target.closest("[data-lbc-jump]");
  if (!link) return;
  event.preventDefault();
  const sec = document.getElementById(`lbc-${link.dataset.lbcJump}`);
  if (!sec) return;
  sec.scrollIntoView({ behavior: "smooth", block: "start" });
  sec.classList.remove("lbc-flash");
  void sec.offsetWidth;
  sec.classList.add("lbc-flash");
});

let queued = false;
const schedule = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; mount(); });
};
new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener("hashchange", schedule);
schedule();
