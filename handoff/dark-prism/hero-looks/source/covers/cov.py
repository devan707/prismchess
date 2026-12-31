from PIL import Image,ImageOps
I='/home/claude/devan707/prismchess/src/quests/frame/img/';H='/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/';O='/home/user/w/art/'
op=lambda f:Image.open(f).convert('RGBA')
op(I+'big-war-sword.webp').save(O+'war.png');op(H+'big-hero-grayhair-sword.png').save(O+'hero.png')
for n,f in (('princess','big-princess'),('arc','big-arc')): ImageOps.mirror(op(I+f+'.webp')).save(O+n+'L.png');op(I+f+'.webp').save(O+n+'.png')
ImageOps.mirror(op(I+'big-war-sword.webp')).save(O+'warL.png');ImageOps.mirror(op(H+'big-hero-grayhair-sword.png')).save(O+'heroL.png')
