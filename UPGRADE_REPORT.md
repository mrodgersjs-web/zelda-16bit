# UPGRADE_REPORT — Zelda 16-Bit Edition + 8/16/64 Era Switcher

Date: 2026-12-29 (session handoff, stopped on parent HARD STOP before final re-verification).
Repo: `/Users/rig128gb/Developer/zelda-16bit` (branch `main`, local commits only, no remote/push).
Evidence folder: `/tmp/zelda16-proof/` (106 PNGs incl. 448×252 framebuffer dumps + phone screenshots, `audit_part1.json`/`audit_part2.json`).

## Delivered
- Full clean-room 16-bit SNES-era action-adventure PWA (448×252 framebuffer, crisp WebGL2 CRT presenter with 2D fallback, integer-pixel art generated procedurally at runtime, zero external assets).
- Title screen (animated crest + descending sword, 3-layer parallax dusk sky / mountains / castle silhouette / forest, gold logo, Press Start), File Select (3 saved slots, tap-card start, no name entry), 18-screen overworld (6×3) across snow, mountain, graveyard (rain+mist), castle town, desert, volcano (lava+embers), lake (translucent water, pier, long bridge), forest village (start: treehouses, shop, brook+bridge, well, NPCs), sunlit field (vista+gate trail), hollow village (windmill), river valley (bridges), rocky canyon, coral coast, farm, ancient grove (arch portal), marsh, twilight woods (fireflies), sunken quarry; 9-room dungeon with chests (small key, 12 bombs, bow+20 arrows, big key), locked & boss doors, statues/torches, stairs exit; 2-frame boss Gloom Oak with glowing eye weak point, stomp shockwave, spore volley, death sequence, heart container, crystal + ending screen.
- Combat: sword swing arc, hold-A charge + 360° spin, shield block, bow/arrow, bombs, 6 enemy types with AI, knockback, drops (heart/rupee/bomb/arrow), hearts/rupee/bomb/arrow/key HUD, item slots, boss HP bar, minimap (world grid + dungeon grid), dialogue boxes, item banners.
- Audio: 12 original tracks + adaptive ambience + layered SFX, stereo detune chorus, convolution reverb, compressor + master gain. Measured stereo RMS (phone Chromium, headless): title 0.2396 (-12.4 dBFS), forest 0.2561 (-11.8), field 0.265 (-11.5), dungeon 0.1925 (-14.3), ending-track 0.2838 (-10.9), field/village 0.283 (-11.0). After raising master 0.82→0.88, expected title/forest/field ≈ -11.7/-11.1/-10.7 dBFS (not re-measured after the change; syntax checked only).
- Unified switcher `compare.html`: segmented 8/16/64 control, live preview iframe with persistent "OPEN LIVE EDITION" fallback, side-by-side column mode, era cards with CTA. Verified: era switch updates badge + URL (8-bit → zelda-blood, 64-bit → ocarina-blood), side-by-side toggles on, desktop overflow 0.
- PWA: manifest + 4 PNG icons (192/512/maskable/apple-touch), service worker cache `zelda-16bit-shell-v1`. Offline check passed: SW state `controlled`, offline reload reached `isReady=true`, telemetry errors `[]`.
- Layout: portrait phone 390×844 fixed to zero horizontal clipping (canvas x=10 w=370; joystick + MAP/START + B + A in one row), landscape 844×390 overflow 0 and playable (walk test x=245), desktop 1280×800 overflow 0.

## Verified evidence (fresh Playwright, Chromium headless, `--autoplay-policy=no-user-gesture-required`)
- Part 1 audit (`tools/audit_full.py`, latest run): console/page errors `[]`; 2-tap start `title → file → play` ✓; walk right 0.6s = 60 px ✓; sword + spin killed 4 enemies in field ✓; audio title/forest/field all within/near target after master tweak; screenshots `01_title.png … 07_mode7_map.png` + `fb_*.png`.
- Mode-7 map: per-pixel perspective plane of the 18 screens receding to a foggy horizon with stars/rotation/zoom — verified in `fb_07_map7.png` / `fb_map7_new.png` (after rewriting the projection math).
- Combat arc visible in `fb_swing3.png`; spin ring visible in `fb_05c_spin.png`.
- Dungeon room (hall) renders with torches, locked east door + keyhole, statues, floor medallions, N/W/S open doorways (`fb_10_hall.png`).
- All 18 overworld screens warp without render errors except the volcano vista bug below (fb dumps `fb_biome_*.png` written).

## Known issues / caveats (honest)
1. **Volcano vista `ReferenceError: min is not defined`** (art.js `Art.getVista('volcano')`) broke rendering on Ember Ridge and polluted telemetry error counters for later part-2 screens. Fixed after the last automated run with a one-token change (`min(` → `Math.min(`); `node --check` passes on all 9 JS files, but the volcano screen has NOT been re-screenshotted since.
2. **Part-2 mechanic checks are invalid for locked door / boss / ending**: the debug-positioned test player spawned next to enemies/boss, took lethal damage, auto-respawned to Forest Village (`gameover → forest`), so `locked_door_pass` reported `gameover:hall`, `boss` audio sampled the forest track, and `ending_state` reported `play` (screenshots `12_boss_intro/13_boss_eye_open/14_ending.png` from that run are not reliable proof of the ending screen). The code paths for locked door, boss fight, crystal rescue and ending screen exist and are consistent with the real entrance flow (bossroom entered via antechamber S door at the safe top position), but they need a clean re-test with real movement / invulnerable test helper.
3. **Pause overlay not visually confirmed**: the first automatic pause check was pre-empted by a sign dialogue (Enter dismissed dialogue first), so `06_pause.png` is a gameplay frame, not the pause screen. The pause renderer + inventory/map code exists (`UI.renderPause`) but needs one screenshot.
4. **Audio after final master tweak (0.88) not re-measured**; previous 0.82 run measured -12.4 to -11.0 dBFS (target -12..-8). Ending/boss track measurements were affected by item 2.
5. Boss balance: contact/shockwave/spore damage tuned (2 halves per hit, 1.0s i-frames) but not play-tested end-to-end by a human; no save/heal pickup inside dungeon.
6. Some screens rely on width-1 tile framing at outer world edges (blocked by world bounds), acceptable visually but not all perimeter art is bespoke.

## Suggested next steps for root verification
- Re-run `tools/audit_full.py` + a corrected part-2 script (use `debug.give({hp:12,maxHp:12})` or kill room enemies before door tests; enter bossroom via real door from `antechamber`; after `rescueReady()` warp to bossroom and `setPos(224,190)` to trigger the crystal/ending).
- Capture volcano screen (`warp(5,0,8,7)`) to confirm the Math.min fix, and pause via `debug.setState('pause')` or Enter away from signs/NPCs.
- Re-measure RMS for all tracks after master 0.88.
