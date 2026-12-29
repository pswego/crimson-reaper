// standing in (game/src/10n_duty.js): how often the bot finishes a day, by hero and by weekday, with the shop of about the first win.
// It should be done more often than not, and no weekday or hero far off the others. node duty.js [seconds a page (90)] [shop ranks (30)] ; env PORT, PAGES (3)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),E=process.env,sec=+process.argv[2]||90,sh=+process.argv[3]||30;
const R=(await Promise.all([...Array(+E.PAGES||3).keys()].map(async k=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:'+(E.PORT||8765)+'/index.html');await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
return p.evaluate(([sec,k,sh])=>{simWpn=true;persist=()=>{};const o=[],t0=Date.now();
for(let i=k*70;Date.now()-t0<sec*1000;i++){const m=defSave();m.best.wave=20;m.totals.wins=1;for(let n=0;n<sh;n++){const u=UPG.filter(u=>!u.free&&(m.up[u.id]||0)<u.max).sort((a,b)=>upPrice(a,m.up[a.id]||0)-upPrice(b,m.up[b.id]||0))[0];if(!u)break;m.up[u.id]=(m.up[u.id]||0)+1}
duty=dutyOf(i);const r=simRun(m,1500);o.push({h:duty.hero,w:duty.wpn,d:duty.rule.name,e:duty.end,v:r.wave,ok:r.win,t:r.t})}duty=null;return o},[sec,k,sh])}))).flat();
const say=(k,l)=>{for(const c of [...new Set(R.map(r=>r[k]))]){const a=R.filter(r=>r[k]===c);l.push([c,a.length,a.filter(r=>r.ok).length/a.length,a.reduce((s,r)=>s+r.v/r.e,0)/a.length])}l.sort((x,y)=>x[2]-y[2]);for(const [c,n,w,v] of l)console.log(`  ${c}`.padEnd(16),`n ${n}`.padEnd(7),`done ${Math.round(w*100)}%`.padEnd(11),`way ${Math.round(v*100)}%`)};
const W=R.filter(r=>r.ok);console.log(`all: n ${R.length}, done ${Math.round(W.length/R.length*100)}%, ${Math.round(W.reduce((s,r)=>s+r.t,0)/W.length/60*10)/10} min`);console.log('weekday');say('d',[]);console.log('hero');say('h',[]);console.log('weapon');say('w',[]);
await b.close()})()
