// weapon damage per second in a live fight, seeded, no drawing: the bot swings into 20 or 40 walking enemies (their health follows the
// grade, the dead come back from outside, overkill is not counted), the same with six skills at Lv3, then one boss.
// The hero cannot be hurt and the owned effect is left out. 'x pow' = against the first scythe / GRADES[].pow, 1 is on target.
// Standing dummies (the tool before 2026-12-28) hid that some weapons lose half their damage once the crowd moves.
// node damage.js [ids, comma separated] [extra js]; env PORT, SEEDS (8)
const {chromium}=require('playwright');const L=require('./lib');(async()=>{const b=await chromium.launch(),port=process.env.PORT||8765,seeds=+process.env.SEEDS||8;
const ps=await Promise.all([0,1,2].map(()=>L.open(b,port)));if(process.argv[3])for(const p of ps)await p.addScriptTag({content:process.argv[3]});
const all=await ps[0].evaluate(()=>WEAPONS.map(w=>[w.id,w.g,GRADES[w.g].pow])),want=(process.argv[2]||'').split(',').filter(Boolean),ids=all.filter(w=>!want.length||w[0]==='reaper'||want.includes(w[0])),out={};
let next=0;await Promise.all(ps.map(async p=>{while(next<ids.length){const id=ids[next++][0];out[id]=await p.evaluate(([id,seeds])=>{simWpn=true;persist=()=>{};const w=WPN_BY[id],pow=GRADES[w.g].pow,r=[],T=20,dt=1/30;
for(const mode of ['crowd','skills','boss']){let sum=0;for(let sd=1;sd<=seeds;sd++){__seed(sd*991);SAVE=defSave();SAVE.gacha={gems:0,gift:1,owned:{reaper:1,[id]:1},eq:id};SIM=true;resetGame();WPN.own=1;state='play';wave=12;enemies=[];boss=null;P.lv=30;
if(mode==='skills')for(const k of ['scythe','bolt','pool','boom','wave','clone'])P.sk[k]={lv:3,evo:false};const cap=mode==='boss'?1:sd&1?20:40;
for(let t=0;t<T;t+=dt){enemies=enemies.filter(e=>!e.gold);let n=enemies.reduce((a,e)=>a+(e.dead?0:1),0);while(n++<cap){const a=Math.random()*6.28,q=Math.random(),e=spawnEnemy(mode==='boss'?'knight':q<.65?'ghoul':q<.88?'bat':'skull',clamp(P.x+Math.cos(a)*420,40,ARENA.w-40),clamp(P.y+Math.sin(a)*300,60,ARENA.h-30));e.hp=e.maxHp=mode==='boss'?1e12:170*pow*rand(.6,1.4);if(mode==='boss')e.bt=BOSS_TIERS[2]}
P.hp=P.maxHp;P.inv=9;P.gauge=0;P.xp=0;pendingLv=0;waveState='fight';toSpawn=5;spawnTimer=9;state='play';botInput(dt);tick(dt);for(const q in pressed)delete pressed[q]}
sum+=Object.values(run.dmg).reduce((a,b)=>a+b,0)/T}r.push(sum/seeds)}return r},[id,seeds])}}));
const c=out.reaper;console.log('weapon         g   crowd +skills    boss   x pow crowd / +skills / boss');for(const [id,g,pow] of ids)console.log(id.padEnd(14),String(g).padStart(2),out[id].map(v=>String(Math.round(v)).padStart(7)).join(' '),'  ',out[id].map((v,i)=>(v/c[i]/pow).toFixed(2)).join('  '));
const errs=ps.flatMap(p=>p.errs);if(errs.length)console.log('ERR',errs);await b.close()})()
