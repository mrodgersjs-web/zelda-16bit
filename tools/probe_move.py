
import time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    time.sleep(0.4)
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252))
    time.sleep(0.8)
    print("state", page.evaluate("() => window.__zelda16Debug.getState()"))
    print("tel0", page.evaluate("() => JSON.stringify({p: window.__zelda16Debug.getTelemetry().player, tele: window.__zelda16Debug.getTelemetry().screen})"))
    page.keyboard.down("ArrowRight")
    time.sleep(0.25)
    print("input during", page.evaluate("() => JSON.stringify(Z16.Input)"))
    print("tel during", page.evaluate("() => JSON.stringify(window.__zelda16Debug.getTelemetry().player)"))
    page.keyboard.up("ArrowRight")
    time.sleep(0.2)
    print("tel after", page.evaluate("() => JSON.stringify(window.__zelda16Debug.getTelemetry().player)"))
    ctx.close(); b.close()
