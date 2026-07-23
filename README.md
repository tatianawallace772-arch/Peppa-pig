# Peppa Pig — America Simulator! 🇺🇸🐷

A cheerful browser game where Peppa Pig visits amazing American locations!
Built with plain HTML5 Canvas + JavaScript — no build step, no dependencies.

## How to play

1. Open `index.html` in any modern browser (desktop or mobile).
2. **Choose a location** from the menu to visit (Park, Beach, Statue of Liberty, or Times Square).
3. **Tap or click interactive elements** to make Peppa jump and collect them:
   - 🏞️ **Park**: Splash in muddy puddles
   - 🏖️ **Beach**: Collect shells and build sandcastles
   - 🗽 **Statue of Liberty**: Find and collect stars
   - 🌆 **Times Square**: Click the bright lights
4. Every interaction scores a point. Get as many as you can before the 60‑second timer runs out!
5. Your best score for each location is saved on your device.

## Scenes & Activities

- **🏞️ Park** — Classic Peppa activity! Splash in muddy puddles for points.
- **🏖️ Beach** — Find and collect colorful shells on the sandy shore.
- **🗽 Statue of Liberty** — Collect stars scattered around the iconic monument.
- **🌆 Times Square** — Click glowing lights in the bustling urban landscape.

## Sound & Music

- 🎵 **Theme music** — the provided `assets/theme_music.mp3` loops during play.
- 🔊 **Sound effects** — Jump, splash, and collection sounds are synthesized live with the Web Audio API.
- 🔇 **Sound control** — Tap the 🔊 button (bottom‑right) to mute / unmute at any time.

> Browsers only start audio after you interact with the page, so music begins
> when you press **Play**.

## Features

✨ **Four unique environments** with different interactive elements  
✨ **Simple, child-friendly controls** — just tap or click  
✨ **Per-location score tracking** — compete for the best score in each area  
✨ **Engaging particle effects** — visual feedback for every interaction  
✨ **No dependencies** — runs in any modern browser  

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup, menu, and game screens |
| `style.css` | Styling for the frame, buttons, and overlays |
| `game.js` | Game loop, scenes, Peppa rendering, interactives, input, and sound |
| `assets/theme_music.mp3` | Looping background theme music |
