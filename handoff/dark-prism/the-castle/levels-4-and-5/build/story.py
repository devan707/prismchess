# After thrones-page.py: the story as Devan settled it on Dec 29 (dark-prism/cards.md, THE WHOLE STORY CHECKED). This page is The Throne Room and The Roof; the king walks in with the heroes; the Warrior, not the hero.
import re
p='/home/user/throne/page/game.js';g=open(p).read()
def swap(a,b,n=1):
    global g
    assert g.count(a)==n,(g.count(a),a[:90]); g=g.replace(a,b)
# where you are
swap('$("title").textContent = past ? "Years ago" : "The Castle";','$("title").textContent = past ? "Years ago" : /^(c-(t4|t5|n.))?$/.test(pic) ? "Dark Prism" : HERE();')
swap('$("title").textContent = "The Castle"; [end, busy] = was;','$("title").textContent = HERE(); [end, busy] = was;')
swap('const free = f =>','$("title").textContent = HERE();\nconst free = f =>')
i=g.index("function draw() {");j=g.index("{",i)+1;g=g[:j]+' $("title").textContent = HERE();'+g[j:]
g=g.replace("function draw() {",'/** The two stops this page plays. */\nfunction HERE() { return stage === 2 ? "The Roof" : "The Throne Room"; }\nfunction draw() {',1)
swap('img/c-o2.webp" alt=""><h2>The Castle</h2>','img/c-t1.webp" alt=""><h2>The Throne Room</h2>')
swap("<h2>You won the Castle</h2>","<h2>You finished Dark Prism</h2>")
# the king comes with you: nobody finds him in the dark
i=g.index("/** The first thing that happens in the throne room:");j=g.index("\n",g.index("async function wakes()"))+1;g=g[:i]+g[j:]
swap(" if (!card) return; inDark();"," if (!card) return;")
swap('if (v === "guide") { if (st === 1) await wakes(); return guide(); }','if (v === "guide") return guide();')
swap(" if (!learned[st]) await practice(st); if (G === g0 && st === 1) await wakes();"," if (!learned[st]) await practice(st);")
# the practice
swap('2: [8, 0], 3: [3, 4], 4: [1, 6], 5: [2, 8] }, sun: 4,','2: [7, 1], 3: [3, 2], 4: [1, 6], 5: [2, 8] }, sun: 4, own: 8,')
swap("G.own = 0; sel = -1;","G.own = p.own || 0; sel = -1;")
swap("The dark has the king. Bring him light: tap the Wizard, then the glowing square","The king fights for you on gold. Light his throne: tap the Wizard, then the glowing square")
swap("On gold he's yours. Walk him to his throne, and he stays there","Now walk the king to his throne. He stays there, on your side")
swap("The queen is still in the dark.","The queen is in the dark.")
# the slides
i=g.index("const OPENING = [");j=g.index("];",i)
g=g[:i]+'''const OPENING = [
  { pic: "c-t1", tune: "spell", fx: "ash", cam: [.5, .55, 1.02, .5, .56, 1.45], ms: 9000, auto: 7500 },
  { pic: "c-o3", tune: "spell", fx: "violet", cam: [.5, .5, 1.02, .5, .24, 1.5], ms: 13000, who: "queen", alone: true, say: "You should have come home before dark." },
  { pic: "c-o5", tune: "clash", fx: "gold", flash: true, cam: [.5, .42, 1.45, .5, .5, 1.02], ms: 8000, who: "wizard", say: "The light can hold her too." },
'''+g[j:]
import os
have=lambda n:os.path.exists('/home/user/paint/%s.png'%n) # a repainted picture takes over once it's painted
for new,old in(("t2","b2"),("t3","b3"),("t4","n1")):
    if have(new): swap('pic: "c-%s",'%old,'pic: "c-%s",'%new)
swap("cam: [.36, .5, 1.45, .56, .5, 1.03]","cam: [.24, .45, 1.6, .55, .5, 1.03]")
swap("cam: [.62, .5, 1.06, .42, .26, 1.4]","cam: [.6, .5, 1.05, .42, .38, 1.4]")
swap("cam: [.48, .72, 1.6, .5, .42, 1.04]","cam: [.5, .7, 1.7, .5, .45, 1.03]")
if have("t5"): swap('  { pic: "c-n4", tune: "day", end: true, say: "The End" },\n','  { pic: "c-n4", tune: "day", end: true, say: "The End" },\n  { pic: "c-t5", hush: true, fx: "gold", flash: true, cam: [.5, .45, 1.02, .63, .7, 1.6], ms: 11000, auto: 12000 },\n')
swap("if (b.part) music(null, 0, .9);","if (b.part || b.hush) music(null, 0, .9);")
# a picture without words keeps its box out of sight
swap("panel(at); talk.scrollTop = 0;",'panel(at); talk.classList.toggle("quiet", !b.say); talk.scrollTop = 0;')
# the Warrior
g=g.replace('"Hero"','"Warrior"').replace("the hero","the Warrior").replace("The hero","The Warrior").replace("a hero he isn't","a hero he isn't")
swap("d.v === 7","d.v === 8");swap("s.v === 7","s.v === 8",1);swap("v: 7,","v: 8,")
left=[l[:200] for l in g.split("\n") if re.search(r"\bhero\b|Hero\b|The Castle",l)]
open(p,'w').write(g);print(len(g));print("\n".join(left))
p='/home/user/throne/page/index.html';h=open(p).read()
h=h.replace("<title>The Castle</title>","<title>The Throne Room</title>").replace('<h1 id="title">The Castle</h1>','<h1 id="title">The Throne Room</h1>').replace("A playable test of the last level of a chess adventure, in two stages.","A playable test of the last two stops of a chess adventure, the throne room and the roof.").replace("On the roof at night a hero, a princess","On the roof at night a warrior, a princess")
assert "The Castle" not in h;open(p,'w').write(h)
# the longer name fits beside the level, and on one line on the first screen
p='/home/user/throne/page/style.css';c=open(p).read()
c+='''
/* The Throne Room is a longer name than The Castle was */
header h1{font-size:17px;overflow:hidden;text-overflow:ellipsis}#front.title h2{font-size:clamp(27px,8.6vw,48px)!important;white-space:nowrap}
@media(max-width:380px){header h1{font-size:16px}}@media(max-width:345px){header h1{font-size:13px;letter-spacing:-.2px}.pill{padding:0 4px;font-size:13px}}
#talk.quiet{background:none;border-color:transparent;box-shadow:none}
'''
open(p,'w').write(c)
