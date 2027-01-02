"""Repeatable UI effort benchmark. Run with Python Playwright at localhost:8080.
One native select interaction counts as two taps; one field entry as one.
Travel is the sum of absolute page scroll changes, not page height.
No account saves, messages or paid Wizard requests are made.
"""
import asyncio
from playwright.async_api import async_playwright, expect
expect.set_options(timeout=20000)
class Run:
    def __init__(self,page): self.p=page;self.taps=0;self.scroll=0
    async def act(self,fn,taps=1):
        before=await self.p.evaluate('scrollY');await fn();self.scroll+=abs(await self.p.evaluate('scrollY')-before);self.taps+=taps
    async def click(self,l): await self.act(l.click)
    async def select(self,l,v): await self.act(lambda:l.select_option(v),2)
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        for width,height in ((411,738),(1280,1800)):
            for task in range(10):
                c=await browser.new_context(viewport={'width':width,'height':height});pg=await c.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
                try:
                    await pg.goto('http://localhost:8080/pieces/new?start=R&way=hand',wait_until='domcontentloaded');await expect(pg.get_by_role('button',name='Save',exact=True)).to_be_visible();r=Run(pg);card=pg.get_by_role('region',name='Move 1',exact=True)
                    if task==0: await r.select(card.get_by_label('Step distance',exact=True),'3')
                    if task==1:
                        await r.click(card.get_by_role('button',name='Forward',exact=True));await r.select(card.get_by_label('Step distance',exact=True),'3');await r.click(card.get_by_role('button',name='Add a step',exact=True));await r.select(card.get_by_label('Turn direction',exact=True),'any-perp')
                    if task==2:
                        await r.select(card.get_by_label('Move 1 destination',exact=True),'move');await r.click(pg.get_by_role('button',name='+ Add another move',exact=True));two=pg.get_by_role('region',name='Move 2',exact=True);await r.select(two.get_by_label('Direction family',exact=True),'any-diag');await r.select(two.get_by_label('Move 2 destination',exact=True),'take')
                    if task in (3,4,6,7,8):
                        await r.click(card.get_by_role('button',name='+ Then / when it takes',exact=True));name={3:'Attack Hit from where it stands',4:'Magic Freeze, shield, turn, teleport',6:'Go again Move or take twice in one turn',7:'Go again Move or take twice in one turn',8:'Go again Move or take twice in one turn'}[task];await r.click(pg.get_by_role('button',name=name,exact=True));await expect(pg.get_by_label('Applies to move',exact=True)).to_have_value('move-1')
                        if task==3:
                            await r.click(pg.get_by_role('button',name='Which way?',exact=False).last);await r.click(pg.get_by_role('button',name='Diagonally',exact=True).last);await r.click(pg.get_by_role('button',name='How far?',exact=False).last);await r.click(pg.get_by_role('button',name='Set it myself',exact=True).last);await r.click(pg.get_by_role('button',name='From, more',exact=True))
                        if task==4: await r.select(pg.get_by_label('Ability timing',exact=True),'cap')
                        if task in (6,7): await r.select(pg.get_by_label('Extra action count',exact=True),'2')
                        if task==7: await r.click(pg.get_by_label('Required before the turn ends',exact=True))
                    if task==5:
                        await r.click(card.get_by_role('button',name='Add a step',exact=True));await r.click(card.get_by_role('tab',name='Step 1',exact=True));await r.click(card.get_by_label('May stop here',exact=True));await r.click(card.get_by_label('May take here',exact=True));await r.click(card.get_by_role('button',name='Jump',exact=True))
                    if task==8:
                        await r.click(pg.get_by_role('button',name='Add an ability',exact=False));await r.click(pg.get_by_role('button',name='Armor Safe from the sides you pick, or from shots',exact=True));await expect(pg.get_by_role('heading',name='Armor',exact=True)).to_be_visible()
                    if task==9:
                        l=pg.get_by_role('textbox').filter(has=pg.locator('not-a-real-tag'))
                        l=pg.locator('#piece-wish');await r.act(l.scroll_into_view_if_needed,0);await expect(l).to_be_visible()
                    else:
                        await r.act(lambda:pg.get_by_label('Name',exact=True).fill('Benchmark'),1);await r.click(pg.get_by_role('button',name='Save',exact=True));await expect(pg.get_by_role('heading',name='Sign up free to keep going',exact=True)).to_be_visible()
                    print(width,task+1,'taps',r.taps,'scroll_px',round(r.scroll),'screens',round(r.scroll/height,2))
                    if errors:raise AssertionError(errors)
                except Exception:
                    print('FAILED',width,task+1,await pg.locator('body').aria_snapshot());raise
                finally:await c.close()
asyncio.run(main())
