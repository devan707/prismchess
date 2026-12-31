import {Window} from "happy-dom";import fs from "fs";import {createCanvas,loadImage} from "@napi-rs/canvas";import sharp from "sharp";
const w=new Window({url:"https://x.test/",settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});const D=w.document;
D.write(fs.readFileSync("page/index.html","utf8").replace(/<script src.*?<\/script>/g,""));
const pics={};for(const f of fs.readdirSync("page/img"))if(/^[KQRBNP][wb]|stone/.test(f))pics["img/"+f]=await loadImage(await sharp("page/img/"+f).png().toBuffer());
const real=createCanvas(960,320),c=D.getElementById("board");c.getContext=()=>real.getContext("2d");c.getBoundingClientRect=()=>({left:0,width:390});
Object.defineProperty(c,"width",{value:960});Object.defineProperty(c,"height",{value:320});
const oc=D.createElement.bind(D);const fake={getElementById:i=>D.getElementById(i),querySelectorAll:q=>D.querySelectorAll(q),createElement:n=>n==="canvas"?createCanvas(1,1):oc(n)};
let bad=0;function Img(){const o={set src(v){if(!pics[v]){bad++;return}const im=pics[v];im.__proto__=im.__proto__;setTimeout(()=>o._ok(im))}};Object.defineProperty(o,"onload",{set(f){o._ok=()=>f()}});o.__v=null;return o}
// Image objects must be drawable: hand back the loaded picture itself
function Image2(){let ok;const p=new Proxy({}, {set(_,k,v){if(k==="onload")ok=v;if(k==="src"){p.__i=pics[v];if(!pics[v])bad++}return true}});return p}
const code=fs.readFileSync("page/paint.js","utf8")+fs.readFileSync("page/demo.js","utf8").replace("i.onload = () => ok(pics[n] = i); i.onerror = no; i.src = `img/${n}.webp`;","const g=PICS[`img/${n}.webp`]; g?ok(pics[n]=g):no();").replace("const i = new Image();","");
new Function("document","PICS",code)(fake,pics);await new Promise(r=>setTimeout(r,100));
const $=i=>D.getElementById(i),snap=n=>fs.writeFileSync("out/d"+n+".png",real.toBuffer("image/png")),st=()=>["color","outline","glow","size"].map(k=>$(k).value+" "+$(k+"-is").textContent).join(" | ")+" "+$("one").textContent+" pressed:"+[...D.querySelectorAll("#ready button")].filter(b=>b.getAttribute("aria-pressed")==="true").map(b=>b.textContent)+" undo:"+!$("undo").disabled;
snap(1);console.log(st(),"status",$("status").textContent);
const ev=(e,t,x={})=>e.dispatchEvent(Object.assign(new w.Event(t,{bubbles:true}),x));
const T0=performance.now();D.querySelectorAll("#ready button")[3].click();console.log("draw ms",(performance.now()-T0).toFixed());console.log(st());
ev($("board"),"click",{clientX:30});console.log(st());D.querySelectorAll("#ready button")[1].click();$("glow").value=100;ev($("glow"),"input");$("glow").value=90;ev($("glow"),"input");ev($("glow"),"change");$("size").value=100;ev($("size"),"input");ev($("size"),"change");console.log(st());snap(2);
$("undo").click();$("undo").click();console.log("2 undos",st());$("undo").click();$("undo").click();console.log("all",st());snap(3);$("all").click();D.querySelectorAll("#ready button")[0].click();console.log(st());snap(4);
for(const a of D.querySelectorAll("nav a"))if(!D.getElementById(a.getAttribute("href").slice(1)))console.log("dead",a.outerHTML);
for(const i of D.querySelectorAll("img"))if(!fs.existsSync("page/"+i.getAttribute("src")))console.log("missing",i.outerHTML);process.exit(0);
