
import json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path("/tmp/zelda16-proof"); OUT.mkdir(parents=True, exist_ok=True)
URL = "http://127.0.0.1:8931/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    page.on("console", lambda m: errs.append("console." + m.type + ": " + m.text) if m.type in ("error", "warning") else None)
    page.goto(URL, wait_until="domcontentloaded", timeout=30000)
    try:
        page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady() === true", timeout=15000)
    except Exception as e:
        errs.append("waitReady failed: " + str(e))
    time.sleep(1.6)
    page.screenshot(path=str(OUT / "smoke_title.png"))
    tel = page.evaluate("() => window.__zelda16Debug.getTelemetry()")
    print("TITLE TEL", json.dumps({k: tel.get(k) for k in ("state","fps","errors","presenter","audio")}))
    # tap canvas -> file select
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"]*0.5, box["y"] + box["height"]*0.5)
    time.sleep(0.6)
    print("STATE after tap:", page.evaluate("() => window.__zelda16Debug.getState()"))
    page.screenshot(path=str(OUT / "smoke_file.png"))
    # tap card 1 in fb coords
    page.mouse.click(box["x"] + box["width"]*(90/448), box["y"] + box["height"]*(140/252))
    time.sleep(1.0)
    print("STATE after card:", page.evaluate("() => window.__zelda16Debug.getState()"))
    page.screenshot(path=str(OUT / "smoke_play.png"))
    tel = page.evaluate("() => window.__zelda16Debug.getTelemetry()")
    print("PLAY TEL", json.dumps({k: tel.get(k) for k in ("state","mode","screen","screenName","player","errors","audio","analyser","fps")}))
    print("ERRORS:", errs[:15])
    ctx.close(); browser.close()
