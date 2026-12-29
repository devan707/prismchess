// Stands in for the server, with the real pictures from draw.mjs. What it says no to is set with window.no.
const made = fetch("/made.json").then((r) => r.json()), w = window as any;
let left = w.left = Number(new URLSearchParams(location.search).get("left") ?? 100), n = 0;
const chest = () => ({ daily: left, size: 100, extra: 0, community: 7400, won: [] });
const mark = (url: string, is?: string) => url.replace(";base64,", `${is ? `;is=${is}` : ""};seal=s${++n};base64,`);
const pay = async (x: any, names: string[], is?: string) => {
  w.asked = { ...x.data, picture: x.data.picture?.slice(0, 60), white: x.data.white?.slice(0, 60) };
  await new Promise((r) => setTimeout(r, 500));
  const no = w.no; w.no = null;
  if (no === "lost") throw new Error("gone");
  if (x.data.again && no) return { ok: false, chest: null, ...no };
  if (!x.data.again) left -= 15;
  const m = await made;
  return { ok: true, pictures: names.map((k) => mark(m[k], is)), ...(x.data.again ? {} : { redraw: true }), chest: x.data.again ? null : chest() };
};
export const useServerFn = (f: unknown) => f;
export const createServerFn = () => { const f: any = async () => null; for (const k of ["middleware", "inputValidator", "handler"]) f[k] = () => f; return f; };
export const createMiddleware = createServerFn;
export const openChest = async () => chest();
export const communityChest = async () => 7400;
export const beforeDrawing = async () => null;
export const drawPiece = (x: any) => pay(x, x.data.again ? ["dragon-again", "dragon1"] : ["dragon1", "dragon2"], x.data.colors === "sides" ? "white" : undefined);
export const drawBlack = (x: any) => pay(x, [x.data.again ? "dragon1" : "dragon2"], "black").then((r: any) => ({ ...r, pictures: r.pictures?.map((u: string) => u.replace(";is=black", `;is=black;of=${/;seal=(\w+)/.exec(x.data.white)![1]}`)) }));
export const changeDrawing = (x: any) => pay(x, [x.data.again ? "dragon1" : "dragon-again"]);
export const drawCover = (x: any) => pay(x, [x.data.again ? "cover-again" : x.data.text ? "cover-wish" : "cover-plain"]);
export const lostDrawing = async (x: any) => { w.lost = x.data; return x.data.free ? { back: 0, free: true, chest: null } : { back: 15, chest: chest() }; };
export const getAccountUser = async () => ({ id: "1" });
export const isGuestUser = () => false;
export const ensurePlayer = getAccountUser;
export const getMyArt = async () => null;
export const removeArt = async () => ({ ok: true });
export const uploadArt = async ({ data }: { data: FormData }) => { const f = data.get("file") as File; (window as any).sent = { drawn: data.get("drawn"), kind: data.get("kind"), type: f.type, size: f.size }; return { url: URL.createObjectURL(f), status: "approved", why: null, again: null }; };
export const askSecondLook = async () => ({ ok: true });
export const getTurnedDown = async () => null;
export const supabase = { auth: { getSession: async () => ({ data: { session: { user: { is_anonymous: false } } } }), getUser: async () => ({ data: { user: { id: "1" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };

export const giving = async () => null, getStanding = async () => null, builtinCounts = async () => ({}), likePost = async () => null, mySocial = async () => null, readPost = async () => null;
