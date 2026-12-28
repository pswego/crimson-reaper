// what one skill adds: damage per second of the first scythe with that skill alone, minus the scythe with none, in the crowd and
// boss scenes of damage.js (the crowd at 90 health: the bare scythe has to kill, or corpse explosions and pools never start). Then sets of skills together against the sum of their parts (x sum above 1 = they feed each other).
// node skills.js [extra js]; env PORT, SEEDS (6), HP (90), WITH="scythe+bolt+wave" (skills at Lv5 that are always there), SETS="wound+spat,wound+spat+brand", LV (which columns, e.g. 5)
const {chromium}=require('playwright');const L=require('./lib');(async()=>{const b=await chromium.launch(),E=process.env,seeds=+E.SEEDS||6;
const ps=await Promise.all([0,1,2].map(()=>L.open(b,E.PORT||8765)));if(process.argv[2])for(const p of ps)await p.addScriptTag({content:process.argv[2]});
const ids=await ps[0].evaluate(()=>SKILLS.map(s=>s.id)),sets=(E.SETS||'wound+spat,spat+brand,wound+brand,wound+spat+brand').split(','),LV=(E.LV||'1,3,5,6').split(',').map(Number);
const jobs=[['',0],...ids.flatMap(i=>LV.map(l=>[i,l])),...sets.flatMap(s=>LV.map(l=>[s,l]))],out={};let next=0;
await Promise.all(ps.map(async p=>{while(next<jobs.length){const [set,lv]=jobs[next++];out[set+lv]=await p.evaluate(([set,lv,seeds,HP,base])=>{persist=()=>{};const r=[],T=15,dt=1/30;
for(const mode of ['crowd','boss']){let sum=0;for(let sd=1;sd<=seeds;sd++){__seed(sd*991);SAVE=defSave();SIM=true;resetGame();state='play';wave=12;enemies=[];boss=null;P.lv=30;for(const k of set?set.split('+'):[])P.sk[k]={lv:Math.min(5,lv),evo:lv>5};for(const k of base)P.sk[k]={lv:5,evo:false};
const cap=mode==='boss'?1:sd&1?20:40;for(let t=0;t<T;t+=dt){enemies=enemies.filter(e=>!e.gold);let n=enemies.reduce((a,e)=>a+(e.dead?0:1),0);while(n++<cap){const a=Math.random()*6.28,q=Math.random(),e=spawnEnemy(mode==='boss'?'knight':q<.65?'ghoul':q<.88?'bat':'skull',clamp(P.x+Math.cos(a)*420,40,ARENA.w-40),clamp(P.y+Math.sin(a)*300,60,ARENA.h-20));e.spawnT=0;e.hp=e.maxHp=mode==='boss'?1e9:HP}
P.hp=P.maxHp;P.inv=9;P.gauge=0;P.xp=0;pendingLv=0;waveState='fight';toSpawn=5;spawnTimer=9;state='play';botInput(dt);tick(dt);for(const q in pressed)delete pressed[q]}
sum+=Object.values(run.dmg).reduce((a,b)=>a+b,0)/T}r.push(sum/seeds)}return r},[set,lv,seeds,+E.HP||90,(E.WITH||'').split('+').filter(Boolean)])}}));
const z=out['0'],f=v=>String(Math.round(v)).padStart(6);console.log('none: crowd',f(z[0]),' boss',f(z[1]),'\nadds'.padEnd(20),LV.map(l=>(l>5?'evo':'Lv'+l)+' crowd/boss').map(s=>s.padStart(16)).join(''));
for(const i of [...ids.filter(i=>!(E.WITH||'').split('+').includes(i)),...sets])console.log(i.padEnd(18),LV.map(l=>(f(out[i+l][0]-z[0])+' /'+f(out[i+l][1]-z[1])).padStart(16)).join(''),i.includes('+')?'  x sum '+LV.map(l=>[0,1].map(m=>((out[i+l][m]-z[m])/i.split('+').reduce((a,q)=>a+out[q+l][m]-z[m],0)).toFixed(2)).join('/')).join('  '):'');
const errs=ps.flatMap(p=>p.errs);if(errs.length)console.log('ERR',errs);await b.close()})()
