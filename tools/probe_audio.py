
import time, json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.goto("http://127.0.0.1:8931/", wait_until="domcontentloaded")
    page.wait_for_function("() => window.__zelda16Debug && window.__zelda16Debug.isReady()")
    box = page.locator("#game-canvas").bounding_box()
    page.mouse.click(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    for i in range(5):
        time.sleep(0.6)
        print(page.evaluate("() => JSON.stringify({a: window.__zelda16Debug.getAudioState(), s: window.__zelda16AudioAnalyser.getStereo()})"))
    # probe direct tone through analyser path? create osc to destination and check analyser
    print(page.evaluate("() => { const ctx = Z16.Audio.getContext(); return ctx.state + ' sr=' + ctx.sampleRate + ' dest=' + (ctx.destination ? ctx.destination.channelCount : 'x'); }"))
    ctx.close(); b.close()
