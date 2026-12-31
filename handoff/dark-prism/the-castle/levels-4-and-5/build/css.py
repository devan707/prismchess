# the page's looks: the shared ones copied from the live quests (src/quests/frame/style.css), then what only The Castle has
old=open('/home/user/throne/old-play/style.css').read()
def cut(a,b): i=old.index(a);j=old.index(b,i);return old[i:j]
new='''/* Always night in here, whatever the viewer's theme. The type, sizes, buttons and cards are the live levels' own (src/quests/frame/style.css). */
:root{color-scheme:dark;--ink:#e9ecee;--soft:#a9b3ba;--edge:#ffffff2b;--gold:#eebb55;--move:oklch(.74 .16 220);--take:oklch(.66 .23 25);--shoot:rgb(255 56 186);--violet:#8a2cff}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;margin:0}
body{background:radial-gradient(90% 50% at 50% 0,#2b2857,#0000),linear-gradient(#17152f,#090913) fixed;color:var(--ink);font:15px/1.4 Inter,system-ui,sans-serif;overflow:hidden;touch-action:manipulation;user-select:none;-webkit-user-select:none}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:inherit}
button:focus-visible{outline:2px solid var(--gold);outline-offset:1px}
h1,h2,h3{font-family:Cinzel,Georgia,serif;font-weight:700;line-height:1.15;margin:0}p{margin:0}
svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block}
[hidden]{display:none!important}
#all{height:100dvh;max-width:640px;margin:auto;display:flex;flex-direction:column;padding-bottom:8px}
header{flex:none;display:flex;align-items:center;height:50px;padding:0 4px 0 14px}
h1{flex:1;font-size:21px;white-space:nowrap}
.pill{min-height:44px;padding:0 12px;color:var(--soft);font-weight:600;font-size:14px}
.round{width:44px;height:44px;display:grid;place-items:center}.round svg{width:24px}
@media(max-width:380px){h1{font-size:19px}.pill{padding:0 8px}}
#skip{min-width:84px;height:40px;margin-right:6px;padding:0 16px;border:1px solid #ffffff40;border-radius:12px;background:#0009;color:#fff;font:600 16px/1 Inter,system-ui,sans-serif;text-align:center}
#say{flex:none;min-height:44px;padding:0 14px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:15.5px;font-weight:600;line-height:1.3;text-wrap:balance}#say.long{font-size:14px}
#fit{flex:1;min-height:0;display:grid;place-items:center;container-type:size}
#board{--w:min(100cqw - 12px,(100cqh - 12px)*11/13);position:relative;width:var(--w);aspect-ratio:11/13;touch-action:none;border-radius:2px;overflow:hidden;box-shadow:0 0 0 6px #4f4c70,0 0 0 7.5px #0c0b1a,0 10px 30px #000a;cursor:pointer}
/* the row under the board */
#bar{flex:none;display:grid;grid-template-columns:.6fr 1fr .9fr 1.2fr;gap:8px;padding:12px 8px 0}
.corner{min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:13px;line-height:1.15;color:var(--soft);text-align:center;font-weight:600}
.corner b{font:700 24px/1.1 Cinzel,Georgia,serif;color:var(--ink);font-variant-numeric:tabular-nums}.corner svg{width:22px;color:var(--ink)}
button.corner{flex-direction:row;gap:6px;padding:0 4px;font-size:14px;border-radius:8px;border:1px solid var(--edge);background:#16152b}button.corner:active{filter:brightness(1.4)}
#danger[aria-pressed=true]{background:oklch(.42 .15 25);border-color:oklch(.7 .19 25);color:#fff}.corner:disabled,.corner[aria-disabled=true]{opacity:.4;cursor:default}
/* who you tapped, and the Wizard's burst */
#foot{flex:none;position:relative;margin:8px 8px 0}
#info{width:100%;display:grid;grid-template-columns:52px 1fr 24px;align-items:center;gap:12px;padding:6px 12px;min-height:86px;border:1px solid var(--edge);border-radius:8px;background:#16152bd9}
.pic{position:relative;display:block;width:52px;height:52px}.pic img,.pic svg{position:absolute;inset:0;width:100%!important;height:100%;object-fit:contain;stroke-width:initial}
#info b{display:block;font:700 17px/1.2 Cinzel,Georgia,serif}#info div span{color:var(--soft);font-size:14.5px;line-height:1.35;display:block}#info>svg{width:22px;color:var(--soft)}
#info.armed{padding-right:120px;grid-template-columns:52px 1fr}#info.armed>svg{display:none}
#power{position:absolute;right:0;top:0;bottom:0;width:108px;border-radius:0 8px 8px 0;border:1px solid var(--edge);background:#1b2327;color:var(--soft);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center}
#power b{font:700 18px/1.2 Cinzel,Georgia,serif}#power span{font-size:13.5px;font-weight:600}#power:active{filter:brightness(1.15)}
#power.on{color:#14181a;border-color:#fff9;background:linear-gradient(115deg,#ffc3da,#fff0bd 30%,#c4ffe8 55%,#bfe2ff 78%,#dfcaff)}
/* the practice */
#lesson{flex:none;margin:2px 8px 0;min-height:100px;padding:5px 8px 5px 14px;border:1px solid #eebb5599;border-radius:8px;background:#16152bd9;display:flex;flex-direction:column;justify-content:space-between}
#lesson p{font-size:15.5px;font-weight:600;line-height:21px;text-wrap:balance}#lesson div{display:flex;align-items:center;gap:6px}#lesson span{flex:1;display:flex;gap:6px}#lesson span b{width:7px;height:7px;border-radius:50%;background:#ffffff33}#lesson span .on{background:var(--gold)}
#lesson button{min-height:44px;padding:0 16px;border-radius:6px;font-weight:600;color:var(--soft)}#lesson button.on{background:var(--gold);color:#1b1407;min-width:92px;text-align:center}
.learning header button,.learning #bar{visibility:hidden}.learning #foot{display:none}.learning #line .his{display:none}
#marks .here:before{content:"";position:absolute;inset:-8%;border-radius:50%;background:none;box-shadow:0 0 0 2.5px #ffe39a,0 0 20px 8px #ffcf6699;animation:glow 1.8s ease-in-out infinite}@keyframes glow{50%{opacity:.45}}
@media(max-height:640px){header{height:44px}#say{min-height:36px;font-size:14.5px}#bar{padding-top:9px}.corner{min-height:46px}#foot{margin-top:4px}#info{min-height:72px;padding:4px 10px}#info.armed{grid-template-columns:42px 1fr}#info .pic{width:42px;height:42px}#info div span{font-size:13.5px}#lesson{min-height:92px;margin-top:-4px;padding-block:3px}#lesson p{font-size:14.5px;line-height:19px}}
/* over the board */
#over:empty{display:none}#over{position:fixed;inset:0;z-index:20;background:#04070899;display:flex;align-items:flex-end;justify-content:center}
.sheet{width:100%;max-width:640px;max-height:92dvh;overflow-y:auto;background:#161d20;border-top:1px solid #ffffff3d;border-radius:14px 14px 0 0;padding:18px 16px 20px;overscroll-behavior:contain}
.sheet h2{font-size:22px}.sheet .top{display:flex;align-items:center;gap:12px;margin-bottom:8px}.sheet .top h2{flex:1}.sheet .top .pic{flex:none;width:56px;height:56px}
.sheet ul{margin:10px 0 0;padding:0 0 0 18px;font-size:15.5px}.sheet li{margin:7px 0}.sheet li::marker{color:var(--soft)}
.btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin-top:10px;border-radius:6px;font-weight:600;font-size:16px;border:1px solid #ffffff4d;text-align:center;padding:6px 14px}
.btn.main{background:var(--gold);color:#1b1407;border-color:var(--gold)}.btn:active{filter:brightness(.85)}
.lv{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.lv .btn{margin:0}.lv [aria-pressed=true]{background:#e9ecee;color:#14191b;border-color:#e9ecee}
.try{margin-top:20px;padding-top:14px;border-top:1px solid var(--edge)}.try p{color:var(--soft);font-size:15px}
.who{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:12px}.who button{border:1px solid var(--edge);border-radius:6px;padding:8px 1px;text-align:center;font-size:13px;font-weight:600;letter-spacing:-.02em}.who .pic{width:42px;height:42px;margin:0 auto 4px}
.sheet>.main:last-child:not(.end>*){position:sticky;bottom:0;box-shadow:0 0 0 12px #161d20}
.end{text-align:center;padding:26px 18px 22px}.end>.pic{width:104px;height:104px;margin:0 auto;filter:drop-shadow(0 0 22px #ffbf4a88)}.end.lost>.pic{filter:grayscale(1) brightness(.7)}.end h2{font-size:25px;margin:10px 0 6px;text-wrap:balance}.end p{color:var(--soft);font-size:16px}
#toast{position:fixed;left:50%;top:51px;translate:-50% 0;width:max-content;max-width:min(92vw,420px);z-index:30;background:#eceef3;color:#161921;border-radius:6px;padding:11px 14px;font-weight:600;font-size:14.5px;opacity:0;transition:opacity .2s;pointer-events:none;text-align:center}#toast.on{opacity:1}
/* before the board: the title with its levels, and the card that says what you have to do */
#front{position:fixed;inset:0;z-index:25;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 20px;text-align:center;overflow:hidden auto;animation:in .35s both}#front.bye{opacity:0;transition:opacity .25s}@keyframes in{from{opacity:0}}
#front.title{background:radial-gradient(70% 46% at 50% 24%,#3a2370aa,#0000),#07090b}
.cast{flex:none;width:min(74vw,320px,29dvh);aspect-ratio:1;border-radius:50%;object-fit:cover;object-position:50% 12%;-webkit-mask:radial-gradient(#000 52%,#0000 70%);mask:radial-gradient(#000 52%,#0000 70%)}
#front.title h2{font-size:clamp(34px,11vw,54px);margin:10px 0 4px;color:#f6e3b4;text-shadow:0 0 26px #eea64a99,0 2px 3px #000}
#front p{font-size:18px;line-height:1.45;text-wrap:balance;max-width:26em}#front .aim{margin:0 0 16px;color:#cfd3d4}#front .btn{max-width:380px;flex:none}
.picks{display:grid;gap:8px;width:100%;max-width:400px}
.picks button{display:flex;align-items:center;gap:12px;min-height:68px;padding:6px 14px 6px 8px;border:1px solid #ffffff2b;border-radius:8px;background:#0d1214d9;color:#b9c0c3;text-align:left;font-size:14px;line-height:1.35}
.picks button:active{background:#2a2110;border-color:#f0bd55}@media(hover:hover){.picks button:hover{border-color:#f0bd55}}
.picks .pic{flex:none;width:58px;height:54px}.picks span:last-child{flex:1}.picks b{display:block;font-size:17px;line-height:1.25;color:#f3f4f4}
#front.mission{justify-content:flex-start;padding-top:0;background:#07080f}
.face{display:block;flex:0 1 auto;min-height:0;width:min(100vw,480px);aspect-ratio:4/5;max-height:54dvh;object-fit:cover;-webkit-mask:linear-gradient(#000 72%,#0000);mask:linear-gradient(#000 72%,#0000);animation:in 1s both}
.tale{margin:-14px 0 14px;position:relative}.tale h3{font-size:24px;line-height:1.2;color:#f6e3b4;margin:0 0 6px}.tale p{margin:9px auto 0;animation:rise .7s both;animation-delay:calc(.3s + var(--i)*.9s)}@keyframes rise{from{opacity:0;translate:0 14px}}
@media(max-height:680px){.cast{width:22dvh}}@media(max-height:620px){.cast{width:15dvh}#front.title h2{margin:6px 0 0;font-size:32px}#front .aim{margin-bottom:10px}.picks{gap:6px}.picks button{min-height:60px;line-height:1.25;padding-block:4px}.face{max-height:40dvh}#front{padding:12px 20px}#front.mission p{font-size:16px}}

/* ---- what only The Castle has: two lights on the floor, and people who change sides with them ---- */
'''
board=cut('#floor,#line,#tint','/* where he can go */')
board=board.replace('.sel{outline:2.5px solid #fff;outline-offset:-2px;border-radius:4px;background:#ffe9a640}','.sel{box-shadow:inset 0 0 0 2px #fff;background:#ffe9a65c}')
board=board.replace('border:3px solid #ff5a4d;box-shadow:0 0 0 1px #000a;animation:pulse 1.3s','border:3px solid #ff5a45;box-shadow:0 0 12px 4px #ff3b26;animation:pulse 1s')
marks='''/* where somebody can go: the live levels' marks. A ring in red leaves somebody open */
#marks u{position:absolute;border-radius:50%}#marks .was:before{content:"";position:absolute;inset:0;background:#8fd3ff3d}#marks .risk{animation:none}#marks .risk:after{all:unset;content:"";position:absolute;inset:0;background:oklch(.52 .2 25/.5)}
.m{inset:32%;background:var(--move);box-shadow:0 0 0 1.5px #0a1114aa}.p{inset:36%;border:2px solid #f3f5f6;background:#0007}
.c,.s,.g{inset:3%;border:3px solid var(--take);box-shadow:0 0 0 1px #0009,inset 0 0 0 1px #0009}.s{border-color:var(--shoot);border-width:2.5px}.s:after{content:"";position:absolute;inset:38%;border-radius:50%;background:var(--shoot)}.g{border-color:var(--gold)}
/* gold wins you the king or the queen, violet gives one away */
.m.win{background:#ffc247;inset:28%}.m.give{background:#b57bff}
.m.doom{background:none;border:3px solid #ff5a45;inset:30%}.m.win.doom{background:#ffc247}.m.give.doom{background:#b57bff}.c.doom,.s.doom,.g.doom{border-color:#ff5a45}.s.doom:after{background:#ff5a45}
#marks .on u{outline:3px solid #fff}#marks .goal u{animation:pulse 1.4s ease-in-out infinite;box-shadow:0 0 0 1px #0009,0 0 18px 7px #ffcf6699}
.man.aim{isolation:isolate}.man.aim:after{content:"";position:absolute;inset:-14%;z-index:-1;border-radius:50%;background:radial-gradient(#fff 18%,#ffe9a0dd 34%,#8dffcf99 48%,#86c5ff77 58%,#c79bff44 66%,#0000 72%);animation:glow 1.5s ease-in-out infinite}
/* the light reaches him: it comes over the floor, and he's himself again */
.dawns{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;stroke:none}.dawns circle{fill:url(#sun);animation:dawns 1.5s ease-out both}@keyframes dawns{0%{transform:scale(.05);opacity:0}20%{opacity:.95}100%{transform:scale(1);opacity:0}}
.wakes .dim,.wakes .lit{transition:opacity 1.1s}.wakes:before{transition:opacity 1.1s}.wakes{z-index:3;animation:wakes 1.5s ease-in-out}@keyframes wakes{45%{scale:1.3;filter:brightness(1.5)}}
'''
rest=cut('#flash{background','#sheet{position:fixed')+cut('.beams{position','.two{display:flex')
talk=old[old.index('/* somebody speaks'):old.index('/* before it starts */')].replace('[hidden]{display:none!important}\n','')
talk=talk.replace('#talk{width:min(100vw - 12px,560px);min-height:146px;flex:none;','#talk{width:min(100vw - 12px,560px);min-height:146px;flex:none;align-self:center;margin-top:8px;')
# the words as big as on the live painted cards
talk=talk.replace('font:700 16px/1.2 Cinzel,Georgia,serif;letter-spacing:.05em','font:700 15px/1.2 Cinzel,Georgia,serif;letter-spacing:.08em').replace('font-size:clamp(16px,4.1vw,20px);line-height:1.3;','font-size:clamp(18px,5.1vw,24px);line-height:1.3;color:#fff;')
talk=talk.replace('.telling #aim,.telling #say,.telling nav,.telling #level,.telling #help{display:none}','.telling #say,.telling #bar,.telling #foot,.telling #level,.telling #again,.telling #menu{display:none}.telling #board{--w:min(100cqw - 12px,100cqh*3/4,560px);box-shadow:none}')
end='''@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
/* a phone held sideways: the words on the left, the board on the right */
@media(max-height:480px) and (orientation:landscape){#all:not(.telling){display:grid;max-width:820px;padding-bottom:0;grid-template:auto auto 1fr auto/minmax(0,1fr) 100dvh}#all:not(.telling)>*{grid-column:1}#all:not(.telling) #fit{grid-area:1/2/-1/3}#foot,#lesson{margin-bottom:8px}.cast,.face{display:none}.picks{grid-template-columns:1fr 1fr;max-width:760px}.tale{margin-top:10px}}
'''
css=new+board+marks+rest+talk+end
css=css.replace('--c:#ffc247e6','--c:#ffc247e6')
open('/home/user/throne/page/style.css','w').write(css);print(len(css))
