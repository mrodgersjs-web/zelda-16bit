
"""Full evidence capture for Zelda 16-Bit Edition (Chromium, phone portrait 390x844 @2x)."""
import json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path("/tmp/zelda16-proof"); OUT.mkdir(parents=True, exist_ok=True)
URL = "http://127.0.0.1:8931/"
ARGS = ["--autoplay-policy=no-user-gesture-required"]

def tap_fb(page, fx, fy):
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * fx / 448.0, box["y"] + box["height"] * fy / 252.0)

def tel(page):
    return page.evaluate("() => window.__zelda16Debug.getTelemetry()")

def rms(page, samples=12, delay=0.09):
    return page.evaluate("""(n) => { return new Promise((resolve) => {
        const a = window.__zelda16AudioAnalyser; let acc = 0, l = 0, r = 0, pk = 0, k = 0;
        const tick = () => { const s = a.getStereo(); acc += s.rms; l += s.left; r += s.right; pk = Math.max(pk, s.peak); k++;
            if (k < n) setTimeout(tick, %d); else resolve({ rms: +(acc / k).toFixed(4), left: +(l / k).toFixed(4), right: +(r / k).toFixed(4), peak: +pk.toFixed(3), dbfs: +(20 * Math.log10(acc / k)).toFixed(1), track: window.__zelda16Debug.getAudioState().track }); };
        tick(); }); }""" % int(delay * 1000), samples)

def shot(page, name):
    p = OUT / name
    page.screenshot(path=str(p))
    return str(p)

def main():
    results = {"shots": [], "errors": [], "checks": {}, "audio": {}, "screens": {}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=ARGS)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: results["errors"].append("pageerror: " + str(e)))
        page.on("console", lambda m: results["errors"].append("console.error: " + m.text) if m.type == "error" else None)
        page.goto(URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=20000)
        page.evaluate("() => window.__zelda16Debug.clearSave()")
        time.sleep(1.8)
        results["shots"].append(shot(page, "01_title.png"))
        # audio unlock by first tap anywhere on canvas (zero friction)
        tap_fb(page, 224, 126)
        results["audio"]["title"] = rms(page, 16, 0.08)
        time.sleep(0.5)
        results["shots"].append(shot(page, "02_file.png"))
        results["checks"]["state_after_1_tap"] = page.evaluate("() => window.__zelda16Debug.getState()")
        # 2nd tap: quest card 1
        tap_fb(page, 90, 140)
        time.sleep(1.4)
        results["checks"]["state_after_2_taps"] = page.evaluate("() => window.__zelda16Debug.getState()")
        results["shots"].append(shot(page, "03_overworld.png"))
        results["audio"]["forest"] = rms(page, 16, 0.08)
        results["screens"]["forest"] = tel(page)
        # movement check: walk right for 0.6s
        x0 = tel(page)["player"]["x"]
        page.keyboard.down("ArrowRight"); time.sleep(0.6); page.keyboard.up("ArrowRight")
        time.sleep(0.15)
        results["checks"]["walk_right_dx"] = tel(page)["player"]["x"] - x0
        results["shots"].append(shot(page, "03b_walk.png"))
        # field vista + combat
        page.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)")
        time.sleep(0.9)
        page.evaluate("() => window.__zelda16Debug.spawnEnemy('spitter', 268, 176)")
        time.sleep(0.4)
        results["shots"].append(shot(page, "04_field.png"))
        results["audio"]["field"] = rms(page, 16, 0.08)
        results["screens"]["field"] = tel(page)
        e0 = tel(page)["enemies"]
        # swing sword (hold A briefly), capture mid-swing
        page.keyboard.down("x"); time.sleep(0.12)
        results["shots"].append(shot(page, "05_combat.png"))
        page.keyboard.up("x")
        time.sleep(0.5)
        # spin attack: hold A to charge, release, capture
        page.keyboard.down("x"); time.sleep(0.82)
        results["shots"].append(shot(page, "05b_charge.png"))
        page.keyboard.up("x"); time.sleep(0.07)
        results["shots"].append(shot(page, "05c_spin.png"))
        time.sleep(0.5)
        results["checks"]["enemies_before_after_swings"] = [e0, tel(page)["enemies"]]
        # lake vista + bridge
        page.evaluate("() => window.__zelda16Debug.warp(0, 1, 8, 9)")
        time.sleep(0.9); results["shots"].append(shot(page, "06_lake.png")); results["screens"]["lake"] = tel(page)
        # hollow village
        page.evaluate("() => window.__zelda16Debug.warp(3, 1, 13, 11)")
        time.sleep(0.9); results["shots"].append(shot(page, "07_village.png")); results["screens"]["village"] = tel(page)
        # castle town
        page.evaluate("() => window.__zelda16Debug.warp(3, 0, 14, 12)")
        time.sleep(0.9); results["shots"].append(shot(page, "08_castletown.png")); results["screens"]["castletown"] = tel(page)
        # dungeon: hall
        page.evaluate("() => window.__zelda16Debug.dungeon('hall')")
        time.sleep(1.0); results["shots"].append(shot(page, "09_dungeon.png")); results["screens"]["dungeon"] = tel(page)
        results["audio"]["dungeon"] = rms(page, 16, 0.08)
        ctx.close(); browser.close()

    (OUT / "audit_partial.json").write_text(json.dumps(results, indent=2))
    print(json.dumps({k: results[k] for k in ("checks", "audio")}, indent=2))
    print("ERRORS:", results["errors"][:10])
    print("shots:", len(results["shots"]))

if __name__ == "__main__":
    main()
