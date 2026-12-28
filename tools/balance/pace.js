// surrogate: waves reached from the run count and the weapon's power, everything else is the game's own summon code
const {chromium}=require('playwright');const fs=require('fs');const cfg=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):'';
(async()=>{const b=await chromium.launch();const rs=await Promise.all([1,2,3].map(async()=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:'+(process.env.PORT||8765)+'/index.html');await p.waitForFunction(()=>ready);await p.addScriptTag({content:cfg+';for(const k in rateMemo)delete rateMemo[k];LV_PULLS.length=1;for(const n of LV_STEP)LV_PULLS.push(LV_PULLS.at(-1)+n);'});
await p.evaluate(n=>{window.__NP=n},+process.env.NP||50);
return p.evaluate(()=>{const NP=__NP,NR=130,out=[];const base=[5,7,8,9,9,11,12,12,13,13];SIM=true;simWpn=true;persist=()=>{};
for(let k=0;k<NP;k++){SAVE=defSave();SAVE.gacha={gems:GIFT_GEMS,gift:1};const s=gachaSave();const T={g:[],lv:[],pulls:[],inc:[],leap:{},low:[],w:[]};let g=1;
for(let i=0;i<NR;i++){const b0=i<10?base[i]:Math.min(20,13+(i-10)*.28);const w=Math.max(3,Math.round(b0+Math.log(GRADES[g].pow)/.26*(i<6?.7:.9)+(Math.random()-.5)*5));
wave=w;run={bossKills:Math.floor(w/5),skipped:0,curse:0,win:w>20,elites:Math.round(w*.9),st:{}};kills=Math.round(w*w*4);bestCombo=Math.min(400,w*9);
const st={wave:0,drop:0,combo:0,chest:0};for(let q=1;q<w;q++){wave=q;st.wave+=stoneWave(q);st.drop+=Math.round(8*q*STONE.bitP)*(STONE.bit+q)+(q>2?STONE.elite+STONE.eliteW*q:0)+(q%3===2?.6*(GOLDEN.hits*(GOLDEN.base+GOLDEN.perW*q)+GOLDEN.burst+GOLDEN.burstW*q):0);run.medal=(run.medal||0)+(q%3===2?1:0);if(q%5===0){st.drop+=STONE.boss+STONE.bossW*q;st.chest+=stoneChest([1,3,5][i%3])}}
for(let c=50;c<=bestCombo;c+=50)st.combo+=c;wave=w;run.st=st;const g0=s.gems;gachaPayout();SAVE.best.wave=Math.max(SAVE.best.wave,w);s.afk=Date.now()-2*3600000;if(i%4===0){s.day=0;dayGift()}if(i<30)s.gems+=700;rewardClaimAll();while(s.medal>0)paperTear(paperBoard().findIndex(v=>v>=0));let inc=s.gems-g0,n=freeN();doPulls(n);s.freeN=(s.freeN||0)+1;
let low=0;while(s.gems>=PULL10_COST&&n<3000){const a=bestOwned(),l0=myLv();s.gems-=PULL10_COST;const r=doPulls(PACK[10]);low+=r.filter(x=>x.g<2).length;n+=PACK[10];for(let l=l0+1;l<=myLv();l++)s.gems+=lvGift(l);const d=bestOwned()-a;if(d>0&&bestOwned()>=3)T.leap[d]=(T.leap[d]||0)+1}
const a=bestOwned();fuseAll();if(bestOwned()>a)T.leap.fuse=(T.leap.fuse||0)+1;
g=bestOwned();T.g.push(g);T.lv.push(myLv());T.pulls.push(n);T.inc.push(inc);T.low.push(n?low/n:0);T.w.push(w)}out.push(T)}return out})}));
const A=rs.flat(),NR=A[0].g.length,md=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]},pc=(a,q)=>{a=[...a].sort((x,y)=>x-y);return a[Math.floor((a.length-1)*q)]};
const N=['D','C','B','A','S','pika','usagi','jjang','sumin','dora','ruph','conan','naru','kimb','david'];
console.log('run      '+[1,2,3,5,8,12,16,20,25,30,40,50,60,75,90,110,130].map(r=>String(r).padStart(5)).join(''));
for(const [n,f] of [['lv',t=>t.lv],['pulls',t=>t.pulls],['best',t=>t.g],['wave',t=>t.w],['DC%',t=>t.low.map(v=>Math.round(v*100))]])console.log(n.padEnd(9)+[1,2,3,5,8,12,16,20,25,30,40,50,60,75,90,110,130].map(r=>String(md(A.map(t=>f(t)[r-1]))).padStart(5)).join(''));
console.log('grade  first run p10/50/90   runs used p10/50/90  skipped%');for(let g=2;g<15;g++){const F=A.map(t=>{const i=t.g.findIndex(x=>x>=g);return i<0?999:i+1}),U=A.map(t=>t.g.filter(x=>x===g).length),has=U.filter(x=>x>0);console.log(N[g].padEnd(7),[.1,.5,.9].map(q=>pc(F,q)).join('/').padEnd(18),has.length?[.1,.5,.9].map(q=>pc(has,q)).join('/').padEnd(14):'-',Math.round(100*U.filter((x,i)=>!x&&F[i]<999).length/A.length))}
const L={};for(const t of A)for(const k in t.leap)L[k]=(L[k]||0)+t.leap[k];console.log('leaps',JSON.stringify(L));await b.close()})()
