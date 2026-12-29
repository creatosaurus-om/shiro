// packs the game, three.js and the textures into one self-contained page
const fs=require('fs');const r=require('esbuild').buildSync({entryPoints:['site/js/main.js'],bundle:true,minify:true,format:'esm',target:'es2022',write:false,charset:'utf8',alias:{'three/addons':'three/examples/jsm'}});
const js=r.outputFiles[0].text;if(/<\/script|<!--/i.test(js))throw Error('unsafe sequence');
// Files travel as base91 (a tenth smaller than base64) and turn back into base64 the moment somebody asks for one; PACK.$(name) gives the plain bytes, which is much quicker.
const AB=Array.from({length:95},(_,i)=>String.fromCharCode(32+i)).filter(c=>!'"\\<&'.includes(c)).join('');
const b91=b=>{const o=[];let q=0,n=0;for(const x of b){q|=x<<n;n+=8;if(n>13){let v=q&8191;if(v>88){q>>=13;n-=13}else{v=q&16383;q>>=14;n-=14}o.push(AB[v%91]+AB[v/91|0])}}if(n){o.push(AB[q%91]);if(n>7||q>90)o.push(AB[q/91|0])}return o.join('')};
const un=`const AB=${JSON.stringify(AB)},M=new Uint8Array(128);for(let i=0;i<91;i++)M[AB.charCodeAt(i)]=i;
const D=s=>{const o=new Uint8Array(s.length*7/8+2|0);let k=0,q=0,n=0,v=-1;for(let i=0;i<s.length;i++){const c=M[s.charCodeAt(i)];if(v<0)v=c;else{v+=c*91;q|=v<<n;n+=(v&8191)>88?13:14;do{o[k++]=q;q>>=8;n-=8}while(n>7);v=-1}}if(v>=0)o[k++]=q|v<<n;return o.subarray(0,k)},E=o=>{let t='';for(let i=0;i<o.length;i+=32766)t+=btoa(String.fromCharCode.apply(null,o.subarray(i,i+32766)));return t};
window.PACK=(o)=>{const r={},c=new Map(),b=new Map();for(const k in o){const f=o[k];Object.defineProperty(r,k,{enumerable:true,get:()=>{let v=c.get(k);if(v===undefined){v=f[0]+E(D(f[1]));c.set(k,v)}return v}})}Object.defineProperty(r,'$',{value:k=>{if(!r.hasOwnProperty(k))return;let v=b.get(k);if(v===undefined){v=D(o[k][1]);b.set(k,v)}return v}});return r};`;
const W='data:image/webp;base64,',rd=f=>b91(fs.readFileSync(f));
const T={};for(const f of fs.readdirSync('site/tex'))T[f.replace('.webp','')]=[W,rd('site/tex/'+f)];
const Q={};for(const f of fs.readdirSync('site/real'))f.endsWith('.bin')?Q[f]=['',rd('site/real/'+f)]:Q[f.replace('.webp','')]=[W,rd('site/real/'+f)];
const mp=d=>{const o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d))if(/\.mp3$/.test(f))o[f.replace('.mp3','')]=['',rd(d+'/'+f)];return o};const N=mp('site/snd'),V=mp('site/voice');
let h=fs.readFileSync('site/index.html','utf8').replace(/<script type="importmap">.*?<\/script>\n?/s,'').replace(/<link rel="modulepreload"[^>]*>\n?/g,'');
h=h.replace(/url\(font\/([\w.-]+)\)/g,(m,f)=>'url(data:font/woff2;base64,'+fs.readFileSync('site/font/'+f,'base64')+')');
const tag='<script type="module" src="js/main.js"></script>';if(!h.includes(tag))throw Error('tag');
h=h.replace(tag,()=>`<script>{${un}}window.TEX=PACK(${JSON.stringify(T)});window.REAL=PACK(${JSON.stringify(Q)});window.SND=PACK(${JSON.stringify(N)});window.SNDX=${fs.existsSync('site/snd/index.json')?JSON.stringify(JSON.parse(fs.readFileSync('site/snd/index.json','utf8'))):'{}'};window.VOX=PACK(${JSON.stringify(V)})</script>\n<script type="module">${js}</script>`);
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',h);console.log('KB',h.length/1024|0,'outside links:',h.match(/(?:src|href)="[^"]+"/g));
