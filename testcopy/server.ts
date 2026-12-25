// Test copy only. One small server that runs the game with a throwaway database of made-up
// players and stands in for sign-in, live updates and picture storage. Nothing here is used by
// the real site, and everything is wiped each time it restarts.
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { SQL } from "bun";
import games from "./games.json";

const PORT = Number(process.env.PORT ?? 10000);
const SECRET = process.env.TESTCOPY_SECRET!;
const PASSWORD = "prism";
const REST = "http://127.0.0.1:3001";
const sql = new SQL("postgres://postgres@127.0.0.1:5432/game", { max: 2 });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims: object, seconds: number) => {
  const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + seconds, ...claims })}`;
  return `${h}.${createHmac("sha256", SECRET).update(h).digest("base64url")}`;
};
process.env.SUPABASE_SERVICE_ROLE_KEY = jwt({ role: "service_role" }, 3e8);
process.env.SUPABASE_URL = `http://127.0.0.1:${PORT}`;
process.env.SUPABASE_PUBLISHABLE_KEY = "test-copy";

const claimsOf = (req: Request): Record<string, any> | null => {
  const [h, p, s] = (req.headers.get("authorization") ?? "").replace("Bearer ", "").split(".");
  if (!s || createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null;
  return JSON.parse(Buffer.from(p, "base64url").toString());
};
const subOf = (token = "") => claimsOf(new Request("http://x", { headers: { authorization: `Bearer ${token}` } }))?.sub;
const userJson = (id: string, email: string) => ({
  is_anonymous: !email,
  id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: {},
  identities: [], created_at: new Date().toISOString(), email_confirmed_at: new Date().toISOString(),
});
const session = (id: string, email: string) => ({
  access_token: jwt({ sub: id, email, is_anonymous: !email, role: "authenticated", aud: "authenticated", iss: "test-copy" }, 86400 * 7),
  token_type: "bearer", expires_in: 86400 * 7, expires_at: Math.floor(Date.now() / 1000) + 86400 * 7,
  refresh_token: `${id}~${createHmac("sha256", SECRET).update(id).digest("base64url")}`, user: userJson(id, email),
});
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const no = (msg: string, status = 400) => json({ code: status, error_code: "test_copy", msg, message: msg }, status);

async function auth(req: Request, u: URL): Promise<Response> {
  const path = u.pathname.slice("/auth/v1".length);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const email = String(body.email ?? "").trim().toLowerCase();
  if (path === "/token" && u.searchParams.get("grant_type") === "refresh_token") {
    const [id, sig] = String(body.refresh_token ?? "").split("~");
    if (!sig || createHmac("sha256", SECRET).update(id).digest("base64url") !== sig) return no("Please sign in again.");
    const [row] = await sql`select email from auth.users where id = ${id}`;
    return row ? json(session(id, row.email ?? "")) : no("Please sign in again.");
  }
  if (path === "/token") {
    const [row] = await sql`select id from auth.users where email = ${email}`;
    if (!row || (row.id.startsWith("00000000-") && body.password !== PASSWORD)) return no("Invalid login credentials");
    return json(session(row.id, email));
  }
  if (path === "/signup") {
    if (!email && !body.password) {
      // A guest who came through an invite link.
      const id = randomUUID();
      await sql`insert into auth.users(id, is_anonymous) values (${id}, true)`;
      return json(session(id, ""));
    }
    if (!email.includes("@")) return no("That email doesn't look right.");
    const [old] = await sql`select 1 from auth.users where email = ${email}`;
    if (old) return no("User already registered");
    const id = randomUUID();
    await sql`insert into auth.users(id, email, raw_user_meta_data) values (${id}, ${email}, ${body.data ?? {}})`;
    return json(session(id, email));
  }
  if (path === "/user") { const c = claimsOf(req); return c?.sub ? json(userJson(c.sub, c.email ?? "")) : no("Not signed in.", 401); }
  if (path === "/logout") return new Response(null, { status: 204, headers: cors });
  if (path === "/.well-known/jwks.json") return json({ keys: [] });
  return no("Google sign-in and email links don't work on the test copy. Use an email and any password.");
}

// Pictures live in memory.
const files = new Map<string, { type: string; body: ArrayBuffer }>();
async function storage(req: Request, u: URL): Promise<Response> {
  const p = decodeURIComponent(u.pathname.slice("/storage/v1/object/".length));
  if (req.method === "GET") {
    const f = files.get(p.replace(/^(public|sign|authenticated)\//, ""));
    return f ? new Response(f.body, { headers: { ...cors, "content-type": f.type } }) : no("Not found", 404);
  }
  if (!claimsOf(req)) return no("Not signed in.", 401);
  if (p.startsWith("sign/")) return json({ signedURL: `/object/${p}?token=test` });
  if (req.method === "DELETE") return json([]);
  if (files.size > 300) files.delete(files.keys().next().value!);
  let bytes = Buffer.from(await req.arrayBuffer()), type = req.headers.get("content-type") ?? "image/png";
  const edge = /boundary="?([^";]+)/.exec(type)?.[1];
  if (edge) {
    // The picture is the part with a file name.
    const at = bytes.indexOf("filename="), from = bytes.indexOf("\r\n\r\n", at) + 4;
    type = /content-type:\s*([^\r\n]+)/i.exec(bytes.subarray(at, from).toString())?.[1] ?? "image/png";
    bytes = bytes.subarray(from, bytes.indexOf(`\r\n--${edge}`, from));
  }
  const blob = new Blob([bytes], { type });
  if (blob.size > 8e6) return no("That picture is too big.", 413);
  files.set(p, { type, body: await blob.arrayBuffer() });
  return json({ Key: p, Id: randomUUID(), path: p });
}

// Live updates: a change in the database is passed to everyone allowed to see that row.
type Sub = { topic: string; ref: string | null; token: string; wants: Array<{ id: number; event: string; table: string; filter?: string }> };
type WsData = { subs: Map<string, Sub>; array: boolean };
type Ws = Bun.ServerWebSocket<WsData>;
type Pipe = { data: WsData; send(s: string): unknown; terminate(): void };
const sockets = new Set<Pipe>();
// Some browsers can't open sockets, ours for testing is one. /two sends the same messages over plain requests.
type Poll = Pipe & { box: string[]; wake?: () => void; seen: number };
const polls = new Map<string, Poll>();
async function poll(req: Request, u: URL): Promise<Response> {
  const id = u.searchParams.get("id") ?? "";
  if (req.method === "POST") {
    let p = polls.get(id);
    if (!p) {
      if (u.searchParams.get("open") !== "1") return no("Closed", 410);
      const made: Poll = { data: { subs: new Map(), array: true }, box: [], seen: Date.now(), send(x) { made.box.push(x); made.wake?.(); }, terminate() { polls.delete(id); sockets.delete(made); made.wake?.(); } };
      p = made; polls.set(id, made); sockets.add(made);
    }
    const text = await req.text(); if (text) hear(p, text);
    return new Response("ok");
  }
  const p = polls.get(id); if (!p) return no("Closed", 410);
  p.seen = Date.now();
  if (!p.box.length) await new Promise<void>((r) => { p.wake = r; setTimeout(r, 15_000); });
  if (!polls.has(id)) return no("Closed", 410);
  return json(p.box.splice(0));
}
setInterval(() => { for (const p of [...polls.values()]) if (Date.now() - p.seen > 40_000) p.terminate(); }, 10_000);

async function announce(change: { table: string; type: string; id: Record<string, string> }) {
  const q = Object.entries(change.id).map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`).join("&");
  for (const ws of sockets) for (const sub of ws.data.subs.values()) {
    const hits = sub.wants.filter((w) => w.table === change.table && (w.event === "*" || w.event === change.type));
    if (!hits.length) continue;
    const r = await fetch(`${REST}/${change.table}?${q}`, { headers: { authorization: `Bearer ${sub.token}` } });
    const [row] = r.ok ? await r.json() : [];
    if (!row) continue;
    const ids = hits.filter((w) => { const m = /^(\w+)=eq\.(.+)$/.exec(w.filter ?? ""); return !m || String(row[m[1]]) === m[2]; }).map((w) => w.id);
    if (!ids.length) continue;
    const payload = { ids, data: { schema: "public", table: change.table, type: change.type, commit_timestamp: new Date().toISOString(), record: row, old_record: {}, columns: [], errors: null } };
    ws.send(JSON.stringify(ws.data.array ? [sub.ref, null, sub.topic, "postgres_changes", payload] : { topic: sub.topic, event: "postgres_changes", ref: null, payload }));
  }
}
async function pollChanges() {
  try {
    const rows = await sql`delete from testcopy.changes returning seq, tbl, op, key`;
    for (const c of [...rows].sort((a, b) => Number(a.seq) - Number(b.seq))) await announce({ table: c.tbl, type: c.op, id: c.key });
  } catch (e) { console.error("changes:", (e as Error).message); }
  setTimeout(pollChanges, sockets.size ? 400 : 3000);
}

const app = (await import("../dist/server/server.js")).default as { fetch(r: Request, env: unknown, ctx: unknown): Promise<Response> };
/** When someone last used it, so an update doesn't land in the middle of a game. */
let lastPath = "";
let lastUse = Date.now();
const SLOW = `<script>(() => {
  const seen = new WeakSet();
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) {
      const layer = n.parentElement?.closest?.("[data-fx-layer]");
      if (!layer || n.nodeType !== 1 || layer.dataset.slow || seen.has(n)) continue;
      seen.add(n);
      let twin = layer.parentElement.querySelector('[data-slow="' + layer.dataset.fxLayer + '"]');
      if (!twin) { twin = layer.cloneNode(false); twin.dataset.slow = layer.dataset.fxLayer; twin.append(layer.firstElementChild.cloneNode(false)); layer.after(twin); layer.style.visibility = "hidden"; }
      const copy = n.cloneNode(true); twin.firstElementChild.append(copy);
      for (const a of copy.getAnimations({ subtree: true })) a.playbackRate = 0.08;
      setTimeout(() => copy.remove(), 22000);
    }
  }).observe(document, { childList: true, subtree: true });
})()</script>`;
const BANNER = `<div style="position:fixed;z-index:2147483000;left:0;right:0;top:0;pointer-events:none;text-align:center;font:600 11px system-ui"><a href="/try" style="pointer-events:auto;background:#7c3aed;color:#fff;padding:1px 10px;border-radius:0 0 8px 8px;text-decoration:none">Test copy: more games to try</a></div>`;

// One tap to become a made-up player, so nobody has to type a password on a phone.
const page = (body: string) => new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Test copy</title><style>body{font:17px/1.5 system-ui;max-width:30rem;margin:0 auto;padding:1.5rem;background:#0b3d2e;color:#fff}a.b{display:block;margin:.6rem 0;padding:.9rem 1rem;border-radius:12px;background:#fff;color:#123;text-decoration:none;font-weight:600}small{font-weight:400;color:#456}p a{color:#bfe}</style>${body}`, { headers: { "content-type": "text/html; charset=utf-8", "set-cookie": "art_pass=; path=/api/public/piece-img; max-age=0" } });
async function players(u: URL): Promise<Response> {
  const n = u.searchParams.get("as");
  if (n === null) {
    const link = (who: string, name: string, what: string) => `<a class="b" href="/players?as=${who}">${name}<br><small>${what}</small></a>`;
    return page(`<h1>Test copy of 1.2</h1><p>Everyone here is made up, and nothing touches the live game. Pick who to be:</p>
${link("1", "Test Player", "has a game under way, a friend request and a published game")}
${link("2", "Mossy Rook", "the other side of that game, for a second phone or browser")}
${link("9", "Test Boss", "also sees the staff pages, under More")}
${link("new", "A brand new player", "starts at sign-up setup")}
${link("3", "Penny Forks", "joined before the new terms, so the terms notice shows")}
${link("out", "A first-time visitor", "no account, and nothing played yet")}
<p>To see every attack animation, open <a href="/g/attack-show-n784c">Attack Show</a> and tap a piece, then a target.</p>
<p>Everything resets when the copy goes to sleep.</p>`);
  }
  let s: ReturnType<typeof session> | null = null;
  if (n === "new") { const id = randomUUID(), email = `new-${id.slice(0, 8)}@prism.test`; await sql`insert into auth.users(id, email) values (${id}, ${email})`; s = session(id, email); }
  else if (/^[1-9]$/.test(n)) { const id = `00000000-0000-4000-8000-00000000000${n}`; const [row] = await sql`select email from auth.users where id = ${id}`; if (row) s = session(id, row.email); }
  return page(`<p>One moment…</p><script>const k="sb-"+location.hostname.split(".")[0]+"-auth-token"+(/^side-\\d$/.test(window.name)?"-"+window.name:"");${n === "out" ? "localStorage.clear();sessionStorage.clear();" : ""}localStorage.removeItem(k);${s ? `localStorage.setItem(k,${JSON.stringify(JSON.stringify(s))});` : ""}location.replace(${JSON.stringify(n === "new" ? "/onboarding" : u.searchParams.get("go") === "3d" ? "/lobby" : /^\/[\w/-]*$/.test(u.searchParams.get("to") ?? "") && !u.searchParams.get("to")!.startsWith("//") ? u.searchParams.get("to") : "/")})</script>`);
}

// A game that begins at once, with nothing to set up. Everything it needs goes where the game looks for it.
type Ready = { name: string; line: string; design: unknown; meta: { board3d?: string } };
const ready = games as unknown as Record<string, Ready>;
const safe = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");
const put = (g: Ready) => `sessionStorage.setItem("designer:current",JSON.stringify(${safe(g.design)}));const m=${safe(g.meta)};if(m.board3d){m.board3d="computer:"+Date.now();const o=JSON.parse(localStorage.getItem("play:game-boards")||"{}");o[m.board3d]="3d";localStorage.setItem("play:game-boards",JSON.stringify(o))}sessionStorage.setItem("designer:currentMeta",JSON.stringify(m));`;
// A sign-in from before a restart no longer works, and the game would ask for it again.
const asGuest = `for(const k of Object.keys(localStorage))if(/^sb-.*-auth-token$/.test(k))localStorage.removeItem(k);`;
const begin = (k: string) => (Object.hasOwn(ready, k) ? page(`<p>One moment…</p><script>${asGuest}${put(ready[k])}location.replace("/play")</script>`) : tryOut());
const tryOut = () => page(`<h1>Try the new games</h1><p>Each button starts a game against the computer. Nothing here touches the live game.</p>${Object.entries(ready).map(([k, g]) => `<a class="b" href="/start?g=${k}">${g.name}<br><small>${g.line}</small></a>`).join("")}<a class="b" href="/players?as=1&to=/multiplayer">Online<br><small>As a made-up player with a game under way</small></a>`);

// Watches pieces cross the board and counts the pictures in which they are on their way.
// /slide?g=alien&n=8&busy=70 keeps the page busy 70 percent of the time, like a slow phone.
const slide = (u: URL) => {
  const g = ready[u.searchParams.get("g") ?? "alien"] ?? ready.alien;
  const n = Math.min(60, Number(u.searchParams.get("n")) || 8), busy = Math.min(90, Number(u.searchParams.get("busy")) || 0);
  return new Response(`<!doctype html><meta charset="utf-8"><title>Watching</title><body style="font:13px monospace;white-space:pre-wrap;margin:8px"><div id="t">watching</div><iframe id="f" width="412" height="780" style="border:1px solid"></iframe><script>
${put(g)}const wait=(ms)=>new Promise(r=>setTimeout(r,ms)),out=[];
f.onload=async()=>{const W=f.contentWindow,D=f.contentDocument;let G;for(let i=0;i<80&&!G;i++){await wait(250);G=[...D.querySelectorAll("div")].find(d=>d.style.gridTemplateColumns)}
if(!G){t.textContent="no board";return}await wait(1500);
const N=()=>Math.round(Math.sqrt([...G.children].filter(c=>!("fxLayer" in c.dataset)).length)),seen=new Map();
const loop=()=>{const now=performance.now();for(const a of D.getAnimations()){if(!/^piece-/.test(a.animationName||""))continue;const e=a.effect.target;if(!G.contains(e))continue;const m=new W.DOMMatrix(W.getComputedStyle(e).transform),d=Math.hypot(m.e,m.f);const k=e;if(!seen.has(k))seen.set(k,{at:now,frames:0,first:d,last:d,end:now,sq:[...G.children].indexOf(e.parentElement)});const s=seen.get(k);if(d>1&&d!==s.last||s.frames===0){s.frames++;s.last=d;s.end=now}}W.requestAnimationFrame(loop)};W.requestAnimationFrame(loop);
if(${busy})setInterval(()=>{const z=performance.now()+${busy};while(performance.now()<z);},100);
let frames=0;const c=()=>{frames++;requestAnimationFrame(c)};c();const t0=performance.now();
const cells=()=>[...G.children].slice(0,N()*N());
for(let i=0;i<${n};i++){let done=false;const own=cells().map((c,i)=>[c,i]).filter(([c])=>c.querySelector('[aria-label^="White"]')).sort(()=>Math.random()-.5);
for(const [c] of own){c.click();await wait(30);const to=cells().filter(x=>[...x.children].some(y=>/rounded-full/.test(y.className)&&/30%/.test(y.style.width)));if(to.length){const x=to[Math.floor(Math.random()*to.length)];seen.clear();const clicked=performance.now();x.click();await wait(2600);out.push("move "+(i+1)+": "+[...seen.values()].map(s=>"square "+s.sq+" from "+Math.round(s.at-clicked)+"ms, "+s.frames+" pictures over "+Math.round(s.end-s.at)+"ms, started "+Math.round(s.first)+"px away").join(" | "));done=true;break}c.click();await wait(20)}
if(!done){out.push("no move found");break}t.textContent=out.slice(-14).join("\\n")}
t.textContent="DONE, "+Math.round(frames/(performance.now()-t0)*1000)+" pictures a second\\n"+out.join("\\n");document.title="Watched"};
f.src="/play";
</script>`, { headers: { "content-type": "text/html; charset=utf-8" } });
};

// Many screens side by side at phone size, to compare them. /sheet?w=390&h=844&p=/,/lobby,/more
// Add tall=1 to see whole pages, click=text to press a button by its words first, theme=light for the light theme.
const sheet = (u: URL) => new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Screens</title><style>body{margin:0;background:#444;font:600 13px system-ui;color:#fff}#a{display:flex;flex-wrap:wrap;gap:10px;padding:8px;align-items:flex-start}iframe{border:0;display:block;background:#000}</style><div id="host"></div><script>
const a=(()=>{const r=host.attachShadow({mode:"closed"});r.innerHTML='<style>#a{display:flex;flex-wrap:wrap;gap:10px;padding:8px;align-items:flex-start}iframe{border:0;display:block;background:#000}</style><div id="a"></div>';return r.getElementById("a")})();
const q=new URLSearchParams(location.search),w=+(q.get("w")||390),h=+(q.get("h")||844),z=+(q.get("z")||1),tall=q.get("tall"),steps=q.getAll("click");
if(q.get("theme"))localStorage.setItem("play:theme",q.get("theme"));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));let left=0;
(q.get("p")||"/").split(",").forEach((p,i)=>{left++;const d=document.createElement("div"),t=document.createElement("div"),b=document.createElement("div"),f=document.createElement("iframe");
t.textContent=p;t.style.cssText="width:"+w*z+"px;overflow:hidden;white-space:nowrap";f.width=w;f.height=h;f.style.transformOrigin="0 0";f.style.transform="scale("+z+")";b.style.cssText="overflow:hidden;width:"+w*z+"px;height:"+h*z+"px";b.append(f);d.append(t,b);a.append(d);
f.onload=async()=>{const D=f.contentDocument;for(const x of D.querySelectorAll('a[href="/try"]'))x.parentElement.remove();await wait(3500);
for(const s of steps){const box=[...D.querySelectorAll("[role=alertdialog],[role=dialog]")].pop()||D,all=[...box.querySelectorAll("button,a,[role=tab],[role=menuitem],summary")].filter(e=>e.offsetParent!==null||e.getClientRects().length),words=e=>((e.getAttribute("aria-label")||"")+" "+e.textContent).trim().toLowerCase(),hit=all.find(e=>e.textContent.trim().toLowerCase()===s.toLowerCase())||all.find(e=>words(e).includes(s.toLowerCase()));if(hit){for(const n of ["pointerdown","mousedown","pointerup","mouseup"])hit.dispatchEvent(new f.contentWindow.PointerEvent(n,{bubbles:true,button:0,pointerType:"mouse"}));hit.click();}else t.textContent+=" (no "+s+")";await wait(900)}
const over=D.documentElement.scrollWidth-w;if(over>0)t.textContent+=" TOO WIDE by "+over;
if(tall){const H=Math.min(6000,Math.max(h,D.documentElement.scrollHeight));f.height=H;b.style.height=H*z+"px"}
if(!--left)document.title="Screens ready"};f.src=p});
</script>`, { headers: { "content-type": "text/html; charset=utf-8" } });

function hear(ws: Pipe, raw: string) {
  let m = JSON.parse(raw);
  const array = (ws.data.array = Array.isArray(m));
  if (array) m = { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] };
  const say = (event: string, payload: unknown, ref = m.ref) => ws.send(JSON.stringify(array ? [m.join_ref, ref, m.topic, event, payload] : { topic: m.topic, event, ref, payload }));
  if (m.event === "phx_join") {
    if (cutOff(subOf(m.payload?.access_token))) { ws.terminate(); return; }
    const wants = (m.payload?.config?.postgres_changes ?? []).map((w: any, i: number) => ({ ...w, id: Number(randomBytes(3).readUIntBE(0, 3)) * 10 + i }));
    ws.data.subs.set(m.topic, { topic: m.topic, ref: m.join_ref, token: m.payload?.access_token ?? "", wants });
    say("phx_reply", { status: "ok", response: { postgres_changes: wants } });
    say("system", { status: "ok", extension: "postgres_changes", message: "Subscribed to PostgreSQL", channel: m.topic.replace("realtime:", "") }, null);
  } else if (m.event === "access_token") { const s = ws.data.subs.get(m.topic); if (s) s.token = m.payload?.access_token ?? s.token; }
  else if (m.event === "phx_leave") { ws.data.subs.delete(m.topic); say("phx_reply", { status: "ok", response: {} }); }
  else if (m.event === "heartbeat") say("phx_reply", { status: "ok", response: {} });
}

// Two players side by side in one window, each with a sign-in of their own. /two?a=1&b=2&to=/multiplayer
// "Cut" takes that player's connection away until it is pressed again.
const cut = new Set<string>();
const madeUp = (n: string) => `00000000-0000-4000-8000-00000000000${n}`;
const cutOff = (sub: unknown) => typeof sub === "string" && cut.has(sub);
const two = (u: URL) => {
  const pick = (k: string, d: string) => (/^[1-9]$/.test(u.searchParams.get(k) ?? "") ? u.searchParams.get(k)! : d);
  const to = /^\/[\w/-]*$/.test(u.searchParams.get("to") ?? "") ? u.searchParams.get("to")! : "/multiplayer";
  const side = (i: number, n: string) => `<section><p>Player ${n} <button data-n="${n}">Cut</button></p><iframe name="side-${i}" src="/players?as=${n}&to=${to}"></iframe></section>`;
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Two players</title><style>body{margin:0;display:flex;gap:6px;background:#333;color:#fff;font:600 14px system-ui}section{flex:1}p{margin:4px 8px}iframe{border:0;width:100%;height:calc(100vh - 34px)}</style>${side(1, pick("a", "1"))}${side(2, pick("b", "2"))}<script>for(const b of document.querySelectorAll("button"))b.onclick=async()=>{const on=b.textContent==="Cut";await fetch("/two/cut?n="+b.dataset.n+"&on="+(on?1:0));b.textContent=on?"Reconnect":"Cut"}
const say=(t)=>document.title="Two players, sockets "+t;try{const w=new WebSocket(location.origin.replace("http","ws")+"/realtime/v1/websocket");w.onopen=()=>{say("work");w.close()};w.onerror=()=>say("are blocked here")}catch{say("are blocked here")}</script>`, { headers: { "content-type": "text/html; charset=utf-8" } });
};

Bun.serve<WsData>({
  port: PORT, hostname: "0.0.0.0", idleTimeout: 60,
  async fetch(req, server) {
    const u = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (u.pathname === "/healthz") {
      const up = await fetch(`${REST}/published_games?select=id&limit=1`).then((r) => r.ok, () => false);
      return new Response(up ? "ok" : "starting", { status: up ? 200 : 503 });
    }
    // Shows the pages with no forum topics. /empty-forum?back=1 brings the made-up topics back.
    if (u.pathname === "/empty-forum") {
      await sql`create table if not exists held_topics as select id, category from public.forum_topics`;
      if (u.searchParams.get("back")) await sql`update public.forum_topics t set category = h.category from held_topics h where h.id = t.id`;
      else await sql`update public.forum_topics set category = 'updates'`;
      return new Response("ok");
    }
    if (u.pathname === "/quiet-for") return new Response(`${Math.round((Date.now() - lastUse) / 1000)} ${lastPath}`);
    lastUse = Date.now(); lastPath = `${u.pathname} ${(req.headers.get("user-agent") ?? "").includes("Mobile") ? "phone" : "computer"}`;
    if (u.pathname === "/players") return players(u);
    // Straight into a game against the computer on the 3D board, or any other from /try.
    if (u.pathname === "/3d") return begin("3d");
    if (u.pathname === "/try") return tryOut();
    if (u.pathname === "/start") return begin(u.searchParams.get("g") ?? "");
    if (u.pathname === "/slide") return slide(u);
    if (u.pathname === "/sheet") return sheet(u);
    if (u.pathname === "/two") return two(u);
    if (u.pathname === "/two/cut") {
      const id = madeUp(/^[1-9]$/.exec(u.searchParams.get("n") ?? "")?.[0] ?? "0");
      if (u.searchParams.get("on") === "1") { cut.add(id); for (const ws of sockets) if ([...ws.data.subs.values()].some((x) => cutOff(subOf(x.token)))) ws.terminate(); }
      else cut.delete(id);
      return new Response("ok");
    }
    if (cutOff(claimsOf(req)?.sub)) return no("Cut off, on purpose", 503);
    if (u.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n");
    if (u.pathname === "/two/poll") return poll(req, u);
    if (u.pathname.startsWith("/realtime/v1")) return server.upgrade(req, { data: { subs: new Map(), array: false } }) ? undefined : no("Expected a socket", 426);
    if (u.pathname.startsWith("/auth/v1")) return auth(req, u);
    if (u.pathname.startsWith("/storage/v1/object")) return storage(req, u);
    if (u.pathname.startsWith("/rest/v1")) {
      const h = new Headers(req.headers); h.delete("host"); h.delete("accept-encoding");
      if (!claimsOf(req)) h.delete("authorization");
      const r = await fetch(REST + u.pathname.slice(8) + u.search, { method: req.method, headers: h, body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer() });
      const rh = new Headers(r.headers); rh.delete("content-encoding"); rh.delete("content-length");
      for (const [k, v] of Object.entries(cors)) rh.set(k, v);
      return new Response(r.status === 204 || r.status === 304 ? null : await r.arrayBuffer(), { status: r.status, headers: rh });
    }
    if (req.method === "GET" && !u.pathname.includes("..") && /\.\w+$/.test(u.pathname)) {
      const f = Bun.file(new URL("../dist/client" + decodeURIComponent(u.pathname), import.meta.url));
      if (await f.exists()) return new Response(f, { headers: { "cache-control": u.pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300" } });
    }
    const proto = req.headers.get("x-forwarded-proto");
    const r = await app.fetch(proto ? new Request(u.href.replace(/^http:/, `${proto}:`), req) : req, {}, { waitUntil() {}, passThroughOnException() {} });
    const h = new Headers(r.headers); h.set("x-robots-tag", "noindex");
    if (!(h.get("content-type") ?? "").includes("text/html")) return new Response(r.body, { status: r.status, headers: h });
    // /?loading=1 leaves the loading screen up, to look at it.
    if (u.searchParams.has("loading")) return new HTMLRewriter().on("script", { element(el) { el.remove(); } }).transform(new Response(r.body, { status: r.status, headers: h }));
    // ?slow=1 plays attack animations about 12 times slower, to look at them. ?slow=0 stops that.
    if (u.searchParams.has("slow")) h.append("set-cookie", `slow=${u.searchParams.get("slow")}; path=/`);
    const slow = u.searchParams.get("slow") ?? (/slow=(\d)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "0");
    if (slow === "1") return new HTMLRewriter().on("body", { element(el) { el.append(BANNER + SLOW, { html: true }); } }).transform(new Response(r.body, { status: r.status, headers: h }));
    return new HTMLRewriter().on("body", { element(el) { el.append(BANNER, { html: true }); } }).transform(new Response(r.body, { status: r.status, headers: h }));
  },
  websocket: {
    open(ws) { sockets.add(ws); },
    close(ws) { sockets.delete(ws); },
    message(ws, raw) { hear(ws, String(raw)); },
  },
});
pollChanges();
console.log("test copy ready on", PORT);
