import asyncio, os
from urllib.parse import quote
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]
FEW = quote("Catapult,Wheel,Twin Engine,Archer,Unstoppable Pawn,Twisted Ring,Anvil,Dragon")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def shot(n, port, q, w, h=844, full=False, scale=2):
            try:
                g = await (await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale)).new_page()
                g.on("pageerror", lambda e: print(n, "page error", str(e)[:400]))
                g.on("console", lambda m: print(n, "console", m.text[:300]) if m.type == "error" else None)
                await g.goto(f"http://localhost:{port}/?{q}"); await g.wait_for_timeout(8000)
                print(n, "wider than the screen:", await g.evaluate("document.documentElement.scrollWidth > innerWidth"))
                await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=74, full_page=full); await g.context.close()
            except Exception as e: print("STOPPED", n, str(e)[:400])
        for who, port in (("old", 5201), ("new", 5202)):
            await shot(f"{who}-phone-dark", port, f"n={FEW}", 390, full=True)
            await shot(f"{who}-post-dark", port, f"post&n={FEW}", 390)
            await shot(f"{who}-wide-dark", port, "a", 1200, 900, scale=1.5)
        await shot("new-phone-light", 5202, f"light&n={FEW}", 390, full=True)
        await shot("new-staff-dark", 5202, f"staff&n={FEW}", 390)
        await shot("new-small-dark", 5202, f"n={FEW}", 320)
        await shot("new-tablet-light", 5202, "light", 700, 1000)
        await shot("new-staff-wide", 5202, "staff", 1200, 600, scale=1.5)
        await shot("new-all-dark", 5202, "a", 1200, 900, full=True, scale=1.5)
        await b.close()
asyncio.run(main())
