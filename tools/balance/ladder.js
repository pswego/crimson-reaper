// one row per grade as the summon pacing hands them out: that grade in hand at that run number, every lower grade owned with the copies
// 300 pulls a run in the beginning and over 1,500 at the end give (the owned effect), and the shop as far as the blood of that many runs goes.
// node ladder.js [seconds a page (45)] [grades, e.g. 3-7 or 4,10] [extra js]; env PORT, PAGES (3), OUT=<file> (one JSON line per run),
// FIX=<purchases>: every grade with the same shop and nothing else owned
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const [,,SEC='45',GR='0-14',X='']=process.argv,E=process.env;
// [run, grade, shop purchases by then]
const PACE=E.FIX?[...Array(15).keys()].map(g=>[g,g,+E.FIX]):[[1,1,0],[2,3,13],[3,4,27],[4,5,36],[5,6,43],[7,7,54],[9,8,63],[12,9,75],[15,10,85],[17,11,92],[19,12,96],[20,13,96],[22,14,96]];
const want=GR.includes('-')?(([a,z])=>PACE.filter(p=>p[1]>=a&&p[1]<=z))(GR.split('-').map(Number)):PACE.filter(p=>GR.split(',').map(Number).includes(p[1]));
const R=await Promise.all([...Array(+E.PAGES||3).keys()].map(async k=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:'+(E.PORT||8765)+'/index.html');await p.waitForFunction(()=>ready);if(X)await p.addScriptTag({content:X});
return p.evaluate(([PACE,want,sec,k,fix])=>{simWpn=true;simRun.cont=true;persist=()=>{};const gOf=r=>PACE.filter(p=>p[0]<=r).at(-1)[1],o=[],t0=Date.now();
const got=(run,best)=>{const c=GRADES.map(()=>0);for(let n=0;n<run*(300+22*run);n+=40){let r1=1;while(r1<run&&r1*(300+22*r1)<=n)r1++;const R=ratesAt(sumLv(n)),g1=gOf(r1);R.forEach((v,g)=>{c[Math.min(g,g1)]+=v*.4})}const r={};WEAPONS.forEach(w=>{if(w.g<=best)r[w.id]=Math.max(1,Math.round(c[w.g]/WEAPONS.filter(x=>x.g===w.g).length))});return r};
for(let i=k*5;Date.now()-t0<sec*1000;i++){const [run,g,buy]=want[i%want.length],m=defSave(),W=WEAPONS.filter(w=>w.g===g),id=W[(i/want.length|0)%W.length].id;m.best.wave=20;
for(let n=0;n<(fix||buy);n++){const u=UPG.filter(u=>!u.free&&(m.up[u.id]||0)<u.max).sort((a,b)=>upPrice(a,m.up[a.id]||0)-upPrice(b,m.up[b.id]||0))[0];if(u)m.up[u.id]=(m.up[u.id]||0)+1}
const G=fix?{reaper:1,[id]:1}:got(run,g);m.gacha={gems:0,gift:1,owned:{...G},got:G,eq:id};
// the knacks of the ledger by then (campaign.js prints the run each one comes in)
if(typeof KNACK!=='undefined'){const at={ghoul:3,bat:5,skull:5,batX:6,ghoulC:7,gold:8,brute:9,elite:9};for(const k in at)if(run>=at[k])m.totals[tKey(k)]=KNACK[k].n}const keep=SAVE;SAVE=m;const own=ownAll();SAVE=keep;
const r=simRun(m,3600),w=r.waves,L=w.slice(-6);o.push({g,run,id,own,w:r.wave,t:r.t/60,win:r.win,fb:r.fbT,b:r.blood,late:L.length>1?(L.at(-1)[1]-L[0][1])/(L.length-1):0,last:r.t-w.at(-1)[1]})}return o},[PACE,want,+SEC,k,+E.FIX||0])}));
const A=R.flat(),avg=(a,f)=>a.reduce((s,x)=>s+f(x),0)/a.length,q=(a,f,k)=>a.map(f).sort((x,y)=>x-y)[Math.floor((a.length-1)*k)];
if(E.OUT)require('fs').appendFileSync(E.OUT,A.map(r=>JSON.stringify(r)+'\n').join(''));
console.log('grade       run   n   owned%  wave  ±   p10-90   win%   min  p90   s/wave (last 5)  s last  blood');
for(const [run,g] of want){const a=A.filter(r=>r.g===g);if(!a.length)continue;const m=avg(a,r=>r.w),sd=Math.sqrt(avg(a,r=>(r.w-m)**2)/a.length);
console.log(String(g).padStart(2),String(run).padStart(12),String(a.length).padStart(4),avg(a,r=>r.own).toFixed(0).padStart(7),m.toFixed(1).padStart(7),sd.toFixed(1),(q(a,r=>r.w,.1)+'-'+q(a,r=>r.w,.9)).padStart(8),String(Math.round(100*avg(a,r=>r.win?1:0))).padStart(6),avg(a,r=>r.t).toFixed(1).padStart(6),q(a,r=>r.t,.9).toFixed(0).padStart(4),avg(a,r=>r.late).toFixed(0).padStart(12),avg(a,r=>r.last).toFixed(0).padStart(12),avg(a,r=>r.b).toFixed(0).padStart(8));
const ids=[...new Set(a.map(r=>r.id))];if(ids.length>1)console.log('              '+ids.map(id=>{const z=a.filter(r=>r.id===id);return id+' '+avg(z,r=>r.w).toFixed(1)+' (n'+z.length+')'}).join(', '))}
await b.close()})()
