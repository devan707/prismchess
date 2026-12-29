import asyncio, json, os, re
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]; notes = []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(q, w=390, c=None):
            c = c or await b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2)
            g = await c.new_page()
            g.on("pageerror", lambda e: notes.append("page error: " + str(e)[:300])); g.on("console", lambda m: notes.append("console: " + m.text[:300]) if m.type == "error" else None)
            await g.goto("http://localhost:5199/" + q); await g.wait_for_timeout(2500); return g
        async def shot(g, n):
            await g.wait_for_timeout(900); await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=72, full_page=True)
        async def tap(g, name): await g.get_by_role("button", name=re.compile("^" + name)).first.click(timeout=8000); await g.wait_for_timeout(1300)
        async def js(g, x): return await g.evaluate(x)
        async def link(g): return await g.get_by_role("button", name="Not what I meant").count()
        async def toast(g): return await js(g, "[...document.querySelectorAll('[data-sonner-toast]')].map(x => x.innerText).join(' | ')")
        async def say(g, words): await tap(g, "Not what I meant"); await g.get_by_label("What did I get wrong?").fill(words)
        asked = "JSON.stringify(window.asked)"
        async def part(name, go):
            try: await go()
            except Exception as e:
                notes.append(f"{name} STOPPED: " + str(e)[:400])
        async def cover():
            g = await page("?cover&light#cover"); await shot(g, "c1-first"); notes.append(f"link before anything is drawn: {await link(g)}")
            await tap(g, "Comic"); await tap(g, "Draw it"); notes.append(f"link after: {await link(g)}"); await shot(g, "c2-drawn")
            await say(g, "There are two trebuchets and no archer"); await shot(g, "c3-wrong")
            await js(g, "window.no = {error: 'That was the last free redraw for today.'}"); await tap(g, "Draw it again for free"); notes.append(f"day: {await toast(g)}, form still open: {await g.get_by_label('What did I get wrong?').count()}, words kept: {await g.get_by_label('What did I get wrong?').input_value()}"); await shot(g, "c4-day")
            await js(g, "window.no = 'lost'"); await tap(g, "Draw it again for free"); notes.append(f"lost: {await toast(g)} {await js(g, 'JSON.stringify(window.lost)')}")
            g = await page("?cover&light#cover", c=g.context); notes.append(f"link after a reload: {await link(g)}"); 
            await say(g, "There are two trebuchets and no archer"); btn = g.get_by_role("button", name="Draw it again for free"); await btn.dblclick(); await g.wait_for_timeout(200); notes.append("while he draws: " + await g.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && b.innerText.includes('Drawing')).map(b => b.innerText + (b.disabled ? ' (off)' : '')).join()")); await g.wait_for_timeout(1500)
            notes.append("asked: " + await js(g, asked)); notes.append(f"covers now: {await g.get_by_role('button', name=re.compile('^Use cover')).count()}, link: {await link(g)}"); await shot(g, "c5-again")
            await g.get_by_label("What should it look like?").fill("Snow at night, everything in deep blue, the Archer big in front"); await shot(g, "c6-wish"); await tap(g, "Draw another"); notes.append("asked: " + await js(g, asked)); await shot(g, "c7-wished")
            await say(g, "x y"); await js(g, "window.no = {error: 'gone', used: true}"); await tap(g, "Draw it again for free"); notes.append(f"used: link {await link(g)}, form {await g.get_by_label('What did I get wrong?').count()}, can draw another: {await g.get_by_role('button', name=re.compile('^Draw another')).is_visible()}")
        async def narrow():
            for w in (360, 320):
                g = await page("?cover#cover", w); await tap(g, "Draw it"); await tap(g, "Not what I meant"); notes.append(f"{w} cover wider than the phone: {await js(g, 'document.documentElement.scrollWidth > innerWidth')}"); await shot(g, f"n{w}-cover")
                g = await page("?piece", w); await tap(g, "Draw it"); notes.append(f"{w} piece wider: {await js(g, 'document.documentElement.scrollWidth > innerWidth')}"); await shot(g, f"n{w}-piece")
        async def piece():
            g = await page("?piece&light"); await tap(g, "Draw it"); await shot(g, "p1-drawn"); await say(g, "It should be asleep, curled up, with a blue belly"); await shot(g, "p2-wrong")
            await tap(g, "Draw it again for free"); notes.append("asked: " + await js(g, asked)); await shot(g, "p3-again"); notes.append(f"pictures: {await g.get_by_role('button', name=re.compile('^Picture')).count()}, link {await link(g)}")
            await tap(g, "Picture 1"); await g.get_by_label("Almost right?").fill("give it a hat"); await tap(g, "Change it"); await shot(g, "p4-changed"); notes.append(f"change: link {await link(g)}")
            await say(g, "the hat is missing"); await tap(g, "Draw it again for free"); notes.append("asked: " + await js(g, asked)); notes.append(f"pictures: {await g.get_by_role('button', name=re.compile('^Picture')).count()}")
            await tap(g, "Draw two new ones"); await tap(g, "Draw it"); await say(g, "xx"); await js(g, "window.no = {error: 'gone', used: true}"); await tap(g, "Draw it again for free"); notes.append(f"used: link {await link(g)}, two new ones: {await g.get_by_role('button', name='Draw two new ones').is_visible()}")
        async def black():
            g = await page("?piece&light&fresh&left=60"); await tap(g, "White \\+ Black"); await tap(g, "Draw it"); await tap(g, "Picture 1"); await tap(g, "Draw it in Black"); await shot(g, "b1-editor"); await g.keyboard.press("Escape"); await g.wait_for_timeout(600); await shot(g, "b2-pair")
            await say(g, "too bright"); await tap(g, "Draw it again for free"); notes.append("asked: " + await js(g, asked)); await shot(g, "b3-again"); notes.append(f"pictures: {await g.get_by_role('button', name=re.compile('^Picture')).all_text_contents()} " + str([await x.get_attribute('aria-label') for x in await g.get_by_role('button', name=re.compile('^Picture')).all()]) + " pressed " + str([await x.get_attribute('aria-pressed') for x in await g.get_by_role('button', name=re.compile('^Picture')).all()]))
        async def poor():
            g = await page("?cover&light&left=15#cover"); await tap(g, "Draw it"); await say(g, "no archer"); await shot(g, "z1-none-left"); await tap(g, "Draw it again for free"); notes.append(f"with 0 shards, covers: {await g.get_by_role('button', name=re.compile('^Use cover')).count()}")
        for n, f in (("cover", cover), ("narrow", narrow), ("piece", piece), ("black", black), ("poor", poor)): await part(n, f)
        await b.close()
asyncio.run(main()); print(json.dumps(notes, indent=1))
