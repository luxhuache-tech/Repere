/* ---------- profil en long ----------
   Sources : altitude du terrain IGN (Géoplateforme), tunnels et ponts ferroviaires OpenStreetMap (Overpass),
   déclivité mesurée SNCF Réseau (prioritaire pour les ‰). Le profil est calculé à l'import et gardé sur l'appareil. */
const IGN_URL="https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json";
const OVERPASS_URL="https://overpass-api.de/api/interpreter";
const PSTEP=0.1; /* km entre deux échantillons */
let prof=null;try{prof=JSON.parse(store("prof")||"null")}catch(e){}
let declData=null,profBusy=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function profMsg(t){const e=$("#profMsg");if(e)e.textContent=t}
/* déclivités SNCF Réseau par hectomètre, une ligne par fichier (extras-opendata-sncf-reseau, ODbL) */
const HECTO={};
async function loadHecto(cls){for(const c of new Set(cls)){if(!c||c in HECTO)continue;try{const r=await fetch("data/pentes/"+c+".json");HECTO[c]=r.ok?hectoFix(await r.json()):null}catch(e){}}}
/* hectomètres à cheval sur deux relevés de déclivité : valeur parasite tirée vers 0 au milieu d'une pente régulière
   (ex. 6,2 · 2,2 · 6,0 ‰), ou 0 répété en bout de relevé -> valeur des voisins */
function hectoFix(J){if(!J||!J.r)return J;const sg=Math.sign;
 for(const run of J.r){const g=run[1],n=g.length;
  for(let k=1;k<n-1;k++)for(const w of[1,2]){if(k+w>=n)continue;const a=g[k-1],b=g[k+w],m=Math.min(Math.abs(a),Math.abs(b));
   if(sg(a)!==sg(b)||m<15||Math.abs(a-b)>Math.max(10,.25*Math.max(Math.abs(a),Math.abs(b))))continue;
   let ok=true;for(let q=k;q<k+w;q++){const v=g[q];if(!(Math.abs(v)<m-15&&(v===0||sg(v)===sg(a))))ok=false}
   if(ok){for(let q=k;q<k+w;q++)g[q]=Math.round(a+(b-a)*(q-k+1)/(w+1));break}}
  const end=(i,p,pp)=>{if(p<0||pp<0||p>=n||pp>=n)return;const v=g[i],a=g[p],b=g[pp];if(Math.abs(a)>=15&&sg(a)===sg(b)&&Math.abs(a-b)<=10&&Math.abs(v)<Math.abs(a)-15&&(v===0||sg(v)===sg(a)))g[i]=a};
  if(n>=3){end(n-1,n-2,n-3);end(0,1,2)}}
 return J}
function hectoGrad(cl,pk){const R=HECTO[cl]&&HECTO[cl].r;if(!R)return null;for(const[p0,g]of R){const k=Math.floor((pk-p0)*10+1e-6);if(k>=0&&k<g.length)return g[k]/10;if(k===g.length&&Math.abs(pk-(p0+g.length/10))<1e-6)return g[k-1]/10}return null}
async function loadDecl(){if(declData)return declData;try{const r=await fetch("data/declivite.json");if(r.ok)declData=(await r.json()).d}catch(e){}return declData||[]}
/* altitudes IGN par lots (5 requêtes/s au plus) */
/* ---------- BD TOPO IGN : altitude (Z) des tronçons de voie ferrée ----------
   Pour chaque point du parcours, on projette sur les tronçons de voie principale à moins de 15 m
   et on lit l'altitude interpolée ; médiane s'il y en a plusieurs (voies parallèles). */
const BT_URL="https://data.geopf.fr/wfs/ows";
/* fichiers précalculés dans l'appli (data/btopo/<ligne>.json), un point tous les 100 m : rapide, sans réseau IGN */
async function btopoLocal(S){const out=new Array(S.length).fill(null),G=new Map(),C=.001,key=(x,y)=>Math.floor(x/C)+","+Math.floor(y/C);
 for(const cl of new Set(S.map(s=>s.cl))){try{const r=await fetch("data/btopo/"+cl+".json");if(!r.ok)continue;const J=await r.json();
  for(const[x,y,z]of J.p){const X=x/1e5,Y=y/1e5,k=cl+"|"+key(X,Y);if(!G.has(k))G.set(k,[]);G.get(k).push([X,Y,z/10])}}catch(e){}}
 if(!G.size)return out;const M=111320,cs=Math.cos((S[0]?S[0].lat:47)*Math.PI/180);
 S.forEach((s,i)=>{const fx=Math.floor(s.lon/C),fy=Math.floor(s.lat/C),N=[];
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const p of G.get(s.cl+"|"+(fx+dx)+","+(fy+dy))||[]){const d=Math.hypot((p[0]-s.lon)*cs*M,(p[1]-s.lat)*M);if(d<80)N.push([d,p[2]])}
  if(!N.length)return;N.sort((a,b)=>a[0]-b[0]);if(N.length===1||N[0][0]<1){out[i]=N[0][1];return}
  const[a,b]=N;out[i]=(a[1]*b[0]+b[1]*a[0])/(a[0]+b[0])});
 return out}
async function btopoElev(S,onp){const out=new Array(S.length).fill(null),CH=40,cos=Math.cos((S[0]?S[0].lat:47)*Math.PI/180),M=111320;
 for(let c=0;c<S.length;c+=CH){const P=S.slice(c,c+CH);let x0=180,y0=90,x1=-180,y1=-90;for(const p of P){x0=Math.min(x0,p.lon);x1=Math.max(x1,p.lon);y0=Math.min(y0,p.lat);y1=Math.max(y1,p.lat)}
  const pad=.0004,q="SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=BDTOPO_V3:troncon_de_voie_ferree&MAXFEATURES=3000&OUTPUTFORMAT=application/json&BBOX="+[x0-pad,y0-pad,x1+pad,y1+pad].map(v=>v.toFixed(5)).join(",")+",EPSG:4326";
  let J=null;for(let a=0;a<3&&!J;a++){try{const r=await fetch(BT_URL+"?"+q);if(!r.ok)throw new Error(r.status);J=await r.json()}catch(e){await sleep(700)}}
  if(J&&J.features){const segs=[];
   for(const f of J.features){const pr=f.properties||{},g=f.geometry;if(!g)continue;if(pr.etat_de_l_objet&&pr.etat_de_l_objet!=="En service")continue;if(!/principale|LGV|grande vitesse/i.test(pr.nature||""))continue;
    if(pr.precision_altimetrique!=null&&pr.precision_altimetrique>3)continue;
    for(const L of g.type==="MultiLineString"?g.coordinates:[g.coordinates])for(let k=0;k+1<L.length;k++){const A=L[k],B=L[k+1];if(A.length<3||B.length<3||A[2]<-500||B[2]<-500)continue;segs.push(A,B)}}
   for(let i=0;i<P.length;i++){const p=P[i],zz=[];
    for(let k=0;k<segs.length;k+=2){const A=segs[k],B=segs[k+1];const ax=(A[0]-p.lon)*cos*M,ay=(A[1]-p.lat)*M,bx=(B[0]-p.lon)*cos*M,by=(B[1]-p.lat)*M;
     if(Math.min(ax,bx)>15||Math.max(ax,bx)<-15||Math.min(ay,by)>15||Math.max(ay,by)<-15)continue;
     const dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy;let t=L2?-(ax*dx+ay*dy)/L2:0;t=Math.max(0,Math.min(1,t));const ex=ax+t*dx,ey=ay+t*dy;if(ex*ex+ey*ey>225)continue;zz.push(A[2]+t*(B[2]-A[2]))}
    if(zz.length){zz.sort((a,b)=>a-b);out[c+i]=zz[zz.length>>1]}}}
  onp&&onp(Math.min(1,(c+CH)/S.length))}
 return out}
async function ignElev(pts,onp){const out=new Array(pts.length).fill(null),N=150;
 for(let i=0;i<pts.length;i+=N){const b=pts.slice(i,i+N);const q="lon="+b.map(p=>p[0].toFixed(6)).join("|")+"&lat="+b.map(p=>p[1].toFixed(6)).join("|")+"&resource=ign_rge_alti_wld&zonly=true";
  let ok=false;for(let a=0;a<3&&!ok;a++){try{const r=await fetch(IGN_URL+"?"+q);if(!r.ok)throw new Error(r.status);const j=await r.json();
   (j.elevations||[]).forEach((e,k)=>{const z=typeof e==="number"?e:e&&e.z;out[i+k]=z!=null&&z>-1000?z:null});ok=true}catch(e){await sleep(800)}}
  if(!ok)throw new Error("altitudes IGN indisponibles");if(onp)onp(Math.min(1,(i+N)/pts.length));await sleep(250)}
 return out}
/* altitude du terrain du dépôt (EU-DEM, corrigée des tunnels), en secours de l'IGN */
function hectoAlt(cl,pk){const R=HECTO[cl]&&HECTO[cl].a;if(!R)return null;for(const[p0,z]of R){const x=(pk-p0)*10,k=Math.floor(x+1e-6);if(k>=0&&k<z.length){const a=z[k],b=k+1<z.length?z[k+1]:a;return(a+(b-a)*(x-k))/10}}return null}
/* tunnel SNCF Réseau à ce PK : nom ou "" */
function hectoTun(cl,pk){const T=HECTO[cl]&&HECTO[cl].t;if(!T)return null;for(const[a,b,n]of T)if(pk>=Math.min(a,b)-.02&&pk<=Math.max(a,b)+.02)return n||"";return null}
/* tunnels et ponts ferroviaires le long du parcours */
async function osmStructures(pts){const step=Math.max(1,Math.floor(pts.length/400)),line=[];for(let i=0;i<pts.length;i+=step)line.push(pts[i][1].toFixed(5)+","+pts[i][0].toFixed(5));
 const q='[out:json][timeout:90];(way["railway"~"^(rail|light_rail|narrow_gauge)$"]["tunnel"]["tunnel"!="no"](around:40,'+line.join(",")+');way["railway"~"^(rail|light_rail|narrow_gauge)$"]["bridge"]["bridge"!="no"](around:40,'+line.join(",")+'););out tags geom;';
 const r=await fetch(OVERPASS_URL,{method:"POST",body:"data="+encodeURIComponent(q),headers:{"Content-Type":"application/x-www-form-urlencoded"}});if(!r.ok)throw new Error("Overpass "+r.status);
 const j=await r.json();return(j.elements||[]).filter(e=>e.geometry&&e.geometry.length>1).map(e=>({t:e.tags&&e.tags.tunnel&&e.tags.tunnel!=="no"?"tunnel":"pont",c:e.geometry.map(g=>[g.lon,g.lat])}))}
function prepStruct(S){for(const s of S){s.cum=[0];for(let i=1;i<s.c.length;i++)s.cum.push(s.cum[i-1]+GEO.dist(s.c[i-1],s.c[i]));const xs=s.c.map(c=>c[0]),ys=s.c.map(c=>c[1]);s.bb=[Math.min(...xs)-.0006,Math.min(...ys)-.0004,Math.max(...xs)+.0006,Math.max(...ys)+.0004]}return S}
function nearStruct(S,lon,lat){for(const s of S){const b=s.bb;if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;if(GEO.proj(s.c,s.cum,lon,lat).d<=25)return s.t}return null}
/* déclivité SNCF à un PK d'une ligne (‰, sens PK croissants), voie la mieux renseignée */
function sncfGrad(D,cl,rg,pk){let best=null;for(const x of D)if(x[0]===cl&&x[1]===rg&&pk>=x[3]&&pk<=x[4]){if(!best||x[2]==="V1"||x[2]==="UNIQUE")best=x}if(best)return best[5];
 /* sinon, déclivité SNCF Réseau ramenée à la ligne, par hectomètre */
 const h=hectoGrad(cl,pk);return h==null?null:Math.round(h*10)/10}
let profState={busy:false,pct:0,step:"",err:""};
function profStep(step,pct){profState.step=step;profState.pct=pct;profMsg("Profil : "+step+(pct!=null?" ("+Math.round(pct*100)+" %)":"")+"…")}
/* Voies dont le profil n'est pas celui de la déclivité SNCF Réseau (un seul profil par ligne, pris sur l'autre voie) :
   dans ce sens de marche, la pente vient de l'altitude des voies BD TOPO.
   020000 sens pair (PK décroissants), de la bif de Chaumont au S 302,2 : la voie 2 descend fort (~10 ‰) puis remonte
   jusqu'un peu après le sémaphore 6 (livret 1162 : sens pair rampe 5, pente 11 ; les données SNCF n'ont qu'une pente de 6 ‰). */
const PROF_VOIE=[{cl:"020000",dir:-1,a:301.9,b:304.9,r:5,p:11}],PROF_REV="6";
function secDir(sec){const R=secRows(sec);return R.length>1?Math.sign(R[R.length-1][0].pk-R[0][0].pk)||1:1}
function gradFor(sec){const dir=secDir(sec);return(D,cl,rg,pk)=>PROF_VOIE.some(x=>x.cl===cl&&x.dir===dir&&pk>=x.a&&pk<=x.b)?null:sncfGrad(D,cl,rg,pk)}
/* sur ces voies, pente lue de près sur l'altitude BD TOPO (lissage léger : une bosse de 500 m reste visible), bornée par le livret */
function voieFix(T,dir){if(!T.length)return;const n=T.length;
 const zm=k=>{const w=[k-1,k,k+1].filter(j=>j>=0&&j<n&&T[j].z!=null).map(j=>T[j].z).sort((a,b)=>a-b);return w.length?w[w.length>>1]:null};
 for(const x of PROF_VOIE){if(x.dir!==dir)continue;const I=[];for(let i=0;i<n;i++)if(T[i].cl===x.cl&&T[i].pk>=x.a-1e-6&&T[i].pk<=x.b+1e-6)I.push(i);if(I.length<5)continue;
  const raw=I.map(i=>{let sx=0,sy=0,sxx=0,sxy=0,c=0;for(let k=i-2;k<=i+2;k++){if(k<0||k>=n)continue;const y=zm(k);if(y==null)continue;const u=T[k].pk-T[i].pk;sx+=u;sy+=y;sxx+=u*u;sxy+=u*y;c++}
   const den=c*sxx-sx*sx;if(c<3||den<=0)return null;const t=(c*sxy-sx*sy)/den*dir;return Math.max(-x.p,Math.min(x.r,t))*dir});
  if(raw.some(v=>v==null))continue;
  /* sections : valeurs voisines (±2 ‰) regroupées, sections de moins de 300 m fusionnées avec la plus proche */
  let G=[];raw.forEach((v,k)=>{const g=G[G.length-1];if(g&&Math.abs(v-g.s/g.c)<=2){g.s+=v;g.c++;g.e=k}else G.push({a:k,e:k,s:v,c:1})});
  for(;;){let j=-1;G.forEach((g,k)=>{if(g.c<3&&(j<0||g.c<G[j].c))j=k});if(j<0||G.length<2)break;const g=G[j],L=G[j-1],R=G[j+1],m=g.s/g.c;
   const t=!L?R:!R?L:Math.abs(L.s/L.c-m)<=Math.abs(R.s/R.c-m)?L:R;t.a=Math.min(t.a,g.a);t.e=Math.max(t.e,g.e);t.s+=g.s;t.c+=g.c;G.splice(j,1)}
  for(const g of G)for(let k=g.a;k<=g.e;k++){const s=T[I[k]];s.g=Math.round(g.s/g.c);s.src="I";s.b=k===g.a?1:0}
  /* altitude : intégrée sur la zone, raccordée aux deux bouts */
  const i0=I[0],i1=I[I.length-1],z0=T[i0].zs;if(z0==null)continue;const zz=[z0];for(let k=1;k<I.length;k++)zz.push(zz[k-1]+T[I[k-1]].g*(T[I[k]].pk-T[I[k-1]].pk));
  const nx=i1+1<n?T[i1+1]:null,mis=nx&&nx.zs!=null?nx.zs-(zz[zz.length-1]+T[i1].g*(nx.pk-T[i1].pk)):0;
  I.forEach((i,k)=>T[i].zs=Math.round((zz[k]+mis*k/I.length)*10)/10)}}
function shapeAll(S,D){for(const sec of [...new Set(S.map(x=>x.sec))]){const T=S.filter(x=>x.sec===sec).sort((a,b)=>a.pk-b.pk);shapeSection(T,D,gradFor(sec));voieFix(T,secDir(sec))}}
function finishProfile(S,sig,info,D){shapeAll(S,D);
 info.nS=S.filter(x=>x.src==="S").length;info.nI=S.length-info.nS;
 prof={sig,v:4,s:S.map(s=>[s.sec,s.pk,s.zs==null?null:s.zs,s.g,s.src||"",s.o?s.o[0]:"",s.z==null?null:Math.round(s.z*10)/10,s.b||0,s.on||""]),info};
 store("prof",JSON.stringify(prof));profD=null;lastRow=-1}
async function buildProfile(force){if(profBusy)return;if(!rows.length||!Object.keys(geo.sec||{}).length)return;
 const sig=JSON.stringify([rows.length,rows[0].pk,rows[rows.length-1].pk,geo.sec,Object.values(JX).map(x=>[x.sec,x.from,x.to].join(":")),PROF_REV]);
 /* un profil sans aucune altitude n'est pas gardé : on réessaie */
 const empty=prof&&prof.s&&!prof.s.some(x=>x[2]!=null);
 if(!force&&prof&&prof.sig===sig&&!empty&&!(prof.info&&prof.info.osm===false&&prof.info.retry!==false)&&!(prof.info&&prof.info.ign===false&&navigator.onLine))return;
 profBusy=true;profState={busy:true,pct:0,step:"",err:""};lastRow=-1;try{
  /* 1. échantillons tous les 100 m sur les tronçons dont la ligne est connue */
  const S=[];for(const sec of Object.keys(geo.sec).map(Number)){const L=lineFor(sec),R=profRange(sec);if(!L||!R)continue;const k=geo.sec[sec].split("/");
   for(let pk=Math.ceil(R[0]/PSTEP)*PSTEP;pk<=R[1]+1e-9;pk+=PSTEP){const p=GEO.point(L,pk);if(p)S.push({sec,cl:k[0],rg:+k[1],pk:+pk.toFixed(3),lon:p[0],lat:p[1]})}}
  if(!S.length)throw new Error("aucun tronçon de la fiche n’a de géométrie");
  /* 2. altitudes IGN : réutilisées si le profil existant couvre déjà ces points */
  let zs=null,zsCached=false;if(prof&&prof.sig===sig&&!empty&&prof.v>=2&&prof.info.ign!==false&&prof.info.bt!=null){zsCached=true;const m=new Map(prof.s.map(x=>[x[0]+"|"+x[1],x[6]]));zs=S.map(s=>m.get(s.sec+"|"+s.pk)??null);if(!zs.some(z=>z!=null)){zs=null;zsCached=false}}
  await loadHecto(S.map(s=>s.cl));let ign=zs?prof.info.ign!==false:true;
  /* altitude des voies précalculée : si elle couvre presque tout, inutile d'interroger l'IGN */
  const zbL=zsCached?null:await btopoLocal(S);
  if(!zs&&zbL&&zbL.filter(z=>z!=null).length>=S.length*.97){zs=zbL.map((z,i)=>z??hectoAlt(S[i].cl,S[i].pk));ign=true}
  if(!zs){profStep("altitudes IGN",0);try{zs=await ignElev(S.map(s=>[s.lon,s.lat]),f=>{profStep("altitudes IGN",f);lastRow=-1})}catch(e){zs=null}
   /* IGN injoignable : altitudes du dépôt open data */
   if(!zs||!zs.some(z=>z!=null)){zs=S.map(s=>hectoAlt(s.cl,s.pk));ign=false}}
  if(!zs.some(z=>z!=null))throw new Error("aucune altitude disponible (IGN injoignable)");
  /* altitude des voies elles-mêmes (BD TOPO IGN) : remplace celle du terrain là où elle existe */
  let bt=zsCached?prof.info.bt:null;
  if(bt==null){bt=0;{try{const zb=zbL||await btopoLocal(S);
   zb.forEach((z,i)=>{if(z!=null){zs[i]=z;bt++}})}catch(e){}}}
  const D=await loadDecl();S.forEach((s,i)=>{s.z=zs[i];const t=hectoTun(s.cl,s.pk);s.o=t!=null?"tunnel":null;s.on=t||""});
  const info={ign,bt,osm:null,nT:0,nB:0,n:S.length,date:new Date().toISOString().slice(0,10)};
  /* profil affiché tout de suite, sans les ouvrages */
  finishProfile(S,sig,info,D);
  /* 3. tunnels et ponts OSM, puis profil affiné */
  profStep("tunnels et ponts (OpenStreetMap)",null);lastRow=-1;
  try{const st=prepStruct(await osmStructures(S.map(s=>[s.lon,s.lat])));for(const x of st)x.t==="tunnel"?info.nT++:info.nB++;S.forEach(s=>{if(s.on!==undefined&&s.o==="tunnel")return;s.o=st.length?nearStruct(st,s.lon,s.lat):null});info.osm=true}catch(e){info.osm=false}
  info.nTs=new Set(S.filter(s=>s.o==="tunnel"&&s.on).map(s=>s.cl+s.on)).size;
  S.forEach(s=>{delete s.zs;delete s.g;delete s.src;delete s.b});finishProfile(S,sig,info,D);profMsg(profInfo());
 }catch(e){profState.err=e.message||"erreur";profMsg("Profil indisponible : "+profState.err+". Il sera recalculé au prochain lancement avec du réseau, ou avec « Recalculer le profil ».")}
 finally{profBusy=false;profState.busy=false;lastRow=-1}}
window.addEventListener("online",()=>{if(!profBusy&&(!prof||profState.err))buildProfile()});
function profInfo(){if(!prof)return"Pas encore de profil.";const i=prof.info;return"Profil du "+i.date+" : "+i.n+" points tous les 100 m. "+(i.bt?"Altitude des voies BD TOPO IGN sur "+Math.round(i.bt/i.n*100)+" % · ":"")+(i.ign?"Altitude IGN ✓":"Altitude du terrain open data (IGN injoignable, nouvel essai au prochain lancement)")+(i.nTs?" · "+i.nTs+" tunnels SNCF Réseau":"")+" · tunnels/ponts OSM "+(i.osm?i.nT+" tunnels, "+i.nB+" ponts":i.osm===false?"indisponibles (nouvel essai au prochain lancement)":"en attente")+" · déclivité SNCF Réseau sur "+Math.round(i.nS/i.n*100)+" % du trajet, estimée ailleurs à partir du terrain (≈, sections d’au moins 600 m, ±25 ‰ au plus)."}
/* profil projeté sur la fiche : [{d, z, g (sens de marche), src, o}] */
let profD=null,profDsig="";
/* profil calculé avec l'ancienne méthode : recalcul sur place à partir des altitudes déjà gardées, sans réseau */
async function upgradeProfile(){if(!prof||prof.v>=4||!prof.s)return;const D=await loadDecl();
 const S=prof.s.map(x=>{const[sec,pk]=x,k=(geo.sec&&geo.sec[sec]||"/").split("/");return{sec,pk,z:prof.v>=2?x[6]:x[2],o:x[5]||null,cl:k[0],rg:+k[1]||1}});
 await loadHecto(S.map(s=>s.cl));for(const s of S){const t=hectoTun(s.cl,s.pk);if(t!=null){s.o="t";s.on=t}}
 shapeAll(S,D);
 prof.s=S.map(x=>[x.sec,x.pk,x.zs??null,x.g,x.src||"",x.o?x.o[0]:"",x.z,x.b||0,x.on||""]);prof.v=4;prof.info.nS=S.filter(x=>x.src==="S").length;prof.info.nI=S.length-prof.info.nS;
 store("prof",JSON.stringify(prof));profD=null;lastRow=-1;profMsg(profInfo())}
function profPts(){if(!prof)return[];const sig=prof.sig+"|"+Dc.length+"|"+Dc[Dc.length-1]+"|"+(typeof declIntervals==="function"?declIntervals().length+":"+dcSig:"");if(profD&&profDsig===sig)return profD;
 const dirOf={};for(const sec of [...new Set(rows.map(r=>r.sec))]){const R=secRows(sec);dirOf[sec]=R.length>1?Math.sign(R[R.length-1][0].pk-R[0][0].pk)||1:1}
 profD=prof.s.map(([sec,pk,z,g,src,o,zt,b,on])=>{const d=pkToD(sec,pk);return d==null?null:{d,sec,z,g:g==null?null:g*(dirOf[sec]||1),src,o,on:on||"",b:!!b,dir:dirOf[sec]||1}}).filter(Boolean).sort((a,b)=>a.d-b.d||a.sec-b.sec);
 /* raccord entre deux tronçons : chacun a son propre recalage d'altitude ; l'écart est réparti sur 1 km de part et d'autre */
 for(let k=1;k<profD.length;k++){const A=profD[k-1],B=profD[k];if(A.sec===B.sec||A.z==null||B.z==null)continue;const dd=B.d-A.d;if(dd>400)continue;
  const dz=B.z-(A.z+(A.g||0)*dd/1000);if(Math.abs(dz)<.3||Math.abs(dz)>15)continue;
  for(const p of profD){if(p.z==null)continue;if(p.sec===A.sec&&p.d<=A.d&&A.d-p.d<1000)p.z=Math.round((p.z+dz/2*(1-(A.d-p.d)/1000))*10)/10;
   else if(p.sec===B.sec&&p.d>=B.d&&p.d-B.d<1000)p.z=Math.round((p.z-dz/2*(1-(p.d-B.d)/1000))*10)/10}}
 /* une pente estimée ne peut pas dépasser la déclivité caractéristique du livret dans le sens de marche */
 if(typeof declAt==="function")for(const p of profD){if(p.g==null||p.src==="S")continue;const c=declAt(p.d);if(!c)continue;p.car=c;
  if(p.g>0&&c.r!=null&&p.g>c.r){p.g=c.r;p.cap=1}else if(p.g<0&&c.p!=null&&-p.g>c.p){p.g=-c.p;p.cap=1}
  if(p.src==="U"&&c.r!=null&&c.p!=null&&c.r===0&&c.p===0){p.g=0;p.src="I"}}
 profDsig=sig;return profD}
function gradAt(cur){const P=profPts();let b=null;for(const p of P){if(Math.abs(p.d-cur)<=60&&(!b||Math.abs(p.d-cur)<Math.abs(b.d-cur)))b=p}return b}
function carTxt(c){if(!c)return"";return"livret "+c.liv+" : "+(c.r!=null?"rampe "+c.r:"")+(c.r!=null&&c.p!=null?" · ":"")+(c.p!=null?"pente "+c.p:"")+" ‰ maxi"}
function gradTxt(g,src){if(g==null||src==="U")return"";const v=Math.round(Math.abs(g)),e=src==="S"?"":"≈ ";return v<1?"Palier":(g>0?"Rampe ":"Pente ")+e+v+" ‰"}
/* dessin : bande horizontale sous la carte */
function drawProfile(cur,ok){const box=$("#prof");if(!box)return;const P=profPts();const W=box.clientWidth,H=box.clientHeight;
 if(!P.length||!W){box.innerHTML='<div class="pempty">'+(rows.length?(profBusy?"Profil en cours de calcul…":"Pas de profil pour cette fiche"):"")+"</div>";$("#gradNow").textContent="";return}
 const span=zoneKm*1000,d0=cur-span*.15,d1=cur+span*.85,V=P.filter(p=>p.d>=d0-200&&p.d<=d1+200&&p.z!=null);
 const g=ok?gradAt(cur):null;$("#gradNow").textContent=g&&g.g!=null?gradTxt(g.g,g.src):"";$("#gradNow").dataset.s=g&&g.g!=null?(g.g>=1?"r":g.g<=-1?"p":"0"):"";
 if(V.length<2){box.innerHTML='<div class="pempty">Pas de profil ici</div>';return}
 let zmin=Math.min(...V.map(p=>p.z)),zmax=Math.max(...V.map(p=>p.z));if(zmax-zmin<20){const m=(zmax+zmin)/2;zmin=m-10;zmax=m+10}
 const pt=16,pb=14,x=d=>(d-d0)/(d1-d0)*W,y=z=>pt+(1-(z-zmin)/(zmax-zmin))*(H-pt-pb);
 /* courbe continue, coupée seulement là où il manque des données */
 let paths="",cur2=[];const flush=()=>{if(cur2.length>1){const l=cur2.map((p,i)=>(i?"L":"M")+x(p.d).toFixed(1)+" "+y(p.z).toFixed(1)).join("");paths+='<path d="'+l+"L"+x(cur2[cur2.length-1].d).toFixed(1)+" "+H+"L"+x(cur2[0].d).toFixed(1)+" "+H+'Z" class="parea"/><path d="'+l+'" class="pline"/>'}cur2=[]};
 for(let i=0;i<V.length;i++){if(i&&V[i].d-V[i-1].d>350)flush();cur2.push(V[i])}flush();
 /* ouvrages */
 let ov="";for(let i=0;i<V.length;i++)if(V[i].o){let j=i;while(j+1<V.length&&V[j+1].o===V[i].o&&V[j+1].d-V[j].d<200)j++;ov+='<line x1="'+x(V[i].d)+'" x2="'+x(V[j].d+50)+'" y1="'+(H-3)+'" y2="'+(H-3)+'" class="pov '+(V[i].o==="t"?"pt":"pb")+'"/>';i=j}
 /* ‰ aux changements notables */
 let lab="";const occ=[];let last=null,startD=null;
 for(const p of V){if(p.g==null)continue;const r=Math.round(p.g);if(last==null||Math.abs(r-last)>=3){if(p.d>d0&&p.d<d1){const xx=x(p.d);if(occ.every(o=>Math.abs(o-xx)>34)){occ.push(xx);lab+='<text x="'+(xx+3)+'" y="11" class="pg">'+(Math.abs(r)<1?"0":(r>0?"+":"−")+Math.abs(r))+"</text>"+'<line x1="'+xx+'" x2="'+xx+'" y1="13" y2="'+y(p.z)+'" class="ptick"/>'}}last=r}}
 const xc=x(cur);box.innerHTML='<svg width="'+W+'" height="'+H+'">'+paths+ov+lab+'<line x1="'+xc+'" x2="'+xc+'" y1="0" y2="'+H+'" class="pcur'+(ok?"":" off")+'"/><text x="'+(W-4)+'" y="'+(H-5)+'" class="pkm" text-anchor="end">'+zoneKm+" km</text></svg>"}
