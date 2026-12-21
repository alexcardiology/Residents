/*
 * Reviews & penalties v280
 * A compact, easier-to-scan layout for the Reviews & penalties workspace
 * (Admin, assessor and resident views). Purely presentational: it decorates
 * the markup app.js already renders and never changes data or the existing
 * tab / filter handlers.
 * - Tabs become one slim pill bar with icons; counts that need action glow.
 * - Review table: quick filter chips (good / bad / pending reconsideration),
 *   one-line filters, long comments clamp to two lines (click to expand).
 * - The "Reset ALL …" danger controls move to the bottom of their panel as a
 *   small danger-zone row instead of a big card at the top.
 */

const svg = (body) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  star: svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  check: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>'),
  scale: svg('<path d="M12 4v16M7 20h10"/><path d="M5 8h14"/><path d="m5 8-2.5 6a3 3 0 0 0 5 0z"/><path d="m19 8-2.5 6a3 3 0 0 0 5 0z"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  sliders: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  pen: svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  flag: svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  refresh: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  send: svg('<path d="m4 12 16-8-6 16-2.5-6.5z"/>'),
  alert: svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
};

const TAB_ICON = {
  "owner-reviews": "star",
  "resident-reviews": "star",
  mine: "star",
  submit: "send",
  "owner-admin-reconsiderations": "refresh",
  "owner-pending-penalties": "check",
  "owner-appeals": "scale",
  appeals: "scale",
  "owner-general-complaints": "chat",
  "resident-complaints": "chat",
  "complaint-actions": "chat",
  assigned: "chat",
  "owner-all-penalties": "list",
  "resident-penalties": "flag",
  penalty: "flag",
  "owner-penalty-config": "sliders",
  "owner-bulk-penalties": "pen",
  "resident-sign-penalty": "pen",
};

// Sections whose count means "something waits for you".
const ATTENTION = new Set([
  "owner-pending-penalties",
  "owner-appeals",
  "owner-general-complaints",
  "owner-admin-reconsiderations",
  "appeals",
  "assigned",
  "complaint-actions",
]);

function decorateTabs(workspace) {
  const tabs = workspace.querySelector(".review-workspace-tabs");
  if (!tabs) return;
  tabs.classList.add("rp280-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.querySelectorAll(".review-workspace-tab").forEach((tab) => {
    const section = tab.dataset.reviewSection || "";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", tab.classList.contains("active") ? "true" : "false");
    const wanted = TAB_ICON[section] || (/complaint/.test(section) ? "chat" : /penalt/.test(section) ? "flag" : "star");
    let ico = tab.querySelector(":scope > .rp280-ico");
    if (!ico || ico.dataset.icon !== wanted) {
      ico?.remove();
      ico = document.createElement("span");
      ico.className = "rp280-ico";
      ico.dataset.icon = wanted;
      ico.innerHTML = ICONS[wanted];
      tab.prepend(ico);
    }
    const small = tab.querySelector("small");
    const count = parseInt((small?.textContent || "").trim(), 10);
    const hot = ATTENTION.has(section) && count > 0;
    tab.classList.toggle("rp280-hot", hot || /\baction\b/.test(small?.textContent || ""));
    if (small && !/^\d/.test((small.textContent || "").trim())) small.classList.add("rp280-word");
  });
}

/* --------------------------------------------------------- danger zone */

function moveDangerControls(workspace) {
  workspace.querySelectorAll(".review-workspace-panel > .admin-record-toolbar:not(.rp280-danger)").forEach((bar) => {
    bar.classList.add("rp280-danger");
    const icon = document.createElement("span");
    icon.className = "rp280-danger-ico";
    icon.innerHTML = ICONS.alert;
    bar.prepend(icon);
    bar.parentElement.append(bar);
  });
}

/* ------------------------------------------------------------ reviews */

function chip(label, count, filters, tone) {
  return `<button type="button" class="rp280-chip ${tone || ""}" data-rp280-chip='${JSON.stringify(filters)}'><b>${count}</b><span>${label}</span></button>`;
}

function decorateReviewCard(card) {
  if (card.dataset.rp280) return;
  card.dataset.rp280 = "1";
  const rows = [...card.querySelectorAll(".review-data-row")];
  const good = rows.filter((r) => r.dataset.reviewTone === "positive").length;
  const bad = rows.filter((r) => r.dataset.reviewTone === "negative").length;
  const pending = rows.filter((r) => r.dataset.reviewReconsideration === "requested").length;
  const behavioural = rows.filter((r) => r.dataset.reviewDomain === "behavioural").length;

  const filters = card.querySelector(".review-table-filters");
  if (filters && rows.length) {
    const bar = document.createElement("div");
    bar.className = "rp280-chips";
    bar.innerHTML =
      chip("All", rows.length, {}, "is-on") +
      chip("Good", good, { tone: "positive" }, "good") +
      chip("Bad", bad, { tone: "negative" }, "bad") +
      (pending ? chip("Awaiting reconsideration", pending, { reconsideration: "requested" }, "warn") : "") +
      (behavioural ? chip("Behavioural", behavioural, { domain: "behavioural" }, "purple") : "");
    filters.before(bar);
  }

  // Long comments: two lines, click to read in full.
  rows.forEach((row) => {
    const cell = row.querySelector(".review-table-comment");
    if (!cell) return;
    if ((cell.textContent || "").trim().length > 110 && !cell.querySelector(".rp280-text")) {
      const text = document.createElement("div");
      text.className = "rp280-text";
      while (cell.firstChild) text.append(cell.firstChild);
      cell.append(text);
      cell.classList.add("rp280-clamp");
      cell.title = "Click to show the full review";
    }
    // Phone cards show domain · category · date · place on one meta line.
    if (!row.querySelector(".rp280-meta")) {
      const pick = (label) => row.querySelector(`td[data-label="${label}"]`);
      const meta = document.createElement("td");
      meta.className = "rp280-meta";
      meta.setAttribute("aria-hidden", "true");
      const domain = pick("Domain")?.querySelector(".tag");
      if (domain) meta.append(domain.cloneNode(true));
      ["Category", "Date", "Place"].forEach((label) => {
        const text = (pick(label)?.textContent || "").trim();
        if (text && text !== "—") {
          const span = document.createElement("span");
          span.textContent = text;
          meta.append(span);
        }
      });
      (pick("Review") || row.lastElementChild)?.before(meta);
    }
    const tone = row.dataset.reviewTone;
    row.classList.add(tone === "negative" ? "rp280-bad" : "rp280-good");
  });
}

function applyChip(button) {
  const card = button.closest(".review-table-card");
  if (!card) return;
  let wanted = {};
  try { wanted = JSON.parse(button.dataset.rp280Chip || "{}"); } catch (_) {}
  ["tone", "reconsideration", "domain", "category", "resident"].forEach((key) => {
    const el = card.querySelector(`select[data-review-filter="${key}"]`);
    if (!el) return;
    const value = wanted[key] || "";
    if (el.value !== value) el.value = value;
  });
  const search = card.querySelector('[data-review-filter="search"]');
  if (search && !Object.keys(wanted).length) search.value = "";
  const trigger = card.querySelector("select[data-review-filter]") || search;
  trigger?.dispatchEvent(new Event("change", { bubbles: true }));
  trigger?.dispatchEvent(new Event("input", { bubbles: true }));
  card.querySelectorAll(".rp280-chip").forEach((c) => c.classList.toggle("is-on", c === button));
}

function syncChipsFromFilters(card) {
  if (!card) return;
  const val = (k) => card.querySelector(`select[data-review-filter="${k}"]`)?.value || "";
  const search = card.querySelector('[data-review-filter="search"]')?.value || "";
  const state = { tone: val("tone"), reconsideration: val("reconsideration"), domain: val("domain"), category: val("category"), resident: val("resident") };
  card.querySelectorAll(".rp280-chip").forEach((c) => {
    let w = {};
    try { w = JSON.parse(c.dataset.rp280Chip || "{}"); } catch (_) {}
    const same = !search && Object.keys(state).every((k) => (w[k] || "") === state[k]);
    c.classList.toggle("is-on", same);
  });
}

/* --------------------------------------------------------------- boot */

function decorate() {
  const content = document.querySelector("#content");
  if (!content) return;
  const workspace = content.querySelector(".review-workspace");
  content.classList.toggle("rp280-page", Boolean(workspace));
  if (!workspace) return;
  workspace.classList.add("rp280");
  decorateTabs(workspace);
  moveDangerControls(workspace);
  workspace.querySelectorAll(".review-table-card").forEach(decorateReviewCard);
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    decorate();
  });
}

document.addEventListener("click", (event) => {
  const chipButton = event.target.closest?.(".rp280-chip");
  if (chipButton) {
    applyChip(chipButton);
    return;
  }
  const clamp = event.target.closest?.(".review-table-comment.rp280-clamp");
  if (clamp && !window.getSelection()?.toString()) {
    clamp.classList.toggle("rp280-open");
    return;
  }
  if (event.target.closest?.("[data-review-section]")) setTimeout(schedule, 0);
});

document.addEventListener("change", (event) => {
  if (event.target.matches?.("[data-review-filter]")) syncChipsFromFilters(event.target.closest(".review-table-card"));
});
document.addEventListener("input", (event) => {
  if (event.target.matches?.('[data-review-filter="search"]')) syncChipsFromFilters(event.target.closest(".review-table-card"));
});

function boot() {
  const content = document.querySelector("#content");
  if (!content) return setTimeout(boot, 200);
  new MutationObserver(schedule).observe(content, { childList: true, subtree: true });
  decorate();
}

boot();
