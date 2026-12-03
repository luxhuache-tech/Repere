/* ---------- vue de conduite horizontale ----------
   Voie droite horizontale, train qui défile ; limites en paliers horizontaux au-dessus ;
   profil en long en fond, atténué ; points de passage en bas. */
function drawRoute(i,f,ok){const box=$("#route");if(!box)return;const W=box.clientWidth,H=box.clientHeight;if(!W||!H)return;
 if(!rows.length){RB.svg=null;box.innerHTML='<div class="empty">Aucune fiche chargée.<br>Menu ≡ → Importer une fiche.</div>';return}
 const cur=Dc[i]+f*seg(i),span=zoneKm*1000,dEnd=Dc[Dc.length-1];viewOff=Math.max(-span*.5,Math.min(viewOff,dEnd-cur));const d0=cur-span*.12+viewOff,d1=d0+span*1.12;routeGeom={d0,d1,W,cur};
 const X=d=>(d-d0)/(d1-d0)*W,vis=d=>d>=d0&&d<=d1;
 const sTop=DUI?(DUI===3?78:26):40,sBot=Math.round(H*(DUI===1?.70:DUI?.58:.40))-(DUI===1?14:0),pTop=Math.round(H*(DUI?.34:.22)),pBot=Math.round(H*(DUI?.66:.56)),yT=Math.round(H*(DUI?.70:.6)),yAx=H-22,q=[];
 const T=(x,y,t,c,a)=>q.push('<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" class="'+c+'"'+(a?' text-anchor="'+a+'"':"")+">"+esc(t)+"</text>");
 /* profil en long, en fond */
 const P=(typeof profPts==="function"?profPts():[]).filter(p=>p.d>=d0-600&&p.d<=d1+600&&p.z!=null);
 if(P.length>1){let zmin=Infinity,zmax=-Infinity;for(const p of P){if(p.z<zmin)zmin=p.z;if(p.z>zmax)zmax=p.z}{const mn=DUI?10:25;if(zmax-zmin<mn){const m=(zmax+zmin)/2;zmin=m-mn/2;zmax=m+mn/2}}
  const Yp=z=>pBot-(z-zmin)/(zmax-zmin)*(pBot-pTop);let run=[];const flush=()=>{if(run.length>1){const l=run.map((p,k)=>(k?"L":"M")+X(p.d).toFixed(1)+" "+Yp(p.z).toFixed(1)).join("");q.push('<path d="'+l+"L"+X(run[run.length-1].d).toFixed(1)+" "+yT+"L"+X(run[0].d).toFixed(1)+" "+yT+'Z" class="rpa"/><path d="'+l+'" class="rpl"/>')}run=[]};
  for(let k=0;k<P.length;k++){if(k&&P[k].d-P[k-1].d>350)flush();run.push(P[k])}flush();
  /* déclivité : une étiquette par section, au début de la section dans le sens de marche */
  const occG=[];for(let k=0;k<P.length;k++){const p=P[k];if(p.g==null||p.src==="U")continue;const pr=P[k-1];if(pr&&pr.sec===p.sec&&pr.g!=null&&pr.src!=="U"&&Math.round(pr.g)===Math.round(p.g))continue;
   if(!vis(p.d)||p.d<=cur)continue;const x=X(p.d),r=Math.round(p.g);if(occG.some(o=>Math.abs(o-x)<56))continue;occG.push(x);
   q.push('<line x1="'+x+'" x2="'+x+'" y1="'+(Yp(p.z)-4)+'" y2="'+Yp(p.z)+'" class="rgt"/>');T(x+3,Yp(p.z)-8,(p.src==="S"?"":"≈")+(r===0?"0":(r>0?"+":"−")+Math.abs(r))+" ‰","rg","start")}}
 /* déclivités caractéristiques des livrets : bande fine en haut du profil, une par section */
 if(typeof declAt==="function"&&declIntervals().length){let d=Math.max(d0,cur),last=null;const yb=pTop-14;
  while(d<d1){const c=declAt(d);if(!c){d+=250;continue}const a=Math.max(c.d1,d0),b=Math.min(c.d2,d1),key=c.d1+"|"+c.d2+"|"+c.r+"|"+c.p;
   if(key!==last){last=key;const xa=X(Math.max(a,cur)),xb=X(b);q.push('<line x1="'+xa+'" x2="'+xb+'" y1="'+yb+'" y2="'+yb+'" class="rdc"/>');if(c.d2<=d1)q.push('<line x1="'+xb+'" x2="'+xb+'" y1="'+(yb-4)+'" y2="'+(yb+4)+'" class="rdc"/>');
    const t="Décl. car. livret : "+[c.r!=null?"rampe "+c.r:"",c.p!=null?"pente "+c.p:""].filter(Boolean).join(" · ")+" ‰"+(c.var?" (selon la voie)":"");if(xb-xa>tw(t,"500 12px ",6.5)+10)T(xa+4,yb-5,t,"rdct","start")}
   d=Math.max(d+250,c.d2+1)}}
 if(P.length<2){const why=profState.busy?(profState.step?"Profil en cours de calcul : "+profState.step+(profState.pct!=null?" "+Math.round(profState.pct*100)+" %":"")+"…":"Profil en cours de calcul…"):profState.err?"Profil indisponible : "+profState.err+".":!Object.keys(geo.sec||{}).length?"Profil : en attente de la géométrie des lignes.":prof?"":"Profil pas encore calculé.";if(why)T(12,pBot-6,why,"rst"+(profState.err?" perr":""))}
 /* voie horizontale ; vue par défaut : bande de voie avec la ligne parcourue */
 if(DUI){q.push('<rect x="0" y="'+(yT-14)+'" width="'+W+'" height="28" class="rband"/>');const cl=(()=>{let j=0;while(j<Dc.length-1&&Dc[j+1]<=cur)j++;const s=rows[j]&&geo.sec&&geo.sec[rows[j].sec];return s?s.split("/")[0]:""})();if(cl)T(W-10,yT-20,"Ligne "+cl,"rbl","end")}
 q.push('<line x1="'+(-((X(0)*-1)%16+16)%16)+'" x2="'+W+'" y1="'+yT+'" y2="'+yT+'" class="rsl"/>');
 for(const dy of [-5,5])q.push('<line x1="0" x2="'+X(cur)+'" y1="'+(yT+dy)+'" y2="'+(yT+dy)+'" class="rtr past"/><line x1="'+X(cur)+'" x2="'+W+'" y1="'+(yT+dy)+'" y2="'+(yT+dy)+'" class="rtr"/>');
 /* ouvrages */
 for(let k=0;k<P.length;k++)if(P[k].o&&vis(P[k].d)){let j=k;while(j+1<P.length&&P[j+1].o===P[k].o&&P[j+1].d-P[j].d<200)j++;q.push('<line x1="'+X(P[k].d)+'" x2="'+X(P[j].d+50)+'" y1="'+(yT+10)+'" y2="'+(yT+10)+'" class="rov '+(P[k].o==="t"?"rt":"rb")+'"/>');{const L=Math.round(P[j].d+100-P[k].d),nm=P[k].o==="t"&&P[k].on?"tunnel "+(/^(de|du|des|d’|d')\b/i.test(P[k].on)?"":"")+P[k].on:P[k].o==="t"?"tunnel":"pont",t2=nm+(P[k].o==="t"&&L>=300?" · "+(L>=1000?(L/1000).toFixed(1).replace(".",",")+" km":L+" m"):"");
  T((X(P[k].d)+X(P[j].d+50))/2,yT+24,X(P[j].d+50)-X(P[k].d)>tw(t2,"500 12px ",6.5)?t2:nm.length*6.5<X(P[j].d+50)-X(P[k].d)+40?nm:(P[k].o==="t"?"tunnel":"pont"),"rsm","middle")}k=j}
 /* changements de ligne */
 let lsx=-1e9,lsk=0;for(let j=0;j<rows.length-1;j++)if(rows[j].sec!==rows[j+1].sec&&vis(Dc[j+1])){const x=X(Dc[j+1]);q.push('<line x1="'+x+'" x2="'+x+'" y1="'+(sBot+10)+'" y2="'+yAx+'" class="rsec"/>');const g=geo.sec&&geo.sec[rows[j+1].sec];lsk=x-lsx<130?lsk+1:0;lsx=x;T(x+4,yT-10-lsk*13,"Changement de ligne"+(g?" "+g.split("/")[0]:""),"rst")}
 /* LTV sur la voie */
 const Z=ltvZones(),Lt=trainLen();
 for(const z of Z){if(z.d2<d0||z.d1>d1)continue;const em=z.k.em;q.push('<line x1="'+X(Math.max(z.d1,d0))+'" x2="'+X(Math.min(z.d2,d1))+'" y1="'+yT+'" y2="'+yT+'" class="'+(em?"rem":"rltv")+'"/>');
  for(const d of [z.d1,z.d2])if(vis(d))q.push('<line x1="'+X(d)+'" x2="'+X(d)+'" y1="'+(yT-10)+'" y2="'+(yT+10)+'" class="'+(em?"remt":"rltvt")+'"/>');
  if(em&&vis(z.d1))T(X(z.d1)+4,yT+26,(EMR.engin||"Engin")+" "+z.k.v,"remx","start");
  if(z.k.ann!=null){const da=pkToD(z.sec,z.k.ann);if(da!=null&&vis(da))q.push('<circle cx="'+X(da)+'" cy="'+yT+'" r="5" class="rann"/>')}}
 /* restrictions engin selon la voie : pointillés + texte */
 for(const z of emZones(false)){if(z.d2<d0||z.d1>d1)continue;q.push('<line x1="'+X(Math.max(z.d1,d0))+'" x2="'+X(Math.min(z.d2,d1))+'" y1="'+(yT+8)+'" y2="'+(yT+8)+'" class="rema"/>');
  const xa=X(Math.max(z.d1,d0)),t=(EMR.engin||"Engin")+" : "+z.k.txt;if(X(Math.min(z.d2,d1))-xa>tw(t,"700 13px ",7.5)*.6||vis(z.d1))T(xa+4,yT+26,t,"remx","start")}
 /* limites : paliers horizontaux (avec dégagement de la longueur du train) */
 const st=effLim(d0,Z,Lt),ch=effChanges(d0,d1,Z,Lt);const pieces=[];let a=d0,v=st.v,lt=st.ltv,clr=false;
 for(const c of ch){pieces.push({a,b:c.d,v,lt,clr});a=c.d;v=c.v;lt=c.ltv;clr=c.clr}pieces.push({a,b:d1,v,lt,clr});
 /* échelle de vitesse graduée (tous les 20 km/h), comme sur Sirius */
 /* échelle : jusqu'à la plus haute limite visible (100 max, l'E4000 ne va pas plus vite), 30 si tout est à 30 */
 const vmx=Math.max(0,...pieces.filter(p=>p.b>cur).map(p=>p.v||0)),vtop=DUI?Math.max(30,Math.min(100,Math.ceil((vmx||100)/10)*10)):Math.ceil((Math.max(60,vmx)+10)/20)*20,Ys=v=>sBot-(Math.min(v,vtop)/vtop)*(sBot-sTop-(DUI?18:0)),gst=vtop<=50?10:20;
 for(let g=gst;g<=vtop;g+=gst){const y=Ys(g);q.push('<line x1="34" x2="'+W+'" y1="'+y+'" y2="'+y+'" class="rgrid"/>');T(4,y+4,String(g),"rgl","start")}
 for(let k=0;k<pieces.length;k++){const p=pieces[k];if(p.v==null)continue;const y=Ys(p.v),xa=X(p.a),xb=X(p.b),past=p.b<=cur;
  q.push('<rect x="'+xa+'" y="'+y+'" width="'+Math.max(0,xb-xa)+'" height="'+Math.max(0,yT-14-y)+'" class="rsa'+(p.lt?" ltv":"")+(past?" past":"")+'"/>');
  q.push('<line x1="'+xa+'" x2="'+xb+'" y1="'+y+'" y2="'+y+'" class="rsp'+(p.lt?" ltv":"")+(past?" past":"")+(ok?"":" off")+'"/>');
  const n=pieces[k+1];if(n&&n.v!=null)q.push('<line x1="'+xb+'" x2="'+xb+'" y1="'+y+'" y2="'+Ys(n.v)+'" class="rspv"/>');
  if(p.b>cur&&(xb-Math.max(xa,X(cur)))>30){const xl=Math.max(xa,X(cur))+6;if(ok||p.a>cur)T(xl,y-8,String(p.v),"rv"+(p.lt?" ltv":"")+(p.a<=cur?" now":"")+(ok?"":" off"));if(p.clr&&p.a>cur)T(xl,y+14,"queue dégagée","rsm")}}
 if(ok&&typeof ecoDraw==="function")ecoDraw(q,X,Ys,d0,d1,cur);
 /* déclivité en cours (pastille du bas) */
 {const g=ok&&!viewOff?gradAt(cur):ok?gradAt(cur):null,E=$("#gradNow");if(E){const cc=ok&&typeof declAt==="function"?declAt(cur):null;E.textContent=(g&&g.g!=null?gradTxt(g.g,g.src):"")+(cc?(g&&g.g!=null&&g.src!=="U"?" · ":"")+"car. "+(cc.r!=null?"↗"+cc.r:"")+(cc.p!=null?" ↘"+cc.p:"")+" ‰":"");E.title=cc?carTxt(cc):"";E.dataset.s=g&&g.g!=null?(g.g>=1?"r":g.g<=-1?"p":"0"):""}}
 if(typeof pinsDraw==="function")pinsDraw(q,X,yT,d0,d1);
 /* points de passage, en bas */
 const occ=[],pts=[];for(let j=0;j<rows.length;j++)if(vis(Dc[j]))pts.push(j);pts.sort((a,b)=>(isStop(rows[b])-isStop(rows[a]))||(!!rows[b].train-!!rows[a].train)||a-b);
 const lane=DUI?[yT+46,yT+88]:[yAx-62,yAx-22],lab=[];
 for(const j of pts){const r=rows[j],x=X(Dc[j]),past=Dc[j]<cur-30,nm=r.sub&&r.ctx?r.ctx+(/^\|?\s*BV\b/.test(r.name)?"":" "+r.name.replace(/^\|\s*/,"")):r.name;
  q.push('<line x1="'+x+'" x2="'+x+'" y1="'+(yT-5)+'" y2="'+(yT+5)+'" class="rtick'+(past?" past":"")+'"/>');
  const sub="PK "+fk(r.pk)+(isSup(r)?" · arrêt [C] supprimé":isCond(r)?" · [C]":"");
  const st0=isStop(r);const wn=tw(nm,st0?"700 15px ":"400 13px ",st0?9.8:7.4)+(st0?nm.length*.3+22:0);const wdt=Math.max(wn+(r.train?78:0),tw(sub,"600 13px ",7.4))+10;const x0=Math.max(0,x-wdt/2),x1=Math.min(W,x+wdt/2);let L=-1;for(let k=0;k<lane.length&&L<0;k++){if(occ.every(o=>o.l!==k||x1+6<o.x0||x0>o.x1+6))L=k}
  if(L<0)continue;occ.push({l:L,x0,x1});const xl=Math.min(Math.max(x,wn/2+6),W-wn/2-6);
  if(DUI){/* repère sous la bande de voie, puis PK au-dessus du nom */
   q.push('<line x1="'+x+'" x2="'+x+'" y1="'+(yT+20)+'" y2="'+(lane[L]-22)+'" class="rlead'+(past?" past":"")+'"/>');
   lab.push('<circle cx="'+x+'" cy="'+(yT+20)+'" r="'+(st0?6:4)+'" class="rdot'+(st0?" stop":"")+(past?" past":"")+'"/>');
   lab.push('<text x="'+xl+'" y="'+(lane[L]-6)+'" class="rpk'+(past?" past":"")+'">'+esc(sub)+"</text>");
   if(st0){const wt=wn+(r.train?tw("→ "+r.train,"700 15px ",9.8)+12:0);lab.push('<rect x="'+(xl-wt/2)+'" y="'+(lane[L]-1)+'" width="'+wt+'" height="23" rx="4" class="rplate'+(past?" past":"")+'"/>')}
   lab.push('<text x="'+xl+'" y="'+(lane[L]+(st0?16:13))+'" class="rn'+(st0?" stop":"")+(past?" past":"")+'">'+esc(nm)+(r.train?'<tspan class="rpar" dx="8">→ '+esc(r.train)+"</tspan>":"")+"</text>");continue}
  q.push('<line x1="'+x+'" x2="'+x+'" y1="'+(yT+6)+'" y2="'+(lane[L]-19)+'" class="rlead'+(past?" past":"")+'"/>');
  if(st0)lab.push('<rect x="'+(xl-wn/2)+'" y="'+(lane[L]-17)+'" width="'+wn+'" height="24" rx="4" class="rplate'+(past?" past":"")+'"/>');
  lab.push('<text x="'+xl+'" y="'+lane[L]+'" class="rn'+(st0?" stop":"")+(past?" past":"")+'">'+esc(nm)+(r.train?'<tspan class="rpar" dx="8">→ '+esc(r.train)+"</tspan>":"")+"</text>");
  lab.push('<text x="'+xl+'" y="'+(lane[L]+(st0?24:17))+'" class="rpk'+(past?" past":"")+'">'+esc(sub)+"</text>")}
 q.push(...lab);
 /* train sur la voie */
 const xt=X(cur);if(Lt>0)q.push('<line x1="'+X(Math.max(d0,cur-Lt))+'" x2="'+xt+'" y1="'+yT+'" y2="'+yT+'" class="rbody'+(ok?"":" off")+'"/>');
 q.push('<path d="M'+(xt-30)+" "+(yT-9)+"h24q12 0 14 9q-2 9 -14 9h-24z\" class=\"rtrain"+(ok?"":" off")+'"/>');
 /* à l'arrêt en gare : départ prévu */
 let ban="";const spd=mode==="sim"?sim.v:(gps&&(Date.now()-gps.ts)/1000<=5?gps.v:null);
 if(ok&&spd!=null&&spd<2){let best=null;for(let j=0;j<rows.length;j++)if(isStop(rows[j])&&Math.abs(Dc[j]-cur)<=400&&(best==null||Math.abs(Dc[j]-cur)<Math.abs(Dc[best]-cur)))best=j;
  if(best!=null&&NEXTUI==="classic"){const r=rows[best],m=[...String(r.time||"").matchAll(/(\d{1,2}):(\d{2})(\+?)/g)],dep=m.length?m[m.length-1]:null,nm=stopName(r);
   ban='<div class="stopban"><div class="sb1">Arrêt : <b>'+esc(nm)+"</b></div>"+(dep?'<div class="sb2">Départ à <b>'+dep[1]+"h"+dep[2]+(dep[3]?" et 30 s":"")+"</b></div>":"")+"</div>"}}
 if(mode!=="sim"&&netState&&netState.off&&gps&&(Date.now()-gps.ts)/1000<=10)ban='<div class="stopban off"><div class="sb1"><b>Hors du réseau ferré</b></div><div class="sb3">'+esc(netState.txt)+"</div></div>";
 /* proposition 2 : carte du prochain arrêt posée au-dessus de la gare */
 if(NEXTUI==="card"&&ok&&NEXT&&!ban.includes("off")){const N=NEXT,cw=230,xs=X(N.d),inV=xs>=0&&xs<=W,xc=Math.max(cw/2+8,Math.min(W-cw/2-8,inV?xs:W)),top=Math.max(8,yT-150);
  const pill=delayMin==null?"":(()=>{const s=delayMin>=.5?"late":delayMin<=-.5?"early":"on";return'<span class="np" data-s="'+s+'">'+(s==="on"?"à l’heure":(s==="late"?"+":"−")+mmss(delayMin))+"</span>"})();
  const t=N.t,tt=t?(N.quai?"départ <b>"+hTxt(t.dep)+"</b>":t.arr.v!==t.dep.v?"<b>"+hTxt(t.arr)+"</b> → <b>"+hTxt(t.dep)+"</b>":"<b>"+hTxt(t.arr)+"</b>"):"";
  const sub=N.quai?(t?(()=>{const dt=t.dep.v-nowMin();return dt>0&&dt<120?"départ dans "+(dt<1?Math.round(dt*60)+" s":Math.floor(dt)+" min"):""})():""):N.reg>0?fmtReg(N.reg)+" à rattraper":"rien à rattraper";
  ban+='<div class="ncard'+(N.quai?" quai":"")+'" style="left:'+(xc-cw/2)+'px;top:'+top+'px"><div class="nl">'+(N.quai?"À quai":"Prochain arrêt · "+N.dist)+'</div><div class="nn">'+esc(N.name)+'</div><div class="nt">'+tt+'</div><div class="nd">'+pill+"<span>"+sub+"</span></div>"+(inV?'<span class="ar" style="left:'+Math.max(10,Math.min(cw-24,xs-(xc-cw/2)-7))+'px"></span>':"")+"</div>"}
 /* phase conseillée en grand */
 if(DUI===3&&ok)ban+=sirBand();else if(!DUI&&ok&&ECO.plan&&ECO.now)ban+='<div class="ecoBig '+ECO_CLS[ECO.now.p]+'"><span class="eb1">'+ECO_TXT[ECO.now.p].toUpperCase()+'</span><span class="eb2">'+ECO.now.v+"</span>"+(ECO.now.nx?'<span class="eb3">'+ECO.now.nx+"</span>":"")+"</div>";
 if(typeof DR!=="undefined"&&DR.show&&ok)ban+='<div class="drb"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><path d="M3 3l18 18" class="sl"/></svg>Défilement automatique</div>';
 const back=Math.abs(viewOff)>50;
 /* calques fixes : le bouton n'est jamais recréé, sinon un appui en cours se perd */
 let lay=$("#rLay");if(!lay){box.innerHTML='<div id="rLay"></div><button class="rback hide" id="rBack">Revenir au train</button>';lay=$("#rLay");
  $("#rBack").onclick=e=>{e.stopPropagation();viewOff=0;lastRow=-1;RB.t=0;frame(Date.now())}}
 lay.innerHTML='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+" "+H+'">'+q.join("")+"</svg>"+ban;$("#rBack").classList.toggle("hide",!back);
 RB.t=Date.now();RB.cur=cur;RB.off=viewOff;RB.W=W;RB.svg=lay.firstChild;RB.tr=lay.querySelector(".rtrain")}
/* redessin limité : 15 images/s au plus, seulement si le train a bougé d'un demi-pixel,
   et en pause pendant un appui ou menu ouvert pour que les boutons répondent */
const RB={t:0,cur:0,off:0,W:0,svg:null,tr:null,touch:0};
document.addEventListener("pointerdown",()=>{RB.touch=Date.now()},true);
function drawRouteFast(i,f,ok){const g=routeGeom,cur=Dc[i]+f*seg(i),box=$("#route"),now=Date.now();
 if(!g||!RB.svg||!RB.svg.isConnected||!ok||viewOff!==RB.off||!box||box.clientWidth!==RB.W||now-RB.t>1000){drawRoute(i,f,ok);return}
 const dd=$("#dd");if(now-RB.touch<350||(dd&&!dd.classList.contains("hide"))||now-RB.t<66)return;
 if(Math.abs((cur-RB.cur)*RB.W/(g.d1-g.d0))<.5&&Math.abs(zoneKm*1000-(g.d1-g.d0)/1.12)<5)return;drawRoute(i,f,ok)}
/* numéro de train en cours : dernier changement de parité dépassé */
function curTrain(i){let t=null;for(let j=0;j<=i&&j<rows.length;j++)if(rows[j].train)t=rows[j].train;return t}

/* glisser la vue pour regarder plus loin ; retour au train après 15 s sans toucher */
let viewOff=0,viewT=0,routeGeom=null;
(function(){const box=$("#route");if(!box)return;let x0=null,o0=0;
 box.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;x0=e.clientX;o0=viewOff;box.setPointerCapture&&box.setPointerCapture(e.pointerId)});
 box.addEventListener("pointermove",e=>{if(x0==null||!routeGeom)return;const dx=e.clientX-x0;viewOff=o0-dx*(routeGeom.d1-routeGeom.d0)/routeGeom.W;viewT=Date.now();frame(Date.now())});
 const up=()=>{x0=null;viewT=Date.now()};box.addEventListener("pointerup",up);box.addEventListener("pointercancel",up);
 setInterval(()=>{if(viewOff&&Date.now()-viewT>15000&&x0==null){viewOff=0}},1000)})();
function lookAt(j){if(!routeGeom||!rows[j])return;viewOff=Dc[j]-routeGeom.cur-zoneKm*1000*.3;viewT=Date.now();frame(Date.now())}
/* bandeau des horaires */
const fmtT=t=>{const m=/(\d{1,2}):(\d{2})(\+?)/.exec(t);return m?m[1]+"h"+m[2]+(m[3]?" 30 s":""):""};
let hOpen=store("hOpen")==="1",hLast=-2;
function renderHours(i,force){const S=$("#hstrip");if(!S)return;S.classList.toggle("open",hOpen);$("#hTog").setAttribute("aria-expanded",hOpen);if(!hOpen||!rows.length){$("#hList").innerHTML=hOpen?'<span class="muted small">Aucune fiche.</span>':"";hLast=-2;return}
 if(i===hLast&&!force)return;hLast=i;const H=[];
 for(let j=0;j<rows.length;j++){const r=rows[j];if(isSup(r))continue;const T=[...String(r.time||"").matchAll(/(\d{1,2}):(\d{2})(\+?)/g)].map(m=>m[0]);if(!T.length)continue;H.push({j,r,T})}
 const L=$("#hList");L.innerHTML=H.map(h=>{const st=isStop(h.r),past=h.j<i;return'<button class="hi'+(st?" st":"")+(past?" past":"")+'" data-j="'+h.j+'"><span class="hn">'+esc(stopName(h.r))+(isCond(h.r)?" [C]":"")+'</span><span class="ht">'+(st&&h.T.length>1?fmtT(h.T[0])+" → "+fmtT(h.T[h.T.length-1]):fmtT(h.T[h.T.length-1]))+"</span></button>"}).join("");
 L.querySelectorAll("button[data-j]").forEach(b=>b.onclick=()=>lookAt(+b.dataset.j));
 const nx=L.querySelector(".hi:not(.past)");if(nx&&L.scrollTo)L.scrollTo({left:nx.offsetLeft-L.offsetLeft-12,behavior:"smooth"})}

/* largeur d'un texte, mesurée dans la police réelle */
let twC=null,twF=null;
function tw(t,font,est){try{if(twC===null){const c=document.createElement("canvas");twC=c.getContext&&c.getContext("2d")||false;twF=getComputedStyle(document.body).fontFamily}if(twC){twC.font=font+twF;return twC.measureText(t).width}}catch(e){twC=false}return t.length*est}
