
import time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    time.sleep(0.5)
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252))
    time.sleep(0.6)
    try:
        page.evaluate("() => window.__zelda16Debug.dungeon('hall')")
    except Exception as e:
        print("EVAL ERR:", str(e)[:800])
    time.sleep(0.5)
    print("ERRS:", errs[:5])
    print(page.evaluate("() => JSON.stringify(window.__zelda16Debug.getTelemetry())")[:600])
    ctx.close(); b.close()
