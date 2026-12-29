
import time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page(); errs=[]
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2); time.sleep(0.4)
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252)); time.sleep(0.8)
    page.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)"); time.sleep(0.6)
    print("state0", page.evaluate("() => window.__zelda16Debug.getState()"))
    page.keyboard.down("Enter"); time.sleep(0.06)
    print("during", page.evaluate("() => JSON.stringify({st: window.__zelda16Debug.getState(), inp: Z16.Input})"))
    page.keyboard.up("Enter"); time.sleep(0.4)
    print("after", page.evaluate("() => window.__zelda16Debug.getState()"))
    page.keyboard.press("Enter"); time.sleep(0.4)
    print("after press", page.evaluate("() => window.__zelda16Debug.getState()"))
    print("errs", errs[:3])
    ctx.close(); b.close()
