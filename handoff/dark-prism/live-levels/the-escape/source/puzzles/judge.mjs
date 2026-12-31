import fs from 'fs';process.env.LIB='1';process.argv[2]='1';const {lively}=await import('./gen.mjs');const [,,,file,secs]=process.argv;const q=JSON.parse(fs.readFileSync(file));
const r=(o,d)=>{const x=lively(q,+secs,o);return `${o.first??'free'}${o.calm?' calm':''} d${o.depth??5} ${x.win}% in ${x.turns} (n${x.N}, lost ${x.lost})`+(o.first?'':` nobody near ${x.quiet} walk ${x.walk} chase ${x.chase} two ${x.two} beaten ${x.beaten}`)};
console.log(file,'|',[r({}),r({depth:3}),r({first:'archer',calm:1}),r({first:'sword',calm:1}),r({first:'archer'}),r({first:'sword'})].join(' | '));
