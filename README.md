# Peppa Pig — Muddy Puddles! 🐷💦

A cheerful little browser game where you help Peppa jump in every muddy puddle.
Built with plain HTML5 Canvas + JavaScript — no build step, no dependencies.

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
