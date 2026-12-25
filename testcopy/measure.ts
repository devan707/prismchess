// Test copy only. Times how the game opens, before and after the loading screen change, on a
// made-up slow phone connection. /measure runs it, and shows a table.
import { gzipSync } from "bun";

const COOKIE = (req: Request, k: string) => new RegExp(`(?:^|; )${k}=([\\w-]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? "";
/** [bytes a millisecond, wait before the first byte in ms] */
const NETS: Record<string, [number, number]> = { slow: [200, 150], fast: [1125, 60], wifi: [5000, 25] };
export const which = (req: Request) => (COOKIE(req, "m-ver") === "before" ? "before" : "after");
export const measuring = (req: Request) => COOKIE(req, "m-ver") !== "";

let busy = 0;
/** Sends an answer at the chosen speed. Everything shares one line, as on a phone. */
export async function paced(req: Request, res: Response): Promise<Response> {
  const net = NETS[COOKIE(req, "m-net")];
  const h = new Headers(res.headers);
  const cold = COOKIE(req, "m-cold") === "1";
  if (cold) { h.set("cache-control", "no-store"); h.delete("etag"); h.delete("last-modified"); }
  let body = new Uint8Array(await res.arrayBuffer());
  if (/text|javascript|json|css/.test(h.get("content-type") ?? "")) { body = gzipSync(body, { level: 6 }); h.set("content-encoding", "gzip"); }
  h.delete("content-length");
  if (!net) return new Response(body, { status: res.status, headers: h });
  const [rate, wait] = net, begin = Date.now() + wait;
  let at = 0;
  return new Response(new ReadableStream({
    async pull(c) {
      if (at === 0) await Bun.sleep(Math.max(0, begin - Date.now()));
      const part = body.subarray(at, at + 8192); at += part.length;
      busy = Math.max(busy, Date.now()) + part.length / rate;
      const pause = busy - Date.now(); if (pause > 1) await Bun.sleep(pause);
      c.enqueue(part); if (at >= body.length) c.close();
    },
  }, { highWaterMark: 0 }), { status: res.status, headers: h });
}

/** Goes first in the page and watches it, frame by frame. */
export const WATCH = `<script>(()=>{const m={};let f=0;const look=(t)=>{const h=document.documentElement,b=document.getElementById("pc-loading");
if(b){const i=b.querySelector(".pc-art img")||b.querySelector("picture img");const s=getComputedStyle(b);
if(!m.box)m.box=t;const sharp=b.querySelector(".pc-art")?h.hasAttribute("data-pc-art"):!!i&&i.complete&&i.naturalWidth>0;
if(sharp&&!m.art&&s.visibility==="visible")m.art=t;
if(h.hasAttribute("data-app-ready")&&!m.hide)m.hide=t;
if(s.visibility==="hidden"&&!m.gone){m.gone=t;m.styled=getComputedStyle(document.body).fontFamily.includes("Inter")}}
const o=window.__pcOpening;if(o)m.o=o;
if(m.gone&&++f>12){const n=performance.getEntriesByType("navigation")[0],p=performance.getEntriesByType("paint").find(x=>x.name==="first-paint"),r=performance.getEntriesByType("resource");
m.answer=n.responseStart;m.paint=p?p.startTime:0;m.art=m.art||0;const css=r.find(x=>/styles-.*css/.test(x.name));m.css=css?css.responseEnd:0;
const a=r.find(x=>/\\/(tall|wide)[-.]/.test(x.name));m.file=a?a.responseEnd:0;m.fileFromPhone=a?a.transferSize===0:null;m.live=window.__pcReady||0;
parent.postMessage({pc:m},"*");return}requestAnimationFrame(look)};requestAnimationFrame(look);
new MutationObserver(()=>{}).observe(document,{childList:true})})()</script>`;

/** /measure?net=slow,fast&n=3 */
export const measurePage = () => new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Measuring</title>
<style>body{font:14px system-ui;background:#111;color:#eee;margin:8px}td,th{padding:2px 10px;text-align:right;border-bottom:1px solid #333}iframe{border:1px solid #555;background:#000}</style>
<table><thead><tr><th>run<th>server answer<th>styles in<th>first paint<th>sharp picture<th>starts to go<th>gone<th>picture up for<th>picture kept</tr></thead><tbody id="t"></tbody></table><iframe id="f" width="412" height="780"></iframe>
<script>(async()=>{const q=new URLSearchParams(location.search),n=+(q.get("n")||3),nets=(q.get("net")||"slow,fast,wifi").split(","),f=document.getElementById("f"),t=document.getElementById("t"),all={};
const set=(k,v)=>document.cookie=k+"="+v+";path=/";
const go=(kind)=>new Promise(async(done)=>{f.src="about:blank";await new Promise(r=>setTimeout(r,250));if(kind!=="refresh")sessionStorage.removeItem("pc:last-here");if(kind==="first visit")await fetch("/measure/clear");
const stop=setTimeout(()=>end(null),20000),end=(d)=>{clearTimeout(stop);removeEventListener("message",on);done(d)},on=(e)=>{if(e.data&&e.data.pc)end(e.data.pc)};addEventListener("message",on);f.src="/"});
const mid=(a)=>a.sort((x,y)=>x-y)[a.length>>1];
for(const net of nets)for(const kind of (q.get("kind")||"first visit,again,refresh").split(","))for(const ver of ["before","after"]){set("m-ver",ver);set("m-net",net);const cold=kind==="first visit"?"1":"0";set("m-cold",cold);
const runs=[];if(cold==="0")await go(kind);for(let i=0;i<n;i++){const d=await go(kind);if(d)runs.push(d)}
const g=(k)=>Math.round(mid(runs.map(r=>k(r)||0)));const row=document.createElement("tr");
row.innerHTML="<td>"+[net,kind,ver,runs.length].join(" ")+[r=>r.answer,r=>r.css,r=>r.paint,r=>r.art,r=>r.hide,r=>r.gone,r=>r.art&&r.hide?Math.max(0,r.hide-r.art):0].map(k=>"<td>"+g(k)).join("")+"<td>"+(runs[0]&&runs[0].fileFromPhone)+(runs.every(r=>r.styled)?"":" UNSTYLED");t.append(row)}
for(const k of ["m-ver","m-net","m-cold"])document.cookie=k+"=;path=/;max-age=0";f.remove();document.title="Measured"})()</script>`, { headers: { "content-type": "text/html; charset=utf-8" } });
