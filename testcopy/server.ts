// Test copy only. One small server that runs the game with a throwaway database of made-up
// players and stands in for sign-in, live updates and picture storage. Nothing here is used by
// the real site, and everything is wiped each time it restarts.
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { SQL } from "bun";
import games from "./games.json";
import story from "./story.json";
import moments from "./moments.json";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { Dungeon } from "../src/quests/frame/engine.js";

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
// What the game keeps on an account, such as which reminders were closed.
const kept = new Map<string, Record<string, unknown>>();
const userJson = (id: string, email: string) => ({
  is_anonymous: !email,
  id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: kept.get(id) ?? {},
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

const passwords = new Map<string, string>();
const resets = new Map<string, { id: string; email: string; used: boolean }>();
const mail: { to: string; link: string }[] = [];
async function auth(req: Request, u: URL): Promise<Response> {
  const path = u.pathname.slice("/auth/v1".length);
  const body = req.method === "POST" || req.method === "PUT" ? await req.json().catch(() => ({})) : {};
  const email = String(body.email ?? "").trim().toLowerCase();
  if (path === "/token" && u.searchParams.get("grant_type") === "refresh_token") {
    const [id, sig] = String(body.refresh_token ?? "").split("~");
    if (!sig || createHmac("sha256", SECRET).update(id).digest("base64url") !== sig) return no("Please sign in again.");
    const [row] = await sql`select email from auth.users where id = ${id}`;
    return row ? json(session(id, row.email ?? "")) : no("Please sign in again.");
  }
  // The "Forgot password" email: kept here for /test-mail to show, never sent. Made-up players only.
  if (path === "/recover") {
    const [row] = await sql`select id from auth.users where email = ${email}`;
    if (row && email.endsWith("@prism.test")) {
      const token = randomBytes(12).toString("hex");
      resets.set(token, { id: row.id, email, used: false });
      mail.unshift({ to: email, link: `/auth/v1/verify?token=${token}&type=recovery&redirect_to=${encodeURIComponent(u.searchParams.get("redirect_to") ?? "/")}` });
      mail.length = Math.min(mail.length, 5);
    }
    return json({});
  }
  if (path === "/verify") {
    const r = resets.get(u.searchParams.get("token") ?? "");
    const back = new URL(u.searchParams.get("redirect_to") ?? "/", "http://x");
    const to = u.searchParams.get("home") ? "/" : back.pathname;
    if (!r || r.used) return new Response(null, { status: 303, headers: { location: `${to}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired` } });
    r.used = true;
    const s = session(r.id, r.email);
    return new Response(null, { status: 303, headers: { location: `${to}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=${s.expires_in}&refresh_token=${encodeURIComponent(s.refresh_token)}&token_type=bearer&type=recovery` } });
  }
  if (path === "/token") {
    const [row] = await sql`select id from auth.users where email = ${email}`;
    const chosen = row && passwords.get(row.id);
    if (!row || (chosen ? body.password !== chosen : row.id.startsWith("00000000-") && body.password !== PASSWORD)) return no("Invalid login credentials");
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
  if (path === "/settings") return json({ external: { anonymous_users: true } });
  if (path === "/user") { const c = claimsOf(req);
    if (c?.sub && req.method === "PUT" && body.password) {
      if (String(body.password).length < 8) return no("Password should be at least 8 characters.", 422);
      passwords.set(c.sub, String(body.password));
    }
    if (c?.sub && req.method === "PUT" && body.data) kept.set(c.sub, { ...kept.get(c.sub), ...body.data });
    return c?.sub ? json(userJson(c.sub, c.email ?? "")) : no("Not signed in.", 401); }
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

// Stands in for the automatic picture check, which says yes to every picture here.
process.env.LOVABLE_API_KEY ??= "test-copy";
const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign(async (input: any, init?: any) => {
  if (!String(input?.url ?? input).startsWith("https://ai.gateway.lovable.dev/")) return realFetch(input, init);
  if (!String(init?.body ?? "").includes("Check this picture.")) return new Response("Off on the test copy", { status: 503 });
  return Response.json({ id: "x", object: "chat.completion", created: 1, model: "test", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "FINE" } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
}, realFetch) as typeof fetch;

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
// Names every square for a browser that is driven by words. On after /try?squares=1, for that browser only.
const SQUARES = `<script>setInterval(()=>{for(const g of document.querySelectorAll("div.isolate.grid")){const n=(g.style.gridTemplateColumns.match(/\\d+/)||[0])[0]|0,k=[...g.children].slice(0);if(!n)continue;const rows=(g.style.gridTemplateRows.match(/\\d+/)||[0])[0]|0;k.slice(0,n*rows).forEach((e,i)=>{if(!e.title)e.title="at "+"abcdefghijklmnop"[i%n]+(rows-Math.floor(i/n))})}},300)</script>`;
const BANNER = `<div style="position:fixed;z-index:2147483000;left:0;right:0;top:0;pointer-events:none;text-align:center;font:600 11px system-ui"><a href="/try" style="pointer-events:auto;background:#7c3aed;color:#fff;padding:1px 10px;border-radius:0 0 8px 8px;text-decoration:none">Test copy: one tap to start</a></div>`;

// One tap to become a made-up player, so nobody has to type a password on a phone.
const page = (body: string) => new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Test copy</title><style>body{font:17px/1.5 system-ui;max-width:30rem;margin:0 auto;padding:1.5rem;background:#0b3d2e;color:#fff}a.b{display:block;margin:.6rem 0;padding:.9rem 1rem;border-radius:12px;background:#fff;color:#123;text-decoration:none;font-weight:600}small{font-weight:400;color:#456}p a{color:#bfe}</style>${body}`, { headers: { "content-type": "text/html; charset=utf-8", "set-cookie": "art_pass=; path=/api/public/piece-img; max-age=0" } });
// Small positions that show one fix each. /try lists them, /try?n=1 opens one.
const TRIES: Array<[string, string, string[]]> = [
  ["King's Hand in check", "Your king is in check. The Hand only gets the steps that can still save him, or the game is over.", ["wKa1", "wHc3", "wPh2", "bRa8", "bKh8", "bPg7"]],
  ["The Regent's second step", "Move the Regent one square. Then tap another piece, or wait 8 seconds.", ["wGd3", "wPa2", "wPh2", "wRa1", "bLe8", "bPa7", "bPh7", "bRh8"]],
  ["What a Portal can swap", "Tap the Portal. Your other pieces get a purple ring.", ["wKe1", "wTd4", "wRa1", "wPf2", "wNg1", "bKe8", "bPa7", "bRh8"]],
  ["Only real targets are red", "Tap the Rook. The Juggernaut can't be taken from the front, so it has no red ring.", ["wKa1", "wRd2", "wPh2", "bJd7", "bJe7", "bKa8", "bPh7"]],
  ["Pawns and a king", "Move the pawn to the end.", ["wKe1", "wPb7", "wPg2", "bKh8", "bPh7"]],
  ["The end of a game", "Queen to g7 is checkmate.", ["wKf6", "wQg3", "bKg8", "bPa7"]],
  ["The Prism and your king", "Try the Queen to e4. The Prism would turn her on your king, so it isn't allowed.", ["wKe1", "wQh4", "wNb3", "wPa2", "wYe5", "bKa8", "bPa7"]],
  ["A big board", "Tap the Dragon.", []],
  ["An Archer and two Barricades", "Tap the Archer. It can shoot the Knight, but not the Barricades.", ["wKg1", "wAc3", "wPh2", "bNa5", "bXe5", "bXd3", "bKg8", "bPh7"]],
];
const attempt = (n: number) => {
  const [name, , list] = TRIES[n - 1];
  const placements = list.map((p) => ({ color: p[0], pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 }));
  const design = { rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] };
  const meta = { id: `try-${n}`, name, description: "", setup: { opponent: "computer", level: "easy", color: "w", minutes: null, increment: 0 } };
  return page(`<p>One moment…</p><script>const seen=JSON.parse(localStorage.getItem("tutorials:seen")||"[]");localStorage.setItem("tutorials:seen",JSON.stringify([...new Set([...seen,"${meta.id}"])]));sessionStorage.setItem("designer:current",${JSON.stringify(JSON.stringify(design))});sessionStorage.setItem("designer:currentMeta",${JSON.stringify(JSON.stringify(meta))});location.replace("/play")</script>`);
};
// Whole games that begin at once, with nothing to set up. /try?g=alien
type Ready = { name: string; line: string; design: unknown; meta: { id: string; board3d?: string } };
const ready = games as unknown as Record<string, Ready>;
const safe = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");
// Alien Invasion shows the tap hint, so it starts as if this browser had never opened a piece's card.
const begin = (g: Ready) => page(`<p>One moment…</p><script>${g === ready.alien ? 'localStorage.removeItem("play:piece-hint");' : ""}${g.name === "Dragon Duel" ? 'localStorage.setItem("pc:emailAsk","yes");localStorage.removeItem("pc:shareAsks");' : ""}const m=${safe(g === ready.mate ? { ...g.meta, id: "published:00000000-0000-4000-8000-00000000e00c" } : g.meta)};const seen=JSON.parse(localStorage.getItem("tutorials:seen")||"[]");localStorage.setItem("tutorials:seen",JSON.stringify([...new Set([...seen,m.id])]));sessionStorage.setItem("designer:current",JSON.stringify(${safe(g.design)}));if(m.board3d){m.board3d="computer:"+Date.now();const o=JSON.parse(localStorage.getItem("play:game-boards")||"{}");o[m.board3d]="3d";localStorage.setItem("play:game-boards",JSON.stringify(o))}sessionStorage.setItem("designer:currentMeta",JSON.stringify(m));location.replace("/play")</script>`);
// The rest of the live game's new things, to check they still work here.
const near = (id: string, name: string, design: unknown): Ready => ({ ...ready.mate, name, design, meta: { ...ready.mate.meta, id, name } }) as Ready;
ready.moment = near("published:00000000-0000-4000-8000-00000000e0aa", "Pawn and Queen", (moments as any).game);
ready.ownmoment = near("draft:8x8:7", "My Queen Game", (moments as any).own);
// Games already at the moment worth looking at. /start?m=wait
const END = "/try?g=end";
const STEPS: Array<[string, string, string]> = [
  ["/story", "Watch the whole story", "Every video and card in order, with a short line for each level in between. Nothing to play."],
  ["/dark?won=0", "Start from the beginning", "As a new player gets it: how it began, then the map. Everything you did here is forgotten."],
  ["/king", "Only the king's look back", "NEW: how the Dark Prism turns him. Nothing to play, about ten taps."],
  ["/yard", "Only the practice yard", "The short scene as the Warrior, between the film and the window. It counts your taps at the end."],
  ["/realms/dark-prism", "Carry on", "The map with what you've won so far on this phone."],
  ["/dark?won=0&q=the-escape", "1. The Escape", "Straight into the first level."],
  ["/dark?won=1&q=the-road", "2. The Road", "As if you had won The Escape."],
  ["/dark?won=2", "3. The campfire", "The map after The Road. Tap the button at the bottom."],
  ["/dark?won=2&fire=1&q=the-gate", "4. The Gate", "With the three chains. As if you had been at the campfire."],
  ["/dark?won=3&fire=1&q=dungeon-raid", "5. Dungeon Raid, in the story", "As if you had won The Gate."],
  ["/dark?won=4&fire=1", "6. The map at the end", "Every level won, and The Castle still to come."],
  ["/dark?q=the-escape&at=48", "Only the ending of The Escape", "One move left: your Archer steps through the gate at the top."],
  ["/dark?won=1&q=the-road&at=108", "Only the ending of The Road", "One move left: your Wizard steps straight up over the river."],
  ["/dark?won=2&fire=1&q=the-gate&l=normal&at=154", "Only the ending of The Gate", "One move left: your Archer goes two squares left, up to the gate."],
  ["/dark?won=3&fire=1&q=dungeon-raid&at=8", "Only the Lich King's fall", "One move left: tap your Warrior, then the Lich King at the top. His mask comes off."],
  ["/dark?won=3&fire=1&q=dungeon-raid&at=34", "Only the ending of Dungeon Raid", "One move left: your Warrior carries the chest to the door."],
  ["/dark?won=0&q=dungeon-raid", "Dungeon Raid for everybody else", "For players who haven't won The Gate. It should be the one you know, with no story."],
];
// Dark Prism from any place in it. won: how many levels count as won. fire: the campfire was seen. q, l, at: straight into a kept game, that many moves in.
const TOLD = ["the-escape", "the-road", "the-gate", "dungeon-raid"];
const dark = (u: URL) => {
  const won = TOLD.slice(0, Number(u.searchParams.get("won")) || 0), q = TOLD.find((x) => x === u.searchParams.get("q")), l = u.searchParams.get("l") === "normal" ? "normal" : "easy", at = Number(u.searchParams.get("at")) || 0;
  const game = q && at ? (story as any)[q][l] : null;
  const put: Record<string, string> = { "pc:questWins": JSON.stringify(won.map((quest) => ({ quest, level: "easy", moves: [1] }))), ...Object.fromEntries(won.map((x) => [`pc:won:${x}`, "1"])), ...(u.searchParams.get("fire") ? { "pc:tale:campfire": "1" } : {}),
    ...(game ? { [`pc:quest:${q}`]: JSON.stringify({ v: 2, drawing: game.drawing, past: game.moves.slice(0, at), level: l, used: 0, left: null, over: false, cards: [] }) } : {}) };
  return page(`<p>One moment…</p><script>localStorage.removeItem("sb-"+location.hostname.split(".")[0]+"-auth-token");for(const k of Object.keys(localStorage))if(/^pc:(quest|won:|tale:)/.test(k))localStorage.removeItem(k);const put=${safe(put)};for(const k in put)localStorage.setItem(k,put[k]);location.replace(${safe(q ? `/quests/${q}` : "/realms/dark-prism")})</script>`);
};
// The new hints, each a turn before it comes up or on it, and the raid nobody can win anymore. /hints?h=escape
const HINTS: Record<string, { q: string; moves: number[]; l?: string }> = {"guards": {"q": "the-escape", "l": "normal", "moves": [2093679,8372224,35223652,8372224,1864560,8372224,26670054,8372224,26686567,8372224,60237928,8372224,35058512,8372224,18478182,8372224,1517800,8372224,18098385,8372224,51834193,8372224,8372224,8372224,52423898,8372224,51817689,8372224,18263513,8372224,60237915,8372224,26686544,8372224,1914088,8372224,44038633,8372224,1881075,8372224,60254439,8372224,9906513,8372224,51867218,8372224,44036956,8372224,60601190,8372224,10253286,8372224,18313063,8372224,26521438,8372224,60436062,8372224,8372224,8372224,1319644,8372224,34893381,8372224,10104668,8372224,60089310,8372224,42951623,8372224,26158151,8372224,17982792,8372224,8372224,8372224,26191178,8372224,34579658,8372224,8372224,8372224,42984649,8372224,1220553,8372224]}, "escape": {"q": "the-escape", "moves": [51999343, 8372224, 18610276, 8372224, 10253296, 8372224, 60436071, 8372224, 9741404, 8372224, 9592776, 8372224, 51536959, 8372224, 43116744, 8372224, 26686545, 8372224, 18692840, 8372224, 60634229, 8372224, 1517800, 8372224, 1319633, 8372224, 52427382, 8372224, 51454405, 8372224]}, "gate": {"q": "the-gate", "moves": [60805718, 8372224, 59973972, 8372224, 59676738, 8372224, 626352, 8372224, 50661789, 8372224, 25348755, 8372224, 8899477, 8372224, 60802711, 8372224]}, "raid": {"q": "dungeon-raid", "moves": [51850728, 60806325, 1303131, 35641252, 1137988, 27253030, 9163450, 60805938, 444453, 27253417, 50612240, 60806325, 8635024, 2084520, 44025733, 35640349, 44027023, 52417448]}, "lost": {"q": "dungeon-raid", "moves": [60808425, 42390160, 10474169, 52417448, 18863013, 18860047, 1517800, 60806325, 51470929, 52414352, 18863271, 44029990, 9345092, 35641252, 9163440, 18860047, 8833189, 52414352, 262801, 18860047, 35637253, 8372224, 60801705, 8372224, 35638672, 2087250, 35640091, 60805938, 2091239, 2089894]}};
const hints = (u: URL) => {
  const h = HINTS[u.searchParams.get("h") ?? ""]; if (!h) return page(`<h1>Hints on Easy</h1>${Object.keys(HINTS).map((k) => `<a class="b" href="/hints?h=${k}">${k}</a>`).join("")}`);
  Dungeon.start(DUNGEONS.find((d) => d.id === h.q) as never, (h.l ?? "easy") as never); const f = (Dungeon as any).FLOOR, rise = (Dungeon as any).RISE !== null;
  const drawing = f.map.join("|") + (rise ? JSON.stringify([f.rise, f.powers]) : f.goal === "everyone" ? JSON.stringify([f.things, f.rooms, f.guards, f.sight, f.quits, f.relief, f.reach, f.raised, f.trails, f.pace]) : "");
  const put = { [`pc:quest:${h.q}`]: JSON.stringify({ v: 2, drawing, past: h.moves.slice(0, h.moves.length - (Number(u.searchParams.get("back")) || 0)), level: u.searchParams.get("l") ?? h.l ?? "easy", used: 0, left: null, over: false, cards: [] }), [`pc:quest:${h.q}:intro`]: "1", [`pc:quest:${h.q}:power`]: "1", [`pc:quest:${h.q}:rounds`]: "1" };
  return page(`<p>One moment…</p><script>localStorage.removeItem("sb-"+location.hostname.split(".")[0]+"-auth-token");for(const k of Object.keys(localStorage))if(/^pc:(quest|won:|tale:)/.test(k))localStorage.removeItem(k);const put=${safe(put)};for(const k in put)localStorage.setItem(k,put[k]);location.replace(${safe(`/quests/${h.q}`)})</script>`);
};
const RAID = [51850728,60806325,1303131,35641252,1137988,27253030,9163450,60805938,444453,27253417,50612240,60806325,8635024,2084520,44025733,35640349,44027023,52417448,44028313,2089938,44029603,44029990,44030893,44030377,27255223,52417319,27256771,2091335,27258319,2088914,10481383,2087615,27259867,2087221];
const tries = () => page(`<h1>Dark Prism</h1><p>A test copy. Nothing here touches the live game.</p>${STEPS.map(([to, name, line]) => `<a class="b" href="${to}">${name}<br><small>${line}</small></a>`).join("")}<p>Tap the purple tab at the top of any page to come back here.</p>`);
// Test Player as they were at first, 2 points short of Level 4, as often as wanted.
async function levels(u: URL): Promise<Response> {
  const me = madeUp("1");
  await sql`delete from public.solo_games where user_id = ${me} and ended_at > ${born}`;
  await sql`delete from public.game_comments where author_id = ${me} and created_at > ${born}`;
  await sql`delete from public.forum_replies where author_id = ${me} and created_at > ${born}`;
  await sql`delete from public.forum_topics where author_id = ${me} and created_at > ${born}`;
  await sql`delete from public.player_badges where user_id = ${me} and earned_at > ${born}`;
  await sql`update public.player_levels set points = 0, level = 1, sources = '{}', sets = '{}' where user_id = ${me}`;
  await sql`select public.refresh_player(${me}, 0, true)`;
  await sql`update public.player_levels set told = sources, told_level = level where user_id = ${me}`;
  return new Response(null, { status: 303, headers: { location: `/players?as=1&to=${u.searchParams.get("to") === "win" ? "/try?n=6" : "/u/test_player"}` } });
}
const born = new Date();
async function startAt(u: URL): Promise<Response> {
  const m = u.searchParams.get("m") ?? "wait", as = /^[1-9ab]$/.test(u.searchParams.get("as") ?? "") ? u.searchParams.get("as")! : "1", me = madeUp(as), other = madeUp("2");
  const g = ready[u.searchParams.get("g") ?? "menagerie"] ?? Object.values(ready)[0];
  const link = u.searchParams.get("v") === "link", secs = Math.min(120, Number(u.searchParams.get("s")) || 120);
  const joined = m === "joined", met = m === "ready" || joined;
  const [row] = await sql`insert into public.matches ${sql({
    host_id: joined ? other : me, guest_id: m === "wait" ? null : joined ? me : other, design: g.design, design_name: g.name, time_control: "10min", visibility: link ? "link" : "public",
    host_color: m === "theirs" ? "b" : "w", turn: "w", white_time_ms: 600000, black_time_ms: 600000,
    status: m === "wait" ? "open" : met ? "ready_check" : m === "down" ? "aborted" : "active", result_reason: m === "down" ? "aborted" : null, finished_at: m === "down" ? new Date() : null,
    expires_at: m === "wait" ? new Date(Date.now() + 36e5) : m === "down" ? new Date(Date.now() - 6e4) : met && !link ? new Date(Date.now() + secs * 1000) : null,
    started_at: m === "wait" ? null : new Date(), last_clock_update_at: m === "theirs" ? new Date() : null, ready_w: m === "theirs", ready_b: m !== "wait",
  })} returning id`;
  return new Response(null, { status: 303, headers: { location: `/players?as=${as}&to=/multiplayer/${row.id}` } });
}
// The live site sweeps every 5 minutes. Here too, sooner, while someone is using it.
setInterval(() => { if (Date.now() - lastUse < 6e5) void app.fetch(new Request(`http://127.0.0.1:${PORT}/api/public/hooks/cleanup-stale-challenges`, { method: "POST" }), process.env, {}).catch(() => {}); }, Number(process.env.SWEEP_MS) || 6e4);
// The note about the copied piece comes once a device, so this forgets it was seen.
const editor = (shaped = false) => page(`<p>One moment…</p><script>localStorage.removeItem("pc:mirrorExplained");localStorage.removeItem("designer:work");sessionStorage.removeItem("designer:work");${shaped ? `sessionStorage.setItem("designer:work",JSON.stringify(${safe({ name: "Lake Crossing", description: "A lake in the middle splits the board.", design: ready.lake.design, unsaved: true })}));location.replace("/sandbox?open=work")` : 'location.replace("/sandbox")'}</script>`);
async function players(u: URL): Promise<Response> {
  const fresh = u.searchParams.get("as") === "fresh", still = u.searchParams.get("still") === "1";
  const n = fresh ? "a" : u.searchParams.get("as");
  if (n === null) {
    const link = (who: string, name: string, what: string) => `<a class="b" href="/players?as=${who}">${name}<br><small>${what}</small></a>`;
    return page(`<h1>Test copy: levels and badges</h1><p>Everyone here is made up, and nothing touches the live game. Pick who to be:</p>
${link("1", "Test Player", "has a game under way, a friend request and a published game")}
${link("2", "Mossy Rook", "the other side of that game, for a second phone or browser")}
${link("9", "Test Boss", "also sees the staff pages, under More")}
${link("new", "A brand new player", "first time with Google: the whole sign-up screen")}
${link("mail", "A new player by email", "answered the boxes on the sign-up form, so only the name is left")}
${link("3", "Penny Forks", "joined before the new terms, so the terms notice shows")}
${link("out", "A first-time visitor", "no account, and nothing played yet")}
<h2>See the reminders</h2><p>Tapping a name again starts their reminders over.</p>
${link("a", "Ivy Pawn", "just finished sign-up: the Get started card, then the first game, first piece and first post")}
${link("b", "Basil Stone", "someone commented on their game while they were away")}
<p>To see every attack animation, open <a href="/g/attack-show-n784c">Attack Show</a> and tap a piece, then a target.</p>
<p>Everything resets when the copy goes to sleep.</p>`);
  }
  let s: ReturnType<typeof session> | null = null;
  if (n === "new" || n === "mail") {
    const id = randomUUID(), email = `new-${id.slice(0, 8)}@prism.test`;
    await sql`insert into auth.users(id, email) values (${id}, ${email})`;
    if (n === "mail") kept.set(id, { signup_choices: { age_confirmed: true, terms_accepted: true, email_updates: false } });
    s = session(id, email);
  }
  else if (/^[1-9ab]$/.test(n)) { const id = `00000000-0000-4000-8000-00000000000${n}`; const [row] = await sql`select email from auth.users where id = ${id}`; if (row) s = session(id, row.email); }
  if (s && n !== "mail") kept.delete(s.user.id);
  if (s && (u.searchParams.get("to") ?? "").includes("g=end")) {
    await sql`delete from public.game_ratings where user_id = ${s.user.id}`;
    await sql`delete from public.game_comments where author_id = ${s.user.id} and created_at > ${born}`;
  }
  // Ivy and Basil start over, so each reminder can be seen as often as wanted. Only this copy's made-up data.
  if (n === "a" && s) {
    const id = s.user.id;
    for (const [table, column] of [["solo_games", "user_id"], ["custom_pieces", "author_id"], ["forum_replies", "author_id"], ["forum_topics", "author_id"]]) await sql`delete from ${sql("public." + table)} where ${sql(column)} = ${id}`;
    await sql`update public.profiles set avatar = null, avatar_url = null where id = ${id}`;
    // Their badges and points too, so what they earn here is news again.
    await sql`delete from public.player_badges where user_id = ${id}`;
    await sql`update public.player_levels set points = 0, level = 1, sources = '{}', sets = '{}' where user_id = ${id}`;
    await sql`select public.refresh_player(${id}, 0, true)`;
    await sql`update public.player_levels set told = sources, told_level = level where user_id = ${id}`;
  }
  // A brand new account: joined a minute ago, never greeted.
  if (fresh && s) await sql`update public.profiles set welcomed_at = null, created_at = now() - interval '1 minute' where id = ${s.user.id}`;
  if (n === "b" && s) await sql`update public.notifications set read_at = null, created_at = now() - interval '1 hour' where user_id = ${s.user.id} and kind = 'game_comment'`;
  return page(`<p>One moment…</p><script>const k="sb-"+location.hostname.split(".")[0]+"-auth-token"+(/^side-\\d$/.test(window.name)?"-"+window.name:"");${n === "out" ? "localStorage.clear();" : fresh ? "localStorage.clear();" : /^[ab]$/.test(n) ? 'const t=localStorage.getItem("play:theme");localStorage.clear();localStorage.setItem("tutorials:seen",\'["intro"]\');if(t)localStorage.setItem("play:theme",t);' : ""}sessionStorage.clear();localStorage.removeItem(k);${still ? 'localStorage.setItem("play:animations","0");' : ""}for(const x of Object.keys(localStorage))if(x.startsWith("pc:askedToNotify")||x.startsWith("pc:closedReminders"))localStorage.removeItem(x);${s && /^[1-35-9]$/.test(n) ? `localStorage.setItem("pc:askedToNotify:${s.user.id}","1");` : ""}${n === "back" ? 'const w=new Set(JSON.parse(localStorage.getItem("tutorials:seen")||"[]"));w.add("intro");localStorage.setItem("tutorials:seen",JSON.stringify([...w]));' : ""}${s ? `localStorage.setItem(k,${JSON.stringify(JSON.stringify(s))});` : ""}location.replace(${JSON.stringify(n === "new" || n === "mail" ? "/onboarding" : /^\/[\w/?=:-]*$/.test(u.searchParams.get("to") ?? "") && !u.searchParams.get("to")!.startsWith("//") ? u.searchParams.get("to") : "/")})</script>`);
}

// What this browser keeps: whether the notification worker registers, and how long pages and files stay stored, here and on the live game.
async function stored(): Promise<Response> {
  const rows: string[] = [];
  const look = async (name: string, url: string) => { try { const r = await fetch(url); const t = await r.text(); rows.push(`${name}: ${r.status}, cache-control: ${r.headers.get("cache-control") ?? "none"}`); return t; } catch (e) { rows.push(`${name}: ${e}`); return ""; } };
  for (const [name, at] of [["Live", "https://www.prismchess.app"], ["Copy", `http://127.0.0.1:${PORT}`]]) {
    const html = await look(`${name} page`, at + "/");
    for (const re of [/\/assets\/[\w.-]+\.js/, /\/assets\/[\w.-]+\.css/, /\/assets\/tall-[\w-]+\.webp/]) { const f = re.exec(html)?.[0]; if (f) await look(`${name} ${f}`, at + f); }
    await look(`${name} push-sw.js`, at + "/push-sw.js");
  }
  return page(`<h1>What is stored</h1><pre style="white-space:pre-wrap">${rows.join("\n")}</pre><pre id="w">checking the worker</pre><script>(async()=>{const o=document.getElementById("w");try{const g=await navigator.serviceWorker.register("/push-sw.js",{scope:"/"});await navigator.serviceWorker.ready;const c=await caches.keys();o.textContent="Notification worker: "+(g.active?g.active.state:"starting")+", files it keeps: "+c.length}catch(e){o.textContent="Worker: "+e}})()</script>`);
}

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
    // A feed where the newest thing is days old. It stays that way until the copy restarts, or with ?back=1.
    if (u.pathname === "/quiet") {
      const by = u.searchParams.get("back") ? "- interval '6 days'" : "+ interval '6 days'";
      const [{ quiet }] = await sql`select max(last_activity_at) < now() - interval '2 days' as quiet from public.forum_topics where not is_pinned`;
      if (quiet === !!u.searchParams.get("back")) for (const [t, c] of [["forum_topics", "last_activity_at"], ["forum_topics", "created_at"], ["published_games", "created_at"], ["custom_pieces", "created_at"], ["game_comments", "created_at"]]) await sql.unsafe(`set session_replication_role = replica; update public.${t} set ${c} = ${c} - (interval '0' ${by}); set session_replication_role = origin`);
      return new Response(null, { status: 303, headers: { location: "/players?as=1&to=/discover" } });
    }
    if (u.pathname === "/quiet-for") return new Response(`${Math.round((Date.now() - lastUse) / 1000)} ${lastPath}`);
    lastUse = Date.now(); lastPath = `${u.pathname} ${(req.headers.get("user-agent") ?? "").includes("Mobile") ? "phone" : "computer"}`;
    if (u.pathname === "/levels") return levels(u);
    if (u.pathname === "/start" && !u.searchParams.has("game")) return startAt(u);
    if (u.pathname === "/players") return players(u);
    if (u.pathname === "/dark") return dark(u);
    if (u.pathname === "/hints") return hints(u);
    if (u.pathname === "/phone") return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;background:#999"><iframe src="${(u.searchParams.get("to") ?? "/hints").replace(/[^\w/?=&-]/g, "")}" style="width:${Number(u.searchParams.get("w")) || 360}px;height:${Number(u.searchParams.get("t")) || 740}px;border:0;display:block;margin:10px auto"></iframe>`, { headers: { "content-type": "text/html" } });
    if (u.pathname === "/story") return new Response(Bun.file(new URL("./story.html", import.meta.url)), { headers: { "content-type": "text/html; charset=utf-8" } });
    if (u.pathname === "/yard") return new Response(Bun.file(new URL("./yard.html", import.meta.url)), { headers: { "content-type": "text/html; charset=utf-8" } });
    if (u.pathname === "/king") return new Response(Bun.file(new URL("./king.html", import.meta.url)), { headers: { "content-type": "text/html; charset=utf-8" } });
    if (u.pathname === "/newraid") return page(`<p>One moment…</p><script>localStorage.removeItem("pc:quest:dungeon-raid");localStorage.setItem("pc:quest:dungeon-raid:intro","1");location.replace("/players?as=1&to=/quests/dungeon-raid")</script>`);
    if (u.pathname === "/counts") {
      const rows = await sql`select b.id as name, play_count, like_count, comment_count, rating_count, rating_sum, (select count(*) from public.builtin_likes l where l.builtin_id = b.id)::int likes, (select count(*) from public.game_comments c where c.builtin_id = b.id)::int comments, (select count(*) from public.game_ratings r where r.builtin_id = b.id)::int rated from public.builtin_games b
        union all select g.name, play_count, like_count, comment_count, rating_count, rating_sum, (select count(*) from public.game_likes l where l.game_id = g.id)::int, (select count(*) from public.game_comments c where c.game_id = g.id)::int, (select count(*) from public.game_ratings r where r.game_id = g.id)::int from public.published_games g order by 1`;
      const makers = await sql`select p.username, l.plays, l.points, (select count(*) from public.notifications n where n.user_id = p.id and n.kind = 'made_played')::int told from public.player_levels l join public.profiles p on p.id = l.user_id order by 1`;
      return page(`<h1>Every number</h1><p>On the card, with the real one behind it in brackets. Some made-up games start with large numbers, to see how those look.</p><table cellpadding=4>${rows.map((r: any) => `<tr><td>${r.name}<td>plays ${r.play_count}<td>likes ${r.like_count} (${r.likes})<td>comments ${r.comment_count} (${r.comments})<td>ratings ${r.rating_count} (${r.rated})`).join("")}</table><p>Makers: ${makers.map((m: any) => `${m.username} plays ${m.plays}, points ${m.points}, notices ${m.told}`).join("; ")}</p>`);
    }
    if (u.pathname === "/raid") {
      // As it is on the live game today: no other quest won, no film seen.

      await sql`delete from public.game_ratings where user_id = ${madeUp("1")}`;
      return page(`<p>One moment…</p><script>for(const k of Object.keys(localStorage))if(/^pc:(quest|won:|tale:)/.test(k))localStorage.removeItem(k);localStorage.setItem("pc:quest:dungeon-raid",JSON.stringify({v:2,drawing:"     C     |    sLs    |   .#.#.   |  .s.n.s.  | .#.....#a |....###....| .s....... |  .#...#.  |   .....   |    AWZ    |     D     ",past:${JSON.stringify(RAID)},level:"easy",used:0,left:null,over:false}));localStorage.setItem("pc:quest:dungeon-raid:intro","1");location.replace("/players?as=1&to=/quests/dungeon-raid")</script>`);
    }
    if (u.pathname === "/try" && u.searchParams.get("squares")) return new Response("ok", { headers: { "set-cookie": "squares=1; path=/" } });
    if (u.pathname === "/try" && u.searchParams.get("g") === "editor") return editor();
    if (u.pathname === "/try" && u.searchParams.get("g") === "shaped") return editor(true);
    if (u.pathname === "/try" && u.searchParams.get("g") === "end") return begin({ ...ready.mate, name: "Siege at Dawn", design: { rows: 8, cols: 8, placements: ["wKf6", "wQg3", "wXc4", "wPa2", "bKg8", "bPa7", "bXc6"].map((p) => ({ color: p[0], pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 })), reserves: { w: {}, b: {} }, customPieces: [] }, meta: { ...ready.mate.meta, id: "published:00000000-0000-4000-8000-00000000e001", name: "Siege at Dawn" } });
    if (u.pathname === "/try" && u.searchParams.get("g") === "own") return begin({ ...ready.mate, name: "Dragon Duel", design: { rows: 8, cols: 8, placements: ["wKf6", "wQg3", "wDb1", "bKg8", "bPa7", "bDb8"].map((p) => ({ color: p[0], pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 })), reserves: { w: {}, b: {} }, customPieces: [] }, meta: { ...ready.mate.meta, id: "draft:8x8:6", name: "Dragon Duel" } });
    if (u.pathname === "/try" && Object.hasOwn(ready, u.searchParams.get("g") ?? "")) return begin(ready[u.searchParams.get("g")!]);
    if (u.pathname === "/try") { const n = Number(u.searchParams.get("n")); return n >= 1 && (n <= 7 || n === 9) ? attempt(n) : tries(); }
    if (u.pathname === "/test-mail") return page(`<h1>Reset emails</h1><p>Nothing is sent from the test copy. A reset link for a made-up player shows here instead.</p>${mail.map((m) => `<a class="b" href="${m.link}">Choose a new password<br><small>for ${m.to}</small></a>`).join("") || "<p>None yet.</p>"}<p><a href="/auth?forgot=true">Ask for one</a></p>`);
    if (u.pathname === "/own") return page(`<p>One moment…</p><script>localStorage.removeItem("pc:shareAsks");localStorage.setItem("designer:savedGames",JSON.stringify([{id:"own-1",name:"Alien Invasion",description:"Aliens land on both sides.",design:${safe(ready.alien.design)},createdAt:Date.now()}]));location.replace("/create")</script>`);
    if (u.pathname === "/play-same") return begin({ ...ready["2d"], meta: { ...ready["2d"].meta, setup: { opponent: "same", level: "easy", color: "w", minutes: null, increment: 0 } } as never });
    if (u.pathname.startsWith("/test-covers/")) { const f = Bun.file(new URL(`./covers/${u.pathname.slice(13).replace(/[^\w.-]/g, "")}`, import.meta.url)); return (await f.exists()) ? new Response(f, { headers: { "cache-control": "public, max-age=3600" } }) : no("Not found", 404); }
    if (u.pathname === "/stored") return stored();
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
    // Its own name, so this copy on a home screen isn't mixed up with the real game.
    if (u.pathname === "/manifest.webmanifest") return Response.json({ ...(await Bun.file(new URL("../dist/client/manifest.webmanifest", import.meta.url)).json()), name: "Prism Chess TEST", short_name: "Prism TEST" }, { headers: { "content-type": "application/manifest+json", "cache-control": "no-cache" } });
    if (req.method === "GET" && !u.pathname.includes("..") && /\.\w+$/.test(u.pathname)) {
      const f = Bun.file(new URL("../dist/client" + decodeURIComponent(u.pathname), import.meta.url));
      if (await f.exists()) return new Response(f, { headers: { "cache-control": u.pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300" } });
    }
    const proto = req.headers.get("x-forwarded-proto");
    const r = await app.fetch(proto ? new Request(u.href.replace(/^http:/, `${proto}:`), req) : req, {}, { waitUntil() {}, passThroughOnException() {} });
    const h = new Headers(r.headers); h.set("x-robots-tag", "noindex");
    if (!(h.get("content-type") ?? "").includes("text/html")) return new Response(r.body, { status: r.status, headers: h });
    // /?loading=1 leaves the loading screen up, to look at it.
    if (u.searchParams.has("loading")) return new HTMLRewriter().on('script[type="module"]', { element(el) { el.remove(); } }).on("body", { element(el) { el.append("<style>#pc-loading{animation:none!important}</style>", { html: true }); } }).transform(new Response(r.body, { status: r.status, headers: h }));
    // ?slow=1 plays attack animations about 12 times slower, to look at them. ?slow=0 stops that.
    if (u.searchParams.has("slow")) h.append("set-cookie", `slow=${u.searchParams.get("slow")}; path=/`);
    const slow = u.searchParams.get("slow") ?? (/slow=(\d)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "0");
    if (slow === "1") return new HTMLRewriter().on("body", { element(el) { el.append(BANNER + SLOW, { html: true }); } }).transform(new Response(r.body, { status: r.status, headers: h }));
    const named = (req.headers.get("cookie") ?? "").includes("squares=1");
    return new HTMLRewriter().on("body", { element(el) { el.append(named ? BANNER + SQUARES : BANNER, { html: true }); } }).transform(new Response(r.body, { status: r.status, headers: h }));
  },
  websocket: {
    open(ws) { sockets.add(ws); },
    close(ws) { sockets.delete(ws); },
    message(ws, raw) { hear(ws, String(raw)); },
  },
});
pollChanges();
console.log("test copy ready on", PORT);
