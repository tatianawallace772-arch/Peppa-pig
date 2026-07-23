/* Peppa Pig — America Simulator
 * Visit American locations with Peppa! Multiple scenes with interactive elements.
 * Theme music from assets/theme_music.mp3; sound effects synthesized with Web Audio API.
 */

(() => {
  "use strict";

  // ---- Canvas & DOM -------------------------------------------------------
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 900
  const H = canvas.height;  // 600
  const GROUND_Y = H * 0.72;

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
  const menuBtn = document.getElementById("menu-btn");
  const soundToggle = document.getElementById("sound-toggle");
  const backBtn = document.getElementById("back-btn");
  const menuScreen = document.getElementById("menu-screen");
  const sceneTitle = document.getElementById("scene-title");
  const sceneDesc = document.getElementById("scene-desc");
  const theme = document.getElementById("theme");

  // ---- Game constants -------------------------------------------------------
  const GAME_SECONDS = 60;
  const SCENE_INFO = {
    park: {
      title: "🏞️ Park Adventure",
      desc: "Help Peppa splash in puddles!",
      emoji: "💦",
      activity: "splash puddles"
    },
    beach: {
      title: "🏖️ Beach Fun",
      desc: "Collect shells and build sandcastles!",
      emoji: "🐚",
      activity: "collect shells"
    },
    statue: {
      title: "🗽 Statue of Liberty",
      desc: "Climb the statue and find stars!",
      emoji: "⭐",
      activity: "climb the statue"
    },
    times: {
      title: "🌆 Times Square",
      desc: "Click the bright lights!",
      emoji: "💡",
      activity: "collect lights"
    }
  };

  // ---- State ---------------------------------------------------------------
  let state = "menu"; // menu | start | playing | over
  let currentScene = "park";
  let score = 0;
  let timeLeft = GAME_SECONDS;
  let best = Number(localStorage.getItem("peppa_best_" + currentScene) || 0);
  let interactives = [];
  let splashes = [];
  let clouds = [];
  let particles = [];
  let lastTs = 0;
  let soundOn = true;

  bestEl.textContent = best;

  // ---- Peppa ---------------------------------------------------------------
  const peppa = {
    x: W / 2,
    y: GROUND_Y,
    targetX: W / 2,
    vy: 0,
    jumping: false,
    facing: 1,
    squash: 0,
    happy: 0,
  };

  // ---- Audio ---------------------------------------------------------------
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

  function playJump() { tone(320, 0.18, "square", 0.12, 620); }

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

  function playCheer() {
    [0, 0.12, 0.24].forEach((d, i) =>
      setTimeout(() => tone(523 + i * 130, 0.2, "triangle", 0.14), d * 1000)
    );
  }

  function playCollect() {
    tone(523, 0.15, "sine", 0.15, 900);
    setTimeout(() => tone(700, 0.15, "sine", 0.15), 100);
  }

  // ---- Scene Initialization ------------------------------------------------
  function initScene(sceneName) {
    currentScene = sceneName;
    interactives = [];
    splashes = [];
    particles = [];

    const info = SCENE_INFO[sceneName];
    sceneTitle.textContent = info.title;
    sceneDesc.textContent = `Tap to ${info.activity}!`;
    best = Number(localStorage.getItem("peppa_best_" + currentScene) || 0);
    bestEl.textContent = best;

    // Spawn scene-specific interactives
    switch (sceneName) {
      case "park":
        // Muddy puddles
        for (let i = 0; i < 5; i++) {
          const x = 100 + Math.random() * (W - 200);
          const y = GROUND_Y + 30 + Math.random() * (H - GROUND_Y - 70);
          interactives.push({
            type: "puddle",
            x, y,
            rx: 40 + Math.random() * 15,
            ry: 18 + Math.random() * 8,
            wobble: Math.random() * Math.PI * 2,
            age: 0,
            pending: false
          });
        }
        break;
      case "beach":
        // Shells to collect
        for (let i = 0; i < 8; i++) {
          const x = 80 + Math.random() * (W - 160);
          const y = GROUND_Y + 20 + Math.random() * (H - GROUND_Y - 40);
          interactives.push({
            type: "shell",
            x, y,
            size: 8 + Math.random() * 6,
            rotation: Math.random() * Math.PI * 2,
            age: 0
          });
        }
        break;
      case "statue":
        // Stars to collect on the statue
        for (let i = 0; i < 10; i++) {
          const x = 200 + Math.random() * (W - 400);
          const y = 80 + Math.random() * (GROUND_Y - 100);
          interactives.push({
            type: "star",
            x, y,
            size: 12 + Math.random() * 8,
            rotation: Math.random() * Math.PI * 2,
            age: 0
          });
        }
        break;
      case "times":
        // Bright lights to click
        for (let i = 0; i < 12; i++) {
          const x = 100 + Math.random() * (W - 200);
          const y = 100 + Math.random() * (GROUND_Y - 100);
          interactives.push({
            type: "light",
            x, y,
            size: 15 + Math.random() * 10,
            brightness: 0.5 + Math.random() * 0.5,
            age: 0
          });
        }
        break;
    }
  }

  // ---- Clouds ---------------------------------------------------------------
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

  // ---- Input ---------------------------------------------------------------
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

    // Find closest interactive
    for (const item of interactives) {
      let dist = Infinity;
      if (item.type === "puddle") {
        const dx = (x - item.x) / (item.rx + 18);
        const dy = (y - item.y) / (item.ry + 24);
        dist = dx * dx + dy * dy;
      } else if (item.type === "shell" || item.type === "star" || item.type === "light") {
        const dx = x - item.x;
        const dy = y - item.y;
        dist = dx * dx + dy * dy;
        if (dist <= (item.size * 3) * (item.size * 3)) {
          dist = Math.sqrt(dist);
        } else {
          dist = Infinity;
        }
      }

      if (dist < hitDist && dist <= 1) {
        hit = item;
        hitDist = dist;
      }
    }

    if (hit) {
      peppa.targetX = hit.x;
      peppa.facing = hit.x >= peppa.x ? 1 : -1;
      if (!peppa.jumping) {
        peppa.jumping = true;
        peppa.vy = -560;
        playJump();
      }

      // Mark for interaction when Peppa lands
      hit.pending = true;
    }
  }

  canvas.addEventListener("mousedown", handleTap);
  canvas.addEventListener("touchstart", handleTap, { passive: false });

  // ---- Menu Navigation ------------------------------------------------------
  function showMenu() {
    state = "menu";
    menuScreen.classList.remove("hidden");
    startScreen.classList.add("hidden");
    overScreen.classList.add("hidden");
    hud.classList.add("hidden");
    backBtn.classList.add("hidden");
    theme.pause();
  }

  document.querySelectorAll(".scene-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const sceneName = e.target.dataset.scene;
      initScene(sceneName);
      menuScreen.classList.add("hidden");
      startScreen.classList.remove("hidden");
      state = "start";
    });
  });

  startBtn.addEventListener("click", startGame);
  againBtn.addEventListener("click", startGame);
  menuBtn.addEventListener("click", showMenu);
  backBtn.addEventListener("click", showMenu);

  // ---- Sound toggle ---------------------------------------------------------
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? "🔊" : "🔇";
    if (soundOn) {
      if (state === "playing") theme.play().catch(() => {});
    } else {
      theme.pause();
    }
  });

  // ---- Game flow ------------------------------------------------------------
  function startGame() {
    state = "playing";
    score = 0;
    timeLeft = GAME_SECONDS;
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
    backBtn.classList.remove("hidden");
    menuScreen.classList.add("hidden");
    audio();
    if (soundOn) {
      theme.currentTime = 0;
      theme.volume = 0.5;
      theme.play().catch(() => {});
    }
  }

  function endGame() {
    state = "over";
    theme.pause();
    hud.classList.add("hidden");
    backBtn.classList.add("hidden");
    finalScoreEl.textContent = score;
    const isBest = score > best;
    if (isBest) {
      best = score;
      localStorage.setItem("peppa_best_" + currentScene, String(best));
      bestEl.textContent = best;
      bestMsgEl.textContent = "🎉 New best score! Snort snort!";
    } else {
      bestMsgEl.textContent = "🏆 Best: " + best;
    }
    overScreen.classList.remove("hidden");
    if (soundOn) playCheer();
  }

  // ---- Update ---------------------------------------------------------------
  function update(dt) {
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x - 60 * c.s > W) c.x = -60 * c.s;
    }

    if (state === "playing") {
      // Timer
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        timeEl.textContent = 0;
        endGame();
      } else {
        timeEl.textContent = Math.ceil(timeLeft);
      }

      // Update interactives
      for (const item of interactives) {
        item.age += dt;
        if (item.type === "puddle") {
          item.wobble += dt * 3;
          if (!item.pending) item.life = Math.max(0, (item.life || 1) - dt * 0.3);
        }
      }
      interactives = interactives.filter(i => {
        if (i.type === "puddle") return i.life === undefined || i.life > 0;
        return true;
      });

      // Peppa horizontal move
      const dx = peppa.targetX - peppa.x;
      peppa.x += dx * Math.min(1, dt * 9);

      // Peppa jump physics
      if (peppa.jumping) {
        peppa.vy += 1500 * dt;
        peppa.y += peppa.vy * dt;
        if (peppa.y >= GROUND_Y) {
          peppa.y = GROUND_Y;
          peppa.jumping = false;
          peppa.vy = 0;
          peppa.squash = 1;

          // Handle landing on interactives
          let interacted = false;
          for (const item of interactives) {
            if (!item.pending) continue;

            let hitRadius = 40;
            if (item.type === "puddle") hitRadius = item.rx + 30;
            else if (item.type === "shell" || item.type === "star" || item.type === "light") {
              hitRadius = item.size * 2.5;
            }

            if (Math.abs(item.x - peppa.x) < hitRadius) {
              score += 1;
              interacted = true;
              item.life = -1;
              peppa.happy = 0.5;

              if (item.type === "puddle") {
                playSplash();
              } else {
                playCollect();
              }

              // Create particles
              if (item.type === "puddle") {
                makeSplash(item.x, item.y, 14);
              } else if (item.type === "shell") {
                makeParticles(item.x, item.y, 8, "🐚");
              } else if (item.type === "star") {
                makeParticles(item.x, item.y, 6, "⭐");
              } else if (item.type === "light") {
                makeParticles(item.x, item.y, 10, "💡");
              }
            }
          }

          if (interacted) {
            scoreEl.textContent = score;
            interactives = interactives.filter(i => i.life !== -1);
          }
        }
      }
    }

    // Peppa animations
    if (peppa.squash > 0) peppa.squash = Math.max(0, peppa.squash - dt * 4);
    if (peppa.happy > 0) peppa.happy = Math.max(0, peppa.happy - dt);

    // Particles
    for (const p of particles) {
      p.age += dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.age < p.life);

    // Splashes
    for (const s of splashes) {
      s.age += dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    splashes = splashes.filter((s) => s.age < s.life);
  }

  // ---- Particles & Effects --------------------------------------------------
  function makeSplash(x, y, n) {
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

  function makeParticles(x, y, count, emoji) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 100 + Math.random() * 200;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 100,
        emoji,
        life: 0.8 + Math.random() * 0.4,
        age: 0,
      });
    }
  }

  // ---- Drawing --------------------------------------------------------------
  function drawBackground() {
    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, "#8fd3ff");
    sky.addColorStop(1, "#d6f0ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

    // Sun
    ctx.fillStyle = "#ffe36b";
    ctx.beginPath();
    ctx.arc(W - 90, 90, 46, 0, Math.PI * 2);
    ctx.fill();

    // Clouds
    for (const c of clouds) drawCloud(c.x, c.y, c.s);

    // Scene-specific backgrounds
    switch (currentScene) {
      case "park":
        drawParkGround();
        break;
      case "beach":
        drawBeachGround();
        break;
      case "statue":
        drawStatueGround();
        break;
      case "times":
        drawTimesSquareGround();
        break;
    }
  }

  function drawParkGround() {
    // Grass hill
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

    // Trees
    drawTree(150, GROUND_Y - 20, 40);
    drawTree(750, GROUND_Y - 15, 35);
  }

  function drawBeachGround() {
    // Sand
    ctx.fillStyle = "#f4d4a8";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    // Water
    ctx.fillStyle = "#4da6cc";
    ctx.fillRect(0, GROUND_Y - 60, W, 60);
    ctx.fillStyle = "rgba(100, 180, 220, 0.3)";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(0, GROUND_Y - 60 + i * 12, W, 6);
    }
  }

  function drawStatueGround() {
    // Grass
    ctx.fillStyle = "#8ccf3f";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    // Draw Statue of Liberty silhouette
    ctx.fillStyle = "rgba(100, 100, 100, 0.3)";
    ctx.save();
    // Simple statue outline
    ctx.fillRect(W / 2 - 30, GROUND_Y - 200, 60, 200);
    ctx.beginPath();
    ctx.arc(W / 2, GROUND_Y - 210, 20, 0, Math.PI * 2);
    ctx.fill();
    // Torch hand
    ctx.fillRect(W / 2 + 25, GROUND_Y - 150, 20, 80);
    ctx.restore();
  }

  function drawTimesSquareGround() {
    // Dark urban ground
    ctx.fillStyle = "#333";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = "#444";
    for (let i = 0; i < W; i += 60) {
      ctx.fillRect(i, GROUND_Y + 20, 40, 2);
    }
    // Buildings
    ctx.fillStyle = "rgba(60, 60, 80, 0.6)";
    ctx.fillRect(0, 100, W, GROUND_Y - 100);
  }

  function drawTree(x, y, size) {
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(x - 6, y, 12, size * 1.5);
    ctx.fillStyle = "#4a7c3c";
    ctx.beginPath();
    ctx.arc(x, y - size * 0.3, size, 0, Math.PI * 2);
    ctx.fill();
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

  function drawInteractive(item) {
    if (item.type === "puddle") {
      const grow = Math.min(1, item.age / 0.3);
      const wob = Math.sin(item.wobble) * 2;
      ctx.save();
      ctx.translate(item.x, item.y);
      // Mud ring
      ctx.fillStyle = "#6b4a2b";
      ctx.beginPath();
      ctx.ellipse(0, 0, (item.rx + 6) * grow, (item.ry + 5) * grow + wob, 0, 0, Math.PI * 2);
      ctx.fill();
      // Water
      const g = ctx.createLinearGradient(0, -item.ry, 0, item.ry);
      g.addColorStop(0, "#9c6b3a");
      g.addColorStop(1, "#5f3f22");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, item.rx * grow, item.ry * grow + wob, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (item.type === "shell") {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rotation);
      ctx.font = `${item.size * 2}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🐚", 0, 0);
      ctx.restore();
    } else if (item.type === "star") {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rotation);
      ctx.font = `${item.size * 2}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⭐", 0, 0);
      ctx.restore();
    } else if (item.type === "light") {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 100, ${item.brightness * 0.8})`;
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.size * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffff00";
      ctx.font = `${item.size * 2}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("💡", item.x, item.y);
      ctx.restore();
    }
  }

  function drawSplash(s) {
    const a = 1 - s.age / s.life;
    ctx.fillStyle = `rgba(120,85,50,${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticle(p) {
    const a = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = "24px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.emoji, p.x, p.y);
    ctx.restore();
  }

  // ---- Draw Peppa -----------------------------------------------------------
  function drawPeppa() {
    const bounce = peppa.happy > 0 ? Math.sin(peppa.happy * 30) * 4 : 0;
    const squashY = 1 - peppa.squash * 0.18;
    const squashX = 1 + peppa.squash * 0.18;

    ctx.save();
    ctx.translate(peppa.x, peppa.y + bounce);
    ctx.scale(peppa.facing * squashX, squashY);
    const scale = 1.15;
    ctx.scale(scale, scale);

    // Shadow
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

    // Legs
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 6); ctx.lineTo(-8, 24);
    ctx.moveTo(8, 6); ctx.lineTo(8, 24);
    ctx.stroke();
    // Shoes
    ctx.fillStyle = "#2b2b2b";
    ctx.beginPath();
    ctx.ellipse(-11, 25, 8, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(11, 25, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dress
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(4, -12);
    ctx.lineTo(20, 12);
    ctx.lineTo(-20, 12);
    ctx.closePath();
    ctx.fill();

    // Arms
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(-26, 2);
    ctx.moveTo(14, -6); ctx.lineTo(26, 2);
    ctx.stroke();

    // Head
    ctx.fillStyle = PINK;
    ctx.strokeStyle = PINK_LINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-2, -50);
    ctx.bezierCurveTo(-34, -50, -40, -18, -20, -12);
    ctx.bezierCurveTo(-6, -8, 10, -10, 22, -18);
    ctx.bezierCurveTo(30, -22, 40, -26, 44, -34);
    ctx.bezierCurveTo(48, -40, 44, -50, 34, -50);
    ctx.bezierCurveTo(30, -50, 26, -46, 22, -44);
    ctx.bezierCurveTo(14, -54, 4, -54, -2, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ears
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

    // Snout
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

    // Eyes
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

    // Cheek
    ctx.fillStyle = "#f26fae";
    ctx.beginPath();
    ctx.arc(-6, -28, 6, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = PINK_LINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(20, -24, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Render ---------------------------------------------------------------
  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    // Draw interactives sorted by y
    interactives.slice().sort((a, b) => a.y - b.y).forEach(drawInteractive);

    drawPeppa();
    splashes.forEach(drawSplash);
    particles.forEach(drawParticle);
  }

  // ---- Game Loop ------------------------------------------------------------
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.05) dt = 0.05;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Start with menu
  showMenu();
})();
