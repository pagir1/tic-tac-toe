// Nepal photos: the home photo slider, the Visit Nepal tiles and the photo credits list.
// Plain DOM, no data from the server. Images live in images/nepal/ (see credits.md).

// ============================ PHOTO DATA: edit here ============================
// One entry per photo. images/nepal/<file>.webp is the slide (up to 1280px wide),
// images/nepal/<file>-tile.webp the small version (640px) used for tiles.
//   slide:   true = shown in the home slider, in this order
//   place:   big name on the slide (also the image alt text and the placeholder text)
//   caption: one short line under the name
//   credit:  exact credit text from credits.md, shown on the slide
//   pos:     object-position, so the subject sits in the top 60% of the slide
//   author / source / license / licenseUrl: for the "Photo credits" list
const NEPAL_PHOTOS = [
  {
    file: "annapurna-village", slide: true, pos: "50% 35%",
    place: "Annapurna region", caption: "Hill village below Annapurna South",
    credit: "Photo: Pawan Giri",
    author: "Pawan Giri", source: "", license: "All rights reserved, used with permission", licenseUrl: "",
  },
  {
    file: "pokhara-lakeside", slide: true, pos: "50% 40%",
    place: "Pokhara", caption: "Lakeside with Machhapuchhre and the Annapurna range",
    credit: "Photo: Pawan Giri",
    author: "Pawan Giri", source: "", license: "All rights reserved, used with permission", licenseUrl: "",
  },
  {
    file: "phewa-boats", slide: true, pos: "50% 50%",
    place: "Phewa Lake, Pokhara", caption: "Wooden boats on Phewa Lake",
    credit: "Photo: FotoSpaniard69 / Wikimedia Commons, CC BY-SA 4.0",
    author: "FotoSpaniard69", source: "https://commons.wikimedia.org/wiki/File:Boats_at_Phewa_lLake,_Pokhara1.jpg",
    license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    file: "kusma-bungee", slide: true, pos: "50% 40%",
    place: "Kusma, Parbat", caption: "Bungee jump over the Kali Gandaki gorge",
    credit: "Photo: Pawan Giri",
    author: "Pawan Giri", source: "", license: "All rights reserved, used with permission", licenseUrl: "",
  },
  {
    file: "upper-mustang", slide: true, pos: "50% 45%",
    place: "Upper Mustang", caption: "The walled town of Lo Manthang",
    credit: "Photo: Wimbex / Wikimedia Commons, CC BY-SA 3.0",
    author: "Wimbex", source: "https://commons.wikimedia.org/wiki/File:Lo_Mantang.JPG",
    license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    file: "kathmandu-durbar", slide: true, pos: "50% 40%",
    place: "Kathmandu Durbar Square", caption: "Durbar Square at Basantapur",
    credit: "Photo: Jayen Shrestha / Wikimedia Commons, CC BY-SA 4.0",
    author: "Jayen Shrestha", source: "https://commons.wikimedia.org/wiki/File:Kathmandu_Durbar_Square,_Basantapur.jpg",
    license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    file: "lumbini", slide: true, pos: "50% 40%",
    place: "Lumbini", caption: "Maya Devi Temple, birthplace of the Buddha",
    credit: "Photo: Anandajoti Bhikkhu / Wikimedia Commons, CC BY 2.0",
    author: "Anandajoti Bhikkhu (Photo Dharma)", source: "https://commons.wikimedia.org/wiki/File:Lumbini_-_Mayadevi_Temple_from_South,_Lumbini_(9244243566).jpg",
    license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
  },
  {
    file: "chitwan", slide: true, pos: "50% 45%",
    place: "Chitwan", caption: "A greater one-horned rhinoceros",
    credit: "Photo: Nabin K. Sapkota / Wikimedia Commons, CC BY-SA 4.0",
    author: "Nabin K. Sapkota", source: "https://commons.wikimedia.org/wiki/File:Greater_one-horned_Rhinoceros_at_Chitwan_National_Park_2026.jpg",
    license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    file: "everest-region", slide: false, pos: "50% 40%",
    place: "Everest region", caption: "Mount Everest and Nuptse above the Khumbu Glacier",
    credit: "Photo: Vyacheslav Argenberg / Wikimedia Commons, CC BY 4.0",
    author: "Vyacheslav Argenberg", source: "https://commons.wikimedia.org/wiki/File:Everest,_Nuptse,_Khumbu_Glacier,_Nepal,_Himalayas.jpg",
    license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
];

// Visit Nepal tab tiles (in order). photo = a file from NEPAL_PHOTOS (its -tile version is used).
const VISIT_NEPAL_TILES = [
  { name: "Pokhara", line: "Lakes, boats and mountain views", photo: "pokhara-lakeside" },
  { name: "Kusma (Parbat)", line: "Bungee over the Kali Gandaki gorge", photo: "kusma-bungee" },
  { name: "Mustang", line: "Walled towns and desert canyons", photo: "upper-mustang" },
  { name: "Everest region", line: "Treks under the highest peak on Earth", photo: "everest-region" },
  { name: "Kathmandu Valley", line: "Temples, squares and old towns", photo: "kathmandu-durbar" },
  { name: "Lumbini", line: "Birthplace of the Buddha", photo: "lumbini" },
  { name: "Chitwan", line: "Rhinos, jungle and river safaris", photo: "chitwan" },
];
// ===============================================================================

(function () {
  const IMG_DIR = "images/nepal/";
  const AUTO_MS = 5000;
  const FADE_MS = 600;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const byFile = Object.fromEntries(NEPAL_PHOTOS.map((p) => [p.file, p]));

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // ---------- home slider ----------
  const root = document.getElementById("ng-slider");
  const track = document.getElementById("ng-slides");
  const dotsBox = document.getElementById("ng-dots");
  const slides = NEPAL_PHOTOS.filter((p) => p.slide);

  if (root && track && slides.length) {
    const total = slides.length;
    const items = slides.map((p, i) => {
      const slide = el("div", "ng-slide");
      slide.setAttribute("role", "group");
      slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", `${i + 1} of ${total}: ${p.place}`);

      // the placeholder is the slide itself (--card background + the same text block),
      // so a missing or slow image never moves anything
      const img = el("img", "ng-slide-img");
      img.alt = p.place;
      img.decoding = "async";
      img.draggable = false;
      img.style.objectPosition = p.pos || "50% 40%";
      img.dataset.src = IMG_DIR + p.file + ".webp";
      img.addEventListener("load", () => slide.classList.add("loaded"));
      img.addEventListener("error", () => img.remove()); // placeholder stays

      const text = el("div", "ng-slide-text");
      text.append(el("p", "ng-slide-place", p.place), el("p", "ng-slide-cap", p.caption));
      if (p.credit) text.append(el("p", "ng-slide-credit", p.credit));
      slide.append(img, text);
      track.append(slide);

      const dot = el("button", "ng-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", `Slide ${i + 1} of ${total}`);
      dot.tabIndex = -1; // one tab stop for the whole row (roving tabindex); arrow keys move
      dot.addEventListener("click", () => { go(i); restartTimer(); });
      dotsBox.append(dot);
      return { slide, img, dot };
    });

    const loadImg = (it) => {
      if (!it.img.dataset.src) return;
      it.img.src = it.img.dataset.src;
      delete it.img.dataset.src;
    };

    // slide 1 first and fast; the rest only once it has arrived (or failed)
    const first = items[0].img;
    first.loading = "eager";
    first.setAttribute("fetchpriority", "high");
    let restLoaded = false;
    const loadRest = () => {
      if (restLoaded) return;
      restLoaded = true;
      items.slice(1).forEach((it) => { it.img.loading = "lazy"; loadImg(it); });
    };
    first.addEventListener("load", loadRest, { once: true });
    first.addEventListener("error", loadRest, { once: true });
    loadImg(items[0]);
    if (first.complete) loadRest();

    let index = -1;
    let prevTimer = null;
    function go(i) {
      const next = (i + total) % total;
      if (next === index) return;
      const old = items[index];
      index = next;
      const cur = items[index];
      loadImg(cur); // tapped ahead before the rest arrived
      items.forEach((it) => it.slide.classList.remove("is-prev"));
      if (old) {
        old.slide.classList.remove("is-active");
        if (!reduceMotion) {
          // the old slide stays underneath while the new one fades in on top
          old.slide.classList.add("is-prev");
          clearTimeout(prevTimer);
          prevTimer = setTimeout(() => old.slide.classList.remove("is-prev"), FADE_MS);
        }
        old.slide.setAttribute("aria-hidden", "true");
        old.dot.removeAttribute("aria-current");
        old.dot.tabIndex = -1;
      }
      cur.slide.classList.add("is-active");
      cur.slide.removeAttribute("aria-hidden");
      cur.dot.setAttribute("aria-current", "true");
      cur.dot.tabIndex = 0;
    }
    items.forEach((it) => it.slide.setAttribute("aria-hidden", "true"));
    go(0);

    // ---------- auto-advance (never with reduced motion) ----------
    let timer = null;
    let held = false;
    const onScreen = () => root.offsetParent !== null; // false while another view is shown
    function restartTimer() {
      clearTimeout(timer);
      if (reduceMotion || held || document.hidden) return;
      timer = setTimeout(() => {
        if (onScreen()) go(index + 1);
        restartTimer();
      }, AUTO_MS);
    }
    document.addEventListener("visibilitychange", restartTimer);

    // ---------- swipe (pauses while touched, resumes 5s after release) ----------
    let start = null;
    root.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      held = true;
      clearTimeout(timer);
      start = e.target.closest(".ng-dot") ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
    const release = (e) => {
      if (!held) return;
      held = false;
      if (start && e.type === "pointerup") {
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        const dt = Math.max(1, e.timeStamp - start.t);
        if (Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) >= 40 || Math.abs(dx) / dt >= 0.3) && Math.abs(dx) > 10) {
          go(index + (dx < 0 ? 1 : -1));
        }
      }
      start = null;
      restartTimer();
    };
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);
    root.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") release(e); });
    root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        go(index + (e.key === "ArrowRight" ? 1 : -1));
        items[index].dot.focus();
        restartTimer();
      }
    });
    restartTimer();
  }

  // ---------- static photos (Visit Nepal card + header): a failed image leaves the dark placeholder ----------
  document.querySelectorAll(".ng-visit-card > img, .ng-visit-hero > img").forEach((img) => {
    if (img.complete && !img.naturalWidth && img.currentSrc) img.remove();
    else img.addEventListener("error", () => img.remove());
  });

  // ---------- Visit Nepal tiles (not buttons: no tap, no focus stop) ----------
  const tiles = document.getElementById("ng-tiles");
  if (tiles) {
    for (const t of VISIT_NEPAL_TILES) {
      const p = byFile[t.photo];
      const tile = el("div", "ng-tile");
      const pic = el("div", "ng-tile-img");
      pic.dataset.place = t.name;
      if (p) {
        const img = el("img");
        img.src = IMG_DIR + p.file + "-tile.webp";
        img.alt = t.name;
        img.loading = "lazy";
        img.decoding = "async";
        img.width = 640;
        img.height = 480;
        img.style.objectPosition = p.pos || "50% 40%";
        img.addEventListener("error", () => img.remove());
        pic.append(img);
      }
      const body = el("div", "ng-tile-body");
      body.append(el("p", "ng-tile-name", t.name), el("p", "ng-tile-line", t.line));
      tile.append(pic, body, el("span", "ng-ribbon", "Coming soon"));
      tiles.append(tile);
    }
  }

  // ---------- photo credits (Visit Nepal tab) ----------
  const list = document.getElementById("ng-credits-list");
  if (list) {
    const link = (href, text) => {
      const a = el("a", null, text);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      return a;
    };
    for (const p of NEPAL_PHOTOS) {
      const li = el("li");
      li.append(el("b", null, p.place), document.createTextNode(` · Photo: ${p.author}`));
      if (p.source) li.append(document.createTextNode(" / "), link(p.source, "Wikimedia Commons"));
      li.append(document.createTextNode(", "));
      if (p.licenseUrl) li.append(link(p.licenseUrl, p.license));
      else li.append(document.createTextNode(p.license));
      list.append(li);
    }
  }
})();
