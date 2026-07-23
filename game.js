/* Peppa Pig — Golden Boots Splash!
 * A cheerful click/tap game. Pick Peppa or one of her friends and splash in
 * every muddy puddle you can find. Land in a sparkly golden puddle to win
 * golden wellington boots — they double your splash score for a few seconds!
 *
 * Theme music is the provided mp3; splash / jump / cheer / chime / voice
 * sounds and the main-menu jingle are synthesised with the Web Audio API,
 * so no extra sound assets are needed.
 */

(() => {
  "use strict";

  // ---- Canvas ----------------------------------------------------------
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 900
  const H = canvas.height;  // 600
  const GROUND_Y = H * 0.72;

  // ---- DOM -------------------------------------------------------------
  const hud = document.getElementById("hud");
  const scoreEl = document.getElementById("score");
  const timeEl = document.getElementById("time");
  const bestEl = document.getElementById("best");
  const goldenBadge = document.getElementById("golden-badge");
  const goldenTimeEl = document.getElementById("golden-time");
  const startScreen = document.getElementById("start-screen");
  const overScreen = document.getElementById("over-screen");
  const finalScoreEl = document.getElementById("final-score");
  const finalEmojiEl = document.getElementById("final-emoji");
  const bestMsgEl = document.getElementById("best-msg");
  const startBtn = document.getElementById("start-btn");
  const againBtn = document.getElementById("again-btn");
  const soundToggle = document.getElementById("sound-toggle");
  const theme = document.getElementById("theme");
  const charSelectEl = document.getElementById("character-select");

  // ---- Game constants --------------------------------------------------
  const GAME_SECONDS = 60;
  const MAX_PUDDLES = 4;
  const PUDDLE_LIFETIME = 3.2;        // seconds a mud puddle stays before fading
  const PUDDLE_LIFETIME_GOLDEN = 4.5; // golden puddles linger a little longer
  const GOLDEN_CHANCE = 0.28;         // chance a new puddle is a golden one
  const GOLDEN_BOOTS_SECONDS = 6;     // how long golden boots double your score
  const SPAWN_EVERY_START = 1.1;      // seconds between spawns at start
  const SPAWN_EVERY_MIN = 0.55;       // fastest spawn rate

  // ---- Characters — Peppa and her friends -------------------------------
  const CHARACTERS = [
    { id: "peppa", name: "Peppa", emoji: "🐷", skin: "#f6a6c9", line: "#e06aa0", cheek: "#f26fae", outfit: "#e2231a", outfitLine: "#a3160f", earStyle: "pig", scale: 1, voiceBase: 520 },
    { id: "george", name: "George", emoji: "🐷", skin: "#f8b6d3", line: "#dd80ab", cheek: "#f597c0", outfit: "#3aa0dc", outfitLine: "#1f6fa8", earStyle: "pig", scale: 0.8, voiceBase: 700 },
    { id: "suzy", name: "Suzy Sheep", emoji: "🐑", skin: "#fbfbfb", line: "#cfcfcf", cheek: "#ffc2d6", outfit: "#9b6fd1", outfitLine: "#6a45a0", earStyle: "wool", scale: 1, voiceBase: 480 },
    { id: "danny", name: "Danny Dog", emoji: "🐶", skin: "#a9c1cf", line: "#7893a2", cheek: "#ffc2c2", outfit: "#f5a623", outfitLine: "#c97e10", earStyle: "floppy", scale: 1.05, voiceBase: 360 },
    { id: "pedro", name: "Pedro Pony", emoji: "🐴", skin: "#f3c98a", line: "#cf9f57", cheek: "#f4a4a0", outfit: "#6ab150", outfitLine: "#4a8235", earStyle: "mane", maneColor: "#c97e10", scale: 1.05, voiceBase: 430 },
  ];

  let selectedCharId = localStorage.getItem("peppa_char") || "peppa";
  if (!CHARACTERS.some((c) => c.id === selectedCharId)) selectedCharId = "peppa";
  function currentChar() {
    return CHARACTERS.find((c) => c.id === selectedCharId) || CHARACTERS[0];
  }

  // ---- State -----------------------------------------------------------
  let state = "start"; // start | playing | over
  let score = 0;
  let timeLeft = GAME_SECONDS;
  let best = Number(localStorage.getItem("peppa_best") || 0);
  let puddles = [];
  let splashes = [];
  let popups = [];
  let clouds = [];
  let spawnTimer = 0;
  let lastTs = 0;
  let soundOn = true;

  bestEl.textContent = best;

  // ---- Hero (the character currently being played) ----------------------
  const hero = {
    x: W / 2,
    y: GROUND_Y,
    targetX: W / 2,
    vy: 0,
    jumping: false,
    facing: 1,
    squash: 0,
    happy: 0,          // timer for happy bounce
    goldenActive: false,
    goldenTimer: 0,
    sparklePhase: 0,
  };

  // ---- Colour helper -----------------------------------------------------
  function shade(hex, percent) {
    const num = parseInt(hex.slice(1), 16);
    let r = (num >> 16) + Math.round(255 * percent);
    let g = ((num >> 8) & 0xff) + Math.round(255 * percent);
    let b = (num & 0xff) + Math.round(255 * percent);
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    return "#" + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
  }

  // ---- Audio (Web Audio synth for effects & menu music) ------------------
  let actx = null;
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }

  function tone(freq, dur, type = "sine", vol = 0.2, slideTo = null) {
    if (!soundOn) return;
    const ac = audio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function playJump() {
    tone(320, 0.18, "square", 0.12, 620);
  }

  function playSplash() {
    if (!soundOn) return;
    const ac = audio();
    if (!ac) return;
    const dur = 0.35;
    const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      data[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.35, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, ac.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, ac.currentTime + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
    tone(700, 0.12, "sine", 0.1, 1000);
  }

  function playGoldenChime() {
    [0, 0.09, 0.18].forEach((d, i) =>
      setTimeout(
        () => tone(660 + i * 220, 0.22, "triangle", 0.17, (660 + i * 220) * 1.4),
        d * 1000
      )
    );
  }

  function playVoice(char, excited) {
    if (!soundOn) return;
    const base = char.voiceBase;
    tone(base, 0.09, "sine", 0.1, base * 0.75);
    setTimeout(
      () => tone(base * (excited ? 1.3 : 1.1), 0.11, "sine", 0.09, base * (excited ? 1.5 : 1.1) * 0.8),
      70
    );
  }

  function playCheer() {
    [0, 0.12, 0.24].forEach((d, i) =>
      setTimeout(() => tone(523 + i * 130, 0.2, "triangle", 0.14), d * 1000)
    );
  }

  // ---- Main-menu jingle ---------------------------------------------------
  const MENU_MELODY = [
    { f: 523.25, d: 0.22 }, { f: 587.33, d: 0.22 }, { f: 659.25, d: 0.22 }, { f: 783.99, d: 0.32 },
    { f: 659.25, d: 0.22 }, { f: 587.33, d: 0.22 }, { f: 523.25, d: 0.42 }, { f: 0, d: 0.3 },
  ];
  let menuTimer = null;
  let menuStep = 0;
  function menuTick() {
    if ((state !== "start" && state !== "over") || !soundOn) {
      menuTimer = null;
      return;
    }
    const note = MENU_MELODY[menuStep % MENU_MELODY.length];
    if (note.f > 0) tone(note.f, note.d * 0.9, "triangle", 0.09);
    menuStep++;
    menuTimer = setTimeout(menuTick, note.d * 1000);
  }
  function startMenuMusic() {
    if (menuTimer) return;
    menuStep = 0;
    menuTick();
  }
  function stopMenuMusic() {
    if (menuTimer) {
      clearTimeout(menuTimer);
      menuTimer = null;
    }
  }
  function unlockAudioOnce() {
    audio();
    if ((state === "start" || state === "over") && soundOn) startMenuMusic();
  }
  document.addEventListener("pointerdown", unlockAudioOnce, { once: true });
  document.addEventListener("keydown", unlockAudioOnce, { once: true });

  // ---- Clouds ------------------------------------------------------------
  function initClouds() {
    clouds = [];
    for (let i = 0; i < 4; i++) {
      clouds.push({
        x: Math.random() * W,
        y: 40 + Math.random() * (GROUND_Y * 0.5),
        s: 0.7 + Math.random() * 0.8,
        v: 6 + Math.random() * 10,
      });
    }
  }
  initClouds();

  // ---- Puddles -------------------------------------------------------------
  function spawnPuddle() {
    if (puddles.length >= MAX_PUDDLES) return;
    const rx = 42 + Math.random() * 26;
    const margin = rx + 30;
    const x = margin + Math.random() * (W - margin * 2);
    for (const p of puddles) {
      if (Math.abs(p.x - x) < 90) return;
    }
    const y = GROUND_Y + 30 + Math.random() * (H - GROUND_Y - 70);
    const canBeGolden = !puddles.some((p) => p.golden);
    const golden = canBeGolden && Math.random() < GOLDEN_CHANCE;
    puddles.push({
      x, y, rx,
      ry: rx * 0.42,
      life: golden ? PUDDLE_LIFETIME_GOLDEN : PUDDLE_LIFETIME,
      born: 0,
      wobble: Math.random() * Math.PI * 2,
      golden,
    });
  }

  function spawnInterval() {
    const t = 1 - timeLeft / GAME_SECONDS; // 0 -> 1 as time runs out
    return SPAWN_EVERY_START - (SPAWN_EVERY_START - SPAWN_EVERY_MIN) * t;
  }

  // ---- Splash particles & score popups --------------------------------------
  function makeSplash(x, y) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * (0.15 + Math.random() * 0.7));
      const dir = Math.random() < 0.5 ? -1 : 1;
      const sp = 120 + Math.random() * 220;
      splashes.push({
        x, y,
        vx: Math.cos(a) * sp * dir,
        vy: -Math.sin(a) * sp,
        r: 3 + Math.random() * 5,
        life: 0.6 + Math.random() * 0.3,
        age: 0,
      });
    }
  }

  function makePopup(x, y, text, color) {
    popups.push({ x, y, text, color, age: 0, life: 1.1 });
  }

  // ---- Input -----------------------------------------------------------
  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x: cx * (W / rect.width), y: cy * (H / rect.height) };
  }

  function handleTap(e) {
    if (state !== "playing") return;
    e.preventDefault();
    const { x, y } = pointerPos(e);
    let hit = null, hitDist = Infinity;
    for (const p of puddles) {
      const dx = (x - p.x) / (p.rx + 18);
      const dy = (y - p.y) / (p.ry + 24);
      const d = dx * dx + dy * dy;
      if (d <= 1 && d < hitDist) { hit = p; hitDist = d; }
    }
    if (hit) {
      hero.targetX = hit.x;
      hero.facing = hit.x >= hero.x ? 1 : -1;
      hit.pending = true;
      hit.life = Math.max(hit.life, 0.6);
      if (!hero.jumping) {
        hero.jumping = true;
        hero.vy = -560;
        playJump();
      }
    }
  }

  canvas.addEventListener("mousedown", handleTap);
  canvas.addEventListener("touchstart", handleTap, { passive: false });

  // ---- Sound toggle ------------------------------------------------------
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? "🔊" : "🔇";
    if (soundOn) {
      if (state === "playing") theme.play().catch(() => {});
      else startMenuMusic();
    } else {
      theme.pause();
      stopMenuMusic();
    }
  });

  // ---- Character select --------------------------------------------------
  function buildCharacterSelect() {
    CHARACTERS.forEach((char) => {
      const btn = document.createElement("button");
      btn.className = "char-btn" + (char.id === selectedCharId ? " selected" : "");
      btn.type = "button";
      btn.dataset.char = char.id;

      const iconCanvas = document.createElement("canvas");
      iconCanvas.width = 48;
      iconCanvas.height = 48;
      const ig = iconCanvas.getContext("2d");
      drawCritter(ig, 24, 36, 0.5, char, {
        facing: 1, squashX: 1, squashY: 1, bounceY: 0, happy: 0, goldenActive: false, sparklePhase: 0,
      });

      const label = document.createElement("span");
      label.textContent = char.name;

      btn.appendChild(iconCanvas);
      btn.appendChild(label);
      btn.addEventListener("click", () => {
        selectedCharId = char.id;
        localStorage.setItem("peppa_char", char.id);
        charSelectEl.querySelectorAll(".char-btn").forEach((b) =>
          b.classList.toggle("selected", b.dataset.char === char.id)
        );
      });
      charSelectEl.appendChild(btn);
    });
  }

  // ---- Game flow -------------------------------------------------------
  function startGame() {
    state = "playing";
    score = 0;
    timeLeft = GAME_SECONDS;
    puddles = [];
    splashes = [];
    popups = [];
    spawnTimer = 0;
    hero.x = hero.targetX = W / 2;
    hero.y = GROUND_Y;
    hero.vy = 0;
    hero.jumping = false;
    hero.happy = 0;
    hero.goldenActive = false;
    hero.goldenTimer = 0;
    hero.sparklePhase = 0;
    scoreEl.textContent = 0;
    timeEl.textContent = GAME_SECONDS;
    goldenBadge.classList.add("hidden");
    startScreen.classList.add("hidden");
    overScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    stopMenuMusic();
    audio(); // unlock audio on user gesture
    if (soundOn) {
      theme.currentTime = 0;
      theme.volume = 0.5;
      theme.play().catch(() => {});
    }
    spawnPuddle();
  }

  function endGame() {
    state = "over";
    theme.pause();
    hud.classList.add("hidden");
    finalScoreEl.textContent = score;
    finalEmojiEl.textContent = currentChar().emoji;
    const isBest = score > best;
    if (isBest) {
      best = score;
      localStorage.setItem("peppa_best", String(best));
      bestEl.textContent = best;
      bestMsgEl.textContent = "🎉 New best score! Snort snort!";
    } else {
      bestMsgEl.textContent = "🏆 Best: " + best;
    }
    overScreen.classList.remove("hidden");
    if (soundOn) {
      playCheer();
      startMenuMusic();
    }
  }

  startBtn.addEventListener("click", startGame);
  againBtn.addEventListener("click", startGame);
  buildCharacterSelect();

  // ---- Update ----------------------------------------------------------
  function update(dt) {
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x - 60 * c.s > W) c.x = -60 * c.s;
    }

    if (state === "playing") {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        timeEl.textContent = 0;
        endGame();
      } else {
        timeEl.textContent = Math.ceil(timeLeft);
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPuddle();
        spawnTimer = spawnInterval();
      }

      for (const p of puddles) {
        p.born += dt;
        p.wobble += dt * 3;
        if (!p.pending) p.life -= dt;
      }
      puddles = puddles.filter((p) => p.life > 0);

      const dx = hero.targetX - hero.x;
      hero.x += dx * Math.min(1, dt * 9);

      if (hero.jumping) {
        hero.vy += 1500 * dt; // gravity
        hero.y += hero.vy * dt;
        if (hero.y >= GROUND_Y) {
          hero.y = GROUND_Y;
          hero.jumping = false;
          hero.vy = 0;
          hero.squash = 1;

          let splashed = false;
          let goldenHit = false;
          let gained = 0;
          for (const p of puddles) {
            if (p.pending && Math.abs(p.x - hero.x) < p.rx + 30) {
              makeSplash(p.x, p.y);
              if (p.golden) {
                goldenHit = true;
                gained += 5;
                hero.goldenActive = true;
                hero.goldenTimer = GOLDEN_BOOTS_SECONDS;
              } else {
                gained += hero.goldenActive ? 2 : 1;
              }
              splashed = true;
              p.life = 0;
            }
          }
          if (splashed) {
            score += gained;
            scoreEl.textContent = score;
            hero.happy = 0.5;
            const char = currentChar();
            if (goldenHit) {
              makePopup(hero.x, hero.y - 60, "+5 GOLDEN BOOTS!", "#a3720a");
              playGoldenChime();
              playVoice(char, true);
            } else {
              makePopup(hero.x, hero.y - 60, "+" + gained, hero.goldenActive ? "#a3720a" : "#2f6fb0");
              playSplash();
              playVoice(char, false);
            }
          }
          puddles = puddles.filter((p) => p.life > 0);
        }
      }

      if (hero.goldenActive) {
        hero.goldenTimer -= dt;
        hero.sparklePhase += dt * 4;
        if (hero.goldenTimer <= 0) {
          hero.goldenTimer = 0;
          hero.goldenActive = false;
        }
      }
      goldenBadge.classList.toggle("hidden", !hero.goldenActive);
      if (hero.goldenActive) goldenTimeEl.textContent = Math.ceil(hero.goldenTimer);
    }

    if (hero.squash > 0) hero.squash = Math.max(0, hero.squash - dt * 4);
    if (hero.happy > 0) hero.happy = Math.max(0, hero.happy - dt);

    for (const s of splashes) {
      s.age += dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    splashes = splashes.filter((s) => s.age < s.life);

    for (const p of popups) p.age += dt;
    popups = popups.filter((p) => p.age < p.life);
  }

  // ---- Drawing ---------------------------------------------------------
  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, "#8fd3ff");
    sky.addColorStop(1, "#d6f0ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

    ctx.fillStyle = "#ffe36b";
    ctx.beginPath();
    ctx.arc(W - 90, 90, 46, 0, Math.PI * 2);
    ctx.fill();

    for (const c of clouds) drawCloud(c.x, c.y, c.s);

    ctx.fillStyle = "#8ccf3f";
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(W * 0.5, GROUND_Y - 40, W, GROUND_Y);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#7bbd34";
    ctx.fillRect(0, GROUND_Y + 6, W, 6);
  }

  function drawCloud(x, y, s) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y + 4 * s, 28 * s, 0, Math.PI * 2);
    ctx.arc(x + 52 * s, y, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 26 * s, y - 14 * s, 20 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStar(g, cx, cy, r, phase) {
    g.save();
    g.translate(cx, cy);
    g.rotate(phase);
    g.fillStyle = "#fff8d8";
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a + Math.PI / 4) * r * 0.35, Math.sin(a + Math.PI / 4) * r * 0.35);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawPuddle(p) {
    const fade = p.pending ? 1 : Math.min(1, p.life / 0.8);
    const grow = Math.min(1, p.born / 0.3);
    const wob = Math.sin(p.wobble) * 2;
    const r = (v) => Math.max(0.5, v);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);

    if (p.golden) {
      const halo = ctx.createRadialGradient(0, 0, p.rx * 0.2, 0, 0, p.rx * 1.6);
      halo.addColorStop(0, "rgba(255,224,130,0.55)");
      halo.addColorStop(1, "rgba(255,224,130,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx * 1.6, p.ry * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = p.golden ? "#a9781c" : "#6b4a2b";
    ctx.beginPath();
    ctx.ellipse(0, 0, r((p.rx + 6) * grow), r((p.ry + 5) * grow + wob), 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -p.ry, 0, p.ry);
    if (p.golden) {
      g.addColorStop(0, "#ffe9a8");
      g.addColorStop(1, "#d9a02a");
    } else {
      g.addColorStop(0, "#9c6b3a");
      g.addColorStop(1, "#5f3f22");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r(p.rx * grow), r(p.ry * grow + wob), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(-p.rx * 0.3, -p.ry * 0.3, p.rx * 0.3, p.ry * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fill();

    if (p.golden) {
      drawStar(ctx, -p.rx * 0.35, -p.ry * 1.4, 5, p.wobble);
      drawStar(ctx, p.rx * 0.4, -p.ry * 1.7, 4, -p.wobble * 1.3);
      drawStar(ctx, 0, -p.ry * 2.1, 3.4, p.wobble * 0.8);
    }

    ctx.restore();
  }

  function drawSplash(s) {
    const a = 1 - s.age / s.life;
    ctx.fillStyle = `rgba(120,85,50,${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPopup(p) {
    const t = p.age / p.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.font = "bold 20px 'Comic Sans MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.strokeText(p.text, p.x, p.y - t * 40);
    ctx.fillText(p.text, p.x, p.y - t * 40);
    ctx.restore();
  }

  // ---- Draw a character (Peppa or a friend) -----------------------------
  function drawEars(g, char, LINE, SKIN) {
    g.fillStyle = SKIN;
    g.strokeStyle = LINE;
    g.lineWidth = 2.5;
    switch (char.earStyle) {
      case "floppy":
        g.beginPath();
        g.moveTo(-14, -46);
        g.quadraticCurveTo(-26, -38, -22, -20);
        g.quadraticCurveTo(-14, -24, -10, -42);
        g.closePath();
        g.fill();
        g.stroke();
        break;
      case "wool":
        [[-10, -58], [2, -62], [-18, -52]].forEach(([ex, ey]) => {
          g.beginPath();
          g.arc(ex, ey, 9, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        });
        break;
      case "mane":
        g.beginPath();
        g.moveTo(-8, -50);
        g.quadraticCurveTo(-8, -60, 0, -56);
        g.quadraticCurveTo(-2, -50, -8, -50);
        g.fill();
        g.stroke();
        break;
      case "pig":
      default:
        g.beginPath();
        g.moveTo(-6, -50);
        g.quadraticCurveTo(-4, -62, 4, -58);
        g.quadraticCurveTo(2, -50, -6, -50);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(-16, -49);
        g.quadraticCurveTo(-16, -61, -8, -58);
        g.quadraticCurveTo(-10, -50, -16, -49);
        g.fill();
        g.stroke();
    }
  }

  function drawCritter(g, x, y, baseScale, char, anim) {
    const {
      facing = 1, squashX = 1, squashY = 1, bounceY = 0,
      happy = 0, goldenActive = false, sparklePhase = 0,
    } = anim;

    g.save();
    g.translate(x, y + bounceY);
    g.scale(facing * squashX, squashY);
    const scale = 1.15 * baseScale * (char.scale || 1);
    g.scale(scale, scale);

    g.save();
    g.setTransform(1, 0, 0, 1, x, y + 6);
    g.fillStyle = "rgba(0,0,0,0.15)";
    g.beginPath();
    g.ellipse(0, 0, 34 * baseScale, 8 * baseScale, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    const SKIN = char.skin, LINE = char.line, CHEEK = char.cheek;
    const OUTFIT = char.outfit, OUTFIT_LINE = char.outfitLine;
    const SNOUT = char.snout || shade(char.skin, -0.08);

    // legs
    g.strokeStyle = SKIN;
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-8, 6); g.lineTo(-8, 24);
    g.moveTo(8, 6); g.lineTo(8, 24);
    g.stroke();

    // shoes — golden and sparkly once golden boots are won
    if (goldenActive) {
      const shine = 0.6 + 0.4 * Math.sin(sparklePhase * 6);
      const gGrad = g.createLinearGradient(-19, 20, 19, 30);
      gGrad.addColorStop(0, "#fff3b0");
      gGrad.addColorStop(0.5, "#ffd24d");
      gGrad.addColorStop(1, "#c98f0e");
      g.fillStyle = gGrad;
      g.beginPath();
      g.ellipse(-11, 25, 9, 4.6, 0, 0, Math.PI * 2);
      g.ellipse(11, 25, 9, 4.6, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = shine;
      drawStar(g, -11, 18, 3.2, sparklePhase);
      drawStar(g, 11, 18, 3.2, -sparklePhase);
      g.globalAlpha = 1;
    } else {
      g.fillStyle = "#2b2b2b";
      g.beginPath();
      g.ellipse(-11, 25, 8, 4, 0, 0, Math.PI * 2);
      g.ellipse(11, 25, 8, 4, 0, 0, Math.PI * 2);
      g.fill();
    }

    // outfit
    g.fillStyle = OUTFIT;
    g.beginPath();
    g.moveTo(-4, -12);
    g.lineTo(4, -12);
    g.lineTo(20, 12);
    g.lineTo(-20, 12);
    g.closePath();
    g.fill();
    g.strokeStyle = OUTFIT_LINE;
    g.lineWidth = 1.5;
    g.stroke();

    // arms
    g.strokeStyle = SKIN;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-14, -6); g.lineTo(-26, 2);
    g.moveTo(14, -6); g.lineTo(26, 2);
    g.stroke();

    // pony mane (drawn behind the head)
    if (char.earStyle === "mane") {
      g.fillStyle = char.maneColor || LINE;
      g.beginPath();
      g.moveTo(-4, -54); g.lineTo(2, -66); g.lineTo(8, -52);
      g.lineTo(14, -64); g.lineTo(18, -50);
      g.closePath();
      g.fill();
    }

    // head — the classic Peppa-verse round cheek + snout profile
    g.fillStyle = SKIN;
    g.strokeStyle = LINE;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-2, -50);
    g.bezierCurveTo(-34, -50, -40, -18, -20, -12);
    g.bezierCurveTo(-6, -8, 10, -10, 22, -18);
    g.bezierCurveTo(30, -22, 40, -26, 44, -34);
    g.bezierCurveTo(48, -40, 44, -50, 34, -50);
    g.bezierCurveTo(30, -50, 26, -46, 22, -44);
    g.bezierCurveTo(14, -54, 4, -54, -2, -50);
    g.closePath();
    g.fill();
    g.stroke();

    drawEars(g, char, LINE, SKIN);

    // snout
    g.fillStyle = SNOUT;
    g.beginPath();
    g.ellipse(38, -34, 8, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = LINE;
    g.beginPath();
    g.ellipse(36, -34, 1.6, 2.4, 0, 0, Math.PI * 2);
    g.ellipse(41, -34, 1.6, 2.4, 0, 0, Math.PI * 2);
    g.fill();

    // eyes
    const blink = happy > 0;
    g.fillStyle = "#fff";
    g.strokeStyle = LINE;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(8, -40, 6, 0, Math.PI * 2);
    g.arc(22, -40, 6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#1c1c1c";
    if (blink) {
      g.fillRect(6, -41, 5, 1.6);
      g.fillRect(20, -41, 5, 1.6);
    } else {
      g.beginPath();
      g.arc(9, -40, 2.4, 0, Math.PI * 2);
      g.arc(23, -40, 2.4, 0, Math.PI * 2);
      g.fill();
    }

    // rosy cheek
    g.fillStyle = CHEEK;
    g.beginPath();
    g.arc(-6, -28, 6, 0, Math.PI * 2);
    g.fill();

    // smile
    g.strokeStyle = LINE;
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(20, -24, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();

    g.restore();
  }

  // ---- Render ----------------------------------------------------------
  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    puddles.slice().sort((a, b) => a.y - b.y).forEach(drawPuddle);

    const bounce = hero.happy > 0 ? Math.sin(hero.happy * 30) * 4 : 0;
    const squashY = 1 - hero.squash * 0.18;
    const squashX = 1 + hero.squash * 0.18;
    drawCritter(ctx, hero.x, hero.y, 1, currentChar(), {
      facing: hero.facing,
      squashX, squashY,
      bounceY: bounce,
      happy: hero.happy,
      goldenActive: hero.goldenActive,
      sparklePhase: hero.sparklePhase,
    });

    splashes.forEach(drawSplash);
    popups.forEach(drawPopup);
  }

  // ---- Loop ------------------------------------------------------------
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.05) dt = 0.05; // clamp
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
