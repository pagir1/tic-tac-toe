// Home: tabs (Home, Games, Visit Nepal, Leaderboard) with the bottom nav and the phone
// back button, the greeting/streak, quick-play chips, game cards with crowns, the
// Leaderboard tab, and the background. Data comes from window.NG (online.js); popups
// from window.NGUI (account.js). The photo slider and Visit Nepal tiles are in slider.js.
// Relies on WIN_LINES from script.js and MR_STORAGE_KEY from momo.js.
//
// Every game is opened through ONE function: openGame(id, el, opts). Cards, chips,
// Continue and deep links (#bagh-chal, #tic-tac-toe, #momo-rush) all go through it.

const views = [...document.querySelectorAll(".view")];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const docEl = document.documentElement;

const TABS = ["home", "games", "visit-nepal", "leaderboard"];
const LIVE_GAMES = ["bagh-chal", "tic-tac-toe"];
const GAME_INFO = {
  "tic-tac-toe": { name: "Tic Tac Toe", sub: "Beat the computer", cls: "t-ttt", icon: "❌" },
  "bagh-chal": { name: "Bagh Chal", sub: "Tigers vs goats", cls: "t-bagh", icon: "🐅" },
  "momo-rush": { name: "Momo Rush", sub: "Fold fast, serve hot", cls: "t-momo", icon: "🥟" },
};
const $ = (id) => document.getElementById(id);
const pts = (n) => `${Number(n || 0).toLocaleString()} pts`;

// ---------- Games tab: the same cards as Home (copied once, before wiring) ----------
(function buildGamesTab() {
  const list = $("ng-games-tab-list");
  const home = $("home");
  if (!list) return;
  for (const sel of [".ng-games", ".sports-card", ".ng-soon"]) {
    const node = home.querySelector(sel);
    if (node) list.append(node.cloneNode(true));
  }
  list.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
})();

// ---------- low-end devices: no blur, no moving glows (same rule as the game overlays) ----------
(function detectLowEnd() {
  const lowMem = navigator.deviceMemory && navigator.deviceMemory <= 2;
  const fewCores = navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;
  const noTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
  if (lowMem || fewCores || noTransparency) docEl.classList.add("no-blur");
})();
document.addEventListener("visibilitychange", () => docEl.classList.toggle("bg-paused", document.hidden));

// ---------- screens and history ----------
// History entries carry a small state so the phone back button does the right thing:
//   { ngTab: true }      a tab opened from Home      -> back = Home
//   { ngFrom: "<tab>" }  a game opened from a tab    -> back = that tab
// Back on Home leaves the site (browser default).

let currentView = null;
let pendingGame = null;  // set by openGame just before it changes the hash
let wantCredits = false; // "Photo credits" link: open the list once Visit Nepal shows

function viewFor(id) {
  const el = $(id);
  return el && el.classList.contains("view") ? el : $("home");
}

function showView(id) {
  const target = viewFor(id);
  if (target === currentView) return;
  currentView = target;
  for (const v of views) v.hidden = v !== target;
  target.classList.remove("entering");
  void target.offsetWidth; // restart the entrance animation
  target.classList.add("entering");
  window.scrollTo(0, 0);

  const isTab = TABS.includes(target.id);
  const shellGame = Boolean(window.GameShell?.has(target.id)); // Bagh Chal, Tic Tac Toe: setup -> play flow
  docEl.classList.toggle("on-home", isTab); // on any tab: gradient background + bottom nav
  if (!shellGame) window.GameShell?.leave();
  setThemeColor(isTab);
  renderNav(target.id);

  if (isTab) {
    renderHome();
    if (target.id === "home" || target.id === "leaderboard") NG.refresh(); // fresh scores
    if (target.id === "visit-nepal" && wantCredits) {
      wantCredits = false;
      $("ng-credits").open = true;
      setTimeout(() => $("ng-credits").scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" }), 50);
    }
  } else if (GAME_INFO[target.id]) {
    NGUI.Activity.openedGame(target.id);
  }
  if (shellGame) GameShell.enter(target.id); // always lands on the game's SETUP screen
}

// Phone status bar / installed-app title bar: top colour of the tab gradient, the game screen's colour in games
const themeMeta = $("theme-color");
function setThemeColor(onTab) {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  themeMeta.content = onTab ? "#160f33" : dark ? "#111318" : "#f4f5f7";
}

function currentId() {
  const id = location.hash.slice(1) || "home";
  return viewFor(id).id;
}

function route() {
  const id = currentId();
  if (GAME_INFO[id] && pendingGame !== id) {
    // deep link, reload or forward button straight into a game
    openGame(id, null, { deepLink: true });
    return;
  }
  pendingGame = null;
  showView(id);
}
window.addEventListener("hashchange", route);

/**
 * The single hook for opening a game (cards, quick chips, Continue, deep links).
 * Bagh Chal and Tic Tac Toe land on their SETUP screen (game-shell.js, entered from
 * showView) with the last choices preselected; Momo Rush opens its start popup as before.
 *   id:   "bagh-chal" | "tic-tac-toe" | "momo-rush"
 *   el:   the tapped element (gets a loading look while a saved sign-in is restored)
 *   opts: { deepLink: true } when the URL already points at the game
 */
function openGame(id, el = null, { deepLink = false } = {}) {
  if (!GAME_INFO[id]) return;
  if (deepLink) { showView(id); return; } // as before: deep links open without the name popup
  NGUI.withName(() => {
    const from = currentView && TABS.includes(currentView.id) ? currentView.id : "home";
    pendingGame = id;
    location.hash = id;
    history.replaceState({ ngFrom: from }, "", `#${id}`);
  }, el);
}

// "‹ Games" / "Back to games" inside a game: back to the tab it was opened from
function goHome() {
  if (history.state?.ngFrom) history.back();
  else location.replace("#home");
}
document.querySelectorAll(".game-view .back").forEach((btn) => btn.addEventListener("click", goHome));
// Pause "Exit to home", results "Home": always the Home tab. Under a game opened from another
// tab sits that tab's entry, and Home is always right under a tab entry (see goTab), so
// go back two steps; from Home it's one step.
function goHomeTab() {
  const from = history.state?.ngFrom;
  if (from === "home") history.back();
  else if (from && TABS.includes(from)) history.go(-2);
  else location.replace("#home");
}
if (window.GameShell) {
  GameShell.goHome = goHome;       // setup "← Back": the screen the game was opened from
  GameShell.goHomeTab = goHomeTab;
}

function goTab(tab) {
  const cur = currentView?.id;
  if (tab === cur) {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    return;
  }
  if (tab === "home") {
    if (history.state?.ngTab) history.back();
    else location.replace("#home");
    return;
  }
  // Home -> tab adds one entry; tab -> tab replaces it, so back always lands on Home
  if (cur === "home") location.hash = tab;
  else location.replace(`#${tab}`);
  history.replaceState({ ngTab: true }, "", `#${tab}`);
}

// ---------- bottom nav ----------
const navLinks = [...document.querySelectorAll(".ng-nav [data-tab]")];
navLinks.forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  goTab(a.dataset.tab);
}));
function renderNav(id) {
  for (const a of navLinks) {
    if (a.dataset.tab === id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
// hide the nav while the on-screen keyboard is up (name / email / code inputs)
document.addEventListener("focusin", (e) => {
  if (e.target.matches?.("input:not([type=radio]):not([type=checkbox]), textarea")) docEl.classList.add("kb-open");
});
document.addEventListener("focusout", () => docEl.classList.remove("kb-open"));

// ---------- cards, chips, links ----------
document.querySelectorAll(".ng-card[data-game]").forEach((card) =>
  card.addEventListener("click", () => openGame(card.dataset.game, card)));
document.querySelectorAll(".ng-chip[data-open]").forEach((chip) =>
  chip.addEventListener("click", () => openGame(chip.dataset.open, chip)));
$("ng-chip-continue").addEventListener("click", (e) => {
  const last = NGUI.Activity.lastGame();
  if (GAME_INFO[last]) openGame(last, e.currentTarget);
});

document.querySelectorAll(".ng-soon-card").forEach((tile) => {
  tile.addEventListener("click", () => {
    try { navigator.vibrate?.(10); } catch { /* not allowed */ }
    NGUI.toast(`${tile.dataset.name} is coming soon. Try Bagh Chal!`);
  });
});

$("ng-visit-card").addEventListener("click", () => goTab("visit-nepal"));
document.querySelectorAll("[data-credits]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  wantCredits = true;
  goTab("visit-nepal");
}));

// ---------- header, banner, greeting, streak ----------
document.querySelectorAll("[data-profile]").forEach((b) => b.addEventListener("click", () => NGUI.openProfile()));
$("ng-banner-link").addEventListener("click", () => NGUI.openSignIn());
$("ng-banner-close").addEventListener("click", () => {
  NGUI.hideBannerToday();
  $("ng-banner").hidden = true;
});

function renderPlayer() {
  const name = NG.displayName();
  document.querySelectorAll(".ng-avatar-letter").forEach((s) => (s.textContent = NGUI.initial(name)));
  document.querySelectorAll("[data-profile]").forEach((b) =>
    b.setAttribute("aria-label", name ? `Your profile: ${name}` : "Your profile"));
  if (NG.restoring()) {
    // signed in on this device, name still on its way: a soft placeholder, not "Namaste!"
    $("ng-hello-pre").textContent = "Namaste, ";
    $("ng-hello-name").innerHTML = '<span class="skel"></span>';
  } else {
    $("ng-hello-pre").textContent = name ? "Namaste, " : "Namaste";
    $("ng-hello-name").textContent = name;
  }

  const days = NG.guestDaysLeft();
  $("ng-banner").hidden = !days || NGUI.bannerHiddenToday();
  if (days) $("ng-banner-days").textContent = NGUI.plural(days, "day");

  const streak = NGUI.Activity.streak();
  $("ng-streak").hidden = streak < 1;
  $("ng-streak-text").textContent = NGUI.plural(streak, "day");

  const info = GAME_INFO[NGUI.Activity.lastGame()];
  $("ng-chip-continue").hidden = !info;
  if (info) $("ng-chip-continue-name").textContent = info.name;

  let mr = { best: 0 };
  try { mr = { ...mr, ...JSON.parse(localStorage.getItem(MR_STORAGE_KEY)) }; } catch { /* n/a */ }
  document.querySelectorAll(".ng-momo-best").forEach((s) =>
    (s.textContent = mr.best ? `🏆 Your best: ${mr.best}` : "🏆 Set your first best score"));
}

// ---------- game cards, Leaderboard tab ----------

function setText(el, text, cls) {
  el.textContent = text;
  if (cls !== undefined) el.className = cls;
}

function scoreState() {
  return NG.snapshot && NG.snapshotState !== "offline" ? "ready" : NG.snapshotState;
}

function renderCards(state, snap) {
  for (const game of LIVE_GAMES) {
    const g = snap?.games?.[game] || {};
    document.querySelectorAll(`.ng-card[data-board="${game}"]`).forEach((card) => {
      const crown = card.querySelector(".ng-crown");
      const you = card.querySelector(".ng-you");
      const nudge = card.querySelector(".ng-nudge");
      you.hidden = nudge.hidden = true;
      crown.className = "ng-crown";
      if (state === "loading") { crown.innerHTML = '<span class="skel"></span>'; return; }
      if (state === "offline") { setText(crown, "Scores offline", "ng-crown muted"); return; }
      if (!g.champion) { setText(crown, "No champion yet. Be the first! 👑", "ng-crown empty"); return; }
      crown.textContent = "";
      const nm = document.createElement("span");
      nm.className = "ng-crown-name";
      nm.textContent = `👑 ${g.champion.name}`;
      const pt = document.createElement("span");
      pt.className = "ng-crown-pts";
      pt.textContent = ` · ${pts(g.champion.points)}`;
      crown.append(nm, pt);
      if (!NG.displayName()) return;
      you.hidden = nudge.hidden = false;
      const mine = g.me?.points || 0;
      setText(you, g.me ? `You: ${pts(mine)} · #${g.me.rank}` : "You: 0 pts");
      if (g.champion.is_me) setText(nudge, "You're the champion! 👑", "ng-nudge champ");
      else setText(nudge, `${pts(g.champion.points - mine + 1)} to take the crown 👑`, "ng-nudge");
    });
  }
}

let lbFilter = "all";
document.querySelectorAll('#ng-lb-filter input').forEach((r) => r.addEventListener("change", () => {
  lbFilter = r.value;
  renderLeaderboard(scoreState(), NG.snapshot);
}));

function renderLeaderboard(state, snap) {
  const filterBox = $("ng-lb-filter");
  filterBox.disabled = state === "offline";
  const champs = $("ng-champs");
  const meCard = $("ng-me-card");
  const section = $("ng-lb-section");
  const note = $("ng-lb-note");
  champs.innerHTML = "";
  meCard.hidden = true;
  note.hidden = true;
  section.hidden = false;

  if (state === "loading" || state === "offline") {
    renderBoard(state, snap);
    return;
  }

  // champions: one row per live game (All), or just the chosen game
  const games = lbFilter === "all" ? LIVE_GAMES : [lbFilter];
  for (const game of games) {
    const g = snap?.games?.[game] || {};
    const li = document.createElement("li");
    li.className = `ng-champ ${GAME_INFO[game].cls}`;
    const label = document.createElement("span");
    label.className = "ng-champ-game";
    label.textContent = `👑 ${GAME_INFO[game].name}`;
    const who = document.createElement("span");
    who.className = "ng-champ-who";
    if (g.champion) {
      const b = document.createElement("b");
      b.textContent = g.champion.is_me ? `${g.champion.name} (you!)` : g.champion.name;
      who.append(b, document.createTextNode(` · ${pts(g.champion.points)}`));
    } else {
      who.textContent = "No champion yet. Be the first!";
      who.classList.add("empty");
    }
    li.append(label, who);
    champs.appendChild(li);
  }

  // "You: X pts · #rank" (hidden for a guest without a name)
  if (NG.displayName()) {
    meCard.hidden = false;
    if (lbFilter === "all") {
      meCard.textContent = snap?.me ? `You: ${pts(snap.me.points)} · #${snap.me.rank} overall` : "You: 0 pts this week";
    } else {
      const me = snap?.games?.[lbFilter]?.me;
      const name = GAME_INFO[lbFilter].name;
      meCard.textContent = me ? `You: ${pts(me.points)} · #${me.rank} in ${name}` : `You: 0 pts in ${name}`;
    }
  }

  if (lbFilter === "all") {
    renderBoard(state, snap);
  } else {
    // only champion + you exist per game (home_snapshot has no per-game list)
    section.hidden = true;
    note.hidden = false;
    note.textContent = `Weekly totals for every player are under "All games".`;
  }
}

function renderBoard(state, snap) {
  const board = $("ng-board");
  board.dataset.state = state;
  board.innerHTML = "";
  if (state === "loading") {
    for (let i = 0; i < 3; i++) board.insertAdjacentHTML("beforeend", '<li class="ng-row skel-row"><span class="skel"></span></li>');
    return;
  }
  if (state === "offline") { board.innerHTML = '<li class="ng-row empty">Scores offline</li>'; return; }
  const rows = snap.top || [];
  if (!rows.length) { board.innerHTML = '<li class="ng-row empty">No scores yet this week. Be the first!</li>'; return; }
  rows.forEach((r) => board.appendChild(row(r.rank, r.name, r.points, r.is_me)));
  if (snap.me && !rows.some((r) => r.is_me)) {
    const gap = document.createElement("li");
    gap.className = "ng-row-gap";
    gap.setAttribute("aria-hidden", "true");
    gap.textContent = "⋯";
    board.appendChild(gap);
    board.appendChild(row(snap.me.rank, NG.displayName() || "You", snap.me.points, true));
  }
}

function row(rank, name, points, isMe) {
  const li = document.createElement("li");
  li.className = `ng-row${isMe ? " me" : ""}`;
  const medal = ["🥇", "🥈", "🥉"][rank - 1];
  const r = document.createElement("span");
  r.className = medal ? "ng-rank medal" : "ng-rank";
  r.textContent = medal || rank;
  r.setAttribute("aria-label", `Rank ${rank}`);
  const who = document.createElement("span");
  who.className = "ng-who";
  const n = document.createElement("b");
  n.textContent = name;
  who.appendChild(n);
  if (isMe) {
    const s = document.createElement("small");
    s.textContent = "You";
    who.appendChild(s);
  }
  const p = document.createElement("span");
  p.className = "ng-pts";
  p.textContent = Number(points).toLocaleString();
  li.append(r, who, p);
  return li;
}

function renderHome() {
  renderPlayer();
  const state = scoreState();
  renderCards(state, NG.snapshot);
  renderLeaderboard(state, NG.snapshot);
}

NG.onChange(() => { if (currentView && TABS.includes(currentView.id)) renderHome(); });

// ---------- self-playing mini board (every copy of the TTT card plays the same game) ----------

const miniBoards = [...document.querySelectorAll(".mini-board")].map((b) => [...b.querySelectorAll("i")]);
const setMini = (i, text, cls) => miniBoards.forEach((cells) => {
  if (text !== undefined) cells[i].textContent = text;
  if (cls !== undefined) cells[i].className = cls;
});
const addMini = (i, cls) => miniBoards.forEach((cells) => cells[i].classList.add(cls));

function miniWinner(b) {
  for (const line of WIN_LINES) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return line;
  }
  return null;
}

function playMiniGame() {
  const b = Array(9).fill(null);
  for (let i = 0; i < 9; i++) setMini(i, "", "");
  let turn = "X";

  const step = () => {
    const free = b.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    // prefer a winning move or a block, else random, so demo games look smart
    const pick = smartPick(b, turn, free);
    b[pick] = turn;
    setMini(pick, turn, "on");

    const line = miniWinner(b);
    if (line || free.length === 1) {
      if (line) line.forEach((i) => addMini(i, "won"));
      setTimeout(playMiniGame, 2200);
      return;
    }
    turn = turn === "X" ? "O" : "X";
    setTimeout(step, 650);
  };
  setTimeout(step, 600);
}

function smartPick(b, turn, free) {
  const other = turn === "X" ? "O" : "X";
  for (const who of [turn, other]) {
    for (const i of free) {
      b[i] = who;
      const hit = miniWinner(b);
      b[i] = null;
      if (hit) return i;
    }
  }
  return free[Math.floor(Math.random() * free.length)];
}

function showStaticMiniBoard() {
  const demo = ["X", "", "O", "", "X", "", "O", "", "X"];
  demo.forEach((t, i) => setMini(i, t));
  [0, 4, 8].forEach((i) => addMini(i, "won"));
}

if (reduceMotion) showStaticMiniBoard();
else playMiniGame();

// ---------- start ----------
// Landing straight on a tab or game (shared link, reload): put Home underneath it in
// the history, so the phone's back button goes to Home instead of leaving the site.
(function start() {
  const id = currentId();
  if (id !== "home" && (TABS.includes(id) || GAME_INFO[id]) && !history.state) {
    const base = location.pathname + location.search;
    history.replaceState(null, "", `${base}#home`);
    history.pushState(TABS.includes(id) ? { ngTab: true } : { ngFrom: "home" }, "", `${base}#${id}`);
  }
  route();
})();
