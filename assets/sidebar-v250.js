import { sb } from "./supabase.js";

/*
 * Sidebar v250
 * - Line icons, a sliding active marker, a collapsible icon rail and a soft
 *   page transition for the portal navigation.
 * - "New" badges for Inbox and Logbook requests: the yellow badge counts only
 *   items that arrived since you last opened that page, refreshes on its own
 *   while the portal is open, and clears as soon as you open the page.
 */

const COLLAPSE_KEY = "residentsSidebarCollapsedV250";
const SEEN_PREFIX = "residentsNavSeenV250:";
const POLL_MS = 90 * 1000;
const FOCUS_REFRESH_MIN_MS = 20 * 1000;
const MAX_SEEN = 3000;

/* ------------------------------------------------------------------ icons */

const svg = (body) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>'),
  account: svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17c.6-1.8 1.9-2.8 3.5-2.8s2.9 1 3.5 2.8"/><path d="M15 10h3.5M15 13.5h3.5"/>'),
  book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7.5h8M8 11h5"/>'),
  clipboard: svg('<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2.8h6V4"/><path d="m9 13 2 2 4-4.5"/>'),
  star: svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  pen: svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  notebook: svg('<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M5 7H3M5 12H3M5 17H3"/><path d="M9.5 8h6M9.5 12h6M9.5 16h3"/>'),
  requests: svg('<path d="M4 13.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5.5"/><path d="M4 13.5 6.6 5.3A2 2 0 0 1 8.5 4h7a2 2 0 0 1 1.9 1.3l2.6 8.2"/><path d="M4 13.5h4.5l1.2 2.5h4.6l1.2-2.5H20"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17.5h2"/>'),
  layers: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/>'),
  logout: svg('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16.5 5.5 12 10 7.5"/><path d="M5.5 12H15"/>'),
  dot: svg('<circle cx="12" cy="12" r="3"/>'),
  collapse: svg('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M9.5 4v16"/><path d="m15.5 10-2 2 2 2"/>'),
  expand: svg('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M9.5 4v16"/><path d="m13.5 10 2 2-2 2"/>'),
};

const ROUTE_ICON = {
  dashboard: "home",
  "resident-directory": "users",
  users: "account",
  curriculum: "book",
  chapters: "book",
  assessments: "clipboard",
  "owner-assessment-center": "clipboard",
  reviews: "star",
  "reviews-penalties": "star",
  "write-review": "pen",
  logbook: "notebook",
  "owner-logbook-center": "notebook",
  "logbook-requests": "requests",
  inbox: "mail",
  "owner-tools": "grid",
  "duty-bot": "chat",
};

function iconFor(button) {
  const route = button.dataset.go;
  if (route && ROUTE_ICON[route]) return ROUTE_ICON[route];
  if (button.matches("[data-resident-schedule-link],[data-admin-schedule-link],.schedule-nav-link")) return "calendar";
  if (button.matches(".audit-hierarchy-nav")) return "layers";
  if (button.matches(".admin-push-nav,[data-admin-push-nav],[data-admin-push-lazy]")) return "bell";
  const text = (button.textContent || "").toLowerCase();
  if (/schedule|meeting/.test(text)) return "calendar";
  if (/push|notification/.test(text)) return "bell";
  if (/audit|hierarchy/.test(text)) return "layers";
  return "dot";
}

const EMOJI_ONLY = /^[\p{Extended_Pictographic}\uFE0F\u200D\s]+$/u;

function labelOf(button) {
  const clone = button.cloneNode(true);
  clone.querySelectorAll(".sb-ico,.sb-badge,.nav-badge,.duty-new-mark,[data-sb-emoji]").forEach((n) => n.remove());
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
}

/* ------------------------------------------------------------- decoration */

let nav = null;
let marker = null;
let decorating = false;

function decorateButton(button) {
  // Hide decorative emoji spans that other modules put in front of labels.
  [...button.children].forEach((child) => {
    if (child.tagName === "SPAN" && !child.classList.contains("sb-ico") && !child.dataset.sbEmoji && EMOJI_ONLY.test(child.textContent || "") && (child.textContent || "").trim()) {
      child.dataset.sbEmoji = "1";
    }
  });

  const isDutyBot = button.dataset.go === "duty-bot";
  const wanted = iconFor(button);
  let ico = button.querySelector(":scope > .sb-ico");
  // Older schedule modules used to write the label into the first <span>,
  // which is our icon. Move any such text back out and restore the icon.
  if (ico && !ico.querySelector("svg")) {
    const stray = (ico.textContent || "").trim();
    ico.remove();
    ico = null;
    if (stray && !labelOf(button)) button.append(document.createTextNode(stray));
  }
  if (!isDutyBot && (!ico || ico.dataset.icon !== wanted)) {
    ico?.remove();
    ico = document.createElement("span");
    ico.className = "sb-ico";
    ico.dataset.icon = wanted;
    ico.innerHTML = ICONS[wanted];
    button.prepend(ico);
  }

  const label = labelOf(button);
  if (label && button.dataset.sbLabel !== label) button.dataset.sbLabel = label;
  if (label && button.getAttribute("title") !== label && collapsed()) button.setAttribute("title", label);
  if (!collapsed() && button.dataset.sbTitled && button.getAttribute("title")) button.removeAttribute("title");
  if (collapsed()) button.dataset.sbTitled = "1";

  const route = badgeRouteOf(button);
  if (route && !button.querySelector(":scope > .sb-badge")) {
    const badge = document.createElement("span");
    badge.className = "sb-badge";
    badge.dataset.sbBadge = route;
    badge.hidden = true;
    button.append(badge);
    paintBadge(route);
  }
}

function decorateAll() {
  if (decorating || !nav) return;
  decorating = true;
  try {
    nav.querySelectorAll(":scope > button, :scope > a").forEach(decorateButton);
    ensureMarker();
    decorateChrome();
    moveMarker();
  } finally {
    // Let the observer callbacks caused by our own edits settle first.
    queueMicrotask(() => { decorating = false; });
  }
}

function decorateChrome() {
  const aside = document.querySelector(".shell > aside");
  if (!aside) return;
  aside.classList.add("sb-v250");

  const brand = aside.querySelector(".brand");
  if (brand && !aside.querySelector(".sb-collapse")) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "sb-collapse";
    toggle.addEventListener("click", () => setCollapsed(!collapsed()));
    brand.after(toggle);
    paintToggle();
  }

  const logout = aside.querySelector("#logout");
  if (logout && !logout.querySelector(".sb-ico")) {
    const text = (logout.textContent || "Log out").replace(/^[^A-Za-z]+/, "").trim() || "Log out";
    logout.innerHTML = `<span class="sb-ico">${ICONS.logout}</span><span class="sb-text">${text}</span>`;
    logout.dataset.sbLabel = text;
  }
}

function ensureMarker() {
  if (!nav) return;
  if (!marker || !marker.isConnected) {
    marker = document.createElement("i");
    marker.className = "sb-marker";
    marker.setAttribute("aria-hidden", "true");
    nav.prepend(marker);
  }
}

function activeButton() {
  if (!nav) return null;
  return nav.querySelector(":scope > button.active, :scope > button[aria-current='page']");
}

function moveMarker() {
  if (!marker || !nav) return;
  const button = activeButton();
  if (!button || button.offsetParent === null) {
    marker.style.opacity = "0";
    return;
  }
  marker.style.opacity = "1";
  marker.style.transform = `translateY(${button.offsetTop}px)`;
  marker.style.height = `${button.offsetHeight}px`;
}

/* --------------------------------------------------------------- collapse */

const mobile = () => window.matchMedia("(max-width: 850px)").matches;

function collapsed() {
  return document.documentElement.classList.contains("sb-collapsed");
}

function paintToggle() {
  const toggle = document.querySelector(".sb-collapse");
  if (!toggle) return;
  const isCollapsed = collapsed();
  toggle.innerHTML = isCollapsed ? ICONS.expand : ICONS.collapse;
  toggle.setAttribute("aria-label", isCollapsed ? "Expand sidebar" : "Collapse sidebar");
  toggle.title = isCollapsed ? "Expand sidebar  [" : "Collapse sidebar  [";
  toggle.setAttribute("aria-expanded", String(!isCollapsed));
}

function setCollapsed(value, persist = true) {
  document.documentElement.classList.toggle("sb-collapsed", Boolean(value) && !mobile());
  if (persist) {
    try { localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0"); } catch (_) {}
  }
  paintToggle();
  nav?.querySelectorAll(":scope > button").forEach((button) => {
    if (collapsed() && button.dataset.sbLabel) {
      button.setAttribute("title", button.dataset.sbLabel);
      button.dataset.sbTitled = "1";
    } else if (button.dataset.sbTitled) {
      button.removeAttribute("title");
      delete button.dataset.sbTitled;
    }
  });
  setTimeout(moveMarker, 260);
}

function restoreCollapsed() {
  let stored = false;
  try { stored = localStorage.getItem(COLLAPSE_KEY) === "1"; } catch (_) {}
  setCollapsed(stored, false);
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "[" || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
  if (mobile()) return;
  setCollapsed(!collapsed());
});

window.matchMedia("(max-width: 850px)").addEventListener?.("change", restoreCollapsed);

/* -------------------------------------------------------- page transition */

function currentRoute() {
  return (location.hash.slice(1).split(":")[0] || "dashboard").split("?")[0];
}

// Animate the page in once its real content arrives (not the "Loading…" placeholder).
let transitionPending = false;
let transitionTimer = 0;
let contentObserved = null;

function animateContent(content) {
  content.classList.remove("sb-enter");
  void content.offsetWidth;
  content.classList.add("sb-enter");
}

function watchContent() {
  const content = document.querySelector("#content");
  if (!content || content === contentObserved) return content;
  contentObserved = content;
  content.addEventListener("animationend", () => content.classList.remove("sb-enter"));
  new MutationObserver(() => {
    if (!transitionPending) return;
    const text = (content.textContent || "").trim();
    if (!text || /^Loading/.test(text)) return;
    transitionPending = false;
    clearTimeout(transitionTimer);
    animateContent(content);
  }).observe(content, { childList: true });
  return content;
}

function playPageTransition() {
  const content = watchContent();
  if (!content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  transitionPending = true;
  clearTimeout(transitionTimer);
  transitionTimer = setTimeout(() => { transitionPending = false; }, 4000);
}

/* ------------------------------------------------------------ new badges */

const BADGE_ROUTES = ["inbox", "logbook-requests"];
const state = {
  profile: null,
  keys: { inbox: null, "logbook-requests": null },
  groups: { inbox: null, "logbook-requests": null },
  counts: { inbox: 0, "logbook-requests": 0 },
  lastFetch: 0,
  busy: false,
};

function badgeRouteOf(button) {
  const route = button.dataset.go;
  return BADGE_ROUTES.includes(route) ? route : null;
}

function seenKey(route) {
  return `${SEEN_PREFIX}${state.profile?.id || "anon"}:${route}`;
}

function readSeen(route) {
  try {
    const raw = JSON.parse(localStorage.getItem(seenKey(route)) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch (_) {
    return new Set();
  }
}

function writeSeen(route, set) {
  try {
    localStorage.setItem(seenKey(route), JSON.stringify([...set].slice(-MAX_SEEN)));
  } catch (_) {}
}

function viewing(route) {
  return currentRoute() === route && document.visibilityState === "visible";
}

// keys: Map<itemKey, groupKey>. The badge counts groups (e.g. a conversation)
// that contain at least one item you have not seen yet.
function computeCount(route) {
  const keys = state.keys[route];
  if (!keys) return 0;
  const seen = readSeen(route);
  if (viewing(route)) {
    let changed = false;
    keys.forEach((_, key) => { if (!seen.has(key)) { seen.add(key); changed = true; } });
    if (changed) {
      // Keep only keys that still exist so the store never grows without bound.
      writeSeen(route, new Set([...seen].filter((key) => keys.has(key))));
    }
    return 0;
  }
  const groups = new Set();
  keys.forEach((group, key) => { if (!seen.has(key)) groups.add(group); });
  return groups.size;
}

function paintBadge(route) {
  const count = state.counts[route] || 0;
  document.querySelectorAll(`#nav [data-sb-badge="${route}"]`).forEach((badge) => {
    const previous = Number(badge.dataset.count || 0);
    badge.dataset.count = String(count);
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.hidden = count === 0;
    badge.closest("button")?.setAttribute("data-sb-has-new", count ? "1" : "0");
    if (count > previous) {
      badge.classList.remove("sb-pop");
      void badge.offsetWidth;
      badge.classList.add("sb-pop");
    }
  });
}

function recount() {
  BADGE_ROUTES.forEach((route) => {
    state.counts[route] = computeCount(route);
    paintBadge(route);
  });
}

const rows = (result) => (Array.isArray(result?.data) ? result.data : []);

async function fetchInbox() {
  const [messagesResult, actionsResult] = await Promise.all([
    sb.rpc("get_private_messages", { p_box: "inbox" }),
    sb.rpc("get_my_review_message_actions_v1051"),
  ]);
  if (messagesResult.error) throw messagesResult.error;
  const reviewByMessage = new Map(rows(actionsResult).map((row) => [String(row.message_id), String(row.review_id)]));
  const keys = new Map();
  rows(messagesResult).forEach((message) => {
    if (message.is_read) return;
    const reviewId = reviewByMessage.get(String(message.id));
    keys.set(`m:${message.id}`, reviewId ? `review:${reviewId}` : `message:${message.id}`);
  });
  return keys;
}

async function fetchLogbookRequests(profile) {
  const juniorResident = profile.role === "resident" && Number(profile.residency_year) === 1;
  const [logbookResult, reconsiderationResult, priorResult, minimumResult, hiddenResult] = await Promise.all([
    sb.rpc("get_logbook_messages", { p_view: juniorResident ? "updates" : "received" }),
    sb.rpc("get_my_logbook_reconsiderations_v1044"),
    sb.rpc("get_prior_experience_review_queue_v1069"),
    profile.role === "assessor"
      ? sb.rpc("get_my_logbook_requirement_review_queue_v1084")
      : Promise.resolve({ data: [], error: null }),
    sb.rpc("get_hidden_logbook_message_ids"),
  ]);
  if (logbookResult.error) throw logbookResult.error;

  const hidden = new Set(rows(hiddenResult).map((row) => String(row.message_id)));
  const keys = new Map();
  const add = (key) => keys.set(key, key);

  rows(logbookResult)
    .filter((message) => !hidden.has(String(message.id)))
    .filter((message) => (juniorResident ? !message.is_read : !message.logbook_action_taken))
    .forEach((message) => add(`lb:${message.id}`));

  rows(reconsiderationResult)
    .filter((row) => String(row.reviewer_id) === String(profile.id) && String(row.status) === "requested")
    .forEach((row) => add(`rc:${row.id}`));

  rows(priorResult)
    .filter((row) => {
      if (!("review_status" in row)) return true;
      const status = String(row.review_status || "").toLowerCase();
      const reconsideration = String(row.reconsideration_status || "").toLowerCase();
      return status === "pending" || reconsideration === "requested";
    })
    .forEach((row) => add(`pe:${row.review_kind}:${row.review_id}:${row.reconsideration_id || ""}:${row.reconsideration_status || row.review_status || ""}`));

  rows(minimumResult).forEach((row) => {
    const id = row?.id ?? row?.submission_id ?? row?.request_id ?? JSON.stringify(row);
    add(`mr:${id}`);
  });
  return keys;
}

async function refreshBadges(force = false) {
  if (state.busy || !state.profile) return;
  if (!force && Date.now() - state.lastFetch < 2500) return;
  state.busy = true;
  try {
    const hasRoute = (route) => Boolean(document.querySelector(`#nav [data-go="${route}"]`));
    const jobs = [];
    if (hasRoute("inbox")) jobs.push(fetchInbox().then((keys) => { state.keys.inbox = keys; }));
    if (hasRoute("logbook-requests")) {
      jobs.push(fetchLogbookRequests(state.profile).then((keys) => { state.keys["logbook-requests"] = keys; }));
    }
    await Promise.allSettled(jobs);
    state.lastFetch = Date.now();
    recount();
  } catch (error) {
    console.debug("Sidebar badges unavailable", error);
  } finally {
    state.busy = false;
  }
}

async function loadProfile() {
  try {
    const { data } = await sb.auth.getSession();
    const uid = data?.session?.user?.id;
    if (!uid) return null;
    const { data: profile } = await sb.from("profiles").select("id,role,residency_year").eq("id", uid).maybeSingle();
    return profile || null;
  } catch (_) {
    return null;
  }
}

/* ------------------------------------------------------------------ wiring */

function attachNav() {
  const found = document.querySelector("#nav");
  if (!found || found === nav) return Boolean(found);
  nav = found;
  new MutationObserver((mutations) => {
    if (decorating) return;
    const relevant = mutations.filter((m) => m.target !== marker);
    if (!relevant.length) return;
    const structural = relevant.some((m) => m.type === "childList" || m.type === "characterData");
    if (structural) decorateAll();
    else moveMarker();
  }).observe(nav, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-current", "hidden"] });
  decorateAll();
  return true;
}

function onRouteChange() {
  playPageTransition();
  requestAnimationFrame(moveMarker);
  // Opening a badge page clears it at once, using what we already know,
  // then re-checks the server so the count stays honest.
  recount();
  if (Date.now() - state.lastFetch > FOCUS_REFRESH_MIN_MS) void refreshBadges();
}

window.addEventListener("hashchange", onRouteChange);
window.addEventListener("resize", () => requestAnimationFrame(moveMarker));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  recount();
  if (Date.now() - state.lastFetch > FOCUS_REFRESH_MIN_MS) void refreshBadges();
});

// When other parts of the portal update their own counters (after you reply,
// approve or delete something), take that as a cue to re-check.
let legacyTimer = 0;
new MutationObserver((mutations) => {
  if (!mutations.some((m) => m.target?.nodeType === 1 && m.target.matches?.("[data-inbox-badge],[data-logbook-badge]")
    || m.target?.parentElement?.matches?.("[data-inbox-badge],[data-logbook-badge]"))) return;
  clearTimeout(legacyTimer);
  legacyTimer = setTimeout(() => void refreshBadges(), 1200);
}).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });

restoreCollapsed();
document.documentElement.classList.add("sb-ready");

const boot = setInterval(() => {
  if (attachNav() && document.querySelector("#nav > button")) {
    clearInterval(boot);
    decorateAll();
  }
}, 120);
setTimeout(() => clearInterval(boot), 30000);

state.profile = await loadProfile();
if (state.profile) {
  // Give app.js a moment to render the navigation first.
  setTimeout(() => void refreshBadges(true), 600);
  setInterval(() => {
    if (document.visibilityState === "visible") void refreshBadges();
  }, POLL_MS);
}
