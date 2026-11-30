# QA report: Part B (setup → play → pause → results), uncommitted

Date: 2026-11-30. Build: working tree on `main` (game-shell.js/css, script.js, baghchal.js, home.js, index.html, style.css, baghchal.css, sw.js).
Method: local `python -m http.server` and headless Chrome (playwright-core), with mobile emulation and the service worker blocked. Supabase was stubbed (signed-in, guest, daily_limit, new_champion, slow snapshot) or blocked (offline). Nobody signed in for real.
Bagh Chal results: the long games were not played move by move. A test hook was added to the **served copy** of baghchal.js only (`window.__bc`), which set `state.over` and called the real `finish()`. The site files were not changed. The full flow was run at 390x844. Only layout was checked at 360x760, 844x390, 150% text and with reduced motion.
Scripts and screenshots were kept outside the repo (local test scratch folder).

Counts: high 0, med 2, low 9.

## Findings

1. **Med · Results, large text (150% at 360x760) · the top of the results screen is cut off and you can't scroll to it.** The trophy is half off-screen and part of "YOU WON" is clipped (shots/L-res-360x760-f150.png). `.gs-res-body` uses `overflow-y:auto` together with `justify-content:center`. When a centred flex column overflows, the content spills out of the top as well, and that part can't be scrolled to. File: game-shell.css:421-429.
   Fix: `justify-content: safe center` (or `flex-start` plus `margin-block:auto` on the first and last child).

2. **Med · Setup (portrait and landscape) · the "blurred real board behind" can't be seen.** The sheet covers the whole board at 360x760 (board y 218–544, sheet starts at y 155) and at 390x844 (board 248–599, sheet from 239). In landscape the centred card also covers it. Only the blurred top bar (status and ⏸) shows above the sheet. File: game-shell.css:227 (.gs-setup), and `.gs-stage` grid centring.
   Fix: while in setup, move the board towards the top (e.g. `.gs-view[data-phase=setup] .gs-boardarea { align-items:start }`, with a smaller scale), cap the sheet height so about 30% of the board shows, or accept this and update the spec.

3. **Low · Pause / Results "Exit to home" / "Home" · these go to the Games tab when the game was opened from the Games tab.** `goHome` → `history.back()` returns to `ngFrom`. That matches the spec's "Back on SETUP = previous screen", but the buttons say *home*. File: game-shell.js:332, home.js:135.
   Fix: either call `location.replace('#home')` after the back, or rename the buttons to "Exit" / "Back to games" when `ngFrom` is `games`.

4. **Low · Results, daily limit · a huge "+10 pts" still shows while the line below says "Daily points limit reached".** The points were not saved, but the 4.5rem number suggests they were. This existed before (the old number was green and small), but the new layout makes it much more prominent. File: account.js:454 together with game-shell.css:452.
   Fix: when `status.warn` is set, add `.zero` to the pts line (muted, 1.5rem), or strike it through.

5. **Low · Results at 150% text / 360px · "+15 pts" wraps, so "pts" sits on its own line under the number.** File: game-shell.css:452.
   Fix: `white-space: nowrap; font-size: min(4.5rem, 22vw)`.

6. **Low · Results / Pause in the no-blur fallback · the BC "↶ Undo" button shows through behind "Home" at the bottom** (shots/L-res-360x760-f150.png, bc-guest.png). The scrim at .86–.92 does not fully hide the under-row, and the Home text overlaps it. File: game-shell.css:156.
   Fix: `.gs-view:not([data-phase=playing]) .gs-under { visibility:hidden }`.

7. **Low · Blur fallback heuristic · `checkBlurSpeed` turns blur off permanently after one slow frame.** It measures two rAFs (more than 67ms) right as the setup sheet appears, which is the heaviest frame (layout plus a 300ms animation start). In headless Chrome it fired on the first game opened in most sessions. Mid-range phones may lose the blur for the whole session. File: game-shell.js:77-84.
   Fix: measure a later frame (after the card-in animation), or require 2 slow samples.

8. **Low · Setup with "How to play" open · the phone back button closes the whole setup and goes Home instead of just closing the rules popup.** The hash changes first, so `onBack`'s `helpOpen` branch never runs. File: game-shell.js:469-475.
   Fix: push a history entry when help opens (like the play entry), or accept this.

9. **Low · Pause / Setup focus · focus is not trapped.** Tab from the last item ("Reset scores" / "Exit to home") goes to `<body>` before it wraps to Resume. Nothing behind the overlay is reachable, because the stage is `inert` and the rest is hidden, so this is cosmetic for keyboard and screen-reader users. File: game-shell.js:307-312.
   Fix: wrap Tab between the first and last focusable elements in the open layer.

10. **Low · Results reason order · the BC reason ("All tigers are trapped") shows below the guest "Save your scores…" link.** The spec puts the reason before the daily/save lines. File: game-shell.js:197-198 (the reason comes after `.gs-points`).
    Fix: move `.gs-res-reason` above the points block, or give it an `order` before the links.

11. **Low · Dead code left over from the removed popups.** `#ttt-over .primary` (account.css:180), `#bc-restart` (baghchal.css:217), and an empty `updatePointsNote()` that is still called (script.js:77, 164).
    Fix: remove them.

## Code review: result reporting, rules, AI, points (git diff of script.js and baghchal.js)
- **TTT vs CPU:** `ngReportResult({ game, mode:"cpu", points, win, note, container: #ttt-result })` has the same arguments and still runs inside the same `setTimeout` (900ms win/loss, 500ms draw). `showResults` is called first in the same tick. `TTT_POINTS`, the Easy = 0 rule, the note text, `minimax`, `cpuMove`, `getWinner` and `CPU_DELAY` are unchanged.
- **TTT 2P:** `ngReportResult({ game, mode:"pvp" })` is still called right away, unchanged. The only addition is a results screen after the same delays.
- **BC:** `reportGame(winner)` is unchanged (BC_POINTS 15/10/3, 40-move draw rule, `side: mine`, `win`), and it is still called from `finish()` before the results appear. The delay is unchanged (650ms win, 0 draw). `offerDraw`, `undo`, `play`, `maybeCpu` and the logic file are unchanged. The outcome mapping (`winner !== mine` → loss) is correct for both sides.
- **Behaviour changes (harmless, noted):**
  - TTT "Reset scores" now asks first and no longer starts a new round.
  - Mode/side/difficulty only apply on PLAY (Conflicts #11).
  - The "Save your scores…" link's `container.closest(".modal")` (account.js:500) no longer matches anything. Sign-in still opens on top of results (checked).
- Nothing suspicious found.

## Checked and OK
- **Setup entry points:**
  - Setup opens from game cards, the Games tab, both quick chips, Continue (last game) and deep links.
  - Saved choices are preselected (BC Tigers, TTT 2P/Hard), and a changed choice is thrown away on Back.
  - BC shows Mode + Play as (no Difficulty). TTT shows Mode + Difficulty with the Easy note (no Play as). 2P hides them and shows "Pass the phone between turns".
  - The selected card has a bright border and ✓. PLAY gets focus.
  - The crown line shows "You: X pts · #rank in Game". Loading shows a skeleton; offline shows "Scores offline · You can still play" and hides the You line.
- **PLAY and the full-screen game:**
  - PLAY hides the header, profile, banners, install card and nav.
  - Status reads "Goats left: 20/20 · Captured: 0/5" (BC) or "Round N" (TTT), with turn text and a 48px ⏸.
  - The board is square and fully visible at 360, 390 and 844x390 (status column on the left). Undo sits under the board.
  - With reduced motion, the setup disappears instantly and there is no confetti.
  - The CPU's first move comes after the transition (350/400ms).
- **Pause:**
  - Resume, Restart, Change setup, Offer draw (BC, with confirm) and Exit to home all work.
  - The series score line shows; TTT has Reset scores.
  - "Leave this game?" appears only after a move. Esc toggles pause. The CPU timer stops while paused.
- **Back button:**
  - Back while playing opens Pause; back in Pause resumes; back on the confirm closes it.
  - Back on Results goes Home; back on Setup goes to the previous screen.
  - Reloading mid-game lands on Setup, and back then goes Home. Nothing left the site.
  - After exiting, Home shows the nav, `data-bg=home` and the theme colour #160f33.
- **Results:**
  - TTT Easy/Medium/Hard: win/loss/draw give 0/10/3 points, with "No points this time" plus the note on Easy.
  - BC: Goats win +15, Tigers win +10, loss 0, 40-move draw +3, Pause draw 0 with "Draws earn points after 40 moves".
  - 2P (both games) shows "X wins" / "Tigers win" with no points.
  - "Your week" line, champion pill and confetti (none with reduced motion) work. Challenge only appears on wins.
  - PLAY AGAIN keeps the setup. The guest "Save your scores…" link opens sign-in on top. The daily-limit message shows. Focus goes to PLAY AGAIN.
- **Large text:** at 150%, the setup body scrolls with PLAY pinned (landscape too). The pause card scrolls in landscape.
- **Momo Rush** opens its start popup unchanged.
- **Tap targets and console:** all tap targets are ≥ 48px. No console or page errors in any run.
- **Part A regression:** all 9 earlier fixes are still in place.
  - Visit card z-index stacking.
  - Stronger top gradient and logo shadow.
  - img error handling.
  - Nav label no longer breaks mid-word at 150%.
  - Ribbon.
  - Roving tabindex on the dots.
  - 48px footer links.
  - Sports sheen stops under reduced motion.
  - The crown line was reworded.
