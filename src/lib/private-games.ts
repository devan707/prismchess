import { supabase } from "@/integrations/supabase/client";

// A game with a page of its own that only its maker can see. The row in private_games says
// where its files are and holds the key to them. The database gives that row to its maker and
// to nobody else, and without the key the files are noise.

export interface PrivateGame {
  id: string;
  name: string;
  key: string;
  cover: string | null;
  parts: string[];
}

/** One file, opened: a page, and pictures or sounds it asks for by name. */
interface Part { page?: string; files?: Record<string, string> }

export function readRow(row: { id: string; name: string; key: string; files: unknown }): PrivateGame {
  const f = (row.files ?? {}) as { cover?: unknown; parts?: unknown };
  // Only files of this site.
  const ours = (p: unknown): p is string => typeof p === "string" && /^\/own\/[\w-]+\.bin$/.test(p);
  return { id: row.id, name: row.name, key: row.key, cover: ours(f.cover) ? f.cover : null, parts: Array.isArray(f.parts) ? f.parts.filter(ours) : [] };
}

/** The signed-in player's own private games. Nearly always none. */
export async function myPrivateGames(): Promise<PrivateGame[]> {
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous) return [];
  const { data: rows, error } = await supabase.from("private_games").select("id, name, key, files").order("updated_at", { ascending: false });
  if (error) throw error;
  return rows.map(readRow);
}

/** A locked file: 12 bytes to start from, then the zipped content under AES-GCM. */
export async function unlock(bytes: ArrayBuffer, key: string): Promise<ArrayBuffer> {
  const raw = Uint8Array.from(atob(key), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const zipped = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, k, bytes.slice(12));
  return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function fetchPart(path: string, key: string): Promise<ArrayBuffer> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return unlock(await res.arrayBuffer(), key);
}

/** The cover as an address for an <img>. The caller lets go of it. */
export const coverUrl = async (g: PrivateGame) =>
  g.cover ? URL.createObjectURL(new Blob([await fetchPart(g.cover, g.key)], { type: "image/webp" })) : null;

// Inside a <script>, "</script>" would end it.
const inScript = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");

/** The whole page, with its files and what it kept last time put in front. */
export function assemble(parts: Part[], kept: Record<string, string>): string {
  const page = parts.map((p) => p.page).find(Boolean);
  if (!page) throw new Error("no page");
  const files = Object.assign({}, ...parts.map((p) => p.files ?? {}));
  const front = `<script>window.__files=${inScript(files)};window.__kept=${inScript(kept)}</script>`;
  return page.replace(/<head>/i, (h) => h + front);
}

export async function openPrivateGame(g: PrivateGame): Promise<string> {
  const text = new TextDecoder();
  const parts = await Promise.all(g.parts.map(async (p) => JSON.parse(text.decode(await fetchPart(p, g.key))) as Part));
  return assemble(parts, keptBy(g.id));
}

// The page runs closed off from the site, so it hands over what it wants to keep.
const KEPT = (id: string) => `pc:own:${id}`;

export function keptBy(id: string): Record<string, string> {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT(id)) ?? "{}");
    return k && typeof k === "object" && !Array.isArray(k) ? k : {};
  } catch {
    return {};
  }
}

export function keep(id: string, kept: unknown) {
  if (!kept || typeof kept !== "object") return;
  try {
    const text = JSON.stringify(kept);
    if (text.length < 200_000) localStorage.setItem(KEPT(id), text);
  } catch { /* private mode */ }
}
