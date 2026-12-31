import { mock, test, expect } from "bun:test";
import { JSDOM } from "/home/user/tools/node_modules/jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='piece-maker-bar'></div><div id='app'></div></body></html>", { url: "https://x.test/", pretendToBeVisual: true });
const w = dom.window as any;
for (const k of ["window","document","navigator","location","localStorage","sessionStorage","HTMLElement","HTMLButtonElement","HTMLInputElement","HTMLTextAreaElement","HTMLIFrameElement","Element","Node","NodeFilter","SVGElement","MutationObserver","Event","MouseEvent","KeyboardEvent","CustomEvent","DocumentFragment","getComputedStyle","requestAnimationFrame","cancelAnimationFrame","DOMRect","history","History","Image","File","Blob","FileReader"]) (globalThis as any)[k] = k === "window" ? w : typeof w[k] === "function" && !/^[A-Z]/.test(k) ? w[k].bind(w) : w[k];
class Obs { observe(){} unobserve(){} disconnect(){} takeRecords(){return []} }
Object.assign(globalThis, { ResizeObserver: Obs, IntersectionObserver: Obs, IS_REACT_ACT_ENVIRONMENT: true, PointerEvent: w.MouseEvent });
Object.assign(w, { ResizeObserver: Obs, IntersectionObserver: Obs, PointerEvent: w.MouseEvent, scrollTo() {}, matchMedia: (q: string) => ({ matches: /max-width|prefers-reduced/.test(q), media: q, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){} }) });
(globalThis as any).matchMedia = w.matchMedia;
w.HTMLElement.prototype.scrollIntoView = function () {};
w.Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {}, finish() {}, onfinish: null, addEventListener() {} });
w.HTMLElement.prototype.setPointerCapture = () => {}; w.HTMLElement.prototype.releasePointerCapture = () => {}; w.HTMLElement.prototype.hasPointerCapture = () => false;
const saved: any[] = [];
import { plugin } from "bun"; import { readFileSync } from "fs";
plugin({ name: "glob", setup(b) {
  b.onLoad({ filter: /prismchess\/src\/.*\.tsx?$/ }, ({ path }) => ({ loader: path.endsWith("x") ? "tsx" : "ts", contents: readFileSync(path, "utf8").replace(/import\.meta\.glob(<[^(]*>)?\(/g, `((g: any): any => (globalThis as any).__glob(${JSON.stringify(path)}, g))(`) }));
  b.onLoad({ filter: /\.(webp|png|svg|mp3|ogg|css|jpg|glb|woff2)(\?.*)?$/ }, ({ path }) => ({ loader: "js", contents: `export default ${JSON.stringify(path.split("/").at(-1))}` }));
} });
import { dirname, relative, resolve } from "path";
(globalThis as any).__glob = (path: string, g: string | string[]) => { const out: any = {}; for (const pat of [g].flat()) { if (pat[0] === "!") continue; const root = pat.startsWith("@/") ? null : pat; if (!root) continue; const up = root.match(/^(\.\.?\/)+/)![0], base = resolve(dirname(path), up); for (const f of new Bun.Glob(root.slice(up.length)).scanSync(base)) out[up + f] = f.endsWith(".json") ? JSON.parse(readFileSync(resolve(base, f), "utf8")) : "/" + relative("/home/claude/devan707/prismchess/src", resolve(base, f)); } return out; };
const rr = await import("@tanstack/react-router"), rs = await import("@tanstack/react-start");
mock.module("@tanstack/react-router", () => ({ ...rr, useNavigate: () => async () => {}, Link: (p: any) => null, createFileRoute: () => (x: any) => x, useRouter: () => ({}), useRouterState: () => ({}), useLocation: () => ({ pathname: "/" }) }));
mock.module("@tanstack/react-start", () => ({ ...rs, useServerFn: (f: any) => f, createServerFn: () => { const c: any = { middleware: () => c, inputValidator: () => c, validator: () => c, handler: () => async () => null }; return c; }, createMiddleware: () => { const c: any = { middleware: () => c, server: () => c, client: () => c, type: () => c }; return c; } }));
const pb = await import("@/lib/piece-builder.functions");
mock.module("@/lib/piece-builder.functions", () => ({ ...pb, savePiece: async ({ data }: any) => { saved.push(data); return { id: "row-1", slug: "x" }; }, updatePiece: async () => ({ id: "row-1" }), requestPieceAbility: async () => null }));
const guest = await import("@/lib/guest").catch(() => ({}));
mock.module("@/lib/guest", () => ({ ...guest, getAccountUser: async () => ({ id: "me" }) }));
const sb = await import("@/integrations/supabase/client"); (sb.supabase.auth as any).getSession = async () => ({ data: { session: { user: { id: "me", is_anonymous: false } } } });
const React = await import("react"); const { act } = React; const { createRoot } = await import("react-dom/client");
const { PieceBuilderForm } = await import("@/components/pieces/PieceBuilderForm");
const errors: string[] = []; const ce = console.error; console.error = (...a: any[]) => { errors.push(a.map(String).join(" ").slice(0, 300)); };
const wait = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const all = () => [...document.querySelectorAll("button")] as HTMLButtonElement[];
const label = (b: Element) => (b.getAttribute("aria-label") ?? b.textContent ?? "").replace(/\s+/g, " ").trim();
async function tap(t: string | RegExp, last = false) {
  const hit = all().filter((b) => !b.disabled && (typeof t === "string" ? label(b) === t : t.test(label(b))));
  const b = last ? hit.at(-1) : hit[0];
  if (!b) throw new Error(`no button ${t}. There are: ${all().map(label).join(" | ").slice(0, 2500)}`);
  await act(async () => { for (const e of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) b.dispatchEvent(new w.MouseEvent(e, { bubbles: true, cancelable: true, button: 0 })); });
  await wait();
}
const text = () => document.body.textContent!.replace(/\s+/g, " ");
let n = 0; let root: any;
async function start(way: string) { if (root) await act(async () => root.unmount()); localStorage.clear(); root = createRoot(document.getElementById("app")!); let out: any;
  await act(async () => { root.render(React.createElement(PieceBuilderForm as any, { way, onSaved: (_: any, d: any) => { out = d; } })); }); await wait(100); return () => out; }
export { tap, text, start, all, label, wait, act, w, saved, errors };
export const say = (...a: any[]) => console.log(...a);
const step = process.env.EYE!;
test("eye", async () => { await (await import(step)).default({ tap, text, start, all, label, wait, act, w, saved, errors, say }); }, 60000);
