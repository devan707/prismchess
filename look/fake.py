# Test copies only: makes the giving pages show as if giving were open, so they can be photographed. No money, no payment page.
import sys,os,shutil
R=sys.argv[1]; real="/tmp/u/real" if R.endswith("light-name") else None
def swap(f,a,b):
    p=f"{R}/{f}"; s=open(p).read(); print("fake",f,s.count(a))
    if real: os.makedirs(os.path.dirname(f"{real}/{f}"),exist_ok=True); shutil.copy(p,f"{real}/{f}")
    open(p,"w").write(s.replace(a,b))
swap("src/components/give/GiveLink.tsx","if (here) setState(answer);","if (here) setState({ ...answer, on: true, test: false, visitor: !who, given: 1500, light: 700, weekly: who ? { cents: 500, state: 'active', next_at: '2027-01-05T12:00:00Z' } : null } as unknown as Giving);")
swap("src/routes/give.tsx","const found = await look({ data: { id } }).catch(() => null);","const found = { everybody: 2250, mine: 2250, light: 3200, holds: 250, chest: 'gold', grew: true, brighter: true, weekly: true } as unknown as Thanks;")
