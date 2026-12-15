/* Bagarre Murale — 🏍️ Trial : une moto par joueur, course d'une porte à l'autre sur les meubles du mur (dans les deux sens, avec demi-tour).
   Utilise le tronc commun (index.html) : map(), wr(), fpWorld(), wallsOf(), readCtrl(), SFX, ctx, W, H, csNow(), winTo()…
   Physique « à points » : roue arrière, roue avant et pilote reliés par des liaisons rigides. */

const TURN_T=.4; // durée du demi-tour (s)
const TRIAL={g:1500,gas:3400,vmax:620,hop:230,airRot:3.4,wheelie:42,stoppie:22,press:900,brake:.86,sz:1.25};
let trSegs=[],trHaz=[],trL=0,trR=W,trGates=[],trDyn=[],trDSegs=[],trDt=1/120;

function trialTerrain(){
  const S=[],m=map(),R=m.rects.map(wr);const add=(ax,ay,bx,by,one)=>S.push({ax,ay,bx,by,one});
  if(m.floor){const P=fpWorld();for(let i=0;i<P.length-1;i++)add(P[i][0],P[i][1],P[i+1][0],P[i+1][1],false)}
  for(const r of R){
    // plateformes : solides par en dessous (on se cogne dessous, utile pour les circuits aller-retour), sauf réglage « Plateformes traversables »
    if(r.t==='p')add(r.x,r.y,r.x+r.w,r.y+(r.ty||0),prefs.passPlats===true);
    else if(r.t==='b'||r.t==='d'){add(r.x,r.y,r.x+r.w,r.y);add(r.x+r.w,r.y,r.x+r.w,r.y+r.h);add(r.x+r.w,r.y+r.h,r.x,r.y+r.h);add(r.x,r.y+r.h,r.x,r.y)}
    else if(r.t==='r'){const d=r.dir===-1?-1:1;if(d>0){add(r.x,r.y+r.h,r.x+r.w,r.y);add(r.x+r.w,r.y,r.x+r.w,r.y+r.h)}else{add(r.x,r.y,r.x+r.w,r.y+r.h);add(r.x,r.y+r.h,r.x,r.y)}add(r.x,r.y+r.h,r.x+r.w,r.y+r.h)}}
  // plateforme penchée dont le bas touche presque le sol (ou un meuble) = une rampe : la roue arrivait à hauteur de son bord,
  // pas au-dessus, et passait dessous (plateforme traversable). On prolonge la pente, en dur, jusqu'à la surface en dessous.
  {const rw=14*csNow()*TRIAL.sz,base=S.slice();
    for(const r of R){if(r.t!=='p'||Math.abs(r.ty||0)<r.w*.05)continue;
      const k=Math.abs(r.ty)/r.w,lo=r.ty<0?{x:r.x,y:r.y,s:-1}:{x:r.x+r.w,y:r.y+r.ty,s:1};
      let g=Infinity;for(const s of base){if(s.ax===s.bx)continue;const a=Math.min(s.ax,s.bx),b=Math.max(s.ax,s.bx);if(lo.x<a||lo.x>b)continue;const y=s.ay+(s.by-s.ay)*(lo.x-s.ax)/(s.bx-s.ax);if(y>lo.y+.5&&y<g)g=y}
      if(g-lo.y>2.6*rw)continue;add(lo.x+lo.s*(g-lo.y)/k,g,lo.x,lo.y,false)}}
  // éléments qui bougent : bascules et plateformes mobiles
  trDyn=R.filter(r=>r.t==='k'||r.t==='m').map(r=>r.t==='k'?{k:'saw',r,cx:r.x+r.w/2,cy:r.y,th:0,om:0,load:0}:{k:'mov',r,hz:r.w>=r.h,pw:r.w>=r.h?Math.min(170,r.w*.45):r.w,ph:0,f:0,x:0,y:0,vx:0,vy:0});trDynUpd(0);
  const wl=wallsOf(m);trL=wl?wl.l*W:0;trR=wl?wl.r*W:W;add(trL,-600,trL,H+600);add(trR,H+600,trR,-600);if(wl&&wl.t!=null){const yt=wl.t*H;add(trR,yt,trL,yt)}
  trSegs=S;trHaz=R.filter(r=>r.t==='s'||r.t==='l');
  // portes : départ, 2 points de passage, arrivée (des lignes verticales à franchir)
  // une porte = un segment vertical (haut t, bas b) ; son drapeau se pose sur la première surface dans sa hauteur
  const xs=gatesOf(m).map(v=>clamp(v*W,trL+30,trR-30)),D=gateDirs(m),SP=gateSpans(m),n=xs.length;
  trGates=xs.map((x,i)=>{const t=SP[i][0]*H,b=SP[i][1]*H,full=SP[i][0]<=0&&SP[i][1]>=1;return{x,dir:D[i],t,b,full,y:full?surfAt(x,60):Math.min(surfAt(x,Math.max(t,60)),b),kind:i===0?'start':i===n-1?'end':'cp'}});
}
function trDynUpd(dt){trDSegs=[];
  for(const d of trDyn){
    if(d.k==='saw'){d.om+=(d.load*.045-d.om*2.2)*dt;d.th+=d.om*dt;const lim=.42;if(d.th>lim){d.th=lim;d.om=Math.min(0,d.om)}if(d.th<-lim){d.th=-lim;d.om=Math.max(0,d.om)}d.load=0;
      const dx=Math.cos(d.th)*d.r.w/2,dy=Math.sin(d.th)*d.r.w/2;trDSegs.push({ax:d.cx-dx,ay:d.cy-dy,bx:d.cx+dx,by:d.cy+dy,one:false,dyn:d})}
    else{const r=d.r,dist=d.hz?r.w-d.pw:r.h-14,ox=d.x,oy=d.y;if(dist>4)d.ph+=dt*110/dist*Math.PI;d.f=.5-.5*Math.cos(d.ph);
      d.x=d.hz?r.x+dist*d.f:r.x;d.y=d.hz?r.y:r.y+dist*d.f;if(dt>0){d.vx=(d.x-ox)/dt;d.vy=(d.y-oy)/dt}
      trDSegs.push({ax:d.x,ay:d.y,bx:d.x+d.pw,by:d.y,one:true,mv:d})}}}
// première surface sous y0 à l'abscisse x
function surfAt(x,y0){let best=H+200;for(const s of trSegs){if(s.ax===s.bx)continue;const lo=Math.min(s.ax,s.bx),hi=Math.max(s.ax,s.bx);if(x<lo||x>hi)continue;const y=s.ay+(s.by-s.ay)*(x-s.ax)/(s.bx-s.ax);if(y>=y0&&y<best)best=y}return best}

function mkBike(p,x,y0,exact,dir){y0=y0||60;const K=p.K,L=26*K,rw=14*K,d=dir||p.dir||1;p.dir=d;p.turn=null;p.brk=null;p.lean=0;
  // jamais derrière le bord gauche ni à cheval sur un obstacle : la moto entière doit être libre, sinon elle serait éjectée
  const lo=trL+L+rw+8,hi=trR-L-rw-8,flat=v=>{const a=surfAt(v-L-rw,60),b=surfAt(v,60),c=surfAt(v+L+rw,60);return Math.max(a,b,c)-Math.min(a,b,c)<10&&b<H+50};
  x=clamp(x,lo,hi);if(!exact)for(let d=0;d<=260;d+=12){if(flat(clamp(x+d,lo,hi))){x=clamp(x+d,lo,hi);break}if(flat(clamp(x-d,lo,hi))){x=clamp(x-d,lo,hi);break}}
  let y=Math.min(surfAt(x-L,y0),surfAt(x,y0),surfAt(x+L,y0))-rw-2;if(y>H)y=Math.min(H*.9,y0);
  const pt=(px,py)=>({x:px,y:py,px,py,vx:0,vy:0});
  p.R=pt(x-L*d,y);p.F=pt(x+L*d,y);p.T=pt(x,y-34*K);p.rot=0;p.crashT=0;p.onG=false;p.air=0;p.pcx=x}

function trialStart(){
  const hum=slots.filter(c=>c.type!=='bot');if(!hum.length)return;
  G={kind:'trial',players:hum.map((c,i)=>{const p={i,c,K:csNow()*TRIAL.sz,name:c.name,col:PAL[c.col],cp:0,time:0,done:false,best:null,prev:{...readCtrl(c),start:true,jump:true,atk:true}};return p}),
    score:hum.map(()=>0),round:0,time:0,hs:0,feed:[],texts:[],parts:[],fx:[],shake:0};
  trialRound();setMode('game');$('ov').hidden=true}
function trialRound(){
  G.round++;G.mod={n:'Trial'};buildLevel();trialTerrain();G.phase='count';G.pt=3;G.lastBeep=4;G.time=0;G.raceT=0;G.firstDone=null;G.paused=false;G.parts=[];G.texts=[];
  const st=trialStartOf(),d0=trGates[0].dir;G.players.forEach((p,k)=>{p.cp=0;p.cpAt=null;p.done=false;p.time=0;p.crashes=0;mkBike(p,st.x*W-k*14*d0,st.y!=null?st.y*H-40:60,map().tstart,d0);trEngine(p,true)})}

// manette : A ou RT = gaz, LT ou B = frein, X = sauter (hop), Y = revenir à la porte, clic du stick droit (R3) = demi-tour
// clavier : Espace/↑ gaz, F/K saut, G/L frein, H/J porte, R/I demi-tour
function trInput(p){const c=readCtrl(p.c);let gas=c.jump,brake=c.gren||c.down,hop=c.atk,turn=false;
  if(p.c.type==='pad'){const gp=pads()[p.c.i];if(gp){const b=n=>!!(gp.buttons[n]&&gp.buttons[n].pressed);gas=b(0)||b(7);brake=b(1)||b(6)||c.down;hop=b(2);turn=b(11)}}
  else if(p.c.type==='kb')turn=keys.has(KB[p.c.i].t);
  const pr={start:c.start&&!p.prev.start,dash:c.dash&&!p.prev.dash,hop:hop&&!p.prevHop,brk:brake&&!p.prevBrk,turn:turn&&!p.prevTurn};p.prev=c;p.prevHop=hop;p.prevBrk=brake;p.prevTurn=turn;p.pr=pr;
  return{gas,brake,brakeP:pr.brk,lean:c.mx,hop:pr.hop,reset:pr.dash,start:pr.start,turn:pr.turn}}

function trCollide(q,r,dt){let hit=null;
  for(const s of trSegs.concat(trDSegs)){const dx=s.bx-s.ax,dy=s.by-s.ay,l2=dx*dx+dy*dy||1;let t=((q.x-s.ax)*dx+(q.y-s.ay)*dy)/l2;t=t<0?0:t>1?1:t;
    const qx=s.ax+dx*t,qy=s.ay+dy*t;let nx=q.x-qx,ny=q.y-qy;const d=Math.hypot(nx,ny);if(d>=r||d<1e-6)continue;nx/=d;ny/=d;
    if(s.one&&(ny>-.4||q.py>qy-r*.4))continue;
    const pen=r-d;q.x+=nx*pen;q.y+=ny*pen;if(!hit)hit={nx:0,ny:0};hit.nx+=nx;hit.ny+=ny;
    if(s.dyn&&ny<0)s.dyn.load+=(qx-s.dyn.cx);if(s.mv&&ny<-.5){q.x+=s.mv.vx*trDt;q.y+=Math.min(0,s.mv.vy)*trDt}}
  // dans un angle (pied d'une pente, bord d'une caisse) : normale moyenne des contacts, la roue peut « grimper » le coin
  if(hit){const l=Math.hypot(hit.nx,hit.ny)||1;hit.nx/=l;hit.ny/=l}
  return hit}
function trDist(a,b,L,w,s){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,k=(d-L)/d*(s||1);a.x+=dx*k*w;a.y+=dy*k*w;b.x-=dx*k*(1-w);b.y-=dy*k*(1-w)}

function trBike(p,I,dt){const K=p.K,R=p.R,F=p.F,T=p.T,g=TRIAL.g*(K>1?1:Math.sqrt(K)),rw=14*K,L=52*K,dr=p.dir||1;
  // position du pilote sur la moto (stick gauche, analogique) : en arrière sur la selle ↔ en avant sur le guidon
  // (relatif au sens : tournée vers la gauche, « en arrière » = stick à droite)
  p.lean=(p.lean||0)+((I.lean||0)*dr-(p.lean||0))*Math.min(1,dt*10);const ln=p.lean,lu=26+ln*9,lv=34-Math.abs(ln)*5;
  const LT=Math.hypot(lu,lv)*K,LF=Math.hypot(52-lu,lv)*K;
  // axe de la moto (de l'arrière vers l'avant) et sa normale (vers le haut de la moto, quel que soit le sens)
  const ax=(F.x-R.x)/L,ay=(F.y-R.y)/L,nx=ay*dr,ny=-ax*dr;
  // pencher : on pousse le pilote vers l'avant ou l'arrière, les roues dans l'autre sens (fait tourner la moto)
  // bascule : en l'air on fait tourner la moto ; au sol, en arrière + gaz lève la roue avant, en avant appuie sur l'avant (et lève l'arrière au freinage)
  // (réglage « asservi » : la moto va vers un angle ou une vitesse de rotation qui dépend de la position du pilote, sans s'emballer)
  {const pitch=-Math.atan2(ay,ax*dr)*57.3,vrel=(F.vx-R.vx)*nx+(F.vy-R.vy)*ny,om=vrel/L;
    if(!p.onG){const lv=Math.abs(ln)<.25?(-pitch/57.3)*3.2:0,wd=clamp(-ln*TRIAL.airRot+lv,-4,4),dv=(wd-om)*L*Math.min(1,dt*7)*.5;F.vx+=nx*dv;F.vy+=ny*dv;R.vx-=nx*dv;R.vy-=ny*dv}
    else if(ln<-.05){const tgt=-ln*(I.gas?TRIAL.wheelie:TRIAL.wheelie*.4),err=tgt-pitch;{const a=clamp(err*95,-3600,3600)-vrel*7;if(a>0||pitch>8){F.vx+=nx*a*dt*K;F.vy+=ny*a*dt*K}}}
    else if(pitch>10){const a=clamp(-pitch*60,-2400,0)-vrel*5;F.vx+=nx*a*dt*K;F.vy+=ny*a*dt*K}
    else if(pitch<-12&&ln<.3&&!p.fCont){const a=clamp((-pitch-12)*70,0,2600)-vrel*6;F.vx+=nx*a*dt*K;F.vy+=ny*a*dt*K}
    if(p.onG&&ln>.05){const k=TRIAL.press*ln*dt*K;F.vx-=nx*k;F.vy-=ny*k;
      if(I.brake){const tgt=-ln*TRIAL.stoppie,err=pitch-tgt;if(err>0){const a=Math.min(3000,err*90)+vrel*7;if(a>0){R.vx+=nx*a*dt*K;R.vy+=ny*a*dt*K}}}}}
  // saut (hop) : seulement roues au sol ; impulsion vers le haut de la moto, un peu plus sur l'avant si on se penche en arrière
  if(I.hop&&p.onG&&p.hopCd<=0){const v=TRIAL.hop*Math.sqrt(K)*(1+Math.max(0,-ln)*.45),sh=I.brake?ln*110*Math.sqrt(K):0;for(const[q,f]of[[R,1],[F,1],[T,.6]]){q.vx+=nx*v*f+ax*sh;q.vy+=ny*v*f+ay*sh}p.hopCd=.45;SFX.jump()}
  p.hopCd=(p.hopCd||0)-dt;
  for(const q of[R,F,T]){q.px=q.x;q.py=q.y;q.vy+=g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt}
  let cR=null,cF=null;
  // le pilote (tête, buste) et le cadre se cognent au décor comme les roues : bloqués sous une rampe ou contre un mur, au lieu de le traverser
  const hox=nx*12*K+ax*(p.lean||0)*6*K,hoy=ny*12*K+ay*(p.lean||0)*6*K,vT=Math.hypot(T.vx,T.vy);let headHit=null;
  const body=(ox,oy,rad,isHead)=>{const q={x:T.x+ox,y:T.y+oy,px:T.px+ox,py:T.py+oy},c=trCollide(q,rad);if(c){T.x=q.x-ox;T.y=q.y-oy;if(isHead&&!headHit)headHit=c}};
  const frame=()=>{const ox=nx*14*K,oy=ny*14*K,mx=(R.x+F.x)/2+ox,my=(R.y+F.y)/2+oy,q={x:mx,y:my,px:(R.px+F.px)/2+ox,py:(R.py+F.py)/2+oy};
    if(trCollide(q,7*K)){const dx=q.x-mx,dy=q.y-my;R.x+=dx;R.y+=dy;F.x+=dx;F.y+=dy}};
  for(let it=0;it<5;it++){trDist(R,F,L,.5);trDist(R,T,LT,.62,.42);trDist(F,T,LF,.62,.42);cR=trCollide(R,rw)||cR;cF=trCollide(F,rw)||cF;body(hox,hoy,8*K,true);body(0,0,9*K,false);frame()}
  trDist(R,T,LT,.62,.6);trDist(F,T,LF,.62,.6);
  for(const q of[R,F,T]){q.vx=(q.x-q.px)/dt;q.vy=(q.y-q.py)/dt}
  p.onG=!!(cR||cF);p.fCont=!!cF;p.air=p.onG?0:p.air+dt;
  if(I.brake&&cR&&cF&&Math.abs(R.vx*ax+R.vy*ay)<45){const vr=(F.vx-R.vx)*nx+(F.vy-R.vy)*ny;F.vx-=nx*vr*.25;F.vy-=ny*vr*.25}
  // moteur sur la roue arrière, frein sur les deux
  // frein ; à l'arrêt, un 2e appui (ou frein tenu) passe en marche arrière
  {const fw=R.vx*ax+R.vy*ay,B=p.brk||(p.brk={t:0,lp:-9,rev:false});if(I.brakeP){if(G.time-B.lp<.5&&Math.abs(fw)<80)B.rev=true;B.lp=G.time}
    if(!I.brake){B.rev=false;B.t=0}else if(Math.abs(fw)<35){B.t+=dt;if(B.t>.7)B.rev=true}if(I.gas)B.rev=false}
  const braking=I.brake&&!p.brk.rev,rev=I.brake&&p.brk.rev;
  const drive=(q,c,pow)=>{if(!c)return;const tx=-c.ny,ty=c.nx,s=Math.sign(tx*ax+ty*ay)||1;const vt=(q.vx*tx+q.vy*ty)*s;
    if(rev&&pow===-1){const vm=170*Math.sqrt(K);if(vt>-vm){const a=TRIAL.gas*.42*Math.sqrt(K)*dt;q.vx-=tx*s*a;q.vy-=ty*s*a}}
    else if(braking){q.vx-=tx*vt*s*(1-TRIAL.brake);q.vy-=ty*vt*s*(1-TRIAL.brake)}
    else if(pow){const vm=TRIAL.vmax*Math.sqrt(K),f=vt<0?1:Math.max(0,1-vt/vm),up=Math.max(0,-ty*s),a=TRIAL.gas*Math.sqrt(K)*p.thr*(.35+.65*f)*(1+1.0*up)*dt*(vt<vm?1:0);q.vx+=tx*s*a;q.vy+=ty*s*a}
    else{q.vx*=.999;q.vy*=.999}};
  // poignée de gaz progressive (pas de démarrage en catapulte)
  p.thr=Math.max(0,Math.min(1,(p.thr||0)+(I.gas?dt/.45:-dt/.15)));
  drive(R,cR,rev?-1:I.gas);drive(F,cF,0);
  // franchir une caisse : la roue qui bute sur une face raide « grimpe » (le pneu accroche le bord)
  if((I.gas||p.thr>.3)&&!rev){const dir=Math.sign(ax)||1;const fw=Math.abs(R.vx*ax+R.vy*ay),vu=-220*Math.sqrt(K);if(fw<140){if(cF&&Math.abs(cF.nx)>.45&&cF.nx*dir<0&&F.vy>vu)F.vy-=(g+1500*Math.sqrt(K))*dt;if(cR&&Math.abs(cR.nx)>.45&&cR.nx*dir<0&&R.vy>vu)R.vy-=(g*.9+1100*Math.sqrt(K))*dt}}
  const sp=(R.vx*ax+R.vy*ay);p.rot+=sp*dt/rw*dr;p.spd=Math.abs(sp);
  // chute : le pilote touche le décor, la moto est à l'envers au sol, ou elle sort de l'image
  // chute « tête » : seulement quand le pilote tombe sur la tête : la surface est SOUS sa tête et la moto est très penchée (> 60°),
  // vite ou retournée. Se cogner sous une rampe, contre un mur ou le bord d'un meuble, moto droite, ne fait que bloquer
  if(headHit&&headHit.ny<-.5&&ny>-.5&&(vT>230*Math.sqrt(K)||ny>.3)){p.why='tête';return'crash'}
  if(ny>.72&&p.onG){p.why='envers';return'crash'}
  for(const h of trHaz)for(const q of[R,F,T])if(q.x>h.x-rw*.6&&q.x<h.x+h.w+rw*.6&&q.y>h.y-rw*.6&&q.y<h.y+h.h+rw){p.why='piège';return'crash'}
  if(T.y>H+80||R.y>H+120)return'crash';
  return null}

// demi-tour (0,4 s, au sol et presque arrêté) : à mi-chemin on échange les roues avant/arrière et on replace le pilote
function trTurnStart(p){p.turn={t:0,sw:false};SFX.jump();
  for(const w of[p.R,p.F])for(let i=0;i<5;i++)G.parts.push({x:w.x+(Math.random()-.5)*20,y:w.y+12*p.K,vx:(Math.random()-.5)*160,vy:-40-Math.random()*90,t:.35+Math.random()*.25,r:3+Math.random()*3,col:'rgba(220,220,220,.7)'})}
function trTurnStep(p,dt){const u=p.turn;u.t+=dt;
  if(!u.sw&&u.t>=TURN_T/2){u.sw=true;const R=p.R,F=p.F,T=p.T,L=Math.hypot(F.x-R.x,F.y-R.y)||1,ax=(F.x-R.x)/L,ay=(F.y-R.y)/L,su=(T.x-R.x)*ax+(T.y-R.y)*ay;p.R=F;p.F=R;
    // pilote replacé le long de l'axe de la moto (même place sur la selle, côté nouvelle roue arrière) : en miroir à plat, il était trop loin
    // de la nouvelle roue arrière dans une pente, et la liaison qui le ramenait faisait sauter la moto
    T.x+=(L-2*su)*ax;T.y+=(L-2*su)*ay;
    for(const q of[p.R,p.F,T]){q.vx=0;q.vy=Math.min(0,q.vy);q.px=q.x;q.py=q.y}p.dir=-(p.dir||1);p.lean=0;p.pcx=(p.R.x+p.F.x)/2}
  if(u.t>=TURN_T){p.turn=null;p.brk=null}}
function trCrash(p){p.crashT=1.1;p.crashes++;SFX.kill();G.shake=10;
  for(let i=0;i<22;i++){const a=Math.random()*7,s=80+Math.random()*420;G.parts.push({x:p.T.x,y:p.T.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-120,t:.5+Math.random()*.5,col:i%3?p.col:'#fff',r:2+Math.random()*3})}}
// réapparition : juste après la porte, à l'endroit (hauteur comprise) où elle a été franchie, tournée vers la porte suivante
function trRespawn(p){const gt=trGates[p.cp],st=trialStartOf();if(p.cp===0)mkBike(p,st.x*W,st.y!=null?st.y*H-40:60,map().tstart,gt.dir);
  else{const at=p.cpAt&&p.cpAt.i===p.cp?p.cpAt:null,nx=trGates[p.cp+1]||gt;mkBike(p,gt.x+30*gt.dir,at?at.y-30:gt.y-40,false,nx.dir)}p.T.vx=p.R.vx=p.F.vx=0}

function trialTick(dt){const g=G;g.time+=dt;
  const ins=g.players.map(trInput);
  if(g.paused){if(ins.some(i=>i.start))setPause(false);return}
  if(g.phase==='over'){g.pt-=dt;return}
  if(ins.some(i=>i.start)){setPause(true);return}
  for(const q of g.parts){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=900*dt}g.parts=g.parts.filter(q=>q.t>0);
  for(const t of g.texts){t.t-=dt;t.y-=50*dt}g.texts=g.texts.filter(t=>t.t>0);
  if(g.shake>0)g.shake=Math.max(0,g.shake-dt*40);
  if(g.phase==='count'){trDt=dt;trDynUpd(dt);g.pt-=dt;const s=Math.ceil(g.pt);if(s<g.lastBeep&&s>0){g.lastBeep=s;SFX.beep()}
    g.players.forEach(p=>{trBike(p,{gas:0,brake:1,lean:0},dt)});if(g.pt<=0){g.phase='race';g.players.forEach(p=>p.brk=null);SFX.go()}return}
  if(g.phase==='end'){g.pt-=dt;g.players.forEach(p=>{if(!p.crashT)trBike(p,{gas:0,brake:1,lean:0},dt)});
    if(g.pt<=0){const best=Math.max(...g.score);if(best>=winTo()){g.phase='over';trialOver();musSync();SFX.fanfare()}else trialRound()}return}
  trDt=dt;trDynUpd(dt);
  g.raceT+=dt;
  g.players.forEach((p,k)=>{const I=ins[k];
    if(p.done){trBike(p,{gas:0,brake:1,lean:0},dt);return}
    p.time+=dt;
    if(p.crashT>0){p.crashT-=dt;if(p.crashT<=0)trRespawn(p);return}
    if(I.reset){const now=g.time;if(now-(p.lastReset||-9)<.6&&trGates[p.cp+1]&&trGates[p.cp+1].kind!=='end'){p.cp++;p.time+=10;g.texts.push({x:trGates[p.cp].x,y:trGates[p.cp].y-70,s:'+10 s',col:'#ff6b6b',t:1.2})}p.lastReset=now;trRespawn(p);return}
    if(p.turn)I.gas=I.hop=0,I.brake=1,I.lean=0;
    else if(I.turn){if(p.onG&&p.spd<70*Math.sqrt(p.K))trTurnStart(p);else if(g.time-(p.turnMsg||-9)>1.2){p.turnMsg=g.time;g.texts.push({x:p.T.x,y:p.T.y-60*p.K,s:'Freine pour tourner',col:'#ffd60a',t:.9})}}
    if(trBike(p,I,dt)==='crash'){p.turn=null;trCrash(p);return}
    if(p.turn)trTurnStep(p,dt);
    trEngine(p);
    // porte franchie : on traverse sa ligne dans son sens (→ ou ←), pas seulement « on est passé à droite »
    const nx=trGates[p.cp+1];const cx=(p.R.x+p.F.x)/2,pcx=p.pcx??cx;p.pcx=cx;
    // … et dans sa hauteur : la moto (du casque aux roues) doit passer entre le haut et le bas de la porte
    const inH=nx&&(nx.full||Math.max(p.R.y,p.F.y)+14*p.K>=nx.t&&p.T.y-20*p.K<=nx.b);
    if(nx&&inH&&(pcx-nx.x)*nx.dir<0&&(cx-nx.x)*nx.dir>=0){p.cp++;p.cpAt={i:p.cp,y:Math.min(p.R.y,p.F.y)};if(nx.kind==='end'){p.done=true;trEngine(p,true);SFX.win();
        if(!g.firstDone){g.firstDone=p;g.score[p.i]++;g.texts.push({x:nx.x-80,y:nx.y-90,s:'🏁 1er !',col:p.col,t:1.6})}
        const key='trial:'+store.cur;prefs.trialBest=prefs.trialBest||{};if(!prefs.trialBest[key]||p.time<prefs.trialBest[key].t){prefs.trialBest[key]={t:p.time,n:p.name};savePrefs();g.texts.push({x:nx.x-80,y:nx.y-130,s:'Record !',col:'#ffd23a',t:2})}}
      else{SFX.pick();g.texts.push({x:nx.x,y:nx.y-70,s:'✓ '+fmtT(p.time),col:p.col,t:1.2})}}});
  // fin de course : tout le monde est arrivé, ou 20 s après le premier
  if(g.players.every(p=>p.done)||g.firstDone&&g.raceT>0&&g.players.some(p=>p.done)&&(g.endT=(g.endT||0)+dt)>20){g.endT=0;g.phase='end';g.pt=3.2;g.players.forEach(p=>trEngine(p,true))}
}
const fmtT=t=>{const m=Math.floor(t/60),s=t-m*60;return(m?m+':':'')+(m&&s<10?'0':'')+s.toFixed(2)};

function trialOver(){const g=G,ord=g.players.map((p,k)=>k).sort((a,b)=>g.score[b]-g.score[a]),W0=g.players[ord[0]],e=s=>(''+s).replace(/</g,'&lt;');
  showOv(`🏆 ${W0.name} gagne le trial !`,'','↻ Revanche','A pour la revanche');$('ovC').hidden=false;
  const rec=(prefs.trialBest||{})['trial:'+store.cur];
  let h='<table class="stt"><tr><th></th><th>Courses</th><th>Chutes</th></tr>';
  for(const k of ord){const p=g.players[k];h+=`<tr${k===ord[0]?' class="win"':''}><td><i style="background:${p.col}"></i>${e(p.name)}</td><td>${'★'.repeat(g.score[k])||'–'}</td><td>${p.crashes}</td></tr>`}
  $('ovS').innerHTML=h+'</table>'+(rec?`<div class="aw"><span class="sc">⏱ Record de ce mur : ${fmtT(rec.t)} par ${e(rec.n)}</span></div>`:'')}

/* ---------- son moteur : un oscillateur par moto ---------- */
function trEngine(p,stop){const a=AC;if(!a)return;
  if(stop){if(p.eng){try{p.eng.g.gain.setTargetAtTime(0,a.currentTime,.05);p.eng.o.stop(a.currentTime+.3)}catch(e){}p.eng=null}return}
  if(!p.eng){const o=a.createOscillator(),f=a.createBiquadFilter(),g2=a.createGain();o.type='sawtooth';f.type='lowpass';f.frequency.value=700;g2.gain.value=0;o.connect(f).connect(g2).connect(a.destination);o.start();p.eng={o,g:g2}}
  const fr=48+Math.min(1,(p.spd||0)/TRIAL.vmax)*110+(p.prev&&(p.prev.jump||p.prev.atk)?25:0);p.eng.o.frequency.setTargetAtTime(fr,a.currentTime,.06);p.eng.g.gain.setTargetAtTime(.045,a.currentTime,.1)}
function trialCleanup(){if(G&&G.kind==='trial')G.players.forEach(p=>trEngine(p,true))}

/* ---------- rendu ---------- */
function trialDraw(){const g=G;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  ctx.save();if(g.shake>0&&!castMode())ctx.translate((Math.random()-.5)*g.shake,(Math.random()-.5)*g.shake);
  drawLevel();if(typeof drawBrk==='function')drawBrk();
  for(const r of map().rects.map(wr))if(r.t==='r')drawTrialShape(r,false,g.time,false);
  for(const d of trDyn)drawTrialShape(d.r,false,g.time,false,d.th,d.f);
  for(const h of trHaz)if(h.inv&&h.t==='l'){ctx.fillStyle='rgba(255,70,20,.35)';ctx.fillRect(h.x,h.y,h.w,h.h)}
  // portes
  trGates.forEach((gt,i)=>{const passed=g.players.some(p=>p.cp>=i),y=gt.y>H?H-10:gt.y;ctx.lineWidth=4;
    if(gt.kind==='end'){for(let j=0;j<8;j++)for(let c=0;c<2;c++){ctx.fillStyle=(j+c)%2?'#fff':'#111';ctx.fillRect(gt.dir>0?gt.x+c*10:gt.x-10-c*10,y-150+j*10,10,10)}ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(gt.x,y);ctx.lineTo(gt.x,y-150);ctx.stroke()}
    else{ctx.strokeStyle=gt.kind==='start'?'#2ef2ff':'rgba(255,255,255,.7)';ctx.beginPath();ctx.moveTo(gt.x,y);ctx.lineTo(gt.x,y-110);ctx.stroke();
      ctx.fillStyle=gt.kind==='start'?'#2ef2ff':passed?'#4dff6a':'#ffd23a';ctx.beginPath();ctx.moveTo(gt.x,y-110);ctx.lineTo(gt.x+34*gt.dir,y-98);ctx.lineTo(gt.x,y-86);ctx.fill()}
    ctx.setLineDash([6,10]);ctx.strokeStyle=gt.full?'rgba(255,255,255,.12)':'rgba(255,255,255,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gt.x,gt.t);ctx.lineTo(gt.x,gt.b);ctx.stroke();ctx.setLineDash([]);
    if(!gt.full){ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=3;ctx.beginPath();for(const yy of[gt.t,gt.b]){ctx.moveTo(gt.x-9,yy);ctx.lineTo(gt.x+9,yy)}ctx.stroke()}});
  for(const p of g.players)if(!p.crashT){drawBike(p);if(g.phase==='race'&&!p.turn&&p.brk&&p.brk.rev&&p.in_rev!==0){ctx.save();ctx.font='800 18px Chakra,system-ui';ctx.textAlign='center';ctx.fillStyle='#ffd60a';ctx.fillText((p.dir||1)>0?'◀ R':'R ▶',p.T.x,p.T.y-46*p.K);ctx.restore()}}
  for(const q of g.parts){ctx.globalAlpha=Math.min(1,q.t*2);ctx.fillStyle=q.col;ctx.fillRect(q.x-q.r/2,q.y-q.r/2,q.r,q.r)}ctx.globalAlpha=1;
  ctx.restore();
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const t of g.texts){ctx.globalAlpha=Math.min(1,t.t*2);ctx.font='900 26px system-ui';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.strokeText(t.s,t.x,t.y);ctx.fillStyle=t.col;ctx.fillText(t.s,t.x,t.y)}ctx.globalAlpha=1;
  // bandeau : temps de chacun
  const n=g.players.length,cw=Math.min(240,(W-120)/n-14),gap=(W-cw*n)/(n+1);
  g.players.forEach((p,k)=>{const x=gap+k*(cw+gap),y=14;ctx.fillStyle='rgba(0,0,0,.6)';rr(x,y,cw,52,14);ctx.fill();ctx.strokeStyle=p.col;ctx.lineWidth=3;ctx.stroke();
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle=p.col;ctx.font='900 18px system-ui';ctx.fillText(p.name,x+12,y+22);
    ctx.fillStyle=p.done?'#4dff6a':'#fff';ctx.font='800 18px system-ui';ctx.textAlign='right';ctx.fillText((p.done?'🏁 ':'')+fmtT(p.time),x+cw-12,y+22);
    for(let i=0;i<winTo();i++){ctx.fillStyle=i<g.score[k]?'#ffd23a':'#3a3a3a';ctx.beginPath();ctx.arc(x+18+i*14,y+38,5,0,7);ctx.fill()}
    ctx.textAlign='right';ctx.fillStyle='#8a9';ctx.font='700 13px system-ui';ctx.fillText(`porte ${Math.min(p.cp,trGates.length-1)}/${trGates.length-1}`,x+cw-12,y+42)});
  const rec=(prefs.trialBest||{})['trial:'+store.cur];if(rec){ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.55)';ctx.font='700 16px system-ui';ctx.fillText(`Record : ${fmtT(rec.t)} (${rec.n})`,W/2,84)}
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(g.phase==='count'){big('TRIAL · COURSE '+g.round,H*.3,56,'#fff');big('A / RT gaz · X saut · B frein · stick : pilote en arrière / en avant · Y porte · clic stick droit : demi-tour',H*.42,22,'#aaa');big(''+Math.max(1,Math.ceil(g.pt)),H*.6,110,'#ffd23a')}
  if(g.phase==='end')big(g.firstDone?`${g.firstDone.name} gagne la course`:'Course terminée',H*.4,54,g.firstDone?g.firstDone.col:'#fff');
}
function drawBike(p){const K=p.K,R=p.R,F=p.F,T=p.T,rw=14*K,col=p.col,dr=p.dir||1;
  const ax=(F.x-R.x),ay=(F.y-R.y),L=Math.hypot(ax,ay)||1,ux=ax/L,uy=ay/L,nx=uy*dr,ny=-ux*dr;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor=col;ctx.shadowBlur=castMode()?0:10;
  // demi-tour : la moto pivote sur elle-même (largeur 100 % → 0 → 100 % dans l'autre sens) en se soulevant un peu
  if(p.turn){const f=Math.min(1,p.turn.t/TURN_T),cx=(R.x+F.x)/2,cy=(R.y+F.y)/2;ctx.translate(cx,cy-Math.sin(Math.PI*f)*10*K);ctx.scale(Math.max(.06,Math.abs(Math.cos(Math.PI*f))),1);ctx.translate(-cx,-cy)}
  // roues
  for(const w of[R,F]){ctx.strokeStyle=col;ctx.lineWidth=4*K;ctx.beginPath();ctx.arc(w.x,w.y,rw,0,7);ctx.stroke();ctx.lineWidth=1.5*K;ctx.beginPath();
    for(let i=0;i<3;i++){const a=p.rot+i*Math.PI/3;ctx.moveTo(w.x+Math.cos(a)*rw*.85,w.y+Math.sin(a)*rw*.85);ctx.lineTo(w.x-Math.cos(a)*rw*.85,w.y-Math.sin(a)*rw*.85)}ctx.stroke()}
  // cadre
  const P=(u,v)=>[R.x+ux*u*K+nx*v*K,R.y+uy*u*K+ny*v*K];const seat=P(18,22),tank=P(34,24),head=P(50,30),fork=P(52,0),eng=P(24,8);
  ctx.strokeStyle='#dfe6ee';ctx.lineWidth=3.5*K;ctx.beginPath();ctx.moveTo(R.x,R.y);ctx.lineTo(...eng);ctx.lineTo(...seat);ctx.moveTo(...eng);ctx.lineTo(...tank);ctx.lineTo(...head);ctx.lineTo(F.x,F.y);ctx.stroke();
  ctx.strokeStyle=col;ctx.lineWidth=6*K;ctx.beginPath();ctx.moveTo(...seat);ctx.lineTo(...tank);ctx.stroke();
  // pilote
  const ln=p.lean||0,hip=P(22+ln*10,30-Math.abs(ln)*3),sh=[T.x+nx*2*K+ux*ln*6*K,T.y+ny*2*K+uy*ln*6*K],hd=[sh[0]+nx*12*K+ux*(3+ln*6)*K,sh[1]+ny*12*K+uy*(3+ln*6)*K],hand=P(47,34),knee=P(32+ln*5,22),foot=P(26,10);
  ctx.strokeStyle=col;ctx.lineWidth=4.5*K;ctx.beginPath();ctx.moveTo(...hip);ctx.lineTo(...sh);ctx.lineTo(...hand);ctx.moveTo(...hip);ctx.lineTo(...knee);ctx.lineTo(...foot);ctx.stroke();
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(hd[0],hd[1],7*K,0,7);ctx.fill();
  ctx.restore();
  ctx.fillStyle=col;ctx.font='800 14px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(p.name,T.x,T.y-26*K)}
