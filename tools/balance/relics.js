// what one relic or habit (07c_relics.js) adds: damage per second of a half-grown build with it alone, in % over the same build without,
// against a crowd and against one boss. Target: no single one above +35% / +20%.
// node relics.js [extra js]; env PORT, SEEDS (6), HP (260), WITH="wave+bolt+wound" (skills at Lv3 that are always there), IDS="hook,pins,hook+pins", HURT=1 (the hero at half health, regenerating), WPN (a weapon id; HP is multiplied by its grade's pow)
const {chromium}=require('playwright');const L=require('./lib');(async()=>{const b=await chromium.launch(),E=process.env,seeds=+E.SEEDS||6;
const ps=await Promise.all([0,1,2].map(()=>L.open(b,E.PORT||8765)));if(process.argv[2])for(const p of ps)await p.addScriptTag({content:process.argv[2]});
const ids=E.IDS?E.IDS.split(','):await ps[0].evaluate(()=>Object.keys(KEEP_BY)),jobs=['',...ids],out={};let next=0;
await Promise.all(ps.map(async p=>{while(next<jobs.length){const set=jobs[next++];out[set]=await p.evaluate(([set,seeds,HP,base,hurt,wpn])=>{persist=()=>{};if(wpn)HP*=GRADES[WPN_BY[wpn].g].pow;const r=[],T=20,dt=1/30;
for(const mode of ['crowd','boss']){let sum=0;for(let sd=1;sd<=seeds;sd++){__seed(sd*991);SAVE=defSave();if(wpn){simWpn=true;SAVE.gacha={gems:0,gift:1,owned:{reaper:1,[wpn]:1},got:{reaper:1,[wpn]:1},eq:wpn}}SIM=true;resetGame();state='play';run.go=true;wave=12;enemies=[];boss=null;P.lv=20;for(const k of base){P.sk[k]={lv:3,evo:false};P.skOrder.push(k)}for(const k of set?set.split('+'):[])relicTake(KEEP_BY[k]);
const cap=mode==='boss'?1:sd&1?20:40;for(let t=0;t<T;t+=dt){enemies=enemies.filter(e=>!e.gold);let n=enemies.reduce((a,e)=>a+(e.dead?0:1),0);while(n++<cap){const a=Math.random()*6.28,q=Math.random(),e=spawnEnemy(mode==='boss'?'knight':q<.65?'ghoul':q<.88?'bat':'skull',clamp(P.x+Math.cos(a)*420,40,ARENA.w-40),clamp(P.y+Math.sin(a)*300,60,ARENA.h-20));e.spawnT=0;e.hp=e.maxHp=mode==='boss'?1e9:HP}
P.hp=hurt?P.maxHp/2:P.maxHp;P.inv=9;P.xp=0;pendingLv=0;waveState='fight';toSpawn=5;spawnTimer=9;run.nickDue=false;state='play';botInput(dt);if(P.rel.lunch&&Math.random()<dt)healP(3);tick(dt);for(const q in pressed)delete pressed[q]}
sum+=Object.values(run.dmg).reduce((a,b)=>a+b,0)/T}r.push(sum/seeds)}return r},[set,seeds,+E.HP||260,(E.WITH||'wave+bolt+wound').split('+').filter(Boolean),!!E.HURT,E.WPN||''])}}));
const z=out[''];console.log('none'.padEnd(26),Math.round(z[0]),'/',Math.round(z[1]));const f=(v,k)=>((v/z[k]-1)*100).toFixed(0).padStart(5)+'%';
const names=await ps[0].evaluate(()=>Object.fromEntries(Object.values(KEEP_BY).map(k=>[k.id,k.name])));
for(const i of ids)console.log(i.padEnd(26),f(out[i][0],0),f(out[i][1],1),' ',i.split('+').map(q=>names[q]).join(' + '));
const errs=ps.flatMap(p=>p.errs);if(errs.length)console.log('ERR',errs);await b.close()})()
