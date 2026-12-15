(() => {
  "use strict";

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TYPE_MS = 34;
  const CYCLE_MS = 5200;

  // [keys, description]; the word between * * is painted lime.
  const SHORTCUTS = [
    [["Win", "V"], "سجل *الحافظة*: كل شي نسخته يظل محفوظ"],
    [["Win", "Shift", "S"], "لقطة شاشة لأي *جزء* تختاره"],
    [["Ctrl", "Shift", "T"], "يرجعلك التبويب اللي *سديته* بالغلط"],
    [["Win", "L"], "*يقفل* الحاسبة بثانية من تقوم"],
    [["Win", "D"], "يطلعك عالديسكتوب *مباشرة*"],
  ];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const splitGraphemes = (text) => {
    if (window.Intl && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter("ar", { granularity: "grapheme" }).segment(text), (s) => s.segment);
    }
    return Array.from(text);
  };

  async function typeOn(el, text, speed = TYPE_MS) {
    if (REDUCED) { el.textContent = text; return; }
    const parts = splitGraphemes(text);
    el.textContent = "";
    for (let i = 0; i < parts.length; i += 1) {
      el.textContent += parts[i];
      await sleep(speed);
    }
  }

  /* ---------- hero terminal type-on ---------- */
  async function runHero() {
    const targets = Array.from(document.querySelectorAll(".js-type"));
    if (REDUCED) return;
    targets.forEach((el) => { el.dataset.full = el.dataset.text || el.textContent; el.textContent = ""; });
    await sleep(250);
    for (const el of targets) {
      await typeOn(el, el.dataset.full);
      await sleep(140);
    }
  }

  /* ---------- keycap press feedback (touch + keyboard) ---------- */
  function wireKeys() {
    const keys = Array.from(document.querySelectorAll(".key"));
    const release = (k) => k.classList.remove("is-pressed");

    keys.forEach((k) => {
      k.addEventListener("pointerdown", () => k.classList.add("is-pressed"));
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => k.addEventListener(ev, () => release(k)));
    });

    const byHotkey = new Map(keys.filter((k) => k.dataset.hotkey).map((k) => [k.dataset.hotkey, k]));
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = byHotkey.get(e.key.toLowerCase());
      if (!k) return;
      k.classList.add("is-pressed");
      setTimeout(() => { release(k); window.open(k.href, "_blank", "noopener,noreferrer"); }, 160);
    });
  }

  /* ---------- shortcut of the day ---------- */
  function buildCombo(combo, keys) {
    combo.replaceChildren();
    keys.forEach((label, i) => {
      if (i > 0) {
        const plus = document.createElement("span");
        plus.className = "combo__plus";
        plus.textContent = "+";
        combo.append(plus);
      }
      const kc = document.createElement("span");
      kc.className = "kc";
      const base = document.createElement("span");
      base.className = "kc__base";
      const cap = document.createElement("span");
      cap.className = "kc__cap";
      cap.dataset.label = label;
      cap.textContent = label;
      kc.append(base, cap);
      combo.append(kc);
    });
    return Array.from(combo.querySelectorAll(".kc"));
  }

  function renderDesc(el, text, visibleChars) {
    // builds plain + lime spans without innerHTML
    el.replaceChildren();
    const chunks = text.split("*");
    let budget = visibleChars;
    chunks.forEach((chunk, i) => {
      if (budget <= 0) return;
      const g = splitGraphemes(chunk);
      const part = g.slice(0, budget).join("");
      budget -= g.length;
      if (i % 2 === 1) {
        const s = document.createElement("span");
        s.className = "lime";
        s.textContent = part;
        el.append(s);
      } else {
        el.append(document.createTextNode(part));
      }
    });
  }

  function initShortcuts() {
    const combo = document.querySelector(".combo");
    const desc = document.querySelector(".sotd__desc");
    const count = document.querySelector(".sotd__count");
    const next = document.querySelector(".mini-key");
    if (!combo || !desc) return;

    let index = new Date().getDate() % SHORTCUTS.length; // "of the day" start
    let token = 0;
    let timer = null;

    async function show(i) {
      const my = ++token;
      const [keys, text] = SHORTCUTS[i];
      count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(SHORTCUTS.length).padStart(2, "0")}`;

      if (!REDUCED && combo.children.length) {
        combo.classList.add("is-out");
        await sleep(240);
        if (my !== token) return;
      }
      combo.classList.remove("is-out", "is-in");
      const caps = buildCombo(combo, keys);
      desc.replaceChildren();

      if (REDUCED) {
        combo.classList.add("is-in");
        caps.forEach((c) => c.classList.add("is-lit"));
        renderDesc(desc, text, Infinity);
        return;
      }

      void combo.offsetWidth; // restart the entrance transition
      combo.classList.add("is-in");
      await sleep(300);

      for (const c of caps) {           // press keys one after another, hold them
        if (my !== token) return;
        c.classList.add("is-down");
        await sleep(150);
      }
      await sleep(220);
      caps.forEach((c) => { c.classList.remove("is-down"); c.classList.add("is-lit"); });

      const total = splitGraphemes(text.replace(/\*/g, "")).length;
      for (let n = 1; n <= total; n += 1) {
        if (my !== token) return;
        renderDesc(desc, text, n);
        await sleep(TYPE_MS);
      }
    }

    const schedule = () => {
      clearInterval(timer);
      if (REDUCED) return; // no auto-advance; the Tab key button still works
      timer = setInterval(() => { index = (index + 1) % SHORTCUTS.length; show(index); }, CYCLE_MS);
    };

    next.addEventListener("click", () => {
      index = (index + 1) % SHORTCUTS.length;
      show(index);
      schedule();
    });

    // pause while the section is off screen
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) schedule(); else clearInterval(timer);
    });
    io.observe(document.querySelector(".sotd"));

    show(index);
  }

  /* ---------- background: terminal lines ---------- */
  const CODE_LINES = [
    "C:\\> control_iq --start",
    "[ ok ] loading shortcuts.db",
    "> win + v   clipboard history",
    "> win + shift + s   snip",
    "> ctrl + shift + t  reopen tab",
    "C:\\> sfc /scannow",
    "Verification 100% complete.",
    "C:\\> ipconfig /flushdns",
    "Successfully flushed the DNS cache.",
    "> win + l   lock",
    "C:\\> winget upgrade --all",
    "[ ok ] 0 errors, 0 warnings",
    "> win + d   desktop",
    "C:\\> tasklist | find \"explorer\"",
    "explorer.exe   4120 Console   1",
    "C:\\> chkdsk C: /scan",
    "[ .. ] scanning volume",
    "> alt + tab  switch",
    "C:\\> powercfg /batteryreport",
    "[ ok ] report saved",
  ];

  function fillCode() {
    const roll = document.querySelector(".scene__code-roll");
    if (!roll) return;
    const frag = document.createDocumentFragment();
    // two identical copies so translateY(-50%) loops seamlessly
    for (let copy = 0; copy < 2; copy += 1) {
      CODE_LINES.forEach((line) => {
        const row = document.createElement("div");
        if (line.startsWith("[ ok ]")) {
          const tag = document.createElement("b");
          tag.textContent = "[ ok ]";
          row.append(tag, document.createTextNode(line.slice(6)));
        } else {
          row.textContent = line;
        }
        frag.append(row);
      });
    }
    roll.replaceChildren(frag);
  }

  /* ---------- robot + parallax scene (one rAF loop) ---------- */
  const BOT_LINES = [
    "هلا بيك!",
    "تحكّم بكمبيوترك",
    "دزلي مشكلتك",
    "جرب Win + V",
    "Win + L وتقفل الحاسبة",
    "فيديو جديد كل ليلة 9",
    "شنو مشكلة حاسبتك؟",
    "اضغط I وروح لإنستغرام",
  ];
  const LERP = 0.085;
  const MAX_RY = 26;   // deg, left/right
  const MAX_RX = 18;   // deg, up/down
  const SHIFT = 12;    // px parallax on the robot
  const BUBBLE_MS = 2600;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function initMotion() {
    const bot = document.querySelector(".bot");
    const body = document.querySelector(".bot__body");
    const halo = document.querySelector(".bot__halo");
    const eye = document.querySelector(".bot__eye");
    const bubble = document.querySelector(".bot__bubble");
    const say = document.querySelector(".bot__say");
    const poses = new Map(Array.from(document.querySelectorAll(".bot__pose"), (img) => [img.dataset.pose, img]));
    const glow = document.querySelector(".scene__glow");
    const grid = document.querySelector(".scene__grid");
    const floatKeys = Array.from(document.querySelectorAll(".fk"), (el) => ({ el, d: parseFloat(el.dataset.depth) || 1 }));
    if (!bot || !body) return;

    const FINE = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* --- poses --- */
    let pose = "cool";
    const setPose = (name) => {
      if (name === pose || !poses.has(name)) return;
      poses.get(pose).classList.remove("is-on");
      poses.get(name).classList.add("is-on");
      pose = name;
    };
    const replay = (cls) => {
      if (REDUCED) return;
      bot.classList.remove("is-hop", "is-press");
      void bot.offsetWidth;
      bot.classList.add(cls);
    };
    bot.addEventListener("animationend", () => bot.classList.remove("is-hop", "is-press"));

    let talking = false;
    let bubbleTimer = 0;
    let lastLine = -1;
    let sayToken = 0;

    if (FINE) {
      bot.addEventListener("pointerenter", () => {
        if (talking) return;
        setPose(Math.random() < 0.6 ? "surprised" : "wink");
        replay("is-hop");
      });
      bot.addEventListener("pointerleave", () => { if (!talking) setPose("cool"); });
    }

    bot.addEventListener("click", async () => {
      let i = Math.floor(Math.random() * BOT_LINES.length);
      if (i === lastLine) i = (i + 1) % BOT_LINES.length;
      lastLine = i;
      talking = true;
      setPose("talking");
      replay("is-press");
      clearTimeout(bubbleTimer);
      bubble.classList.add("is-show");
      const my = ++sayToken;
      await typeOn(say, BOT_LINES[i], 38);
      if (my !== sayToken) return;
      setPose("wink");
      bubbleTimer = setTimeout(() => {
        bubble.classList.remove("is-show");
        talking = false;
        setPose(FINE && bot.matches(":hover") ? "surprised" : "cool");
      }, BUBBLE_MS);
    });

    if (REDUCED) return; // no continuous motion: hover/click still swap poses and talk

    /* --- inputs --- */
    const vw = () => window.innerWidth;
    const vh = () => window.innerHeight;
    const pointer = { x: vw() / 2, y: vh() * 0.3, active: false };
    let focusEl = null;      // link keycap the robot glances at
    let tilt = null;         // device orientation (gamma, beta), touch only

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { pointer.active = false; });

    document.querySelectorAll(".links .key, .cta .key").forEach((k) => {
      const on = () => { focusEl = k; };
      const off = () => { if (focusEl === k) focusEl = null; };
      k.addEventListener("pointerenter", on);
      k.addEventListener("pointerleave", off);
      k.addEventListener("focus", on);
      k.addEventListener("blur", off);
    });

    if (!FINE) {
      window.addEventListener("deviceorientation", (e) => {
        if (e.gamma == null || e.beta == null) return;
        tilt = { x: clamp(e.gamma / 30, -1, 1), y: clamp((e.beta - 45) / 30, -1, 1) };
      }, { passive: true });
      bot.addEventListener("pointerdown", () => { kick = 1; }, { passive: true });
    }

    /* --- state --- */
    const cur = { rx: 0, ry: 0, tx: 0, ty: 0, ex: 0, ey: 0, gx: vw() / 2, gy: vh() * 0.12, px: 0, py: 0 };
    let kick = 0;
    let running = false;
    let heroVisible = true;

    function targets(t) {
      const r = bot.getBoundingClientRect(); // untransformed box, no feedback from the tilt
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.4;
      let nx = 0; let ny = 0; let gx; let gy;

      if (focusEl) {
        const k = focusEl.getBoundingClientRect();
        nx = clamp((k.left + k.width / 2 - cx) / (vw() * 0.45), -1, 1);
        ny = clamp((k.top + k.height / 2 - cy) / (vh() * 0.5), -1, 1);
      } else if (FINE && pointer.active) {
        nx = clamp((pointer.x - cx) / (vw() * 0.5), -1, 1);
        ny = clamp((pointer.y - cy) / (vh() * 0.6), -1, 1);
      } else if (tilt) {
        nx = tilt.x; ny = tilt.y;
      } else {
        // touch / idle: gentle sway driven by scroll position and time
        const sc = window.scrollY;
        nx = Math.sin(sc * 0.006 + t * 0.0004) * 0.45;
        ny = Math.cos(sc * 0.004 + t * 0.0003) * 0.25;
      }

      if (FINE && pointer.active) { gx = pointer.x; gy = pointer.y; }
      else { gx = vw() * (0.5 + nx * 0.3); gy = vh() * (0.16 + ny * 0.08); }

      const wobble = kick * Math.sin(t * 0.03) * 0.5;
      return {
        ry: nx * MAX_RY + wobble * 14,
        rx: -ny * MAX_RX,
        tx: nx * SHIFT, ty: ny * SHIFT * 0.6,
        ex: nx, ey: ny,
        gx, gy,
        px: FINE && pointer.active ? pointer.x / vw() - 0.5 : nx * 0.3,
        py: FINE && pointer.active ? pointer.y / vh() - 0.5 : ny * 0.3,
      };
    }

    function frame(t) {
      if (!running) return;
      const g = targets(t);
      kick *= 0.94;
      Object.keys(cur).forEach((k) => {
        const speed = k === "gx" || k === "gy" ? 0.06 : (k === "px" || k === "py" ? 0.05 : LERP);
        cur[k] = lerp(cur[k], g[k], speed);
      });

      if (heroVisible) {
        body.style.transform =
          `translate3d(${cur.tx.toFixed(2)}px, ${cur.ty.toFixed(2)}px, 0) rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
        halo.style.transform = `translate3d(${(cur.ex * 18).toFixed(2)}px, ${(cur.ey * 12).toFixed(2)}px, 0)`;
        eye.style.transform = `translate3d(${(cur.ex * 26).toFixed(2)}%, ${(cur.ey * 22).toFixed(2)}%, 0)`;
      }
      if (glow) glow.style.transform = `translate3d(${cur.gx.toFixed(1)}px, ${cur.gy.toFixed(1)}px, 0)`;
      if (grid) grid.style.transform = `translate3d(${(cur.px * -14).toFixed(2)}px, ${(cur.py * -10).toFixed(2)}px, 0)`;
      floatKeys.forEach(({ el, d }) => {
        el.style.transform = `translate3d(${(cur.px * -48 * d).toFixed(2)}px, ${(cur.py * -36 * d).toFixed(2)}px, 0)`;
      });
      requestAnimationFrame(frame);
    }

    const start = () => { if (!running && !document.hidden) { running = true; requestAnimationFrame(frame); } };
    const stop = () => { running = false; };
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; })
      .observe(document.querySelector(".hero__mascot"));
    start();
  }

  fillCode();
  initMotion();

  wireKeys();
  runHero();
  initShortcuts();
})();
