// how far a run goes with a set of skills already evolved in hand: is one lucky card enough to break the game (it must not be), and
// does the whole set together break it (it should: user's rule of 2026-12-29). Four pages at once, each set gets SEC seconds of one.
// node sets.js <grades, e.g. 8,14> <sec per set> [extra js|-] <name=skill,skill> ...; env PORT, FIX (shop purchases, 45), MAXT (run length in s, 2400), LV (5), EVO (1), CH (character id)
const {chromium}=require('playwright');(async()=>{const [,,G,SEC,X,...SETS]=process.argv,E=process.env,b=await chromium.launch();
const grades=G.split(',').map(Number),jobs=SETS.map(s=>{const [n,i]=s.split('=');return {n,ids:(i||'').split(',').filter(Boolean)}}),out=[];let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++],p=await b.newPage();p.on('pageerror',e=>console.log('ERR',j.n,e.message));
await p.goto('http://localhost:'+(E.PORT||8765)+'/index.html');await p.waitForFunction(()=>ready);if(X&&X!=='-')await p.addScriptTag({content:X});
j.r=await p.evaluate(([ids,grades,sec,fix,maxT,lv,evo,ch])=>{simWpn=true;simRun.cont=true;persist=()=>{};let top=0;const pd=pushDmgNum,rg=resetGame;pushDmgNum=(e,d,...a)=>{if(d>top)top=d;pd(e,d,...a)};
resetGame=function(){rg();for(const id of ids){P.sk[id]={lv,evo:!!evo};if(!P.skOrder.includes(id))P.skOrder.push(id)}};const o=[],t0=Date.now();
for(let i=0;Date.now()-t0<sec*1000;i++){const g=grades[i%grades.length],W=WEAPONS.filter(w=>w.g===g),id=W[(i/grades.length|0)%W.length].id,m=defSave();m.best.wave=20;if(ch){m.char=ch;if(m.chars)m.chars[ch]=1}
for(let n=0;n<fix;n++){const u=UPG.filter(u=>!u.free&&(m.up[u.id]||0)<u.max).sort((a,b)=>upPrice(a,m.up[a.id]||0)-upPrice(b,m.up[b.id]||0))[0];if(u)m.up[u.id]=(m.up[u.id]||0)+1}
m.gacha={gems:0,gift:1,owned:{reaper:1,[id]:1},got:{reaper:1,[id]:1},eq:id};top=0;const r=simRun(m,maxT);o.push([g,r.wave,r.t/60,top])}return o},[j.ids,grades,+SEC,+(E.FIX||45),+(E.MAXT||2400),+(E.LV||5),+(E.EVO||1),E.CH||'']);await p.close()}}));
const big=v=>v>=1e16?(v/1e16).toFixed(1)+'경':v>=1e12?(v/1e12).toFixed(1)+'조':v>=1e8?(v/1e8).toFixed(1)+'억':v>=1e4?(v/1e4).toFixed(1)+'만':String(v);
console.log('set'.padEnd(12)+grades.map(g=>`grade ${g}: wave (sd) n min, median biggest hit`.padEnd(50)).join(''));
for(const j of jobs)console.log(j.n.padEnd(12)+grades.map(g=>{const a=j.r.filter(r=>r[0]===g);if(!a.length)return '-'.padEnd(50);const m=a.reduce((s,r)=>s+r[1],0)/a.length,sd=Math.sqrt(a.reduce((s,r)=>s+(r[1]-m)**2,0)/a.length),t=a.map(r=>r[3]).sort((x,y)=>x-y)[a.length>>1];
return `${m.toFixed(1)} (${sd.toFixed(1)}) n${a.length} ${(a.reduce((s,r)=>s+r[2],0)/a.length).toFixed(1)}min, ${big(t)}`.padEnd(50)}).join(''));await b.close()})()
