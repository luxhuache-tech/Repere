/* ---------- conduite économique : courbe de vitesse conseillée ----------
   Modèle simple de marche d'un train fret tracté par une Euro 4000, calculé avec la masse totale KVB :
   traction maxi, marche sur l'erre avant chaque baisse de limite et chaque arrêt, freinage de service.
   On cherche la vitesse de croisière la plus basse qui tient l'horaire du prochain arrêt (arrivée).
   C'est un conseil : la signalisation, les limites et le KVB restent la référence. */
/* recalé sur les trajets enregistrés (déc. 2026) : effort de démarrage ~260 kN, puissance à la jante ~1,75 MW (même valeur train léger et lourd), freinage de service ~0,18 m/s², résistance plus faible */
const ECO={loco:{F0:260e3,P:1750e3,vmax:100},b:.18,dx:50,plan:null,t:0,on:true};
/* résistance à l'avancement (daN/t) d'un train fret chargé, V en km/h */
/* résistance à l'avancement (daN/t) : relevée le 8/12, le conducteur perdait plus de vitesse sur l'erre que prévu */
const ecoRes=V=>.8+V*V/6000;
/* puissance à la jante selon la vitesse (km/h) : mesurée au cran max, ~1,75 MW jusqu'à 75 km/h puis elle s'essouffle (~1,3 MW à 85, ~0,95 MW à 95) */
/* puissance réellement utilisée, mesurée sur les trajets (déc. 2026) : ~1,85 MW avec un train léger (≤ 700 t),
   ~3,3 MW avec un train lourd (≥ 2000 t) ; baisse modérée au-dessus de 85 km/h */
const ecoPow=V=>{const m=ecoMass()||1000,P=1850e3+Math.max(0,Math.min(1,(m-700)/1300))*1450e3;return P*(V<=85?1:Math.max(.7,1-.15*(V-85)/10))};
function ecoMass(){const m=parseFloat(String(kvb.mt||"").replace(",","."));return isFinite(m)&&m>50?m:null}
/* tableau des pentes (‰, positif = rampe dans le sens de marche) aux points de la grille */
function ecoGrad(D){const P=profPts().filter(p=>p.g!=null).sort((a,b)=>a.d-b.d);const g=new Float32Array(D.length);let k=0;
 for(let i=0;i<D.length;i++){while(k+1<P.length&&P[k+1].d<=D[i])k++;const p=P[k];g[i]=p&&Math.abs(p.d-D[i])<400?p.g:0}return g}
/* marche simulée de d0 (vitesse v0, m/s) jusqu'au bout de la grille avec une vitesse de croisière Vc (km/h) */
function ecoRun(G,Vc){const{D,lim,vb,gr,M}=G,n=D.length,ph=new Uint8Array(n),v=new Float32Array(n),dx=ECO.dx,L=ECO.loco;
 /* courbe d'erre : vitesse à partir de laquelle, en coupant, on rejoint juste la courbe de freinage */
 const tg=new Float32Array(n),vc=new Float32Array(n);for(let i=0;i<n;i++)tg[i]=Math.min(lim[i],Vc/3.6);
 /* l'erre s'arrête à 85 % de la croisière : en dessous on freine ; sinon, en palier, on couperait 15 km avant l'arrêt */
 const Ve=.9*Vc/3.6;let is=n-1;while(is>0&&vb[is]<Ve)is--;for(let i=is;i<n;i++)vc[i]=vb[i];
 for(let i=is-1;i>=0;i--){const V=vc[i+1]*3.6,dr=.01*(ecoRes(V)+gr[i])/1.06;vc[i]=Math.min(lim[i],Math.sqrt(Math.max(0,vc[i+1]*vc[i+1]+2*dx*dr)))}
 let x=G.v0,t=0;v[0]=x;
 for(let i=0;i<n-1;i++){const V=x*3.6,dr=.01*(ecoRes(V)+gr[i])/1.06;let y,p;
  if(x>=vc[i]-.3&&vc[i]<tg[i]+.5&&i>0){y=Math.sqrt(Math.max(0,x*x-2*dx*dr));p=2;if(y>vb[i+1]){y=vb[i+1];p=3}}
  else if(x<tg[i]-.4){const F=Math.min(L.F0,ecoPow(x*3.6)/Math.max(x,1)),a=F/(M*1000*1.06)-dr;y=Math.sqrt(Math.max(0,x*x+2*dx*a));p=1;if(y>tg[i+1])y=Math.max(x,tg[i+1]);if(y>vb[i+1]){y=vb[i+1];p=3}}
  else if(x>tg[i]+.4){/* au-dessus de la croisière : on ne « téléporte » pas à la croisière ; en erre on ralentit
     de ce que permet la résistance ; en descente (l'erre ne ralentit pas) on garde sa vitesse, sans freiner pour rien */
   if(dr>0){y=Math.max(tg[i+1],Math.sqrt(Math.max(0,x*x-2*dx*dr)));p=2}else{y=x;p=4}
   if(y>lim[i+1]&&y>vb[i+1]){y=vb[i+1];p=3}else if(y>vb[i+1]){y=vb[i+1];p=3}}
  else{y=Math.min(x,tg[i+1]);p=4;if(y>vb[i+1]){y=vb[i+1];p=3}else if(dr<0&&x>=tg[i])p=2}
  ph[i]=p;v[i+1]=y;t+=2*dx/Math.max(.5,x+y);x=y}
 ph[n-1]=ph[n-2]||0;return{v,ph,t}}
/* prépare la grille de d0 au prochain arrêt et cherche la croisière qui tient l'horaire */
function ecoPlan(d0,v0,now){const M=ecoMass();if(!M||!rows.length)return null;
 let j=-1;for(let k=0;k<rows.length;k++)if(Dc[k]>d0+200&&isStop(rows[k])&&!isSup(rows[k])){j=k;break}
 const end=j>=0?Dc[j]:Dc[Dc.length-1];if(end-d0<300)return null;
 const n=Math.min(6000,Math.ceil((end-d0)/ECO.dx)+1),dx=(end-d0)/(n-1);ECO.dx=dx;
 const D=new Float64Array(n),lim=new Float32Array(n),vb=new Float32Array(n),Z=ltvZones(),Lt=trainLen();
 for(let i=0;i<n;i++){D[i]=d0+i*dx;const e=effLim(D[i],Z,Lt).v;lim[i]=Math.min(e==null?ECO.loco.vmax:e,ECO.loco.vmax)/3.6}
 const gr=ecoGrad(D);vb[n-1]=j>=0?0:lim[n-1];
 for(let i=n-2;i>=0;i--){const b=Math.max(.1,ECO.b+.01*gr[i]);vb[i]=Math.min(lim[i],Math.sqrt(vb[i+1]*vb[i+1]+2*b*dx))}
 const G={D,lim,vb,gr,M,v0:Math.min(v0,vb[0])};
 /* temps disponible jusqu'à l'arrivée prévue */
 let avail=null;if(j>=0){const t=rowTimes(rows[j]);if(t){avail=((t.arr.v-nowMin(now))%1440+1440+720)%1440-720;avail*=60;
  /* en avance : on garde l'avance (temps de la marche d'ici l'arrêt), on ne fait pas traîner pour revenir à l'heure */
  const sc=typeof schedAt==="function"?schedAt(d0):null;if(sc!=null){const tt=(((t.arr.v-sc)%1440+1440)%1440)*60;if(tt<avail)avail=tt}}}
 const vmax=Math.max(...lim)*3.6,fast=ecoRun(G,vmax);let best=fast,Vc=vmax;
 /* adaptation automatique : en retard on rattrape (temps jusqu'à l'heure d'arrivée) ; en avance, l'avance est gardée plus haut : on prend le temps de la marche
    d'ici l'arrêt, ni plein pot ni erre pour la reperdre ; et jamais plus de 6 % au-dessus de la marche la plus rapide */
 if(avail!=null&&typeof delayMin==='number'&&delayMin<=-.5)avail=Math.min(avail,fast.t*1.06);
 if(avail!=null&&avail-30>fast.t){let lo=30,hi=vmax;for(let it=0;it<14;it++){const m=(lo+hi)/2,r=ecoRun(G,m);if(r.t>avail-30)lo=m;else{hi=m;best=r;Vc=m}}}
 return{d0,D,...best,Vc,avail,tmin:fast.t,stop:j>=0?stopName(rows[j]):null,M,t0:now}}
const ecoLabel=()=>"Courbe conseillée : "+(ECO.on?"oui":"non");
const ECO_TXT=["","Traction","Erre","Freinage","Maintien"],ECO_CLS=["","rcT","rcE","rcF","rcM"];
/* appelé à chaque image : recalcule le plan toutes les 4 s, met à jour le conseil */
function ecoTick(cur,spd,now,ok){const E=$("#ecoA");if(!E)return;
 if(!ECO.on||!ok||!ecoMass()){ECO.plan=null;ECO.now=null;E.innerHTML=ECO.on&&ok&&!ecoMass()&&rows.length?'<span class="muted">Courbe conseillée : renseigne la masse totale (KVB)</span>':"";return}
 if(!ECO.plan||now-ECO.t>4000||cur<ECO.plan.d0||cur>ECO.plan.D[ECO.plan.D.length-1]){ECO.t=now;try{ECO.plan=ecoPlan(cur,Math.max(0,(spd||0)/3.6),now)}catch(e){ECO.plan=null}}
 const P=ECO.plan;if(!P){E.innerHTML="";ECO.now=null;return}
 const i=Math.max(0,Math.min(P.D.length-1,Math.round((cur-P.d0)/(P.D[1]-P.D[0]||1)))),p=P.ph[i]||1;let k=i;while(k<P.D.length-1&&P.ph[k]===p)k++;
 let kn=k;while(kn<P.D.length-1){let e=kn;while(e<P.D.length-1&&P.ph[e]===P.ph[kn])e++;if(P.D[e]-P.D[kn]>=200||e>=P.D.length-1||P.ph[kn]===3)break;kn=e}
 const nx=kn<P.D.length-1&&P.ph[kn]!==p?P.ph[kn]:0,dist=P.D[kn]-cur;
 const nxt=nx?ECO_TXT[nx]+" dans "+(dist<1000?Math.round(dist/50)*50+" m":(dist/1000).toFixed(1).replace(".",",")+" km"):"";
 /* vitesse à viser : en traction, celle à atteindre (début de la phase suivante), pas la vitesse actuelle ; sinon celle de fin de phase */
 const tgt=P.v[Math.min(P.D.length-1,p===1?kn:Math.max(i,k-1))];
 /* affichage stable : (1) traction pour 1 à 2 km/h = maintien ; (2) pas de traction dans les 2 derniers km avant l'arrêt
    quand on roule déjà (l'arrêt réel peut être avant le PK de la fiche) ; (3) on ne change de phase affichée que si la
    nouvelle tient 6 s (sauf freinage, affiché tout de suite) */
 const vk=(spd||0),stopD=P.D[P.D.length-1];let q=p,tv=Math.round(tgt*3.6);
 if(q===1&&tv-vk<3){q=4;tv=Math.max(tv,Math.round(vk))}
 if(q===1&&stopD-cur<2000&&vk>25){q=4;tv=Math.round(vk)}
 const D=ECO.disp;if(D&&D.p!==q&&q!==3){if(!D.cand||D.cand!==q){D.cand=q;D.ct=now}if(now-D.ct<6000){q=D.p}else{D.p=q;D.cand=0}}else ECO.disp={p:q,cand:0};
 /* jamais au-dessus de la limite en vigueur ici (queue du train et LTV comprises), même si elle remonte plus loin */
 const Lc=effLim(cur,ltvZones(),trainLen()).v;if(Lc!=null)tv=Math.min(tv,Lc);
 ECO.now={p:q,v:tv,nx:q===p?nxt:""};E.innerHTML=""}
/* dessin de la courbe conseillée dans la vue de conduite (même échelle que les limites) */
function ecoDraw(q,X,Ys,d0,d1,cur){const P=ECO.plan;if(!P)return;const st=P.D[1]-P.D[0]||50,a=Math.max(0,Math.floor((Math.max(d0,cur)-P.d0)/st)),b=Math.min(P.D.length-1,Math.ceil((d1-P.d0)/st));
 let s=a;for(let i=a+1;i<=b;i++){if(P.ph[i]!==P.ph[s]||i===b){const pts=[];for(let k=s;k<=i;k++)pts.push(X(P.D[k]).toFixed(1)+" "+Ys(P.v[k]*3.6).toFixed(1));
  q.push('<polyline points="'+pts.join(" ")+'" class="rcurve '+ECO_CLS[P.ph[s]||1]+'"/>');s=i}}}
