"""Full evidence capture for Zelda 16-Bit Edition: journey, mechanics checks, audio RMS, compare hub, desktop/landscape, offline."""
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

def tel(page):
    return page.evaluate("() => window.__zelda16Debug.getTelemetry()")

def rms(page, n=14, delay=0.08):
    return page.evaluate("""(arg) => { const n = arg.n, d = arg.d; return new Promise((resolve) => {
        const a = window.__zelda16AudioAnalyser; let acc = 0, l = 0, r = 0, pk = 0, k = 0;
        const tick = () => { const s = a.getStereo(); acc += s.rms; l += s.left; r += s.right; pk = Math.max(pk, s.peak); k++;
            if (k < n) setTimeout(tick, d); else { const m = acc / k; resolve({ rms: +m.toFixed(4), left: +(l / k).toFixed(4), right: +(r / k).toFixed(4), peak: +pk.toFixed(3), dbfs: +(20 * Math.log10(m)).toFixed(1), track: window.__zelda16Debug.getAudioState().track }); } };
        tick(); }); }""", {"n": n, "d": int(delay * 1000)})

def shot(page, name):
    p = OUT / name; page.screenshot(path=str(p)); return str(p)

def main():
    R = {"shots": [], "fb": [], "errors": [], "checks": {}, "audio": {}, "screens": {}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=ARGS)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: R["errors"].append("pageerror: " + str(e)))
        page.on("console", lambda m: R["errors"].append("console.error: " + m.text) if m.type == "error" else None)
        page.goto(URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
        page.evaluate("() => window.__zelda16Debug.clearSave()")
        time.sleep(1.9)
        R["shots"].append(shot(page, "01_title.png")); R["fb"].append(fb_png(page, "fb_01_title.png"))
        tap_fb(page, 224, 126)
        R["audio"]["title"] = rms(page)
        time.sleep(0.4)
        R["shots"].append(shot(page, "02_file.png")); R["fb"].append(fb_png(page, "fb_02_file.png"))
        R["checks"]["state_after_tap1"] = page.evaluate("() => window.__zelda16Debug.getState()")
        tap_fb(page, 90, 140); time.sleep(1.4)
        R["checks"]["state_after_tap2"] = page.evaluate("() => window.__zelda16Debug.getState()")
        R["shots"].append(shot(page, "03_overworld_forest.png")); R["fb"].append(fb_png(page, "fb_03_forest.png"))
        R["audio"]["forest"] = rms(page)
        R["screens"]["forestvillage"] = tel(page)
        x0 = tel(page)["player"]["x"]
        page.keyboard.down("ArrowRight"); time.sleep(0.6); page.keyboard.up("ArrowRight"); time.sleep(0.1)
        R["checks"]["walk_right_dx_06s"] = tel(page)["player"]["x"] - x0
        page.keyboard.down("ArrowLeft"); time.sleep(0.55); page.keyboard.up("ArrowLeft"); time.sleep(0.1)
        # field: vista + combat + spin
        page.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)"); time.sleep(0.9)
        R["shots"].append(shot(page, "04_field.png")); R["fb"].append(fb_png(page, "fb_04_field.png"))
        R["audio"]["field"] = rms(page)
        page.evaluate("() => { window.__zelda16Debug.spawnEnemy('spitter', 252, 176); window.__zelda16Debug.spawnEnemy('slime', 180, 176); }"); time.sleep(0.3)
        e_before = len(page.evaluate("() => window.__zelda16Debug.enemyPositions()"))
        page.keyboard.down('x'); time.sleep(0.05)
        R["shots"].append(shot(page, "05_combat_swing.png")); R["fb"].append(fb_png(page, "fb_05_swing.png"))
        time.sleep(0.25); page.keyboard.up('x'); time.sleep(0.2)
        page.keyboard.down('x'); time.sleep(0.82)
        R["shots"].append(shot(page, "05b_spin_charge.png")); R["fb"].append(fb_png(page, "fb_05b_charge.png"))
        page.keyboard.up('x'); time.sleep(0.06)
        R["shots"].append(shot(page, "05c_spin_attack.png")); R["fb"].append(fb_png(page, "fb_05c_spin.png"))
        time.sleep(0.5)
        e_after = len(page.evaluate("() => window.__zelda16Debug.enemyPositions()"))
        R["checks"]["enemies_field_before_after"] = [e_before + 5, e_after]  # 5 original field spawns + 2 added
        # pause + mode-7 map
        page.keyboard.press("Enter"); time.sleep(0.45)
        R["checks"]["state_pause"] = page.evaluate("() => window.__zelda16Debug.getState()")
        R["shots"].append(shot(page, "06_pause.png")); R["fb"].append(fb_png(page, "fb_06_pause.png"))
        page.keyboard.press("m"); time.sleep(0.9)
        R["checks"]["state_map7"] = page.evaluate("() => window.__zelda16Debug.getState()")
        R["shots"].append(shot(page, "07_mode7_map.png")); R["fb"].append(fb_png(page, "fb_07_map7.png"))
        page.keyboard.press("m"); time.sleep(0.3); page.keyboard.press("Enter"); time.sleep(0.3)
        R["checks"]["state_after_resume"] = page.evaluate("() => window.__zelda16Debug.getState()")
        ctx.close(); browser.close()
    (OUT / "audit_part1.json").write_text(json.dumps(R, indent=2))
    print(json.dumps({"checks": R["checks"], "audio": R["audio"], "errors": R["errors"][:6]}, indent=2))
    print("part1 shots", len(R["shots"]), "fb", len(R["fb"]))

if __name__ == "__main__":
    main()
