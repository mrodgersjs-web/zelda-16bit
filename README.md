# Zelda 16-Bit Edition — Clean-Room SNES-Era Action-Adventure + Era Switcher

A 100% clean-room, original 16-bit action-adventure PWA (448×252 pixel framebuffer, 16×24 shaded sprites,
multi-layer parallax vistas, Mode-7 world map, stereo SPC700-style synth score) plus an 8-Bit vs 16-Bit vs 64-Bit
comparison hub. No ROMs, copyrighted sprites, maps, music or extracted assets are bundled.

## Run
Static files, relative paths, no build step:
```sh
cd /Users/rig128gb/Developer/zelda-16bit
python3 -m http.server 8931 --bind 127.0.0.1
# open http://127.0.0.1:8931/          (game)
# open http://127.0.0.1:8931/compare.html  (8/16/64 era switcher)
```
Works on GitHub Pages as-is (index.html at root, service worker `zelda-16bit-shell-v1`, manifest + PNG icons).

## Files
- `index.html`, `styles.css` — dark obsidian/gold shell, responsive portrait & landscape, touch controls (8-dir joystick + A/B/START/MAP), top bar (SOUND, CRT, ERAS).
- `compare.html` — unified 8-Bit vs 16-Bit vs 64-Bit switcher: segmented control, live preview iframe with always-visible fallback links, side-by-side mode, era cards. Links: 8-bit `https://mrodgersjs-web.github.io/zelda-blood/`, 16-bit self, 64-bit `https://mrodgersjs-web.github.io/ocarina-blood/`.
- `js/fb.js` — framebuffer, palette helpers, 5×7 pixel font (with `·`), RNG.
- `js/art.js` — procedural 16×16 tile atlas per biome, HUD icons, 8 multi-layer parallax vistas (sky/clouds/far mountains/near hills).
- `js/objects.js` — world props: treehouses, cottages, castle gate, ruined chapel, dungeon arch, trees, tombstones, statues, windmill, well, chests, torches, etc.
- `js/sprites.js` — shaded Link sprites (down/up/left/right × idle/walk/attack-ready, shield, spin arc drawn in game), 6 enemies (spitter, spearGuard, boneKnight, bat, slime, hopper), 2-frame 84×92 boss "Gloom Oak", 4 NPCs, princess.
- `js/world.js` — 6×3 = 18 hand-composed overworld screens across distinct biomes + 9-room dungeon "Gloomroot Hollow" (doors, locked door, boss door, chests, stairs, torches, statues).
- `js/audio.js` — Web Audio synth: 12 original tracks (title, forest, field, village, water, mountain, dungeon, desert, volcano, boss, ending), voices (brass/strings/flute/harp/bell/choir/bass/organ), stereo detune chorus, convolution reverb, compressor + mastered gain, adaptive ambience (birds, water, wind, rain, torch, crickets), ~30 layered SFX. Exposes `window.__zelda16AudioAnalyser` (fftSize + getFloatTimeDomainData/getStereo/getRMS) and unlocks on the first pointer/key gesture anywhere.
- `js/game.js` — state machine helpers, movement/collision, sword swing + hold-A spin attack, B = arrow (bow) / hold B = bomb, shield block, enemies AI, boss AI (eye weak point, stomp ring, spores), loot drops, chests, doors, HUD, minimap, dialogue/banner/toast, Mode-7 helpers hook.
- `js/ui.js` — title screen (animated crest + descending sword, parallax city/mountains/sun, logo, Press Start), 3-slot file select with 2-tap start, pause inventory/map, Mode-7 world map (per-pixel perspective), ending, game over.
- `js/main.js` — loop, input (keyboard + touch), WebGL2 CRT presenter (scanlines/curvature/vignette) with 2D fallback, debug API (`window.__zelda16Debug`: isReady, getTelemetry, getFrameCount, getAudioState, warp, dungeon, give, openChest, rescueReady, setPos, hold/press/release, ...).
- `sw.js`, `manifest.webmanifest`, `icons/*.png` — offline PWA shell, cache `zelda-16bit-shell-v1`.
- `tools/*.py` — Playwright audit scripts used for evidence capture.

## Controls
- Move: arrows / WASD / on-screen joystick.
- A (X / K / red A): sword swing; hold A ~0.5s to charge, release for spin attack.
- B (Z / J / green B): tap = arrow (once you have the bow), hold = place bomb.
- START (Enter/Space): pause / resume. MAP (M/Tab): Mode-7 world map from overworld; pause map from dungeon.
- Title: tap anywhere → file select; tap a quest card → play (2 taps total).
- Goal: Forest Village start → Sunlit Field → Ancient Grove arch → Gloomroot Hollow (small key east, big key, bow, boss door) → hit Gloom Oak's open eye (sword/spin/arrow) or bombs → free Princess Zelda → ending.

## Notes / assumptions
- Clean-room: all art, maps, code, music and SFX are procedurally generated originals in this repo.
- No GitHub remote/push was created (root handles deployment).
- Known verification caveats are listed in `UPGRADE_REPORT.md`.
