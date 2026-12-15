/* Bagarre Murale — le jeu de combat (règles, armes, personnages, rendu).
   Chargé après le tronc commun (index.html) : mur, éditeur, menus, manettes, son. */
/* ---------- règles de combat ---------- */
const WINS=[3,5,7,10],winTo=()=>WINS.includes(prefs.win)?prefs.win:5;
const MODS=[{n:'Classique',d:'Le dernier debout gagne'},{n:'Gravité lunaire',d:'Sauts planants',g:.55},{n:'Pluie d\'armes',d:'Ça tombe de partout',crate:1.6},
  {n:'Arsenal lourd',d:'Fusils et bazookas',crate:3,pool:['rifle','bazooka','shotgun']},{n:'Lames',d:'Couteaux et épées',crate:2.5,pool:['knife','sword']},
  {n:'Grenades à volonté',d:'Recharge express',gcd:.5},{n:'Poings de fer',d:'Coups ×1,6',kb:1.6},{n:'Sol de glace',d:'Ça glisse !',ice:1},
  {n:'Mort subite',d:'30 PV chacun',hp:30},{n:'Chantier',d:'Des blocs tombent sans arrêt',dyn:3},{n:'La lave monte',d:'Grimpe, vite !',rise:1}];
const ATK={
  jab:{s:.04,a:.08,r:.11,dmg:10,kb:400,dir:[.86,-.5]},
  up:{s:.06,a:.1,r:.15,dmg:12,kb:620,dir:[.18,-.98]},
  stomp:{s:.07,a:.14,r:.18,dmg:15,kb:560,dir:[.25,.97]},
  sweep:{s:.05,a:.1,r:.15,dmg:10,kb:460,dir:[.95,-.3]},
  knife:{s:.04,a:.09,r:.11,dmg:25,kb:420,dir:[.85,-.52],range:88},
  sword:{s:.08,a:.12,r:.17,dmg:34,kb:560,dir:[.8,-.6],range:130}};
const WEAP={
  pistol:{n:'Pistolet',ammo:12,cd:.2,type:'gun',dmg:16,spd:1700,kb:300,spread:.02,recoil:140,mass:.03},
  rifle:{n:"Fusil d'assaut",ammo:30,cd:.085,auto:true,type:'gun',dmg:7,spd:1900,kb:170,spread:.07,recoil:80,mass:.1},
  shotgun:{n:'Fusil à pompe',ammo:6,cd:.6,type:'gun',pellets:6,dmg:10,spd:1500,kb:300,spread:.22,life:.3,recoil:560,mass:.12},
  bazooka:{n:'Bazooka',ammo:3,cd:.9,type:'rocket',recoil:650,mass:.25},
  knife:{n:'Couteau',ammo:20,type:'melee'},
  sword:{n:'Épée',ammo:15,type:'melee',mass:.08},
  mines:{n:'Mines',ammo:3,cd:.4,type:'mine',mass:.05},
  bow:{n:'Arc',ammo:Infinity,type:'bow',mass:.03},
  blower:{n:'Souffleur',ammo:10,cd:.35,type:'gun',pellets:7,dmg:2,spd:1300,kb:950,spread:.28,life:.22,recoil:260,mass:.1,air:true,rare:true},
  laser:{n:'Laser',ammo:4,cd:.7,type:'gun',dmg:38,spd:4200,kb:520,spread:0,life:.5,recoil:180,mass:.06,laser:true,rare:true}};
const RARE=['blower','laser'];
const POOL=['pistol','pistol','rifle','rifle','shotgun','bazooka','knife','sword','mines'];

/* ---------- jeu ---------- */
let G=null;
const CSZ=[.6,.75,.9,1,1.2,1.45];const csNow=()=>map().cs||1;
function mkP(i,c){const K=csNow();return{K,i,c,team:teamsOn()?(c.team??i%2):null,name:c.name,col:PAL[c.col],x:0,y:0,vx:0,vy:0,w:30*K,h:62*K,face:1,onG:false,onPlat:false,air:0,hp:100,rag:null,corpse:false,st:0,inv:0,dead:0,out:false,
  ph:0,pt:0,kind:'jab',hitSet:new Set(),cdA:0,cdG:0,cdD:0,dash:0,dashDir:1,airDash:false,weap:null,drop:0,prev:NONE,in:NONE,pr:{},bot:c.type==='bot',land:0,hz:0,anim:0,spin:0,flash:0,bt:{}}}
function startFight(){if(slots.length<1)return;G={solo:slots.length===1,gm:gmNow().id,players:slots.map((c,i)=>{const p=mkP(i,c);if(c.type!=='bot')p.prev={...readCtrl(c),start:true,jump:true,atk:true};return p}),score:slots.map(()=>0),st:slots.map(()=>({k:0,d:0,dmg:0,fall:0,lava:0,spk:0})),feed:[],round:0,time:0,hs:0};nextRound();setMode('game');$('ov').hidden=true}
// lvlCache=null : le décor fixe dessiné en mémoire est refait à chaque manche (sinon un mur modifié dans l'éditeur réaffichait l'ancien dessin)
function buildLevel(){lvlCache=null;const R=map().rects.map(wr);{const wl=wallsOf(map());G.wl=wl?wl.l*W:null;G.wr=wl?wl.r*W:null;G.wt=wl&&wl.t!=null?wl.t*H:null}G.sPlats=G.plats=R.filter(r=>r.t==='p');G.sBlocks=R.filter(r=>r.t==='b');buildMoving(R);G.fans=R.filter(r=>r.t==='v');buildProps(R);G.blocks=G.sBlocks.concat(G.pBlocks);G.plats=G.sPlats.concat(G.pPlats,G.xPlats);G.dyn=[];G.dynT=rnd(3,5);G.spikes=R.filter(r=>r.t==='s'&&r.dir!==-1);buildStal(R);G.lava=R.filter(r=>r.t==='l');G.floor=map().floor||!G.sPlats.length&&!G.sBlocks.length}
function supports(){const c=[...G.plats,...G.blocks].filter(r=>r.y>90&&r.w>=40);if(G.floor)c.push({x:0,y:0,w:W,h:8,floor:true});return c}
function spawnPts(){
  // un point d'apparition doit laisser le corps entier libre : pas dans un bloc (visible ou invisible), pas sous un meuble,
  // pas sur un piège, et entièrement dans l'image
  const solid=[...G.blocks,...G.lava,...G.spikes];
  const KS=csNow(),free=(x,y)=>{const r={x:x-20*KS,y:y-8-66*KS,w:40*KS,h:66*KS};if(r.x<(G.wl??0)+40||r.x+r.w>(G.wr??W)-40||r.y<10)return false;return!solid.some(o=>ov(r,{x:o.x-6,y:o.y-4,w:o.w+12,h:o.h+8}))};
  const c=[];
  for(const r of [...G.plats,...G.blocks].filter(r=>r.y>90&&r.w>=40)){for(const f of[.5,.3,.7,.15,.85]){const pt={x:r.x+r.w*f,y:PY(r,r.x+r.w*f)};if(free(pt.x,pt.y)){c.push(pt);break}}}
  if(G.floor)for(const f of[.15,.38,.62,.85,.05,.27,.5,.73,.95,.1,.2,.32,.44,.56,.68,.8,.9]){const pt={x:W*f,y:GY(W*f)};if(free(pt.x,pt.y))c.push(pt);if(c.length>=8)break}
  if(!c.length){for(let y=H*.3;y<H-60&&!c.length;y+=40)for(let x=120;x<W-120;x+=80)if(free(x,y)){c.push({x,y:y});if(c.length>=2)break}}
  if(!c.length)c.push({x:W*.3,y:H*.6},{x:W*.7,y:H*.6});
  return c.sort((a,b)=>a.x-b.x);
}
// événement « La lave monte » : une nappe de lave monte depuis le bas après quelques secondes
function riseTick(dt){const r=G.rise;if(!r)return;const t=G.time-(G.fightT??G.time);if(G.fightT==null)G.fightT=G.time;
  if(t>6&&r.y>H*.38){r.y-=H*.022*dt;if(Math.floor(t)%4===0&&Math.random()<dt*2)G.texts.push({x:W/2,y:r.y-20,s:'La lave monte !',col:'#ffb020',t:.8})}r.l.y=r.y;r.l.h=H+400-r.y}
const KING_T=12;
function pickZone(){const c=supports().filter(r=>!r.floor&&r.w>=110&&r.y>H*.34);let x,y;
  if(c.length&&Math.random()<.75){const r=c[Math.floor(Math.random()*c.length)];x=r.x+r.w/2;y=r.y}else{x=W*(.3+Math.random()*.4);y=G.floor?GY(x):H*.8}
  const zw=Math.min(260,Math.max(160,W*.14));return{x:clamp(x-zw/2,(G.wl??0)+10,(G.wr??W)-zw-10),y:y-170*csNow(),w:zw,h:170*csNow()+6}}
function kingTick(dt){const g=G;if((g.gm!=='king'&&!g.solo)||g.phase!=='fight')return;
  for(const p of g.players)if(p.out&&p.revT>0){p.revT-=dt;if(p.revT<=0){Object.assign(p,{out:false,corpse:false,rag:null,hp:g.mod.hp||100,weap:null,st:0,down:0,getup:0,vx:0,vy:0,ph:0,dash:0,air:0});respawn(p)}}
  if(g.gm!=='king')return;
  const z=g.zone,inZ=g.players.filter(p=>!p.out&&p.dead<=0&&ov(p,z));g.zoneHold=null;
  if(inZ.length&&inZ.every(p=>p.team!=null?p.team===inZ[0].team:p===inZ[0])){const lead=inZ[0];g.zoneHold=lead;
    for(const p of g.players)if(p.team!=null?p.team===lead.team:p===lead)g.zt[p.i]+=dt;
    const v=g.zt[lead.i];if(v>=KING_T){if(lead.team!=null)winRound(lead.team);else{g.score[lead.i]++;g.winner=lead;g.winTeam=null;g.phase='end';g.pt=2.8}SFX.go()}
    else if(Math.floor(v)!==Math.floor(v-dt)&&v>KING_T-3.5)SFX.beep()}}
function drawZone(){const z=G.zone;if(!z||G.gm!=='king')return;const h=G.zoneHold,col=h?(h.team!=null?TEAMS[h.team].c:h.col):'#ffd23a',t=G.time;
  ctx.save();ctx.globalAlpha=.16+.06*Math.sin(t*4);ctx.fillStyle=col;ctx.fillRect(z.x,z.y,z.w,z.h);ctx.globalAlpha=.9;ctx.strokeStyle=col;ctx.lineWidth=4;ctx.setLineDash([16,10]);ctx.lineDashOffset=-t*40;ctx.strokeRect(z.x,z.y,z.w,z.h);ctx.setLineDash([]);
  ctx.font='900 30px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle=col;ctx.fillText('👑',z.x+z.w/2,z.y-4);
  if(h){const v=G.zt[h.i];ctx.font='900 22px system-ui';ctx.fillText((KING_T-v).toFixed(1)+' s',z.x+z.w/2,z.y-36)}ctx.restore()}
function nextRound(){
  G.round++;buildLevel();G.solidP=prefs.passPlats!==true;
  const mods=MODS.slice(1).filter(m=>(!m.dyn||prefs.dyn!==false)&&(G.gm==='classic'||!(m.crate||m.pool||m.gcd)));G.mod=G.round===1?MODS[0]:mods[Math.floor(Math.random()*mods.length)];
  const sp=spawnPts(),n=G.players.length;
  G.players.forEach((p,k)=>{Object.assign(p,{hang:null,hangCd:0,hp:G.mod.hp||100,rag:null,corpse:false,vx:0,vy:0,st:0,inv:0,dead:0,out:false,ph:0,cdA:0,cdG:0,cdD:0,dash:0,weap:null,air:0,spin:0,hz:0});
    const idx=n>1?Math.round(k*(sp.length-1)/(n-1)):0;let s=sp[idx];const dup=G.players.slice(0,k).filter((q,j)=>Math.round(j*(sp.length-1)/(n-1))===idx).length;
    p.x=s.x-p.w/2+dup*50;p.y=s.y-p.h-2;p.face=s.x<W/2?1:-1;
    p.shield=G.gm==='sword'||G.gm==='bow';p.charge=0;p.block=false;if(G.gm==='sword')p.weap={k:'sword',ammo:Infinity};if(G.gm==='bow')p.weap={k:'bow',ammo:Infinity}});
  G.gren=[];G.bul=[];G.arrows=[];G.rockets=[];G.mines=[];G.items=[];G.fx=[];G.parts=[];G.texts=[];G.crateT=2.5;G.phase='count';G.pt=3;G.lastBeep=4;G.shake=0;G.goT=0;G.paused=false;G.winner=null;G.winTeam=null;G.feed=[];
  G.fightT=null;G.zone=G.gm==='king'?pickZone():null;G.zt=G.players.map(()=>0);G.zoneHold=null;G.players.forEach(p=>p.revT=0);
  G.rise=G.mod.rise?{y:H+30,l:{x:-200,y:H+30,w:W+400,h:400,rise:true}}:null;if(G.rise)G.lava.push(G.rise.l);
  themeSetup();
}
function readInputs(){for(const p of G.players){const c=p.bot?botInput(p):readCtrl(p.c);p.pr={jump:c.jump&&!p.prev.jump,atk:c.atk&&!p.prev.atk,gren:c.gren&&!p.prev.gren,dash:c.dash&&!p.prev.dash,start:c.start&&!p.prev.start};p.in=c;p.prev=c}}
function setPause(v){G.paused=v;if(v&&typeof uiPrev!=='undefined')try{pads().forEach(gp=>{if(gp)uiPrev[gp.index]=padState(gp)})}catch(e){}setTimeout(musSync,0);if(!v)G.players.forEach(p=>{p.prev={...p.prev,start:true,jump:true,atk:true}});if(v)showOv('⏸ Pause · manche '+G.round,'','▶ Reprendre','◀ ▶ choisir · A valider · B ou START reprendre · SELECT menu · '+Math.round(1/fpsAvg)+' images/s · calcul '+(perf.calc*4).toFixed(1)+' ms · dessin '+perf.draw.toFixed(1)+' ms · résolution '+QMAX);else $('ov').hidden=true}
function scoreChips(){return G.players.map((p,k)=>`<span class="sc"><i style="background:${p.col}"></i>${p.name.replace(/</g,'')} <em>${'★'.repeat(G.score[k])||'·'}</em></span>`).join('')}
function showOver(){const g=G,ord=g.players.map((p,k)=>k).sort((a,b)=>g.score[b]-g.score[a]||g.st[b].k-g.st[a].k),W0=g.players[ord[0]],e=s=>(''+s).replace(/</g,'&lt;');
  showOv(W0.team!=null?`🏆 Les ${TEAMS[W0.team].n} gagnent la partie !`:`🏆 ${W0.name} gagne la partie !`,'','↻ Revanche','A pour la revanche');$('ovC').hidden=false;
  let h='<table class="stt"><tr><th></th><th>Manches</th><th>Élim.</th><th>Morts</th><th>Dégâts</th></tr>';
  for(const k of ord){const p=g.players[k],st=g.st[k];h+=`<tr${k===ord[0]||(W0.team!=null&&p.team===W0.team)?' class="win"':''}><td><i style="background:${p.col}"></i>${e(p.name)}${p.team!=null?` <small style="color:${TEAMS[p.team].c}">${TEAMS[p.team].n}</small>`:''}</td><td>${'★'.repeat(g.score[k])||'–'}</td><td>${st.k}</td><td>${st.d}</td><td>${Math.round(st.dmg)}</td></tr>`}
  h+='</table>';const aw=[],top=(f,min)=>{let bi=-1,bv=min;g.players.forEach((p,k)=>{const v=f(g.st[k]);if(v>bv){bv=v;bi=k}});return bi};
  for(const[f,min,t]of[[s=>s.k,0,'💀 Le plus redoutable'],[s=>s.dmg,0,'💥 Gros bras'],[s=>s.fall,1,'🪂 Abonné au vide'],[s=>s.lava,0,'🔥 Amoureux de la lave'],[s=>s.spk,0,'🦔 Hérisson']]){const k=top(f,min);if(k>=0&&aw.length<3)aw.push(`<span class="sc"><i style="background:${g.players[k].col}"></i>${t} : ${e(g.players[k].name)}</span>`)}
  $('ovS').innerHTML=h+(aw.length?'<div class="aw">'+aw.join('')+'</div>':'')}
function showOv(t,s,a,h){$('ovC').hidden=true;$('ovT').textContent=t;$('ovS').innerHTML=scoreChips();$('ovA').textContent=a;$('ovH').textContent=h;$('ov').hidden=false;uiSet($('ovA'))}
$('pauseBtn').onclick=()=>{if(G&&G.phase!=='over')setPause(true)};
$('ovA').onclick=()=>{if(!G)return;if(G.phase==='over')startMatch();else setPause(false)};
// trialCleanup() avant G=null : sinon le moteur des motos continuait de tourner dans le menu
$('ovB').onclick=()=>{$('ov').hidden=true;trialCleanup();G=null;setMode('menu')};
$('ovC').onclick=()=>{$('ov').hidden=true;trialCleanup();G=null;openLobby()};

const perf={calc:0,draw:0};
function gameTick(dt){const _t0=performance.now();try{G.kind==='trial'?trialTick(dt):gameTick0(dt)}finally{perf.calc=perf.calc*.97+(performance.now()-_t0)*.03}}
function gameTick0(dt){
  const g=G;padCache=null;padCache=pads();readInputs();padCache=null;g.time+=dt;
  const st=g.players.some(p=>p.pr.start&&!p.bot);
  if(g.paused){if(!g.players.some(p=>p.c.type==='pad')&&(st||g.players.some(p=>p.pr.jump&&!p.bot)))setPause(false);return}
  if(g.phase==='over'){g.pt-=dt;if(g.pt<=0&&!g.players.some(p=>p.c.type==='pad')&&g.players.some(p=>(p.pr.jump||p.pr.start)&&!p.bot))startMatch();updFx(dt);return}
  if(st){setPause(true);return}
  if(g.hs>0){g.hs-=dt;return}
  // ralenti après une élimination (plus long sur la dernière de la manche)
  if(g.slow>0){g.slow-=dt;dt*=g.phase==='end'?.3:.42}
  updFx(dt);
  if(g.phase==='count'){g.pt-=dt;const s=Math.ceil(g.pt);if(s<g.lastBeep&&s>0){g.lastBeep=s;SFX.beep()}
    if(g.pt<=0){g.phase='fight';g.goT=.9;SFX.go()}for(const p of g.players){physics(p,dt,true);animP(p,dt);ragStep(p,dt)}return}
  if(g.phase==='end'){g.pt-=dt;for(const p of g.players){if(!p.out){physics(p,dt,true);animP(p,dt)}ragStep(p,dt)}
    if(g.pt<=0){const best=Math.max(...g.score);if(best>=winTo()){g.phase='over';g.pt=1;showOver();musSync();SFX.fanfare()}else nextRound()}return}
  if(g.goT>0)g.goT-=dt;
  propsTick(dt);stalTick(dt);movingTick(dt);themeTick(dt);updDyn(dt);kingTick(dt);if(g.phase!=='fight')return;riseTick(dt);
  const m=g.mod;
  for(const p of g.players){
    if(p.out)continue;
    if(p.dead>0){p.dead-=dt;if(p.dead<=0)respawn(p);continue}
    p.hitF-=dt;p.cdA-=dt;p.cdG-=dt;p.cdD-=dt;p.inv-=dt;p.st-=dt;p.land-=dt;p.hz-=dt;p.flash-=dt;p.dash-=dt;p.wallT=(p.wallT||0)-dt;if(p.down>0){p.down-=dt;if(p.down<=0)p.getup=.4}else if(p.getup>0)p.getup-=dt;p.inFan=(p.inFan||0)-dt;p.guard=(p.guard||0)-dt;p.wj=(p.wj||0)-dt;p.sliding=false;
    const I=p.in;p.hangCd=(p.hangCd||0)-dt;
    if(p.hang){if(hangTick(p,I,dt)){hazards(p);animP(p,dt);continue}}
    if(p.st<=0){
      if(p.dash>0){p.vx=p.dashDir*1150*p.K;p.vy=0;if(Math.random()<.6)G.parts.push({x:p.x+p.w/2,y:p.y+rnd(10,50),vx:0,vy:0,t:.18,col:p.col,r:4})}
      else{const ms=(1-((p.weap&&WEAP[p.weap.k].mass)||0)-(p.shield?.04:0))*(p.block?.45:1)*(p.charge>0?.6:1)*(p.onG&&I.down?.42:1),acc=(p.onG?(m.ice?1100:G.theme==='ice'?1700:6500):(p.wj>0?500:3000))*p.K;p.vx=approach(p.vx,I.mx*580*p.K*ms,acc*dt)}
      if(I.mx&&p.ph===0&&p.dash<=0)p.face=I.mx>0?1:-1;p.hold=I.mx;
      // glissade contre un mur
      if(!p.onG&&p.wallSide&&Math.abs(I.mx)>.5&&Math.sign(I.mx)===p.wallSide&&p.vy>0){p.sliding=true;p.vy=Math.min(p.vy,230*p.K);p.face=-p.wallSide;
        if(Math.random()<.25)G.parts.push({x:p.wallSide>0?p.x+p.w:p.x,y:p.y+p.h-10,vx:-p.wallSide*rnd(20,60),vy:rnd(-60,0),t:.25,col:'#fff',r:2.5})}
      if(p.pr.jump&&!p.onG&&p.wallT>0&&!(I.down&&p.onPlat)){
        // saut mural : rebond vers le haut, à l'opposé du mur, et double saut rechargé
        // vers le mur = escalade (petit saut vertical, on reste collé) ; neutre = rebond moyen ; opposé = grand rebond
        const sd=p.lastWall,tw=Math.abs(I.mx)>.3&&Math.sign(I.mx)===sd,aw=Math.abs(I.mx)>.3&&Math.sign(I.mx)===-sd;
        if(tw){p.wc=(p.wc||0)+1;const f=Math.max(.55,1-.12*Math.max(0,p.wc-2));p.vy=(m.g?-780:-900)*f*p.K;p.vx=-sd*120*p.K;p.wj=.05;p.face=sd}
        else{p.wc=0;p.vy=(m.g?-860:-1000)*p.K;p.vx=-sd*(aw?680:480)*p.K;p.face=-sd;p.wj=aw?.2:.12}p.air=0;p.airDash=false;p.wallT=0;p.dash=0;SFX.jump();
        for(let i=0;i<8;i++)G.parts.push({x:sd>0?p.x+p.w:p.x,y:p.y+p.h-14,vx:-sd*rnd(60,220),vy:rnd(-160,120),t:rnd(.2,.4),col:p.col,r:rnd(2,4)});
        p.pr.jump=false}
      if(p.pr.jump){
        if(I.down&&p.onPlat&&!(G.solidP&&G.sPlats.includes(p.platRef))){p.drop=.22;p.onG=false;p.y+=3}
        else if(p.onG||p.air<1){if(!p.onG){p.air++;puff(p.x+p.w/2,p.y+p.h,'#fff',6)}p.vy=(m.g?-820:-1000)*p.K*(1-((p.weap&&WEAP[p.weap.k].mass)||0)*.5);p.onG=false;p.dash=0;SFX.jump()}
      }
      if(!I.jump&&p.vy<-250*p.K)p.vy+=2600*p.K*(m.g||1)*dt*1.3;
      if(p.pr.dash&&p.cdD<=0&&(p.onG||!p.airDash)){p.dash=.14;p.dashDir=I.mx?Math.sign(I.mx):p.face;p.face=p.dashDir;p.cdD=.5;if(!p.onG)p.airDash=true;SFX.dash()}
      const w=p.weap&&WEAP[p.weap.k];
      p.block=!!(p.shield&&I.gren&&p.dash<=0&&p.ph===0);
      if(w&&w.type!=='melee'){let ax,ay;
        if(I.ax||I.ay){ax=I.ax;ay=I.ay;if(Math.abs(ax)>.15&&p.ph===0)p.face=ax>0?1:-1}
        else{const t=I.up?-.62:I.down?.5:0;ax=Math.cos(t)*p.face;ay=Math.sin(t)}
        if(Math.sign(ax)!==p.face&&Math.abs(ax)>.05)ax=Math.abs(ax)*p.face;p.aim=Math.atan2(ay,ax)}else p.aim=p.face>0?0:PI;
      if(p.block){p.charge=0}
      else if(w&&w.type==='bow'){if(I.atk&&p.cdA<=0){p.charge=Math.min(1,(p.charge||0)+dt/.8)}else if(p.charge>0){shootArrow(p);p.charge=0;p.cdA=.28}}
      else if(w&&w.auto){if(I.atk&&p.cdA<=0&&p.ph===0)fireWeapon(p)}
      else if(p.pr.atk&&p.cdA<=0&&p.ph===0)startAtk(p,I);
      if(G.gm==='classic'&&p.pr.gren&&p.cdG<=0){throwG(p,I);p.cdG=m.gcd||2.4}
    }else{p.vx=approach(p.vx,0,(p.down>0&&p.onG?2200:250)*dt*(p.K||1));p.dash=0}
    if(p.ph){p.pt-=dt;if(p.ph===2)checkHit(p);if(p.pt<=0){const A=ATK[p.kind];if(p.ph===1){p.ph=2;p.pt=A.a;if((p.kind==='jab'||p.kind==='knife'||p.kind==='sword')&&p.onG)p.vx+=p.face*170*p.K;if(p.kind==='stomp')p.vy=Math.max(p.vy,700*p.K)}else if(p.ph===2){p.ph=3;p.pt=A.r}else p.ph=0}}
    fanPush(p,p.x+p.w/2,p.y+p.h*.6,dt,p.K||1);
    physics(p,dt,false);if(!p.onG&&!p.hang)tryGrab(p,I);hazards(p);animP(p,dt);
    if(p.x+p.w<-170||p.x>W+170||p.y>H+240||p.y<-760)ko(p);
  }
  bodyCollisions(g);
  for(const p of g.players)ragStep(p,dt);
  updGren(dt);updBul(dt);updArrows(dt);updRockets(dt);updMines(dt);updItems(dt);
}
function bodyCollisions(g){
  const al=g.players.filter(p=>!p.out&&p.dead<=0);
  for(let i=0;i<al.length;i++)for(let j=i+1;j<al.length;j++){const a=al[i],b=al[j];if(!ov(a,b))continue;
    const ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),top=a.y<b.y?a:b,bot=top===a?b:a;
    if(top.vy>=0&&top.y+top.h-bot.y<14*(bot.K||1)&&ox>8){top.y=bot.y-top.h;top.vy=Math.min(top.vy,bot.vy);top.onG=true;top.air=0;top.airDash=false;continue}
    const s=a.x+a.w/2<b.x+b.w/2?-1:1,push=ox/2+.1;a.x+=s*push;b.x-=s*push;
    const rv=a.vx-b.vx;if(rv*s<0){const ma=1+((a.weap&&WEAP[a.weap.k].mass)||0)+(a.K||1)-1,mb=1+((b.weap&&WEAP[b.weap.k].mass)||0)+(b.K||1)-1,e=rv*.8;a.vx-=e*mb/(ma+mb);b.vx+=e*ma/(ma+mb)}}
}
function canStand(p,y,self){const r={x:p.x,y:y-p.h-1,w:p.w,h:p.h};for(const b of G.blocks)if(b!==self&&ov(r,b))return false;return true}
function mantle(p,y,sd){const K=p.K||1;p.y=y-p.h-1;p.vy=Math.min(p.vy,-180*K);p.vx=sd*Math.max(Math.abs(p.vx),260*K);p.wallT=0;p.wc=0;if(Math.random()<.5)puff(p.x+p.w/2+sd*p.w/2,y,'#fff',3)}
function physics(p,dt,frozen){
  const K=p.K||1,grav=2600*K*((G.mod&&G.mod.g)||1);
  if(frozen)p.vx=approach(p.vx,0,4000*dt);
  if(!(p.dash>0&&p.st<=0))p.vy=Math.min(p.vy+grav*dt,1500*K);
  p.drop-=dt;const ox=p.x;p.x+=p.vx*dt;
  if(G.wl!=null&&p.x<G.wl){p.x=G.wl;p.vx=p.st>0?-p.vx*.45:0;p.dash=0}
  if(G.wr!=null&&p.x+p.w>G.wr){p.x=G.wr-p.w;p.vx=p.st>0?-p.vx*.45:0;p.dash=0}
  if(G.solidP)for(const r of G.sPlats){if(p.x+p.w<=r.x||p.x>=r.x+r.w)continue;const xc=clamp(p.x+p.w/2,r.x,r.x+r.w),t=PY(r,xc),bt=t+Math.max(10,r.h);
    if(p.y<bt-2&&p.y+p.h>t+8&&(ox+p.w<=r.x+1||ox>=r.x+r.w-1)){p.x=ox;p.vx=p.st>0?-p.vx*.4:0;p.dash=0}}
  if(G.floor){const feet=p.y+p.h,lead=p.vx>0?p.x+p.w-3:p.x+3,gl=GYmin(Math.min(lead,p.x+p.w/2),Math.max(lead,p.x+p.w/2));
    if(gl<feet-30*p.K&&gl>=feet-.5*p.h&&p.st<=0&&p.vy>-500*K&&p.hold&&Math.sign(p.hold)===Math.sign(p.vx||p.hold)){mantle(p,gl,Math.sign(p.hold))}
    else if(gl<feet-30*p.K&&feet<=GY(ox+p.w/2)+2){p.x=ox;p.vx=p.st>0?-p.vx*.4:0;p.wallSide=p.vx>=0?1:-1}}
  for(const b of G.blocks)if(ov(p,b)){const sd=p.x+p.w/2<b.x+b.w/2?1:-1;
    // rebord : si les pieds sont juste sous le dessus du bloc et qu'on pousse vers lui, on se hisse dessus
    if(p.st<=0&&p.hold&&Math.sign(p.hold)===sd&&p.y+p.h-b.y>0&&p.y+p.h-b.y<.5*p.h&&p.vy>-500*K&&canStand(p,b.y,b)){mantle(p,b.y,sd);continue}
    if(b.P){if(p.onG&&p.hold&&Math.sign(p.hold)===sd)propPush({prop:b},sd);else if(Math.abs(p.vx)>500)propKick(b,p.x+p.w/2,p.y+p.h/2,p.vx*.35,-120)}
    if(sd>0)p.x=b.x-p.w;else p.x=b.x+b.w;p.vx=p.st>0?-p.vx*.5:0;p.dash=0}
  {const feet=p.y+p.h,step=30*K;for(const o of propRamps()){if(p.x+p.w<o.x||p.x>o.x+o.w||feet<o.y||p.y>o.y+o.h)continue;
    const lead=p.vx>0?p.x+p.w-2:p.x+2,s=quadSpan(o,lead);if(!s||s.b<p.y+4||s.t>feet-step)continue;const s0=quadSpan(o,p.x+p.w/2);if(s0&&s0.t>=feet-step&&s0.t<=feet+2)continue;
    p.x=ox;if(Math.abs(p.vx)>500)propKick(o,p.x+p.w/2,p.y+p.h/2,p.vx*.25,-80);p.vx=p.st>0?-p.vx*.4:0;p.dash=0}}
  const prevB=p.y+p.h;p.y+=p.vy*dt;
  if(G.solidP&&p.vy<0)for(const r of G.sPlats){if(p.x+p.w>r.x+2&&p.x<r.x+r.w-2){const t=PY(r,p.x+p.w/2),bt=t+Math.max(10,r.h);if(prevB-p.h>=bt-1&&p.y<bt){p.y=bt;p.vy=0}}}if(G.wt!=null&&p.y<G.wt){p.y=G.wt;if(p.vy<0)p.vy=0}const was=p.onG,lastPlat=p.platRef;p.onG=false;p.onPlat=false;p.platRef=null;p.blkRef=null;
  const land=y=>{p.y=y-p.h;p.wc=0;if(p.st>0&&p.vy>650*K){p.vy=-p.vy*.35;puff(p.x+p.w/2,y,'#fff',5)}else{if(!was&&p.vy>500){puff(p.x+p.w/2,y,'#fff',4);p.land=.1}p.vy=0;p.onG=true;p.air=0;p.airDash=false}};
  for(const b of G.blocks)if(ov(p,b)){if(p.vy>0&&prevB<=b.y+12){land(b.y);if(b.P)p.blkRef={prop:b}}else if(p.vy<0){p.y=b.y+b.h;p.vy=0}}
  for(const o of propRamps()){const xc=p.x+p.w/2,s=quadSpan(o,xc);if(!s)continue;const feet=p.y+p.h;
    if(p.vy>=0&&feet>=s.t&&(prevB<=s.t+14||(was&&p.st<=0&&feet<=s.t+24*K))&&p.y<s.b){land(s.t);if(p.onG)p.blkRef={prop:o}}
    else if(p.vy<0&&p.y<s.b&&p.y>s.t&&feet>s.b){p.y=s.b;p.vy=0}}
  if(p.vy>=0)for(const r of G.plats){if(p.drop>0&&!r.solid)continue;if(p.x+p.w>r.x+2&&p.x<r.x+r.w-2){const feet=p.y+p.h,yy=PY(r,p.x+p.w/2),sl=r.ty?Math.abs(r.ty/r.w)*(Math.abs(p.vx)*dt+p.w):0;
    if((feet>=yy&&prevB<=yy+1+sl)||((r.ty||r.dyn)&&was&&lastPlat===r&&p.st<=0&&Math.abs(feet-yy)<=24*K)){land(yy);if(p.onG){p.onPlat=true;p.platRef=r}}}}
  if(G.floor){const g=GY(p.x+p.w/2);if(p.vy>=0&&(p.y+p.h>=g||(was&&!p.onG&&p.st<=0&&p.y+p.h>=g-22*p.K)))land(g)}
  p.wallSide=0;
  if(!p.onG){if(G.wl!=null&&p.x<=G.wl+2)p.wallSide=-1;if(G.wr!=null&&p.x+p.w>=G.wr-2)p.wallSide=1}
  if(!p.onG)for(const b of G.blocks)if(p.y+p.h>b.y+10&&p.y<b.y+b.h-10){if(Math.abs(p.x+p.w-b.x)<3)p.wallSide=1;else if(Math.abs(p.x-(b.x+b.w))<3)p.wallSide=-1}
  if(p.wallSide){p.wallT=.13;p.lastWall=p.wallSide}
}
function hazards(p){
  if(p.hz>0||p.inv>0)return;const box={x:p.x+4,y:p.y+p.h-20,w:p.w-8,h:22};
  {const hd={x:p.x+5,y:p.y-2,w:p.w-10,h:18};for(const s of G.stal||[])if(s.st==='hang'&&ov(hd,{x:s.x+s.w*.2,y:s.y+s.h*.35,w:s.w*.6,h:s.h*.65})){hurt(p,25,Math.sign(p.x+p.w/2-(s.x+s.w/2))*.25||.1,.6,600,'#fff');if(p.vy<0)p.vy=120;p.hz=.5;SFX.spike();return}}
  for(const s of G.spikes)if(ov(box,{x:s.x,y:s.y+s.h*.3,w:s.w,h:s.h*.7})){hurt(p,25,Math.sign(p.x+p.w/2-(s.x+s.w/2))*.25||.1,-.97,700,'#fff');p.hz=.5;SFX.spike();return}
  for(const l of G.lava)if(ov(p,l)){hurt(p,40,Math.sign(p.x+p.w/2-(l.x+l.w/2))*.2||.1,-.98,1000,'#ff5a1e');p.hz=.6;for(let i=0;i<14;i++)G.parts.push({x:p.x+p.w/2,y:p.y+p.h,vx:rnd(-200,200),vy:rnd(-500,-100),t:rnd(.3,.7),col:Math.random()<.5?'#ff3a10':'#ffb020',r:rnd(3,7)});return}
}
function startAtk(p,I){
  const w=p.weap&&WEAP[p.weap.k];
  if(w&&w.type!=='melee'){fireWeapon(p);return}
  let k=I.up?'up':I.down?(p.onG?'sweep':'stomp'):'jab';
  if(w&&k==='jab'){k=p.weap.k;p.weap.ammo--;if(p.weap.ammo<=0){p.weap=null;G.texts.push({x:p.x+p.w/2,y:p.y-30,s:'Cassé !',col:'#aaa',t:.8})}SFX.slash()}else SFX.swing();
  const A=ATK[k];p.kind=k;p.ph=1;p.pt=A.s;p.hitSet=new Set();p.cdA=A.s+A.a+A.r*.6;
  if(k==='up'&&!p.onG)p.vy=Math.min(p.vy,-300*p.K);
}
function atkBox(p){const k=p.kind,f=p.face,cx=p.x+p.w/2,K=p.K||1;
  if(k==='up')return{x:cx-(34-f*10)*K,y:p.y-58*K,w:68*K,h:78*K};
  if(k==='stomp')return{x:p.x-12*K,y:p.y+p.h-16*K,w:p.w+24*K,h:46*K};
  if(k==='sweep'){const w=84*K;return{x:f>0?p.x+p.w-6*K:p.x-w+6*K,y:p.y+p.h-30*K,w,h:30*K}}
  const r=(ATK[k].range||72)*K,h=(k==='sword'?84:48)*K;return{x:f>0?p.x+p.w-6*K:p.x-r+6*K,y:p.y+(k==='sword'?-14:6)*K,w:r,h}}
function woodChips(x,y,n,big){const C=['#c98a4b','#a86e3a','#e3a865','#7a4f27'];for(let i=0;i<n;i++){const a=rnd(-PI,0),sp=rnd(120,big?520:320);G.parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,t:rnd(.35,.8),col:C[i%4],r:rnd(2,big?9:5)})}}
function damageBrk(o,dmg,x,y){if(!o||!o.P||o.dead||o.gone)return;o.hp-=dmg;o.hit=.12;woodChips(x??o.x+o.w/2,y??o.y+o.h/2,7,false);
  if(o.hp<=0){propBreak(o);propsLists();refreshLists()}}
function checkHit(p){
  const b=atkBox(p),A=ATK[p.kind];
  for(const k of G.props||[])if(!k.dead&&!k.gone&&!p.hitSet.has(k)&&ov(b,k)){p.hitSet.add(k);propKick(k,p.x+p.w/2,p.y+p.h/2,p.face*(A.dmg*14+120),p.kind==='up'?-520:-160);damageBrk(k,A.dmg);SFX.hit()}
  boxRopes(b);stalHitBox(b,p.face*80);for(const s of G.iceSegs||[])if(!s.gone&&ov(b,s))iceBreak(s);for(const k of G.snakes||[])if(!k.dead&&ov(b,{x:k.x-15,y:k.y-12,w:30,h:12}))snakeKill(k);
  for(const q of G.players){if(q===p||q.out||q.dead>0||q.inv>0||p.hitSet.has(q))continue;
    if(q.guard>0)continue;
    if(ov(b,q)&&!losBlocked(p.x+p.w/2,p.y+22,q.x+q.w/2,q.y+q.h/2)){p.hitSet.add(q);const hx=(Math.max(b.x,q.x)+Math.min(b.x+b.w,q.x+q.w))/2,hy=(Math.max(b.y,q.y)+Math.min(b.y+b.h,q.y+q.h))/2;
      const res=hurt(q,A.dmg,A.dir[0]*p.face,A.dir[1],A.kb*(1+Math.min(.5,Math.abs(p.vx)/(1600*p.K))),p.col,true,hx,hy,p.x+p.w/2,p.y+p.h*.45);
      if(res==='blocked'){p.vx=-p.face*320*p.K;p.st=Math.max(p.st,.18);p.ph=0;continue}G.hs=Math.max(G.hs||0,A.kb>500?.03:0);if(p.kind==='stomp'&&!p.onG)p.vy=-500*p.K}}
  for(const it of G.items)if(it.k==='boom'&&!it.gone&&ov(b,it))blowBarrel(it,p);
}
// une étagère ou un bloc entre deux points bloque les coups (on ne frappe plus à travers une plateforme)
function losBlocked(ax,ay,bx,by){
  for(const r of G.plats)if((ay-r.y)*(by-r.y)<0){const t=(r.y-ay)/(by-ay),x=ax+(bx-ax)*t;if(x>=r.x-2&&x<=r.x+r.w+2)return r}
  for(const b of G.blocks)for(let i=1;i<10;i++){const x=ax+(bx-ax)*i/10,y=ay+(by-ay)*i/10;if(x>b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h)return b}
  return null}
function hurt(q,dmg,dx,dy,kb0,col,melee,hx,hy,sx,sy){if(q.hang){q.hang=null;q.hangCd=.4}
  if(q.out)return;
  if(q.block&&sx!==undefined){const qx=q.x+q.w/2,qy=q.y+q.h*.45,ddx=sx-qx,ddy=(sy??qy)-qy;
    if(ddx*q.face>0&&Math.abs(ddx)>Math.abs(ddy)*.45){q.vx=dx*kb0*.3*(q.K||1);q.vy=Math.min(q.vy,-60);SFX.clang();
      const fx=qx+q.face*16*(q.K||1);for(let i=0;i<10;i++)G.parts.push({x:fx,y:qy,vx:q.face*rnd(60,320),vy:rnd(-320,80),t:rnd(.15,.35),col:i%2?'#fff':'#ffd23a',r:rnd(2,4)});
      G.texts.push({x:qx,y:q.y-36,s:'Bloqué !',col:'#dfe6ee',t:.6});return'blocked'}}
  {const by=G.blame!==undefined?G.blame:G.players.find(pl=>pl.col===col&&pl!==q)||null;if(by&&by!==q&&by.team!=null&&by.team===q.team)return'friend';q.lastCause=col==='#fff'?'spk':col==='#ff5a1e'?'lava':by?'hit':'obj';
    if(by&&by!==q){q.lastBy=by;q.lastByT=G.time;if(G.st)G.st[by.i].dmg+=Math.min(dmg,Math.max(0,q.hp))}}
  q.hp-=dmg;q.hitF=.09;if(melee||dmg>=15)G.hs=Math.max(G.hs||0,Math.min(.085,.018+dmg*.0016));let k=kb0*(G.mod.kb||1)*(q.K||1)*(1-((q.weap&&WEAP[q.weap.k].mass)||0)*.5),brk=false;
  if(melee){q.combo=G.time-(q.lastHit??-9)<.9?(q.combo||0)+1:1;q.lastHit=G.time;
    if(q.combo>=3){brk=true;q.combo=0;q.guard=.8;k*=1.35;G.texts.push({x:q.x+q.w/2,y:q.y-46,s:'Dégagé !',col:'#fff',t:.9})}}
  q.vx=dx*k;q.vy=dy*k;q.onG=false;q.st=brk?.12:.1+k/3200;q.ph=0;q.dash=0;if(dx)q.face=dx>0?-1:1;
  ragKick(q,dx*k*1.4,dy*k*1.4,hx,hy);
  // gros choc : le personnage tombe (corps mou), puis se relève
  if(!brk&&(k>720*(q.K||1)||dmg>=30)){q.down=Math.max(q.down||0,.7+Math.min(.6,k/2200));q.st=Math.max(q.st,q.down)}
  G.shake=Math.min(16,G.shake+3+k/300);SFX.hit();puff(q.x+q.w/2,q.y+q.h/2-10,col||'#fff',12);
  G.texts.push({x:q.x+q.w/2,y:q.y-24,s:'-'+dmg,col:'#fff',t:.6});
  if(q.hp<=0)die(q);
}
function die(p){
  if(p.out)return;recordOut(p,p.lastCause||'hit');if(G.gm==='king'||G.solo)p.revT=G.solo?1.3:2.5;p.hp=0;p.out=true;p.corpse=true;p.st=0;SFX.ko();G.shake=Math.max(G.shake,12);
  if(G.gm==='classic'&&p.weap&&p.weap.ammo>0){G.items.push({k:'weapon',wk:p.weap.k,ammo:p.weap.ammo,x:p.x,y:p.y+10,w:40,h:22,vy:-300,t:0,pop:0})}
  p.weap=null;checkEnd();
}
// qui a éliminé qui, et comment : statistiques de la partie + bandeau en haut de l'écran
function recordOut(p,cause){G.slow=Math.max(G.slow||0,.55);SFX.kill();if(!G.st)return;const st=G.st[p.i],K=p.lastBy&&p.lastBy!==p&&G.time-(p.lastByT??-99)<6?p.lastBy:null;st.d++;
  if(cause==='fall')st.fall++;else if(cause==='lava')st.lava++;else if(cause==='spk')st.spk++;if(K)G.st[K.i].k++;
  const P=p.name,N=K&&K.name;const s=K?(cause==='fall'?`${N} a éjecté ${P}`:cause==='lava'?`${N} a poussé ${P} dans la lave`:cause==='spk'?`${N} a envoyé ${P} sur les pics`:`${N} a éliminé ${P}`)
    :(cause==='fall'?`${P} est tombé dans le vide`:cause==='lava'?`${P} a fondu dans la lave`:cause==='spk'?`${P} s'est empalé`:`${P} est K.O.`);
  G.feed.push({s,c:K?K.col:p.col,t:4});if(G.feed.length>4)G.feed.shift()}
function checkEnd(){if(G.phase!=='fight'||G.gm==='king'||G.solo)return;const alive=G.players.filter(q=>!q.out);
  if(G.players[0].team!=null){const ts=new Set(alive.map(q=>q.team));if(ts.size<=1){const t=[...ts][0];winRound(t==null?null:t);return}return}
  if(alive.length<=1){const w=alive[0];if(w)G.score[w.i]++;G.winner=w||null;G.winTeam=null;G.phase='end';G.pt=2.8;G.slow=1.1;setTimeout(()=>SFX.win(),350)}}
// manche gagnée par une équipe : chaque membre marque
function winRound(team){G.slow=1.1;setTimeout(()=>SFX.win(),350);if(team==null){G.winner=null;G.winTeam=null}else{G.players.forEach(q=>{if(q.team===team)G.score[q.i]++});G.winTeam=team;G.winner=null}G.phase='end';G.pt=2.8}
function throwG(p,I){if(I.ax||I.ay){const l=Math.hypot(I.ax,I.ay),sp=880*(p.K||1);G.gren.push({x:p.x+p.w/2,y:p.y+16,vx:I.ax/l*sp+p.vx*.35,vy:I.ay/l*sp-160,t:1.25,o:p,a:0});SFX.swing();return}
  const up=I.up,dn=I.down;G.gren.push({x:p.x+p.w/2+p.face*16,y:p.y+16,vx:p.face*(dn?160:up?420:680)+p.vx*.35,vy:dn?-120:up?-900:-560,t:1.25,o:p,a:0});SFX.swing()}
function fireWeapon(p){
  const w=WEAP[p.weap.k];if(p.cdA>0)return;p.cdA=w.cd;
  const hd=p.rag?p.rag[8]:{x:p.x+p.w/2+p.face*26*p.K,y:p.y+26*p.K},mz=MUZ[p.weap.k]||[30,-5],A0=p.aim??(p.face>0?0:PI),ca=Math.cos(A0),sa=Math.sin(A0),fl=ca<0?-1:1;
  const mx=hd.x+(mz[0]*ca-mz[1]*fl*sa)*p.K,my=hd.y+(mz[0]*sa+mz[1]*fl*ca)*p.K;
  if(w.type==='gun'){for(let i=0;i<(w.pellets||1);i++){const a=A0+(Math.random()-.5)*w.spread*2;G.bul.push({x:mx,y:my,vx:Math.cos(a)*w.spd,vy:Math.sin(a)*w.spd,o:p,t:w.life||.9,dmg:w.dmg,kb:w.kb,air:w.air,laser:w.laser})}
    w.pellets?SFX.big():SFX.shot();p.flash=.06;G.parts.push({x:p.x+p.w/2,y:my,vx:-p.face*rnd(60,160),vy:rnd(-300,-150),t:.5,col:'#ffd23a',r:3})}
  else if(w.type==='rocket'){G.rockets.push({x:mx+ca*10,y:my+sa*10,vx:ca*800,vy:sa*800,o:p,t:2.5});SFX.rocket();p.flash=.1}
  else if(w.type==='mine'){G.mines.push({x:p.x+p.w/2-10,y:p.y+p.h-12,w:20,h:10,vy:0,arm:.9,o:p,t:0});SFX.beep()}
  // recul dans l'axe du tir (tirer vers le bas au bazooka fait décoller)
  const rc=(w.recoil||40)*p.K;p.vx-=ca*rc;if(!p.onG||sa>.3)p.vy-=sa*rc*(w.recoil>300?.9:.4);if(w.recoil>300)ragKick(p,-ca*w.recoil*.8,-sa*w.recoil*.8,hd.x,hd.y);
  p.weap.ammo--;if(p.weap.ammo<=0){G.texts.push({x:p.x+p.w/2,y:p.y-30,s:'Vide !',col:'#aaa',t:.8});p.weap=null}
}
function shootArrow(p){
  const c=Math.max(.15,p.charge),A=p.aim??(p.face>0?0:PI),hd=p.rag?p.rag[8]:{x:p.x+p.w/2,y:p.y+24*p.K},K=p.K||1,sp=(650+1350*c)*Math.sqrt(K);
  G.arrows.push({x:hd.x+Math.cos(A)*20*K,y:hd.y+Math.sin(A)*20*K,vx:Math.cos(A)*sp,vy:Math.sin(A)*sp,o:p,dmg:Math.round(12+40*c),t:0,stuck:0,K});
  SFX.bow();if(c>.9)G.texts.push({x:p.x+p.w/2,y:p.y-30,s:'Pleine puissance !',col:p.col,t:.6});
}
function updArrows(dt){
  const grav=1500*(G.mod.g||1);
  for(const a of G.arrows){
    if(a.stuck>0){a.stuck-=dt;if(a.stuck<=0)a.done=true;continue}
    a.vy+=grav*dt;fanPush(a,a.x,a.y,dt,.6);const py=a.y;a.x+=a.vx*dt;a.y+=a.vy*dt;a.t+=dt;
    const an=Math.atan2(a.vy,a.vx),tx=a.x+Math.cos(an)*14*a.K,ty=a.y+Math.sin(an)*14*a.K;
    let hitP=null;for(const q of G.players){if(q.out||(q===a.o&&a.t<.2))continue;if(tx>q.x&&tx<q.x+q.w&&ty>q.y-10*(q.K||1)&&ty<q.y+q.h){hitP=q;break}}
    if(hitP){const q=hitP,head=ty<q.y+q.h*.25,dmg=Math.round(a.dmg*(head?1.6:1)),l=Math.hypot(a.vx,a.vy);
      const r=hurt(q,dmg,a.vx/l,Math.min(-.15,a.vy/l),260+Math.min(400,l*.15),a.o.col,false,tx,ty,a.x-a.vx*.03,a.y-a.vy*.03);
      if(r==='blocked'){a.vx*=-.25;a.vy=-260;a.o=q;a.t=0;a.x+=a.vx*.03}else{a.done=true;if(head&&!q.out)G.texts.push({x:q.x+q.w/2,y:q.y-40,s:'Dans la tête !',col:'#ffd23a',t:.9})}continue}
    shotRopes(a.x-a.vx*dt,py,tx,ty);
    {const s=stalAt(tx,ty);if(s){a.done=true;stalDrop(s,a.vx*.1);continue}}
    {const pr=propAt(tx,ty)||((s=>s&&s.P?s:null)(solidAt({x:tx-2,y:ty-2,w:4,h:4})));if(pr){a.done=true;puff(tx,ty,'#c98a4b',4);const l=Math.hypot(a.vx,a.vy)||1;propKick(pr,tx,ty,a.vx/l*260,a.vy/l*260);damageBrk(pr,a.dmg*.6,tx,ty);SFX.thunk();continue}}
    const so=solidAt({x:tx-2,y:ty-2,w:4,h:4});if(so){a.stuck=4;damageBrk(so,a.dmg*.6,tx,ty);SFX.thunk();continue}
    if(a.vy>0)for(const r of G.plats){const yy=PY(r,tx);if(tx>r.x&&tx<r.x+r.w&&py<=yy&&ty>=yy){a.stuck=4;a.y-=ty-yy;SFX.thunk();break}}
    if(a.stuck)continue;
    if(G.floor&&ty>=GY(tx)){a.stuck=4;a.y-=ty-GY(tx);SFX.thunk();continue}
    if((G.wl!=null&&a.x<G.wl)||(G.wr!=null&&a.x>G.wr)){a.stuck=4;a.x=clamp(a.x,G.wl??a.x,G.wr??a.x);SFX.thunk();continue}
    if(a.x<-100||a.x>W+100||a.y>H+100)a.done=true;
  }
  G.arrows=G.arrows.filter(a=>!a.done);
}
function drawArrow(a){const an=Math.atan2(a.vy,a.vx),K=a.K||1;ctx.save();ctx.translate(a.x,a.y);ctx.rotate(an);ctx.scale(K,K);if(a.stuck>0&&a.stuck<1)ctx.globalAlpha=a.stuck;
  ctx.strokeStyle='#e8c690';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(12,0);ctx.stroke();
  ctx.fillStyle='#dfe6ee';ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(10,-4);ctx.lineTo(10,4);ctx.fill();
  ctx.fillStyle=a.o?a.o.col:'#fff';ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-24,-5);ctx.lineTo(-14,0);ctx.lineTo(-24,5);ctx.fill();ctx.restore();ctx.globalAlpha=1}
function solidAt(o){for(const b of G.blocks)if(ov(o,b))return b;return null}
function platAt(o){for(const r of G.plats)if(ov(o,{x:r.x,y:r.y-2,w:r.w,h:Math.max(6,r.h)}))return r;return null}
function bounceY(o,prevB){
  for(const b of G.blocks)if(ov(o,b)){if(o.vy>0&&prevB<=b.y+10){o.y=b.y-o.h;return true}else if(o.vy<0){o.y=b.y+b.h;o.vy=-o.vy*.3;return false}}
  if(o.vy>0)for(const r of G.plats){const yy=PY(r,o.x+o.w/2),sl=r.ty?Math.abs(r.ty/r.w)*o.w:0;if(o.x+o.w>r.x&&o.x<r.x+r.w&&prevB<=yy+1+sl&&o.y+o.h>=yy){o.y=yy-o.h;return true}}
  if(G.floor){const g=GYmin(o.x,o.x+o.w);if(o.y+o.h>=g){o.y=g-o.h;return true}}
  return false;
}
// ventilateurs : colonne d'air qui pousse vers le haut, plus fort près du ventilateur
function fanAt(x,y){for(const f of G.fans||[])if(x>f.x&&x<f.x+f.w&&y>f.y&&y<f.y+f.h)return f;return null}
function fanPush(o,x,y,dt,K){const f=fanAt(x,y);if(!f)return false;const near=1-(f.y+f.h-y)/f.h*.45,g=(G.mod.g||1);
  o.vy-=6200*K*g*near*dt;o.vy=Math.max(o.vy,-760*K);if(o.onG!==undefined){o.onG=false;o.inFan=.15}return true}
function updGren(dt){
  const grav=2600*(G.mod.g||1);
  for(const g of G.gren){
    g.vy+=grav*dt;fanPush(g,g.x,g.y,dt,1);if(G.wl!=null&&g.x<G.wl+9){g.x=G.wl+9;g.vx=Math.abs(g.vx)*.5}if(G.wr!=null&&g.x>G.wr-9){g.x=G.wr-9;g.vx=-Math.abs(g.vx)*.5}if(G.wt!=null&&g.y<G.wt+9){g.y=G.wt+9;g.vy=Math.abs(g.vy)*.5}g.t-=dt;g.a+=g.vx*dt*.05;
    const o={x:g.x-8,y:g.y-8,w:16,h:16,vy:g.vy};
    o.x+=g.vx*dt;if(solidAt(o)){g.vx*=-.5;o.x+=g.vx*dt*2}
    const prevB=o.y+o.h;o.y+=g.vy*dt;
    if(bounceY(o,prevB)){g.vy=Math.abs(g.vy)>120?-Math.abs(g.vy)*.42:0;g.vx*=.72}else g.vy=o.vy;
    g.x=o.x+8;g.y=o.y+8;
    for(const q of G.players)if(q!==g.o&&!q.out&&q.dead<=0&&g.t<1.1&&ov(o,q))g.t=0;
    if(g.t<=0||g.y>H+300){g.done=true;if(g.y<H+300)explode(g.x,g.y,g.o,150)}
  }
  G.gren=G.gren.filter(g=>!g.done);
}
function updBul(dt){
  for(const b of G.bul){
    const oy=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.t-=dt;const o={x:b.x-6,y:b.y-3,w:12,h:6};
    {const sn=(G.snakes||[]).find(k=>!k.dead&&Math.abs(b.x-k.x)<16&&Math.abs(b.y-(k.y-6))<12);if(sn){b.done=true;snakeKill(sn);continue}}
    {const ip=(G.iceSegs||[]).find(r=>!r.gone&&b.x>r.x-2&&b.x<r.x+r.w+2&&b.y>r.y-4&&b.y<r.y+r.h+4);if(ip){b.done=true;iceBreak(ip);continue}}
    if(G.plats.some(r=>{const yy=PY(r,b.x);return(oy-yy)*(b.y-yy)<0&&b.x>r.x&&b.x<r.x+r.w})){b.done=true;puff(b.x,b.y,'#ffd23a',4);continue}
    shotRopes(b.x-b.vx*dt,oy,b.x,b.y);
    {const s=stalAt(b.x,b.y);if(s){b.done=true;stalDrop(s,b.vx*.15);continue}}
    {const so=solidAt(o)||propAt(b.x,b.y);if(so){b.done=true;puff(b.x,b.y,'#ffd23a',5);if(so.P){const l=Math.hypot(b.vx,b.vy)||1;propKick(so,b.x,b.y,b.vx/l*(b.kb*.5+120),b.vy/l*(b.kb*.5+120)-60);so.hit=.12}damageBrk(so,b.dmg,b.x,b.y);continue}}
    for(const q of G.players){if(q===b.o||q.out||q.dead>0||q.inv>0)continue;if(ov(o,q)){b.done=true;hurt(q,b.dmg,b.vx/Math.hypot(b.vx,b.vy)*.95,Math.min(-.15,b.vy/Math.hypot(b.vx,b.vy)),b.kb,b.o.col,false,b.x,b.y,b.x-b.vx*.02,b.y-b.vy*.02);break}}
    for(const it of G.items)if(!b.done&&it.k==='boom'&&!it.gone&&ov(o,it)){b.done=true;blowBarrel(it,b.o)}
    if(b.t<=0||b.x<-60||b.x>W+60||(G.wl!=null&&b.x<G.wl)||(G.wr!=null&&b.x>G.wr))b.done=true;
  }
  G.bul=G.bul.filter(b=>!b.done);
}
function updRockets(dt){
  for(const r of G.rockets){
    r.vy=r.vy||0;r.vx*=1+dt*2.2;r.vy*=1+dt*2.2;r.x+=r.vx*dt;r.y+=r.vy*dt;r.t-=dt;const o={x:r.x-10,y:r.y-5,w:20,h:10};
    if(Math.random()<.8)G.parts.push({x:r.x-Math.sign(r.vx)*14,y:r.y,vx:rnd(-30,30),vy:rnd(-40,10),t:rnd(.3,.6),col:'#888',r:rnd(4,8)});
    let hit=solidAt(o)||platAt(o)||(G.floor&&r.y>GY(r.x)-4)||r.t<=0||r.x<-80||r.x>W+80;
    if(!hit)for(const q of G.players)if(q!==r.o&&!q.out&&q.dead<=0&&ov(o,q)){hit=true;break}
    if(!hit)for(const it of G.items)if(it.k==='boom'&&!it.gone&&ov(o,it)){hit=true;break}
    if(hit){r.done=true;if(r.x>-80&&r.x<W+80)explode(r.x,r.y,r.o,165,1.1)}
  }
  G.rockets=G.rockets.filter(r=>!r.done);
}
function updMines(dt){
  const grav=2600*(G.mod.g||1);
  for(const m of G.mines){
    m.t+=dt;m.arm-=dt;m.vy=Math.min(m.vy+grav*dt,1200);const prevB=m.y+m.h;m.y+=m.vy*dt;if(bounceY(m,prevB))m.vy=0;
    if(m.y>H+100){m.done=true;continue}
    if(m.arm<=0){const z={x:m.x-8,y:m.y-30,w:m.w+16,h:m.h+30};for(const q of G.players)if(!q.out&&q.dead<=0&&ov(z,q)){m.done=true;explode(m.x+m.w/2,m.y,m.o,125,1.05);break}}
  }
  G.mines=G.mines.filter(m=>!m.done);
}
function spawnItem(){
  const m=G.mod,S2=supports();if(G.gm!=='classic'&&Math.random()<.6)return;const boom=G.gm!=='classic'||Math.random()<.2;
  let x=rnd(90,W-130);if(S2.length&&Math.random()<.7){const s=S2[Math.floor(Math.random()*S2.length)];x=clamp(rnd(s.x,s.x+s.w-40),20,W-60)}
  if(boom)G.items.push({k:'boom',x,y:-50,w:36,h:36,vy:0,t:0,pop:0});
  else{const pool=m.pool||POOL,k=!m.pool&&Math.random()<.09?RARE[Math.floor(Math.random()*RARE.length)]:pool[Math.floor(Math.random()*pool.length)];G.items.push({k:'weapon',wk:k,ammo:WEAP[k].ammo,x,y:-40,w:40,h:22,vy:0,t:0,pop:0})}
}
function updItems(dt){
  G.crateT-=dt;const m=G.mod;
  if(G.crateT<=0){G.crateT=(m.crate||3.5)+Math.random()*2;if(G.items.length<(m.crate?6:4))spawnItem()}
  const grav=2600*(m.g||1);
  for(const it of G.items){
    it.t+=dt;it.pop=Math.max(0,it.pop-dt);it.vy=Math.min(it.vy+grav*dt,1200);fanPush(it,it.x+it.w/2,it.y+it.h/2,dt,1);const prevB=it.y+it.h;it.y+=it.vy*dt;
    if(bounceY(it,prevB))it.vy=0;
    if(it.y>H+100)it.gone=true;
    if(it.k==='weapon'&&it.t>.25)for(const p of G.players)if(!p.out&&!it.gone&&ov(p,it)){
      it.gone=true;const k=it.wk;p.weap={k,ammo:it.ammo};SFX.pick();
      G.texts.push({x:it.x+18,y:it.y-14,s:WEAP[k].n,col:p.col,t:1.2});for(let i=0;i<10;i++)G.parts.push({x:it.x+18,y:it.y+18,vx:rnd(-250,250),vy:rnd(-400,-100),t:rnd(.3,.6),col:i%2?'#8a5a2b':'#2ef2ff',r:rnd(3,6)})}
  }
  G.items=G.items.filter(i=>!i.gone);
}
function blowBarrel(it,by){it.gone=true;setTimeout(()=>{if(G)explode(it.x+18,it.y+18,by,175,1.15)},60)}
function explode(x,y,owner,R,pow){G.blame=owner||null;try{explode0(x,y,owner,R,pow)}finally{G.blame=undefined}}
function explode0(x,y,owner,R,pow){for(const k of G.snakes||[])if(!k.dead&&Math.hypot(k.x-x,k.y-y)<R)snakeKill(k);for(const s of G.iceSegs||[])if(!s.gone&&Math.hypot(s.x+s.w/2-x,s.y-y)<R)iceBreak(s);for(const s of G.stal||[])if(s.st==='hang'&&Math.hypot(s.x+s.w/2-x,s.y+s.h/2-y)<R*1.1)stalDrop(s,(s.x+s.w/2-x)*1.5);
  pow=pow||1;SFX.boom();G.shake=18;G.fx.push({k:'ring',x,y,R,t:0,d:.38});
  for(let i=0;i<26;i++){const a=Math.random()*7,s=200+Math.random()*600;G.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:.5+Math.random()*.4,col:Math.random()<.5?'#ffcc33':'#ff5522',r:4+Math.random()*5})}
  for(const q of G.players){
    if(q.out||q.inv>0)continue;const cx=q.x+q.w/2,cy=q.y+q.h/2,d=Math.hypot(cx-x,cy-y);if(d>R)continue;
    const f=1-d/R,self=q===owner?.6:1,dmg=Math.round((15+55*f)*pow*self);
    let ax=(cx-x)/(d||1),ay=(cy-y)/(d||1);ay=Math.min(ay,-.45);const n=Math.hypot(ax,ay);ax/=n;ay/=n;
    hurt(q,dmg,ax,ay,(700+500*f)*self,'#ffcc33',false,x,y);
  }
  for(const it of G.items)if(it.k==='boom'&&!it.gone&&Math.hypot(it.x+18-x,it.y+18-y)<R)blowBarrel(it,owner);
  for(const q of G.players)if(q.corpse&&q.rag){const h=q.rag[0],d=Math.hypot(h.x-x,h.y-y);if(d<R*1.3){const f=1-d/(R*1.3);ragKick(q,(h.x-x)/(d||1)*900*f,-900*f)}}
  for(const k of G.props||[]){if(k.dead)continue;for(const c of k.C)if(c.rope&&!c.cut){const q=k.P[c.j];if(Math.hypot(q.x-x,q.y-y)<R*.7)cutRope(k,c)}
    if(k.gone)continue;const dd=Math.hypot(clamp(x,k.x,k.x+k.w)-x,clamp(y,k.y,k.y+k.h)-y);if(dd<R*1.3){const h=G.prH||STEP/2;for(let i=0;i<4;i++){const q=k.P[i],d=Math.hypot(q.x-x,q.y-y)||1,f=Math.max(0,1-d/(R*1.4))*1300*pow;q.px-=(q.x-x)/d*f*h;q.py-=((q.y-y)/d*f-f*.35)*h}}if(dd<R)damageBrk(k,(20+70*(1-dd/R))*pow)}
  for(const d of G.dyn){const dd=Math.hypot(d.x+d.w/2-x,d.y+d.h/2-y);if(dd<R+d.w/2){if(d.k==='block'&&d.st!=='warn'){d.hp-=70*(1-Math.min(1,dd/(R+d.w/2)))*pow+20;if(d.hp<=0){d.dead=true;debris(d)}}else if(d.k==='frag'&&d.st!=='appear'){d.st='crack';d.t=Math.min(d.t,.12)}}}
  for(const m of G.mines)if(!m.done&&Math.hypot(m.x+10-x,m.y-y)<R*.8){m.done=true;const mm=m;setTimeout(()=>{if(G)explode(mm.x+10,mm.y,mm.o,125,1)},80)}
}
function ko(p){
  if(!p.out){recordOut(p,'fall');if(G.gm==='king'||G.solo)p.revT=G.solo?1.3:2.5}
  SFX.ko();G.shake=16;
  G.fx.push({k:'ko',x:clamp(p.x+p.w/2,30,W-30),y:clamp(p.y+p.h/2,30,H-30),t:0,d:.9,col:p.col});
  p.hp=0;p.out=true;p.corpse=false;p.weap=null;p.x=-9999;checkEnd();
}
function respawn(p){p.hang=null;
  const sp=spawnPts().sort((a,b)=>Math.abs(a.x-W/2)-Math.abs(b.x-W/2)).slice(0,3);const s=sp[Math.floor(Math.random()*sp.length)];
  p.x=s.x-p.w/2;p.y=Math.max(-20,s.y-p.h-150);p.vx=p.vy=0;p.dmg=G.mod.start?Math.min(p.dmg,G.mod.start):0;p.inv=2;p.st=0;p.ph=0;p.air=0;p.spin=0;
  G.fx.push({k:'beam',x:s.x,t:0,d:.6,col:p.col});
}
function puff(x,y,col,n){for(let i=0;i<n;i++){const a=Math.random()*7,s=60+Math.random()*260;G.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-60,t:.25+Math.random()*.3,col,r:2+Math.random()*3})}}
function updFx(dt){
  G.shake=Math.max(0,G.shake-dt*40);
  for(const f of G.fx)f.t+=dt;G.fx=G.fx.filter(f=>f.t<f.d);
  for(const q of G.parts){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=900*dt;q.vx*=.98}G.parts=G.parts.filter(q=>q.t>0);if(G.parts.length>(castMode()?110:260))G.parts.splice(0,G.parts.length-(castMode()?110:260));
  for(const t of G.texts){t.t-=dt;t.y-=60*dt}G.texts=G.texts.filter(t=>t.t>0);
  if(G.feed){for(const f of G.feed)f.t-=dt;G.feed=G.feed.filter(f=>f.t>0)}
}
/* mannequin */
function supported(x,y){const pr={x:x-2,y:y,w:4,h:30};if(G.floor&&y+30>=GY(x))return true;for(const r of G.plats)if(ov(pr,r))return true;for(const r of G.blocks)if(ov(pr,r))return true;return false}
const BOTLV=[{n:'Facile',react:.32,rest:[.6,1.1],fire:.4},{n:'Normal',react:.18,rest:[.32,.65],fire:.7},{n:'Difficile',react:.09,rest:[.14,.32],fire:1}];
function botInput(p){
  const I={...NONE};if(p.dead>0||G.phase!=='fight')return I;
  const LV=BOTLV[p.c.lv??1],bt=p.bt;bt.rest=(bt.rest||0)-1/120;
  const cx=p.x+p.w/2,R=Math.random;
  const foes=G.players.filter(q=>q!==p&&!q.out&&q.dead<=0&&(p.team==null||q.team!==p.team));
  const zl=(G.wl??0)+50,zr=(G.wr??W)-50;if(((G.wl==null&&cx<zl)||(G.wr==null&&cx>zr))||(!G.floor&&!p.onG&&p.y>H*.7)){I.mx=cx<(zl+zr)/2?1:-1;I.jump=p.vy>100&&R()<.3;I.dash=R()<.02;return I}
  let t=null,best=1e9;for(const q of foes){const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<best){best=d;t=q}}
  let tx,ty;
  const HZ=botHazards(),inHz=r=>HZ.find(h=>ov(r,h));
  let crate=!p.weap&&G.items.find(i=>i.k==='weapon'&&i.vy===0&&!(i.skip&&i.skip.has(p))&&!inHz({x:i.x-20,y:i.y-10,w:i.w+40,h:i.h+40})&&Math.hypot(i.x-p.x,i.y-p.y)<520);
  if(crate){if(p.bt.cr!==crate){p.bt.cr=crate;p.bt.ct=0}p.bt.ct+=1/120;if(p.bt.ct>3.5){(crate.skip=crate.skip||new Set()).add(p);crate=null}}
  const inZone=G.gm==='king'&&G.zone&&ov(p,G.zone);
  if(G.gm==='king'&&G.zone&&!(inZone&&t&&best<200)&&!(t&&best<70)){tx=G.zone.x+G.zone.w/2;ty=G.zone.y+G.zone.h-p.h}else if(crate){tx=crate.x+20;ty=crate.y}else if(t&&t.inv<=0){tx=t.x+t.w/2;ty=t.y}else{tx=W/2;ty=p.y}
  const dx=tx-cx,dy=ty-p.y;
  if(Math.abs(dx)>50)I.mx=Math.sign(dx);
  if(p.onG&&I.mx&&!G.floor&&!supported(cx+I.mx*44,p.y+p.h)&&dy>-60)I.mx=0;
  if(dy<-90&&p.onG&&R()<.06)I.jump=true;
  if(dy<-60&&!p.onG&&p.vy>-100&&p.air<1&&R()<.15)I.jump=true;
  if(dy<-60&&!p.onG&&p.wallSide&&p.vy>-200){I.mx=p.wallSide;if(R()<.12){I.jump=true;I.mx=-p.wallSide}}
  if(dy>90&&p.onPlat&&R()<.02){I.down=true;I.jump=true}
  const wall=t&&!crate&&losBlocked(cx,p.y+22,t.x+t.w/2,t.y+t.h/2);
  if(wall){if(G.plats.includes(wall)&&t.y<p.y){if(p.onG&&R()<.1)I.jump=true;if(!p.onG&&p.vy>-100&&p.air<1&&R()<.2)I.jump=true}
    else if(wall.brk&&Math.abs(wall.x+wall.w/2-cx)<wall.w/2+70*p.K){I.mx=Math.sign(wall.x+wall.w/2-cx)*.01;if(bt.rest<=0&&R()<.15){I.atk=true;bt.rest=.25}}
    else{const l=wall.x-40,r=wall.x+wall.w+40;I.mx=Math.abs(cx-l)<Math.abs(cx-r)?(cx>l?-1:1):(cx<r?1:-1);if(p.onG&&R()<.05)I.jump=true}}
  if(t&&!crate&&!wall&&t.inv<=0){const tdx=t.x+t.w/2-cx,tdy=t.y-p.y,w=p.weap&&WEAP[p.weap.k];
    const close=Math.abs(tdx)<(w?110:85)*p.K&&Math.abs(tdy)<60*p.K;bt.near=close?(bt.near||0)+1/120:0;const ready=bt.rest<=0&&bt.near>=LV.react;
    if(p.shield){bt.block=(bt.block||0)-1/120;const threat=(t.ph>0&&Math.abs(tdx)<140*p.K&&t.face===Math.sign(cx-(t.x+t.w/2)))||((t.charge||0)>.5&&Math.abs(tdy)<200)||G.arrows.some(a=>a.o!==p&&!a.stuck&&Math.abs(a.x-cx)<260&&Math.sign(cx-a.x)===Math.sign(a.vx)&&Math.abs(a.y-(p.y+p.h/2))<90);
      if(threat&&bt.block<=0&&R()<.08*(1+(p.c.lv??1)))bt.block=rnd(.3,.6);if(bt.block>0){I.gren=true;I.atk=false;I.mx=Math.sign(tdx)*.01}}
    if(w&&w.type==='bow'&&!(bt.block>0)){if(bt.dt===undefined)bt.dt=rnd(.35,.85);bt.draw=bt.draw||0;
      if(Math.abs(tdx)<1300&&!losBlocked(cx,p.y+20,t.x+t.w/2,t.y+t.h/2)){bt.draw+=1/120;I.atk=bt.draw<bt.dt;if(!I.atk){bt.draw=0;bt.dt=rnd(.35,.85)}if(Math.abs(tdx)<220&&p.onG)I.mx=-Math.sign(tdx);else if(Math.abs(tdx)>700)I.mx=Math.sign(tdx)}}
    else if(w&&w.type!=='melee'&&w.type!=='mine'){if(Math.abs(tdy)<260&&Math.sign(tdx)===p.face&&bt.rest<=0&&!losBlocked(cx,p.y+20,t.x+t.w/2,t.y+t.h/2))I.atk=R()<(w.auto?.9:.15*LV.fire);if(I.atk&&!w.auto)bt.rest=rnd(...LV.rest)*.6;if(Math.abs(tdx)<220)I.mx=-Math.sign(tdx)*(R()<.5?1:0)||Math.sign(tdx)*.01}
    else if(close){if(ready&&t.guard<=0){I.atk=true;bt.rest=rnd(...LV.rest)}if(p.ph===0)I.mx=Math.sign(tdx)*.01;
      if(t.guard>0&&p.onG&&R()<.02){I.mx=-Math.sign(tdx)}}
    else if(tdy<-70&&Math.abs(tdx)<60&&bt.rest<=0&&R()<.08){I.atk=true;I.up=true;bt.rest=rnd(...LV.rest)}
    if(w&&w.type==='mine'&&R()<.02)I.atk=true;
    if(Math.abs(tdx)>280&&Math.sign(tdx)===p.face&&R()<.006)I.gren=true;
    if(Math.abs(tdx)>200&&p.onG&&R()<.004)I.dash=true}
  if(t&&p.weap&&WEAP[p.weap.k].type!=='melee'){const LVa=BOTLV[p.c.lv??1],err=(1-LVa.fire)*.35;let ax=t.x+t.w/2-cx,ay=t.y+t.h*.4-(p.y+20*p.K);if(WEAP[p.weap.k].type==='bow')ay-=Math.abs(ax)*.22;const a=Math.atan2(ay,ax)+(Math.sin(G.time*2.3+p.i)*err);
    I.ax=Math.cos(a);I.ay=Math.sin(a);if(Math.abs(I.ay)>.9)I.ax=Math.sign(ax)*.45;}
  botSafety(p,I,HZ,inHz);
  return I;
}
function botHazards(){if(G._hzT===G.time)return G._hz;G._hzT=G.time;return G._hz=[...G.lava.map(l=>({x:l.x-8,y:l.y,w:l.w+16,h:l.h})),...G.spikes.map(s=>({x:s.x-10,y:s.y-4,w:s.w+20,h:s.h+4})),...(G.stal||[]).filter(s=>s.st==='hang').map(s=>({x:s.x-4,y:s.y,w:s.w+8,h:s.h+6}))]}
function botSafety(p,I,HZ,inHz){
  const cx=p.x+p.w/2,R=Math.random,sup=[...G.plats,...G.blocks];
  const shielded=(y0,h)=>sup.some(r=>r.y>=y0-2&&r.y<h.y-4&&p.x+p.w>r.x+4&&p.x<r.x+r.w-4);
  // 1. en l'air au-dessus d'un piège : filer vers le bord le plus sûr
  if(!p.onG){const h=inHz({x:p.x-4,y:p.y+p.h,w:p.w+8,h:320});
    if(h&&!shielded(p.y+p.h,h)){const goR=Math.abs(p.vx)>150?p.vx>0:cx>h.x+h.w/2;I.mx=goR?1:-1;I.down=false;
      if(p.vy>-50&&p.air<1)I.jump=true;else if(p.vy>250&&!p.airDash&&p.cdD<=0)I.dash=true;return}}
  // 2. ne pas descendre d'une étagère au-dessus d'un piège
  if(I.down&&p.onPlat){const h=inHz({x:p.x,y:p.y+p.h+4,w:p.w,h:340});if(h&&!shielded(p.y+p.h+6,h)){I.down=false;I.jump=false}}
  // 3. au sol, piège devant : sauter par-dessus s'il est court, sinon s'arrêter
  if(p.onG&&Math.abs(I.mx)>.5){const d=Math.sign(I.mx),ahead={x:d>0?p.x+p.w:p.x-80,y:p.y,w:80,h:p.h+36},h=inHz(ahead);
    if(h){const far=d>0?h.x+h.w-p.x:p.x+p.w-h.x;if(far<300&&p.cdD<=0&&R()<.5){I.jump=true;I.dash=far>200}else if(far<260)I.jump=true;else{I.mx=0;I.dash=false;I.jump=false}}}
  // 3b. jamais de dash vers un piège
  if(I.dash){const d=I.mx?Math.sign(I.mx):p.face,pr={x:d>0?p.x+p.w:p.x-220,y:p.y,w:220,h:p.h+60};if(inHz(pr))I.dash=false}
  // 4. déjà dans un piège : en sortir
  const inside=inHz(p);if(inside){I.mx=cx<inside.x+inside.w/2?-1:1;I.jump=p.onG}
  // 5. bloc annoncé ou qui tombe au-dessus : s'écarter
  for(const d of G.dyn||[])if(d.k==='block'&&(d.st==='warn'||d.st==='fall')&&d.y<p.y&&cx>d.x-30&&cx<d.x+d.w+30){I.mx=cx<d.x+d.w/2?-1:1;if(p.onG&&R()<.05)I.dash=true;break}
}

/* ---------- personnages en bâtons ---------- */
function animP(p,dt){
  if(p.hang&&p.hang.k==='rope')return;
  if(p.onG)p.anim+=Math.abs(p.vx)*dt*.03;
  if(p.st>0&&!p.onG)p.spin-=p.face*dt*13;else{p.spin=Math.atan2(Math.sin(p.spin),Math.cos(p.spin));p.spin*=Math.pow(.0005,dt)}
}
function pose(p){
  const T=G.time,s=Math.sin(p.anim),w=p.weap&&WEAP[p.weap.k];
  let P={lean:.05,th:[.12,-.12],sh:[.12,-.12],ua:[.3,-.25],fa:[.7,.1]};
  if(p.hang){const h=p.hang;
    if(h.climb!=null){const k=Math.min(1,h.climb/.6);if(k<.55){const a=k/.55;return{lean:.35*a,th:[.3+1.2*a,.1+.3*a],sh:[-.1-1.4*a,-.2-.3*a],ua:[PI-.2-(PI-.6)*a,PI+.1-(PI+.4)*a],fa:[PI-(PI-.9)*a,PI-(PI+.1)*a]}}
      const b=(k-.55)/.45;return{lean:.35-.3*b,th:[1.5-1.3*b,.4-.5*b],sh:[-1.5+1.4*b,-.5+.4*b],ua:[.4-.1*b,-.3],fa:[.9-.2*b,.1]}}
    if(h.k==='rope'){const v=clamp(p.vx*p.face*.0011,-.7,.7),pm=Math.abs(p.pump||0)*(.45+.25*Math.sin(T*9));return{lean:0,th:[.15-v+pm,-.05-v*.8+pm*.6],sh:[-.1-pm*.9,-.25-pm*.6],ua:[PI-.12,PI+.1],fa:[PI-.04,PI+.04]}}
    const sw=Math.sin(T*3)*.08,kk=h.k==='ledge'?Math.sin(T*5)*.12:0;return{lean:0,th:[.18+sw+kk,-.06+sw-kk],sh:[.05-kk,-.12+kk],ua:[PI-.18,PI+.14],fa:[PI-.06,PI+.06]}}
  if(p.st>0){const a=T*24;return{lean:.2,th:[.6+Math.sin(a)*.5,-.4+Math.cos(a*.9)*.5],sh:[.1+Math.sin(a*1.1)*.6,-.9+Math.cos(a)*.4],ua:[2+Math.sin(a*1.2),-2+Math.cos(a)],fa:[2.6+Math.sin(a),-2.4+Math.cos(a*1.3)]}}
  if(p.sliding)P={lean:.05,th:[.75,.3],sh:[-.1,-.5],ua:[-2.5,-2],fa:[-2.8,-2.3]};
  else if(p.dash>0)P={lean:.8,th:[.9,-.9],sh:[.3,-1.7],ua:[-1.3,-1.5],fa:[-1,-1.3]};
  else if(p.inFan>0){const a=G.time*8;P={lean:.05,th:[.5+Math.sin(a)*.3,-.3+Math.cos(a)*.3],sh:[.1,-.6],ua:[2.7+Math.sin(a)*.2,-2.7+Math.cos(a)*.2],fa:[3,-3]}}
  else if(!p.onG){P=p.vy<0?{lean:.1,th:[.95,-.15],sh:[-.15,-.6],ua:[2.5,-2.4],fa:[2.9,-2.7]}:{lean:.12,th:[.45,-.3],sh:[.05,-.7],ua:[2.1,-1.9],fa:[2.5,-2.4]}}
  else if(p.in.down&&p.ph===0){if(Math.abs(p.vx)>30){const c=Math.sin(p.anim*1.6);P={lean:.5,th:[1.15+c*.35,1.15-c*.35],sh:[-.75-Math.max(0,c)*.5,-.75-Math.max(0,-c)*.5],ua:[.8+c*.3,.5-c*.3],fa:[1.4,1]}}else P={lean:.45,th:[1.3,1],sh:[-.6,-.9],ua:[.9,.5],fa:[1.4,1]}}
  else if(Math.abs(p.vx)>40){const b=i=>{const t=i?-s:s;return t-.25-(t<0?-t*1.1:0)};P={lean:.28,th:[s*.85,-s*.85],sh:[b(0),b(1)],ua:[-s*.9,s*.9],fa:[-s*.9+1.1,s*.9+1.1]}}
  else{const br=Math.sin(T*3)*.05;P.ua=[.3+br,-.25-br];}
  if(p.block){P.ua[1]=1.35;P.fa[1]=2.2;P.lean=.12}
  if(w&&w.type==='bow'&&p.charge>0){const A=p.aim??(p.face>0?0:PI),lx=Math.cos(A)*p.face,ly=Math.sin(A),al=Math.atan2(lx,ly);P.ua=[al,al-.25];P.fa=[al,al-2.6+(1-p.charge)*1.2]}
  else if(w&&w.type!=='melee'&&p.ph===0&&!p.block){const A=p.aim??(p.face>0?0:PI),lx=Math.cos(A)*p.face,ly=Math.sin(A),al=Math.atan2(lx,ly);P.ua=[al,al-.4];P.fa=[al,al+.15];if(w.type==='rocket'){P.ua=[al-.1,al-.3];P.fa=[al+.05,al+.3]}}
  if(p.ph){const A=ATK[p.kind],k=p.ph===1?0:p.ph===2?clamp(1-p.pt/A.a,0,1):1;
    if(p.kind==='jab'){P.lean=.3;P.ua=p.ph===1?[.4,-.3]:[1.57,-.5];P.fa=p.ph===1?[1.9,.2]:[1.57,.1]}
    else if(p.kind==='up'){P.ua=[p.ph===1?1:3.05,-.6];P.fa=[p.ph===1?2:3.1,0];P.th=[.35,-.3];P.sh=[.1,-.4]}
    else if(p.kind==='stomp'){P.th=[.12,-.12];P.sh=[0,0];P.ua=[2.6,-2.6];P.fa=[2.9,-2.9];P.lean=0}
    else if(p.kind==='sweep'){P.lean=.15;P.th=[1.55,.9];P.sh=[1.62,-.9];P.ua=[.9,-.6];P.fa=[1.4,-.2]}
    else{const a=p.ph===1?3.3:3.1-k*2.3;P.ua=[a,-.4];P.fa=[a-.1,0];P.lean=.25}}
  return P;
}
const L=(x,y,a,l)=>[x+Math.sin(a)*l,y+Math.cos(a)*l];
function ragTargets(p){
  const P=pose(p),f=p.face,K=p.K||1;
  const legY=i=>15*Math.cos(P.th[i])+15*Math.cos(P.sh[i]);
  const drop=(p.onG&&p.st<=0)?(30-Math.max(legY(0),legY(1)))*K:0;
  const hx=p.x+p.w/2,hy=p.y+32*K+drop,cs=Math.cos(p.spin),sn=Math.sin(p.spin);
  const T=([x,y])=>{x*=f*K;y*=K;return[hx+x*cs-y*sn,hy+x*sn+y*cs]};
  const neck=L(0,0,PI-P.lean,22),head=L(neck[0],neck[1],PI-P.lean,10);
  const lim=i=>{const k=L(0,0,P.th[i],15),ft=L(k[0],k[1],P.sh[i],15),e=L(neck[0],neck[1],P.ua[i],13),h=L(e[0],e[1],P.fa[i],13);return[k,ft,e,h]};
  const F=lim(0),B=lim(1);
  return[[0,0],neck,head,F[0],F[1],B[0],B[1],F[2],F[3],B[2],B[3]].map(T);
}
const RC=[[0,1,22],[1,2,10],[0,3,15],[3,4,15],[0,5,15],[5,6,15],[1,7,13],[7,8,13],[1,9,13],[9,10,13],[2,0,30]];
function ragKick(p,vx,vy,hx,hy){if(!p.rag)return;const d=1/120,K=p.K||1;p.rag.forEach((q,i)=>{let r=i===2||i===8||i===10||i===4||i===6?1.5:1;
  if(hx!==undefined){const dd=Math.hypot(q.x-hx,q.y-hy);r*=.45+1.9*Math.exp(-dd*dd/(2*(26*K)**2))}q.px-=vx*d*r*rnd(.7,1.3);q.py-=vy*d*r*rnd(.7,1.3)})}
function ragStep(p,dt){
  if(p.out&&!p.corpse)return;
  if(!p.rag){p.rag=ragTargets(p).map(([x,y])=>({x,y,px:x,py:y}))}
  const R=p.rag,alive=!p.out;if(!alive&&R[0].y>H+400)return;
  const g=2600*((G.mod&&G.mod.g)||1)*dt*dt;
  for(const q of R){const vx=(q.x-q.px)*.985,vy=(q.y-q.py)*.985;q.px=q.x;q.py=q.y;q.x+=vx;q.y+=vy+(alive?g*.2:g);if(!alive&&fanAt(q.x,q.y))q.y-=g*2.2}
  if(alive){const t=ragTargets(p),k=p.down>0?.025:p.getup>0?.12+.43*(1-p.getup/.4):p.st>0?.12:.55;
    for(let i=0;i<R.length;i++){const kk=i===0?1:i<3?Math.max(k,.35):k;R[i].x+=(t[i][0]-R[i].x)*kk;R[i].y+=(t[i][1]-R[i].y)*kk}}
  for(let it=0;it<4;it++){
    const K=p.K||1;for(const[a,b,l0]of RC){const l=l0*K;const A=R[a],B=R[b];const dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy)||1e-3;
      if(a===2&&d<l)continue;
      const df=(d-l)/d*.5;A.x+=dx*df;A.y+=dy*df;B.x-=dx*df;B.y-=dy*df}
    if(it===0){const bb={x:R[0].x-110,y:R[0].y-110,w:220,h:220};p.nearP=G.plats.filter(r=>ov(bb,{x:r.x,y:r.y-4,w:r.w,h:r.h+8}));p.nearB=G.blocks.filter(r=>ov(bb,r))}
    if(!alive)for(const q of R)ragCollide(q,p.nearP,p.nearB);else for(let i=1;i<R.length;i++)ragCollide(R[i],p.nearP,p.nearB);
  }
  if(alive){const t=ragTargets(p);if(p.down>0){const fy=p.y+p.h-9*(p.K||1);R[0].x+=(t[0][0]-R[0].x)*.5;R[0].y+=(fy-R[0].y)*.25}else{R[0].x=t[0][0];R[0].y+=(t[0][1]-R[0].y)*(p.getup>0?.35:1)}}
  // les os ne s'étirent jamais : on remet chaque membre à sa longueur, du bassin vers les mains et les pieds
  {const K=p.K||1;for(let i=0;i<10;i++){const[a,b,l0]=RC[i],l=l0*K*1.04,A=R[a],B=R[b],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);
    if(d>l){const s=l/d,nx=A.x+dx*s,ny=A.y+dy*s;B.px+=nx-B.x;B.py+=ny-B.y;B.x=nx;B.y=ny}}}
}
function ragCollide(q,PL,BL){PL=PL||G.plats;BL=BL||G.blocks;
  const fr=()=>{q.px=q.x-(q.x-q.px)*.6};
  if(G.floor){const g=GY(q.x)-3;if(q.y>g){const gp=GY(q.px)-3;if(q.py<=gp+6||q.y-g<14){q.y=g;fr()}else{q.x=q.px;q.y=Math.min(q.y,gp)}}}
  if(G.wl!=null&&q.x<G.wl)q.x=G.wl;if(G.wr!=null&&q.x>G.wr)q.x=G.wr;
  for(const r of PL){const yy=PY(r,q.x);if(q.x>r.x&&q.x<r.x+r.w&&q.py<=yy-2&&q.y>yy-3){q.y=yy-3;fr()}}
  for(const b of BL)if(q.x>b.x&&q.x<b.x+b.w&&q.y>b.y&&q.y<b.y+b.h){const dt=q.y-b.y,db=b.y+b.h-q.y,dl=q.x-b.x,dr=b.x+b.w-q.x,m=Math.min(dt,db,dl,dr);
    if(m===dt){q.y=b.y;fr()}else if(m===db)q.y=b.y+b.h;else if(m===dl)q.x=b.x;else q.x=b.x+b.w}
}
function drawShield(p,R,K){
  const up=p.block,h=R[10],cx=up?h.x+p.face*4*K:R[1].x-p.face*9*K,cy=up?h.y-4*K:R[1].y+16*K,sw=(up?24:17)*K,sh=(up?36:26)*K;
  ctx.save();ctx.translate(cx,cy);if(!up)ctx.rotate(-p.face*.25);
  ctx.beginPath();ctx.moveTo(-sw/2,-sh/2);ctx.lineTo(sw/2,-sh/2);ctx.lineTo(sw/2,sh*.15);ctx.quadraticCurveTo(sw/2,sh*.42,0,sh/2);ctx.quadraticCurveTo(-sw/2,sh*.42,-sw/2,sh*.15);ctx.closePath();
  ctx.fillStyle=up?'#d6dde5':'#aeb7c1';ctx.fill();ctx.strokeStyle=p.col;ctx.lineWidth=3*K;ctx.stroke();
  ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(0,-sh*.05,sw*.18,0,7);ctx.fill();
  if(up){ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-sw*.3,-sh*.38);ctx.lineTo(-sw*.3,sh*.1);ctx.stroke()}
  ctx.restore();
}
function strokeSet(alpha,list,K){K=K||1;ctx.beginPath();for(const s of list){ctx.moveTo(s[0][0],s[0][1]);for(let j=1;j<s.length;j++)ctx.lineTo(s[j][0],s[j][1])}
  ctx.globalAlpha=alpha*.28;ctx.lineWidth=11*K;ctx.stroke();ctx.globalAlpha=alpha;ctx.lineWidth=Math.max(2.2,4.2*K);ctx.stroke()}
function drawStick(p){
  const R=p.rag;if(!R||(p.out&&!p.corpse)||R[0].y>H+300)return;
  const col=p.hitF>0&&!p.out?'#ffffff':p.col,pt=i=>[R[i].x,R[i].y],a=p.out?.5:(p.inv>0&&Math.floor(p.inv*12)%2?.35:1);
  ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineCap='round';ctx.lineJoin='round';
  const K=p.K||1;strokeSet(.6*a,[[pt(0),pt(5),pt(6)],[pt(1),pt(9),pt(10)]],K);
  strokeSet(a,[[pt(0),pt(1)],[pt(0),pt(3),pt(4)],[pt(1),pt(7),pt(8)]],K);
  const hd=R[2];ctx.globalAlpha=.3*a;ctx.beginPath();ctx.arc(hd.x,hd.y,12.5*K,0,7);ctx.fill();ctx.globalAlpha=a;ctx.beginPath();ctx.arc(hd.x,hd.y,8.5*K,0,7);ctx.fill();
  if(!p.out&&p.st>0&&Math.floor(G.time*30)%2){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(hd.x,hd.y,5,0,7);ctx.fill()}
  if(p.out){ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(hd.x-4,hd.y-4);ctx.lineTo(hd.x+4,hd.y+4);ctx.moveTo(hd.x+4,hd.y-4);ctx.lineTo(hd.x-4,hd.y+4);ctx.stroke()}
  ctx.globalAlpha=1;
  if(p.out)return;
  if(p.guard>0){ctx.globalAlpha=Math.min(1,p.guard*2)*.8;ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(R[0].x,R[0].y-12*K,40*K,0,7);ctx.stroke();ctx.globalAlpha=1}
  if(p.shield)drawShield(p,R,K);
  const w=p.weap&&p.weap.k;
  if(w||p.ph&&(p.kind==='knife'||p.kind==='sword')){const k=w||p.kind,hn=R[8],el=R[7];ctx.save();ctx.translate(hn.x,hn.y);
    if(WEAP[k].type==='melee'){ctx.rotate(Math.atan2(hn.y-el.y,hn.x-el.x));ctx.scale(K,p.face*K)}else{const A=p.aim??(p.face>0?0:PI);ctx.rotate(A);ctx.scale(K,(Math.cos(A)<0?-1:1)*K)}
    drawWeapon(k,p);ctx.restore()}
  const hx=hd.x,hy=hd.y-14-10*K,hp=Math.max(0,p.hp)/(G.mod.hp||100);
  ctx.font='bold 17px system-ui';ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(p.name,hx,hy-8);
  ctx.fillStyle='#333';ctx.fillRect(hx-24,hy-4,48,6);ctx.fillStyle=hp>.5?'#4dff6a':hp>.25?'#ffd23a':'#ff3b3b';ctx.fillRect(hx-24,hy-4,48*hp,6);
  if(p.y+p.h<0||p.x+p.w<0||p.x>W){const ax=clamp(p.x+p.w/2,30,W-30),ay=clamp(p.y+p.h/2,30,H-30);ctx.fillStyle=col;ctx.beginPath();ctx.arc(ax,ay,16,0,7);ctx.fill();ctx.fillStyle='#000';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.name.slice(0,2),ax,ay+1)}
}
// armes dessinées en couleurs claires (un vidéoprojecteur n'affiche pas le noir), main du personnage en (0,0), canon vers +x
const MUZ={bow:[20,0],pistol:[27,-6],rifle:[60,-5],shotgun:[58,-6],bazooka:[46,-6],blower:[48,-4],laser:[44,-6]};
function poly(pts,fill,stroke,lw){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.stroke()}}
function rrf(x,y,w,h,r,fill,stroke,lw){rr(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.stroke()}}
function line(x1,y1,x2,y2,c,w){ctx.strokeStyle=c;ctx.lineWidth=w||1;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
const MET='#dfe6ee',MET2='#aab4bf',DARK='#6e7781',WOOD='#d9924f',WOOD2='#a8652e',HI='#ffffff';
function drawWeapon(k,p){
  ctx.save();ctx.globalAlpha=1;ctx.lineJoin='round';ctx.lineCap='round';
  if(p.flash>0&&MUZ[k])ctx.translate(-3,0);
  if(k==='pistol'){
    poly([[-3,-1],[5,-1],[3,10],[-5,10]],DARK,MET2,1);                 // crosse
    line(-2,3,2,3,MET2,1);line(-3,6,1,6,MET2,1);
    ctx.strokeStyle=MET2;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(8,0,3.5,0,PI);ctx.stroke(); // pontet
    rrf(-4,-3,24,4,1.5,MET2);                                          // carcasse
    rrf(-5,-10,30,7,2,MET,HI,.8);                                      // culasse
    for(let x=-3;x<5;x+=2)line(x,-9,x,-4.5,MET2,.8);                   // stries
    line(5,-8.5,22,-8.5,HI,1);rrf(23,-12,2,2,.5,HI);                    // reflet + guidon
  }else if(k==='rifle'){
    poly([[-34,-7],[-10,-8],[-10,0],[-31,6],[-35,4]],WOOD,WOOD2,1);    // crosse bois
    line(-30,-3,-14,-5,WOOD2,1);
    poly([[0,-1],[6,-1],[4,10],[-2,10]],DARK,MET2,1);                  // poignée
    ctx.fillStyle='#e0703a';ctx.beginPath();ctx.moveTo(12,-1);ctx.quadraticCurveTo(15,8,22,15);ctx.lineTo(28,12);ctx.quadraticCurveTo(21,6,19,-1);ctx.closePath();ctx.fill(); // chargeur courbe
    ctx.strokeStyle='#ffb27a';ctx.lineWidth=1;ctx.stroke();
    rrf(-11,-9,34,9,2,MET,MET2,1);line(-8,-7,20,-7,HI,1);              // boîtier
    rrf(23,-8,18,7,2.5,WOOD,WOOD2,1);line(26,-6,38,-6,'#f0b27a',1);     // garde-main bois
    rrf(23,-12,20,3,1,MET2);                                           // tube à gaz
    rrf(41,-7,19,3,1,MET,MET2,.8);rrf(52,-13,2,6,.5,MET);               // canon + guidon
    rrf(58,-8,4,5,1,MET2);                                             // cache-flamme
  }else if(k==='shotgun'){
    poly([[-30,-6],[-8,-8],[-8,0],[-28,5],[-31,3]],WOOD,WOOD2,1);
    poly([[-2,-1],[4,-1],[2,9],[-4,9]],WOOD2,WOOD,1);
    rrf(-9,-10,20,10,2,MET,MET2,1);line(-6,-8,8,-8,HI,1);
    rrf(11,-9,47,5,2,MET,MET2,.8);line(13,-8,55,-8,HI,.8);            // canon
    rrf(11,-4,38,4,2,MET2);                                            // tube magasin
    rrf(20,-5,17,7,3,WOOD,WOOD2,1);for(let x=23;x<35;x+=3)line(x,-4,x,1,WOOD2,1); // pompe striée
    rrf(55,-11,2,3,.5,HI);
  }else if(k==='blower'){
    poly([[-4,-1],[3,-1],[1,10],[-6,10]],DARK,MET2,1);rrf(-14,-11,30,12,5,'#3fa86a','#1e5e3a',1);line(-10,-8,12,-8,'#8ff0b8',1);
    poly([[16,-12],[46,-17],[46,6],[16,1]],'#2c8a55','#1e5e3a',1);for(let x=22;x<44;x+=6)line(x,-12,x,2,'#8ff0b8',.8);
  }else if(k==='laser'){
    poly([[-3,-1],[4,-1],[2,10],[-5,10]],DARK,MET2,1);rrf(-12,-11,40,11,3,'#e8eef8','#7a8aa0',1);rrf(-6,-9,18,4,2,'#2ef2ff');
    rrf(28,-9,14,5,2,MET,MET2,.8);ctx.fillStyle='#2ef2ff';ctx.beginPath();ctx.arc(44,-6.5,3+Math.sin(performance.now()/90),0,7);ctx.fill();
  }else if(k==='bazooka'){
    rrf(-32,-14,66,13,5,'#9cc25e','#cfe89a',1.2);                       // tube
    rrf(-36,-16,8,17,3,'#7a9a46','#cfe89a',1);                          // évasement arrière
    rrf(-8,-15,5,15,1,'#cfe89a');rrf(18,-15,5,15,1,'#cfe89a');           // colliers
    rrf(-2,-22,10,7,2,DARK,MET2,1);rrf(8,-21,4,3,1,'#7ff');             // viseur
    poly([[-2,-1],[5,-1],[3,9],[-4,9]],DARK,MET2,1);                    // poignée
    if(!p.weap||p.weap.ammo>0){poly([[34,-12],[40,-12],[50,-7.5],[40,-3],[34,-3]],'#e9eef3',MET2,1);poly([[45,-10],[50,-7.5],[45,-5]],'#ff4a3a')} // roquette
    line(-28,-11,30,-11,'#e4f5c6',1);
  }else if(k==='knife'){
    rrf(-6,-3.5,13,7,3,'#3a2a1c','#8a6a4a',1);ctx.fillStyle='#c9a36a';ctx.beginPath();ctx.arc(-2,0,1,0,7);ctx.arc(3,0,1,0,7);ctx.fill();
    rrf(7,-5.5,3,11,1,MET2);
    poly([[10,-3.5],[28,-2.5],[34,0],[10,3]],MET,HI,1);line(11,-2,29,-1.5,HI,1.2);
  }else if(k==='sword'){
    rrf(-10,-3,16,6,2,'#2a2f3a','#7a8394',1);for(let x=-8;x<5;x+=4){line(x,-3,x+2,3,'#c9b27a',1);line(x+2,-3,x,3,'#c9b27a',1)} // poignée tressée
    ctx.fillStyle='#ffd23a';ctx.beginPath();ctx.ellipse(8,0,3,8,0,0,7);ctx.fill();                                   // garde
    if(p.ph===2){ctx.globalAlpha=.35;ctx.fillStyle='#bff';ctx.beginPath();ctx.moveTo(11,-9);ctx.quadraticCurveTo(45,-16,78,-6);ctx.lineTo(78,4);ctx.quadraticCurveTo(45,-2,11,6);ctx.fill();ctx.globalAlpha=1}
    ctx.fillStyle=MET;ctx.beginPath();ctx.moveTo(11,-3);ctx.quadraticCurveTo(45,-6,74,-2);ctx.lineTo(78,1);ctx.quadraticCurveTo(45,0,11,3);ctx.closePath();ctx.fill(); // lame courbe
    ctx.strokeStyle=HI;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(13,-1.5);ctx.quadraticCurveTo(45,-4,72,-1);ctx.stroke();
  }else if(k==='bow'){
    const c=p.charge||0,pull=-4-c*16;
    ctx.strokeStyle='#c98a4b';ctx.lineWidth=3.4;ctx.beginPath();ctx.arc(-10,0,24,-1.15,1.15);ctx.stroke();
    ctx.strokeStyle='#7a4f27';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(-10,0,24,-1.15,1.15);ctx.stroke();
    const tx=-10+24*Math.cos(1.15),ty=24*Math.sin(1.15);ctx.strokeStyle='#f2f2f2';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(tx,-ty);ctx.lineTo(pull,0);ctx.lineTo(tx,ty);ctx.stroke();
    if(!(p.cdA>0)){ctx.strokeStyle='#e8c690';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(pull,0);ctx.lineTo(24,0);ctx.stroke();ctx.fillStyle='#dfe6ee';ctx.beginPath();ctx.moveTo(29,0);ctx.lineTo(22,-3.5);ctx.lineTo(22,3.5);ctx.fill()}
  }else if(k==='mines'){
    drawMineShape(6,2,1,true);
  }
  if(p.flash>0&&MUZ[k]){const[mx,my]=MUZ[k];ctx.fillStyle='#fff6a0';ctx.beginPath();for(let i=0;i<10;i++){const a=i*PI/5,r=i%2?5:(k==='shotgun'||k==='bazooka'?20:14);ctx.lineTo(mx+10+Math.cos(a)*r*1.3,my+Math.sin(a)*r*.8)}ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(mx+4,my,4,0,7);ctx.fill()}
  ctx.restore();
}
function drawMineShape(x,y,s,lit){
  ctx.fillStyle='#b8c0c8';ctx.beginPath();ctx.ellipse(x,y,11*s,4*s,0,0,7);ctx.fill();
  ctx.fillStyle='#dfe6ee';ctx.beginPath();ctx.ellipse(x,y-3*s,8*s,5*s,0,PI,0);ctx.fill();
  ctx.fillStyle='#8a929c';ctx.fillRect(x-2*s,y-10*s,4*s,3*s);
  if(lit){ctx.fillStyle='#ff3b3b';ctx.beginPath();ctx.arc(x,y-11*s,2.2*s,0,7);ctx.fill()}
}
function drawGrenade(x,y,a,blink){
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  ctx.fillStyle='#7fcf45';ctx.beginPath();ctx.ellipse(0,1,8,10,0,0,7);ctx.fill();
  ctx.strokeStyle='#4f8f25';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-8,1);ctx.lineTo(8,1);ctx.moveTo(-6,-5);ctx.lineTo(6,-5);ctx.moveTo(-6,7);ctx.lineTo(6,7);ctx.moveTo(0,-9);ctx.lineTo(0,11);ctx.stroke();
  ctx.fillStyle='#c9d1d9';ctx.fillRect(-3,-13,6,4);ctx.fillRect(1,-12,7,2);
  ctx.strokeStyle='#ffd23a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(-5,-12,3,0,7);ctx.stroke();
  ctx.fillStyle='#c6ff9a';ctx.beginPath();ctx.ellipse(-3,-3,2,3,0,0,7);ctx.fill();
  if(blink){ctx.fillStyle='#ff3b3b';ctx.beginPath();ctx.arc(0,-15,3,0,7);ctx.fill()}
  ctx.restore();
}

/* ---------- rendu jeu ---------- */
/* ---------- ventilateurs ---------- */
function fanArt(f,T,inv){
  const uh=Math.min(32,f.h*.2),bx=f.x,by=f.y+f.h-uh,cx=f.x+f.w/2;
  // colonne d'air : dégradé calculé une seule fois par ventilateur
  if(!f._g||f._gy!==by){f._g=ctx.createLinearGradient(0,by,0,f.y);f._g.addColorStop(0,'rgba(170,225,255,.22)');f._g.addColorStop(1,'rgba(170,225,255,0)');f._gy=by}
  ctx.fillStyle=f._g;ctx.fillRect(bx+3,f.y,f.w-6,f.h-uh);
  // traits d'air regroupés en 3 tracés (au lieu d'un par trait) : beaucoup moins coûteux
  const n=Math.max(6,Math.round(f.w/7));ctx.lineCap='round';
  for(let band=0;band<3;band++){ctx.beginPath();
    for(let i=0;i<n;i++){const u=((i*.618+.13)%1),ph=(T*(.9+u*.5)+i*.37)%1;const a=Math.sin(ph*PI);if(a<(band===0?.66:band===1?.33:0)||a>=(band===0?2:band===1?.66:.33))continue;
      const x=bx+8+u*(f.w-16)+Math.sin(T*3+i)*6*ph,y=by-ph*(f.h-uh),len=18+ph*22;ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.sin(T*4+i)*5,y-len/2,x,y-len)}
    ctx.globalAlpha=band===0?.85:band===1?.55:.25;ctx.strokeStyle='#d6f2ff';ctx.lineWidth=3;ctx.stroke()}
  ctx.globalAlpha=1;
  if(inv)return;
  ctx.fillStyle='#5b6b7a';rr(bx,by,f.w,uh,6);ctx.fill();ctx.strokeStyle='#cfe6ff';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#1e2a36';ctx.fillRect(bx+4,by+3,f.w-8,uh-6);
  const nb=Math.max(3,Math.round(f.w/22));ctx.fillStyle='#cfe6ff';ctx.beginPath();
  for(let i=0;i<nb;i++){const a=T*14+i*(2*PI/nb),xx=cx+Math.cos(a)*(f.w/2-10),rw=Math.abs(Math.sin(a))*9+2;ctx.moveTo(xx+rw,by+uh/2);ctx.ellipse(xx,by+uh/2,rw,Math.max(2,uh/2-5),0,0,7)}ctx.fill();
  ctx.beginPath();ctx.arc(cx,by+uh/2,4,0,7);ctx.fill();
}
function drawFans(L,T){for(const f of L||[])fanArt(f,T,f.inv)}
/* ---------- blocs cassables ---------- */
// ---- caisse en bois : planches, cadre, clous ; dégâts réalistes (fentes dans le sens du bois, éclats, planches enfoncées)
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function crateDamage(k){
  if(k.dmgF)return k.dmgF;const R=rng(k.seed||1),F=[],planks=3;
  // fentes le long des planches (le bois se fend dans le sens des fibres)
  [.88,.74,.6,.5,.4].forEach((th,n)=>{const pl=Math.floor(R()*planks),y0=(pl+.25+R()*.5)/planks,x0=R()<.5?.08:.92,dir=x0<.5?1:-1,len=.3+R()*.4,pts=[[x0,y0]];
    let x=x0,y=y0;const steps=4+Math.floor(R()*3);for(let s=0;s<steps;s++){x+=dir*len/steps;y+=(R()-.5)*.06;pts.push([x,y])}
    const br=R()<.6?{at:Math.floor(steps/2),dx:dir*(.08+R()*.1),dy:(R()<.5?-1:1)*(.08+R()*.08)}:null;F.push({t:'crack',th,pts,br})});
  // éclats arrachés sur les bords / coins
  [.62,.42,.26].forEach(th=>{const c=Math.floor(R()*4),sz=.14+R()*.12,cx=c%2?1:0,cy=c>1?1:0,pts=[];
    const n=5;for(let q=0;q<n;q++){const a=q/(n-1);pts.push([cx+(cx?-1:1)*sz*(a<.5?a*2:1)*(.7+R()*.5),cy+(cy?-1:1)*sz*(a<.5?1:(1-a)*2)*(.7+R()*.5)])}
    F.push({t:'chip',th,pts,c:[cx,cy]})});
  // planches enfoncées : trou sombre aux bords déchiquetés
  // planche cassée : morceau manquant entre deux joints, bouts déchiquetés dans le sens du bois
  [.32,.16].forEach((th,n)=>{const pl=(Math.floor(R()*planks)+n)%planks,x0=.16+R()*.22,x1=x0+.28+R()*.3,yt=pl/planks,yb=(pl+1)/planks,L=[],Rt=[];
    const m=5;for(let q=0;q<=m;q++){const v=yt+(yb-yt)*q/m;L.push([x0+(q%2?R()*.12:R()*.03),v]);Rt.push([x1-(q%2?R()*.12:R()*.03),v])}
    F.push({t:'hole',th,L,Rt:Rt.reverse()})});
  return k.dmgF=F;
}
function crateArt(r,ratio,flash,ghost,k){
  const s=Math.min(r.w,r.h)/46,X=r.x,Y=r.y,Wd=r.w,Hd=r.h,P=(u,v)=>[X+u*Wd,Y+v*Hd];
  const j=k&&k.hit>0?Math.sin(k.hit*90)*2.2*s:0;ctx.save();ctx.translate(j,0);
  if(!ghost){
    // planches
    const planks=3,ph=Hd/planks,shade=['#9a6434','#a86e3a','#93602f'];
    for(let i=0;i<planks;i++){ctx.fillStyle=shade[i];ctx.fillRect(X,Y+i*ph,Wd,ph);
      ctx.strokeStyle='rgba(70,38,12,.35)';ctx.lineWidth=1;ctx.beginPath();for(let g=1;g<4;g++){const gy=Y+i*ph+ph*g/4+Math.sin(i*3+g)*1.5;ctx.moveTo(X+2,gy);ctx.bezierCurveTo(X+Wd*.3,gy-2,X+Wd*.6,gy+2,X+Wd-2,gy)}ctx.stroke();
      ctx.strokeStyle='#5c3512';ctx.lineWidth=1.4*s;ctx.beginPath();ctx.moveTo(X,Y+i*ph);ctx.lineTo(X+Wd,Y+i*ph);ctx.stroke()}
    // cadre et renfort diagonal
    const f=6*s;ctx.fillStyle='#c98a4b';ctx.fillRect(X,Y,Wd,f);ctx.fillRect(X,Y+Hd-f,Wd,f);ctx.fillRect(X,Y,f,Hd);ctx.fillRect(X+Wd-f,Y,f,Hd);
    ctx.strokeStyle='#e3a865';ctx.lineWidth=1;ctx.strokeRect(X+.5,Y+.5,Wd-1,Hd-1);ctx.strokeRect(X+f,Y+f,Wd-2*f,Hd-2*f);
    ctx.save();ctx.beginPath();ctx.rect(X+f,Y+f,Wd-2*f,Hd-2*f);ctx.clip();ctx.strokeStyle='#c98a4b';ctx.lineWidth=f;ctx.beginPath();ctx.moveTo(X+f,Y+Hd-f);ctx.lineTo(X+Wd-f,Y+f);ctx.stroke();
    ctx.strokeStyle='#e3a865';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X+f,Y+Hd-f-f/2);ctx.lineTo(X+Wd-f-f/2,Y+f);ctx.stroke();ctx.restore();
    ctx.fillStyle='#4a3a2c';for(const[u,v]of[[.07,.07],[.93,.07],[.07,.93],[.93,.93]]){const[a,b]=P(u,v);ctx.beginPath();ctx.arc(a,b,1.6*s,0,7);ctx.fill()}
    if(flash){ctx.fillStyle='rgba(255,230,190,.25)';ctx.fillRect(X,Y,Wd,Hd)}
  }
  if(k&&ratio<1){
    for(const d of crateDamage(k)){if(ratio>d.th)continue;
      if(d.t==='crack'){const pts=d.pts.map(([u,v])=>P(u,v));
        // fente effilée : large au départ, fine au bout
        const taper=(ps,w0)=>{const n=ps.length,Lft=[],Rgt=[];ps.forEach(([a,b],i)=>{const[c,e]=ps[Math.min(i+1,n-1)],[g,h]=ps[Math.max(i-1,0)];let nx=-(e-h),ny=c-g;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;const w=w0*(1-i/(n-1))+.25;Lft.push([a+nx*w,b+ny*w]);Rgt.push([a-nx*w,b-ny*w])});
          ctx.beginPath();Lft.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));Rgt.reverse().forEach(([a,b])=>ctx.lineTo(a,b));ctx.closePath();ctx.fill()};
        ctx.fillStyle='rgba(255,215,165,.45)';taper(pts.map(([a,b])=>[a,b+1.3*s]),1.5*s);
        ctx.fillStyle='#24120500'.slice(0,7);ctx.fillStyle='#241205';taper(pts,1.6*s);
        if(d.br){const[a,b]=pts[d.br.at];taper([[a,b],[a+d.br.dx*Wd*.5,b+d.br.dy*Hd*.5],[a+d.br.dx*Wd,b+d.br.dy*Hd]],1.1*s)}}
      else if(d.t==='chip'){const pts=d.pts.map(([u,v])=>P(u,v)),[cu,cv]=P(d.c[0],d.c[1]);
        ctx.fillStyle='#000';ctx.beginPath();ctx.moveTo(cu,cv);pts.forEach(([a,b])=>ctx.lineTo(a,b));ctx.closePath();ctx.fill();
        ctx.strokeStyle='#f0c48c';ctx.lineWidth=1.3;ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke()}
      else if(d.t==='hole'){const Lp=d.L.map(([u,v])=>P(u,v)),Rp=d.Rt.map(([u,v])=>P(u,v));
        ctx.save();ctx.beginPath();ctx.rect(X+6*s,Y,Wd-12*s,Hd);ctx.clip();
        const gr=ctx.createLinearGradient(0,Lp[0][1],0,Lp[Lp.length-1][1]);gr.addColorStop(0,'#0b0603');gr.addColorStop(1,'#2a170a');
        ctx.fillStyle=gr;ctx.beginPath();Lp.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));Rp.forEach(([a,b])=>ctx.lineTo(a,b));ctx.closePath();ctx.fill();
        ctx.strokeStyle='#f0c48c';ctx.lineWidth=1.3;ctx.beginPath();Lp.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();ctx.beginPath();Rp.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();
        ctx.restore()}}
  }
  ctx.restore();
}
function brkSupported(k){const y=k.y+k.h;if(G.floor&&GYmin(k.x+3,k.x+k.w-3)<=y+1.5)return true;
  for(const r of G.plats)if(r.x<k.x+k.w-3&&r.x+r.w>k.x+3&&r.y>=y-2&&r.y<=y+2)return true;
  for(const b of G.blocks)if(b!==k&&b.x<k.x+k.w-3&&b.x+b.w>k.x+3&&b.y>=y-2&&b.y<=y+2)return true;return false}
function updBrk(dt){
  const list=G.brk.filter(k=>!k.dead).sort((a,b)=>(b.y+b.h)-(a.y+a.h));
  for(const k of list){
    if(!k.vy&&brkSupported(k))continue;
    k.vy=Math.min((k.vy||0)+2600*(G.mod.g||1)*dt,1400);const prevB=k.y+k.h;k.y+=k.vy*dt;
    const ly=landOn(k,prevB);
    if(ly!==null){k.y=ly-k.h;if(k.vy>500){puff(k.x+k.w/2,ly,'#c98a4b',6);SFX.thud()}k.vy=0;for(const p of G.players)if(!p.out&&ov(k,p)){p.y=k.y-p.h;p.vy=Math.min(p.vy,0)}}
    else for(const p of G.players)if(!p.out&&k.vy>350&&ov(k,p)&&p.y>k.y){k.hitP=k.hitP||new Set();if(!k.hitP.has(p)){k.hitP.add(p);hurt(p,20,Math.sign(p.x+p.w/2-(k.x+k.w/2))||1,.2,450,'#c98a4b')}}
    if(k.y>H+100)k.dead=true;
  }
}
function drawBrk(){for(const k of G.brk){if(k.dead)continue;k.hit=Math.max(0,k.hit-1/60);const ratio=k.hp/60,stage=crateDamage(k).filter(d=>ratio<=d.th).length,key=stage+':'+(k.hit>.06)+':'+cv.width+':'+k.w;
  if(k.ckey!==key){k.ckey=key;const pad=4,c=document.createElement('canvas'),sc=DPR*S;c.width=Math.ceil((k.w+pad*2)*sc);c.height=Math.ceil((k.h+pad*2)*sc);const x=c.getContext('2d');x.setTransform(sc,0,0,sc,0,0);
    const o=ctx;ctx=x;crateArt({x:pad,y:pad,w:k.w,h:k.h},ratio,k.hit>.06,k.inv,{seed:k.seed,dmgF:k.dmgF,hit:0});ctx=o;k.cimg=c}
  const j=k.hit>0?Math.sin(k.hit*90)*2.2*(k.w/46):0;ctx.drawImage(k.cimg,k.x-4+j,k.y-4,k.w+8,k.h+8)}}
/* ---------- décor mobile ---------- */
function refreshLists(){G.blocks=G.sBlocks.concat(G.pBlocks||[],G.dyn.filter(d=>d.k==='block'&&(d.st==='solid'||d.st==='blink')));G.plats=G.sPlats.concat(G.pPlats||[],G.xPlats||[],G.dyn.filter(d=>d.k==='frag'&&(d.st==='idle'||d.st==='crack')))}
function debris(d){const col=d.k==='block'?'#ff5cf0':'#a98bff';for(let i=0;i<22;i++)G.parts.push({x:rnd(d.x,d.x+d.w),y:rnd(d.y,d.y+d.h),vx:rnd(-260,260),vy:rnd(-420,-60),t:rnd(.4,.9),col,r:rnd(4,9)});SFX.crack()}
function landOn(d,prevB){
  for(const b of G.blocks)if(b!==d&&d.x+d.w>b.x+2&&d.x<b.x+b.w-2&&prevB<=b.y+1&&d.y+d.h>=b.y)return b.y;
  for(const r of G.plats)if(d.x+d.w>r.x+2&&d.x<r.x+r.w-2&&prevB<=r.y+1&&d.y+d.h>=r.y)return r.y;
  if(G.floor){const g=GYmin(d.x,d.x+d.w);if(d.y+d.h>=g)return g}return null}
function hasSupport(d){const pr={x:d.x+4,y:d.y+d.h,w:d.w-8,h:3};if(G.floor&&d.y+d.h>=GYmin(d.x+4,d.x+d.w-4)-2)return true;for(const b of G.blocks)if(b!==d&&ov(pr,b))return true;for(const r of G.plats)if(ov(pr,{x:r.x,y:r.y,w:r.w,h:3}))return true;return false}
function updDyn(dt){
  const m=G.mod,on=prefs.dyn!==false||m.dyn;
  if(on){G.dynT-=dt*(m.dyn||1);
    if(G.dynT<=0){G.dynT=rnd(4,7);const nb=G.dyn.filter(d=>d.k==='block').length,nf=G.dyn.filter(d=>d.k==='frag').length;
      if(Math.random()<.6||m.dyn){const nbx=(G.props||[]).filter(o=>o.kind==='box'&&!o.dead).length+G.dyn.filter(d=>d.k==='drop').length;if(nbx<(m.dyn?7:3)){const w=rnd(60,110);G.dyn.push({k:'drop',t:1.1,x:rnd(Math.max(60,(G.wl??0)+20),Math.min(W-60,(G.wr??W)-20)-w),w,h:rnd(42,62)})}}
      else if(nf<2){const w=rnd(140,220);for(let k=0;k<14;k++){const x=rnd(80,W-80-w),y=rnd(190,H-170),r={x,y:y-90,w,h:110};
        if(![...G.blocks,...G.plats,...G.spikes,...G.lava].some(o=>ov(r,o))&&!G.players.some(p=>!p.out&&ov(r,p))){G.dyn.push({k:'frag',st:'appear',t:.6,x,y,w,h:12});break}}}}}
  for(const d of G.dyn){d.t-=dt;
    if(d.k==='drop'){if(d.t<=0){d.dead=true;const y0=(G.wt??0)-d.h-10,o=mkProp('box',d.x,y0,d.w,d.h,{brk:true,hp:90,life:rnd(12,16),seed:Math.floor(Math.random()*9999)});
        o.sleep=false;const h=G.prH||STEP/2,v=420,tw=rnd(-1.2,1.2);o.P.forEach((q,i)=>{q.py=q.y-v*h;q.px=q.x-(i<2?tw:-tw)*h*20});G.props.push(o);G.brk.push(o);SFX.thunk&&SFX.thunk()}continue}
    if(d.k==='block'){
      if(d.st==='warn'){if(d.t<=0)d.st='fall'}
      else if(d.st==='fall'){d.vy=Math.min(d.vy+2600*(m.g||1)*dt,1500);const prevB=d.y+d.h;d.y+=d.vy*dt;d.hit=d.hit||new Set();
        for(const p of G.players)if(!p.out&&d.vy>300&&!d.hit.has(p)&&ov(d,p)){d.hit.add(p);hurt(p,35,Math.sign(p.x+p.w/2-(d.x+d.w/2))||1,.3,650,'#ff5cf0')}
        const ly=landOn(d,prevB);
        if(ly!==null){d.y=ly-d.h;const hard=d.vy>500;d.vy=0;d.st='solid';d.t=d.life;if(hard){G.shake=Math.max(G.shake,7);SFX.thud()}puff(d.x+6,d.y+d.h,'#ff5cf0',5);puff(d.x+d.w-6,d.y+d.h,'#ff5cf0',5);
          for(const p of G.players)if(!p.out&&ov(d,p)){p.y=d.y-p.h;p.vy=Math.min(p.vy,0)}}
        if(d.y>H+200)d.dead=true}
      else{if(!hasSupport(d)){d.st='fall';d.hit=new Set()}else if(d.st==='solid'&&d.t<=1.5)d.st='blink';else if(d.st==='blink'&&d.t<=0){d.dead=true;debris(d)}}
    }else{
      if(d.st==='appear'){if(d.t<=0)d.st='idle'}
      else if(d.st==='idle'){if(G.players.some(p=>!p.out&&p.onG&&p.platRef===d)){d.st='crack';d.t=.7;SFX.crack()}}
      else if(d.st==='crack'&&d.t<=0){d.dead=true;SFX.crack();const n=3,pw=d.w/n;for(let i=0;i<n;i++){const o=mkProp('plank',d.x+i*pw+2,d.y,pw-4,12,{hp:40,life:rnd(5,7),frag:true});o.sleep=false;o.hung=false;
          const h=G.prH||STEP/2,sp=(i-1)*90;o.P.forEach(q=>{q.px=q.x-sp*h;q.py=q.y+60*h});G.props.push(o)}for(let i=0;i<8;i++)G.parts.push({x:rnd(d.x,d.x+d.w),y:d.y,vx:rnd(-160,160),vy:rnd(-200,0),t:rnd(.3,.6),col:'#ffd60a',r:rnd(2,3.5)})}
    }}
  if(G.dyn.some(d=>d.dead))G.dyn=G.dyn.filter(d=>!d.dead);
  refreshLists();
}
function drawDyn(){const cast=castMode();
  for(const d of G.dyn){
    if(d.k==='drop'){const a=Math.floor(d.t*10)%2?.95:.4,cx=d.x+d.w/2,y0=(G.wt??0)+8;ctx.save();ctx.globalAlpha=a;ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.moveTo(cx-14,y0);ctx.lineTo(cx+14,y0);ctx.lineTo(cx,y0+18);ctx.fill();
      const gy=surfUnder(cx,y0+20,H)??H;ctx.globalAlpha=.35*a;ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.ellipse(cx,gy-2,d.w*.55*(1.1-d.t*.4),5,0,0,7);ctx.fill();ctx.restore();continue}
    if(d.k!=='frag')continue;
    const a=d.st==='appear'?1-d.t/.6:1,jx=d.st==='crack'?rnd(-3,3):0;ctx.save();ctx.globalAlpha=a;
    ctx.fillStyle='rgba(255,214,10,.10)';ctx.fillRect(d.x+jx,d.y,d.w,d.h);if(!cast){ctx.shadowColor='#ffd60a';ctx.shadowBlur=10}ctx.strokeStyle='#ffe066';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(d.x+jx,d.y);ctx.lineTo(d.x+d.w+jx,d.y);ctx.stroke();ctx.shadowBlur=0;
    ctx.strokeStyle='rgba(255,214,10,.55)';ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(d.x+jx,d.y+d.h);ctx.lineTo(d.x+d.w+jx,d.y+d.h);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#ffd60a';for(let i=1;i<3;i++){ctx.fillRect(d.x+d.w*i/3-1+jx,d.y+2,2,d.h-4)}
    if(d.st==='crack'){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();for(let i=1;i<4;i++){const x=d.x+d.w*i/4+jx;ctx.moveTo(x,d.y);ctx.lineTo(x+6,d.y+5);ctx.lineTo(x-4,d.y+d.h)}ctx.stroke()}
    ctx.restore()}
}
let lvlCache=null,lvlKey='';
function drawStaticLevel(c){
  c.shadowColor='#00f0ff';c.shadowBlur=14;
  for(const r of G.sPlats){if(r.inv)continue;const e=r.ty||0;c.fillStyle='rgba(120,220,255,.07)';c.beginPath();c.moveTo(r.x,r.y);c.lineTo(r.x+r.w,r.y+e);c.lineTo(r.x+r.w,r.y+e+r.h);c.lineTo(r.x,r.y+r.h);c.closePath();c.fill();c.strokeStyle='#bff9ff';c.lineWidth=5;c.beginPath();c.moveTo(r.x,r.y);c.lineTo(r.x+r.w,r.y+e);c.stroke()}
  c.shadowColor='#4cc8ff';
  for(const b of G.sBlocks){if(b.inv)continue;c.fillStyle='rgba(0,240,255,.05)';c.fillRect(b.x,b.y,b.w,b.h);c.strokeStyle='rgba(110,200,255,.85)';c.lineWidth=3.5;c.strokeRect(b.x,b.y,b.w,b.h);
    c.strokeStyle='#bff9ff';c.lineWidth=5;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x+b.w,b.y);c.stroke()}
  c.shadowColor='#ff2e63';c.fillStyle='#fff2f5';for(const sp of G.spikes){if(sp.inv)continue;const o=ctx;ctx=c;spikesPath(sp.x,sp.y,sp.w,sp.h);ctx=o;c.fill()}
  if(G.floor&&!map().floorInv){c.shadowColor='#bf6';c.strokeStyle='rgba(200,255,120,.8)';c.lineWidth=5;c.lineJoin='round';c.beginPath();fpWorld().forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
  c.shadowBlur=0;
}
function drawLevel(){
  const key=G.round+':'+cv.width+'x'+cv.height+':'+fpVer;
  if(lvlKey!==key||!lvlCache){lvlKey=key;lvlCache=document.createElement('canvas');lvlCache.width=cv.width;lvlCache.height=cv.height;const c=lvlCache.getContext('2d');c.setTransform(DPR*S,0,0,DPR*S,0,0);drawStaticLevel(c)}
  ctx.drawImage(lvlCache,0,0,W,H);drawStal();drawZone();
  for(const l of G.lava)if(!l.inv)drawLavaPool(l);
}
function drawCrate(it){const s=1+it.pop*1.2,x=it.x+18,y=it.y+18;ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='#7a4f27';ctx.fillRect(-18,-18,36,36);ctx.fillStyle='#2ef2ff';ctx.fillRect(-13,-13,26,26);ctx.strokeStyle='#7a4f27';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-13,-13);ctx.lineTo(13,13);ctx.moveTo(13,-13);ctx.lineTo(-13,13);ctx.stroke();
  ctx.strokeStyle='#c88a4a';ctx.lineWidth=2;ctx.strokeRect(-18,-18,36,36);ctx.restore()}
function drawHUD(){
  const n=G.players.length,cw=Math.min(240,(W-120)/n-14),gap=(W-cw*n)/(n+1);
  G.players.forEach((p,k)=>{
    const x=gap+k*(cw+gap)+(k>=n/2&&n>1?30:-30)*(n%2?0:1),y=14;
    ctx.fillStyle='rgba(0,0,0,.6)';rr(x,y,cw,62,14);ctx.fill();ctx.strokeStyle=p.col;ctx.lineWidth=3;ctx.stroke();
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle=p.out?'#666':p.col;ctx.font='900 19px system-ui';ctx.fillText(p.name,x+12,y+24);if(p.team!=null){ctx.fillStyle=TEAMS[p.team].c;ctx.fillRect(x+4,y+10,4,42)}
    if(G.gm==='king'&&G.zt){const f=Math.min(1,G.zt[k]/KING_T);ctx.fillStyle='#3a3020';rr(x+12,y+64,cw-24,7,3);ctx.fill();if(f>0){ctx.fillStyle='#ffd23a';rr(x+12,y+64,(cw-24)*f,7,3);ctx.fill()}}
    const hp=Math.max(0,p.hp)/(G.mod.hp||100);ctx.fillStyle='#2a2a2a';rr(x+12,y+32,cw-24,10,5);ctx.fill();
    if(hp>0){ctx.fillStyle=hp>.5?'#4dff6a':hp>.25?'#ffd23a':'#ff3b3b';rr(x+12,y+32,(cw-24)*hp,10,5);ctx.fill()}
    for(let i=0;i<winTo();i++){ctx.fillStyle=i<G.score[k]?'#ffd23a':'#3a3a3a';ctx.beginPath();ctx.arc(x+18+i*14,y+52,5,0,7);ctx.fill()}
    if(p.out){ctx.fillStyle='#ff3b3b';ctx.font='900 14px system-ui';ctx.textAlign='right';ctx.fillText('MORT',x+cw-12,y+24)}
    else if(p.weap){ctx.save();ctx.translate(x+cw-78,y+20);ctx.scale(.62,.62);drawWeapon(p.weap.k,{col:'#fff',flash:0,ph:0,weap:p.weap});ctx.restore();ctx.fillStyle='#fff';ctx.font='900 15px system-ui';ctx.textAlign='right';ctx.fillText(isFinite(p.weap.ammo)?'×'+p.weap.ammo:'∞',x+cw-12,y+58)}
  });
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(G.phase==='count'){if(G.gm!=='classic')big(gmNow().n,H*.18,34,'#ffd23a');big('MANCHE '+G.round,H*.3,64,'#fff');big(G.mod.n,H*.42,40,'#2ef2ff');if(G.mod.d)big(G.mod.d,H*.5,26,'#aaa');big(''+Math.max(1,Math.ceil(G.pt)),H*.66,110,'#ffd23a')}
  if(G.phase==='fight'&&G.goT>0)big('BAGARRE !',H*.4,90*(1+(G.goT-.6)*.3),'#ffd23a');
  if(G.phase==='end')big(G.winTeam!=null?`Les ${TEAMS[G.winTeam].n} remportent la manche`:G.winner?`${G.winner.name} remporte la manche`:'Égalité',H*.4,56,G.winTeam!=null?TEAMS[G.winTeam].c:G.winner?G.winner.col:'#fff');
  if(G.feed&&G.feed.length){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 26px system-ui';G.feed.forEach((f,i)=>{const y=104+i*36;ctx.globalAlpha=Math.min(1,f.t*2);const w2=ctx.measureText(f.s).width+28;
    ctx.fillStyle='rgba(0,0,0,.6)';rr(W/2-w2/2,y-17,w2,34,17);ctx.fill();ctx.fillStyle=f.c;ctx.fillText(f.s,W/2,y+1)});ctx.globalAlpha=1}
}
function big(t,y,s,col){ctx.font=`900 ${Math.round(s)}px system-ui`;ctx.lineWidth=8;ctx.strokeStyle='#000';ctx.strokeText(t,W/2,y);ctx.fillStyle=col;ctx.fillText(t,W/2,y)}
function drawGame(){const _t0=performance.now();G.kind==='trial'?trialDraw():drawGame0();perf.draw=perf.draw*.9+(performance.now()-_t0)*.1}
function drawGame0(){
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  ctx.save();if(G.shake>0&&!castMode())ctx.translate((Math.random()-.5)*G.shake,(Math.random()-.5)*G.shake);
  drawFans(G.fans,G.time);drawLevel();drawThemeBack();drawMoving();drawProps();drawDyn();
  {const cast=castMode();for(const it of G.items){if(it.k==='weapon'){const cx=it.x+20,cy=it.y+11,bob=it.vy===0?Math.sin(G.time*3+it.x)*2.5:0;ctx.save();if(!cast){ctx.shadowColor='rgba(255,255,255,.7)';ctx.shadowBlur=8}
      ctx.translate(cx-10,cy-3+bob);ctx.scale(.85,.85);drawWeapon(it.wk,{col:'#fff',flash:0,ph:0});ctx.restore()}
    else drawBarrel(it,cast)}}
  for(const m of G.mines){drawMineShape(m.x+m.w/2,m.y+m.h-4,1.05,m.arm>0||Math.floor(m.t*4)%2===0);if(m.arm<=0){ctx.globalAlpha=.25+.2*Math.sin(m.t*8);ctx.strokeStyle='#ff3b3b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.x+m.w/2,m.y,28,PI,0);ctx.stroke();ctx.globalAlpha=1}}
  for(const g of G.gren)drawGrenade(g.x,g.y,g.a,Math.floor(g.t*(g.t<.5?16:6))%2===1);
  ctx.lineCap='round';
  for(const b of G.bul){if(b.laser){ctx.strokeStyle='rgba(80,240,255,.35)';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(b.x-b.vx*.05,b.y-b.vy*.05);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.strokeStyle='#e8ffff';ctx.lineWidth=4;ctx.stroke()}else if(b.air){ctx.fillStyle='rgba(220,240,255,'+Math.max(0,b.t*2.5)+')';ctx.beginPath();ctx.arc(b.x,b.y,6+(.22-b.t)*60,0,7);ctx.fill()}}
  if(G.bul.length){ctx.lineWidth=4;ctx.strokeStyle='rgba(255,215,90,.35)';ctx.beginPath();for(const b of G.bul){if(b.laser||b.air)continue;const l=Math.min(1,(.9-b.t)*30);ctx.moveTo(b.x-b.vx*.022*l,b.y-b.vy*.022*l);ctx.lineTo(b.x-b.vx*.008*l,b.y-b.vy*.008*l)}ctx.stroke();
    ctx.strokeStyle='#fff8c0';ctx.lineWidth=3.5;ctx.beginPath();for(const b of G.bul){if(b.laser||b.air)continue;const l=Math.min(1,(.9-b.t)*30);ctx.moveTo(b.x-b.vx*.009*l,b.y-b.vy*.009*l);ctx.lineTo(b.x,b.y)}ctx.stroke()}
  for(const a of G.arrows)drawArrow(a);
  for(const r of G.rockets){ctx.save();ctx.translate(r.x,r.y);ctx.rotate(Math.atan2(r.vy||0,r.vx));ctx.fillStyle='#c9d1d9';ctx.fillRect(-12,-4,20,8);ctx.fillStyle='#f33';ctx.beginPath();ctx.moveTo(8,-4);ctx.lineTo(16,0);ctx.lineTo(8,4);ctx.fill();ctx.fillStyle='#ffb020';ctx.beginPath();ctx.moveTo(-12,-4);ctx.lineTo(-22-Math.random()*8,0);ctx.lineTo(-12,4);ctx.fill();ctx.restore()}
  for(const p of G.players)drawStick(p);
  drawLampLights();drawThemeFront();
  for(const f of G.fx){const k=f.t/f.d;
    if(f.k==='ring'){ctx.globalAlpha=1-k;ctx.fillStyle='rgba(255,200,60,.35)';ctx.beginPath();ctx.arc(f.x,f.y,f.R*(.3+.7*k),0,7);if(!castMode())ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=6*(1-k)+1;ctx.stroke()}
    if(f.k==='ko'){ctx.globalAlpha=1-k;ctx.strokeStyle=f.col;ctx.lineWidth=10;ctx.beginPath();ctx.arc(f.x,f.y,40+k*260,0,7);ctx.stroke()}
    if(f.k==='beam'&&!castMode()){ctx.globalAlpha=1-k;ctx.fillStyle=f.col;ctx.fillRect(f.x-22*(1-k),0,44*(1-k),H)}
    if(f.k==='pop'){ctx.globalAlpha=1-k;ctx.strokeStyle=f.col;ctx.lineWidth=4;ctx.beginPath();ctx.arc(f.x,f.y,20+k*50,0,7);ctx.stroke()}
    ctx.globalAlpha=1}
  {let lc='';for(const q of G.parts){ctx.globalAlpha=q.t>.33?1:q.t*3;if(q.col!==lc){ctx.fillStyle=q.col;lc=q.col}ctx.fillRect(q.x-q.r/2,q.y-q.r/2,q.r,q.r)}ctx.globalAlpha=1}
  ctx.textAlign='center';ctx.textBaseline='middle';for(const t of G.texts){ctx.globalAlpha=Math.min(1,t.t*3);ctx.font='900 24px system-ui';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.strokeText(t.s,t.x,t.y);ctx.fillStyle=t.col;ctx.fillText(t.s,t.x,t.y)}ctx.globalAlpha=1;
  ctx.restore();
  drawHUD();
}
function drawBg(){
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  const R=map().rects.map(wr);ctx.globalAlpha=.35;
  for(const r of R)drawShape(r,false,.1);
  if(map().floor){ctx.strokeStyle='#b4ff39';ctx.lineWidth=4;ctx.beginPath();fpWorld().forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
  ctx.globalAlpha=1;
}

/* ---------- objets physiques : caisses qui basculent et objets suspendus à des cordes ----------
   chaque objet = 4 coins (particules de Verlet) reliés par des barres rigides ; les cordes sont des chaînes de particules.
   un tir, un coup ou une explosion pousse les coins ; tirer dans une corde la coupe. */
const PH={it:6,g:2600,rope:34};
function prPt(x,y,pin){return{x,y,px:x,py:y,pin:!!pin}}
function mkProp(kind,x,y,w,h,ex){const o={kind,sleep:true,still:0,bw:w,bh:h,P:[prPt(x,y),prPt(x+w,y),prPt(x+w,y+h),prPt(x,y+h)],C:[],dead:false,hit:0,hp:60,ropes:[],...ex};
  for(const[i,j]of[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]])o.C.push({i,j,l:Math.hypot(o.P[i].x-o.P[j].x,o.P[i].y-o.P[j].y)});propBox(o);o.lcx=o.cx;o.lcy=o.cy;return o}
function addRope(o,ax,ay,tx,ty,att){const L=Math.hypot(tx-ax,ty-ay),n=clamp(Math.round(L/PH.rope),2,9),s=o.P.length;
  for(let k=0;k<=n;k++){const f=k/n;o.P.push(prPt(ax+(tx-ax)*f,ay+(ty-ay)*f,k===0))}
  for(let k=0;k<n;k++)o.C.push({i:s+k,j:s+k+1,l:L/n,rope:1});
  for(const c of att)o.C.push({i:s+n,j:c,l:Math.hypot(o.P[s+n].x-o.P[c].x,o.P[s+n].y-o.P[c].y),rope:1,att:1});
  o.ropes.push({s,n})}
// point d'accroche : le dessous du premier meuble au-dessus, sinon le plafond du cadre, sinon le haut de l'image
function hangAnchor(x,y){let a=G.wt!=null?G.wt:0;for(const r of[...G.sBlocks,...G.sPlats])if(x>r.x&&x<r.x+r.w&&r.y+r.h<=y-8&&r.y+r.h>a)a=r.y+r.h;return a}
function buildProps(R){G.props=[];
  G.brk=R.filter(r=>r.t==='d').map((r,i)=>mkProp('crate',r.x,r.y,r.w,r.h,{brk:true,inv:r.inv,seed:(i+1)*7919+Math.round(r.x*13+r.y*7)}));
  G.props.push(...G.brk);
  for(const r of R.filter(r=>r.t==='h')){
    if(r.hk?r.hk==='plank':r.w>=r.h*2.2&&r.w>=90){const o=mkProp('plank',r.x,r.y,r.w,Math.max(14,Math.min(r.h,26)),{hp:150});
      for(const c of[0,1]){const x=o.P[c].x+(c?-6:6);addRope(o,x,hangAnchor(x,r.y),x,o.P[c].y-1,[c])}G.props.push(o)}
    else{const w=clamp(r.w,30,90),h=clamp(r.h,24,70),o=mkProp('lamp',r.x+(r.w-w)/2,r.y,w,h,{hp:25,glow:Math.random()*7});
      const cx=r.x+r.w/2;addRope(o,cx,hangAnchor(cx,r.y),cx,r.y-12,[0,1]);G.props.push(o)}}
  G.prH=STEP/2;propsLists()}
// au démarrage : on cale les objets sans leur donner de vitesse (sinon un léger chevauchement les fait sauter)
function propsSettle(){if(!G.props||!G.props.length)return;const h=STEP/2;for(let n=0;n<40;n++){propsStep(h);for(const o of G.props)for(const q of o.P){q.px=q.x;q.py=q.y}}for(const o of G.props){propBox(o);o.lcx=o.cx;o.lcy=o.cy;o.lsp=0}propsLists()}
function propBox(o){const P=o.P;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<4;i++){const q=P[i];if(q.x<x0)x0=q.x;if(q.x>x1)x1=q.x;if(q.y<y0)y0=q.y;if(q.y>y1)y1=q.y}
  o.x=x0;o.y=y0;o.w=x1-x0;o.h=y1-y0;o.cx=(P[0].x+P[2].x)/2;o.cy=(P[0].y+P[2].y)/2;o.ang=Math.atan2(P[1].y-P[0].y,P[1].x-P[0].x);
  const m=((o.ang%(PI/2))+PI/2)%(PI/2),off=Math.min(m,PI/2-m);o.up=off<.2;
  o.plat=o.kind==='plank'&&!o.gone&&o.hung!==false&&Math.abs(o.ang)<.35?{x:x0,y:(P[0].y+P[1].y)/2,w:x1-x0,h:6,prop:o}:null}
function propsLists(){G.pBlocks=G.brk.filter(o=>!o.dead&&o.up);G.pPlats=G.props.filter(o=>o.plat&&!o.dead).map(o=>o.plat)}
// le coin q est-il dans le quadrilatère o ? renvoie la sortie la plus courte
function inQuad(o,x,y){let best=null;for(let e=0;e<4;e++){const A=o.P[e],B=o.P[(e+1)%4],ex=B.x-A.x,ey=B.y-A.y,l=Math.hypot(ex,ey)||1,nx=ey/l,ny=-ex/l,s=(x-A.x)*nx+(y-A.y)*ny;if(s>0)return null;if(!best||-s<best.d)best={d:-s,nx,ny,e,t:clamp(((x-A.x)*ex+(y-A.y)*ey)/(l*l),0,1)}}return best}
function propAt(x,y){for(const o of G.props)if(!o.dead&&!o.gone&&x>o.x-2&&x<o.x+o.w+2&&y>o.y-2&&y<o.y+o.h+2&&inQuad(o,x,y))return o;return null}
function prFr(q,k){q.px=q.x-(q.x-q.px)*k}
function prWorld(q){
  if(G.floor){const gy=GY(q.x);if(q.y>gy){q.y=gy;prFr(q,.55)}}
  if(G.wl!=null&&q.x<G.wl){q.x=G.wl;prFr(q,.6)}if(G.wr!=null&&q.x>G.wr){q.x=G.wr;prFr(q,.6)}if(G.wt!=null&&q.y<G.wt)q.y=G.wt;
  for(const r of G.sPlats.concat(G.rampPlats||[])){const yy=PY(r,q.x);if(q.x>r.x&&q.x<r.x+r.w&&q.py<=yy+1.5&&q.y>yy){q.y=yy;prFr(q,.55)}}
  for(const b of G.sBlocks)if(q.x>b.x&&q.x<b.x+b.w&&q.y>b.y&&q.y<b.y+b.h){const dt=q.y-b.y,db=b.y+b.h-q.y,dl=q.x-b.x,dr=b.x+b.w-q.x,m=Math.min(dt,db,dl,dr);
    if(m===dt){q.y=b.y;prFr(q,.55)}else if(m===db)q.y=b.y+b.h;else if(m===dl)q.x=b.x;else q.x=b.x+b.w}}
// pousse le bord e du quadrilatère o (au point t) de (dx,dy)
function prEdge(o,e,t,dx,dy){const A=o.P[e],B=o.P[(e+1)%4],wa=1-t,wb=t,s=1/(wa*wa+wb*wb);if(!A.pin){A.x+=dx*wa*s;A.y+=dy*wa*s}if(!B.pin){B.x+=dx*wb*s;B.y+=dy*wb*s}}
// déplace un point du bord e (position t) : on répartit sur les deux coins, vitesse comprise (dpx,dpy)
function prEdgeV(o,e,t,dx,dy,dpx,dpy){const A=o.P[e],B=o.P[(e+1)%4],wa=1-t,wb=t,s=1/(wa*wa+wb*wb);for(const[q,w]of[[A,wa],[B,wb]]){if(q.pin)continue;q.x+=dx*w*s;q.y+=dy*w*s;q.px+=dpx*w*s;q.py+=dpy*w*s}}
const PRT=[0,.5];
function prWorldQ(o){for(let e=0;e<4;e++)for(const t of PRT){const A=o.P[e],B=o.P[(e+1)%4],v={x:A.x+(B.x-A.x)*t,y:A.y+(B.y-A.y)*t,px:A.px+(B.px-A.px)*t,py:A.py+(B.py-A.py)*t},x0=v.x,y0=v.y,p0=v.px,q0=v.py;
  prWorld(v);if(v.x!==x0||v.y!==y0||v.px!==p0)prEdgeV(o,e,t,v.x-x0,v.y-y0,v.px-p0,v.py-q0)}}
function prCollide(a,b){if(a.sleep&&b.sleep)return;if(a.x>b.x+b.w||b.x>a.x+a.w||a.y>b.y+b.h||b.y>a.y+a.h)return;
  if(a.sleep&&(b.lsp||0)>60)wakeP(a);if(b.sleep&&(a.lsp||0)>60)wakeP(b);
  for(const[u,v]of[[a,b],[b,a]])for(let e=0;e<4;e++)for(const t of PRT){const A=u.P[e],B=u.P[(e+1)%4],x=A.x+(B.x-A.x)*t,y=A.y+(B.y-A.y)*t,r=inQuad(v,x,y);if(!r)continue;const ku=u.sleep?0:v.sleep?1:.5,kv=v.sleep?0:u.sleep?1:.5;if(ku)prEdge(u,e,t,r.nx*r.d*ku,r.ny*r.d*ku);if(kv)prEdge(v,r.e,r.t,-r.nx*r.d*kv,-r.ny*r.d*kv);
    const rvx=((A.x-A.px)+(B.x-B.px))/2-((v.P[r.e].x-v.P[r.e].px)+(v.P[(r.e+1)%4].x-v.P[(r.e+1)%4].px))/2;if(Math.abs(r.ny)>.7){A.px+=rvx*.15;B.px+=rvx*.15}}}
function propsStep(h){
  const g=PH.g*((G.mod&&G.mod.g)||1)*h*h,rt=h/(G.prH||h),L=G.props;G.prH=h;
  for(const o of L){if(o.dead||o.sleep)continue;for(let i=0;i<o.P.length;i++){const q=o.P[i];if(q.pin||(o.gone&&i<4))continue;const vx=(q.x-q.px)*rt*.997,vy=(q.y-q.py)*rt*.997;q.px=q.x;q.py=q.y;q.x+=vx;q.y+=vy+g}}
  for(let it=0;it<PH.it;it++){
    for(const o of L){if(o.dead||o.sleep)continue;for(const c of o.C){if(c.cut||(o.gone&&!c.rope))continue;const A=o.P[c.i],B=o.P[c.j],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy)||1e-3;
      if(c.rope&&d<c.l)continue;const wa=A.pin?0:c.att?.35:1,wb=B.pin?0:1,ws=wa+wb;if(!ws)continue;const df=(d-c.l)/d/ws;A.x+=dx*df*wa;A.y+=dy*df*wa;B.x-=dx*df*wb;B.y-=dy*df*wb}}
    for(const o of L)if(!o.dead&&!o.sleep){if(!o.gone){prWorldQ(o);propBox(o)}if(it===PH.it-1)for(let i=4;i<o.P.length;i++)if(!o.P[i].pin)prWorld(o.P[i])}
    for(let i=0;i<L.length;i++){const a=L[i];if(a.dead||a.gone)continue;for(let j=i+1;j<L.length;j++){const b=L[j];if(!b.dead&&!b.gone)prCollide(a,b)}
      if(!a.sleep)for(const s of G.sBlocks){if(a.x>s.x+s.w||s.x>a.x+a.w||a.y>s.y+s.h||s.y>a.y+a.h)continue;for(const[x,y]of[[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h]]){const r=inQuad(a,x,y);if(r)prEdge(a,r.e,r.t,-r.nx*r.d,-r.ny*r.d)}}}
  }
  // les cordes ne s'étirent pas : on remet chaque maillon à sa longueur depuis le point d'accroche
  for(const o of L){if(o.dead||o.sleep)continue;for(const c of o.C){if(!c.rope||c.cut||c.att)continue;const A=o.P[c.i],B=o.P[c.j],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);if(d>c.l*1.03){const s=c.l*1.03/d;B.x=A.x+dx*s;B.y=A.y+dy*s}}}
  for(const o of L)if(!o.dead&&!o.gone)propBox(o)}
// objets endormis : ils restent exactement où on les a posés jusqu'à ce qu'on les touche
function wakeP(o){if(!o||!o.sleep)return;o.sleep=false;o.still=0;for(const q of o.P){q.px=q.x;q.py=q.y}}
function wakeAbove(o){for(const s of G.props)if(s!==o&&s.sleep&&!s.dead&&!s.gone&&s.x<o.x+o.w-2&&s.x+s.w>o.x+2&&Math.abs(s.y+s.h-o.y)<8)wakeP(s)}
function propKick(o,x,y,vx,vy,soft){if(!o||o.dead||o.gone)return;if(o.sleep){if(soft)return;wakeP(o)}const h=G.prH||STEP/2;for(let i=0;i<4;i++){const q=o.P[i],d=Math.hypot(q.x-x,q.y-y),f=1.6/(1+d/(o.bw*.6));q.px-=vx*h*f;q.py-=vy*h*f}}
function cutRope(o,c){if(c.cut)return;if(o.chain&&(c.hpc=(c.hpc??3)-1)>0){SFX.clang&&SFX.clang();for(let k=0;k<4;k++)G.parts.push({x:o.P[c.i].x,y:o.P[c.i].y,vx:rnd(-160,160),vy:rnd(-160,40),t:.25,col:'#ffe066',r:2});return}c.cut=true;wakeP(o);o.hung=o.ropes.some(r=>!o.C.some(k=>k.cut&&k.rope&&(k.i>=r.s&&k.i<=r.s+r.n)));SFX.thunk();const A=o.P[c.i],B=o.P[c.j];for(let k=0;k<4;k++)G.parts.push({x:(A.x+B.x)/2,y:(A.y+B.y)/2,vx:rnd(-140,140),vy:rnd(-200,40),t:rnd(.3,.6),col:'#d9c08a',r:rnd(2,4)})}
const segX=(ax,ay,bx,by,cx,cy,dx,dy)=>{const r1=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax),r2=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax),r3=(dx-cx)*(ay-cy)-(dy-cy)*(ax-cx),r4=(dx-cx)*(by-cy)-(dy-cy)*(bx-cx);return r1*r2<=0&&r3*r4<=0};
// une balle (de (x0,y0) à (x1,y1)) coupe-t-elle une corde ? (les cordes sont fines : on élargit un peu)
function shotRopes(x0,y0,x1,y1){let hit=false;for(const o of G.props){if(o.dead)continue;for(const c of o.C){if(!c.rope||c.cut)continue;const A=o.P[c.i],B=o.P[c.j];
  if(segX(x0,y0,x1,y1,A.x-4,A.y,B.x-4,B.y)||segX(x0,y0,x1,y1,A.x+4,A.y,B.x+4,B.y)){cutRope(o,c);hit=true}}}return hit}
function boxRopes(b){for(const o of G.props){if(o.dead)continue;for(const c of o.C){if(!c.rope||c.cut)continue;const A=o.P[c.i],B=o.P[c.j];if(ov(b,{x:Math.min(A.x,B.x)-3,y:Math.min(A.y,B.y)-3,w:Math.abs(A.x-B.x)+6,h:Math.abs(A.y-B.y)+6}))cutRope(o,c)}}}
function propBreak(o){wakeAbove(o);if(o.kind==='box'){o.dead=true;for(let i=0;i<14;i++)G.parts.push({x:rnd(o.x,o.x+o.w),y:rnd(o.y,o.y+o.h),vx:rnd(-260,260),vy:rnd(-380,-60),t:rnd(.35,.8),col:i%3?'#5b6478':'#ffd60a',r:rnd(2.5,5)});SFX.crack();G.shake=Math.max(G.shake,5);propsLists();return}
  if(o.frag){o.dead=true;for(let i=0;i<5;i++)G.parts.push({x:o.cx,y:o.cy,vx:rnd(-150,150),vy:rnd(-200,-40),t:.4,col:'#ffd60a',r:2.5});return}
  if(o.kind==='crate'){o.dead=true;for(let i=0;i<5;i++)woodChips(rnd(o.x,o.x+o.w),rnd(o.y,o.y+o.h),6,true);SFX.crack();G.shake=Math.max(G.shake,6);return}
  o.gone=true;for(const c of o.C)if(c.att)c.cut=true;
  if(o.kind==='lamp'){for(let i=0;i<16;i++)G.parts.push({x:o.cx,y:o.cy,vx:rnd(-320,320),vy:rnd(-420,-40),t:rnd(.3,.7),col:i%3?'#fff3b0':'#9fd8ff',r:rnd(2,5)});SFX.crack()}
  else{for(let i=0;i<5;i++)woodChips(rnd(o.x,o.x+o.w),rnd(o.y,o.y+o.h),6,true);SFX.crack()}}
function propsTick(dt){if(!G.props||!G.props.length)return;
  for(const o of G.props){o.lcx=o.cx;o.lcy=o.cy;o.hit=Math.max(0,o.hit-dt);if(o.life!=null&&!o.dead&&!o.gone){o.life-=dt;if(o.life<=0)propBreak(o)}}
  // poids des joueurs sur les planches suspendues et les caisses
  for(const p of G.players){const r=p.platRef&&p.platRef.prop||p.blkRef&&p.blkRef.prop;if(!r||p.out||!p.onG)continue;propKick(r,p.x+p.w/2,r.y,0,25,true)}
  propsStep(dt/2);propsStep(dt/2);
  for(const o of G.props){if(o.dead)continue;const vx=(o.cx-o.lcx)/dt,vy=(o.cy-o.lcy)/dt,sp=Math.hypot(vx,vy);
    // les joueurs posés dessus suivent le mouvement
    for(const p of G.players){if(p.out)continue;const r=p.platRef&&p.platRef.prop===o||p.blkRef&&p.blkRef.prop===o;if(r&&p.onG&&!o.gone){p.x+=o.cx-o.lcx;const sp=!o.plat&&!(o.kind==='crate'&&o.up)?quadSpan(o,p.x+p.w/2):null,top=o.plat?o.plat.y:sp?sp.t:o.y;p.y=top-p.h}}
    // chute sur quelqu'un
    if(!o.gone&&vy>330&&sp>380){o.hitP=o.hitP||new Set();for(const p of G.players)if(!p.out&&p.dead<=0&&!o.hitP.has(p)&&ov(o,p)&&o.cy<p.y+p.h*.5){o.hitP.add(p);hurt(p,o.kind==='lamp'?25:o.kind==='plank'?(o.frag?12:30):o.kind==='box'?30:20,Math.sign(p.x+p.w/2-o.cx)||1,.25,480,o.kind==='lamp'?'#fff3b0':'#c98a4b')}}
    else if(sp<60)o.hitP=null;
    if(!o.gone&&o.lsp>520&&sp<o.lsp*.45){if(o.kind==='lamp'&&!o.C.some(c=>c.att&&!c.cut))propBreak(o);else{puff(o.cx,o.y+o.h,'#c98a4b',5);SFX.thud();G.shake=Math.max(G.shake,o.kind==='plank'?7:3)}}
    o.lsp=sp;
    if(!o.sleep&&!o.gone){if(sp>25)wakeAbove(o);if(sp<9){o.still+=dt;if(o.still>1.2){o.sleep=true;for(const q of o.P){q.px=q.x;q.py=q.y}}}else o.still=0}
    // un joueur qui fonce dans un objet penché le pousse
    if(!o.gone&&!o.up)for(const p of G.players)if(!p.out&&ov(p,o)&&Math.abs(p.vx)>60)propKick(o,p.x+p.w/2,p.y+p.h/2,p.vx*.06,-20);
    if(o.y>H+200)o.dead=true}
  propsLists()}
// haut / bas du quadrilatère à l'abscisse x (null si x est en dehors)
function quadSpan(o,x){let t=null,b=null;for(let e=0;e<4;e++){const A=o.P[e],B=o.P[(e+1)%4];if((A.x-x)*(B.x-x)>0||A.x===B.x)continue;const y=A.y+(B.y-A.y)*(x-A.x)/(B.x-A.x);if(t===null||y<t)t=y;if(b===null||y>b)b=y}return t===null?null:{t,b}}
function propRamps(){return(G.props||[]).filter(o=>!o.dead&&!o.gone&&o.kind!=='lamp'&&!(o.kind==='crate'&&o.up)&&!o.plat)}
function propPush(b,sd){const o=b.prop;if(!o||o.dead)return;const h=G.prH||STEP/2,vx=(o.P[0].x-o.P[0].px)/h;if(vx*sd<150)for(let i=0;i<4;i++)o.P[i].px-=sd*Math.min(14,150-vx*sd)*h}
function propRect(o){return o}
function drawProps(){if(!G.props)return;
  // cordes
  ctx.lineCap='round';for(const o of G.props){if(o.dead)continue;ctx.beginPath();for(const c of o.C){if(!c.rope||c.cut)continue;if(c.att&&o.gone)continue;const A=o.P[c.i],B=o.P[c.j];if(c.att&&o.kind==='lamp'){if(c.j===0){ctx.moveTo(A.x,A.y);ctx.lineTo((o.P[0].x+o.P[1].x)/2,(o.P[0].y+o.P[1].y)/2)}continue}ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y)}
    if(o.vine){ctx.strokeStyle='#1e4a1a';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#6fcf4a';ctx.lineWidth=2.5;ctx.stroke()}else if(o.chain){ctx.strokeStyle='#3a3f4a';ctx.lineWidth=6;ctx.stroke();ctx.setLineDash([5,4]);ctx.strokeStyle='#b8c0cc';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([])}else{ctx.strokeStyle='#4a3a22';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#d9c08a';ctx.lineWidth=2.5;ctx.stroke()}
    for(const r of o.ropes){const A=o.P[r.s];ctx.fillStyle='#8a96a3';ctx.fillRect(A.x-7,A.y-3,14,6)}}
  for(const o of G.props){if(o.dead||o.gone)continue;const j=o.hit>0?Math.sin(o.hit*90)*2:0;if(o.life!=null&&o.life<1.6&&Math.floor(o.life*8)%2)continue;ctx.save();ctx.translate(o.cx+j,o.cy);ctx.rotate(o.ang);const w=o.bw,h=o.bh;
    if(o.kind==='crate'){const ratio=o.hp/60,stage=crateDamage(o).filter(d=>ratio<=d.th).length,key=stage+':'+(o.hit>.06)+':'+cv.width+':'+w;
      if(o.ckey!==key){o.ckey=key;const pad=4,c=document.createElement('canvas'),sc=DPR*S;c.width=Math.ceil((w+pad*2)*sc);c.height=Math.ceil((h+pad*2)*sc);const x=c.getContext('2d');x.setTransform(sc,0,0,sc,0,0);
        const ox=ctx;ctx=x;crateArt({x:pad,y:pad,w,h},ratio,o.hit>.06,o.inv,{seed:o.seed,dmgF:o.dmgF,hit:0});x.shadowColor='rgba(255,170,60,.9)';x.shadowBlur=6;x.strokeStyle='rgba(255,190,90,.85)';x.lineWidth=1.6;x.strokeRect(pad+.8,pad+.8,w-1.6,h-1.6);ctx=ox;o.cimg=c}
      ctx.drawImage(o.cimg,-w/2-4,-h/2-4,w+8,h+8)}
    else if(o.kind==='box')boxArt(w,h,o.hp/90);
    else if(o.kind==='plank')plankArt(w,h,o.hp/(o.frag?40:150),o.frag);
    else lampArt(w,h,G.time+o.glow);
    ctx.restore()}}
function plankArt(w,h,r,gold){if(gold){ctx.fillStyle='rgba(255,214,10,.14)';ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeStyle='#ffe066';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-w/2,-h/2);ctx.lineTo(w/2,-h/2);ctx.stroke();ctx.strokeStyle='rgba(255,214,10,.6)';ctx.lineWidth=1.5;ctx.strokeRect(-w/2,-h/2,w,h);return}ctx.fillStyle='#8a5a2e';rr(-w/2,-h/2,w,h,4);ctx.fill();ctx.fillStyle='#a8713d';ctx.fillRect(-w/2+3,-h/2+3,w-6,h*.35);
  ctx.strokeStyle='#5e3b1b';ctx.lineWidth=2;for(let x=-w/2+40;x<w/2-10;x+=46){ctx.beginPath();ctx.moveTo(x,-h/2+2);ctx.lineTo(x,h/2-2);ctx.stroke()}
  ctx.fillStyle='#3a2a18';for(const x of[-w/2+6,w/2-6]){ctx.beginPath();ctx.arc(x,0,2.5,0,7);ctx.fill()}
  if(r<.6){ctx.strokeStyle='#2a1a0c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-w*.1,-h/2);ctx.lineTo(0,0);ctx.lineTo(-w*.05,h/2);ctx.stroke()}}
function lampArt(w,h,t){const fl=.85+Math.sin(t*13)*.05+(Math.sin(t*37)>.97?-.4:0);
  const g=ctx.createRadialGradient(0,h*.45,4,0,h*.45,w*2.2);g.addColorStop(0,`rgba(255,240,170,${.25*fl})`);g.addColorStop(1,'rgba(255,240,170,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,h*.45,w*2.2,0,7);ctx.fill();
  ctx.fillStyle='#fff6c8';ctx.beginPath();ctx.arc(0,h*.42,w*.2,0,7);ctx.fill();
  ctx.fillStyle='#2f3a45';ctx.beginPath();ctx.moveTo(-w*.18,-h/2);ctx.lineTo(w*.18,-h/2);ctx.lineTo(w/2,h*.38);ctx.lineTo(-w/2,h*.38);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#6f8293';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#6f8293';ctx.fillRect(-w/2,h*.33,w,5)}
/* lumière des lampes : un cône qui s'arrête sur le premier obstacle (sol, meuble, caisse) et éclaire ce qui est dessous.
   au mur, cette lumière projetée éclaire vraiment le meuble réel sous la lampe. */
function raySegs(skip){const S=[];const add=(ax,ay,bx,by)=>S.push([ax,ay,bx,by]);
  if(G.floor){const F=fpWorld();for(let i=0;i<F.length-1;i++)add(F[i][0],F[i][1],F[i+1][0],F[i+1][1])}
  for(const r of G.plats)add(r.x,r.y,r.x+r.w,r.y+(r.ty||0));
  for(const b of G.sBlocks){add(b.x,b.y,b.x+b.w,b.y);add(b.x,b.y,b.x,b.y+b.h);add(b.x+b.w,b.y,b.x+b.w,b.y+b.h)}
  for(const o of G.props||[]){if(o===skip||o.dead||o.gone)continue;for(let e=0;e<4;e++){const A=o.P[e],B=o.P[(e+1)%4];add(A.x,A.y,B.x,B.y)}}
  if(G.wl!=null)add(G.wl,0,G.wl,H);if(G.wr!=null)add(G.wr,0,G.wr,H);return S}
function rayHit(S,x,y,dx,dy,L){let best=L;for(const[ax,ay,bx,by]of S){const ex=bx-ax,ey=by-ay,den=dx*ey-dy*ex;if(Math.abs(den)<1e-9)continue;
  const t=((ax-x)*ey-(ay-y)*ex)/den,u=((ax-x)*dy-(ay-y)*dx)/den;if(t>1&&t<best&&u>=0&&u<=1)best=t}return best}
function drawLampLights(){if(!G.props)return;const lamps=G.props.filter(o=>o.kind==='lamp'&&!o.dead&&!o.gone);if(!lamps.length)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const o of lamps){const S=raySegs(o),ca=Math.cos(o.ang),sa=Math.sin(o.ang),bx=o.cx-sa*o.bh*.42,by=o.cy+ca*o.bh*.42,dir=o.ang+PI/2,half=.62,L=620,N=30;
    const t=G.time+o.glow,fl=.85+Math.sin(t*13)*.05+(Math.sin(t*37)>.97?-.4:0),pts=[];
    for(let i=0;i<=N;i++){const a=dir-half+2*half*i/N,dx=Math.cos(a),dy=Math.sin(a),d=rayHit(S,bx,by,dx,dy,L);pts.push([bx+dx*d,by+dy*d,d<L])}
    const g=ctx.createRadialGradient(bx,by,6,bx,by,L);g.addColorStop(0,`rgba(255,236,160,${.34*fl})`);g.addColorStop(.55,`rgba(255,226,140,${.12*fl})`);g.addColorStop(1,'rgba(255,220,130,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(bx,by);for(const p of pts)ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fill();
    // la surface touchée s'allume (plus fort près de la lampe)
    ctx.lineCap='round';for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];if(!a[2]||!b[2]||Math.hypot(a[0]-b[0],a[1]-b[1])>60)continue;const d=Math.hypot(a[0]-bx,a[1]-by),k=Math.max(0,1-d/L)*fl;
      ctx.strokeStyle=`rgba(255,240,180,${.55*k})`;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()}}
  ctx.restore()}

/* ---------- pics au plafond (stalactites) : chaque pointe se détache quand on lui tire dessus ---------- */
function buildStal(R){G.stal=[];for(const r of R){if(r.t!=='s'||r.dir!==-1)continue;const n=Math.max(1,Math.round(r.w/Math.max(14,r.h*.9))),sw=r.w/n;
  for(let i=0;i<n;i++)G.stal.push({x:r.x+i*sw,y:r.y,w:sw,h:r.h,y0:r.y,st:'hang',vy:0,vx:0,rot:0,inv:r.inv,hitP:null})}}
function stalAt(x,y){for(const s of G.stal||[])if(s.st==='hang'&&x>s.x&&x<s.x+s.w&&y>s.y-2&&y<s.y+s.h){const f=(y-s.y)/s.h,half=s.w*(1-f)/2;if(Math.abs(x-(s.x+s.w/2))<=half+5)return s}return null}
function stalDrop(s,vx){if(s.st!=='hang')return;s.st='fall';s.vy=40;s.vx=vx||0;s.hitP=new Set();SFX.crack();G.shake=Math.max(G.shake,3);
  for(let i=0;i<6;i++)G.parts.push({x:s.x+s.w/2,y:s.y+2,vx:rnd(-120,120),vy:rnd(-80,60),t:rnd(.2,.45),col:'#dfe7f5',r:rnd(1.5,3)})}
function stalHitBox(b,vx){for(const s of G.stal||[])if(s.st==='hang'&&ov(b,{x:s.x+s.w*.25,y:s.y,w:s.w*.5,h:s.h}))stalDrop(s,vx)}
function stalShatter(s){s.st='gone';SFX.crack();for(let i=0;i<10;i++)G.parts.push({x:s.x+s.w/2,y:s.y+s.h,vx:rnd(-220,220),vy:rnd(-320,-60),t:rnd(.25,.55),col:i%2?'#f4f8ff':'#9fb3c8',r:rnd(2,4)})}
function stalTick(dt){if(!G.stal)return;const g=2200*((G.mod&&G.mod.g)||1);
  for(const s of G.stal){if(s.st!=='fall')continue;s.vy+=g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.rot+=s.vx*dt*.004;
    const tip={x:s.x+s.w*.3,y:s.y+s.h*.5,w:s.w*.4,h:s.h*.5};
    for(const p of G.players)if(!p.out&&p.dead<=0&&!s.hitP.has(p)&&ov(tip,p)){s.hitP.add(p);hurt(p,30,Math.sign(p.x+p.w/2-(s.x+s.w/2))*.3||.1,.4,420,'#dfe7f5');stalShatter(s);break}
    if(s.st!=='fall')continue;const tx=s.x+s.w/2,ty=s.y+s.h;
    if((G.floor&&ty>=GY(tx))||ty>H+40||G.plats.some(r=>{const yy=PY(r,tx);return tx>r.x&&tx<r.x+r.w&&ty>=yy&&ty-s.vy*dt<=yy+2})||G.blocks.some(b=>tx>b.x&&tx<b.x+b.w&&ty>=b.y&&ty<b.y+b.h)){if(ty>H+40)s.st='gone';else stalShatter(s)}}}
function drawStal(){if(!G.stal||!G.stal.length)return;ctx.save();ctx.shadowColor='#ff2e63';ctx.shadowBlur=castMode&&castMode()?0:8;ctx.fillStyle='#fff2f5';
  for(const s of G.stal){if(s.st==='gone'||(s.inv&&s.st==='hang'))continue;ctx.save();if(s.ice){ctx.fillStyle='#dff7ff';ctx.shadowColor='#7fe3ff'}else{ctx.fillStyle='#fff2f5';ctx.shadowColor='#ff2e63'}ctx.translate(s.x+s.w/2,s.y+s.h/2);if(s.rot)ctx.rotate(s.rot);ctx.beginPath();ctx.moveTo(-s.w/2,-s.h/2);ctx.lineTo(s.w/2,-s.h/2);ctx.lineTo(0,s.h/2);ctx.closePath();ctx.fill();ctx.restore()}
  ctx.restore()}

/* ---------- objets du Trial dans tous les jeux : rampes, bascules, plateformes mobiles ---------- */
function buildMoving(R){G.rampPlats=[];G.saws=[];G.movers=[];
  for(const r of R){
    if(r.t==='r'){const d=r.dir===-1?-1:1;G.rampPlats.push({x:r.x,y:d>0?r.y+r.h:r.y,w:r.w,h:r.h,ty:d>0?-r.h:r.h,solid:true,ramp:true});
      G.sBlocks.push({x:d>0?r.x+r.w-10:r.x,y:r.y+2,w:10,h:r.h-2,inv:true,t:'b',rampSide:true})}
    else if(r.t==='k'){const o={r,cx:r.x+r.w/2,cy:r.y,th:0,om:0,load:0,plat:{x:r.x,y:r.y,w:r.w,h:8,ty:0,dyn:true}};o.plat.saw=o;G.saws.push(o)}
    else if(r.t==='m'){const hz=r.w>=r.h,pw=hz?Math.min(170,r.w*.45):r.w,o={r,hz,pw,ph:0,f:0,x:r.x,y:r.y,plat:{x:r.x,y:r.y,w:pw,h:12,dyn:true}};G.movers.push(o)}}
  G.xPlats=[...G.rampPlats,...G.saws.map(o=>o.plat),...G.movers.map(o=>o.plat)]}
function movingTick(dt){if(!G.saws)return;
  for(const o of G.saws){let load=0;for(const p of G.players)if(!p.out&&p.platRef===o.plat)load+=(p.x+p.w/2-o.cx)*1.6*(p.K||1);
    for(const it of G.items||[])if(it.onG&&it.x>o.plat.x&&it.x<o.plat.x+o.plat.w&&Math.abs(it.y+(it.h||0)-PY(o.plat,it.x))<12)load+=(it.x-o.cx)*.4;
    o.om+=(load*.045-o.om*2.2-o.th*1.2)*dt;o.th+=o.om*dt;const lim=.42;if(o.th>lim){o.th=lim;o.om=Math.min(0,o.om)}if(o.th<-lim){o.th=-lim;o.om=Math.max(0,o.om)}
    const dx=Math.cos(o.th)*o.r.w/2,dy=Math.sin(o.th)*o.r.w/2;Object.assign(o.plat,{x:o.cx-dx,y:o.cy-dy,w:2*dx,ty:2*dy})}
  for(const o of G.movers){const r=o.r,dist=o.hz?r.w-o.pw:r.h-14,ox=o.x,oy=o.y;if(dist>4)o.ph+=dt*110/dist*Math.PI;o.f=.5-.5*Math.cos(o.ph);
    o.x=o.hz?r.x+dist*o.f:r.x;o.y=o.hz?r.y:r.y+dist*o.f;const mx=o.x-ox,my=o.y-oy;o.plat.x=o.x;o.plat.y=o.y;
    for(const p of G.players)if(!p.out&&p.platRef===o.plat&&p.onG){p.x+=mx;p.y+=my}}}
function drawMoving(){if(!G.saws)return;for(const r of map().rects.map(wr))if(r.t==='r'&&!r.inv)drawTrialShape(r,false,G.time,false);
  for(const o of G.saws)if(!o.r.inv)drawTrialShape(o.r,false,G.time,false,o.th);
  for(const o of G.movers)if(!o.r.inv)drawTrialShape(o.r,false,G.time,false,0,o.f)}

/* ================= THÈMES : habillage procédural du mur =================
   le joueur trace la structure (ses meubles) ; le thème ajoute décor et pièges en lisant cette structure. */
function themeSetup(){const t=prefs.theme||'none';G.theme=t==='random'?['ice','volcano','jungle','factory','castle','space'][Math.floor(Math.random()*6)]:t;G.iceSegs=[];G.rocks=[];G.amb=[];G.tide=null;G.rockT=4;
  if(G.theme==='none'){G.theme=null;return}
  const D=[.5,1,1.8][prefs.density??1],cast=typeof castMode==='function'&&castMode(),R=Math.random,rnd2=(a,b)=>a+R()*(b-a);
  const solids=[...G.sPlats.filter(r=>!r.ty&&!r.inv),...G.sBlocks.filter(b=>!b.inv&&!b.rampSide)];
  const clearBelow=(x,y)=>{let best=G.floor?GY(x):H;for(const r of[...G.plats,...G.blocks])if(x>r.x&&x<r.x+r.w&&PY(r,x)>y+2&&PY(r,x)<best)best=PY(r,x);return best-y};
  const freeBox=b=>![...G.plats,...G.blocks,...G.spikes,...G.lava,...(G.props||[])].some(o=>ov(b,{x:o.x,y:o.y-6,w:o.w,h:(o.h||8)+12}));
  G.banner={t:2.4};G.snakes=[];G.saws2=[];G.balls=[];G.lasers=[];G.floats=[];G.ballT=9;G.snakeT=3;G.laserT=5;G.stars=[];
  if(G.theme!=='ice'&&G.theme!=='volcano'){themeSetup2(D,R,rnd2,solids,clearBelow,freeBox,cast);return}
  if(G.theme==='ice'){
    // stalactites sous les meubles et au plafond
    const rows=[];for(const r of solids){const y=r.y+(r.h||8);if(r.w<90||clearBelow(r.x+r.w/2,y)<150)continue;if(R()<.65*D){const w=clamp(r.w*rnd2(.3,.7),60,r.w),x=r.x+R()*(r.w-w);rows.push([x,y,w])}}
    if(R()<.6*D){const top=G.wt!=null?G.wt:0,w=rnd2(160,320),x=rnd2(W*.15,W*.85-w);if(clearBelow(x+w/2,top)>220)rows.push([x,top,w])}
    for(const[x,y,w]of rows){const th=rnd2(26,40),n=Math.max(2,Math.round(w/26)),sw=w/n;for(let i=0;i<n;i++)if(R()<.88)G.stal.push({x:x+i*sw,y,w:sw,h:th*rnd2(.75,1.15),y0:y,st:'hang',vy:0,vx:0,rot:0,ice:true})}
    // blocs de glace flottants, cassables morceau par morceau
    const want=Math.round(2*D+R()*D);let tries=0;
    while(G.iceSegs.length<want*5&&tries++<160){const n=3+Math.floor(R()*3),w=n*36,x=rnd2(Math.max(W*.08,(G.wl??0)+20),Math.min(W*.92,(G.wr??W)-20)-w),y=rnd2(H*.28,H*.68);
      if(!freeBox({x:x-60,y:y-130,w:w+120,h:200})||G.iceSegs.some(s=>Math.abs(s.y-y)<120&&s.x<x+w+80&&s.x+s.w>x-80))continue;
      for(let i=0;i<n;i++)G.iceSegs.push({x:x+i*36,y,w:36,h:16,ice:true,iceSeg:true,hp:1})}
    G.xPlats=(G.xPlats||[]).concat(G.iceSegs);refreshLists();
    for(let i=0;i<(cast?18:40)*D;i++)G.amb.push({x:R()*W,y:R()*H,v:rnd2(25,60),s:rnd2(1.5,3.2),ph:R()*7,k:'snow'})}
  else{ // volcan : marée de lave + pierres qui tombent
    const base=G.floor?Math.max(...fpWorld().map(p=>p[1])):H;G.tide={base,amp:Math.min(H*.2,H*.08*D+H*.04),ph:-1.2,l:{x:-200,y:base+40,w:W+400,h:400,tide:true}};G.lava.push(G.tide.l);
    for(let i=0;i<(cast?14:30)*D;i++)G.amb.push({x:R()*W,y:R()*H,v:rnd2(30,80),s:rnd2(1.5,3),ph:R()*7,k:'ember'})}}
function iceBreak(s){if(s.gone)return;s.gone=true;G.xPlats=G.xPlats.filter(r=>r!==s);refreshLists();SFX.crack();G.shake=Math.max(G.shake,2);
  for(let i=0;i<9;i++)G.parts.push({x:s.x+rnd(0,s.w),y:s.y+rnd(0,s.h),vx:rnd(-200,200),vy:rnd(-300,80),t:rnd(.3,.7),col:i%2?'#e8fbff':'#7fe3ff',r:rnd(2,4.5)})}
function themeTick(dt){if(!G.theme)return;if(themeTick2(dt))return;const D=[.5,1,1.8][prefs.density??1];if(G.banner)G.banner.t-=dt;
  for(const a of G.amb){if(a.k==='snow'){a.y+=a.v*dt;a.x+=Math.sin(G.time*.8+a.ph)*14*dt;if(a.y>H+5){a.y=-5;a.x=Math.random()*W}}else{a.y-=a.v*dt;a.x+=Math.sin(G.time*1.7+a.ph)*20*dt;if(a.y<-5){a.y=H+5;a.x=Math.random()*W}}}
  if(G.theme==='volcano'&&G.phase==='fight'){const t=G.tide;t.ph+=dt*2*PI/26;const lv=.5-.5*Math.cos(t.ph),y=t.base+40-(t.amp+40)*lv;
    if(t.lv!=null&&lv>.05&&t.lv<=.05)G.texts.push({x:W/2,y:H*.3,s:'La lave monte !',col:'#ffb020',t:1.2});t.lv=lv;t.l.y=y;t.l.h=H+400-y;
    G.rockT-=dt*D;if(G.rockT<=0){G.rockT=rnd(3.5,6.5);const sup=supports().filter(r=>!r.floor);let x;if(sup.length&&Math.random()<.6){const r=sup[Math.floor(Math.random()*sup.length)];x=r.x+r.w*Math.random()}else x=rnd(W*.1,W*.9);
      G.rocks.push({x:clamp(x,(G.wl??0)+30,(G.wr??W)-30),y:(G.wt??0)-40,r:rnd(14,22),vy:0,st:'warn',t:1.1,rot:0,hit:new Set()})}
    for(const k of G.rocks){if(k.st==='warn'){k.t-=dt;if(k.t<=0){k.st='fall';SFX.thunk&&SFX.thunk()}continue}if(k.st!=='fall')continue;k.vy+=1800*dt;k.y+=k.vy*dt;k.rot+=dt*4;
      for(const p of G.players)if(!p.out&&p.dead<=0&&!k.hit.has(p)&&Math.hypot(clamp(k.x,p.x,p.x+p.w)-k.x,clamp(k.y,p.y,p.y+p.h)-k.y)<k.r){k.hit.add(p);hurt(p,25,Math.sign(p.x+p.w/2-k.x)*.3||.1,.3,450,'#ff7a30')}
      for(const o of G.props||[])if(!o.dead&&!o.gone&&k.x>o.x&&k.x<o.x+o.w&&k.y+k.r>o.y&&k.y<o.y+o.h){propKick(o,k.x,k.y,0,300);damageBrk(o,20,k.x,k.y)}
      const by=k.y+k.r;if((G.floor&&by>=GY(k.x))||by>H+60||G.plats.some(r=>{const yy=PY(r,k.x);return k.x>r.x&&k.x<r.x+r.w&&by>=yy&&by-k.vy*dt<=yy+3})||G.blocks.some(b=>k.x>b.x&&k.x<b.x+b.w&&by>=b.y&&by<b.y+b.h)||G.lava.some(l=>l.tide&&by>=l.y)){
        k.st='gone';G.shake=Math.max(G.shake,5);SFX.thud&&SFX.thud();for(let i=0;i<12;i++)G.parts.push({x:k.x,y:by-4,vx:rnd(-260,260),vy:rnd(-380,-80),t:rnd(.3,.7),col:i%3?'#6b4a3a':'#ff7a30',r:rnd(2.5,5)})}}
    G.rocks=G.rocks.filter(k=>k.st!=='gone')}}
function drawThemeBack(){if(!G.theme)return;if(drawThemeBack2())return;const cast=typeof castMode==='function'&&castMode();ctx.save();
  if(G.theme==='ice'){ctx.lineCap='round';if(!cast){ctx.shadowColor='#7fe3ff';ctx.shadowBlur=10}ctx.strokeStyle='rgba(232,251,255,.9)';ctx.lineWidth=3;ctx.beginPath();
    for(const r of G.sPlats){if(r.inv)continue;ctx.moveTo(r.x+2,r.y-3);ctx.lineTo(r.x+r.w-2,r.y-3+(r.ty||0))}for(const b of G.sBlocks){if(b.inv)continue;ctx.moveTo(b.x+2,b.y-3);ctx.lineTo(b.x+b.w-2,b.y-3)}ctx.stroke();ctx.shadowBlur=0;
    for(const s of G.iceSegs){if(s.gone)continue;ctx.fillStyle='rgba(127,227,255,.22)';ctx.fillRect(s.x+1,s.y,s.w-2,s.h);ctx.strokeStyle='rgba(200,245,255,.9)';ctx.lineWidth=2;ctx.strokeRect(s.x+1,s.y,s.w-2,s.h);
      ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(s.x+8,s.y+4);ctx.lineTo(s.x+16,s.y+10);ctx.lineTo(s.x+13,s.y+14);ctx.stroke()}}
  else{const t=G.tide;if(t){const y=t.l.y;const g=ctx.createLinearGradient(0,y-90,0,y);g.addColorStop(0,'rgba(255,70,20,0)');g.addColorStop(1,'rgba(255,70,20,.22)');ctx.fillStyle=g;ctx.fillRect(0,y-90,W,90)}
    ctx.strokeStyle='rgba(255,110,40,.55)';ctx.lineWidth=3;ctx.beginPath();for(const r of G.sPlats){if(r.inv)continue;ctx.moveTo(r.x+4,r.y+(r.h||8)+2);ctx.lineTo(r.x+r.w-4,r.y+(r.h||8)+2+(r.ty||0))}ctx.stroke();
    for(const k of G.rocks)if(k.st==='warn'){const a=Math.floor(k.t*10)%2?.9:.35;ctx.globalAlpha=a;ctx.fillStyle='#ff5a1e';const y0=(G.wt??0)+8;ctx.beginPath();ctx.moveTo(k.x-12,y0);ctx.lineTo(k.x+12,y0);ctx.lineTo(k.x,y0+18);ctx.fill();
      ctx.setLineDash([6,10]);ctx.strokeStyle='rgba(255,90,30,.45)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(k.x,y0+22);ctx.lineTo(k.x,y0+160);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}}
  ctx.restore()}
function drawThemeFront(){if(!G.theme)return;drawThemeFront2();ctx.save();
  for(const a of G.amb){if(a.k==='snow'){ctx.fillStyle='rgba(235,250,255,.7)'}else{ctx.fillStyle=`rgba(255,${120+Math.floor(80*Math.sin(G.time*3+a.ph)**2)},40,.8)`}ctx.fillRect(a.x,a.y,a.s,a.s)}
  for(const k of G.rocks){if(k.st!=='fall')continue;ctx.save();ctx.translate(k.x,k.y);ctx.rotate(k.rot);ctx.fillStyle='#3a2a22';ctx.strokeStyle='#ff7a30';ctx.lineWidth=2.5;ctx.beginPath();
    for(let i=0;i<7;i++){const a=i/7*PI*2,rr=k.r*(.8+.2*Math.sin(i*2.3));i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
  if(G.banner&&G.banner.t>0&&G.phase!=='fight'){const al=Math.min(1,G.banner.t);ctx.globalAlpha=al*.9;ctx.font='800 34px Chakra,system-ui';ctx.textAlign='center';const TN={ice:['Glace','#bff4ff'],volcano:['Volcan','#ff8a40'],jungle:['Jungle','#7ddc5a'],factory:['Usine','#ffd60a'],castle:['Château','#d9b8ff'],space:['Espace','#9fd4ff']}[G.theme];ctx.fillStyle=TN[1];ctx.fillText('Thème : '+TN[0],W/2,H*.2)}
  ctx.restore()}

/* ---------- thèmes 2 : Jungle, Usine, Château, Espace ---------- */
function emptySpot(w,h,y0,y1,freeBox,R){for(let t=0;t<80;t++){const x=(G.wl??0)+40+R()*(((G.wr??W)-40-w)-((G.wl??0)+40)),y=y0+R()*(y1-y0);if(freeBox({x:x-50,y:y-h,w:w+100,h:h*2}))return{x,y}}return null}
function themeSetup2(D,R,rnd2,solids,clearBelow,freeBox,cast){const th=G.theme;
  if(th==='jungle'){
    for(let i=0;i<Math.round(1+D);i++){const w=rnd2(170,250),sp=emptySpot(w,110,H*.3,H*.62,freeBox,R);if(!sp)continue;const o=mkProp('plank',sp.x,sp.y,w,16,{hp:150,vine:true});
      for(const c of[0,1]){const x=o.P[c].x+(c?-6:6);addRope(o,x,hangAnchor(x,sp.y),x,o.P[c].y-1,[c])}G.props.push(o)}
    propsLists();refreshLists();
    G.vines=[];for(const r of solids){if(clearBelow(r.x+r.w/2,r.y+(r.h||8))<50)continue;for(let x=r.x+12;x<r.x+r.w-8;x+=26+((x*7)%17))G.vines.push({x,y:r.y+(r.h||8),l:14+((x*13)%46)})}
    for(let i=0;i<(cast?14:28)*D;i++)G.amb.push({x:R()*W,y:R()*H,v:rnd2(10,30),s:rnd2(2,3.5),ph:R()*7,k:'fly'})}
  else if(th==='factory'){
    const ps=G.sPlats.filter(r=>!r.ty&&!r.inv&&r.w>=120);ps.forEach((r,i)=>{if(R()<.45*D||i===0)r.conv=(R()<.5?-1:1)*rnd2(110,170)});
    const tops=[...G.sPlats.filter(r=>!r.ty&&!r.conv),...G.sBlocks.filter(b=>!b.inv&&!b.rampSide)].filter(r=>r.w>=170);
    for(let i=0;i<Math.min(tops.length,Math.round(.6+D));i++){const r=tops.splice(Math.floor(R()*tops.length),1)[0];G.saws2.push({r,x:r.x+r.w/2,dir:R()<.5?-1:1,rad:20,rot:0,hit:new Map()})}}
  else if(th==='castle'){
    for(let i=0;i<Math.round(1+D*1.4);i++){const sp=emptySpot(70,140,H*.18,H*.5,freeBox,R);if(!sp)continue;const w=62,h=40,o=mkProp('lamp',sp.x,sp.y,w,h,{hp:30,glow:R()*7,chain:true,chand:true});
      const cx=sp.x+w/2;addRope(o,cx,hangAnchor(cx,sp.y),cx,sp.y-12,[0,1]);G.props.push(o)}
    propsLists();
    G.torches=[];for(const b of G.sBlocks)if(!b.inv&&!b.rampSide&&b.w>=60){G.torches.push({x:b.x+8,y:b.y},{x:b.x+b.w-8,y:b.y})}}
  else if(th==='space'){
    G.mod=Object.assign({},G.mod,{g:(G.mod.g||1)*.6});
    for(let i=0;i<Math.round(1+D);i++){const w=rnd2(120,180),sp=emptySpot(w,120,H*.3,H*.62,freeBox,R);if(!sp)continue;const p={x:sp.x,y:sp.y,w,h:12,dyn:true,y0:sp.y,ph:R()*7,float:true};G.floats.push(p)}
    G.xPlats=(G.xPlats||[]).concat(G.floats);refreshLists();
    for(let i=0;i<(cast?40:80)*D;i++)G.stars.push({x:R()*W,y:R()*H,s:R()<.15?2.6:1.4,ph:R()*7})}}
function snakeKill(k){if(k.dead)return;k.dead=true;SFX.hit();for(let i=0;i<8;i++)G.parts.push({x:k.x,y:k.y-5,vx:rnd(-180,180),vy:rnd(-260,-40),t:rnd(.3,.6),col:i%2?'#5fd04a':'#2a7a22',r:rnd(2,4)})}
function surfUnder(x,y,maxd){let best=null;if(G.floor){const g=GY(x);if(g>=y-2&&g-y<maxd)best=g}for(const r of[...G.plats,...G.blocks]){const t=r.P?r.y:PY(r,x);if(x>r.x&&x<r.x+r.w&&t>=y-2&&t-y<maxd&&(best==null||t<best))best=t}return best}
function themeTick2(dt){const th=G.theme;if(th==='ice'||th==='volcano')return false;const D=[.5,1,1.8][prefs.density??1];if(G.banner)G.banner.t-=dt;
  for(const a of G.amb){a.x+=Math.sin(G.time*1.3+a.ph)*30*dt;a.y+=Math.cos(G.time*1.1+a.ph)*22*dt}
  if(G.phase!=='fight')return true;
  if(th==='jungle'){G.snakeT-=dt*D;if(G.snakeT<=0&&G.snakes.filter(k=>!k.dead).length<Math.round(2+D)){G.snakeT=rnd(5,9);const src=G.sPlats.filter(r=>!r.inv&&r.w>60&&!r.ty);let x,y;
      if(src.length&&Math.random()<.7){const r=src[Math.floor(Math.random()*src.length)];x=r.x+20+Math.random()*(r.w-40);y=r.y+(r.h||8)+4}else{x=rnd(W*.15,W*.85);y=(G.wt??0)+5}
      G.snakes.push({x,y,vx:0,vy:0,dir:Math.random()<.5?-1:1,onG:false,t:24,bite:new Map(),ph:Math.random()*7})}
    for(const k of G.snakes){if(k.dead)continue;k.t-=dt;if(k.t<=0){k.dead=true;continue}k.ph+=dt*8;
      if(!k.onG){k.vy+=1400*(G.mod.g||1)*dt;const ny=k.y+k.vy*dt,s=surfUnder(k.x,k.y,k.vy*dt+4);if(s!=null&&ny>=s){k.y=s;k.vy=0;k.onG=true}else k.y=ny;if(k.y>H+60)k.dead=true}
      else{const nx=k.x+k.dir*75*dt,s=surfUnder(nx,k.y-6,14);const wall=(G.wl!=null&&nx<G.wl+10)||(G.wr!=null&&nx>G.wr-10)||G.blocks.some(b=>nx>b.x&&nx<b.x+b.w&&k.y-4>b.y&&k.y-4<b.y+b.h);
        if(s==null||wall)k.dir*=-1;else{k.x=nx;k.y=s}}
      for(const p of G.players){if(p.out||p.dead>0)continue;const cd=k.bite.get(p)||0;if(cd>0){k.bite.set(p,cd-dt);continue}if(ov({x:k.x-14,y:k.y-12,w:28,h:12},p)){k.bite.set(p,1);hurt(p,10,Math.sign(p.x+p.w/2-k.x)||1,-.4,260,'#5fd04a')}}}
    G.snakes=G.snakes.filter(k=>!k.dead)}
  else if(th==='factory'){for(const p of G.players){const r=p.platRef;if(p.onG&&r&&r.conv&&!p.out)p.x+=r.conv*dt}
    for(const it of G.items||[]){const r=G.sPlats.find(r=>r.conv&&it.x>r.x&&it.x<r.x+r.w&&Math.abs((it.y+(it.h||0))-r.y)<6);if(r)it.x+=r.conv*dt}
    for(const sw of G.saws2){const r=sw.r;sw.x+=sw.dir*150*dt;if(sw.x<r.x+sw.rad){sw.x=r.x+sw.rad;sw.dir=1}if(sw.x>r.x+r.w-sw.rad){sw.x=r.x+r.w-sw.rad;sw.dir=-1}sw.rot+=dt*14;const cy=r.y-sw.rad*.55;
      for(const p of G.players){if(p.out||p.dead>0)continue;const cd=sw.hit.get(p)||0;if(cd>0){sw.hit.set(p,cd-dt);continue}if(Math.hypot(clamp(sw.x,p.x,p.x+p.w)-sw.x,clamp(cy,p.y,p.y+p.h)-cy)<sw.rad){sw.hit.set(p,.6);hurt(p,30,Math.sign(p.x+p.w/2-sw.x)||1,-.6,620,'#ffd60a');for(let i=0;i<6;i++)G.parts.push({x:sw.x,y:cy,vx:rnd(-240,240),vy:rnd(-300,-60),t:.3,col:'#ffd060',r:2})}}}}
  else if(th==='castle'){if(G.floor){G.ballT-=dt*D;if(G.ballT<=0&&!G.balls.length){G.ballT=rnd(11,16);const d=Math.random()<.5?1:-1;G.balls.push({d,x:d>0?(G.wl??0)-40:(G.wr??W)+40,r:34,st:'warn',t:1.6,rot:0,hit:new Set()});G.texts.push({x:W/2,y:H*.25,s:'Attention, la boule !',col:'#ff6a8a',t:1.4})}}
    for(const b of G.balls){if(b.st==='warn'){b.t-=dt;if(b.t<=0){b.st='roll';b.y=GY(clamp(b.x,0,W))-b.r;b.vy=0}continue}
      const nx=b.x+b.d*520*dt,bot=b.y+b.r;
      // côté : un bloc (ou une caisse) plus haut qu'une petite marche fait rebondir la boule
      const bl=G.blocks.find(k=>!k.P&&nx+b.r>k.x&&nx-b.r<k.x+k.w&&bot>k.y+14&&b.y-b.r<k.y+k.h&&!(b.x+b.r>k.x&&b.x-b.r<k.x+k.w));
      if(bl||(G.wl!=null&&nx-b.r<G.wl&&b.d<0&&b.x>G.wl)||(G.wr!=null&&nx+b.r>G.wr&&b.d>0&&b.x<G.wr)){b.d*=-1;b.bn=(b.bn||0)+1;G.shake=Math.max(G.shake,6);SFX.thud&&SFX.thud();
        if(b.bn>2){b.st='gone';for(let i=0;i<14;i++)G.parts.push({x:b.x,y:b.y,vx:rnd(-300,300),vy:rnd(-400,-60),t:rnd(.3,.7),col:i%2?'#c9d1dc':'#3a3f4a',r:rnd(2.5,5)})}}
      else{b.x=nx;b.rot+=b.d*520*dt/b.r}
      // vertical : suit le sol et les meubles, tombe dans le vide
      b.vy=(b.vy||0)+1800*(G.mod.g||1)*dt;let ny=b.y+b.vy*dt;const s=surfUnder(b.x,b.y+b.r-18,Math.max(40,b.vy*dt+24));
      if(s!=null&&ny+b.r>=s){if(b.vy>600){G.shake=Math.max(G.shake,5);SFX.thud&&SFX.thud()}ny=s-b.r;b.vy=0}b.y=ny;const y=b.y;if(b.y>H+120)b.st='gone';
      for(const p of G.players)if(!p.out&&p.dead<=0&&!b.hit.has(p)&&Math.hypot(clamp(b.x,p.x,p.x+p.w)-b.x,clamp(y,p.y,p.y+p.h)-y)<b.r){b.hit.add(p);hurt(p,45,b.d,-.7,1100,'#ff6a8a');G.shake=Math.max(G.shake,8)}
      for(const o of G.props||[])if(!o.dead&&!o.gone&&Math.abs(o.cx-b.x)<b.r+o.w/2&&o.y+o.h>y-b.r&&o.y<y+b.r){propKick(o,b.x,y,b.d*900,-500);damageBrk(o,25,b.x,y)}
      if(b.x<(G.wl??0)-80||b.x>(G.wr??W)+80)b.st='gone'}
    G.balls=G.balls.filter(b=>b.st!=='gone')}
  else if(th==='space'){for(const p of G.floats){p.y=p.y0+Math.sin(G.time*1.2+p.ph)*28}
    G.laserT-=dt*D;if(G.laserT<=0&&!G.lasers.length){G.laserT=rnd(7,11);const top=(G.wt??0)+60,bot=(G.floor?Math.min(...fpWorld().map(q=>q[1])):H)-50;G.lasers.push({y:rnd(top,bot),st:'warn',t:1.3,hit:new Set()})}
    for(const l of G.lasers){l.t-=dt;if(l.st==='warn'&&l.t<=0){l.st='on';l.t=1.4;SFX.shot&&SFX.shot()}else if(l.st==='on'){for(const p of G.players)if(!p.out&&p.dead<=0&&!l.hit.has(p)&&p.y<l.y&&p.y+p.h>l.y){l.hit.add(p);hurt(p,20,Math.sign(p.vx)||1,-.5,300,'#ff2e63')}if(l.t<=0)l.st='gone'}}
    G.lasers=G.lasers.filter(l=>l.st!=='gone')}
  return true}
function drawThemeBack2(){const th=G.theme;if(th==='ice'||th==='volcano')return false;const cast=typeof castMode==='function'&&castMode();ctx.save();
  if(th==='jungle'){ctx.strokeStyle='rgba(90,190,70,.8)';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();for(const v of G.vines||[]){const sw=Math.sin(G.time*1.4+v.x*.05)*3;ctx.moveTo(v.x,v.y);ctx.quadraticCurveTo(v.x+sw,v.y+v.l*.5,v.x+sw*1.6,v.y+v.l)}ctx.stroke();
    ctx.fillStyle='#4fb83a';for(const v of G.vines||[]){const sw=Math.sin(G.time*1.4+v.x*.05)*3;ctx.beginPath();ctx.ellipse(v.x+sw*1.6,v.y+v.l,4,7,.5,0,7);ctx.fill()}
    ctx.strokeStyle='rgba(110,220,80,.85)';ctx.lineWidth=3;ctx.beginPath();for(const r of G.sPlats){if(r.inv)continue;ctx.moveTo(r.x,r.y-2);ctx.lineTo(r.x+r.w,r.y-2+(r.ty||0))}ctx.stroke()}
  else if(th==='factory'){for(const r of G.sPlats){if(!r.conv)continue;ctx.fillStyle='rgba(40,44,54,.9)';ctx.fillRect(r.x,r.y-7,r.w,8);ctx.fillStyle='#ffd60a';const off=((G.time*r.conv)%24+24)%24,d=Math.sign(r.conv);
      ctx.save();ctx.beginPath();ctx.rect(r.x,r.y-7,r.w,8);ctx.clip();for(let x=r.x-24+off;x<r.x+r.w+24;x+=24){ctx.beginPath();ctx.moveTo(x,r.y-6);ctx.lineTo(x+6*d,r.y-3);ctx.lineTo(x,r.y);ctx.lineTo(x+3*d,r.y-3);ctx.fill()}ctx.restore()}
    for(const sw of G.saws2){const r=sw.r;ctx.strokeStyle='rgba(255,214,10,.35)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(r.x+sw.rad,r.y-2);ctx.lineTo(r.x+r.w-sw.rad,r.y-2);ctx.stroke()}}
  else if(th==='castle'){for(const t of G.torches||[]){const fl=Math.sin(G.time*12+t.x)*2;ctx.fillStyle='#5a4a3a';ctx.fillRect(t.x-2,t.y-14,4,14);ctx.fillStyle='#ff9a2e';ctx.beginPath();ctx.ellipse(t.x,t.y-20+fl*.3,5,9+fl,0,0,7);ctx.fill();ctx.fillStyle='#ffe08a';ctx.beginPath();ctx.ellipse(t.x,t.y-18,2.5,5,0,0,7);ctx.fill()}
    for(const b of G.balls)if(b.st==='warn'&&Math.floor(b.t*8)%2){const x=b.d>0?(G.wl??0)+40:(G.wr??W)-40,y=GY(clamp(x,0,W))-40;ctx.fillStyle='#ff2e63';ctx.font='800 40px Chakra,system-ui';ctx.textAlign='center';ctx.fillText(b.d>0?'▶':'◀',x,y)}}
  else if(th==='space'){for(const s of G.stars){ctx.globalAlpha=.35+.35*Math.sin(G.time*2+s.ph)**2;ctx.fillStyle='#dff0ff';ctx.fillRect(s.x,s.y,s.s,s.s)}ctx.globalAlpha=1;
    for(const p of G.floats){if(!cast){ctx.shadowColor='#9fd4ff';ctx.shadowBlur=12}ctx.fillStyle='rgba(159,212,255,.12)';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle='#cfe9ff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+p.w,p.y);ctx.stroke();ctx.shadowBlur=0;
      ctx.fillStyle='rgba(159,212,255,.5)';for(const dx of[.25,.75]){ctx.beginPath();ctx.moveTo(p.x+p.w*dx-6,p.y+p.h);ctx.lineTo(p.x+p.w*dx+6,p.y+p.h);ctx.lineTo(p.x+p.w*dx,p.y+p.h+10+Math.sin(G.time*20+dx*9)*3);ctx.fill()}}
    for(const l of G.lasers){const x0=G.wl??0,x1=G.wr??W;if(l.st==='warn'){ctx.globalAlpha=Math.floor(l.t*10)%2?.8:.25;ctx.strokeStyle='#ff2e63';ctx.lineWidth=1.5;ctx.setLineDash([10,8]);ctx.beginPath();ctx.moveTo(x0,l.y);ctx.lineTo(x1,l.y);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}
      else{if(!cast){ctx.shadowColor='#ff2e63';ctx.shadowBlur=18}ctx.strokeStyle='#ff2e63';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x0,l.y);ctx.lineTo(x1,l.y);ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0}}}
  ctx.restore();return true}
function drawThemeFront2(){const th=G.theme;ctx.save();
  if(th==='jungle'){for(const a of G.amb){ctx.globalAlpha=.4+.6*Math.sin(G.time*4+a.ph)**2;ctx.fillStyle='#d6ff7a';ctx.fillRect(a.x,a.y,a.s,a.s)}ctx.globalAlpha=1;
    for(const k of G.snakes){if(k.dead)continue;ctx.strokeStyle='#4fc23a';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();for(let i=0;i<=8;i++){const x=k.x-k.dir*(i*3.6-14),y=k.y-5+Math.sin(k.ph+i*.9)*3*(k.onG?1:2);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
      ctx.fillStyle='#2a7a22';ctx.beginPath();ctx.arc(k.x+k.dir*15,k.y-6,5,0,7);ctx.fill();ctx.fillStyle='#ffe066';ctx.fillRect(k.x+k.dir*16,k.y-8,2,2)}}
  else if(th==='factory'){for(const sw of G.saws2){const cy=sw.r.y-sw.rad*.55;ctx.save();ctx.translate(sw.x,cy);ctx.rotate(sw.rot);ctx.fillStyle='#c9d1dc';ctx.beginPath();for(let i=0;i<16;i++){const a=i/16*PI*2,rr=i%2?sw.rad:sw.rad*.78;i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}ctx.closePath();ctx.fill();
      ctx.fillStyle='#2a2f3a';ctx.beginPath();ctx.arc(0,0,sw.rad*.32,0,7);ctx.fill();ctx.restore()}}
  else if(th==='castle'){for(const b of G.balls){if(b.st!=='roll')continue;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rot);ctx.fillStyle='#3a3f4a';ctx.beginPath();ctx.arc(0,0,b.r*.8,0,7);ctx.fill();ctx.fillStyle='#c9d1dc';
      for(let i=0;i<10;i++){const a=i/10*PI*2;ctx.beginPath();ctx.moveTo(Math.cos(a-.18)*b.r*.75,Math.sin(a-.18)*b.r*.75);ctx.lineTo(Math.cos(a)*b.r*1.12,Math.sin(a)*b.r*1.12);ctx.lineTo(Math.cos(a+.18)*b.r*.75,Math.sin(a+.18)*b.r*.75);ctx.fill()}ctx.restore()}}
  ctx.restore()}

// baril explosif, style néon : corps sombre, liseré corail, bandes, symbole danger, voyant qui clignote
function drawBarrel(it,cast){const x=it.x+5,y=it.y+1,w=it.w-10,h=it.h-2,cx=x+w/2,blink=Math.floor(it.t*3)%2;ctx.save();
  const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#3a1520');g.addColorStop(.45,'#5a1d2c');g.addColorStop(1,'#1a080d');ctx.fillStyle=g;rr(x,y+3,w,h-6,5);ctx.fill();
  if(!cast){ctx.shadowColor='#ff2e63';ctx.shadowBlur=10}ctx.strokeStyle='#ff2e63';ctx.lineWidth=2.2;rr(x,y+3,w,h-6,5);ctx.stroke();ctx.shadowBlur=0;
  ctx.strokeStyle='rgba(255,46,99,.6)';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(cx,y+4,w/2-1,2.5,0,0,7);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x,y+h*.3);ctx.lineTo(x+w,y+h*.3);ctx.moveTo(x,y+h*.78);ctx.lineTo(x+w,y+h*.78);ctx.stroke();
  const ty=y+h*.54;ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.moveTo(cx,ty-7);ctx.lineTo(cx+7,ty+5);ctx.lineTo(cx-7,ty+5);ctx.closePath();ctx.fill();
  ctx.fillStyle='#1a080d';ctx.fillRect(cx-1,ty-3,2,5);ctx.fillRect(cx-1,ty+3,2,1.6);
  ctx.fillStyle=blink?'#ff2e63':'#5a1d2c';if(!cast&&blink){ctx.shadowColor='#ff2e63';ctx.shadowBlur=8}ctx.beginPath();ctx.arc(cx,y+1.5,2.5,0,7);ctx.fill();ctx.restore()}

/* lave : magma jaune-orangé, surface en bulles rondes qui ondulent, lueur au-dessus, bulles qui éclatent et braises */
function drawLavaPool(l){const t=G.time,cast=castMode(),x0=Math.max(l.x,-20),x1=Math.min(l.x+l.w,W+20),top=l.y+6,bot=Math.min(l.y+l.h,H+40);if(x1<=x0||top>H+30)return;
  const dt=Math.min(.05,Math.max(0,t-(l.lt??t)));l.lt=t;l.bub=l.bub||[];ctx.save();
  // lueur au-dessus de la surface
  const gl=ctx.createLinearGradient(0,top-70,0,top+4);gl.addColorStop(0,'rgba(255,140,30,0)');gl.addColorStop(1,'rgba(255,140,30,.30)');ctx.fillStyle=gl;ctx.fillRect(x0,top-70,x1-x0,74);
  // corps : dégradé du jaune (surface) vers l'orange profond
  const gb=ctx.createLinearGradient(0,top,0,top+Math.min(140,bot-top));gb.addColorStop(0,'#ffd23a');gb.addColorStop(.25,'#ffab2e');gb.addColorStop(1,'#e8571a');ctx.fillStyle=gb;ctx.fillRect(x0,top+6,x1-x0,bot-top-6);
  // remous sombres qui dérivent dans le magma
  if(bot-top>30){ctx.fillStyle='rgba(200,70,20,.35)';for(let i=0;i<Math.ceil((x1-x0)/140);i++){const cx=x0+((i*140+t*18*(i%2?1:-1))%(x1-x0+140)+(x1-x0+140))%(x1-x0+140)-70,cy=top+22+((i*37)%Math.max(8,Math.min(60,bot-top-30)));ctx.beginPath();ctx.ellipse(cx,cy,34,7,0,0,7);ctx.fill()}}
  // crête faite de bulles rondes
  ctx.fillStyle='#ffe066';ctx.beginPath();for(let x=x0-10;x<=x1+10;x+=26){const k=x*.31,r=14+Math.sin(t*2.2+k)*5+Math.sin(k*2.3)*3,y=top+7+Math.sin(t*1.6+k*1.7)*2.5;ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,7)}ctx.fill();
  ctx.fillStyle='#fff3b0';ctx.beginPath();for(let x=x0-10;x<=x1+10;x+=26){const k=x*.31,r=(14+Math.sin(t*2.2+k)*5+Math.sin(k*2.3)*3)*.4,y=top+3+Math.sin(t*1.6+k*1.7)*2.5;ctx.moveTo(x-3+r,y);ctx.arc(x-3,y,r,0,7)}ctx.fill();
  // bulles qui gonflent puis éclatent en braises
  if(G.phase&&Math.random()<dt*(x1-x0)/(cast?260:140))l.bub.push({x:x0+Math.random()*(x1-x0),r:0,m:6+Math.random()*9,t:0});
  ctx.fillStyle='#ffcf3a';ctx.strokeStyle='#fff3b0';ctx.lineWidth=2;
  for(const b of l.bub){b.t+=dt;b.r=Math.min(b.m,b.t*30);const y=top+2-b.r*.6;ctx.beginPath();ctx.arc(b.x,y,b.r,0,7);ctx.fill();ctx.stroke();
    if(b.r>=b.m){b.pop=1;for(let i=0;i<(cast?2:4);i++)G.parts.push({x:b.x,y,vx:rnd(-70,70),vy:rnd(-260,-120),t:rnd(.4,.8),col:i%2?'#ffd23a':'#ff7a1a',r:rnd(1.5,3)})}}
  l.bub=l.bub.filter(b=>!b.pop);
  // braises qui montent en continu
  if(!cast&&Math.random()<dt*(x1-x0)/90)G.parts.push({x:x0+Math.random()*(x1-x0),y:top,vx:rnd(-20,20),vy:rnd(-140,-60),t:rnd(.6,1.2),col:'#ffb020',r:rnd(1.2,2.4)});
  ctx.restore()}

// caisse métallique du décor qui bouge : acier sombre, liseré or, bande de danger, rivets
function boxArt(w,h,r){ctx.fillStyle='#161b28';rr(-w/2,-h/2,w,h,5);ctx.fill();ctx.strokeStyle='#ffd60a';ctx.lineWidth=2.5;rr(-w/2,-h/2,w,h,5);ctx.stroke();
  ctx.save();ctx.beginPath();ctx.rect(-w/2+3,-h/2+3,w-6,9);ctx.clip();ctx.fillStyle='#ffd60a';for(let x=-w/2-10;x<w/2+10;x+=14){ctx.beginPath();ctx.moveTo(x,-h/2+12);ctx.lineTo(x+7,-h/2+3);ctx.lineTo(x+13,-h/2+3);ctx.lineTo(x+6,-h/2+12);ctx.fill()}ctx.restore();
  ctx.strokeStyle='rgba(255,214,10,.35)';ctx.lineWidth=1.5;ctx.strokeRect(-w/2+6,-h/2+16,w-12,h-22);ctx.fillStyle='#8a93ab';for(const[x,y]of[[-w/2+6,h/2-6],[w/2-6,h/2-6],[-w/2+6,-h/2+16],[w/2-6,-h/2+16]]){ctx.beginPath();ctx.arc(x,y,1.8,0,7);ctx.fill()}
  if(r<.66){ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-w*.15,-h/2+12);ctx.lineTo(0,0);ctx.lineTo(-w*.08,h/2);if(r<.33){ctx.moveTo(w*.2,-h/2+12);ctx.lineTo(w*.08,h*.1)}ctx.stroke()}}

/* ---------- s'accrocher : rebords des meubles et cordes ---------- */
function tryGrab(p,I){if(p.hangCd>0||p.st>0||p.dash>0||I.down||p.vy<-380*p.K||p.ph)return;const K=p.K||1,hx=p.x+p.w/2,hy=p.y+6*K;
  // cordes, lianes, chaînes
  for(const o of G.props||[]){if(o.dead)continue;for(const c of o.C){if(!c.rope||c.cut||c.att)continue;const A=o.P[c.i],B=o.P[c.j],ex=B.x-A.x,ey=B.y-A.y,l2=ex*ex+ey*ey||1,t=clamp(((hx-A.x)*ex+(hy-A.y)*ey)/l2,0,1),qx=A.x+ex*t,qy=A.y+ey*t;
    if(Math.hypot(hx-qx,hy-qy)<20*K){const j=t<.5&&!A.pin?c.i:c.j;wakeP(o);const q=o.P[j],h=G.prH||STEP/2;q.px=q.x-p.vx*h*.6;q.py=q.y-p.vy*h*.3;p.hang={k:'rope',o,j,t:0};p.vx=p.vy=0;p.air=0;p.airDash=false;SFX.pick&&SFX.pick();return}}}
  // rebords : il faut aller vers le bord (ou ne pas s'en éloigner)
  const cand=[...G.sBlocks.filter(b=>!b.rampSide),...G.sPlats];
  for(const r of cand){for(const sd of[-1,1]){const ex=sd<0?r.x:r.x+r.w,ey=r.ty?PY(r,ex):r.y;if(I.mx*sd>.3)continue;
    const near=sd<0?(p.x+p.w>ex-16*K&&p.x+p.w<ex+12*K):(p.x<ex+16*K&&p.x>ex-12*K);if(!near||p.y<ey-4*K||p.y>ey+22*K)continue;
    const top={x:sd<0?ex+2:ex-p.w-2,y:ey-p.h,w:p.w,h:p.h-2};if(G.blocks.some(b=>ov(top,b)))continue;
    p.hang={k:'ledge',r,sd,ex,ey,t:0};p.x=sd<0?ex-p.w+5*K:ex-5*K;p.y=ey+12*K;p.vx=p.vy=0;p.face=-sd;p.air=0;p.airDash=false;p.onG=false;SFX.pick&&SFX.pick();return}}}
function hangTick(p,I,dt){const h=p.hang,K=p.K||1;h.t+=dt;p.onG=false;p.sliding=false;p.hold=0;
  const rel=(vx,vy,cd)=>{p.hang=null;p.hangCd=cd;p.vx=vx;p.vy=vy;return false};
  if(h.k==='ledge'&&h.climb!=null){h.climb+=dt;const k=Math.min(1,h.climb/.6),sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},x0=h.sd<0?h.ex-p.w+5*K:h.ex-5*K,x1=h.sd<0?h.ex+2:h.ex-p.w-2,y0=h.ey+12*K,y1=h.ey-p.h;
    p.x=x0+(x1-x0)*sm((k-.5)/.5);p.y=y0+(y1-y0)*sm(k/.6);p.vx=p.vy=0;p.face=-h.sd;if(k>=1){p.hang=null;p.hangCd=.25;p.y=y1;p.vy=0;p.onG=true;return false}return true}
  if(h.k==='ledge'){p.x=h.sd<0?h.ex-p.w+5*K:h.ex-5*K;p.y=h.ey+12*K;p.vx=p.vy=0;p.face=-h.sd;
    const away=I.mx*h.sd>.4,climb=(p.pr.jump&&!away)||I.up||(p.bot&&h.t>.25);
    if(p.pr.down||(I.down&&h.t>.12)){rel(0,80*K,.4);return false}
    if(p.pr.jump&&away){p.pr.jump=false;SFX.jump();p.face=h.sd;return rel(h.sd*520*K,-900*K,.3)}
    if(climb){p.pr.jump=false;h.climb=0;SFX.jump();puff(h.ex,h.ey,'#fff',4);return true}
    return true}
  // corde : le joueur suit la particule et la fait balancer
  const o=h.o,q=o.P[h.j],gh=G.prH||STEP/2;
  const r=o.ropes.find(r=>h.j>=r.s&&h.j<=r.s+r.n),held=r&&!o.C.some(c=>c.cut&&c.rope&&!c.att&&c.i>=r.s&&c.i<h.j);
  const qvx=(q.x-q.px)/gh,qvy=(q.y-q.py)/gh;
  if(!held||o.dead){return rel(qvx,qvy,.35)}
  q.py-=1300*dt*gh;q.px-=I.mx*2200*dt*gh;
  // le corps prolonge la corde : il penche avec elle, suspendu par les mains
  const u=o.P[Math.max(r.s,h.j-1)],dx=q.x-u.x,dy=q.y-u.y,dl=Math.hypot(dx,dy)||1,ta=h.j>r.s?Math.atan2(-dx/dl,dy/dl):0;p.spin+=(ta-p.spin)*Math.min(1,dt*14);
  const sn=Math.sin(p.spin),cs=Math.cos(p.spin);p.x=q.x-48*K*sn-p.w/2;p.y=q.y+48*K*cs-32*K;p.vx=qvx;p.vy=qvy;p.pump=I.mx;if(I.mx)p.face=I.mx>0?1:-1;
  if(p.pr.jump){p.pr.jump=false;SFX.jump();return rel(qvx*1.25+I.mx*260*K,Math.min(qvy,0)-760*K,.3)}
  if(p.pr.down||(I.down&&h.t>.15)||(p.bot&&h.t>.6))return rel(qvx,qvy,.4);
  return true}
