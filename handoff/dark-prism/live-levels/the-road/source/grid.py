import sys,subprocess,concurrent.futures as c
N=sys.argv[1];jobs=[l.rstrip('\n').split('|') for l in sys.stdin if l.strip()]
opt=sys.argv[2] if len(sys.argv)>2 else '{"careful":1}'
def f(j):
    r=subprocess.run(['node','real.mjs',f'{j[0]}|{opt}|{N}|{j[1]}'],capture_output=True,text=True,timeout=170);return j,r.stdout.split(' won')[-1].strip() or r.stderr[-300:]
with c.ThreadPoolExecutor(4) as e:
    for j,o in e.map(f,jobs):print(j[0],j[1],'won',o,flush=True)
