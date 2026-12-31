import subprocess,sys,os,shutil
R='/mnt/project-files/ludo-prism-chess/raw/';O='/mnt/project-files/ludo-prism-chess/set-1-emerald/pieces/'
N=dict(K='king',Q='queen',R='rook',B='bishop',N='knight',P='pawn',H='kings-hand',G='regent',L='lich-king',A='archer',D='dragon',X='barricade',T='portal',M='necromancer',S='shapeshifter-pawn',J='juggernaut',Z='assassin',W='wizard',Y='prism',E='shadow-knight',V='twin-tower',TR='trebuchet')
S=dict(K='K_a.webp',Q='Q_a.webp',R='R_fixed.png',B='B_a.webp',N='N_a.webp',L='L_a.webp',A='A_a.webp',J='J_a.webp',Z='Z_a.webp',W='W_a.webp',E='E_a.webp',V='V_a.webp',TR='TR_a.webp')
for l in open('extra.txt') if os.path.exists('extra.txt') else []:
    k,v=l.split(); S[k]=v
for k in sys.argv[1:] or S:
    subprocess.run(['python3','recolor.py',k,R+S[k],'.'],check=True)
    for c in('white','black'): shutil.copy(f'{k}_{c}.png',f'{O}{k}_{N[k]}_{c}.png')
print(sorted(set(N)-set(S)),'left')
