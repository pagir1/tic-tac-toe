const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],            // diagonals
];
const CPU = "O";
const HUMAN = "X";
const CPU_DELAY = 350;
const STORAGE_KEY = "ttt-state";

const gameEl = document.querySelector("#tic-tac-toe .game");
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
// Mode and difficulty are chosen on the setup screen (game-shell.js) and applied on PLAY
const modeEl = { value: "cpu" };          // default: vs Computer
const difficultyEl = { value: "medium" };
const scoreEls = {
  X: document.getElementById("score-x"),
  O: document.getElementById("score-o"),
  draw: document.getElementById("score-draw"),
};

// Points vs the computer (Medium/Hard only): win 10, draw 3
const TTT_POINTS = { win: 10, draw: 3 };

let board, current, gameOver, cpuTimer, overTimer;
let starter = "O"; // flipped to X on the first round
let round = 0;     // rounds since PLAY on the setup screen (top bar, display only)
const scores = { X: 0, O: 0, draw: 0 };

// Build the 9 cells once
const cells = Array.from({ length: 9 }, (_, i) => {
  const btn = document.createElement("button");
  btn.className = "cell";
  btn.setAttribute("aria-label", `Cell ${i + 1}, empty`);
  btn.addEventListener("click", () => handleMove(i));
  boardEl.appendChild(btn);
  return btn;
});

const isCpuMode = () => modeEl.value === "cpu";

// ---------- persistence ----------

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    Object.assign(scores, saved.scores);
    if (saved.mode) modeEl.value = saved.mode;
    if (saved.difficulty) difficultyEl.value = saved.difficulty;
  } catch { /* ignore corrupt or unavailable storage */ }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      scores, mode: modeEl.value, difficulty: difficultyEl.value,
    }));
  } catch { /* storage may be unavailable */ }
}

function renderScores() {
  for (const k of Object.keys(scores)) scoreEls[k].textContent = scores[k];
}

// ---------- game flow ----------

function newRound() {
  clearTimeout(cpuTimer); // cancel a pending computer move from the old round
  clearTimeout(overTimer);
  board = Array(9).fill(null);
  starter = starter === "X" ? "O" : "X"; // alternate who opens
  current = starter;
  gameOver = false;
  gameEl.classList.toggle("cpu-mode", isCpuMode());
  cells.forEach((c, i) => {
    c.textContent = "";
    c.className = "cell";
    c.disabled = false;
    c.setAttribute("aria-label", `Cell ${i + 1}, empty`);
  });
  round++;
  tttShell?.setStatus(`Round ${round}`);
  setStatus();
  maybeCpuTurn();
}

function setStatus(text) {
  statusEl.classList.toggle("is-cpu", !text && isCpuMode() && current === CPU);
  if (text) return (statusEl.textContent = text);
  if (isCpuMode()) {
    statusEl.textContent = current === CPU ? "Computer's turn ⭕" : "Your turn ❌";
  } else {
    statusEl.textContent = `${current}'s turn`;
  }
}

function getWinner(b) {
  for (const line of WIN_LINES) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { player: b[a], line };
  }
  return b.every(Boolean) ? { player: "draw" } : null;
}

function handleMove(i) {
  if (gameOver || board[i]) return;
  if (isCpuMode() && current === CPU) return; // wait for computer
  place(i);
  maybeCpuTurn();
}

function maybeCpuTurn() {
  if (gameOver || !isCpuMode() || current !== CPU) return;
  boardEl.classList.add("busy");
  cells.forEach((c) => (c.disabled = true));
  cpuTimer = setTimeout(() => {
    boardEl.classList.remove("busy");
    cells.forEach((c, i) => (c.disabled = Boolean(board[i])));
    place(cpuMove());
  }, CPU_DELAY);
}

function place(i) {
  board[i] = current;
  cells[i].textContent = current;
  cells[i].classList.add(current.toLowerCase());
  cells[i].disabled = true;
  cells[i].setAttribute("aria-label", `Cell ${i + 1}, ${current}`);
  buzz(15);

  const result = getWinner(board);
  if (result) return endRound(result);

  current = current === "X" ? "O" : "X";
  setStatus();
}

// Short haptic tap on phones that support it (ignored elsewhere)
function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* not allowed here */ }
}

function endRound({ player, line }) {
  gameOver = true;
  if (player !== "draw") buzz([30, 60, 30]);
  cells.forEach((c) => (c.disabled = true));
  scores[player]++;
  renderScores();
  saveState();

  if (player === "draw") {
    setStatus("It's a draw!");
  } else {
    line.forEach((i) => cells[i].classList.add("win"));
    if (isCpuMode()) setStatus(player === CPU ? "Computer wins!" : "You win! 🎉");
    else setStatus(`${player} wins!`);
  }
  reportRound(player);
}

// Streak for every round; points and the result popup only vs the computer
function reportRound(player) {
  if (!isCpuMode()) {
    window.ngReportResult?.({ game: "tic-tac-toe", mode: "pvp" });
    overTimer = setTimeout(() => tttShell?.showResults({
      outcome: player === "draw" ? "draw" : "win", cpu: false,
      title: player === "draw" ? "Draw" : `${player} wins`,
      icon: player === "draw" ? "🤝" : player === "X" ? "❌" : "⭕",
    }), player === "draw" ? 500 : 900);
    return;
  }
  const outcome = player === "draw" ? "draw" : player === HUMAN ? "win" : "loss";
  const easy = difficultyEl.value === "easy";
  const points = easy ? 0 : TTT_POINTS[outcome] || 0;
  overTimer = setTimeout(() => {
    tttShell?.showResults({ outcome, cpu: true });
    window.ngReportResult?.({
      game: "tic-tac-toe", mode: "cpu", points, win: outcome === "win",
      note: easy ? "Play Medium or Hard to earn points" : "",
      container: document.getElementById("ttt-result"),
    });
  }, player === "draw" ? 500 : 900);
}

// ---------- computer opponent ----------

function emptyCells(b) {
  return b.reduce((acc, v, i) => (v ? acc : [...acc, i]), []);
}

function randomMove() {
  const free = emptyCells(board);
  return free[Math.floor(Math.random() * free.length)];
}

// Easy: random. Medium: best move 60% of the time. Hard: unbeatable minimax.
function cpuMove() {
  const level = difficultyEl.value;
  if (level === "easy") return randomMove();
  if (level === "medium" && Math.random() < 0.4) return randomMove();
  return bestMove();
}

function bestMove() {
  let best = -Infinity;
  let moves = [];
  for (const i of emptyCells(board)) {
    board[i] = CPU;
    const score = minimax(board, 0, false);
    board[i] = null;
    if (score > best) { best = score; moves = [i]; }
    else if (score === best) moves.push(i);
  }
  // pick randomly among equally good moves so games vary
  return moves[Math.floor(Math.random() * moves.length)];
}

function minimax(b, depth, isMax) {
  const result = getWinner(b);
  if (result) {
    if (result.player === CPU) return 10 - depth;
    if (result.player === HUMAN) return depth - 10;
    return 0;
  }
  let best = isMax ? -Infinity : Infinity;
  for (const i of emptyCells(b)) {
    b[i] = isMax ? CPU : HUMAN;
    const score = minimax(b, depth + 1, !isMax);
    b[i] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

// ---------- wiring (setup, top bar, pause and results: game-shell.js) ----------

document.getElementById("reset").addEventListener("click", async () => {
  if (!(await tttShell.confirm({ title: "Reset scores?", body: "X, Draws and O go back to 0.", ok: "Reset", cancel: "Keep" }))) return;
  Object.keys(scores).forEach((k) => (scores[k] = 0));
  renderScores();
  saveState();
  starter = "O"; // next round starts with X
});

// PLAY on the setup screen / Restart / PLAY AGAIN
function startFromShell(setup, { fresh }) {
  const modeChanged = setup.mode !== modeEl.value;
  modeEl.value = setup.mode;
  difficultyEl.value = setup.difficulty;
  saveState();
  if (fresh) round = 0;
  if (modeChanged) {
    starter = "O"; // as before: a new mode starts with X
    newRound();
  } else if (fresh && !gameOver && !board.some(Boolean)) {
    // the untouched board from before: play it (keeps who starts)
    round = 1;
    tttShell.setStatus(`Round ${round}`);
    gameEl.classList.toggle("cpu-mode", isCpuMode());
    setStatus();
    maybeCpuTurn();
  } else {
    newRound();
  }
}

const tttShell = window.GameShell?.register({
  id: "tic-tac-toe",
  title: "Tic Tac Toe",
  icon: "❌",
  bg: "ttt",
  theme: "#1c0d33",
  modes: [{ value: "cpu", label: "🤖 vs Computer" }, { value: "pvp", label: "👥 2 Players" }],
  difficulty: {
    label: "Difficulty",
    options: [{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }],
    note: { value: "easy", text: "Play Medium or Hard to earn points" },
  },
  getSetup: () => ({ mode: modeEl.value, difficulty: difficultyEl.value }),
  start: startFromShell,
  pause() {
    clearTimeout(cpuTimer);
  },
  resume() {
    if (!gameOver && isCpuMode() && current === CPU) maybeCpuTurn();
  },
  inProgress: () => !gameOver && board.some(Boolean),
  isOver: () => gameOver,
  turnEl: statusEl,
  scoreEl: document.getElementById("ttt-scores"),
  helpEl: document.getElementById("ttt-help"),
  resultId: "ttt-result",
});

loadState();
renderScores();
newRound();
