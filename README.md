# Peppa Pig Games 🐷

This repo contains two browser games starring Peppa Pig. Both are built with
plain HTML5 Canvas + JavaScript — no build step, no dependencies.

| Game | File | Play |
| --- | --- | --- |
| 💦 **Muddy Puddles** | `index.html` | Open `index.html` |
| 🍎 **Peppa Pig Bros** (Mario-styled platformer) | `peppa-pig-bros.html` | Open `peppa-pig-bros.html` |

---

# Peppa Pig — Muddy Puddles! 🐷💦

A cheerful little browser game where you help Peppa jump in every muddy puddle.

## How to play

1. Open `index.html` in any modern browser (desktop or mobile).
2. Press **▶ Play**.
3. **Tap or click a muddy puddle** to make Peppa hop over and splash in it.
4. Every splash scores a point. Grab as many as you can before the 60‑second
   timer runs out! Your best score is saved on your device.

## Sound & music

- 🎵 **Theme music** — the provided `assets/theme_music.mp3` loops during play.
- 💦 **Splash, jump and cheer effects** are generated live with the Web Audio
  API, so no extra sound files are needed.
- Tap the 🔊 button (bottom‑right) to mute / unmute at any time.

> Browsers only start audio after you interact with the page, so music begins
> when you press **Play**.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup, HUD and screens |
| `style.css` | Styling for the frame, HUD and overlays |
| `game.js` | Game loop, Peppa rendering, puddles, input and sound |
| `assets/theme_music.mp3` | Looping background theme music |

---

# Peppa Pig Bros 🐷 (Mario-styled platformer)

A Mario-styled side-scrolling platformer starring Peppa Pig. Help Peppa race
across Muddy Meadow, bounce on grumpy spiders, splash through muddy puddles,
collect apples, and reach the flag at the end of each level. Everything lives
in the **single self-contained `peppa-pig-bros.html`** — all graphics are drawn
with the Canvas and all sound effects are generated with the Web Audio API, so
it runs fully offline.

## How to play

Open `peppa-pig-bros.html` in any modern browser, then press **Start Game**.

## Controls

| Action | Keys |
| ------ | ---- |
| Move   | `←` `→` or `A` `D` |
| Jump   | `Space`, `↑`, or `W` (hold for a higher jump) |
| Pause  | `P` |

On touch devices, on-screen buttons appear automatically.

## Gameplay

- **Stomp** grumpy purple spiders by landing on them from above (+150).
- **Collect** floating red apples (+100) and muddy puddles (+75).
- **Avoid** spikes and don't walk into enemies from the side — you have 3 lives.
- **Reach the flag** 🚩 to clear the level. Clear all 3 levels to win.
- Falling into a gap or off the bottom costs a life.

Features parallax scrolling hills and clouds, a following camera,
variable-height jumps, ledge-aware enemy AI, and three hand-built levels.
