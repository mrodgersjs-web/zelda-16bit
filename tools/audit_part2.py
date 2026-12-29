"""Part 2 evidence: dungeon mechanics, boss, ending, all biomes, compare hub, desktop/landscape, offline."""
import base64, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path("/tmp/zelda16-proof"); OUT.mkdir(parents=True, exist_ok=True)
URL = "http://127.0.0.1:8931/"
ARGS = ["--autoplay-policy=no-user-gesture-required"]

def fb_png(page, name):
    data = page.evaluate("() => Z16.fb.canvas.toDataURL('image/png')")
    (OUT / name).write_bytes(base64.b64decode(data.split(",", 1)[1]))
    return str(OUT / name)

def tap_fb(page, fx, fy):
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * fx / 448.0, box["y"] + box["height"] * fy / 252.0)

def tel(page): return page.evaluate("() => window.__zelda16Debug.getTelemetry()")

def rms(page, n=14, delay=0.08):
    return page.evaluate("""(arg) => { const n = arg.n, d = arg.d; return new Promise((resolve) => {
        const a = window.__zelda16AudioAnalyser; let acc = 0, l = 0, r = 0, pk = 0, k = 0;
        const tick = () => { const s = a.getStereo(); acc += s.rms; l += s.left; r += s.right; pk = Math.max(pk, s.peak); k++;
            if (k < n) setTimeout(tick, d); else { const m = acc / k; resolve({ rms: +m.toFixed(4), left: +(l / k).toFixed(4), right: +(r / k).toFixed(4), peak: +pk.toFixed(3), dbfs: +(20 * Math.log10(m)).toFixed(1), track: window.__zelda16Debug.getAudioState().track }); } };
        tick(); }); }""", {"n": n, "d": int(delay * 1000)})

def shot(page, name):
    p = OUT / name; page.screenshot(path=str(p)); return str(p)

def start_game(page):
    page.goto(URL, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
    page.evaluate("() => window.__zelda16Debug.clearSave()")
    time.sleep(0.6)
    tap_fb(page, 224, 126); time.sleep(0.5)
    tap_fb(page, 90, 140); time.sleep(1.0)

R = {"shots": [], "fb": [], "errors": [], "checks": {}, "audio": {}}
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=ARGS)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: R["errors"].append("phone pageerror: " + str(e)))
    page.on("console", lambda m: R["errors"].append("phone console.error: " + m.text) if m.type == "error" else None)
    start_game(page)
    # --- dungeon entrance + chest + locked door ---
    page.evaluate("() => window.__zelda16Debug.dungeon('ent')"); time.sleep(0.8)
    R["shots"].append(shot(page, "08_dungeon_entrance.png")); R["fb"].append(fb_png(page, "fb_08_ent.png"))
    page.evaluate("() => window.__zelda16Debug.dungeon('keyroom')"); time.sleep(0.6)
    R["shots"].append(shot(page, "09_dungeon_keyroom.png"))
    page.keyboard.down("ArrowUp"); time.sleep(0.9); page.keyboard.up("ArrowUp"); time.sleep(0.4)
    R["checks"]["chest_key_opened"] = {"keys": tel(page)["player"]["keys"], "chests": tel(page)["chests"]}
    R["shots"].append(shot(page, "09b_chest_open.png")); R["fb"].append(fb_png(page, "fb_09b_chest.png"))
    R["audio"]["dungeon"] = rms(page)
    page.evaluate("() => window.__zelda16Debug.dungeon('hall')"); time.sleep(0.7)
    R["shots"].append(shot(page, "10_dungeon_hall.png")); R["fb"].append(fb_png(page, "fb_10_hall.png"))
    page.keyboard.down("ArrowRight"); time.sleep(2.8); page.keyboard.up("ArrowRight"); time.sleep(0.4)
    R["checks"]["locked_door_pass"] = {"room": page.evaluate("() => window.__zelda16Debug.getState() + ':' + window.__zelda16Debug.getTelemetry().roomId"), "keys_left": tel(page)["player"]["keys"], "unlocked": page.evaluate("() => Object.keys(Z16.Game.get().unlocked)")}
    R["shots"].append(shot(page, "11_dungeon_gauntlet.png")); R["fb"].append(fb_png(page, "fb_11_gauntlet.png"))
    # --- boss room ---
    page.evaluate("() => window.__zelda16Debug.dungeon('bossroom')"); time.sleep(0.7)
    R["shots"].append(shot(page, "12_boss_intro.png"))
    time.sleep(1.6)
    R["checks"]["boss_state"] = tel(page)["boss"]
    R["shots"].append(shot(page, "13_boss_eye_open.png")); R["fb"].append(fb_png(page, "fb_13_boss.png"))
    R["audio"]["boss"] = rms(page)
    # simulate the final blow + rescue crystal walk-in -> ending
    page.evaluate("() => window.__zelda16Debug.rescueReady()"); time.sleep(0.4)
    page.evaluate("() => window.__zelda16Debug.setPos(224, 190)"); time.sleep(1.6)
    R["checks"]["ending_state"] = page.evaluate("() => window.__zelda16Debug.getState()")
    R["shots"].append(shot(page, "14_ending.png")); R["fb"].append(fb_png(page, "fb_14_ending.png"))
    R["audio"]["ending"] = rms(page)
    page.keyboard.press("Enter"); time.sleep(0.5)
    R["checks"]["after_ending_enter"] = page.evaluate("() => window.__zelda16Debug.getState()")
    # --- every other biome (fb dump + key phone shots) ---
    biomes = [("snowpass",0,0,13,12,"15_snowpeak.png"),("mountain",1,0,14,11,"16_mountain.png"),("graveyard",2,0,14,12,"17_graveyard.png"),
              ("desert",4,0,8,9,"18_desert.png"),("volcano",5,0,8,7,"19_volcano.png"),("coast",0,2,13,8,"20_coast.png"),
              ("canyon",5,1,12,10,None),("rivervalley",4,1,10,9,None),("farm",1,2,13,10,None),("grove",2,2,13,11,"21_grove.png"),
              ("marsh",3,2,13,9,None),("twilight",4,2,13,9,None),("quarry",5,2,14,9,None),("castletown",3,0,14,12,"22_castletown.png")]
    for (sid, cx, cy, tx, ty, shotname) in biomes:
        page.evaluate("(a) => window.__zelda16Debug.warp(a[0], a[1], a[2], a[3])", [cx, cy, tx, ty]); time.sleep(0.8)
        t = tel(page); R["fb"].append(fb_png(page, "fb_biome_" + sid + ".png")); R["checks"]["screen_" + sid] = t["screen"] + "/" + t["biome"] + "/err=" + str(len(t["errors"]))
        if shotname: R["shots"].append(shot(page, shotname))
    R["audio"]["field2"] = rms(page)
    ctx.close()

    # --- compare hub (mobile) ---
    ctx2 = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx2.new_page()
    pg.on("pageerror", lambda e: R["errors"].append("compare pageerror: " + str(e)))
    pg.on("console", lambda m: R["errors"].append("compare console.error: " + m.text) if m.type == "error" else None)
    pg.goto(URL + "compare.html", wait_until="domcontentloaded", timeout=30000); time.sleep(1.2)
    R["shots"].append(shot(pg, "23_compare_mobile_16.png"))
    pg.click("#seg-8"); time.sleep(1.0)
    R["checks"]["compare_era8"] = pg.evaluate("() => document.getElementById('stage-badge').textContent + ' | ' + document.getElementById('stage-play').href")
    R["shots"].append(shot(pg, "24_compare_mobile_8.png"))
    pg.click("#seg-64"); time.sleep(1.0)
    R["checks"]["compare_era64"] = pg.evaluate("() => document.getElementById('stage-badge').textContent + ' | ' + document.getElementById('stage-play').href")
    R["shots"].append(shot(pg, "25_compare_mobile_64.png"))
    pg.click("#btn-compare"); time.sleep(1.5)
    R["checks"]["compare_side_on"] = pg.evaluate("() => document.getElementById('compare-all').classList.contains('on')")
    R["shots"].append(shot(pg, "26_compare_side_mobile.png"))
    ctx2.close()
    # --- desktop 1280x800 ---
    ctx3 = browser.new_context(viewport={"width": 1280, "height": 800})
    pd = ctx3.new_page()
    pd.on("pageerror", lambda e: R["errors"].append("desktop pageerror: " + str(e)))
    pd.on("console", lambda m: R["errors"].append("desktop console.error: " + m.text) if m.type == "error" else None)
    pd.goto(URL, wait_until="domcontentloaded", timeout=30000)
    pd.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
    pd.evaluate("() => window.__zelda16Debug.clearSave()"); time.sleep(1.8)
    R["shots"].append(shot(pd, "27_desktop_title.png"))
    tap_fb(pd, 224, 126); time.sleep(0.5); tap_fb(pd, 90, 140); time.sleep(1.2)
    R["shots"].append(shot(pd, "28_desktop_play.png")); R["fb"].append(fb_png(pd, "fb_28_desktop.png"))
    pd.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)"); time.sleep(0.8)
    R["shots"].append(shot(pd, "28b_desktop_field.png"))
    pd.goto(URL + "compare.html", wait_until="domcontentloaded"); time.sleep(1.2)
    pd.click("#btn-compare"); time.sleep(2.0)
    R["shots"].append(shot(pd, "29_compare_desktop_side.png"))
    R["checks"]["desktop_overflow"] = pd.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    ctx3.close()
    # --- landscape phone 844x390 ---
    ctx4 = browser.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pl = ctx4.new_page()
    pl.on("pageerror", lambda e: R["errors"].append("landscape pageerror: " + str(e)))
    pl.on("console", lambda m: R["errors"].append("landscape console.error: " + m.text) if m.type == "error" else None)
    pl.goto(URL, wait_until="domcontentloaded", timeout=30000)
    pl.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
    pl.evaluate("() => window.__zelda16Debug.clearSave()"); time.sleep(1.6)
    R["shots"].append(shot(pl, "30_landscape_title.png"))
    R["checks"]["landscape_overflow"] = pl.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    tap_fb(pl, 224, 126); time.sleep(0.5); tap_fb(pl, 90, 140); time.sleep(1.2)
    R["shots"].append(shot(pl, "31_landscape_play.png"))
    R["checks"]["landscape_play_state"] = pl.evaluate("() => window.__zelda16Debug.getState()")
    pl.keyboard.down("ArrowRight"); time.sleep(0.3); pl.keyboard.up("ArrowRight")
    R["checks"]["landscape_walk"] = tel(pl)["player"]["x"]
    ctx4.close()
    # --- offline PWA check ---
    ctx5 = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    po = ctx5.new_page()
    po.goto(URL, wait_until="load", timeout=30000)
    po.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
    try:
        po.evaluate("() => navigator.serviceWorker.ready.then(r => r.active ? r.active.state : 'none')")
    except Exception:
        pass
    time.sleep(1.2)
    sw_state = po.evaluate("() => navigator.serviceWorker.controller ? 'controlled' : 'no-controller'")
    ctx5.set_offline(True)
    try:
        po.reload(wait_until="domcontentloaded", timeout=20000)
        po.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=15000)
        time.sleep(1.2)
        R["checks"]["offline"] = {"sw": sw_state, "reload_ready": True, "errors": po.evaluate("() => window.__zelda16Debug.getTelemetry().errors")}
        R["shots"].append(shot(po, "32_offline_title.png"))
    except Exception as e:
        R["checks"]["offline"] = {"sw": sw_state, "reload_ready": False, "err": str(e)[:200]}
    ctx5.close()
    browser.close()

(OUT / "audit_part2.json").write_text(json.dumps(R, indent=2))
print(json.dumps({"checks": R["checks"], "audio": R["audio"], "errors": R["errors"][:10]}, indent=2))
print("shots", len(R["shots"]), "fb", len(R["fb"]))
