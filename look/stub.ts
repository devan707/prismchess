// Stands in for the server, with the real pictures from draw.mjs.
const made = fetch("/made.json").then((r) => r.json());
let left = 100;
const chest = () => ({ daily: left, size: 100, extra: 0, community: 7400, won: [] });
const pay = async (names: string[]) => { await new Promise((r) => setTimeout(r, 1200)); left -= 15; const m = await made; return { ok: true, pictures: names.map((n) => m.pictures[n]), chest: chest() }; };
export const useServerFn = (f: unknown) => f;
export const createServerFn = () => { const f: any = async () => null; for (const k of ["middleware", "inputValidator", "validator", "handler", "server", "client"]) f[k] = () => f; return f; };
export const createMiddleware = createServerFn;
export const createStart = createServerFn;
export const getRequestHeader = () => undefined;
export const getRequest = () => null;
export const openChest = async () => chest();
export const communityChest = async () => 7400;
export const beforeDrawing = async (x: any) => { (window as any).askedAbout = x.data; await new Promise((r) => setTimeout(r, 300)); return /^bob$/i.test(x.data.text) ? (await made).bob : null; };
export const drawPiece = (x: any) => { (window as any).asked = x.data; return pay(["glass1", "glass2"]); };
export const drawBlack = () => pay(["glass2"]);
export const changeDrawing = () => pay(["plain1"]);
export const drawCover = () => pay(["plain1"]);
export const lostDrawing = async () => ({ back: 0, chest: chest() });
export const getAccountUser = async () => ({ id: "1" });
export const isGuestUser = () => false;
export class GuestsOffError extends Error {}
export const ensurePlayer = getAccountUser;
export const supabase = { auth: { getSession: async () => ({ data: { session: { user: { is_anonymous: false } } } }), getUser: async () => ({ data: { user: { id: "1" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
