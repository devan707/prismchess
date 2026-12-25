// A pretend server in this page's memory, so the game's real online code runs.
type Row = { ply: number; move: any };
const listeners = new Map<string, Set<(e: string, p: any) => void>>();
export const server = { moves: new Map<string, Row[]>(), delay: 120, log: [] as string[] };
export const useServerFn = (f: any) => f;
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function submitMove({ data }: any) {
  const wire = JSON.parse(JSON.stringify(data));
  await later(server.delay);
  const rows = server.moves.get(wire.matchId) ?? []; server.moves.set(wire.matchId, rows);
  if (rows.length !== wire.ply) throw new Error("out of step");
  const row = { ply: wire.ply, move: wire.move }; rows.push(row); server.log.push("move " + wire.ply);
  const turn = wire.move.piece.color === "w" ? "b" : "w";
  listeners.get(wire.matchId)?.forEach((l) => { l("match_moves", JSON.parse(JSON.stringify(row))); l("matches", { turn }); });
  return { ok: true };
}
const ok = async (): Promise<any> => ({ ok: true });
export const markFinished = ok, offerDraw = ok, respondDraw = ok, offerRematch = ok, respondRematch = ok, getMatch = ok;
export const saved: any[] = [];
export const savePiece = async ({ data }: any) => { saved.push(data); (window as any).saved = saved; return { id: "x", slug: "x" }; };
export const updatePiece = savePiece, uploadPieceImage = ok, suggestPieceEmoji = async () => ({ ok: true, emoji: "🦖" }), requestPieceAbility = ok;
export const getVariantPlaybook = async (): Promise<any> => { throw new Error("offline"); };
export const submitGameReport = ok, recordVariantPlay = ok, getMyLookPrefs = async () => null, saveMyLookPrefs = ok;
export const supabase: any = {
  auth: { getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }) },
  channel(name: string) {
    const id = name.replace("match:", ""); const hs: [string, any][] = [];
    const l = (t: string, p: any) => hs.forEach(([x, h]) => x === t && h({ new: p }));
    const ch = { id, l, on(_: any, o: any, h: any) { hs.push([o.table, h]); return ch; }, subscribe() { if (!listeners.has(id)) listeners.set(id, new Set()); listeners.get(id)!.add(l); return ch; } };
    return ch;
  },
  removeChannel(ch: any) { listeners.get(ch.id)?.delete(ch.l); },
};
export const uploadArt = async (): Promise<any> => null;
export const removeArt = async (): Promise<any> => null;
export const getMyArt = async (): Promise<any> => null;
export const recordCreationPlays = async (): Promise<any> => null;
