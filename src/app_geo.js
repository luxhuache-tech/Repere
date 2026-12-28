/* ---------- géométrie : état, suivi GPS prudent ---------- */
let geo={lines:{},sec:{},rep:{}},geoRaw=null,geoOv={},trk={last:null,chain:null,n:0,res:null};
try{const g=JSON.parse(store("geo")||"null");if(g&&g.lines)geo=g}catch(e){}
const secRows=sec=>rows.map((r,i)=>[r,i]).filter(x=>x[0].sec===sec);
const lineFor=sec=>{const k=geo.sec[sec];return k?geo.lines[k]:null};
function pkToS(sec,pk){const R=secRows(sec);if(!R.length)return null;
 for(let j=0;j<R.length-1;j++){const a=R[j][0].pk,b=R[j+1][0].pk;if((pk-a)*(pk-b)<=0&&a!==b){const g=SG[R[j][1]];return R[j][1]+(g!=null?Math.max(0,Math.min(.999,1-Math.abs(b-pk)*1000/g)):(pk-a)/(b-a))}}
 /* dans un raccord (bifurcation, rebroussement) : entre la dernière ligne d'un tronçon et la première du suivant */
 const xa=JX[sec+"a"],xb=JX[sec+"b"];
 if(xa&&(pk-xa.from)*(pk-xa.to)<=0)return xa.i+Math.min(.999,Math.abs(pk-xa.from)*1000/seg(xa.i));
 if(xb&&(pk-xb.from)*(pk-xb.to)<=0&&Math.abs(xb.to-pk)*1000>seg(xb.i)+1){const[gi,gf]=dToIF(Dc[xb.i+1]-Math.abs(xb.to-pk)*1000);return gi+gf}
 if(xb&&(pk-xb.from)*(pk-xb.to)<=0)return xb.i+Math.max(0,Math.min(.999,1-Math.abs(xb.to-pk)*1000/seg(xb.i)));
 const gd=gpsD(sec,pk);if(gd!=null){const[gi,gf]=dToIF(gd);return gi+gf}
 const d0=Math.abs(pk-R[0][0].pk),d1=Math.abs(pk-R[R.length-1][0].pk);return d0<d1?R[0][1]:R[R.length-1][1]}
function secRange(sec){const R=secRows(sec).map(x=>x[0].pk);return R.length?[Math.min(...R),Math.max(...R)]:null}
function trkReset(){trk={last:null,chain:null,n:0,res:null}}
/* une position GPS -> {ok, pk, sec, d, why} ; ne donne un PK que si tout est cohérent */
function geoFix(lon,lat,acc,ts,vKmh){
 const secs=[...new Set(rows.map(r=>r.sec))].filter(s=>lineFor(s));
 if(!secs.length){
  /* données SNCF Réseau pas encore chargées (réseau faible au moment de l'import) : on réessaie toutes les 15 s */
  if(!geoRaw&&typeof loadBuiltinGeo==="function"&&rows.length&&(!geoFix.retry||ts-geoFix.retry>15000)){geoFix.retry=ts;loadBuiltinGeo()}
  return{ok:false,why:geoRaw?"Aucune ligne reconnue pour cette fiche (onglet Géométrie).":"Chargement des lignes SNCF Réseau… (réseau nécessaire une fois)"}}
 if(!(acc<=50))return{ok:false,why:"Précision GPS insuffisante (±"+Math.round(acc)+" m)."};
 const thr=Math.max(30,1.5*acc)+15,C=[];
 const rgOf=sec=>gpsRange(sec)||secRange(sec);
 for(const sec of secs){const rg=rgOf(sec);for(const c of GEO.locate(lineFor(sec),lon,lat))if(c.d<=thr&&rg&&c.pk>=rg[0]-1&&c.pk<=rg[1]+1){const fd=gpsD(sec,Math.max(rg[0],Math.min(rg[1],c.pk)));C.push({sec,pk:c.pk,d:c.d,fd})}}
 if(!C.length)return{ok:false,why:"Position hors des lignes de la fiche (plus de "+Math.round(thr)+" m)."};
 const tolOf=(ref)=>{const dt=Math.max(0,(ts-ref.ts)/1000);return(Math.max(vKmh||0,60)/3.6*1.5*dt+150+2*acc)/1000};
 /* pas de retour en arrière dans la fiche (rebroussement sur la même ligne : mêmes PK à l'aller et au retour) */
 const near=(c,ref)=>{if(c.fd!=null&&ref.fd!=null&&c.fd<ref.fd-250)return false;if(c.sec===ref.sec)return Math.abs(c.pk-ref.pk)<=tolOf(ref);
  if(Math.abs(c.sec-ref.sec)!==1)return false;
  /* raccord de longueur connue : il suffit que la distance le long de la fiche soit cohérente */
  const lo=Math.min(c.sec,ref.sec),jn=rows.findIndex((r,i)=>r.sec===lo&&rows[i+1]&&rows[i+1].sec===lo+1);
  if(jn>=0&&JG[jn]!=null&&c.fd!=null&&ref.fd!=null)return c.fd-ref.fd<=tolOf(ref)*1000;
  const A=secRows(ref.sec),B=secRows(c.sec);if(!A.length||!B.length)return false;
  const endA=c.sec>ref.sec?A[A.length-1][0].pk:A[0][0].pk,stB=c.sec>ref.sec?B[0][0].pk:B[B.length-1][0].pk;return Math.abs(ref.pk-endA)<=1.5&&Math.abs(c.pk-stB)<=1.5};
 /* une position au-delà du bout de son tronçon (lignes parallèles) perd face au tronçon suivant de la fiche */
 const outK=c=>{const rg=rgOf(c.sec);return rg?Math.max(0,rg[0]-c.pk,c.pk-rg[1]):0};
 /* en marche, une solution qui ferait reculer le train dans la fiche passe après (rebroussement : on prend le tronçon suivant) */
 const back=c=>trk.hw!=null&&c.fd!=null&&c.fd<trk.hw-40&&(vKmh||0)>=3?300:0,score=c=>c.d+1000*outK(c)+back(c);
 const keep=c=>{if(c.fd!=null)trk.hw=Math.max(trk.hw??-1e12,c.fd)};
 if(trk.last){let ok=C.filter(c=>near(c,trk.last)).sort((a,b)=>score(a)-score(b))[0];
  /* tête-à-queue : le train recule nettement dans la fiche alors que le tronçon suivant repasse ici : on passe au suivant */
  if(ok&&ok.fd!=null&&trk.hw!=null&&trk.hw-ok.fd>250&&(vKmh||0)>=8){const nx=C.filter(c=>c.sec===ok.sec+1&&c.fd!=null&&c.fd>trk.hw-40&&c.fd-trk.hw<trk.hw-ok.fd+3000&&outK(c)===0).sort((a,b)=>a.d-b.d)[0];if(nx)ok=nx}
  if(ok){trk.last={...ok,ts};trk.chain=null;trk.n=0;keep(ok);return{ok:true,...ok}}}
 /* (ré)acquisition : il faut 3 positions successives cohérentes et une seule solution possible */
 let distinct=C.filter((c,i)=>C.findIndex(o=>o.sec===c.sec&&Math.abs(o.pk-c.pk)<0.3)===i);
 /* plusieurs solutions (même voie à l'aller et au retour d'un rebroussement, lignes proches) : on garde celle qui avance dans la fiche */
 const prev=trk.prevC,pts=trk.prevTs;trk.prevC=distinct;trk.prevTs=ts;
 if(distinct.length>1&&prev&&pts&&ts>pts){const tol=tolOf({ts:pts})*1000,fw=distinct.filter(c=>prev.some(p=>p.sec===c.sec&&c.fd!=null&&p.fd!=null&&c.fd-p.fd>=8&&c.fd-p.fd<=tol));if(fw.length===1)distinct=fw}
 if(distinct.length>1){trk.chain=null;trk.n=0;return{ok:false,why:"Plusieurs PK possibles ici (lignes proches) : position en attente."}}
 const b=distinct[0];
 if(trk.chain&&near(b,trk.chain))trk.n++;else trk.n=1;trk.chain={...b,ts};
 if(trk.n>=3){trk.last={...b,ts};trk.chain=null;trk.n=0;trk.hw=null;keep(b);return{ok:true,...b}}
 return{ok:false,why:trk.last?"Saut de PK incohérent avec la position précédente : vérification ("+trk.n+"/3).":"Recherche de la position sur la ligne ("+trk.n+"/3)."};
}
/* ---------- géométrie intégrée (open data SNCF Réseau, fichiers du site) ---------- */
let geoBuiltin=false,geoLoading=null;
function loadBuiltinGeo(){if(geoRaw)return Promise.resolve(true);if(geoLoading)return geoLoading;if(typeof fetch!=="function")return Promise.resolve(false);
 const box=$("#geoMsg");if(box)box.textContent="Chargement des données SNCF Réseau intégrées…";
 geoLoading=Promise.all([fetch("data/gares.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}),fetch("data/lignes.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})])
  .then(([g,l])=>{if(geoRaw)return true;geoRaw={gares:g.gares.map(([n,cl,rg,pk,lon,lat])=>({n,k:GEO.norm(n),cl,rg,pk,lon,lat})),lignes:l.lignes.map(([cl,rg,lib,pkd,pkf,parts])=>({cl,rg,lib,pkd,pkf,parts}))};geoBuiltin=true;
   if(box)box.textContent="Données SNCF Réseau intégrées : "+geoRaw.gares.length+" gares, "+geoRaw.lignes.length+" tronçons de ligne.";geoBuild();return true})
  .catch(e=>{geoLoading=null;if(box)box.textContent="Données intégrées indisponibles (connexion ?). Tu peux importer les fichiers à la main.";return false});
 return geoLoading}

/* ---------- onglet Géométrie ---------- */
async function geoFiles(files){
 const box=$("#geoMsg");box.textContent="Lecture…";
 if(geoBuiltin){geoRaw=null;geoBuiltin=false}geoRaw=geoRaw||{gares:[],lignes:[]};let msg=[];
 for(const f of files){try{const p=GEO.parse(await f.text());geoRaw.gares.push(...p.gares);geoRaw.lignes.push(...p.lignes);msg.push(f.name+" : "+p.gares.length+" gares, "+p.lignes.length+" tracés")}catch(x){msg.push(f.name+" : illisible ("+x.message+")")}}
 box.textContent=msg.join(" · ");geoBuild();
}
/* un kilométrage qui se suit mais change de ligne (Gudmont 276 → St-Eulien 227 sur la 020000, puis Blesme 217 → Châlons
   sur la 070000) : la fiche n'y met pas de coupure ; les gares reconnues sur deux lignes, à des PK disjoints, la donnent */
function splitByLines(M){
 for(const sec of [...new Set(rows.map(r=>r.sec))]){const c=(M[sec]||[]).filter(x=>x.m.length>=2);if(c.length<2)continue;
  /* une gare commune aux deux lignes (Blesme) ne compte pour aucune des deux */
  const cnt=new Map();for(const x of c.slice(0,4))for(const y of x.m)cnt.set(y.row,(cnt.get(y.row)||0)+1);
  const g=c.slice(0,4).map(x=>{const own=x.m.filter(y=>cnt.get(y.row)===1);if(own.length<2)return null;const pk=own.map(y=>y.row.pk),ix=own.map(y=>rows.indexOf(y.row));
   return{lo:Math.min(...pk),hi:Math.max(...pk),i0:Math.min(...ix),i1:Math.max(...ix),all:new Set(x.m.map(y=>y.row))}}).filter(Boolean);if(g.length<2)continue;
  let A=g[0],B=g.slice(1).find(b=>b.hi<A.lo-.5||b.lo>A.hi+.5);if(!B)continue;
  if(B.i0<A.i0)[A,B]=[B,A];if(A.i1>=B.i0)continue;
  const down=A.lo>B.hi,mid=down?(A.lo+B.hi)/2:(A.hi+B.lo)/2;let cut=-1;
  for(let i=A.i1+1;i<=B.i0;i++){if(rows[i].sec!==sec)break;if(B.all.has(rows[i])||(down?rows[i].pk<mid:rows[i].pk>mid)){cut=i;break}}
  if(cut<0)continue;for(let i=cut;i<rows.length;i++)rows[i].sec+=1;return true}
 return false}
/* Bobigny → Vaires : la fiche mélange deux repérages dans le raccordement de Gagny (4,4 puis 0 · 0,5 · 0 · 0,3 · 1,6).
   Voie réellement suivie : 957000 jusqu'au PK 9,0, puis 991300 de 0 (Bif. Nord) à 1,6 (Bif. GC/Ligne 1). Vérifié sur le trajet du 28/12. */
function fixGagny(){
 /* Vaires → Bobigny : 1,3 · 0,2 · 0,5 · 0 : le 0,2 est dans l'autre repérage, il est entre 1,3 et 0,5 */
 let ch=false;for(let i=1;i<rows.length-1;i++){const a=rows[i-1],r=rows[i],b=rows[i+1];
  if(/Racc\. V\. GC$/.test(r.name)&&/Bif\. Est/.test(b.name)&&/Gagny/.test(b.ctx)&&a.sec===r.sec&&r.sec===b.sec&&a.pk>b.pk&&r.pk<b.pk){r.name+=" (PK fiche "+String(r.pk).replace(".",",")+")";r.pk=Math.round((a.pk+b.pk)*50)/100;ch=true}}
 return fixGagny2()||ch}
function fixGagny2(){for(let i=1;i<rows.length;i++){const a=rows[i];if(a.cl||a.pk!==0||!/Bif\. Nord/.test(a.name)||!/Gagny/.test(a.ctx)||rows[i-1].sec!==a.sec)continue;
  let e=i;while(e+1<rows.length&&e<i+8&&/Gagny/.test(rows[e+1].ctx)&&rows[e+1].pk<3)e++;
  if(!/Bif\. GC\/Ligne 1/.test(rows[e].name)||rows[e].pk<1||!rows[e+1]||rows[e+1].pk<14)continue;
  const s0=rows[i-1].sec,old=rows[e+1].sec;let k=i;while(k+1<e&&rows[k+1].pk>rows[k].pk&&rows[k+1].sub&&/Bif/.test(rows[k+1].name))k++;
  if(rows[i-1].pk>3&&rows[i-1].pk<9)for(const r of rows)if(r.sec===s0)r.cl="957000/1";
  const p0=rows[k].pk,p1=rows[e].pk;
  for(let j=i;j<=e;j++){const r=rows[j];r.sec=s0+1;r.cl="991300/1";
   if(j>k&&j<e){if(/[a-z]/i.test(r.name))r.name+=" (PK fiche "+String(r.pk).replace(".",",")+")";r.pk=Math.round((p0+(p1-p0)*(j-k)/(e-k))*100)/100}}
  for(let j=e+1;j<rows.length;j++)rows[j].sec+=s0+2-old;return true}return false}
function geoBuild(){
 if(rows.length&&fixGagny()){store("rows",JSON.stringify(rows));try{buildD();buildT();renderList()}catch(e){}}
 if(!rows.length){if(geoRaw)$("#geoMsg").textContent+=" · Importe d’abord la fiche.";return}
 /* sans fichiers importés dans cette session : on réutilise les lignes déjà en mémoire */
 const old=geo.lines;let gares=geoRaw?geoRaw.gares:[];
 if(!geoRaw)for(const k in old)for(const p of old[k].pieces)for(const a of p.anch)gares.push({n:a.n,k:GEO.norm(a.n),cl:old[k].cl,rg:old[k].rg,pk:a.pk});
 let M=GEO.match(rows,gares),cut=0;
 while(geoRaw&&cut<6&&splitByLines(M)){cut++;M=GEO.match(rows,gares)}
 if(cut){store("rows",JSON.stringify(rows));try{buildD();buildT();renderList()}catch(e){}}
 if(!geoRaw)for(const s in M)M[s]=M[s].filter(c=>old[c.key]);
 geo={lines:geoRaw?{}:old,sec:{},rep:{}};
 for(const sec of [...new Set(rows.map(r=>r.sec))]){const cand=M[sec]||[];const pick=geoOv[sec]!==undefined?geoOv[sec]:(rows.find(r=>r.sec===sec&&r.cl)||{}).cl||(cand[0]?cand[0].key:"");
  const rep={cand:cand.map(c=>({key:c.key,n:c.m.length})),key:pick,items:[]};geo.rep[sec]=rep;if(!pick)continue;
  const[cl,rg]=pick.split("/");
  if(!geo.lines[pick]&&geoRaw){const L=GEO.build(geoRaw.lignes,geoRaw.gares,cl,+rg);if(L.pieces.length)geo.lines[pick]=L}
  const L=geo.lines[pick];if(!L){rep.err="Gares reconnues mais pas de tracé pour la ligne "+cl+" : importe aussi le fichier des lignes.";continue}
  geo.sec[sec]=pick;rep.lib=L.lib;
  const c=cand.find(c=>c.key===pick);
  for(const x of (c?c.m:[]))rep.items.push({n:x.row.sub&&x.row.ctx?x.row.ctx:x.row.name,pf:x.row.pk,pb:x.g.pk,pg:GEO.loo(L,x.g.n)});
 }
 const SL=[...new Set(rows.map(r=>r.sec))];
 /* gare reconnue par son nom mais PK sans rapport (raccordement qui porte le nom de la gare voisine) : choix rejeté */
 for(const sec of SL){const rep=geo.rep[sec];if(!geo.sec[sec]||geoOv[sec]!==undefined||!rep||!rep.items.length)continue;
  if(rep.items.every(x=>Math.abs(x.pf-x.pb)>2)){delete geo.sec[sec];rep.key="";rep.rejected=true}}
 /* tronçon sans ligne : on cherche la ligne dont le tracé, à ces PK, raccorde les tronçons voisins (raccordements) */
 if(geoRaw)SL.forEach((sec,k)=>{if(geo.sec[sec]||geoOv[sec]!==undefined)return;const R=secRows(sec);if(!R.length)return;
  const end=(nb,last)=>{const key=nb&&geo.sec[nb],L=key&&geo.lines[key];if(!L)return null;const Q=secRows(nb);if(!Q.length)return null;return GEO.point(L,(last?Q[Q.length-1]:Q[0])[0].pk)};
  const A=end(SL[k-1],true),B=end(SL[k+1],false);if(!A&&!B)return;
  const lo=Math.min(...R.map(x=>x[0].pk)),hi=Math.max(...R.map(x=>x[0].pk)),f=R[0][0].pk,l=R[R.length-1][0].pk;
  const near=(parts,P)=>P&&parts.some(pt=>pt.some(([x,y])=>GEO.dist([x,y],P)<3000));
  const keys=new Set();for(const e of geoRaw.lignes)if(near(e.parts,A)||near(e.parts,B))keys.add(e.cl+"/"+e.rg);
  let best=null;
  for(const key of keys){const[cl,rg]=key.split("/");let L=geo.lines[key];if(!L){L=GEO.build(geoRaw.lignes,geoRaw.gares,cl,+rg);if(!L.pieces.length)continue}
   const p0=GEO.point(L,f),p1=GEO.point(L,l);if(!p0||!p1)continue;const da=A?GEO.dist(p0,A):0,db=B?GEO.dist(p1,B):0;
   if(da>2500||db>2500)continue;const sc=da+db;if(!best||sc<best.sc)best={key,L,sc}}
  if(best){geo.lines[best.key]=geo.lines[best.key]||best.L;geo.sec[sec]=best.key;geo.rep[sec]={...(geo.rep[sec]||{}),key:best.key,lib:best.L.lib,items:[],byGeo:true}}});
 /* tronçon sans gare reconnue (rebroussement, courte navette en gare) : même ligne qu'un tronçon voisin
    si ses PK tombent dans l'étendue de cette ligne */
 SL.forEach((sec,k)=>{if(geo.sec[sec]||geoOv[sec]!==undefined)return;const R=secRange(sec);if(!R)return;
  for(const nb of [SL[k-1],SL[k+1]]){const key=nb&&geo.sec[nb],L=key&&geo.lines[key];if(!L)continue;
   const pks=L.pieces.flatMap(p=>p.anch.map(a=>a.pk));if(!pks.length)continue;
   if(R[0]>=Math.min(...pks)-2&&R[1]<=Math.max(...pks)+2){geo.sec[sec]=key;geo.rep[sec]={...geo.rep[sec],key,lib:L.lib,items:[],inherit:nb};break}}});
 store("geo",JSON.stringify(geo));if(rows.length){try{buildD();ECO.plan=null;lastRow=-1}catch(e){}}renderGeo();trkReset();if(typeof drawGeo==="function")drawGeo();if(typeof buildProfile==="function"&&Object.keys(geo.sec).length)setTimeout(()=>buildProfile(),0);
}
function renderGeo(){
 const E=$("#geoRep");const secs=[...new Set(rows.map(r=>r.sec))];
 const nL=Object.keys(geo.lines).length;$("#geoSum").textContent=nL?nL+" ligne(s) en mémoire sur cet appareil.":"Aucune géométrie en mémoire.";
 if(!rows.length){E.innerHTML="Importe d’abord la fiche.";return}
 const m=v=>v==null?"—":Math.round(v*1000)+" m",cls=v=>v==null?"":Math.abs(v)>0.5?"bad":Math.abs(v)>0.1?"wn":"okc";
 let h="";
 for(const sec of secs){const r=geo.rep[sec];const R=secRange(sec);
  h+='<div class="gsec"><b>Tronçon '+sec+'</b> (PK '+fk(R[0])+" à "+fk(R[1])+") : ";
  if(!r||!r.key){h+='<span class="err">aucune ligne identifiée : pas de PK GPS sur ce tronçon (suivi à la main).</span>'}
  else{const[cl,rg]=r.key.split("/");h+="ligne <b>"+esc(cl)+"</b> tronçon "+esc(rg)+(r.lib?" – "+esc(r.lib):"")+" · "+r.items.length+" gare(s) reconnue(s)"+(r.items.length<2?' <span class="err">(à confirmer)</span>':"")}
  if(r&&r.err)h+='<div class="err">'+esc(r.err)+"</div>";
  if(geoRaw&&r&&r.cand.length){h+='<div class="small">Ligne utilisée : <select data-sec="'+sec+'"><option value="">aucune</option>'+r.cand.map(c=>'<option value="'+esc(c.key)+'"'+(c.key===r.key?" selected":"")+">"+esc(c.key)+" ("+c.n+" gares)</option>").join("")+"</select></div>"}
  if(r&&r.items.length){h+='<table class="gt"><tr><th>Gare</th><th>PK fiche</th><th>PK base gares</th><th>Écart</th><th>PK recalculé par le tracé</th><th>Écart</th></tr>';
   for(const it of r.items){const e1=it.pb-it.pf,e2=it.pg==null?null:it.pg-it.pb;h+="<tr><td>"+esc(it.n)+"</td><td>"+it.pf.toFixed(3)+"</td><td>"+it.pb.toFixed(3)+'</td><td class="'+cls(e1)+'">'+m(e1)+"</td><td>"+(it.pg==null?"—":it.pg.toFixed(3))+'</td><td class="'+cls(e2)+'">'+m(e2)+"</td></tr>"}
   h+="</table>"}
  h+="</div>"}
 E.innerHTML=h+'<p class="small">« Écart » fiche/base : différence entre le PK de ta fiche et celui de la base SNCF Réseau. « PK recalculé » : PK de la gare calculé par le tracé <i>sans</i> utiliser cette gare comme repère ; l’écart montre la précision à attendre entre deux gares. Vert ≤ 100 m, orange ≤ 500 m, rouge au-delà.</p>';
 E.querySelectorAll("select[data-sec]").forEach(s=>s.onchange=()=>{geoOv[s.dataset.sec]=s.value;geoBuild()});
 const n=Object.keys(geo.lines).length;$("#geoSum").textContent=n?n+" ligne(s) en mémoire sur cet appareil.":"Aucune géométrie en mémoire.";
}

/* position par rapport au réseau ferré : lignes de la fiche d'abord, puis tout le réseau si les données sont chargées */
let netState=null;
function lineBB(parts){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const pc of parts)for(const p of pc){if(p[0]<a)a=p[0];if(p[1]<b)b=p[1];if(p[0]>c)c=p[0];if(p[1]>d)d=p[1]}return[a,b,c,d]}
function netCheck(lon,lat,acc){const thr=Math.max(80,2*acc);let best=1e12;
 for(const k in geo.lines)for(const p of geo.lines[k].pieces){const r=GEO.proj(p.c,p.cum,lon,lat);if(r.d<best)best=r.d}
 if(best<=thr)return{off:false,d:best,txt:""};
 let other=null,ob=1e12;if(geoRaw){const m=.02;for(const l of geoRaw.lignes){const bb=l.bb||(l.bb=lineBB(l.parts));if(lon<bb[0]-m||lon>bb[2]+m||lat<bb[1]-m||lat>bb[3]+m)continue;
   for(const pc of l.parts){const cum=pc.cum||(pc.cum=(()=>{const c=[0];for(let i=1;i<pc.length;i++)c.push(c[i-1]+GEO.dist(pc[i-1],pc[i]));return c})());const r=GEO.proj(pc,cum,lon,lat);if(r.d<ob){ob=r.d;other=l}}}}
 const km=d=>d<1000?Math.round(d)+" m":(d/1000).toFixed(1).replace(".",",")+" km";
 if(other&&ob<=thr)return{off:false,other:other.cl,d:ob,txt:"Sur la ligne "+other.cl+(other.lib&&other.lib!==other.cl?" ("+other.lib+")":"")+", absente de la fiche."};
 const near=Math.min(best,ob);return{off:true,d:near,txt:near<1e11?"Voie la plus proche à "+km(near)+(geoRaw?"":" (lignes de la fiche)")+".":"Aucune voie connue à proximité."}}
