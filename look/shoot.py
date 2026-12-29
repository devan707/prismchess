import asyncio, os
from urllib.parse import quote
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]
U = "http://localhost:5212/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(q, w, h=844, touch=False, scale=2):
            c = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=touch, is_mobile=touch)
            g = await c.new_page()
            g.on("pageerror", lambda e: print("page error", str(e)[:400]))
            g.on("console", lambda m: print("console", m.text[:300]) if m.type in ("error", "warning") else None)
            await g.goto(f"{U}?{q}"); await g.wait_for_timeout(6000)
            if not (await g.inner_text("body")).strip(): await g.reload(); await g.wait_for_timeout(8000)
            return g
        shut = lambda g: g.evaluate("!document.querySelector('[role=dialog]')")
        async def snap(g, n): await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=74)
        async def check(n, ok): print("OK  " if ok else "BAD ", n)
        async def part(f):
            try: await f()
            except Exception as e: print("STOPPED", f.__name__, str(e)[:500])
        async def phone():
            for look in ("dark", "light"):
                g = await page(look, 390, touch=True); cdp = await g.context.new_cdp_session(g)
                board = g.get_by_role("button", name="See how Priest moves").first
                await board.scroll_into_view_if_needed(); await g.evaluate("scrollBy(0, 60)"); await g.wait_for_timeout(400)
                y = await g.evaluate("scrollY"); size = await board.bounding_box(); await check(f"tap target {size['width']}x{size['height']}", size["width"] >= 44 and size["height"] >= 44)
                await snap(g, f"phone-{look}-list")
                async def opened():
                    await board.tap(); await g.wait_for_timeout(900); return not await shut(g)
                async def still(n):
                    await g.wait_for_timeout(900); at = await g.evaluate("scrollY"); await check(f"{look} {n}: focus on {await g.evaluate('document.activeElement.ariaLabel')}, shut, list at {at} (was {y})", await shut(g) and at == y and "/pieces/" not in g.url)
                await check(f"{look} tap opens", await opened()); await snap(g, f"phone-{look}-open")
                print("  says:", (await g.inner_text("[role=dialog]"))[:500].replace("\n", " | "))
                await g.get_by_role("button", name="Close").tap(); await still("the X")
                await opened(); await g.touchscreen.tap(195, 30); await still("a tap outside")
                await opened(); await g.go_back(); await still("the back button")
                await opened(); await g.keyboard.press("Escape"); await still("Escape")
                box = await g.evaluate("(() => 0)()")
                async def pull(by, steps=8, wait=40):
                    top = await g.evaluate("document.querySelector('[role=dialog]').getBoundingClientRect().top + 60")
                    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 195, "y": top}]})
                    for i in range(1, steps + 1):
                        await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 195, "y": top + by * i / steps}]}); await g.wait_for_timeout(wait)
                    if by == 60: print("  follows the finger:", await g.evaluate("document.querySelector('[role=dialog]').style.transform"))
                    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                await opened(); await pull(60); await g.wait_for_timeout(700); await check(f"{look} a short pull stays", not await shut(g) and await g.evaluate("document.querySelector('[role=dialog]').style.transform") == "")
                await pull(200); await still("a long pull")
                await opened(); await g.get_by_role("link", name="See the piece").tap(); await g.wait_for_timeout(900)
                await check(f"{look} See the piece opens its page", "/pieces/" in g.url and await shut(g))
                await g.go_back(); await g.wait_for_timeout(1500); at = await g.evaluate("scrollY"); await check(f"{look} Back from it: list at {at} (was {y})", "/pieces/" not in g.url and abs(at - y) < 3)
                card = g.locator("li", has=board).first; bb = await card.bounding_box(); await g.touchscreen.tap(bb["x"] + 50, bb["y"] + 50); await g.wait_for_timeout(800)
                await check(f"{look} a tap on the picture opens the page", "/pieces/" in g.url)
                await g.context.close()
        async def small():
            g = await page("dark", 320, 568, touch=True)
            for n in ("Priest", "Medusa", "Trebuchet", "Archer"):
                x = g.get_by_role("button", name=f"See how {n} moves").first
                if not await x.count(): print("none called", n); continue
                await x.tap(); await g.wait_for_timeout(900); await snap(g, f"small-{n}")
                print(n, "sideways:", await g.evaluate("(() => { const d = document.querySelector('[role=dialog]'); return d.scrollWidth > d.clientWidth; })()"), "taller than its room:", await g.evaluate("(() => { const d = document.querySelector('[role=dialog]'); return [d.scrollHeight, d.clientHeight]; })()"))
                await g.keyboard.press("Escape"); await g.wait_for_timeout(700)
            await g.context.close()
        async def computer():
            for look in ("dark", "light"):
                g = await page(look, 1280, 800, scale=1); await g.evaluate("scrollTo(0, 500)"); await g.wait_for_timeout(300)
                x = g.get_by_role("button", name="See how Priest moves").first; await x.scroll_into_view_if_needed(); y = await g.evaluate("scrollY")
                await x.focus(); await g.keyboard.press("Enter"); await g.wait_for_timeout(700); await snap(g, f"computer-{look}-open")
                await g.keyboard.press("Tab"); print("  first stop inside:", await g.evaluate("document.activeElement.textContent"))
                await g.keyboard.press("Escape"); await g.wait_for_timeout(700)
                print("  now", await g.evaluate("[scrollY, document.activeElement.ariaLabel]"), "was", y)
                await check(f"computer {look} Escape: shut, same place, back on the board", await shut(g) and await g.evaluate("scrollY") == y and await g.evaluate("document.activeElement.getAttribute('aria-label')") == "See how Priest moves")
                await g.context.close()
        async def posts():
            g = await page("post&n=" + quote("Dragon,Priest,Twisted Ring"), 390, touch=True); await snap(g, "posts")
            await g.get_by_role("button", name="See how Priest moves").tap(); await g.wait_for_timeout(900); await check("in a post it opens", not await shut(g)); await snap(g, "posts-open")
            await g.context.close()
        async def side():
            g = await page("dark", 740, 360, touch=True); await g.get_by_role("button", name="See how Priest moves").first.tap(); await g.wait_for_timeout(900); await snap(g, "sideways"); await g.context.close()
        for f in (phone, small, computer, posts, side): await part(f)
        await b.close()
asyncio.run(main())
