export const board = (h: any) => {
  const grid = () => { const cand = [...document.querySelectorAll("div.isolate.grid")] as HTMLElement[]; return cand.at(-1)!; };
  const size = () => { const g = grid(); return Math.sqrt(g.querySelectorAll(":scope > div.cursor-pointer").length); };
  const cell = (s: string) => { const g = grid(), n = size(), c = "abcdefghijkl".indexOf(s[0]), r = +s.slice(1) - 1; return g.querySelectorAll(":scope > div.cursor-pointer")[(n - 1 - r) * n + c] as HTMLElement; };
  const click = async (s: string) => { const e = cell(s); await h.act(async () => e.dispatchEvent(new h.w.MouseEvent("click", { bubbles: true, cancelable: true }))); await h.wait(60); };
  const show = () => { const n = Math.round(size()), rows: string[] = []; for (let r = n; r >= 1; r--) rows.push(String(r).padStart(2) + " " + [..."abcdefghijkl".slice(0, n)].map((f) => { const e = cell(f + r); const im = e.querySelector("[class*=prism-piece], img, [role=img]") as any; const t = (e.querySelector("img")?.getAttribute("src") ?? im?.getAttribute("aria-label") ?? "").split("/").at(-1)!.replace(".webp", "").slice(0, 9); const k = e.querySelector("span.z-\\[2\\]") as HTMLElement; const st = k?.getAttribute("style") ?? ""; const pw = e.querySelector("[data-power]")?.getAttribute("data-power"); return (t || ".") + (k ? (/capture/.test(st) ? "x" : /magic/.test(st) ? "+" : "o") : "") + (pw ? "w" + pw : ""); }).map((x) => x.padEnd(12)).join("")); return rows.join("\n"); };
  return { grid, cell, click, show };
};

export const go = async (h: any, b: any, f: string, t: string) => { if (!/[xo+]w?\d* /.test(b.show().replace(/[a-zA-Z_]+_(white|black)/g, "P"))) { await b.click(f); await h.wait(120); } const on = b.show(); await b.click(t); await h.wait(250); const now = b.show(); h.say(`\n${f}-${t}\n` + on + "\n->\n" + now); };
export const name = async (h: any, n: string) => { const i = document.getElementById("piece-name") as any; await h.act(async () => { Object.getOwnPropertyDescriptor(h.w.HTMLInputElement.prototype, "value")!.set!.call(i, n); i.dispatchEvent(new h.w.Event("input", { bubbles: true })); }); await h.wait(); };
