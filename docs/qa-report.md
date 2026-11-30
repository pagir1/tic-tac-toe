# QA report: Part A (home redesign, uncommitted)

Date: 2026-11-29. Build: working tree on `main` (uncommitted home.css/home.js/index.html/slider.js/images/nepal).
Method: local `python -m http.server`, headless Chrome via playwright-core, mobile emulation (touch, DPR 2), service worker blocked.
Supabase was never contacted: offline = network blocked; guest / signed-in = stubbed supabase-js + localStorage (no real sign-in).
Viewports: 360x760, 390x844, 844x390 landscape; root font-size 130% and 150%; reduced motion; images blocked; images delayed 5s.
Scripts and screenshots were kept outside the repo (local test scratch folder).

Counts: high 1, med 3, low 5.

## Findings

1. **High · Home, Visit Nepal card · the text is hard to read on the bright Everest photo.** "Visit Nepal" and "Discover destinations, festivals and travel tips. Coming soon" sit straight on white snow, at roughly 1.2:1 contrast. Cause: `.ng-visit-card::before` (the dark gradient) has no z-index. The `<img>` comes later in the DOM and is also absolutely positioned, so it paints **on top of** the gradient. The one-time sheen (`::after`) is hidden under the photo for the same reason. File: home.css:753-775 (img 753, ::before 761); index.html:150.
   Fix: `.ng-visit-card img { z-index: 0 }`, `.ng-visit-card::before, .ng-visit-card::after { z-index: 1 }`, and raise `.ng-visit-title, .ng-visit-sub, .ng-visit-badge` to `z-index: 2`.

2. **Med · Home slider top · the logo and profile button are hard to see on bright skies.** On Kathmandu Durbar Square (grey sky), Upper Mustang, Pokhara (blue sky) and Phewa, the pink "games" in the logo is at about 1.5–2:1. The white "nepali" is weak on the grey Kathmandu sky. The purple 👤 emoji in the 40% black disc is also low contrast. Evidence: shots/slides-grid.png and shots/crop-logo-credit.png. The 20% top gradient (`rgba(0,0,0,.45)` → transparent at 20%) is too short for a 1.6rem logo that sits about 6–40px from the top. File: home.css:646-654 (`.ng-slide::after`) and 601-608.
   Fix: make the top gradient stronger and taller, e.g. `rgba(0,0,0,.55) 0%, transparent 32%`, and/or give `.ng-logo` a heavier shadow (`0 1px 2px rgba(0,0,0,.8), 0 0 12px rgba(0,0,0,.45)`). Give the avatar a darker disc (`.55`) or a white glyph.

3. **Med · Visit Nepal tab header (and home Visit card) · a broken image shows when the photo fails.** With images blocked, the hero shows Chrome's broken-image icon plus the alt text "Hill village below Annapurna South" over the placeholder (shots/visit-failed.png). The slider and tiles remove failed images (slider.js), but these two static `<img>` tags have no error handling. File: index.html:216 (hero), index.html:150 (home card).
   Fix: add `onerror="this.remove()"` or a listener in slider.js, the same as the tiles, so the `--card` placeholder stays.

4. **Med · Bottom nav, large text (150%) · the "Leaderboard" label breaks mid-word** into "Leaderboa / rd" (shots/font150-home.png). Cause: `overflow-wrap: anywhere` on `.ng-nav-label`. File: home.css:1012.
   Fix: use `overflow-wrap: normal; hyphens: auto` and allow the label to shrink (e.g. `font-size: min(.72rem, 3.2vw)`), or use the shorter label "Scores"/"Board" below about 380px. The nav is still usable at 82px tall.

5. **Low · Visit Nepal tiles · the "COMING SOON" ribbon clips its first letter** ("OMING SOON") at the rounded tile corner (shots/ribbon.png). File: home.css:933-947.
   Fix: `top: 20px; right: -40px` (or `width: 150px`), or reduce `letter-spacing`.

6. **Low · Home slider, keyboard · all 8 dots are tab stops** before the profile button and the content (tab order: 8 dots → profile → chips …). File: slider.js:133-137.
   Fix: roving tabindex (only the active dot has `tabIndex=0`, the others `-1`); arrow keys already work. Consider putting the header (logo/profile) before the slider in DOM order.

7. **Low · Home / Visit Nepal footer · the Privacy and Photo credits links are 44px tall** (below the 48px target). The credit-list links are 24px (inline in text, acceptable). File: home.css:968 (`padding: 14px 6px`).
   Fix: `padding: 16px 8px` or `min-height: 48px`.

8. **Low · Sports card, reduced motion · the sheen keeps looping.** The reduced-motion rule at home.css:406 (`.sports-card::after { animation: none }`) is overridden by the later `.sports-card::after { animation: sheen … infinite }` at home.css:433-440, which has the same specificity and comes later in the file. This bug already existed before this change.
   Fix: move the reduced-motion block below line 440, or add `animation: none !important` there.

9. **Low · Home cards at 360px · the 👑 drops onto its own line** in "91 pts to take the crown 👑" (shots/signed-home.png). File: home.js:273.
   Fix: join the emoji with a non-breaking space (`crown\u00a0👑`).

## Checked and OK
- **Home order:** slider → greeting (+ streak) → guest banner / install card → chips → Popular games (Bagh Chal, TTT, Momo Rush, Sports) → Visit Nepal card → coming-soon row → footer. No champion hero or weekly leaderboard on Home.
- **Slider basics:** cross-fade every 5s. Swipe works with real touch events in both directions, and a vertical drag scrolls the page without changing slide. Holding a finger on the slider pauses it (no advance after 6s); it resumes about 5s after release. Slide 1 loads `eager` + `fetchpriority=high`, the rest `lazy` and only after slide 1. Slow or failed images leave a placeholder with the place name and nothing moves. Dots have `aria-label="Slide n of 8"` and `aria-current`. Caption and credit stay readable on every photo (bottom gradient). Note: 8 slides, not the 7 in the spec (owner photos added).
- **Reduced motion:** no auto-advance, background blobs `display: none`, slide transition 0s, mini TTT board static.
- **Background motion:** the animations only use `transform` / `opacity` (ng-drift*, ng-breathe).
- **Bottom nav:** 4 tabs, fixed, 64px + safe-area padding, `aria-current="page"` on the active tab. Hidden in games and while a text input is focused. The last footer line sits above the nav at 360, 390 and 150% text. In landscape the nav is 53px with row layout.
- **Back button:**
  - tab → back → Home;
  - tab → tab → back → Home;
  - game opened from the Games tab → back → Games → back → Home;
  - game opened from Home (card, chip, Continue) → back → Home;
  - in-game "‹ Games" → the tab it was opened from;
  - deep links `#leaderboard`, `#visit-nepal`, `#bagh-chal` → back → `#home`;
  - "Photo credits" link opens Visit Nepal with the list expanded; back → Home.
- **Games tab:** BC, TTT, Momo cards with crowns, Sports, 3 coming-soon tiles. Duplicate ids are stripped.
- **Leaderboard tab:**
  - All / Bagh Chal / TTT segments are 48px;
  - "You: 45 pts · #6 overall" and "You: 30 pts · #4 in Bagh Chal";
  - per-game views hide the list and show a note;
  - empty state: "No scores yet this week. Be the first!" + "You: 0 pts this week";
  - offline: "Scores offline", segment switch disabled, no "You" line for a guest with no name;
  - the "You" card is sticky.
- **Visit Nepal tab:** header, intro, 7 tiles (1 column below 340px per CSS), not focusable, no cursor or press effect. The credits list has Wikimedia source and license links; the owner's photos say "All rights reserved, used with permission".
- **Chips:** "Continue" appears only when `ng-activity.lastGame` is set and shows the right game name. The quick chips open the game.
- **Guest vs signed-in:** a guest sees the banner ("Guest scores disappear in 4 days. Save them →", 48px link and close). Signed-in users see no banner and get "Namaste, Pawan!", the streak chip and "You:" lines.
- **Large text (130/150%):** no horizontal overflow and no clipped text on any tab. Greeting and chips wrap or scroll.
- **Popups:** sign-in and profile popups are purple (no pink left in account.css). The modal scrim covers the nav, so the nav can't be tapped behind a popup.
- **Console:** no page errors. The only console error is the blocked Supabase library, which is expected when offline.
- **Games from Home:** Bagh Chal places a goat and the CPU replies; TTT move + CPU reply; Momo Rush opens with its HUD. The game screens are unchanged (Part B not started).
