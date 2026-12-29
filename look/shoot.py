import asyncio, os, sys
from playwright.async_api import async_playwright
OUT=os.environ["OUT"]; WHEN=sys.argv[1]; BASE=f"http://localhost:{sys.argv[2]}"; D=f"/tmp/t/{WHEN}"; os.makedirs(D,exist_ok=True)
PAGES={"home":"/","home-back":"/","play":"/lobby","create":"/create","community":"/discover","games":"/discover?show=games","pieces":"/pieces","forum":"/forum","more":"/more","help":"/help","start":"/start?game=builtin%3Amenagerie-8","game":"/v/menagerie-8","castle":"/g/castle-siege-jqopj","knight":"/g/the-knight-before-christmas","piece":"/pieces/medusa-yknpv","maker":"/pieces/new","make":"/make","learn":"/learn","auth":"/auth","about":"/about","rules":"/house-rules","online":"/multiplayer/join/none","chess":"/chess","quest":"/quests/dungeon-raid"}
AFTER_ONLY=["looks","playing","options","chest","feedback","comments"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); sem=asyncio.Semaphore(4)
        async def one(name,theme,w,h):
            async with sem:
                n=f"{name}-{theme}-{w}"
                try:
                    c=await b.new_context(viewport={"width":w,"height":h},device_scale_factor=2 if name in("home-back","play","knight") and w==390 and theme=="light" else 1,reduced_motion="reduce")
                    seed="localStorage.setItem('play:theme','light');" if theme=="light" else ""
                    await c.add_init_script(f"try{{{seed}}}catch(e){{}}")
                    g=await c.new_page(); errs=[]
                    g.on("pageerror",lambda e:errs.append(str(e)[:160]))
                    if name=="home-back":
                        await g.goto(BASE+"/start?game=builtin%3Amenagerie-8",wait_until="domcontentloaded"); await g.get_by_role("button",name="Play",exact=True).last.click(timeout=30000); await g.wait_for_timeout(2500)
                    path=PAGES.get(name) or {"looks":PAGES["start"],"playing":PAGES["start"],"options":PAGES["start"],"chest":"/pieces/new","feedback":"/more","comments":PAGES["castle"]}[name]
                    await g.goto(BASE+path,wait_until="domcontentloaded"); await g.wait_for_timeout(5500)
                    if name=="looks": await g.get_by_role("button",name="Change").click(); await g.wait_for_timeout(1500)
                    if name in("playing","options"): await g.get_by_role("button",name="Play",exact=True).last.click(); await g.wait_for_timeout(3000)
                    if name=="options": await g.get_by_role("button",name="Options").click(); await g.wait_for_timeout(1200)
                    if name=="feedback": await g.get_by_role("button",name="Give feedback").click(); await g.wait_for_timeout(1200)
                    if name=="comments": await g.get_by_role("button",name="Comments").first.click(); await g.wait_for_timeout(1500)
                    if name=="chest": await g.get_by_role("button",name="hest").first.click(timeout=5000); await g.wait_for_timeout(1500)
                    H=await g.evaluate("document.documentElement.scrollHeight"); full=name not in("looks","playing","options","feedback","comments","chest")
                    if full:
                        for y in range(0,min(H,9000),600): await g.evaluate(f"scrollTo(0,{y})"); await g.wait_for_timeout(120)
                        await g.evaluate("scrollTo(0,0)"); await g.wait_for_timeout(500)
                    wide=await g.evaluate("document.documentElement.scrollWidth>innerWidth")
                    await g.screenshot(path=f"{D}/{n}.png",full_page=full); await c.close()
                    print(WHEN,n,H,"WIDER THAN SCREEN" if wide else "",errs[:2])
                except Exception as e: print("STOPPED",WHEN,n,str(e)[:200].replace("\n"," "))
        jobs=[]
        for n in PAGES:
            jobs+=[(n,"dark",390,844),(n,"light",390,844)]
            if n in("home","home-back","play","create","community","game","knight","more","start","chess"): jobs+=[(n,"light",1280,850)]+([(n,"dark",1280,850)] if n in("home-back","play","knight") else [])
        if WHEN=="before": jobs=[j for j in jobs if j[1]=="dark" or (j[0] in("home-back","play","knight") and j[2]==390)]
        else: jobs+=[(n,"light",390,844) for n in AFTER_ONLY]
        await asyncio.gather(*[one(*j) for j in jobs]); await b.close()
asyncio.run(main())
