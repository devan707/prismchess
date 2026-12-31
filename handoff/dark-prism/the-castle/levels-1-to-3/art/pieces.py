# The Houndmaster and the doorkeepers, made like the Crossbowman (quests/the-escape/source/crossbowman.mjs): the game's skeleton, with drawn gear on it. -> pieces.html, then shot.mjs
import base64,io,sys
from PIL import Image
I='/root/work/castle/src/quests/frame/img/'
def b(n):
    im=Image.open(I+n+'.webp').convert('RGBA').resize((528,528),Image.LANCZOS);o=io.BytesIO();im.save(o,'PNG');return 'data:image/png;base64,'+base64.b64encode(o.getvalue()).decode()
SKE=b('ske')
defs='''<defs><linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7f9"/><stop offset=".5" stop-color="#aeb9c2"/><stop offset="1" stop-color="#6a757e"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3524"/><stop offset=".45" stop-color="#94714b"/><stop offset="1" stop-color="#3b2a1c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d9a2"/><stop offset=".5" stop-color="#b8924f"/><stop offset="1" stop-color="#6a4d22"/></linearGradient>
<linearGradient id="iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9c3cb"/><stop offset=".45" stop-color="#77828b"/><stop offset="1" stop-color="#3c454c"/></linearGradient>
<linearGradient id="hide" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8784a"/><stop offset=".5" stop-color="#74502e"/><stop offset="1" stop-color="#452d18"/></linearGradient>
<linearGradient id="bone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbee"/><stop offset="1" stop-color="#c9bfa4"/></linearGradient>
<filter id="halo" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="6" result="a"/><feGaussianBlur in="a" stdDeviation="1.2" result="s"/><feFlood flood-color="#d5d6ea"/><feComposite in2="s" operator="in" result="h"/><feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'''
K='stroke="#0b0b0f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"'
ske=lambda x,y,w,h:f'<image href="{SKE}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="none"/>'
# hood: over his skull and shoulders, open in front, a torn hem
hood=f'''<path fill-rule="evenodd" d="M170 18C92 34 52 98 48 176C46 226 38 262 22 296L52 300 66 326 96 312 120 334 148 318 172 338 196 318 224 334 248 312 278 326 292 300 322 296C304 262 298 226 296 176C292 98 252 34 170 18Z
M172 96C218 96 246 128 246 178C246 238 218 292 172 292S98 238 98 178C98 128 126 96 172 96Z" fill="url(#hide)" {K}/>
<path d="M170 20C140 44 128 60 122 88M88 150C80 200 74 240 60 278M256 150C264 200 270 240 284 278" fill="none" stroke="#3a2412" stroke-width="5" stroke-linecap="round" opacity=".8"/>
<path d="M172 96C218 96 246 128 246 178C246 238 218 292 172 292S98 238 98 178C98 128 126 96 172 96Z" fill="none" stroke="#c99a63" stroke-width="5"/>'''
# a bone whistle on a cord, and the coiled leash he keeps his hounds on
whistle=f'''<path d="M112 306Q170 384 232 306" fill="none" stroke="#0b0b0f" stroke-width="11"/><path d="M112 306Q170 384 232 306" fill="none" stroke="#caa06a" stroke-width="5"/><g transform="translate(172 352) rotate(-18)"><path d="M-34-13H34a13 13 0 0 1 0 26H8L0 24-10 13H-34a13 13 0 0 1 0-26z" fill="url(#bone)" {K}/><path d="M-12-13V2" stroke="#0b0b0f" stroke-width="7"/></g>'''
leash=lambda x,y,s:f'''<g transform="translate({x} {y}) scale({s})"><g fill="none" stroke-linecap="round"><g stroke="#0b0b0f" stroke-width="25"><ellipse rx="62" ry="78"/><ellipse cx="7" cy="5" rx="42" ry="56"/><path d="M-30 66Q-60 120-14 142"/></g><g stroke="#a06a36" stroke-width="12"><ellipse rx="62" ry="78"/><path d="M-30 66Q-60 120-14 142"/></g><ellipse cx="7" cy="5" rx="42" ry="56" stroke="#7c4f25" stroke-width="12"/></g><path d="M22-104 48-92 26-34 0-46z" fill="url(#wood)" {K}/><circle cx="37" cy="-108" r="13" fill="url(#gold)" {K}/><path d="M-16 128h26v30h-26z" fill="url(#gold)" {K}/></g>'''
houndmaster=ske(20,66,304,366)+hood+whistle+leash(338,250,1.02)
# a great helm open over the skull, a crown shaped crest, plates on his shoulders, and a halberd
helm=f'''<path d="M172 44C120 44 84 62 62 104C48 84 50 52 74 30C104 2 150-6 184 2C236 8 280 34 292 84C296 104 292 118 284 128C262 72 224 44 172 44Z" fill="#a3283f" {K}/><path d="M96 34 104 58M130 16 134 44M168 10V38M206 16 200 44M242 34 230 58M270 62 252 82" fill="none" stroke="#5f1122" stroke-width="6" stroke-linecap="round"/><path d="M74 190C64 92 106 40 172 40S280 92 270 190L264 268 236 288 234 206C234 168 206 158 172 158S110 168 110 206L108 288 80 268Z" fill="url(#iron)" {K}/><path d="M162 42H182V196L172 216 162 196Z" fill="url(#gold)" {K}/><path d="M78 142C120 114 224 114 266 142" fill="none" stroke="#0b0b0f" stroke-width="13"/><path d="M80 141C120 114 224 114 264 141" fill="none" stroke="#e8c66e" stroke-width="6"/>'''
plates=f'''<path d="M10 330C14 290 44 270 86 274L112 326 96 358H18Z" fill="url(#iron)" {K}/><path d="M334 330C330 290 300 270 258 274L232 326 248 358H326Z" fill="url(#iron)" {K}/><path d="M24 326Q54 296 94 306M320 326Q290 296 250 306" fill="none" stroke="#e8c66e" stroke-width="6" stroke-linecap="round"/>'''
halberd=lambda x,m=1:f'''<g transform="translate({x} 0) scale({m} 1)"><path d="M-9 92H9V430H-9z" fill="url(#wood)" {K}/><path d="M0-4 17 52 0 96-17 52z" fill="url(#steel)" {K}/><path d="M9 82C36 70 52 52 58 40 74 84 74 128 58 172 50 156 34 142 9 134z" fill="url(#steel)" {K}/><path d="M-9 92-46 110-9 126z" fill="url(#steel)" {K}/><path d="M-13 134H13V152H-13z" fill="url(#gold)" {K}/></g>'''
doorkeeper=ske(20,66,304,366)+plates+helm+halberd(364)
if __name__=='__main__':
    for n,v in (('houndmaster',houndmaster),('doorkeeper',doorkeeper)):
        open(n+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 440" width="440" height="440">{defs}<g filter="url(#halo)" transform="translate(8 16) scale(.95)">{v}</g></svg>')
    open('pieces.html','w').write('<body style="margin:0;background:transparent"><div style="display:flex">'+open('houndmaster.svg').read()+open('doorkeeper.svg').read().replace('id="','id="d').replace('url(#','url(#d')+'</div>')
