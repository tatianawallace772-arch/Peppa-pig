/* Peppa Pig — Muddy Puddles!
 * A cheerful click/tap game. Help Peppa splash in every muddy puddle.
 * Theme music is the provided mp3; splash / jump / cheer sounds are
 * synthesised with the Web Audio API so no extra assets are needed.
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
  const startScreen = document.getElementById("start-screen");
  const overScreen = document.getElementById("over-screen");
  const finalScoreEl = document.getElementById("final-score");
  const bestMsgEl = document.getElementById("best-msg");
  const startBtn = document.getElementById("start-btn");
  const againBtn = document.getElementById("again-btn");
  const soundToggle = document.getElementById("sound-toggle");
  const theme = document.getElementById("theme");

  // ---- Game constants --------------------------------------------------
  const GAME_SECONDS = 60;
  const MAX_PUDDLES = 4;
  const PUDDLE_LIFETIME = 3.2;     // seconds a puddle stays before fading
  const SPAWN_EVERY_START = 1.1;   // seconds between spawns at start
  const SPAWN_EVERY_MIN = 0.55;    // fastest spawn rate

  // ---- State -----------------------------------------------------------
  let state = "start"; // start | playing | over
  let score = 0;
  let timeLeft = GAME_SECONDS;
  let best = Number(localStorage.getItem("peppa_best") || 0);
  let puddles = [];
  let splashes = [];
  let clouds = [];
  let spawnTimer = 0;
  let lastTs = 0;
  let soundOn = true;

  bestEl.textContent = best;

  // ---- Peppa -----------------------------------------------------------
  const peppa = {
    x: W / 2,
    y: GROUND_Y,
    targetX: W / 2,
    vy: 0,
    jumping: false,
    facing: 1,
    squash: 0,
    happy: 0, // timer for happy bounce
  };

  // ---- Audio (Web Audio synth for effects) -----------------------------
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
    // Noise burst = splash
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
    // little happy blip on top
    tone(700, 0.12, "sine", 0.1, 1000);
  }

  function playCheer() {
    [0, 0.12, 0.24].forEach((d, i) =>
      setTimeout(() => tone(523 + i * 130, 0.2, "triangle", 0.14), d * 1000)
    );
  }

  // ---- Clouds ----------------------------------------------------------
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

  // ---- Puddles ---------------------------------------------------------
  function spawnPuddle() {
    if (puddles.length >= MAX_PUDDLES) return;
    const rx = 42 + Math.random() * 26;
    const margin = rx + 30;
    const x = margin + Math.random() * (W - margin * 2);
    // keep off-screen from existing puddles a bit
    for (const p of puddles) {
      if (Math.abs(p.x - x) < 90) return;
    }
    const y = GROUND_Y + 30 + Math.random() * (H - GROUND_Y - 70);
    puddles.push({
      x, y, rx,
      ry: rx * 0.42,
      life: PUDDLE_LIFETIME,
      born: 0,
      wobble: Math.random() * Math.PI * 2,
    });
  }

  function spawnInterval() {
    const t = 1 - timeLeft / GAME_SECONDS; // 0 -> 1 as time runs out
    return SPAWN_EVERY_START - (SPAWN_EVERY_START - SPAWN_EVERY_MIN) * t;
  }

  // ---- Splash particles ------------------------------------------------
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
    // find closest puddle under the tap
    let hit = null, hitDist = Infinity;
    for (const p of puddles) {
      const dx = (x - p.x) / (p.rx + 18);
      const dy = (y - p.y) / (p.ry + 24);
      const d = dx * dx + dy * dy;
      if (d <= 1 && d < hitDist) { hit = p; hitDist = d; }
    }
    if (hit) {
      peppa.targetX = hit.x;
      peppa.facing = hit.x >= peppa.x ? 1 : -1;
      hit.pending = true; // will splash when Peppa lands
      hit.life = Math.max(hit.life, 0.6);
      if (!peppa.jumping) {
        peppa.jumping = true;
        peppa.vy = -560;
        playJump();
      }
    }
  }

  canvas.addEventListener("mousedown", handleTap);
  canvas.addEventListener("touchstart", handleTap, { passive: false });

  // ---- Sound toggle ----------------------------------------------------
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? "🔊" : "🔇";
    if (soundOn) {
      if (state === "playing") theme.play().catch(() => {});
    } else {
      theme.pause();
    }
  });

  // ---- Game flow -------------------------------------------------------
  function startGame() {
    state = "playing";
    score = 0;
    timeLeft = GAME_SECONDS;
    puddles = [];
    splashes = [];
    spawnTimer = 0;
    peppa.x = peppa.targetX = W / 2;
    peppa.y = GROUND_Y;
    peppa.vy = 0;
    peppa.jumping = false;
    peppa.happy = 0;
    scoreEl.textContent = 0;
    timeEl.textContent = GAME_SECONDS;
    startScreen.classList.add("hidden");
    overScreen.classList.add("hidden");
    hud.classList.remove("hidden");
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
    if (soundOn) playCheer();
  }

  startBtn.addEventListener("click", startGame);
  againBtn.addEventListener("click", startGame);

  // ---- Update ----------------------------------------------------------
  function update(dt) {
    // clouds always drift
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x - 60 * c.s > W) c.x = -60 * c.s;
    }

    if (state === "playing") {
      // timer
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        timeEl.textContent = 0;
        endGame();
      } else {
        timeEl.textContent = Math.ceil(timeLeft);
      }

      // spawn puddles
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPuddle();
        spawnTimer = spawnInterval();
      }

      // puddles age
      for (const p of puddles) {
        p.born += dt;
        p.wobble += dt * 3;
        if (!p.pending) p.life -= dt;
      }
      puddles = puddles.filter((p) => p.life > 0);

      // Peppa horizontal move toward target
      const dx = peppa.targetX - peppa.x;
      peppa.x += dx * Math.min(1, dt * 9);

      // Peppa jump physics
      if (peppa.jumping) {
        peppa.vy += 1500 * dt; // gravity
        peppa.y += peppa.vy * dt;
        if (peppa.y >= GROUND_Y) {
          peppa.y = GROUND_Y;
          peppa.jumping = false;
          peppa.vy = 0;
          peppa.squash = 1;
          // land: splash any pending puddle near Peppa
          let splashed = false;
          for (const p of puddles) {
            if (p.pending && Math.abs(p.x - peppa.x) < p.rx + 30) {
              makeSplash(p.x, p.y);
              score += 1;
              splashed = true;
              p.life = 0; // consume puddle
            }
          }
          if (splashed) {
            scoreEl.textContent = score;
            peppa.happy = 0.5;
            playSplash();
          }
          puddles = puddles.filter((p) => p.life > 0);
        }
      }
    }

    // squash/happy decay
    if (peppa.squash > 0) peppa.squash = Math.max(0, peppa.squash - dt * 4);
    if (peppa.happy > 0) peppa.happy = Math.max(0, peppa.happy - dt);

    // splash particles
    for (const s of splashes) {
      s.age += dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    splashes = splashes.filter((s) => s.age < s.life);
  }

  // ---- Drawing ---------------------------------------------------------
  function drawBackground() {
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, "#8fd3ff");
    sky.addColorStop(1, "#d6f0ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

    // sun
    ctx.fillStyle = "#ffe36b";
    ctx.beginPath();
    ctx.arc(W - 90, 90, 46, 0, Math.PI * 2);
    ctx.fill();

    // clouds
    for (const c of clouds) drawCloud(c.x, c.y, c.s);

    // ground (grass) — signature Peppa rolling hill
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

  function drawPuddle(p) {
    const fade = p.pending ? 1 : Math.min(1, p.life / 0.8);
    const grow = Math.min(1, p.born / 0.3);
    const wob = Math.sin(p.wobble) * 2;
    const r = (v) => Math.max(0.5, v);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    // mud ring
    ctx.fillStyle = "#6b4a2b";
    ctx.beginPath();
    ctx.ellipse(0, 0, r((p.rx + 6) * grow), r((p.ry + 5) * grow + wob), 0, 0, Math.PI * 2);
    ctx.fill();
    // water
    const g = ctx.createLinearGradient(0, -p.ry, 0, p.ry);
    g.addColorStop(0, "#9c6b3a");
    g.addColorStop(1, "#5f3f22");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r(p.rx * grow), r(p.ry * grow + wob), 0, 0, Math.PI * 2);
    ctx.fill();
    // shine
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(-p.rx * 0.3, -p.ry * 0.3, p.rx * 0.3, p.ry * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSplash(s) {
    const a = 1 - s.age / s.life;
    ctx.fillStyle = `rgba(120,85,50,${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Draw Peppa ------------------------------------------------------
  function drawPeppa() {
    const bounce = peppa.happy > 0 ? Math.sin(peppa.happy * 30) * 4 : 0;
    const squashY = 1 - peppa.squash * 0.18;
    const squashX = 1 + peppa.squash * 0.18;

    ctx.save();
    ctx.translate(peppa.x, peppa.y + bounce);
    ctx.scale(peppa.facing * squashX, squashY);
    const scale = 1.15;
    ctx.scale(scale, scale);

    // shadow
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, peppa.x, peppa.y + 6);
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const PINK = "#f6a6c9";
    const PINK_LINE = "#e06aa0";
    const RED = "#e2231a";

    // legs
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 6); ctx.lineTo(-8, 24);
    ctx.moveTo(8, 6); ctx.lineTo(8, 24);
    ctx.stroke();
    // shoes
    ctx.fillStyle = "#2b2b2b";
    ctx.beginPath();
    ctx.ellipse(-11, 25, 8, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(11, 25, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // dress (red)
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(4, -12);
    ctx.lineTo(20, 12);
    ctx.lineTo(-20, 12);
    ctx.closePath();
    ctx.fill();

    // arms
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(-26, 2);
    ctx.moveTo(14, -6); ctx.lineTo(26, 2);
    ctx.stroke();

    // head (Peppa's iconic side-profile "hairdryer" shape)
    ctx.fillStyle = PINK;
    ctx.strokeStyle = PINK_LINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    // big round cheek + extended snout to the right
    ctx.moveTo(-2, -50);
    ctx.bezierCurveTo(-34, -50, -40, -18, -20, -12);
    ctx.bezierCurveTo(-6, -8, 10, -10, 22, -18);
    // snout bump
    ctx.bezierCurveTo(30, -22, 40, -26, 44, -34);
    ctx.bezierCurveTo(48, -40, 44, -50, 34, -50);
    ctx.bezierCurveTo(30, -50, 26, -46, 22, -44);
    ctx.bezierCurveTo(14, -54, 4, -54, -2, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ears
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(-6, -50);
    ctx.quadraticCurveTo(-4, -62, 4, -58);
    ctx.quadraticCurveTo(2, -50, -6, -50);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, -49);
    ctx.quadraticCurveTo(-16, -61, -8, -58);
    ctx.quadraticCurveTo(-10, -50, -16, -49);
    ctx.fill();
    ctx.stroke();

    // snout
    ctx.fillStyle = "#ef94bd";
    ctx.beginPath();
    ctx.ellipse(38, -34, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PINK_LINE;
    ctx.beginPath();
    ctx.ellipse(36, -34, 1.6, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(41, -34, 1.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // eyes
    const blink = peppa.happy > 0;
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = PINK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(8, -40, 6, 0, Math.PI * 2);
    ctx.arc(22, -40, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1c1c1c";
    if (blink) {
      ctx.fillRect(6, -41, 5, 1.6);
      ctx.fillRect(20, -41, 5, 1.6);
    } else {
      ctx.beginPath();
      ctx.arc(9, -40, 2.4, 0, Math.PI * 2);
      ctx.arc(23, -40, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // rosy cheek
    ctx.fillStyle = "#f26fae";
    ctx.beginPath();
    ctx.arc(-6, -28, 6, 0, Math.PI * 2);
    ctx.fill();

    // smile
    ctx.strokeStyle = PINK_LINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(20, -24, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Render ----------------------------------------------------------
  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    // puddles sorted by y so closer ones overlap correctly
    puddles.slice().sort((a, b) => a.y - b.y).forEach(drawPuddle);
    drawPeppa();
    splashes.forEach(drawSplash);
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
