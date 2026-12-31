# After css.py: the hall's sun, lamps and stand. Also the page's own words in index.html.
import re
p='/home/user/throne/page/style.css';s=open(p).read()
i=s.index("/* the mantle, and the prism once it stands there */");j=s.index("/* where somebody can go:",i)
s=s[:i]+'''/* the hall: the sun in the window, a lamp for each throne, and the prism on its stand */
#hall{position:absolute;inset:0;pointer-events:none}.roof #hall{display:none}#hall svg{stroke:none;position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.sinks,.glare{transform:translateY(calc(var(--sun,0)*82px));transition:transform 1s}.glare{opacity:calc(1 - var(--sun,0)*.8)}.night{opacity:calc((var(--sun,0) - .35)*1.25);transition:opacity 1s}
.lamp,.stands,.calls,.ray{opacity:0;transition:opacity .5s}.lamp.on{opacity:1}.fire{transform-box:fill-box;transform-origin:50% 100%;animation:fire 1.3s ease-in-out infinite}@keyframes fire{50%{transform:scale(.88,1.12)}}
.ready .calls{opacity:.85;animation:pulse 1.4s ease-in-out infinite}
.set .stands{opacity:1}.set .ray{opacity:1;transition:opacity 1.2s}.holds .ray{opacity:0}.set .night{opacity:0}.set .stands{transform-box:fill-box;transform-origin:50% 60%;animation:sets .7s cubic-bezier(.3,1.3,.5,1) both}@keyframes sets{from{transform:translateY(90px) scale(1.7);opacity:0}}
#bar .soon b,#bar .soon span{color:#ff9b6b}
'''+s[j:]
s=s.replace("rotate .2s,translate .2s}","rotate .2s,translate .2s}",1)
s+='\n@media(max-width:340px){#bar{gap:5px;grid-template-columns:.58fr 1.05fr .85fr 1.1fr}}\n'
open(p,'w').write(s)
p='/home/user/throne/page/index.html';h=open(p).read()
h=h.replace('<div id="mantle"></div>','<div id="hall"></div>')
h=h.replace("while the sun sets, the king and queen change sides with it, and a princess lights the prism on the mantle with her bow.","while the sun sets, and the king and queen change sides with it. Get them back on their thrones, then set the prism between them before the sun is down.")
assert 'id="hall"' in h and "mantle" not in h; open(p,'w').write(h)
