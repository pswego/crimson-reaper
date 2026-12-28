// deterministic weapon damage: 14 dummies around, and one boss-size dummy; 15 s of game time, no drawing
const {chromium}=require('playwright');const L=require('./lib');(async()=>{const b=await chromium.launch();
const ps=await Promise.all([0,1,2,3].map(()=>L.open(b,8765)));const ids=await ps[0].evaluate(()=>WEAPONS.map(w=>w.id));const out={};
await Promise.all(ps.map(async(p,k)=>{for(let i=k;i<ids.length;i+=4){out[ids[i]]=await p.evaluate(id=>{gachaSave().owned={reaper:1,[id]:1};SAVE.gacha.eq=id;const r=[];
for(const n of [14,1]){let sum=0;for(const sd of [1,2]){__seed(sd*991);resetGame();state='play';waveState='x';toSpawn=0;P.crit=0;const mk=()=>{enemies=enemies.filter(e=>!e.dead);while(enemies.length<n){const a=Math.random()*6.28,e=spawnEnemy('ghoul',P.x+Math.cos(a)*(n===1?80:60+Math.random()*220),P.y+Math.sin(a)*(n===1?20:40+Math.random()*140));e.spawnT=0;e.hp=e.maxHp=1e9;if(n===1)e.boss=true}};
for(let f=0;f<900;f++){if(f%45===0){enemies=[];mk()}for(const e of enemies){e.atk=0;e.spawnT=0}P.inv=9;P.gauge=0;pendingLv=0;if(f%6===0)pressed.KeyJ=true;freeze=0;updatePlayer(1/60);for(const e of enemies)updateEnemy(e,1/60);separate();updateSkills(1/60);updateFx(1/60,1/60);updateParts(1/60);time+=1/60;for(const q in pressed)delete pressed[q]}
sum+=Object.values(run.dmg).reduce((a,b)=>a+b,0)/15}r.push(Math.round(sum/2))}return r},ids[i])}}));
for(const id of ids)console.log(id.padEnd(14),out[id][0],out[id][1]);console.log(ps.flatMap(p=>p.errs));await b.close()})()
