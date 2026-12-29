import asyncio, os
from urllib.parse import quote
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]
FEW = quote("Wheel,Catapult,Twin Engine,Unstoppable Pawn,Dragon,Uragaan,Nosoi,Twisted Ring")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def shot(n, port, q, w, h=844, full=False, scale=2):
            try:
                g = await (await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale)).new_page()
                g.on("pageerror", lambda e: print(n, "page error", str(e)[:400]))
                g.on("console", lambda m: print(n, "console", m.text[:300]) if m.type == "error" else None)
                await g.goto(f"http://localhost:{port}/?{q}"); await g.wait_for_timeout(6000)
                if not (await g.inner_text('body')).strip(): await g.reload(); await g.wait_for_timeout(8000)
                print(n, "wider than the screen:", await g.evaluate("document.documentElement.scrollWidth > innerWidth"))
                await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=74, full_page=full); await g.context.close()
            except Exception as e: print("STOPPED", n, str(e)[:400])
        for who, port in (("old", 5211), ("new", 5212)):
            await shot(f"{who}-phone-dark", port, f"n={FEW}", 390, full=True)
            await shot(f"{who}-post-dark", port, f"post&n={FEW}", 390)
            await shot(f"{who}-wide-dark", port, "a", 1200, 900, scale=1.5)
        await shot("new-phone-light", 5212, f"light&n={FEW}", 390, full=True)
        await shot("new-tablet-light", 5212, "light", 700, 1000)
        await shot("new-far-dark", 5212, "n="+quote("Trebuchet,Dragon,True Fatalis,Fatalis,sniper,Priest,Shapeshifter,Medusa"), 1200, 700, scale=2)
        await b.close()
asyncio.run(main())
