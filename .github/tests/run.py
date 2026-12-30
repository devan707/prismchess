#!/usr/bin/env python3
"""Starts a test run on GitHub, waits for it, prints what came out and saves the pictures and logs. Needs only gh.

  run.py BRANCH                                  types, all tests, build
  run.py BRANCH --pictures "home play"           and pictures of those pages (or: some, all, /any/address)
  run.py BRANCH --pictures some --compare main   and old and new side by side
  run.py BRANCH --database --pictures all        with an empty test database, signed-in pages too
  run.py BRANCH --only-pictures --pictures home  no tests, only pictures
  run.py --get RUN                               what came out of a run that's already there
"""
import argparse, base64, io, json, pathlib, re, subprocess, sys, tarfile, time

REPO = "repos/devan707/prismchess/actions"


def gh(*a):
    for wait in (3, 10, 20, 0):  # GitHub sometimes doesn't answer
        r = subprocess.run(["gh", "api", *a], capture_output=True)
        if r.returncode == 0: return r.stdout.decode("utf-8", "replace")
        if not wait or b"HTTP 4" in r.stderr: sys.exit(r.stderr.decode() + r.stdout.decode()[:300])
        time.sleep(wait)


def whole(name):  # GitHub only finds a commit by its whole number
    return json.loads(gh(f"repos/devan707/prismchess/commits/{name}"))["sha"] if re.fullmatch(r"[0-9a-f]{7,39}", name) else name


def runs(): return json.loads(gh(f"{REPO}/workflows/tests.yml/runs?event=workflow_dispatch&per_page=20"))["workflow_runs"]


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("branch", nargs="?"); p.add_argument("--pictures", default=""); p.add_argument("--compare", default="")
p.add_argument("--database", action="store_true"); p.add_argument("--only-pictures", action="store_true")
p.add_argument("--get", type=int, metavar="RUN"); p.add_argument("--out", default="test-run", help="folder for what came out")
p.add_argument("--with", dest="kit", default="main", help="branch the test scripts themselves come from")
o = p.parse_args()
if not o.get and not o.branch: p.error("which branch?")
run = o.get
if not run:
    o.branch, o.compare = whole(o.branch), whole(o.compare)
    before = {r["id"] for r in runs()}
    ask = {"branch": o.branch, "checks": str(not o.only_pictures).lower(), "pictures": o.pictures, "compare": o.compare, "database": str(o.database).lower()}
    gh("-X", "POST", f"{REPO}/workflows/tests.yml/dispatches", "-f", f"ref={o.kit}", *[x for k, v in ask.items() for x in ("-f", f"inputs[{k}]={v}")])
    for _ in range(20):
        time.sleep(3); new = [r for r in runs() if r["id"] not in before and r["display_title"].startswith(o.branch)]
        if new: run = min(r["id"] for r in new); break
    else: sys.exit("The run didn't show up. Look at github.com/devan707/prismchess/actions")
    print("run", run, flush=True)
end = time.time() + 540
while (r := json.loads(gh(f"{REPO}/runs/{run}")))["status"] != "completed":
    if time.time() > end: sys.exit(f"Still going. Later: run.py --get {run}")
    time.sleep(8)
print("result:", r["conclusion"], r["html_url"])
out = pathlib.Path(o.out); out.mkdir(parents=True, exist_ok=True)
for job in json.loads(gh(f"{REPO}/runs/{run}/jobs"))["jobs"]:
    if job["conclusion"] == "skipped": continue
    log = re.sub(r"(?m)^\ufeff?\d{4}-\d\d-\d\dT[\d:.]+Z ?", "", gh(f"{REPO}/jobs/{job['id']}/logs"))
    print(f"\n== {job['name']}: {job['conclusion']}")
    box = re.search(r"(?m)^=====FILES=====$(.*?)^=====END=====$", log, re.S)
    if not box: print("Nothing was handed over. The end of its log:\n" + log[-3000:]); continue
    folder = out / job["name"]; folder.mkdir(exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(base64.b64decode(re.sub(r"\s", "", box[1])))) as t: t.extractall(folder, filter="data")
    for f in ("summary.txt", "database.log", "pictures.log"):
        if (folder / f).exists(): print((folder / f).read_text().strip())
    print("saved in", folder, "-", " ".join(sorted(f.name for f in folder.iterdir())))
sys.exit(0 if r["conclusion"] == "success" else 1)
