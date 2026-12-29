# Made-up player and games, in this draft's own empty test database only.
import json,os,urllib.request,urllib.error,urllib.parse
U=os.environ.get("SUPABASE_URL",""); K=os.environ.get("SUPABASE_SERVICE_ROLE_KEY",""); A=os.environ.get("SUPABASE_PUBLISHABLE_KEY") or os.environ.get("SUPABASE_ANON_KEY","")
h=urllib.parse.urlparse(U).hostname or ""; v=urllib.parse.urlparse(os.environ.get("VITE_SUPABASE_URL","")).hostname or ""
print("database host",h,"browser uses",v)
if h.endswith("supabase.co") or not (h in("localhost","127.0.0.1","0.0.0.0","host.docker.internal","kong") or h.startswith(("10.","172.","192.168."))): print("NOT LOCAL, nothing added"); raise SystemExit
def call(m,path,body=None,key=K,**hd):
    r=urllib.request.Request(U+path,method=m,data=None if body is None else json.dumps(body).encode(),headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json",**hd})
    try: t=urllib.request.urlopen(r,timeout=30).read(); return json.loads(t) if t else None
    except urllib.error.HTTPError as e: print(m,path[:60],e.code,e.read()[:200]); return None
E="look-test@example.com"; W="look-test-only-1"
ok=call("GET","/auth/v1/health"); print("sign-in service",bool(ok))
u=call("POST","/auth/v1/admin/users",{"email":E,"password":W,"email_confirm":True})
s=call("POST","/auth/v1/token?grant_type=password",{"email":E,"password":W},key=A)
if s:
    json.dump({"key":f"sb-{h.split('.')[0]}-auth-token","session":s},open("/tmp/u/session.json","w")); me=s["user"]["id"]
    call("PATCH",f"/rest/v1/profiles?id=eq.{me}",{"username":"looktester","display_name":"Look Tester","onboarded":True,"age_confirmed":True,"tos_accepted_at":"2026-12-29T00:00:00Z","tos_version":"2026-12-28","privacy_version":"2026-12-28","email_choice_at":"2026-12-29T00:00:00Z","welcomed_at":"2026-12-29T00:00:00Z"})
    g=call("GET","/rest/v1/published_games?select=design,slug,name,cover_url&limit=9") or []; print("games there",[x["slug"] for x in g])
    if g:
        for slug,name,cover in(("look-christmas","The Knight Before Christmas","/look-christmas.jpg"),("look-siege","Castle Siege",None),("look-plain","A Very Long Name for a Game of Mine",None)):
            call("POST","/rest/v1/published_games",{"author_id":me,"slug":slug,"name":name,"description":"Santa's knights ride at midnight.","design":g[0]["design"],"cover_url":cover},Prefer="resolution=merge-duplicates")
    p=call("GET","/rest/v1/custom_pieces?select=slug,name&limit=9") or []; print("pieces there",[x["slug"] for x in p])
    json.dump({"piece":p[0]["slug"] if p else ""},open("/tmp/u/seed.json","w"))
    print("badges",call("GET","/rest/v1/badges?select=id&limit=40"))
