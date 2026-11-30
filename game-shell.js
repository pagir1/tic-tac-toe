// GameShell: the shared setup -> play (full screen) -> pause -> results flow
// (docs/design-spec.md, section 4). A game keeps its own rules, AI and scoring and
// registers a small config; the shell builds the setup sheet, top bar, pause menu,
// results screen and confirm dialog around the game's own board.
//
//   const shell = GameShell.register({
//     id: "bagh-chal",              // id of the game's <section class="view">
//     title: "Bagh Chal", icon: "🐅",
//     bg: "bagh", theme: "#1f0f22",  // body[data-bg] palette + status bar colour
//     modes:      [{ value: "cpu", label: "🤖 vs Computer" }, { value: "pvp", label: "👥 2 Players" }],
//     sides:      { label: "Play as", options: [{ value, icon, name, sub }] },        // optional
//     difficulty: { label: "Difficulty", options: [{ value, label }], note: { value, text } }, // optional
//     getSetup(),                   // -> { mode, side?, difficulty? } last saved choices
//     start(setup, { fresh }),      // apply choices and begin a fresh game (fresh = from setup)
//     pause(), resume(),            // stop / restart the computer's timer
//     inProgress(),                 // at least one move made and not over
//     isOver(),                     // game finished (result about to show)
//     turnEl,                       // the game's turn line, shown in the top bar
//     underEl,                      // optional row under the board (e.g. Undo)
//     scoreEl,                      // optional compact series score, shown in Pause
//     extras: [{ id, label, confirm: { title, body, ok }, onClick }],  // more Pause actions
//     helpEl,                       // a .modal with the rules ("How to play")
//     resultId,                     // id given to the points container (window.ngReportResult)
//   });
//   shell.setStatus(html)           // top-bar status ("Round 2", "Goats left: 12/20 · …")
//   shell.showResults({ outcome: "win"|"loss"|"draw", cpu, title, icon, reason })
//   shell.confirm({ title, body, ok, cancel }) -> Promise<boolean>
//
// home.js calls GameShell.enter(id) when the game's view is shown and
// GameShell.leave() when it is hidden, and sets GameShell.goHome.

(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const docEl = document.documentElement;
  const shells = new Map();
  let active = null;      // shell of the game view on screen
  let playEntry = false;  // our extra history entry (pushed on PLAY) is on top
  let popWaiter = null;   // callback for a history.back() we started ourselves

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not allowed */ } };
  const later = (fn, ms) => (reduceMotion ? fn() : setTimeout(fn, ms));

  // ---------- history: one extra entry while playing, so phone back opens Pause ----------

  function pushPlay() {
    if (playEntry) return;
    history.pushState({ ...(history.state || {}), ngPlay: true }, "", location.href);
    playEntry = true;
  }
  function dropPlay(then) {
    if (!playEntry) { then(); return; }
    playEntry = false;
    popWaiter = then;
    history.back();
    setTimeout(() => { if (popWaiter === then) { popWaiter = null; then(); } }, 600); // safety net
  }
  window.addEventListener("popstate", () => {
    if (popWaiter) { const f = popWaiter; popWaiter = null; f(); return; }
    if (active) active.onBack();
  });

  // ---------- real fullscreen (Android Chrome only; iPhone and the installed app skip it) ----------

  function requestFullscreen() {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (!/Android/i.test(navigator.userAgent) || standalone || document.fullscreenElement) return;
    try { docEl.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {}); } catch { /* ignore */ }
  }
  function exitFullscreen() {
    try { if (document.fullscreenElement) document.exitFullscreen?.()?.catch(() => {}); } catch { /* ignore */ }
  }

  // ---------- slow devices: if the blurred screen keeps rendering slowly, use the solid scrim ----------
  // Measured after the panel's entrance animation has settled, over 12 frames; only
  // switches when most of them are slow (> 50ms), never because of one heavy frame.

  let blurChecks = 0;
  function checkBlurSpeed() {
    if (blurChecks >= 2 || docEl.classList.contains("no-blur")) return;
    blurChecks++;
    setTimeout(() => {
      if (!active || active.phase === "playing" || active.phase === "idle") { blurChecks--; return; }
      let last = 0;
      let slow = 0;
      let n = 0;
      const tick = (t) => {
        if (t - last > 50) slow++;
        last = t;
        if (++n < 12) { requestAnimationFrame(tick); return; }
        if (slow >= 8) docEl.classList.add("no-blur");
      };
      requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
    }, 600);
  }

  // a history.back() whose popstate we swallow (closing How to play by its button)
  function silentBack() {
    const noop = () => {};
    popWaiter = noop;
    history.back();
    setTimeout(() => { if (popWaiter === noop) popWaiter = null; }, 600);
  }

  // keep Tab inside the open dialog
  const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function trapTab(e, layer) {
    const stops = [...layer.querySelectorAll(FOCUSABLE)]
      .filter((el) => el.getClientRects().length && !(el.type === "radio" && !el.checked));
    if (!stops.length) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    const inside = layer.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
  }

  // ---------- markup helpers ----------

  function seg(name, legend, options) {
    return `<fieldset class="gs-seg"><legend class="sr-only">${esc(legend)}</legend>${options.map((o) =>
      `<label><input type="radio" name="${name}" value="${esc(o.value)}"><span>${esc(o.label)}</span></label>`).join("")}</fieldset>`;
  }
  function cards(name, legend, options) {
    return `<fieldset class="gs-cards"><legend class="sr-only">${esc(legend)}</legend>${options.map((o) =>
      `<label class="gs-choice"><input type="radio" name="${name}" value="${esc(o.value)}">` +
      `<span class="gs-choice-box"><span class="gs-choice-ic" aria-hidden="true">${esc(o.icon)}</span>` +
      `<span class="gs-choice-name">${esc(o.name)}</span><span class="gs-choice-sub">${esc(o.sub)}</span>` +
      `<span class="gs-check" aria-hidden="true">✓</span></span></label>`).join("")}</fieldset>`;
  }

  function register(cfg) {
    const s = createShell(cfg);
    shells.set(cfg.id, s);
    return s.api;
  }

  function createShell(cfg) {
    const view = document.getElementById(cfg.id);
    const stage = view.querySelector(".gs-stage");
    const uid = `gs-${cfg.id}`;
    let phase = "idle";
    let draft = {};       // choices on the setup sheet (applied only on PLAY)
    let lastSetup = null; // choices of the game being played
    let confirmResolve = null;
    let helpOpen = false;

    view.classList.add("gs-view");
    view.dataset.phase = "idle";

    // top bar: status + turn line on the left, pause on the right
    const bar = document.createElement("div");
    bar.className = "gs-bar";
    bar.innerHTML = `<div class="gs-bar-text"><p class="gs-status"></p></div>
      <button class="gs-pause" type="button" aria-label="Pause"><span aria-hidden="true"></span></button>`;
    const statusEl = bar.querySelector(".gs-status");
    if (cfg.turnEl) { cfg.turnEl.classList.add("gs-turn"); bar.firstElementChild.appendChild(cfg.turnEl); }
    stage.prepend(bar);
    if (cfg.underEl) { cfg.underEl.classList.add("gs-under"); stage.appendChild(cfg.underEl); }

    const scrim = document.createElement("div");
    scrim.className = "gs-scrim";
    scrim.setAttribute("aria-hidden", "true");

    // ----- setup sheet -----
    const setup = document.createElement("div");
    setup.className = "gs-layer gs-setup";
    setup.hidden = true;
    setup.setAttribute("role", "dialog");
    setup.setAttribute("aria-modal", "true");
    setup.setAttribute("aria-labelledby", `${uid}-title`);
    setup.innerHTML = `
      <div class="gs-sheet">
        <div class="gs-sheet-body">
          <div class="gs-head">
            <span class="gs-icon" aria-hidden="true">${esc(cfg.icon)}</span>
            <h2 class="gs-title" id="${uid}-title">${esc(cfg.title)}</h2>
            <p class="gs-crown"></p>
            <p class="gs-you" hidden></p>
          </div>
          <div class="gs-opts">
            ${seg(`${uid}-mode`, "Mode", cfg.modes)}
            ${cfg.sides ? `<div class="gs-group gs-cpu-only"><p class="gs-label">${esc(cfg.sides.label)}</p>${cards(`${uid}-side`, cfg.sides.label, cfg.sides.options)}</div>` : ""}
            ${cfg.difficulty ? `<div class="gs-group gs-cpu-only"><p class="gs-label">${esc(cfg.difficulty.label)}</p>${seg(`${uid}-diff`, cfg.difficulty.label, cfg.difficulty.options)}
              ${cfg.difficulty.note ? `<p class="gs-note" hidden>${esc(cfg.difficulty.note.text)}</p>` : ""}</div>` : ""}
            <p class="gs-pass gs-pvp-only">👥 Pass the phone between turns</p>
          </div>
        </div>
        <div class="gs-sheet-foot">
          <button class="gs-primary" type="button" data-act="play">Play</button>
          ${cfg.helpEl ? '<button class="gs-outline" type="button" data-act="help">How to play</button>' : ""}
          <button class="gs-text" type="button" data-act="back">← Back</button>
        </div>
      </div>`;
    const crownEl = setup.querySelector(".gs-crown");
    const youEl = setup.querySelector(".gs-you");
    const noteEl = setup.querySelector(".gs-note");

    // ----- pause menu -----
    const pause = document.createElement("div");
    pause.className = "gs-layer gs-pausemenu";
    pause.hidden = true;
    pause.setAttribute("role", "dialog");
    pause.setAttribute("aria-modal", "true");
    pause.setAttribute("aria-labelledby", `${uid}-paused`);
    pause.innerHTML = `
      <div class="gs-card">
        <h2 class="gs-card-title" id="${uid}-paused">Paused</h2>
        <button class="gs-primary" type="button" data-act="resume">Resume</button>
        <button class="gs-outline" type="button" data-act="restart">Restart</button>
        <button class="gs-outline" type="button" data-act="setup">Change setup</button>
        ${(cfg.extras || []).map((x, i) => `<button class="gs-outline" type="button" data-extra="${i}"${x.id ? ` id="${esc(x.id)}"` : ""}>${esc(x.label)}</button>`).join("")}
        <button class="gs-text" type="button" data-act="exit">Exit to home</button>
      </div>`;
    if (cfg.scoreEl) { cfg.scoreEl.classList.add("gs-scoreline"); cfg.scoreEl.hidden = false; pause.firstElementChild.appendChild(cfg.scoreEl); }

    // ----- results -----
    const results = document.createElement("div");
    results.className = "gs-layer gs-results";
    results.hidden = true;
    results.setAttribute("role", "dialog");
    results.setAttribute("aria-modal", "true");
    results.setAttribute("aria-labelledby", `${uid}-res-label`);
    results.innerHTML = `
      <div class="gs-res">
        <div class="gs-res-body"><div class="gs-res-inner">
          <p class="gs-res-icon" aria-hidden="true"></p>
          <h2 class="gs-res-label" id="${uid}-res-label"></h2>
          <p class="gs-res-reason"></p>
          <div class="ng-result gs-points" id="${esc(cfg.resultId)}" hidden></div>
        </div></div>
        <div class="gs-res-foot">
          <button class="gs-primary" type="button" data-act="again">Play again</button>
          <div class="gs-share-slot"></div>
          <button class="gs-outline" type="button" data-act="setup">Change setup</button>
          <button class="gs-text" type="button" data-act="home">Home</button>
        </div>
      </div>`;
    const resIcon = results.querySelector(".gs-res-icon");
    const resLabel = results.querySelector(".gs-res-label");
    const resReason = results.querySelector(".gs-res-reason");
    const points = results.querySelector(".gs-points");
    const shareSlot = results.querySelector(".gs-share-slot");

    // ----- confirm -----
    const confirmEl = document.createElement("div");
    confirmEl.className = "gs-layer gs-confirm";
    confirmEl.hidden = true;
    confirmEl.setAttribute("role", "alertdialog");
    confirmEl.setAttribute("aria-modal", "true");
    confirmEl.setAttribute("aria-labelledby", `${uid}-cf-title`);
    confirmEl.setAttribute("aria-describedby", `${uid}-cf-body`);
    confirmEl.innerHTML = `
      <div class="gs-card gs-card-sm">
        <h2 class="gs-card-title" id="${uid}-cf-title"></h2>
        <p class="gs-cf-body" id="${uid}-cf-body"></p>
        <button class="gs-primary" type="button" data-cf="no"></button>
        <button class="gs-outline gs-danger" type="button" data-cf="yes"></button>
      </div>`;

    view.append(scrim, setup, pause, results, confirmEl);

    // ---------- phases ----------

    function setPhase(p) {
      phase = p;
      view.dataset.phase = p;
      docEl.classList.toggle("gs-playing", p === "playing");
      pause.hidden = p !== "paused";
      results.hidden = p !== "results";
      if (p !== "setup") setup.hidden = true;
      stage.inert = p !== "playing";
      if (p !== "results") delete document.body.dataset.win;
      if (p !== "idle" && p !== "playing") checkBlurSpeed();
    }

    // ----- setup -----
    function syncSetup() {
      const set = (name, v) => setup.querySelectorAll(`input[name="${name}"]`).forEach((i) => (i.checked = i.value === v));
      set(`${uid}-mode`, draft.mode);
      if (cfg.sides) set(`${uid}-side`, draft.side);
      if (cfg.difficulty) set(`${uid}-diff`, draft.difficulty);
      setup.dataset.mode = draft.mode;
      if (noteEl) noteEl.hidden = !(draft.mode === "cpu" && draft.difficulty === cfg.difficulty.note.value);
    }
    setup.addEventListener("change", (e) => {
      const n = e.target.name;
      if (n === `${uid}-mode`) draft.mode = e.target.value;
      else if (n === `${uid}-side`) draft.side = e.target.value;
      else if (n === `${uid}-diff`) draft.difficulty = e.target.value;
      buzz(8);
      syncSetup();
    });

    function renderCrown() {
      const NG = window.NG;
      const state = !NG ? "offline" : NG.snapshot && NG.snapshotState !== "offline" ? "ready" : NG.snapshotState;
      const g = NG?.snapshot?.games?.[cfg.id] || {};
      crownEl.className = "gs-crown";
      youEl.hidden = true;
      if (state === "loading") { crownEl.innerHTML = '<span class="skel"></span>'; return; }
      if (state === "offline") { crownEl.textContent = "Scores offline · You can still play"; crownEl.classList.add("muted"); return; }
      const pts = (n) => `${Number(n || 0).toLocaleString()} pts`;
      crownEl.textContent = g.champion ? `👑 ${g.champion.name} · ${pts(g.champion.points)}` : "👑 No champion yet. Be the first!";
      if (!NG.displayName()) return;
      youEl.hidden = false;
      youEl.textContent = g.me ? `You: ${pts(g.me.points)} · #${g.me.rank} in ${cfg.title}` : "You: 0 pts";
    }
    window.NG?.onChange?.(() => { if (phase === "setup") renderCrown(); });

    function showSetup() {
      cfg.pause?.();
      shareSlot.replaceChildren();
      draft = { ...cfg.getSetup() };
      syncSetup();
      renderCrown();
      setup.classList.remove("gs-out");
      setup.hidden = false;
      setPhase("setup");
      setup.querySelector('[data-act="play"]').focus({ preventScroll: true });
    }

    function play() {
      buzz(12);
      requestFullscreen();
      lastSetup = { ...draft };
      shareSlot.replaceChildren();
      cfg.start({ ...lastSetup }, { fresh: true });
      pushPlay();
      // panel fades + slides down while the board un-blurs and zooms in (CSS), then it's gone
      setup.classList.add("gs-out");
      const panel = stage.querySelector(".gs-boardpanel");
      const before = panel?.getBoundingClientRect();
      setPhase("playing");
      if (panel && !reduceMotion) {
        const dy = before.top - panel.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) {
          panel.style.transition = "none";
          panel.style.transform = `translateY(${dy}px)`;
          void panel.offsetWidth;
          panel.style.transition = "transform 0.3s cubic-bezier(.4,0,.2,1)";
          panel.style.transform = "";
          setTimeout(() => (panel.style.transition = ""), 320);
        }
      }
      setup.hidden = false;
      later(() => { if (phase === "playing") setup.hidden = true; setup.classList.remove("gs-out"); }, 300);
      bar.querySelector(".gs-pause").focus({ preventScroll: true });
    }

    // ----- pause -----
    function openPause() {
      if (phase !== "playing" || cfg.isOver?.()) return;
      cfg.pause?.();
      setPhase("paused");
      pause.querySelector('[data-act="resume"]').focus({ preventScroll: true });
    }
    function resume() {
      if (phase !== "paused") return;
      setPhase("playing");
      cfg.resume?.();
      bar.querySelector(".gs-pause").focus({ preventScroll: true });
    }

    const LEAVE = { title: "Leave this game?", body: "Progress will be lost.", ok: "Leave", cancel: "Keep playing" };
    async function guarded(fn) {
      if (cfg.inProgress?.() && !(await confirm(LEAVE))) return;
      fn();
    }
    function restart() {
      shareSlot.replaceChildren();
      cfg.start({ ...lastSetup }, { fresh: false });
      setPhase("playing");
      bar.querySelector(".gs-pause").focus({ preventScroll: true });
    }
    const changeSetup = () => dropPlay(showSetup);
    const toHomeTab = () => (GameShell.goHomeTab || GameShell.goHome)?.();
    const exitHome = () => dropPlay(toHomeTab);

    // ----- confirm -----
    function confirm({ title, body = "", ok = "Leave", cancel = "Keep playing" }) {
      if (confirmResolve) confirmResolve(false);
      confirmEl.querySelector(".gs-card-title").textContent = title;
      const b = confirmEl.querySelector(".gs-cf-body");
      b.textContent = body;
      b.hidden = !body;
      confirmEl.querySelector('[data-cf="no"]').textContent = cancel;
      confirmEl.querySelector('[data-cf="yes"]').textContent = ok;
      const back = document.activeElement;
      confirmEl.hidden = false;
      for (const l of [setup, pause, results]) l.inert = true;
      confirmEl.querySelector('[data-cf="no"]').focus({ preventScroll: true });
      return new Promise((res) => {
        confirmResolve = (v) => {
          confirmResolve = null;
          confirmEl.hidden = true;
          for (const l of [setup, pause, results]) l.inert = false;
          if (!v && back && document.contains(back)) back.focus?.({ preventScroll: true });
          res(v);
        };
      });
    }
    confirmEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cf]");
      if (b) confirmResolve?.(b.dataset.cf === "yes");
      else if (e.target === confirmEl) confirmResolve?.(false);
    });

    // ----- results -----
    function showResults({ outcome, cpu = true, title, icon, reason = "" }) {
      cfg.pause?.();
      const label = title || { win: "You won", loss: "Computer wins", draw: "Draw" }[outcome];
      resIcon.textContent = icon || { win: "🏆", loss: "🤖", draw: "🤝" }[outcome];
      resIcon.className = `gs-res-icon ${cpu && outcome === "win" ? "gold" : ""}`;
      resLabel.textContent = label;
      results.classList.toggle("gs-res-pvp", !cpu);
      results.classList.toggle("gs-res-win", cpu && outcome === "win");
      resReason.textContent = reason;
      resReason.hidden = !reason;
      if (!cpu) { points.replaceChildren(); points.hidden = true; shareSlot.replaceChildren(); }
      buzz(outcome === "win" ? [30, 60, 30] : 20);
      setPhase("results");
      if (cpu && outcome === "win") document.body.dataset.win = "";
      countUp();
      results.querySelector('[data-act="again"]').focus({ preventScroll: true });
      results.querySelector(".gs-res").scrollTop = 0;
    }

    // Points block (filled by account.js): count the number up, and move
    // "Challenge a friend" under PLAY AGAIN so the buttons keep their order.
    function countUp() {
      const el = points.querySelector(".ng-result-pts:not(.zero)");
      if (!el || el.dataset.gsCounted || phase !== "results" || points.classList.contains("gs-unsaved")) return;
      el.dataset.gsCounted = "1";
      const m = /\+(\d+)/.exec(el.textContent);
      if (!m || reduceMotion) return;
      const target = Number(m[1]);
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 600);
        const v = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (el.isConnected) el.textContent = `+${v} pts`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    // When saving failed (daily limit, offline, too soon...) account.js marks the status
    // line .warn / .muted: hide "+N pts" so it never looks like the points were saved.
    function markUnsaved() {
      points.classList.toggle("gs-unsaved", Boolean(points.querySelector(".ng-result-status.warn, .ng-result-status.muted")));
    }
    new MutationObserver(() => {
      const share = points.querySelector(".ng-share");
      if (share) shareSlot.replaceChildren(share);
      markUnsaved();
      countUp();
    }).observe(points, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

    // ---------- wiring ----------

    bar.querySelector(".gs-pause").addEventListener("click", openPause);
    setup.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "play") play();
      else if (act === "help") openHelp();
      else if (act === "back") GameShell.goHome?.();
    });
    pause.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act], [data-extra]");
      if (!b) { if (e.target === pause) resume(); return; }
      if (b.dataset.extra !== undefined) {
        const x = cfg.extras[Number(b.dataset.extra)];
        (async () => {
          if (x.confirm && !(await confirm(x.confirm))) return;
          setPhase("playing");
          x.onClick();
        })();
        return;
      }
      const act = b.dataset.act;
      if (act === "resume") resume();
      else if (act === "restart") guarded(restart);
      else if (act === "setup") guarded(changeSetup);
      else if (act === "exit") guarded(exitHome);
    });
    results.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "again") restart();
      else if (act === "setup") changeSetup();
      else if (act === "home") exitHome();
    });

    // How to play: the game's own rules popup
    let helpEntry = false;
    function openHelp() {
      if (!cfg.helpEl) return;
      helpOpen = true;
      history.pushState({ ...(history.state || {}), ngHelp: true }, "", location.href);
      helpEntry = true;
      cfg.helpEl.hidden = false;
      setup.inert = true;
      cfg.helpEl.querySelector("button")?.focus({ preventScroll: true });
    }
    function closeHelp(fromBack = false) {
      if (!helpOpen) return;
      helpOpen = false;
      if (helpEntry && !fromBack) silentBack();
      helpEntry = false;
      cfg.helpEl.hidden = true;
      setup.inert = false;
      setup.querySelector('[data-act="help"]')?.focus({ preventScroll: true });
    }
    cfg.helpEl?.addEventListener("click", (e) => {
      if (e.target === cfg.helpEl || e.target.closest("[data-close]")) closeHelp();
    });

    document.addEventListener("keydown", (e) => {
      if (active !== api) return;
      if (e.key === "Tab") {
        const layer = !confirmEl.hidden ? confirmEl : helpOpen ? cfg.helpEl
          : phase === "paused" ? pause : phase === "results" ? results : phase === "setup" ? setup : null;
        if (layer) trapTab(e, layer);
        return;
      }
      if (e.key !== "Escape") return;
      if (confirmResolve) confirmResolve(false);
      else if (helpOpen) closeHelp();
      else if (phase === "paused") resume();
      else if (phase === "playing") openPause();
    });

    // phone back / back swipe (only reaches here while this game is on screen)
    function onBack() {
      const onThisGame = location.hash.slice(1) === cfg.id;
      if (helpEntry) { helpEntry = false; closeHelp(true); return; }
      if (!playEntry) {
        // stale entry left over (e.g. a reload while playing): back on setup = previous screen
        if (onThisGame && phase === "setup" && !helpOpen) GameShell.goHome?.();
        return;
      }
      playEntry = false;
      if (confirmResolve) { confirmResolve(false); pushPlay(); return; }
      if (phase === "playing") { pushPlay(); openPause(); return; }
      if (phase === "paused") { pushPlay(); resume(); return; }
      if (phase === "results") { toHomeTab(); return; }
      pushPlay();
    }

    function enter() {
      document.body.dataset.bg = cfg.bg;
      docEl.classList.add("on-gs");
      const meta = document.getElementById("theme-color");
      if (meta) meta.content = cfg.theme;
      if (history.state?.ngPlay || history.state?.ngHelp) {
        // reload while playing / reading the rules: drop that marker and start at setup
        const { ngPlay, ngHelp, ...rest } = history.state;
        history.replaceState(Object.keys(rest).length ? rest : null, "", location.href);
      }
      playEntry = false;
      showSetup();
    }
    function leave() {
      cfg.pause?.();
      if (confirmResolve) confirmResolve(false);
      helpEntry = false; // the page is moving away: leave history alone
      closeHelp(true);
      setPhase("idle");
      setup.hidden = true;
      exitFullscreen();
      docEl.classList.remove("on-gs", "gs-playing");
      document.body.dataset.bg = "home";
      delete document.body.dataset.win;
      playEntry = false;
    }

    const api = {
      setStatus(html) { statusEl.innerHTML = html; },
      showResults,
      confirm,
      get phase() { return phase; },
      onBack, enter, leave,
    };
    cfg.pause?.(); // the board is drawn at load; nothing moves until PLAY
    return { api };
  }

  window.GameShell = {
    register,
    goHome: null, // set by home.js
    has: (id) => shells.has(id),
    enter(id) {
      const s = shells.get(id);
      if (!s) return;
      if (active && active !== s.api) active.leave();
      active = s.api;
      s.api.enter();
    },
    leave() {
      if (!active) return;
      const a = active;
      active = null;
      a.leave();
    },
  };
})();
