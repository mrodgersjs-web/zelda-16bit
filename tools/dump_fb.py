
import base64, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path("/tmp/zelda16-proof"); OUT.mkdir(parents=True, exist_ok=True)
def save_fb(page, name):
    data = page.evaluate("() => Z16.fb.canvas.toDataURL('image/png')")
    (OUT / name).write_bytes(base64.b64decode(data.split(",", 1)[1]))
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    time.sleep(1.6)
    save_fb(page, "fb_title.png")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2); time.sleep(0.4)
    save_fb(page, "fb_file.png")
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252)); time.sleep(1.0)
    save_fb(page, "fb_forest.png")
    page.evaluate("() => window.__zelda16Debug.warp(2, 1, 13, 10)"); time.sleep(0.8)
    save_fb(page, "fb_field.png")
    page.evaluate("() => window.__zelda16Debug.warp(0, 1, 8, 9)"); time.sleep(0.8)
    save_fb(page, "fb_lake.png")
    page.evaluate("() => window.__zelda16Debug.dungeon('bossroom')"); time.sleep(2.1)
    save_fb(page, "fb_boss.png")
    page.evaluate("() => window.__zelda16Debug.dungeon('hall')"); time.sleep(0.6)
    save_fb(page, "fb_dungeon.png")
    ctx.close(); b.close()
print("done")
