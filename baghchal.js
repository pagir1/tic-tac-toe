// Bagh Chal — UI layer. All rules live in baghchal-logic.js (global BaghChal).
// Same patterns as Tic Tac Toe: 2 players or vs computer, scores in localStorage.

const BC_STORAGE_KEY = "baghchal-state";

(function () {
  const BC = window.BaghChal;
  const { TIGER, GOAT, GOATS_TOTAL, CAPTURES_TO_WIN } = BC;
  const CPU_DELAY = 400;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON = { T: "🐅", G: "🐐" };
  const NAME = { T: "Tiger", G: "Goat" };

  const $ = (id) => document.getElementById(id);
  const gameEl = document.querySelector("#bagh-chal .game");
  const svg = $("bc-board");
  // Mode and side are chosen on the setup screen (game-shell.js) and applied on PLAY
  const modeEl = { value: "cpu" }; // default: vs Computer
  const sideEl = { value: "G" };   // default: Goats
  const statusEl = $("bc-status");
  let shell = null;                // GameShell controller (setup, top bar, pause, results)

  const scores = { tiger: 0, goat: 0, draw: 0 };
  let state, history, selected, cpuTimer;
  let pieceIds, pieceEls, nextId; // UI-only identity so pieces can animate

  // Point i -> SVG coordinates (viewBox 0..100, 10 units of padding)
  const px = (i) => 10 + BC.colOf(i) * 20;
  const py = (i) => 10 + BC.rowOf(i) * 20;

  // ---------- storage ----------

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(BC_STORAGE_KEY));
      if (!saved) return;
      Object.assign(scores, saved.scores);
      if (saved.mode) modeEl.value = saved.mode;
      if (saved.side) sideEl.value = saved.side;
    } catch { /* storage unavailable */ }
  }
  function save() {
    try {
      localStorage.setItem(BC_STORAGE_KEY, JSON.stringify({
        scores, mode: modeEl.value, side: sideEl.value,
      }));
    } catch { /* storage unavailable */ }
  }

  // ---------- board drawing ----------

  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };

  el("rect", { class: "bc-bg", x: 2, y: 2, width: 96, height: 96, rx: 6 }, svg);
  const linesLayer = el("g", { class: "bc-lines" }, svg);
  const hintsLayer = el("g", { class: "bc-hints" }, svg);
  const piecesLayer = el("g", { class: "bc-pieces" }, svg);
  const hitsLayer = el("g", { class: "bc-hits" }, svg);

  for (const [a, b] of BC.LINES) {
    el("line", { x1: px(a), y1: py(a), x2: px(b), y2: py(b) }, linesLayer);
  }
  const dots = [];
  const hits = [];
  for (let i = 0; i < BC.POINTS; i++) {
    dots.push(el("circle", { class: "bc-point", cx: px(i), cy: py(i), r: 1.6 }, linesLayer));
    const hit = el("circle", {
      class: "bc-hit", cx: px(i), cy: py(i), r: 9.5, tabindex: 0, role: "button",
    }, hitsLayer);
    hit.addEventListener("click", () => onPoint(i));
    hit.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPoint(i); }
    });
    hits.push(hit);
  }

  function makePiece(type, at, entering) {
    const outer = el("g", { class: `bc-piece ${type === TIGER ? "tiger" : "goat"}` }, piecesLayer);
    outer.style.transform = `translate(${px(at)}px, ${py(at)}px)`;
    const inner = el("g", { class: entering ? "bc-piece-body enter" : "bc-piece-body" }, outer);
    el("circle", { class: "bc-ring", r: 8.2 }, inner);
    el("circle", { class: "bc-disc", r: 7 }, inner);
    const t = el("text", { class: "bc-emoji", "text-anchor": "middle", "dominant-baseline": "central", y: 0.6 }, inner);
    t.textContent = ICON[type];
    return outer;
  }

  function rebuildPieces() {
    piecesLayer.textContent = "";
    pieceIds = Array(BC.POINTS).fill(null);
    pieceEls = new Map();
    nextId = 1;
    state.board.forEach((v, i) => {
      if (!v) return;
      const id = nextId++;
      pieceIds[i] = id;
      pieceEls.set(id, makePiece(v, i, false));
    });
  }

  // Move piece elements to match a move, with animation
  function animateMove(move, mover) {
    if (move.type === "place") {
      const id = nextId++;
      pieceIds[move.to] = id;
      pieceEls.set(id, makePiece(GOAT, move.to, true));
      return;
    }
    const id = pieceIds[move.from];
    pieceIds[move.from] = null;
    pieceIds[move.to] = id;
    const node = pieceEls.get(id);
    piecesLayer.appendChild(node); // moving piece draws on top
    node.style.transform = `translate(${px(move.to)}px, ${py(move.to)}px)`;
    if (move.type === "jump") {
      const gid = pieceIds[move.over];
      pieceIds[move.over] = null;
      const goatNode = pieceEls.get(gid);
      pieceEls.delete(gid);
      goatNode.classList.add("captured");
      setTimeout(() => goatNode.remove(), 450);
    }
  }

  // ---------- rendering ----------

  const isCpu = () => modeEl.value === "cpu";
  const humanSide = () => sideEl.value;
  const isCpuTurn = () => isCpu() && state.turn !== humanSide();
  const canAct = () => !state.over && !isCpuTurn();

  function render() {
    gameEl.classList.toggle("cpu-mode", isCpu());
    const placing = state.toPlace > 0;

    renderHud(placing);
    for (const k of Object.keys(scores)) $(`bc-score-${k}`).textContent = scores[k];

    statusEl.textContent = statusText();
    statusEl.classList.toggle("is-cpu", !state.over && isCpuTurn());

    // hints
    hintsLayer.textContent = "";
    const legal = canAct() ? BC.legalMoves(state) : [];
    if (canAct() && state.turn === GOAT && placing) {
      legal.forEach((m) => el("circle", { class: "bc-hint place", cx: px(m.to), cy: py(m.to), r: 2.6 }, hintsLayer));
    } else if (selected !== null) {
      legal.filter((m) => m.from === selected).forEach((m) => {
        const cls = m.type === "jump" ? "bc-hint capture" : "bc-hint step";
        el("circle", { class: cls, cx: px(m.to), cy: py(m.to), r: m.type === "jump" ? 6.5 : 3 }, hintsLayer);
        if (m.type === "jump") {
          el("circle", { class: "bc-hint threatened", cx: px(m.over), cy: py(m.over), r: 9 }, hintsLayer);
        }
      });
    }

    // piece states
    const movable = new Set(legal.map((m) => m.from).filter((f) => f !== undefined));
    pieceIds.forEach((id, i) => {
      if (!id) return;
      const node = pieceEls.get(id);
      node.classList.toggle("selected", i === selected);
      node.classList.toggle("movable", movable.has(i) && i !== selected);
    });

    // accessible labels on points
    hits.forEach((h, i) => {
      const v = state.board[i];
      h.setAttribute("aria-label",
        `Row ${BC.rowOf(i) + 1}, column ${BC.colOf(i) + 1}: ${v ? NAME[v] : "empty"}`);
    });

    $("bc-undo").disabled = state.over || history.length === 0;
    if ($("bc-draw")) $("bc-draw").disabled = Boolean(state.over);
  }

  // ---------- live counters (goats left to place / goats captured) ----------

  const placeCard = $("bc-place-card");
  const captureCard = $("bc-capture-card");
  const placePips = [];
  const captureSlots = [];
  for (let i = 0; i < GOATS_TOTAL; i++) {
    const pip = document.createElement("i");
    $("bc-place-pips").appendChild(pip);
    placePips.push(pip);
  }
  for (let i = 0; i < CAPTURES_TO_WIN; i++) {
    const slot = document.createElement("i");
    $("bc-capture-slots").appendChild(slot);
    captureSlots.push(slot);
  }
  let hudPrev = null; // last shown numbers, to flash a card only when it changes

  // Goats run short: amber from 5 left, red from 2 left
  const placeLevel = (n) => (n === 0 ? "done" : n <= 2 ? "critical" : n <= 5 ? "low" : "ok");
  // Captures pile up: amber from 2, red from 3 (tigers are two away from winning)
  const captureLevel = (c) => (c >= 3 ? "critical" : c >= 2 ? "low" : "ok");

  function renderHud(placing) {
    const left = state.toPlace;
    const caught = state.captured;
    const onBoard = state.board.filter((v) => v === GOAT).length;

    $("bc-to-place").textContent = placing ? left : onBoard;
    $("bc-place-of").textContent = placing ? `/${GOATS_TOTAL}` : "";
    $("bc-place-label").textContent = placing ? "🐐 To place" : "🐐 On board";
    placeCard.dataset.level = placeLevel(left);
    placePips.forEach((p, i) => {
      // remaining goats are solid; placed ones are hollow; captured ones are red
      p.className = i < left ? "left" : i >= GOATS_TOTAL - caught ? "lost" : "";
    });
    let note;
    if (!placing) note = "All placed: now move";
    else if (left === 1) note = "⚠️ Last goat!";
    else if (left <= 5) note = `⚠️ Only ${left} left`;
    else note = "Placement phase";
    $("bc-place-note").textContent = note;

    $("bc-captured").textContent = caught;
    captureCard.dataset.level = captureLevel(caught);
    captureSlots.forEach((s, i) => {
      s.classList.toggle("taken", i < caught);
      if (i >= caught) s.classList.remove("new");
    });
    const need = CAPTURES_TO_WIN - caught;
    $("bc-capture-note").textContent =
      need <= 0 ? "Tigers got 5: game over" :
      need === 1 ? "⚠️ 1 more and tigers win!" :
      caught === 0 ? `Tigers need ${CAPTURES_TO_WIN} to win` :
      `Tigers need ${need} more`;

    // Top bar (game-shell.js): goats left (or on board) and captures, amber at 2, red at 3+
    const grew = Boolean(hudPrev && caught > hudPrev.caught);
    shell?.setStatus(`${placing ? `Goats left: ${left}/${GOATS_TOTAL}` : `On board: ${onBoard}`} · ` +
      `Captured: <b data-level="${captureLevel(caught)}"${grew ? ' class="flash"' : ""}>${caught}</b>/${CAPTURES_TO_WIN}`);

    // Flash a card when its number changes, and announce it for screen readers
    if (hudPrev) {
      if (caught > hudPrev.caught) {
        flash(captureCard);
        const slot = captureSlots[caught - 1];
        if (slot) { slot.classList.remove("new"); void slot.offsetWidth; slot.classList.add("new"); }
        announce(`Goat captured! ${caught} of ${CAPTURES_TO_WIN}.`);
      } else if (left < hudPrev.left && left <= 5) {
        flash(placeCard);
        announce(left ? `${left} goats left to place.` : "All goats placed. Now move them.");
      }
    }
    hudPrev = { left, caught };
  }

  function flash(card) {
    card.classList.remove("flash");
    void card.offsetWidth; // restart the animation
    card.classList.add("flash");
  }
  function announce(text) { $("bc-live").textContent = text; }

  function statusText() {
    if (state.over) {
      if (state.over.winner === "draw") return "Draw agreed";
      return `${state.over.winner === "tiger" ? "🐅 Tigers" : "🐐 Goats"} win!`;
    }
    const side = state.turn;
    if (isCpuTurn()) return `Computer's turn ${ICON[side]}`;
    if (isCpu()) return `Your turn ${ICON[side]}`;
    return `${side === GOAT ? "Goats'" : "Tigers'"} turn ${ICON[side]}`;
  }

  // ---------- input ----------

  function onPoint(i) {
    if (!canAct()) return;
    const v = state.board[i];

    if (state.turn === GOAT && state.toPlace > 0) {
      if (!v) play({ type: "place", to: i });
      return;
    }
    if (selected !== null) {
      if (i === selected) { selected = null; return render(); }
      const move = BC.movesFrom(state, selected).find((m) => m.to === i);
      if (move) return play(move);
    }
    selected = v === state.turn && BC.movesFrom(state, i).length ? i : null;
    render();
  }

  function play(move) {
    history.push(state);
    const mover = state.turn;
    state = BC.applyMove(state, move);
    selected = null;
    animateMove(move, mover);
    try { navigator.vibrate?.(move.type === "jump" ? [20, 40, 20] : 12); } catch { /* n/a */ }
    render();
    if (state.over) finish();
    else maybeCpu();
  }

  function maybeCpu() {
    clearTimeout(cpuTimer);
    if (state.over || !isCpuTurn()) return;
    cpuTimer = setTimeout(() => {
      const move = state.turn === TIGER ? BC.tigerAI(state) : BC.goatAI(state);
      play(move);
    }, CPU_DELAY);
  }

  // ---------- game flow ----------

  function restart() {
    clearTimeout(cpuTimer);
    state = BC.newGame();
    history = [];
    selected = null;
    hudPrev = null;
    rebuildPieces();
    render();
    maybeCpu();
  }

  function undo() {
    if (state.over || !history.length) return;
    clearTimeout(cpuTimer);
    state = history.pop();
    // vs computer: go back to the player's own turn
    while (isCpu() && state.turn !== humanSide() && history.length) state = history.pop();
    selected = null;
    hudPrev = null;
    rebuildPieces();
    render();
    maybeCpu();
  }

  function finish() {
    clearTimeout(cpuTimer);
    const { winner, reason } = state.over;
    scores[winner]++;
    save();
    render();
    try { if (winner !== "draw") navigator.vibrate?.([30, 60, 30]); } catch { /* n/a */ }

    const icon = winner === "tiger" ? "🐅" : winner === "goat" ? "🐐" : "🤝";
    const cpu = isCpu();
    const mine = humanSide() === TIGER ? "tiger" : "goat";
    const outcome = winner === "draw" ? "draw" : cpu && winner !== mine ? "loss" : "win";
    const title = cpu ? undefined : winner === "draw" ? "Draw" : winner === "tiger" ? "Tigers win" : "Goats win";
    reportGame(winner);
    setTimeout(() => shell?.showResults({ outcome, cpu, title, icon: cpu ? undefined : icon, reason }),
      winner === "draw" ? 0 : 650);
  }

  // Points vs the computer: win as Goats 15, as Tigers 10, draw 3 (after 40+ moves)
  const BC_POINTS = { G: 15, T: 10, draw: 3 };
  const DRAW_MIN_MOVES = 40;

  function reportGame(winner) {
    const result = $("bc-result");
    result.textContent = "";
    result.hidden = true;
    if (!isCpu()) {
      window.ngReportResult?.({ game: "bagh-chal", mode: "pvp" });
      return;
    }
    const side = humanSide();
    const mine = side === TIGER ? "tiger" : "goat";
    let points = 0;
    let note = "";
    if (winner === mine) points = BC_POINTS[side];
    else if (winner === "draw") {
      if (history.length >= DRAW_MIN_MOVES) points = BC_POINTS.draw;
      else note = `Draws earn points after ${DRAW_MIN_MOVES} moves`;
    }
    window.ngReportResult?.({ game: "bagh-chal", mode: "cpu", points, side: mine, note, container: result, win: winner === mine });
  }

  function offerDraw() {
    if (state.over) return;
    state = { ...state, over: { winner: "draw", reason: "Both players agreed to end the game." } };
    selected = null;
    finish();
  }

  // ---------- wiring (setup, top bar, pause, results and How to play: game-shell.js) ----------

  $("bc-undo").addEventListener("click", undo);

  load();
  restart();
  shell = window.GameShell?.register({
    id: "bagh-chal",
    title: "Bagh Chal",
    icon: "🐅",
    bg: "bagh",
    theme: "#1f0f22",
    modes: [{ value: "cpu", label: "🤖 vs Computer" }, { value: "pvp", label: "👥 2 Players" }],
    sides: {
      label: "Play as",
      options: [
        { value: "G", icon: "🐐", name: "Goats", sub: "Trap all 4 tigers" },
        { value: "T", icon: "🐅", name: "Tigers", sub: "Eat 5 goats" },
      ],
    },
    getSetup: () => ({ mode: modeEl.value, side: sideEl.value }),
    start(setup) {
      modeEl.value = setup.mode;
      sideEl.value = setup.side;
      save();
      restart();
    },
    pause() { clearTimeout(cpuTimer); },
    resume() { maybeCpu(); },
    inProgress: () => !state.over && history.length > 0,
    isOver: () => Boolean(state.over),
    turnEl: statusEl,
    underEl: $("bc-under"),
    scoreEl: $("bc-scores"),
    extras: [{
      id: "bc-draw",
      label: "Offer draw 🤝",
      confirm: { title: "End this game as a draw?", body: "Progress will be lost.", ok: "Draw", cancel: "Keep playing" },
      onClick: offerDraw,
    }],
    helpEl: $("bc-help"),
    resultId: "bc-result",
  });
  render(); // fill the top bar now that the shell exists
})();
