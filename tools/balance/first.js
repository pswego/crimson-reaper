// pulls from an empty save to the first weapon of each grade, straight at the altar (no runs): node first.js [cfg.js]. Env: NP players (24), PORT
const {chromium}=require('playwright');const fs=require('fs');const cfg=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):'';
(async()=>{const b=await chromium.launch();const per=Math.ceil((+process.env.NP||24)/3);
const rs=await Promise.all([1,2,3].map(async()=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(`http://localhost:${process.env.PORT||8765}/index.html`);await p.waitForFunction(()=>ready);
await p.addScriptTag({content:cfg+';for(const k in rateMemo)delete rateMemo[k];LV_PULLS.length=1;for(const n of LV_STEP)LV_PULLS.push(LV_PULLS.at(-1)+n);'});
return p.evaluate(per=>{persist=()=>{};const out=[];for(let i=0;i<per;i++){SAVE=defSave();SAVE.gacha={gems:0,gift:1};const s=gachaSave(),f=Array(15).fill(0),lv=Array(15).fill(0);
while(s.pulls<200000&&!f[14]){doPulls(110);fuseAll();const b=bestOwned();for(let g=0;g<=b;g++)if(!f[g]){f[g]=s.pulls;lv[g]=myLv()}}out.push({f,lv})}
return {out,names:GRADES.map(g=>g.id),top:LV_PULLS.at(-1)}},per)}));
const A=rs.flatMap(r=>r.out),q=(a,k)=>{a=[...a].sort((x,y)=>x-y);return a[Math.floor((a.length-1)*k)]};
console.log('pulls to level 50:',rs[0].top);console.log('grade       pulls to first p10/p50/p90      level p50');
rs[0].names.forEach((n,g)=>{if(g>2){const a=A.map(r=>r.f[g]||1e9);console.log(n.padEnd(11),[.1,.5,.9].map(k=>{const v=q(a,k);return String(v>=1e9?'-':v).padStart(7)}).join(''),String(q(A.map(r=>r.lv[g]),.5)).padStart(8))}});await b.close()})()
