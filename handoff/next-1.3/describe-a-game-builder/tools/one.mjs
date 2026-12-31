import fs from "fs";const P="/home/user/page/";const M={webp:"image/webp",woff2:"font/woff2"};
const u=f=>`data:${M[f.split(".").pop()]};base64,${fs.readFileSync(P+f).toString("base64")}`;
let css=fs.readFileSync(P+"style.css","utf8").replace(/url\(((?:img|fonts)\/[^)]+)\)/g,(_,f)=>`url(${u(f)})`);
const imgs=Object.fromEntries(fs.readdirSync(P+"img").map(f=>["img/"+f,u("img/"+f)]));
let js=["icons","scores","game","screens","app"].map(f=>fs.readFileSync(P+f+".js","utf8")).join("\n");
// The test file swaps picture addresses for the pictures themselves as they're drawn.
const swap=`<script>{const I=${JSON.stringify(imgs)};const d=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");Object.defineProperty(Element.prototype,"innerHTML",{get:d.get,set(v){d.set.call(this,v.replace(/img\\/[\\w-]+\\.webp/g,m=>I[m]))}})}</script>`;
let h=fs.readFileSync(P+"index.html","utf8").replace('<link rel="stylesheet" href="style.css">',()=>`<style>${css}</style>${swap}`).replace(/<script src[\s\S]*<\/script>\n/,()=>`<script>${js}</script>`);
fs.writeFileSync("/home/user/tools/one.txt",h);console.log(h.length);
