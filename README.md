# Peppa Pig — Golden Boots Splash! 🐷👢✨

A cheerful little browser game where you pick Peppa Pig or one of her
friends and splash in every muddy puddle you can find — with a chance to
win the sparkly **golden wellington boots**!
Built with plain HTML5 Canvas + JavaScript — no build step, no dependencies.

## How to play

1. Open `index.html` in any modern browser (desktop or mobile).
2. **Choose your character** on the start screen — Peppa, George, Suzy Sheep,
   Danny Dog or Pedro Pony.
3. Press **▶ Play**.
4. **Tap or click a muddy puddle** to make your character hop over and
   splash in it. Every splash scores a point.
5. Watch for a **golden, sparkly puddle** — land in it to win the golden
   boots! You'll score a big +5 bonus and every splash is worth double for
   the next few seconds while the boots glow.
6. Grab as many splashes (and golden boots) as you can before the
   60‑second timer runs out! Your best score is saved on your device.

## Features

- 🐷 **Peppa and her friends** — five playable characters, each with their
  own look (Suzy's wool, Danny's floppy ear, Pedro's mane, George's little
  dungarees) picked from the start screen and remembered for next time.
- 👢✨ **Golden boots power-up** — occasional golden puddles award bonus
  points, a shoe glow-up, and a temporary 2× splash multiplier shown in the
  HUD.
- 💬 Floating score pop-ups and a happy bounce/blink animation on every
  successful splash.

## Sound & music

- 🎵 **Theme music** — the provided `assets/theme_music.mp3` loops during
  play.
- 🎶 **Main-menu jingle** — a cheerful looping tune, synthesised live with
  the Web Audio API, plays while you're browsing the start and results
  screens.
- 💦 **Splash, jump, cheer, golden-chime and character voice-blip** effects
  are all generated live with the Web Audio API, so no extra sound files
  are needed.
- Tap the 🔊 button (bottom‑right) to mute / unmute at any time.

> Browsers only start audio after you interact with the page, so the menu
> jingle begins on your first tap/click/keypress and the theme music begins
> when you press **Play**.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup, HUD, character select and screens |
| `style.css` | Styling for the frame, HUD, character select and overlays |
| `game.js` | Game loop, character roster & rendering, puddles, golden boots, input and sound |
| `assets/theme_music.mp3` | Looping background theme music |
