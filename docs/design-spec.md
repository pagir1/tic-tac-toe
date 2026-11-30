# Nepaligames redesign: Home + game flow (design spec)

Status: draft for review. Scope: Part A (home, bottom nav, Visit Nepal teaser) and Part B (setup → play → pause → results for Bagh Chal and Tic Tac Toe). No changes to rules, AI, points, daily limits or sign-in.
Style: matches `gameplay_reference.jpeg` (project root): near-black screen, rounded dark panels, one big purple main button, outlined secondary buttons, a plain text tertiary button, a two-item top bar (score left, pause circle right), muted hint text under the board, and a results screen built around one huge number.
Button hierarchy on every Part B screen: **1 purple (filled) → outlined (1px grey border, dark fill) → plain text (no border)**. Never two purple buttons on one screen.

---

## 1. Tokens (reuse first)

Everything lives under the existing always-dark `.ng-dark` scope in `home.css`. Game views get `.ng-dark` too (today they follow the system light/dark theme, see Conflicts #1).

| Token | Value | Source / use |
|---|---|---|
| `--bg` | `#0d1017` | existing. Page, status bar (`theme-color`), full-screen game |
| `--card` | `#171b25` | existing. Panels, nav bar, slide placeholder |
| `--card-2` | `#1e2330` | existing. Unselected choice cards, segment track |
| `--text` / `--muted` | `#f2f3f7` / `#9ba1b0` | existing |
| `--line` | `rgba(255,255,255,.08)` | existing. Hairlines; outlined buttons use `rgba(255,255,255,.22)` |
| `--gold` / `--gold-soft` | `#fbbf24` / `#fde68a` | existing. Crowns, wins, points number, confetti |
| `--pink` | `#f2557a` | existing. Logo dot, "You" row highlight (unchanged) |
| `--play-bg` (new) | `#161a22` | reference screen colour. Now only the solid fallback under the gradient (section 1b) |
| `--panel` (new) | `rgba(26,22,46,.78)` + `backdrop-filter: blur(16px)`; low-end `rgba(26,22,46,.94)` | reference `#212736`, made translucent for the gradient. Setup sheet, board panel, pause card, nav bar |
| `--fill` (new) | `rgba(14,12,28,.55)` | outlined-button and unselected choice-card fill, segment track |
| `--outline` (new) | `#3a4152` | 1px border of outlined buttons and segment track |
| `--primary` (new) | `#7139e0` | reference purple. PLAY, Resume, PLAY AGAIN, active tab. White text ≈ 6:1 |
| `--primary-press` (new) | `#5f2dc4` | pressed state |
| `--primary-soft` (new) | `#a78bfa` | reference icon purple. Setup icon, selected-card border, check mark, active tab label |
| `--primary-tint` (new) | `rgba(113,57,224,.18)` | selected-card fill, active tab pill |
| `--scrim` (new) | `rgba(14,10,30,.55)` | over a blurred board (lets the screen tint through) |
| `--scrim-solid` (new) | `rgba(14,10,30,.92)` | no-blur fallback |
| Game tints | `--bagh-bg #2a1e10` / `--bagh-ink #fdba74`, `--ttt-bg #26182f` / `--ttt-ink #f0abfc`, `--tiger #ea580c` | existing. Board + icon colours only |
| Warnings | `--warn-ink #fbbf24`, `--capture #f87171` | existing dark values from `baghchal.css` |

Font: existing `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Numbers use `font-variant-numeric: tabular-nums`.

**Type scale (rem, 1rem = 16px; all scale with the user's text size)**
| Role | Size / weight | Existing match |
|---|---|---|
| Results big number ("+15") | 4.5rem / 900, `--text`, line-height 1; "pts" suffix 1.5rem / 800 | `.ng-result-pts` grows from 2rem, green → white |
| Results label ("YOU WON") | .9rem / 700, uppercase, letter-spacing .12em, `--muted` | new |
| Setup title (game name) | 1.75rem / 800, centred | new |
| Greeting | 1.6rem / 800 | `.ng-hello` |
| Panel title (game name) | 1.4rem / 800 | `.modal-card h2` |
| Section title | 1.15rem / 800 | `.ng-h2` |
| Slide place name | 1.35rem / 800 | new |
| Body / buttons | 1rem / 700 | `button` |
| Secondary line, top-bar status | .85–.9rem / 600 | `.ng-you`, `.ng-greet-sub` |
| Small labels, nav labels, credits | .72rem / 700 (credit .65rem / 500, never < 10px) | `.ng-soon-tag` |

**Spacing scale:** 4, 8, 12, 16, 20, 24, 32 px. Side gutter 16px (existing `.view` padding, `max(16px, safe-area)`). Section gap 18px (existing `.home` gap). Card padding 14–16px. Radii (from the reference): 22 (primary button), 14 (outlined buttons, chips' inner controls), 16 (choice cards, board panel), 20 (panels/cards), 999 (pills, chips).

**Button sizes**
| Kind | Height | Style |
|---|---|---|
| Primary (PLAY, Resume, PLAY AGAIN) | 64px, full width | `linear-gradient(180deg,#8150f0,#6a32d8)` on `--primary`, white 1.5rem/800 uppercase, radius 22px, `inset 0 1px 0 rgba(255,255,255,.22)`, glow `0 10px 28px rgba(113,57,224,.55), 0 0 0 1px rgba(167,139,250,.35)`: stays the strongest element on the colourful background |
| Outlined (How to play, Restart, Change setup, Challenge a friend) | 52px, full width | `--fill`, 1px `--outline` border, white 1.15rem/600, radius 14px |
| Text (Home, Exit to home, ← Back) | 48px hit area, full width | no border/fill, white 1.15rem/600 (not muted: it is a real action) |
| 8px gap between stacked buttons; 12px between the purple button and the first outlined one. | | |
| Chips (quick actions, streak) | 48px | `--card-2`, radius 999, 0.95rem/700 |
| Icon buttons (profile) | 48×48 | existing `.ng-avatar` look (46 → 48) |
| Pause | 48×48 hit area, 32px drawn circle | 2px white ring, two white bars inside (reference), no fill |
| Choice card | min 112px tall | see Setup |
All buttons ≥ 48px tall (raise `.bc-actions` 44 → 48, `.ng-banner-link` 38 → 48 hit area). The flat `--bg #0d1017` is replaced by the gradient background (section 1b); it stays as the solid fallback colour. Home cards keep their game tints on top.

## 1b. Background system (replaces the flat near-black)

One fixed layer behind every screen: `<div class="ng-bg" aria-hidden="true">` holding 3 glow blobs, `position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden`. `<body data-bg="home|bagh|ttt">` picks the palette; `data-win` is added on a win result. Screen backgrounds become transparent so the layer shows through.

**Base (Nepal sunset: deep indigo → violet → plum, dark enough for white text)**
```
background:
  radial-gradient(120% 70% at 85% 0%,  var(--bg-a) 0%, transparent 60%),
  radial-gradient(110% 60% at 0% 100%, var(--bg-b) 0%, transparent 65%),
  linear-gradient(165deg, var(--bg-1) 0%, var(--bg-2) 45%, var(--bg-3) 100%);
background-color: #0d1017; /* fallback */
```
| `data-bg` | `--bg-1` → `--bg-2` → `--bg-3` | `--bg-a` / `--bg-b` | Blobs 1 / 2 / 3 |
|---|---|---|---|
| `home` (all tabs) | `#160f33` → `#24104a` → `#2a0d3a` | `rgba(219,39,119,.28)` magenta / `rgba(13,148,136,.22)` teal | `#7c3aed` / `#db2777` / `#0d9488` |
| `bagh` (BC setup, play, pause, results) | `#1f0f22` → `#2b1220` → `#2a160c` | `rgba(234,88,12,.30)` orange / `rgba(245,158,11,.18)` amber | `#ea580c` / `#f59e0b` / `#7c3aed` |
| `ttt` (TTT setup, play, pause, results) | `#1c0d33` → `#2a0f45` → `#33102f` | `rgba(240,171,252,.22)` pink / `rgba(124,58,237,.26)` purple | `#c026d3` / `#7c3aed` / `#f2557a` |
| + `data-win` (results, wins only) | unchanged | adds `radial-gradient(60% 40% at 50% 18%, rgba(251,191,36,.30), transparent 70%)` behind the trophy | blob 1 → `#fbbf24` |

**Glow blobs:** each 70vmax square, `border-radius: 50%`, `background: radial-gradient(circle, <colour> 0%, transparent 65%)`, opacity .35 (home) / .30 (game screens), `filter: blur(40px)` set once and never animated, `will-change: transform`. Start: blob 1 top-right, blob 2 bottom-left, blob 3 centre-right (partly off-screen).

**Motion (transform + opacity only)**
- Drift, `ease-in-out infinite alternate`: blob 1 → `translate(-12vmax, 8vmax) scale(1.15)` over 24s; blob 2 → `translate(10vmax, -10vmax) scale(.9)` over 28s; blob 3 → `translate(-6vmax, -12vmax) scale(1.1)` over 30s; delays −8s / −15s so they never sync.
- Hue shift = opacity breathing .25 ↔ .40 on blobs 2 and 3 (26s / 22s), which changes the colour mix. No `hue-rotate` (forces repaints).
- Screen switch: two stacked base layers cross-fade by opacity, 600ms ease-in-out; blob colours swap at the midpoint.
- Paused (`animation-play-state: paused`) while PLAYING so it never competes with the board, and when the tab is hidden. Runs on Home tabs, setup, pause and results.
- `prefers-reduced-motion` and low-end (`.no-blur`, same detection as section 5): no blob elements; their colours are baked into the static gradient as two extra radials at 20%. Same look, no motion, no blur.

**Readability**
- Gradient stops are all ≤ 0.04 relative luminance and blob opacity is capped so the brightest blended pixel stays ≤ 0.06: white text ≥ 12:1, `--muted #9ba1b0` ≥ 5:1. Muted text sitting directly on the gradient (greeting sub-line, hint under the board, results label) uses `#b4b9c6` for margin. Verify on device at the blob peaks.
- Panels/cards stay dark and translucent (`--panel`); the board panel uses `rgba(26,22,46,.86)` on play screens so the board edges stay crisp. Boards keep their own colours.
- The purple PLAY button (gradient + glow) is the only saturated filled element on any screen; outlined buttons and panels stay dark and desaturated.
- On Home the slider photos cover the top; the gradient shows from the greeting down.

---

## 2. Screen flow and back button

```
HOME tab ─┬─ game card / quick chip / Continue ──> SETUP (blurred board)
GAMES tab ┘                                         │ PLAY            ← Back / phone back ─> where you came from
                                                     v
                                                  PLAYING (full screen)
                                     ⏸ or phone back │ ^ Resume / phone back
                                                     v |
                                                  PAUSE ── Restart* ─> PLAYING (fresh)
                                                     ├──── Change setup* ─> SETUP
                                                     └──── Exit to home* ─> HOME
                                       game ends ─> RESULTS ── PLAY AGAIN ─> PLAYING (same setup)
                                                     ├── Change setup ─> SETUP
                                                     └── Home ─> HOME     (* confirm if in progress)
```
- Routes stay hash-based (`#home`, `#games`, `#visit-nepal`, `#leaderboard`, `#bagh-chal`, `#tic-tac-toe`). Opening a game always lands on SETUP.
- PLAY pushes one history entry (`history.pushState({ng:"playing"})`). Phone back / back swipe while PLAYING opens PAUSE and re-pushes the entry, so the app never leaves mid-game. Back while PAUSE is open = Resume.
- Back on RESULTS = Home. Back on SETUP = previous screen (tab it was opened from). Back on a non-Home tab = Home tab. Back on Home = leave the site (browser default).
- Confirm dialog text: **"Leave this game? Progress will be lost."** Buttons: "Keep playing" (purple) then "Leave" (outlined, red text `--capture`). "In progress" = at least one move made and not over.
- Leaving PLAYING for HOME exits real fullscreen (`document.exitFullscreen()` if active).

---

## 3. Part A: Home

### 3.1 Order and wireframe (360 × 760, content width 328px)
```
┌────────────────────────────────┐ status bar (safe-area-top)
│[photo full-bleed, no gutter]  👤│ profile 48px floats top-right over photo,
│                                 │ 12px from edges, dark 40% disc behind it
│  nepaligames.  (logo, top-left) │
│                                 │ slider: clamp(220px, 40svh, 360px)
│▓▓▓▓▓ gradient ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│ Phewa Lake, Pokhara             │ 1.35rem/800
│ Boats, calm water, Annapurna…   │ .9rem
│ Photo: Name / Wikimedia   ● ○ ○ │ credit .65rem left, dots right
├────────────────────────────────┤
│ Namaste, Pawan! 🙏    [🔥 3 days]│ greeting row
│ 🕓 Guest scores disappear… Save→│ guest banner (if guest)
│ [📲 Add Nepaligames…  Install ×]│ install card (if eligible)
│ (▶ Continue Bagh Chal)(🐐 Quick │ chips: horizontal scroll row,
│  Bagh Chal)(❌⭕ Quick TTT)      │ 8px gap, no scrollbar
│ Popular games                   │
│ [▦ Bagh Chal  Tigers vs goats ▶]│ large cards (existing .ng-card,
│ [#  Tic Tac Toe  Beat the cpu ▶]│ crown + You lines kept)
│ [🥟 Momo Rush  Fold fast…     ▶]│
│ [◎ Sports  NBA predictions  ›] │ existing .sports-card
│ [🏔 photo · Visit Nepal  SOON ] │ Visit Nepal card
│ [Langur][Ludo][Carrom] dimmed   │ existing .ng-soon row
│ Privacy · © 2026                │ footer
│                                 │ bottom padding 64+16+safe-area
├────────────────────────────────┤
│ 🏠Home  🎮Games  🏔️Visit  🏆Board│ fixed nav 64px + safe-area-bottom
└────────────────────────────────┘
```
At 390px: same order; content width 358px; slider stays clamp-based (≈ 338px on an 844px phone); chips usually fit without scrolling.

### 3.2 Photo slider
- Slides (in order): Machhapuchhre / Annapurna range; Phewa Lake, Pokhara; Kusma–Gyadi bungee bridge, Parbat; Upper Mustang; Kathmandu Durbar Square; Lumbini; Chitwan. Each: place name + one short line + credit "Photo: {author} / {source}".
- Images: none exist in the repo yet. Source openly licensed photos (e.g. Wikimedia Commons, credit + licence as the source requires). Ship 2 widths as WebP: 720w (~80 KB) and 1280w (~160 KB), `object-fit: cover`, `object-position` chosen per photo so the subject sits in the top 60%.
- Loading: slide 1 `loading="eager" fetchpriority="high"`; others `loading="lazy"` and fetched only after slide 1 has loaded. Each slide sits on a `--card` placeholder showing the place name (same text block as the loaded slide), so nothing jumps. Failed image = placeholder stays.
- Readability: gradient `linear-gradient(to top, rgba(0,0,0,.78) 0%, rgba(0,0,0,.45) 40%, transparent 70%)` plus a 20% top gradient behind logo/profile; text-shadow `0 1px 3px rgba(0,0,0,.6)`.
- Motion: auto-advance every 5000ms with a 600ms cross-fade (`ease-in-out`). Swipe left/right (threshold 40px or 0.3 px/ms flick) changes slide. Auto-advance pauses on `pointerdown` and resumes 5s after release; also pauses when the tab is hidden. Dots: 6px, active 18px-wide pill in `--text`, hit area 24px each, `aria-label="Slide 2 of 7"`.
- Accessibility: region `aria-roledescription="carousel"`, slide text is real text, images `alt` = place name.
- Removed from home: champion hero (`.ng-hero`) and the Weekly leaderboard section (moves to the Leaderboard tab). "Continue playing" row becomes the first chip.

### 3.3 Greeting, banners, chips
- Greeting row = existing `.ng-greet` with the sub-line "Ready to take the crown?" removed (space). Streak chip unchanged, hidden at 0.
- Guest banner and install card keep their markup/logic; they sit directly under the greeting, in the page flow (never over the slider).
- Chips: "▶ Continue {last game}" only when `Activity.lastGame()` exists; "🐐 Quick Bagh Chal"; "❌⭕ Quick Tic Tac Toe". Each opens that game's SETUP with the last saved choices preselected (same as tapping the game card). If the last game is Momo Rush, Continue opens Momo's existing start popup.

### 3.4 Bottom nav
- Fixed, 64px + `env(safe-area-inset-bottom)`, `--card` with top hairline `--line`, 4 equal tabs: 🏠 Home, 🎮 Games, 🏔️ Visit Nepal, 🏆 Leaderboard. Icon 1.3rem over label .72rem/700.
- Active: label `--primary-soft`, 56×32 pill `--primary-tint` behind icon, `aria-current="page"`. Inactive: `--muted`.
- Profile button stays top-right on every tab (on Home it floats over the slider; other tabs have a 56px header with the tab title left, profile right).
- Hidden on SETUP, PLAYING, PAUSE, RESULTS. Also hidden when the on-screen keyboard is open (name/email inputs).

### 3.5 Games tab
Title "Games". Live games as large cards (existing `.ng-card`: icon, name, one-liner, crown/You lines, ▶): Bagh Chal, Tic Tac Toe, Momo Rush; Sports card; then coming-soon tiles (existing `.ng-soon`, 0.55 opacity, tap = existing "coming soon" toast).

### 3.6 Leaderboard tab
```
Leaderboard                    👤
[ All games | Bagh Chal | Tic Tac Toe ]   segmented, 48px, existing .seg look, purple when active
👑 Bagh Chal: Sita · 120 pts             champions, one row per live game (All games view)
👑 Tic Tac Toe: Ram · 80 pts
You: 45 pts · #6                         sticky card, --primary-tint, above the list
Weekly leaderboard        Resets Monday
🥇 Sita ............ 120                 existing .ng-row list (top + "⋯" + you)
```
Per-game segments show that game's champion + "You: X pts · #rank" (see Conflicts #8 for the full per-game list).

### 3.7 Visit Nepal (coming soon)
- Home card: full content width, 132px tall, mountain photo background with the slider gradient, "Visit Nepal" 1.15rem/800, "Discover destinations, festivals and travel tips. Coming soon" .85rem, gold "Coming soon" badge (existing `.sports-badge` shape, no live dot). Tap = go to Visit Nepal tab.
- Visit Nepal tab: photo header `clamp(180px, 32svh, 280px)` with title on gradient; 2-line intro; 2-column tile grid (1 column below 340px): Pokhara, Kusma (Parbat), Mustang, Everest region, Kathmandu Valley, Lumbini, Chitwan. Tile: 4:3 photo, name .95rem/800, one line .8rem, diagonal "Coming soon" ribbon top-right in `--gold` on `#2b1a00` text. Tiles are not buttons (`div`, no hover/press, no focus stop).

---

## 4. Part B: game flow

### 4.1 Reusable components
| Component | Responsibility |
|---|---|
| **GameShell** | Owns the phase (`setup / playing / paused / results`), body classes that hide chrome (header, profile, banners, install card, nav), real fullscreen request/exit, the history entry + back handling, `theme-color`, focus moves between phases. One per game view. |
| **GameAdapter** (per game) | What the shell asks a game: id, title, icon, side options, `hasDifficulty`, `inProgress()`, `turnText()`, `statusText()`, `restart(options)`, `pause()/resume()` (stop/restart the CPU timer), `onEnd(result)`. Wraps current `script.js` / `baghchal.js` without changing rules or AI. |
| **StageBlur** | Puts the real board behind overlays: `filter: blur(12px)` + `--scrim`; falls back to `--scrim-solid` with no blur (`.no-blur`). Runs the un-blur + zoom on PLAY. |
| **SetupPanel** | Header (icon, title), **CrownLine**, choice groups, PLAY, How to play, ← Back. Scroll body + sticky footer. Saves choices per game. |
| **CrownLine** | "👑 {name} · {X} pts" + "You: {X} pts · #{rank}" from `NG.snapshot.games[game]`, with loading / empty / offline text. Also used on home cards. |
| **ChoiceCards** | Two big side-by-side radio cards (icon, label, sub-line); bright border + ✓ when selected. Built on real `<input type=radio>`. |
| **Segmented** | Existing `.seg` restyled (purple selected). Used for mode, difficulty, leaderboard filter. |
| **PlayBar** | Thin top bar: turn text left, status centre, ⏸ right. `aria-live="polite"` on turn text. |
| **PauseMenu** | Resume / Restart / Change setup / Exit to home; asks **ConfirmDialog** when in progress. |
| **ConfirmDialog** | Small reusable yes/no sheet. |
| **ResultsScreen** | Outcome headline, **PointsBlock**, actions. |
| **PointsBlock** | Restyles the existing `ngReportResult` container (big points, week line, crown line, guest/daily-limit lines, Challenge button). No logic change. |

### 4.2 Setup (over the blurred board)
```
360 × 760                              390 × 844: same, panel max-width 440px
┌──────────────────────────────┐
│ (real board, blur 12px, scrim)│
│ ┌──────────────────────────┐ │ panel: --panel, radius 20 (top) / bottom sheet,
│ │           🐅             │ │ 20px padding, anchored to bottom, max-height 92svh
│ │       BAGH CHAL          │ │ icon 56px (--primary-soft tile), title 1.75rem/800 centred
│ │ 👑 Sita · 120 pts        │ │ centred, gold .95rem/800
│ │ You: 45 pts · #6         │ │ centred, muted .85rem
│ │ [🤖 vs Computer|👥 2 Pl.]│ │ Segmented 48px
│ │ Play as                  │ │ label .72rem uppercase muted
│ │ ┌──────────┐┌──────────┐ │ │ ChoiceCards: 2 cols, gap 12, min-h 112
│ │ │🐐      ✓ ││🐅        │ │ │ icon 2.2rem; name 1rem/800;
│ │ │Goats     ││Tigers    │ │ │ sub .8rem muted
│ │ │Trap all 4││Eat 5     │ │ │
│ │ │tigers    ││goats     │ │ │
│ │ └──────────┘└──────────┘ │ │
│ │ Difficulty (TTT only)    │ │ [Easy|Medium|Hard] + note under it
│ ├──────────────────────────┤ │ sticky footer, --panel, top hairline
│ │ [        PLAY          ] │ │ 64px purple, radius 22
│ │ [     How to play      ] │ │ 52px outlined, radius 14
│ │         ← Back           │ │ 48px plain text
│ └──────────────────────────┘ │
└──────────────────────────────┘ safe-area-bottom padding
```
- Mode "2 Players": hides Play as + difficulty (collapse 200ms), shows "👥 Pass the phone between turns" (.9rem muted, 48px row).
- Selected ChoiceCard: 2px `--primary-soft` border, `--primary-tint` fill, 22px ✓ badge top-right (`--primary` circle, white tick). Unselected: `--fill`, 1px `--outline` (same look as an outlined button), radius 16.
- Segmented controls: track `--fill` + 1px `--outline`, radius 14; selected segment `--primary` fill, white text.
- Difficulty: TTT only (Easy / Medium / Hard); the existing "Play Medium or Hard to earn points" note shows under it when Easy.
- Choices remembered per game in the existing keys (`ttt-state`, `baghchal-state`); changing a choice in setup does not start a game until PLAY.
- Icon tile and title stay white/purple as in the reference; game tints (`--bagh-ink`, `--ttt-ink`) only on the board itself. PLAY is always purple.
- 360px or large text: only the panel body scrolls; sticky footer keeps PLAY visible. Landscape (height < 500px): panel becomes a centred 2-column card (choices left, PLAY column right), max-height 100svh − 16px.

### 4.3 PLAY transition (300ms)
1. PLAY tap: haptic `vibrate(12)`; on Android Chrome call `document.documentElement.requestFullscreen({navigationUI:"hide"})` inside the tap (ignore failures; not available on iPhone, the installed app is already `standalone`).
2. Panel: opacity 1→0 and translateY 0→32px, 300ms `cubic-bezier(.4,0,.2,1)`.
3. Board at the same time: blur 12px→0, scale .96→1, scrim opacity →0, 300ms same easing.
4. Then PlayBar fades in (150ms) and the game starts (CPU's first move only after the transition ends).

### 4.4 Playing (full screen)
```
┌──────────────────────────────┐ safe-area-top, bg = screen gradient (1b)
│ Goats left: 12/20 · Capt 1/5 (II)│ PlayBar 56px: status left 1.15rem/600 white,
│                              │ pause circle right (reference "Score: 24" + ⏸)
│ ┌──────────────────────────┐ │
│ │                          │ │ board panel: --panel, radius 16, 12px padding;
│ │     [ square board ]     │ │ board = min(available width, available height), centred
│ │                          │ │
│ └──────────────────────────┘ │
│        Your turn 🐐          │ hint line 48px, 1.1rem/500 --muted, centred
└──────────────────────────────┘ safe-area-bottom
```
- Hidden: brand header, profile, banners, install card, bottom nav, current scoreboard/mode/side rows.
- PlayBar (left, like "Score: 24"): BC "Goats left: X/20 · Captured: X/5" (after placement: "On board: X · Captured: X/5"); TTT "Round X". Tabular nums. Captured turns `--warn-ink` at 2, `--capture` at 3+ (existing HUD thresholds). At 360px it drops to 1rem and may wrap to 2 lines; numbers never truncate.
- Hint line under the board (like "Tap to interact"): vs Computer "Your turn 🐐" / "Computer's turn 🐅" (TTT "Your turn ❌" / "Computer's turn ⭕"); 2 Players "Goats' turn 🐐" / "X's turn". `aria-live="polite"`. Your turn in `--text`, computer's turn `--muted` with a 3-dot pulse.
- Landscape: PlayBar and hint move into a 120px left column (status top, hint middle, pause bottom) so the square board panel uses the full height.

### 4.5 Pause
Blurred board + scrim, centred `--panel` card 320px, radius 20: "Paused" 1.75rem/800, Resume (purple 64px), Restart and Change setup (outlined 52px), Exit to home (plain text 48px). CPU timer stops while paused. Opening: fade 200ms + card-in 300ms (existing keyframes).

### 4.6 Results (full screen over the blurred final board)
```
┌──────────────────────────────┐ --scrim over the blurred board + win gold glow (1b), centred
│             🏆               │ 64px gold (--gold) trophy; 🤖 loss / 🤝 draw in --muted
│           YOU WON            │ label: .9rem/700 uppercase, .12em, --muted
│          +15 pts             │ huge number 4.5rem/900 white, "pts" 1.5rem; counts up
│    Your week: 60 pts · #2    │ 1.15rem/500 white (like "Personal best: 128")
│ 👑 You're the new champion!  │ gold pill (existing .ng-result-crown) + confetti
│   Goats trapped all tigers   │ reason .9rem muted (BC existing reason text)
│   Daily points limit… / Save your scores so … →   existing lines, .9rem
│ [       PLAY AGAIN         ] │ 64px purple, radius 22, same setup
│ [   Challenge a friend 📤   ] │ 52px outlined (like "Share score"); wins only
│ [    Change setup          ] │ 52px outlined
│            Home              │ 48px plain text, no border
└──────────────────────────────┘
```
- Labels: win "YOU WON", loss "COMPUTER WINS", draw "DRAW". Zero points: the number slot shows "0 pts" in `--muted` and the existing note ("Play Medium or Hard to earn points" / short-draw note) takes the week line's place.
- "Your week" line shows "Saving…" until the save returns (existing behaviour); no other stats are added (there is no "personal best" for these games).
- Appears after the existing delays (TTT 900ms win / 500ms draw; BC 650ms win / 0 draw) so the winning line/last move is seen first.
- Zero-point results keep "No points this time" + the existing note (Easy mode, short BC draws).
- 2 Players: headline "X wins!" / "Goats win!" / "Draw", no PointsBlock (TTT shows no popup today, see Conflicts #4).
- 360px + large text: card body scrolls, PLAY AGAIN stays pinned at the bottom.

---

## 5. Animation table

| What | Duration | Easing | Reduced motion |
|---|---|---|---|
| Slide cross-fade | 600ms, every 5000ms | ease-in-out | no auto-advance; swipe/dots switch instantly |
| Tab / view change | 280ms fade + 12px rise (existing `view-in`) | ease-out | opacity only, 120ms |
| Setup panel in | 300ms (existing `card-in`) | `cubic-bezier(.2,.9,.3,1.2)` | fade 120ms |
| PLAY transition | 300ms | `cubic-bezier(.4,0,.2,1)` | instant swap, no zoom/slide |
| Choice select | border 150ms, ✓ pop 180ms (existing `pop`) | ease-out | no pop |
| Pause / confirm open | 200ms scrim + 300ms card | ease-out / card-in | fade 120ms |
| Points count-up | 600ms | ease-out | final number shown |
| Crown pill + confetti | existing (`ng-confetti` 1.6–2.8s) | existing | none (already handled) |
| Button press | scale .98 (existing) | — | keep |
| Background blobs | 24s / 28s / 30s drift, 22–26s opacity breathing | ease-in-out alternate | static gradient, no blobs |
| Background screen switch | 600ms cross-fade | ease-in-out | instant |

Blur fallback: add `.no-blur` (solid `--scrim-solid`, no `filter`) when `navigator.deviceMemory <= 2`, `hardwareConcurrency <= 4`, or `prefers-reduced-transparency`; also if the first blur frame takes > 50ms.

---

## 6. Empty, loading and offline states

| Place | Loading | Empty | Offline |
|---|---|---|---|
| Slider | `--card` + place name | — | cached images, else placeholders; slider still works |
| CrownLine (setup, cards) | existing `.skel` bars | "👑 No champion yet. Be the first!" / "You: 0 pts" | "Scores offline · You can still play" |
| Leaderboard tab | 3 skeleton rows (existing) | "No scores yet this week. Be the first!" | "Scores offline" card, segment switch disabled |
| Results PointsBlock | "Saving…" (existing) | "No points this time" | "Scores offline. This result wasn't saved." (existing) |
| Continue chip | — | hidden if never played | works (local) |
| Guest without a name | — | hide "You:" line | — |

---

## 7. Accessibility and layout rules
- 100dvh layouts with `env(safe-area-inset-*)` on all four sides; nothing interactive under the home indicator.
- Large system text (200%): greeting wraps, chips scroll horizontally, setup body scrolls, PLAY and bottom nav stay visible; no fixed heights on text containers.
- Focus: PLAY gets focus when setup opens, Resume in pause, PLAY AGAIN in results; existing 3px focus ring in `--primary-soft`.
- Contrast: all text ≥ 4.5:1 on its surface (check credit line on bright photos, it sits on the darkest part of the gradient).

---

## 8. Conflicts with the current code (decide before building)
1. **Theme:** game screens follow system light/dark today (`style.css :root`); the spec makes them always dark. In dark, the Bagh Chal board is `#2a1e10` with `#fdba74` lines (warm, but brown, not the light-mode cream/orange `#fff1e0`/`#c2570c`). Which board do you want?
2. **TTT "Play as X / O":** not supported. Human is always X, CPU always O (`HUMAN`/`CPU` constants, used by minimax), and the opener alternates every round, so "X goes first" is not true from round 2. Options: drop Play as for TTT, or let O be chosen by swapping the symbols (code change, same AI).
3. **Bagh Chal difficulty:** Bagh Chal has one AI level and no difficulty setting; the points note is TTT-only. Spec hides Difficulty for Bagh Chal.
4. **2 Players results:** TTT 2P shows no popup at all today (status text only); BC 2P shows the popup without points. Spec adds the results screen for both without points.
5. **"Round X":** TTT has no round counter. Could use wins+draws+1 from the saved series score (persists across visits). The series scoreboards (X/Draws/O, Tiger/Draws/Goat) and TTT "Reset Scores" have no place in the new layout. Drop them, or show them in Pause?
6. **Bagh Chal Undo and Draw buttons** have no place in the full-screen layout. Suggest putting them in Pause (Undo above Restart, "Offer draw" below) or a slim row under the board. Needs a decision; both features exist today.
7. **How to play:** only Bagh Chal has rules text. TTT has none; hide the link for TTT unless a rules text is wanted.
8. **Leaderboard per-game view:** `home_snapshot` returns `top` (all games) plus only `champion` and `me` per game. A full per-game list needs a backend change; without it the per-game segments show just champion + you.
9. **Points copy:** the "+15 pts" example only happens for a Bagh Chal goats win (tigers 10, TTT win 10, draws 3). Result headline text changes from "You win! 🎉" to the label "YOU WON". Points number changes from green `#4ade80` to white (reference style); gold stays for trophy and crown. "Challenge a friend 📤" changes from a gold gradient (`.ng-share`) to an outlined button on results (profile sheet can keep gold).
10. **Ranks:** results and setup show the per-game rank ("#2 in Bagh Chal"); the Leaderboard "All games" rank is the overall one. Labels should say which.
11. **Mode change** today restarts the game right away (saved with `save()`); in the new flow it only applies on PLAY.
12. **Back button:** today the game is just a hash; back from a game goes home. The pause-on-back behaviour needs one extra history entry while playing.
13. **Primary colour:** account sheets use pink `--pink` primaries, game popups orange (BC) / blue (TTT). Purple applies to the game flow and nav; should account sheets switch too?
14. **Photos:** no Nepal photos in the repo; they must be sourced with credits, and kept out of the service worker precache (cache on first view instead).
15. **Fullscreen API:** works on Android Chrome only after a tap; not on iPhone Safari. Installed app is already `standalone`.

---

## 9. Polish suggestions (only things that exist)
- Reuse the existing haptics (`navigator.vibrate`) on PLAY, choice select and results (win pattern already exists).
- Keep the self-playing mini TTT board as the TTT card/setup icon; static under reduced motion (already built).
- Set `theme-color` to the top stop of each screen's gradient (`#160f33` home, `#1f0f22` Bagh Chal, `#1c0d33` TTT) so the status bar blends in.
- Count the points number up and let the existing crown pill + confetti land after it.
- Reuse the Sports card `sheen` keyframe once on the Visit Nepal card (not looping), off under reduced motion.
- Reuse the BC HUD warning colours (amber/red) in the PlayBar captured count, and the HUD `flash` on change.
- Skeleton bars (existing `.skel`) everywhere a score is loading; never show "0 pts" while loading.
- Pressed states: existing `scale(.98)` on every card/button; ✓ pop on choice cards.
- Show the last snapshot instantly from storage (already done by `online.js`) so Leaderboard opens with data, then refreshes.
- Keep the existing "coming soon" toast for coming-soon game tiles; Visit Nepal tiles stay silent.

## Owner decisions (approved 2026-11-29)
1. Spec approved.
2. Bagh Chal keeps its cream/orange board (on the dark gradient background).
3. Bagh Chal: Undo sits in a small row under the board. Draw moves into the Pause menu, with the same "Leave this game?"-style confirm.
4. Tic Tac Toe: no "Play as X / O". The player stays X; game code unchanged. TTT setup shows only Mode and Difficulty.
5. Sign-in and profile popups switch from pink to purple (styling only).
6. Slider/Visit Nepal photos: owner's own photos (Kusma bungee, Annapurna region, Pokhara lakeside) plus freely licensed photos for the other places; see credits.md.
