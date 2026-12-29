
import time, json
from playwright.sync_api import sync_playwright
JS_RMS = """() => { const a = window.__zelda16AudioAnalyser; let rms=0, pk=0, l=0, r=0, n=0; for (let k=0;k<12;k++){ const s=a.getStereo(); rms+=s.rms; l+=s.left; r+=s.right; pk=Math.max(pk,s.peak); n++; } return {rms:+(rms/n).toFixed(4), l:+(l/n).toFixed(4), r:+(r/n).toFixed(4), peak:+pk.toFixed(3), track: window.__zelda16Debug.getAudioState().track}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    time.sleep(1.2)
    print("title", page.evaluate(JS_RMS))
    page.mouse.click(box["x"]+box["width"]*(90/448), box["y"]+box["height"]*(140/252))
    time.sleep(1.5)
    print("forest", page.evaluate(JS_RMS))
    for name, js in [("field", "window.__zelda16Debug.warp(2,1,10,12)"), ("village", "window.__zelda16Debug.warp(3,1,13,11)"), ("desert", "window.__zelda16Debug.warp(4,0,8,9)"), ("dungeon", "window.__zelda16Debug.dungeon('hall')"), ("boss", "window.__zelda16Debug.dungeon('bossroom')")]:
        page.evaluate(js)
        time.sleep(1.6)
        print(name, page.evaluate(JS_RMS))
    ctx.close(); b.close()
