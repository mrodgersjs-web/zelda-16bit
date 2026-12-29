
import base64, time
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path("/tmp/zelda16-proof")
def fb(page, name):
    data = page.evaluate("() => Z16.fb.canvas.toDataURL('image/png')")
    (OUT / name).write_bytes(base64.b64decode(data.split(",", 1)[1]))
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
    page.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)"); time.sleep(0.5)
    fb(page, "fb_swing2.png")
    page.keyboard.down("x"); time.sleep(0.03)
    fb(page, "fb_swing3.png")
    page.keyboard.up("x"); time.sleep(0.4)
    page.keyboard.press("m"); time.sleep(0.9)
    fb(page, "fb_map7_new.png")
    print("state", page.evaluate("() => window.__zelda16Debug.getState()"), "errs", errs[:3])
    ctx.close(); b.close()
