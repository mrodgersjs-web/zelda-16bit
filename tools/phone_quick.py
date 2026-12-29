
import time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page(); page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()"); time.sleep(1.6)
    page.screenshot(path="/tmp/zelda16-proof/phone_title2.png")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2); time.sleep(0.5)
    page.screenshot(path="/tmp/zelda16-proof/phone_file2.png")
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252)); time.sleep(1.2)
    page.screenshot(path="/tmp/zelda16-proof/phone_play2.png")
    print("box", box)
    ctx.close(); b.close()
