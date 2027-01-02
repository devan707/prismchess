"""Builds real piece ideas in the piece maker from its very first screen, as a person would, and counts the taps and
how far the page had to scroll. Every idea starts at the blank piece or a starting piece, never past the front door.
Run: python3 scripts/qa/creation-benchmark.py [folder for pictures]"""
import asyncio
import sys
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = "http://localhost:8080"
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
SIZES = [(411, 738), (360, 740), (1280, 800)]


class Person:
    def __init__(self, page):
        self.page, self.taps, self.scrolled, self.jumps = page, 0, 0.0, []

    async def tap(self, it, stays=False):
        """`stays`: a setting on this page, which has to stay under the thumb."""
        before = await self.page.evaluate("scrollY")
        await it.scroll_into_view_if_needed()
        # What lies behind the board isn't under anybody's thumb yet.
        await it.click(trial=True)
        at = await it.bounding_box()
        await it.click()
        if stays:
            now = await it.bounding_box()
            if now and at and abs(now["y"] - at["y"]) > 2:
                self.jumps.append(round(now["y"] - at["y"]))
        self.taps += 1
        self.scrolled += abs(await self.page.evaluate("scrollY") - before)

    def move(self, n=1): return self.page.get_by_role("region", name=f"Move {n}", exact=True)
    def button(self, name, within=None): return (within or self.page).get_by_role("button", name=name, exact=True)
    async def start(self, name): await self.tap(self.button(name, self.page.get_by_role("group", name="Start from")))
    async def between(self, value, n=1):
        await self.move(n).get_by_label("Pieces in between").select_option(value)
        self.taps += 2
    async def then(self, name, n=1):
        await self.tap(self.move(n).get_by_role("button", name="Then"))
        await self.tap(self.page.get_by_role("button", name=name))
    async def only_forward(self):
        await self.tap(self.button("Forward", self.move()), stays=True)
    async def says(self, words): await expect(self.page.get_by_text(words).filter(visible=True).first).to_be_visible()


async def jumping_bishop(p):
    await p.start("Bishop")
    await p.between("mine")
    await p.says("It jumps over your own pieces, and enemies stop it")

async def knight_that_strikes(p):
    await p.start("Knight")
    await p.then("Hit after moving")
    await p.says("After it moves, it hits one enemy, diagonally, next to it")

async def flame_leaper(p):
    await p.tap(p.button("Exactly", p.move()), stays=True)
    await p.between("yes")
    await p.only_forward()
    await p.then("Burst all around")
    await p.then("Move another way")
    await p.says("Then it can make move 2")
    await expect(p.move(2)).to_contain_text("Right after move 1")

async def turning_scout(p):
    """Up to 3 straight, then one to the side."""
    await p.tap(p.button("Straight", p.move()), stays=True)
    await p.tap(p.button("Up to", p.move()), stays=True)
    await p.tap(p.button("One square more", p.move()), stays=True)
    await p.tap(p.button("Add a step", p.move()))
    await expect(p.move().get_by_role("tab", name="Step 2")).to_be_visible()

async def ice_queen(p):
    await p.start("Queen")
    await p.tap(p.page.get_by_role("tab", name="Abilities").filter(visible=True))
    await p.tap(p.page.get_by_role("button", name="Freeze"))
    await p.says("it freezes an enemy")

async def split_guard(p):
    """Moves straight, takes diagonally."""
    await p.tap(p.button("Straight", p.move()), stays=True)
    await p.tap(p.button("Only move", p.move()), stays=True)
    await p.tap(p.button("New"))
    await p.tap(p.button("Diagonal", p.move(2)))
    await p.tap(p.button("Only take", p.move(2)))
    await p.says("It only takes 1 square, diagonally")

async def armored_giant(p):
    await p.tap(p.page.get_by_role("tab", name="Abilities").filter(visible=True))
    await p.tap(p.page.get_by_role("button", name="Armor"))
    await p.tap(p.page.get_by_role("tab", name="Body").filter(visible=True))
    await p.tap(p.button("Edit Size and facing"))
    await p.tap(p.button("4 in a square"))
    await p.says("It stands on four squares")

IDEAS = [jumping_bishop, knight_that_strikes, flame_leaper, turning_scout, ice_queen, split_guard, armored_giant]


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        for width, height in SIZES:
            for idea in IDEAS:
                context = await browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce", has_touch=width < 600)
                page = await context.new_page()
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                try:
                    await page.goto(f"{URL}/pieces/new")
                    p = Person(page)
                    await expect(p.move()).to_be_visible(timeout=60_000)
                    await idea(p)
                    await expect(page.get_by_role("alert")).to_have_count(0)
                    await expect(p.button("Try it")).to_be_enabled()
                    wide = await page.evaluate("document.documentElement.scrollWidth - innerWidth")
                    print(f"{width} {idea.__name__:20} taps {p.taps:2}  scrolled {p.scrolled / height:.1f} screens  jumps {p.jumps or 'none'}{'  TOO WIDE' if wide > 0 else ''}")
                    if SHOTS:
                        SHOTS.mkdir(parents=True, exist_ok=True)
                        await page.screenshot(path=str(SHOTS / f"{width}-{idea.__name__}.png"))
                    assert not errors, errors
                except Exception:
                    print("FAILED", width, idea.__name__)
                    print(await page.locator("body").aria_snapshot())
                    raise
                finally:
                    await context.close()


asyncio.run(main())
