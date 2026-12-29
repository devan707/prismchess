import asyncio, os
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(port, q, w=390):
            g = await (await b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2)).new_page()
            g.on("pageerror", lambda e: print("page error", str(e)[:400]))
            g.on("console", lambda m: print("console", m.text[:300]) if m.type == "error" else None)
            await g.goto(f"http://localhost:{port}/{q}"); await g.wait_for_timeout(9000); return g
        async def shot(g, n):
            await g.wait_for_timeout(1500); await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=72)
        async def tap(g, name, exact=True): await g.get_by_role("button", name=name, exact=exact).first.click(timeout=8000)
        async def down(g, n):
            await g.get_by_role("heading", name="Or pick another look").scroll_into_view_if_needed(); await g.mouse.move(190, 500); await g.mouse.wheel(0, 700); await shot(g, n)
        for light in ("", "&light"):
            t = "light" if light else "dark"
            for name, port in (("old", 5201), ("new", 5202)):
                try:
                    g = await page(port, "?a" + light); await shot(g, f"{name}-1-{t}")
                    if name == "old": await tap(g, "Have the Wizard draw it"); await shot(g, f"old-2-{t}"); continue
                    await down(g, f"new-2-under-{t}"); await tap(g, "My picture"); await shot(g, f"new-3-picture-{t}"); await tap(g, "Emoji"); await shot(g, f"new-3-emoji-{t}")
                    await g.mouse.wheel(0, -5000); await tap(g, "One color"); await shot(g, f"new-4-color-{t}"); await tap(g, "Its own colors")
                    await g.get_by_label("What should it look like?").fill("draw it made of glass"); await tap(g, "Crystal"); await tap(g, "Draw it for 15 shards"); await g.wait_for_timeout(500); await g.screenshot(path=f"{OUT}/new-5-busy-{t}.jpg", type="jpeg", quality=72)
                    await g.wait_for_timeout(2500); await shot(g, f"new-6-two-{t}"); print("sent", await g.evaluate("JSON.stringify(window.asked)"))
                    await tap(g, "Picture 1"); await shot(g, f"new-7-picked-{t}"); await tap(g, "Draw two new ones"); await shot(g, f"new-8-again-{t}")
                    await tap(g, "Picture 2"); await tap(g, "Use this one"); await g.wait_for_timeout(1500); await shot(g, f"new-9-editor-{t}")
                    g = await page(port, "?bob" + light); await tap(g, "Draw it for 15 shards"); await g.wait_for_timeout(1200); await shot(g, f"new-q-{t}")
                    await tap(g, "A stone giant"); await g.wait_for_timeout(3000); print("answer sent", await g.evaluate("JSON.stringify(window.asked)")); await shot(g, f"new-q2-{t}")
                except Exception as e:
                    print("STOPPED", name, t, str(e)[:500]); await g.screenshot(path=f"{OUT}/x-{name}-{t}.jpg", type="jpeg", quality=60)
        g = await page(5202, "?a", 1200); await shot(g, "new-wide")
        await b.close()
asyncio.run(main())
