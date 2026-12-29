(() => {
  "use strict";

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------
   * 1. Toast notification helper
   * ------------------------------------------------------------ */
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  /* ------------------------------------------------------------
   * 2. Subtle Hero Pointer Tilt (no box seam)
   * ------------------------------------------------------------ */
  const titleStage = document.getElementById("titleStage");
  const titleTilt = document.getElementById("titleTilt");
  if (titleStage && titleTilt && !reducedMotion) {
    let targetRx = 0, targetRy = 0, curRx = 0, curRy = 0;
    let rafTilt = null;

    const tickTilt = () => {
      curRx += (targetRx - curRx) * 0.12;
      curRy += (targetRy - curRy) * 0.12;
      titleTilt.style.transform =
        `rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg)`;
      if (Math.abs(targetRx - curRx) > 0.02 || Math.abs(targetRy - curRy) > 0.02) {
        rafTilt = window.requestAnimationFrame(tickTilt);
      } else {
        rafTilt = null;
      }
    };

    const kickTilt = () => {
      if (rafTilt === null) rafTilt = window.requestAnimationFrame(tickTilt);
    };

    window.addEventListener("pointermove", (e) => {
      const rect = titleStage.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(rect.width * 0.6, 180)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(rect.height * 1.4, 180)));
      targetRy = nx * 5.2;
      targetRx = -ny * 4.5;
      kickTilt();
    }, { passive: true });

    document.addEventListener("pointerleave", () => {
      targetRx = 0;
      targetRy = 0;
      kickTilt();
    });
  }

  /* ------------------------------------------------------------
   * 3. Pixelated HTML5 Canvas Animation (Turbo / Decode / Wave / Rain)
   * ------------------------------------------------------------ */
  const canvas = document.getElementById("pixelCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const canvasFrame = document.getElementById("canvasFrame");
  const canvasHint = document.getElementById("canvasHint");

  const PALETTES = [
    {
      name: "Sunset",
      bg: "#050508",
      css: "linear-gradient(95deg, #9b3cff, #ff2d78 44%, #ff7e29 76%, #ffd13b)",
      stops: ["#240b3d", "#7b2cff", "#d91a78", "#ff3b5c", "#ff7e29", "#ffd13b", "#fff5c2"],
    },
    {
      name: "Cyan",
      bg: "#03070b",
      css: "linear-gradient(95deg, #007cf0, #00dfd8 52%, #a8ff78)",
      stops: ["#061a2b", "#0055cc", "#0099ff", "#00dfd8", "#5efce8", "#a8ff78", "#f1ffe8"],
    },
    {
      name: "Chrome",
      bg: "#060608",
      css: "linear-gradient(95deg, #3a3f4b, #9aa4b8 50%, #f5f7ff)",
      stops: ["#13161c", "#2d3340", "#555e72", "#8b95ab", "#c8d0e0", "#eef2ff", "#ffffff"],
    },
  ];

  // Crisp 5x5 pixel bitmap font for Decode mode
  const FONT_5X5 = {
    A: ["01110", "10001", "11111", "10001", "10001"],
    B: ["11110", "10001", "11110", "10001", "11110"],
    C: ["01111", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "11110"],
    E: ["11111", "10000", "11110", "10000", "11111"],
    F: ["11111", "10000", "11110", "10000", "10000"],
    G: ["01111", "10000", "10111", "10001", "01111"],
    H: ["10001", "10001", "11111", "10001", "10001"],
    I: ["11111", "00100", "00100", "00100", "11111"],
    J: ["00111", "00010", "00010", "10010", "01100"],
    K: ["10001", "10010", "11100", "10010", "10001"],
    L: ["10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001"],
    O: ["01110", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "11110", "10000", "10000"],
    R: ["11110", "10001", "11110", "10010", "10001"],
    S: ["01111", "10000", "01110", "00001", "11110"],
    T: ["11111", "00100", "00100", "00100", "00100"],
    U: ["10001", "10001", "10001", "10001", "01110"],
    V: ["10001", "10001", "10001", "01010", "00100"],
    W: ["10001", "10001", "10101", "11011", "10001"],
    X: ["10001", "01010", "00100", "01010", "10001"],
    Y: ["10001", "01010", "00100", "00100", "00100"],
    Z: ["11111", "00010", "00100", "01000", "11111"],
    " ": ["00000", "00000", "00000", "00000", "00000"],
    "·": ["00000", "00000", "00100", "00000", "00000"],
    "-": ["00000", "00000", "11110", "00000", "00000"],
  };

  const DECODE_PHRASES = [
    "THANGA ADHAVAN",
    "AI DESIGN LAB",
    "MOTION · CODE",
    "PIXEL ENGINE",
  ];

  const GLYPHS = "01AIXTVZ#$+*=-";

  const state = {
    mode: "turbo",
    pixelSize: 4,
    speed: 1,
    paletteIdx: 0,
    paused: reducedMotion,
    time: 0,
    cols: 240,
    rows: 68,
    sparks: [],
    rainDrops: [],
    decodeIdx: 0,
    decodeTimer: 0,
    hintHidden: false,
  };

  function samplePalette(t) {
    const stops = PALETTES[state.paletteIdx].stops;
    const cl = Math.max(0, Math.min(1, t));
    const idx = Math.min(stops.length - 1, Math.floor(cl * (stops.length - 1)));
    return stops[idx];
  }

  function resizeCanvas() {
    const rect = canvasFrame.getBoundingClientRect();
    const px = Math.max(2, state.pixelSize);
    state.cols = Math.max(60, Math.floor(rect.width / px));
    state.rows = Math.max(28, Math.floor(rect.height / px));
    canvas.width = state.cols;
    canvas.height = state.rows;
    ctx.imageSmoothingEnabled = false;
    initRain();
  }

  function initRain() {
    state.rainDrops = [];
    const count = Math.max(20, Math.floor(state.cols * 0.55));
    for (let i = 0; i < count; i++) {
      state.rainDrops.push({
        x: Math.floor(Math.random() * state.cols),
        y: Math.random() * state.rows,
        v: 0.45 + Math.random() * 1.1,
        len: 4 + Math.floor(Math.random() * 10),
        hue: Math.random(),
      });
    }
  }

  function spawnBurst(gx, gy, count = 18) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 0.5 + Math.random() * 1.9;
      state.sparks.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.25,
        life: 1,
        decay: 0.02 + Math.random() * 0.032,
        t: Math.random(),
      });
    }
    if (state.sparks.length > 260) {
      state.sparks.splice(0, state.sparks.length - 260);
    }
  }

  function canvasGridFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: Math.max(0, Math.min(state.cols - 1, nx * state.cols)),
      y: Math.max(0, Math.min(state.rows - 1, ny * state.rows)),
    };
  }

  function hideHint() {
    if (!state.hintHidden && canvasHint) {
      state.hintHidden = true;
      canvasHint.classList.add("hidden");
    }
  }

  let lastMoveBurst = 0;
  canvasFrame.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - lastMoveBurst < 48) return;
    lastMoveBurst = now;
    hideHint();
    const p = canvasGridFromPointer(e);
    spawnBurst(p.x, p.y, 4);
  }, { passive: true });

  canvasFrame.addEventListener("pointerdown", (e) => {
    hideHint();
    const p = canvasGridFromPointer(e);
    spawnBurst(p.x, p.y, 26);
    if (state.mode === "decode") {
      state.decodeIdx = (state.decodeIdx + 1) % DECODE_PHRASES.length;
      state.decodeTimer = 0;
    }
  });

  function clearBg(alpha = 1) {
    ctx.fillStyle = PALETTES[state.paletteIdx].bg;
    if (alpha >= 1) {
      ctx.fillRect(0, 0, state.cols, state.rows);
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, 0, state.cols, state.rows);
      ctx.globalAlpha = 1;
    }
  }

  /* Mode 1: TURBO — high-speed neon horizon highway + speed streaks */
  function drawTurbo(dt) {
    clearBg(1);
    const { cols, rows, time } = { cols: state.cols, rows: state.rows, time: state.time };
    const horizon = Math.floor(rows * 0.42);
    const cx = cols * 0.5;

    // Distant synth sun bands
    const sunR = Math.max(6, Math.floor(rows * 0.28));
    for (let y = horizon - sunR; y <= horizon; y++) {
      if (y < 0) continue;
      const dy = (horizon - y) / sunR;
      const half = Math.floor(Math.sqrt(Math.max(0, 1 - dy * dy)) * sunR * 1.65);
      if (y % 2 === 0 || dy > 0.35) {
        ctx.fillStyle = samplePalette(0.4 + dy * 0.55);
        ctx.fillRect(Math.floor(cx - half), y, half * 2, 1);
      }
    }

    // Perspective horizontal grid lines rushing forward
    for (let i = 1; i <= 14; i++) {
      const p = ((i / 14) + (time * 0.55)) % 1;
      const depth = p * p;
      const y = Math.floor(horizon + depth * (rows - horizon));
      ctx.fillStyle = samplePalette(0.18 + depth * 0.65);
      ctx.fillRect(0, y, cols, 1);
    }

    // Perspective diagonal lanes radiating from horizon
    const lanes = 12;
    for (let i = -lanes; i <= lanes; i++) {
      if (i === 0) continue;
      const spreadBottom = i * (cols * 0.14);
      for (let step = 0; step <= 26; step++) {
        const f = step / 26;
        const x = Math.floor(cx + spreadBottom * (f * f));
        const y = Math.floor(horizon + f * (rows - horizon));
        if (x >= 0 && x < cols && y >= horizon && y < rows) {
          ctx.fillStyle = samplePalette(0.2 + Math.abs(i) / lanes * 0.45 + f * 0.28);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Crisp horizon beam
    ctx.fillStyle = samplePalette(0.95);
    ctx.fillRect(0, horizon, cols, 1);

    // Side turbo light-streaks above horizon
    const streakCount = Math.max(12, Math.floor(cols * 0.16));
    for (let i = 0; i < streakCount; i++) {
      const seed = (i * 73.17) % 1;
      const speed = 18 + (i % 7) * 9;
      const sx = Math.floor(((seed * cols * 2) - time * speed) % (cols + 20));
      const drawX = ((sx + cols + 20) % (cols + 20)) - 10;
      const sy = Math.floor((seed * 19.3 % 1) * (horizon - 3)) + 1;
      const len = 3 + (i % 5) * 2;
      ctx.fillStyle = samplePalette(0.25 + (i % 6) * 0.14);
      ctx.fillRect(drawX, sy, len, 1);
    }

    void dt;
  }

  /* Mode 2: DECODE — 5x5 pixel bitmap text scramble/reveal */
  function drawDecode(dt) {
    clearBg(1);
    state.decodeTimer += dt;
    const cycle = 4.2;
    if (state.decodeTimer > cycle) {
      state.decodeTimer -= cycle;
      state.decodeIdx = (state.decodeIdx + 1) % DECODE_PHRASES.length;
    }

    const phrase = DECODE_PHRASES[state.decodeIdx];
    const cols = state.cols;
    const rows = state.rows;
    const charW = 5;
    const gap = 1;
    const maxUnits = phrase.length * (charW + gap) - gap;
    const scale = Math.max(1, Math.min(3, Math.floor((cols * 0.88) / maxUnits), Math.floor((rows * 0.65) / 5)));
    const totalW = maxUnits * scale;
    const totalH = 5 * scale;
    const startX = Math.floor((cols - totalW) * 0.5);
    const startY = Math.floor((rows - totalH) * 0.5);

    // Subtle background matrix noise
    for (let i = 0; i < Math.floor(cols * rows * 0.015); i++) {
      const rx = Math.floor((Math.sin(i * 12.9898 + state.time * 2.1) * 43758.5453 % 1 + 1) % 1 * cols);
      const ry = Math.floor((Math.sin(i * 78.233 + state.time * 1.4) * 24634.6345 % 1 + 1) % 1 * rows);
      ctx.fillStyle = samplePalette(0.08 + ((i % 4) * 0.06));
      ctx.fillRect(rx, ry, 1, 1);
    }

    const revealProgress = Math.min(1, state.decodeTimer / 1.6);
    const scanX = Math.floor(startX + revealProgress * (totalW + 6));

    for (let ci = 0; ci < phrase.length; ci++) {
      const ch = phrase[ci];
      const charReveal = (ci + 0.5) / phrase.length;
      const locked = revealProgress >= charReveal;
      const glyphChar = locked ? ch : GLYPHS[Math.floor((state.time * 16 + ci * 3) % GLYPHS.length)];
      const mat = FONT_5X5[glyphChar] || FONT_5X5[ch] || FONT_5X5[" "];
      const gx = startX + ci * (charW + gap) * scale;
      const t = ci / Math.max(1, phrase.length - 1);

      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (mat[r][c] === "1") {
            ctx.fillStyle = locked ? samplePalette(0.28 + t * 0.72) : samplePalette(0.95);
            ctx.fillRect(gx + c * scale, startY + r * scale, scale, scale);
          } else if (!locked && Math.sin(state.time * 25 + ci + r * 3 + c) > 0.85) {
            ctx.fillStyle = samplePalette(0.18);
            ctx.fillRect(gx + c * scale, startY + r * scale, scale, scale);
          }
        }
      }
    }

    // Active decode scanline cursor
    if (revealProgress < 1) {
      ctx.fillStyle = samplePalette(1);
      ctx.fillRect(scanX, Math.max(0, startY - 3), 1, totalH + 6);
    }
  }

  /* Mode 3: WAVE — stacked neon pixel sine ribbons */
  function drawWave() {
    clearBg(1);
    const { cols, rows, time } = { cols: state.cols, rows: state.rows, time: state.time };
    const bands = 7;
    for (let b = 0; b < bands; b++) {
      const phase = b * 0.65;
      const amp = rows * (0.14 + b * 0.024);
      const base = rows * 0.5 + (b - bands * 0.5 + 0.5) * (rows * 0.055);
      for (let x = 0; x < cols; x++) {
        const nx = x / cols;
        const y = Math.floor(
          base +
          Math.sin(nx * Math.PI * 3.5 + time * (2.2 + b * 0.2) + phase) * amp * 0.65 +
          Math.cos(nx * Math.PI * 7.0 - time * 1.4 + phase) * amp * 0.22
        );
        if (y >= 0 && y < rows) {
          const t = Math.min(1, nx * 0.65 + (b / (bands - 1)) * 0.35);
          ctx.fillStyle = samplePalette(t);
          ctx.fillRect(x, y, 1, 2);
          if (y + 3 < rows && (x + b) % 4 === 0) {
            ctx.fillStyle = samplePalette(Math.max(0, t - 0.32));
            ctx.fillRect(x, y + 3, 1, 1);
          }
        }
      }
    }
  }

  /* Mode 4: RAIN — crisp digital pixel cascade */
  function drawRain(dt) {
    clearBg(0.28);
    const { cols, rows } = state;
    const step = dt * 24;
    for (const d of state.rainDrops) {
      d.y += d.v * step;
      if (d.y - d.len > rows) {
        d.y = -Math.random() * 8;
        d.x = Math.floor(Math.random() * cols);
        d.v = 0.45 + Math.random() * 1.1;
        d.len = 4 + Math.floor(Math.random() * 10);
        d.hue = Math.random();
      }
      const hx = Math.floor(d.x);
      const hy = Math.floor(d.y);
      for (let k = 0; k < d.len; k++) {
        const py = hy - k;
        if (py >= 0 && py < rows) {
          const fade = 1 - k / d.len;
          ctx.fillStyle = k === 0
            ? samplePalette(1)
            : samplePalette(Math.max(0.06, (d.hue * 0.55 + 0.12) * fade));
          ctx.fillRect(hx, py, 1, 1);
        }
      }
    }
  }

  /* Pointer sparks overlay snapped to pixel grid */
  function drawSparks(dt) {
    const scale = dt * 60;
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      s.x += s.vx * scale;
      s.y += s.vy * scale;
      s.vy += 0.045 * scale;
      s.life -= s.decay * scale;
      if (s.life <= 0) {
        state.sparks.splice(i, 1);
        continue;
      }
      ctx.fillStyle = samplePalette(Math.min(1, s.life * 0.85 + s.t * 0.2));
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.life > 0.55 ? 2 : 1, s.life > 0.55 ? 2 : 1);
    }
  }

  let lastTs = performance.now();
  function renderFrame(ts) {
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const dt = state.paused ? 0 : rawDt * state.speed;
    state.time += dt;

    if (state.mode === "turbo") drawTurbo(dt);
    else if (state.mode === "decode") drawDecode(dt);
    else if (state.mode === "wave") drawWave();
    else if (state.mode === "rain") drawRain(dt);

    drawSparks(rawDt);
    window.requestAnimationFrame(renderFrame);
  }

  // Controls binding
  document.querySelectorAll(".pill[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".pill[data-mode]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      state.mode = btn.dataset.mode;
      if (state.mode === "decode") state.decodeTimer = 0;
      if (state.mode === "rain") clearBg(1);
    });
  });

  const pixelSizeInput = document.getElementById("pixelSize");
  const pixelSizeOut = document.getElementById("pixelSizeOut");
  pixelSizeInput.addEventListener("input", () => {
    state.pixelSize = Number(pixelSizeInput.value);
    pixelSizeOut.textContent = `${state.pixelSize}px`;
    resizeCanvas();
  });

  const speedCtrl = document.getElementById("speedCtrl");
  const speedOut = document.getElementById("speedOut");
  speedCtrl.addEventListener("input", () => {
    state.speed = Number(speedCtrl.value);
    speedOut.textContent = `${state.speed.toFixed(1)}×`;
  });

  const paletteBtn = document.getElementById("paletteBtn");
  const paletteLabel = document.getElementById("paletteLabel");
  const paletteSwatch = document.getElementById("paletteSwatch");
  paletteBtn.addEventListener("click", () => {
    state.paletteIdx = (state.paletteIdx + 1) % PALETTES.length;
    const p = PALETTES[state.paletteIdx];
    paletteLabel.textContent = p.name;
    paletteSwatch.style.background = p.css;
    clearBg(1);
  });

  const playToggle = document.getElementById("playToggle");
  const playIcon = document.getElementById("playIcon");
  const playLabel = document.getElementById("playLabel");
  function syncPlayUi() {
    playToggle.setAttribute("aria-pressed", String(state.paused));
    playIcon.textContent = state.paused ? "▶" : "❚❚";
    playLabel.textContent = state.paused ? "Play" : "Pause";
  }
  playToggle.addEventListener("click", () => {
    state.paused = !state.paused;
    syncPlayUi();
  });
  syncPlayUi();

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  clearBg(1);
  window.requestAnimationFrame(renderFrame);

  /* ------------------------------------------------------------
   * 4. Watermark Backdrop Tester
   * ------------------------------------------------------------ */
  const testerStage = document.getElementById("testerStage");
  const testerImg = document.getElementById("testerImg");
  const stageLabel = document.getElementById("stageLabel");
  const wmOpacity = document.getElementById("wmOpacity");
  const wmOpacityOut = document.getElementById("wmOpacityOut");

  const BACKDROP_META = {
    obsidian: "Obsidian · #07070a",
    slate: "Slate · #1f2634",
    alpha: "Alpha Grid · Transparent",
    daylight: "Daylight · #f4f6fa",
  };

  document.querySelectorAll(".bpill[data-backdrop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".bpill[data-backdrop]").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const key = btn.dataset.backdrop;
      testerStage.className = `tester-stage backdrop-${key}`;
      stageLabel.textContent = BACKDROP_META[key] || key;
    });
  });

  wmOpacity.addEventListener("input", () => {
    const val = Number(wmOpacity.value);
    wmOpacityOut.textContent = `${val}%`;
    testerImg.style.opacity = String(val / 100);
  });

  /* ------------------------------------------------------------
   * 5. Editable Moments Timeline + Copy LinkedIn Summary
   * ------------------------------------------------------------ */
  const STORAGE_KEY = "ta_moments_v1";
  const DEFAULT_MOMENTS = [
    {
      date: "Dec 2026",
      title: "THANGA ADHAVAN Brand System & Pixel Lab",
      impact: "Shipped a zero-build metallic neon identity with an interactive HTML5 pixelated shader showcase on GitHub Pages.",
    },
    {
      date: "Dec 2026",
      title: "VeriSight Biometric Telemetry",
      impact: "Built local WebGL facial telemetry and cognitive load instrumentation (TypeScript, open source on GitHub).",
    },
    {
      date: "2025 – 2029",
      title: "B.Tech in Artificial Intelligence · SEC Chennai",
      impact: "Pursuing AI engineering (CGPA 8.51/10) alongside frontend AI design, app building, SVG animation, and AI automations.",
    },
  ];

  let moments = loadMoments();
  const momentsList = document.getElementById("momentsList");

  function loadMoments() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {
      /* ignore storage restrictions */
    }
    return DEFAULT_MOMENTS.map((m) => ({ ...m }));
  }

  function saveMoments() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(moments));
    } catch (_) {
      /* ignore */
    }
  }

  function autoResize(el) {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

  function renderMoments() {
    momentsList.innerHTML = "";
    moments.forEach((m, idx) => {
      const li = document.createElement("li");
      li.className = "moment-item";

      const dateInput = document.createElement("input");
      dateInput.type = "text";
      dateInput.className = "moment-field moment-date";
      dateInput.value = m.date;
      dateInput.placeholder = "DATE";
      dateInput.setAttribute("aria-label", `Milestone ${idx + 1} date`);
      dateInput.addEventListener("input", () => {
        moments[idx].date = dateInput.value;
        saveMoments();
      });

      const content = document.createElement("div");
      content.className = "moment-content";

      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.className = "moment-field moment-title";
      titleInput.value = m.title;
      titleInput.placeholder = "Project or achievement title";
      titleInput.setAttribute("aria-label", `Milestone ${idx + 1} title`);
      titleInput.addEventListener("input", () => {
        moments[idx].title = titleInput.value;
        saveMoments();
      });

      const impactInput = document.createElement("textarea");
      impactInput.className = "moment-field moment-impact";
      impactInput.rows = 1;
      impactInput.value = m.impact;
      impactInput.placeholder = "Short impact or outcome";
      impactInput.setAttribute("aria-label", `Milestone ${idx + 1} impact`);
      impactInput.addEventListener("input", () => {
        moments[idx].impact = impactInput.value;
        autoResize(impactInput);
        saveMoments();
      });

      content.appendChild(titleInput);
      content.appendChild(impactInput);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "moment-del";
      delBtn.textContent = "×";
      delBtn.title = "Remove moment";
      delBtn.setAttribute("aria-label", `Remove milestone ${idx + 1}`);
      delBtn.addEventListener("click", () => {
        moments.splice(idx, 1);
        saveMoments();
        renderMoments();
      });

      li.appendChild(dateInput);
      li.appendChild(content);
      li.appendChild(delBtn);
      momentsList.appendChild(li);
      autoResize(impactInput);
    });
  }

  document.getElementById("addMomentBtn").addEventListener("click", () => {
    moments.unshift({
      date: "Dec 2026",
      title: "New milestone",
      impact: "Add a crisp one-line impact metric or outcome.",
    });
    saveMoments();
    renderMoments();
    const firstTitle = momentsList.querySelector(".moment-title");
    if (firstTitle) firstTitle.focus();
  });

  document.getElementById("resetMomentsBtn").addEventListener("click", () => {
    moments = DEFAULT_MOMENTS.map((m) => ({ ...m }));
    saveMoments();
    renderMoments();
    showToast("Moments restored");
  });

  document.getElementById("copySummaryBtn").addEventListener("click", async () => {
    const lines = moments
      .filter((m) => m.title.trim() || m.impact.trim())
      .map((m) => `• ${m.date.trim()}: ${m.title.trim()}${m.impact.trim() ? " — " + m.impact.trim() : ""}`);
    const summary = [
      "Recent builds & milestones:",
      "",
      ...lines,
      "",
      "Building at the intersection of AI engineering, frontend AI design, motion graphics, and automation.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      showToast("LinkedIn summary copied");
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = summary;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("LinkedIn summary copied");
    }
  });

  renderMoments();
})();
