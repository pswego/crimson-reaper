// every hero with the same weapons and shop: how far bots get, so no hero is the only one worth playing (10h_heroes.js)
// node heroes.js <grades, e.g. 5,10> <sec per hero> [extra js|-] [hero,hero]; env PORT, FIX (45), XP (waves fought with the hero, 125 = level 6), FITW=1 (only weapons that suit the hero), MAXT
const {chromium}=require('playwright');(async()=>{const [,,G,SEC,X,IDS]=process.argv,E=process.env,b=await chromium.launch(),grades=G.split(',').map(Number);
const open=async()=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:'+(E.PORT||8765)+'/index.html');await p.waitForFunction(()=>ready);if(X&&X!=='-')await p.addScriptTag({content:X});return p};
const p0=await open(),ids=IDS?IDS.split(','):await p0.evaluate(()=>CHARS.map(c=>c.id));await p0.close();const R={};let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<ids.length){const id=ids[next++],p=await open();
R[id]=await p.evaluate(([ch,grades,sec,fix,xp,fitw,maxT])=>{simWpn=true;simRun.cont=true;persist=()=>{};const o=[],t0=Date.now();
for(let i=0;Date.now()-t0<sec*1000;i++){const g=grades[i%grades.length];let W=WEAPONS.filter(w=>w.g===g);if(fitw){const F=W.filter(w=>heroFit(ch,w));if(!F.length)continue;W=F}const w=W[(i/grades.length|0)%W.length],m=defSave();m.best.wave=20;m.char=ch;m.chars={reaper:true,[ch]:true};m.heroXp={[ch]:xp};
for(let n=0;n<fix;n++){const u=UPG.filter(u=>!u.free&&(m.up[u.id]||0)<u.max).sort((a,b)=>upPrice(a,m.up[a.id]||0)-upPrice(b,m.up[b.id]||0))[0];if(u)m.up[u.id]=(m.up[u.id]||0)+1}
m.gacha={gems:0,gift:1,owned:{reaper:1,[w.id]:1},got:{reaper:1,[w.id]:1},eq:w.id};let own=0;const pay=gachaPayout;gachaPayout=()=>{const d=run.dmg,t=Object.values(d).reduce((a,b)=>a+b,0);own=(d.hero||0)/t;pay()};const r=simRun(m,maxT);gachaPayout=pay;o.push([g,r.wave,heroFit(ch,w)?1:0,own])}return o},[id,grades,+SEC,+(E.FIX||45),+(E.XP||125),!!E.FITW,+(E.MAXT||2400)]);await p.close()}}));
const st=a=>{if(!a.length)return '      -     ';const m=a.reduce((s,r)=>s+r[1],0)/a.length,sd=Math.sqrt(a.reduce((s,r)=>s+(r[1]-m)**2,0)/a.length);return `${m.toFixed(1)} ±${(sd/Math.sqrt(a.length)).toFixed(1)} n${a.length}`.padEnd(14)};
console.log('hero'.padEnd(13)+grades.map(g=>`grade ${g}: all`.padEnd(15)+'suits'.padEnd(15)+'does not'.padEnd(15)+'own %  ').join(''));
for(const id of ids)console.log(id.padEnd(13)+grades.map(g=>{const a=R[id].filter(r=>r[0]===g);return st(a)+' '+st(a.filter(r=>r[2]))+' '+st(a.filter(r=>!r[2]))+' '+(100*a.reduce((s,r)=>s+r[3],0)/(a.length||1)).toFixed(0).padEnd(7)}).join(''));await b.close()})()
