/* ---------- distances le long de la fiche ---------- */
let Dc=[0],JG=[],JX={},JGX={};
/* raccord entre deux tronçons de la fiche (bifurcation, rebroussement) : longueur réelle d'après le tracé,
   et partie de ligne parcourue dans le raccord (pour le profil). null si le tracé ne permet pas de le savoir. */
function joinOf(i,k){const a=rows[i],b=rows[k||i+1];if(!a||!b||a.sec===b.sec||typeof lineFor!=="function"||typeof GEO==="undefined")return null;
 const ka=geo.sec&&geo.sec[a.sec],kb=geo.sec&&geo.sec[b.sec],La=ka&&lineFor(a.sec),Lb=kb&&lineFor(b.sec);if(!La||!Lb)return null;
 const pa=GEO.point(La,a.pk),pb=GEO.point(Lb,b.pk);
 /* PK de la fiche juste au-delà du bout du tracé (viaduc de Mantes : 57,8 pour un tracé qui finit à 57,65) :
    on part du bout du tracé, projeté sur la ligne d'avant */
 if(pa&&!pb&&ka!==kb&&!a.gap){for(let e=.05;e<=1;e+=.05){const p=GEO.point(Lb,b.pk+secDir(b.sec)*e);if(!p)continue;const c=GEO.locate(La,p[0],p[1])[0];if(!c||c.d>250)return null;
   const da=Math.sign(c.pk-a.pk),to=Math.round((c.pk-da*e)*1000)/1000,len=Math.abs(to-a.pk)*1000+c.d;return len>1000&&len<=15000&&c.d<=100?{len,sec:a.sec,side:"a",from:a.pk,to}:null}return null}
 const g=pa&&pb?GEO.dist(pa,pb):null;
 /* même ligne (rebroussement en gare) : la distance est l'écart de PK */
 if(ka===kb){const dk=Math.abs(b.pk-a.pk)*1000;return dk<=1500&&(g==null||g<=dk+300)?{len:dk,sec:b.sec,side:"b",from:a.pk,to:b.pk}:null}
 /* lignes différentes : on prolonge l'une des deux jusqu'au point où elle rejoint l'autre */
 /* Gagny : le tracé 991300 commence à 319 m de la 957000 (PK 9,0) */
 const gag=[ka,kb].sort().join()==="957000/1,991300/1";
 let best=null;
 const tryP=(p,L,pk0,sec,side)=>{if(!p)return;const c=GEO.locate(L,p[0],p[1])[0];if(!c||c.d>(gag?350:250))return;const t=Math.abs(c.pk-pk0)*1000+c.d;
  const q=Math.round(c.pk*1000)/1000;if((t<=4000||((c.d<=100||gag)&&t<=15000))&&(!best||t<best.len))best={len:t,sec,side,from:side==="a"?pk0:q,to:side==="a"?q:pk0}};
 tryP(pb,La,a.pk,a.sec,"a");tryP(pa,Lb,b.pk,b.sec,"b");
 if(best)return best;return g!=null&&g<=300?{len:g}:null}
/* PK de la fiche qui reviennent de 100 à 300 m en arrière (56,1 puis 56,2 puis 55,3) : le train n'a pas reculé,
   la distance suit le PK le plus avancé au lieu de compter l'aller et le retour */
let SG=[];
function segFix(){const S=[];for(let i=0;i<rows.length;){let e=i;while(e+1<rows.length&&rows[e+1].sec===rows[i].sec)e++;
  const dir=secDir(rows[i].sec);let bad=false,any=false,far=rows[i].pk;
  for(let j=i+1;j<=e;j++){const b=(far-rows[j].pk)*dir;if(b>.35||Math.abs(rows[j].pk-rows[j-1].pk)>80)bad=true;if(b>=0)any=true;if(b<0)far=rows[j].pk}
  if(any&&!bad){far=rows[i].pk;for(let j=i+1;j<=e;j++){const g=(rows[j].pk-far)*dir*1000;S[j-1]=Math.max(1,g);if(g>0)far=rows[j].pk}}i=e+1}return S}
function buildD(){SG=[];JG=[];JX={};JGX={};for(let i=0;i<rows.length-1;i++){let j=null;try{j=joinOf(i)}catch(e){}JG.push(j?j.len:null);if(j&&j.sec!=null)JX[j.sec+j.side]={...j,i}}
 /* un seul point sans ligne reconnue entre deux lignes connues (Blesme, Aig. L1/L10) : longueur mesurée d'une ligne à l'autre */
 for(let i=0;i<rows.length-2;i++){const a=rows[i],m=rows[i+1],b=rows[i+2];if(a.sec===m.sec||m.sec===b.sec||JG[i]!=null||JG[i+1]!=null||(geo.sec&&geo.sec[m.sec]))continue;
  let j=null;try{j=joinOf(i,i+2)}catch(e){}if(!j||j.side!=="b"||j.len<900||j.len>6000)continue;const l=Math.min(700,j.len/2);JG[i]=l;JG[i+1]=j.len-l;JX[j.sec+"b"]={...j,i:i+1}}
 SG=segFix();Dc=[0];for(let i=0;i<rows.length-1;i++)Dc.push(Dc[i]+seg(i));
 /* raccord de longueur fixée par la fiche (Flamboin ↔ ITE CEMEX) : la voie suivie est la 001000 entre la gare et la bifurcation */
 for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1];if(JG[i]!=null||!a.gap||a.sec===b.sec)continue;const L=a.gap/1000;
  if(a.x831){const db=secDir(b.sec);JX[b.sec+"b"]={i,len:a.gap,sec:b.sec,side:"b",from:Math.round((b.pk-db*L)*1000)/1000,to:b.pk}}
  else{const da=secDir(a.sec);JX[a.sec+"a"]={i,len:a.gap,sec:a.sec,side:"a",from:a.pk,to:Math.round((a.pk+da*L)*1000)/1000}}}
 /* pour le GPS seulement : la voie réellement suivie dans un raccord peut longer l'autre ligne (saut de mouton…).
    Une position sur la ligne d'arrivée juste avant son premier PK, ou sur la ligne de départ juste après son dernier PK,
    est placée dans le raccord au lieu d'être bloquée au bout du tronçon. */
 for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1];if(a.sec===b.sec||(JG[i]==null&&!a.gap)||!geo.sec||geo.sec[a.sec]===geo.sec[b.sec])continue;
  const L=Math.min(seg(i),3000)/1000,da=secDir(a.sec),db=secDir(b.sec);
  JGX[a.sec+"A"]={i,from:a.pk,to:a.pk+da*L};JGX[b.sec+"B"]={i,from:b.pk-db*L,to:b.pk}}}
/* PK -> distance pour une position GPS : comme pkToD, plus les abords des raccords */
function gpsD(sec,pk){const d=pkToD(sec,pk);if(d!=null)return d;const A=JGX[sec+"A"],B=JGX[sec+"B"];
 if(A&&(pk-A.from)*(pk-A.to)<=0)return Math.min(Dc[A.i]+Math.abs(pk-A.from)*1000,Dc[A.i+1]-30);
 if(B&&(pk-B.from)*(pk-B.to)<=0)return Math.max(Dc[B.i+1]-Math.abs(B.to-pk)*1000,Dc[B.i]+30);return null}
function gpsRange(sec){const r=profRange(sec);if(!r)return null;let[a,b]=r;for(const s of["A","B"]){const x=JGX[sec+s];if(x){a=Math.min(a,x.from,x.to);b=Math.max(b,x.from,x.to)}}return[a,b]}
/* étendue de PK d'un tronçon, raccords compris (profil) */
function profRange(sec){const R=secRange(sec);if(!R)return null;let a=R[0],b=R[1];for(const s of["a","b"]){const x=JX[sec+s];if(x){a=Math.min(a,x.from,x.to);b=Math.max(b,x.from,x.to)}}return[a,b]}
/* PK -> distance le long de la fiche, dans un tronçon donné (null si hors du tronçon) */
function pkToD(sec,pk){const R=secRows(sec);if(!R.length)return null;
 for(let j=0;j<R.length-1;j++){const a=R[j][0].pk,b=R[j+1][0].pk;if((pk-a)*(pk-b)<=0&&a!==b)if(SG[R[j][1]]!=null)return Math.max(Dc[R[j][1]],Dc[R[j+1][1]]-Math.abs(b-pk)*1000);else return Dc[R[j][1]]+(pk-a)/(b-a)*(Dc[R[j+1][1]]-Dc[R[j][1]])}
 if(Math.abs(pk-R[0][0].pk)<1e-6)return Dc[R[0][1]];
 /* dans le raccord vers le tronçon suivant (fin) ou depuis le précédent (début) */
 const xa=JX[sec+"a"],xb=JX[sec+"b"];
 if(xa&&(pk-xa.from)*(pk-xa.to)<=0)return Dc[xa.i]+Math.abs(pk-xa.from)*1000;
 if(xb&&(pk-xb.from)*(pk-xb.to)<=0)return Dc[xb.i+1]-Math.abs(xb.to-pk)*1000;
 return null}
/* LTV projetées sur la fiche : [{d1,d2,k}] */
/* ---------- restrictions propres à l'engin moteur, lues dans les livrets de ligne (rubrique 3.2) ----------
   Pour l'engin choisi dans le menu (E4000 par défaut) : sans « voie », la restriction s'applique à la limite ;
   avec « voie », alerte seulement (la voie suivie n'est pas connue). Un livret s'applique aux tronçons de la fiche
   dont les points sont dans ce livret. */
let EMLOCO=store("emLoco")||"E4000";
const EMR={get engin(){return emLabel(EMLOCO)}};
/* familles d'engins : séries citées dans une même case de n'importe quel livret */
function emFamilies(){const P={},f=x=>P[x]===x||P[x]==null?(P[x]=x):(P[x]=f(P[x]));
 for(const x of LIV.idx||[])for(const g of x.em||[]){g.tok.forEach(f);for(const t of g.tok.slice(1))P[f(t)]=f(g.tok[0])}
 const F={};for(const t in P)(F[f(t)]=F[f(t)]||[]).push(t);return Object.values(F)}
function emLabel(t){if(t==="E4000")return"E4000";const F=emFamilies().find(F=>F.includes(t));return F?F.join(" / "):t}
function emFam(){return emFamilies().find(F=>F.includes(EMLOCO))||[EMLOCO]}
/* lignes d'un livret : celles qui relient au moins deux des gares citées dans son titre (« Romilly / Culmont » → 001000),
   avec l'étendue en PK entre ces gares */
function emLivLines(x){if(x._lines)return x._lines;if(typeof geoRaw==="undefined"||!geoRaw||!geoRaw.gares.length)return{};
 const T=" "+GEO.norm(x.title||"")+" ",by={};for(const g of geoRaw.gares){if(!g.k||g.k.length<4||!T.includes(" "+g.k+" "))continue;const o=by[g.cl]=by[g.cl]||{k:new Set(),pk:[]};o.k.add(g.k);if(g.pk!=null)o.pk.push(+g.pk)}
 const L={};for(const cl in by)if(by[cl].k.size>=2)L[cl]=[Math.min(...by[cl].pk)-.5,Math.max(...by[cl].pk)+.5];return x._lines=L}
/* tronçons (sec) de la fiche couverts par chaque livret : {id:[{sec,rng}]} */
let emSecCache=null;
function emLivSecs(){const geoOk=typeof geoRaw!=="undefined"&&!!geoRaw;const key=rows.length+":"+(rows[0]&&rows[0].pk)+":"+(LIV.idx||[]).length+":"+geoOk+":"+JSON.stringify(geo.sec||{});if(emSecCache&&emSecCache.key===key)return emSecCache.m;
 const m={},L=(LIV.idx||[]).filter(x=>x.em),add=(x,sec,rng)=>(m[x.id]=m[x.id]||[]).push({sec,rng});
 for(const sec of [...new Set(rows.map(r=>r.sec))]){const cl=((geo.sec&&geo.sec[sec])||"").split("/")[0];
  const known=L.filter(x=>emLivLines(x)[cl]);for(const x of known)add(x,sec,emLivLines(x)[cl]);
  /* livrets dont le titre ne donne pas la ligne : par les noms des points de la fiche, sans compter ceux déjà couverts
     par un livret de cette ligne (une bifurcation comme Flamboin figure dans plusieurs livrets) */
  const names=[...new Set(rows.filter(r=>r.sec===sec).map(stopName))].filter(n=>livTok(n).length&&!known.some(x=>livScore(x,[n])>0));
  for(const x of L){if(Object.keys(emLivLines(x)).length)continue;const W=x._w||(x._w=new Set(x.w));const n=names.filter(nm=>W.has(livTok(nm)[0])).length;if(n>=2||n>=1&&names.length<=4)add(x,sec,null)}}
 emSecCache={key,m};return m}
function emItems(){const fam=emFam(),out=[];for(const x of LIV.idx||[])for(const g of x.em||[])if(g.tok.some(t=>fam.includes(t)))for(const k of g.items)out.push({...k,liv:x.id,livret:x.num+(x.version?" V"+x.version:"")});return out}
function emNotes(){const fam=emFam(),m=emLivSecs(),out=[];for(const x of LIV.idx||[]){if(!(m[x.id]||[]).some(({sec,rng})=>{const R=secRange(sec);return R&&(!rng||rng[0]<=R[1]&&rng[1]>=R[0])}))continue;for(const g of x.em||[])if(g.tok.some(t=>fam.includes(t)))for(const n of g.notes)out.push(x.num+" : "+n)}return[...new Set(out)]}
function emZones(lim){const out=[];if(!rows.length||!LIV.idx)return out;const m=emLivSecs();
 for(const k of emItems()){if(lim!==(k.voie==null&&k.v!=null))continue;for(const {sec,rng} of m[k.liv]||[]){const R0=secRange(sec);if(!R0)continue;const R=rng?[Math.max(R0[0],rng[0]),Math.min(R0[1],rng[1])]:R0;
  const lo=Math.max(Math.min(k.a,k.b),R[0]),hi=Math.min(Math.max(k.a,k.b),R[1]);if(lo>hi)continue;const d1=pkToD(sec,lo),d2=pkToD(sec,hi);if(d1==null||d2==null)continue;
  out.push({d1:Math.min(d1,d2),d2:Math.max(d1,d2),k:{...k,em:true},sec})}}return out}
function emShow(cur){const E=$("#emA");if(!E)return;const A=emZones(false).filter(z=>z.d2>=cur&&z.d1<=cur+3000);
 A.sort((p,q)=>p.d1-q.d1);E.textContent=A.length?EMR.engin+" : "+A[0].k.txt+(A[0].d1>cur?" dans "+((A[0].d1-cur)/1000).toFixed(1).replace(".",",")+" km":""):""}
/* menu déroulant de l'engin */
function emSelFill(){const S=$("#emSel");if(!S)return;const F=emFamilies().sort((a,b)=>(b.includes("E4000")-a.includes("E4000"))||a[0].localeCompare(b[0],"fr",{numeric:true}));
 if(!F.some(f=>f.includes(EMLOCO)))F.unshift([EMLOCO]);S.innerHTML=F.map(f=>{const v=f.includes(EMLOCO)?EMLOCO:f[0];return'<option value="'+esc(v)+'"'+(f.includes(EMLOCO)?" selected":"")+">"+esc(f.join(" / "))+"</option>"}).join("")}
function emSetLoco(v){EMLOCO=v;store("emLoco",v);lastRow=-1;if(typeof ECO!=="undefined")ECO.plan=null;emSelFill()}
function emMenu(){const n=emNotes(),seen=new Set(),it=[...emZones(true),...emZones(false)].map(zz=>zz.k).filter(k=>{const s=k.liv+k.txt+k.a;if(seen.has(s))return false;seen.add(s);return true});
 alert(EMR.engin+" sur cette fiche :\n\n"+(it.length?it.map(k=>"• "+k.txt+(k.a>=0?" (km "+k.a+" → "+k.b+")":"")+" — livret "+k.livret).join("\n"):"• aucune restriction chiffrée")+(n.length?"\n\nÀ retenir :\n• "+n.join("\n• "):"")+(!(LIV.idx||[]).some(x=>x.em)?"\n\nImporte tes livrets de ligne : les restrictions y sont lues automatiquement.":""))}
function ltvZones(){const out=emZones(true);const secs=[...new Set(rows.map(r=>r.sec))];
 for(const k of ltv)for(const sec of secs){if(k.sec&&k.sec!==sec)continue;const R=secRange(sec);if(!R)continue;
  const lo=Math.max(Math.min(k.a,k.b),R[0]),hi=Math.min(Math.max(k.a,k.b),R[1]);if(lo>hi)continue;
  const d1=pkToD(sec,lo),d2=pkToD(sec,hi);if(d1==null||d2==null)continue;out.push({d1:Math.min(d1,d2),d2:Math.max(d1,d2),k,sec})}
 return out}

/* ---------- limite effective avec dégagement de la longueur du train ----------
   Une baisse s'applique dès que la tête l'atteint ; une hausse seulement quand la queue l'a dégagée.
   Donc limite effective(tête) = minimum des limites (fiche et LTV) sur [tête − longueur, tête]. */
function trainLen(){const c=kvbCalc();return c.L?c.L*100:0}
function effLim(d,Z,Lt){const a=d-Lt;let v=null,ltvMin=false;
 for(let j=0;j<rows.length;j++){const s0=Dc[j],s1=j<rows.length-1?Dc[j+1]:1e12;if(s0<=d&&s1>a&&rows[j].v!=null&&(v==null||rows[j].v<v))v=rows[j].v}
 for(const z of Z)if(z.d1<=d&&z.d2>=a&&(v==null||z.k.v<v)){v=z.k.v;ltvMin=!z.k.em}else if(z.d1<=d&&z.d2>=a&&z.k.v===v&&!z.k.em)ltvMin=true;
 let raw=null;for(let j=rows.length-1;j>=0;j--)if(Dc[j]<=d){raw=rows[j].v;break}
 return{v,ltv:ltvMin,clearing:raw!=null&&v!=null&&v<raw&&!Z.some(z=>z.d1<=d&&z.d2>=d&&z.k.v<=v)}}
/* points où la limite effective change entre d0 et d1 : [{d,v,ltv,clr}] (clr = reprise après dégagement) */
function effChanges(d0,d1,Z,Lt){const B=new Set();
 for(let j=0;j<rows.length;j++){B.add(Dc[j]);B.add(Dc[j]+Lt)}for(const z of Z){B.add(z.d1);B.add(z.d2);B.add(z.d2+Lt)}
 const P=[...B].filter(b=>b>d0&&b<=d1).sort((a,b)=>a-b);const out=[];let prev=effLim(d0,Z,Lt).v;
 for(const b of P){const e=effLim(b+.5,Z,Lt);if(e.v!==prev){out.push({d:b,v:e.v,ltv:e.ltv,up:prev!=null&&e.v>prev,clr:Lt>0&&prev!=null&&e.v>prev});prev=e.v}}return out}

/* ---------- horaires : avance / retard ---------- */
let Tm=[];
function buildT(){Tm=[];let off=0,last=null;for(const r of rows){if(typeof isSup==="function"&&isSup(r)){Tm.push(null);continue}const m=[...String(r.time||"").matchAll(/(\d{1,2})[:h](\d{2})(\+?)/g)];
 if(!m.length){Tm.push(null);continue}const x=m[m.length-1];let t=+x[1]*60+ +x[2]+(x[3]?.5:0)+off;if(last!=null&&t<last-600){off+=1440;t+=1440}last=t;Tm.push(t)}}
function schedAt(d){let p=-1,n=-1;for(let j=0;j<rows.length;j++){if(Tm[j]==null)continue;if(Dc[j]<=d)p=j;else{n=j;break}}
 if(p<0&&n<0)return null;if(p<0)return Tm[n];if(n<0)return Tm[p];return Tm[p]+(d-Dc[p])/(Dc[n]-Dc[p]||1)*(Tm[n]-Tm[p])}
function firstTime(){const t=Tm.find(x=>x!=null);return t==null?null:t}
/* heure courante en minutes (horloge de simulation ou vraie heure) */
function nowMin(now){if(mode==="sim"){if(sim.clock==null)sim.clock=firstTime();return sim.clock}const n=new Date(now||Date.now());return n.getHours()*60+n.getMinutes()+n.getSeconds()/60}
/* « 03:50 » à partir de minutes */
const mmss=m=>{const t=Math.round(Math.abs(m)*60);if(t>=3600)return Math.floor(t/3600)+"h"+String(Math.floor(t%3600/60)).padStart(2,"0");return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")};
/* heures d'une rangée de fiche : arrivée = première, départ = dernière ; « + » = 30 s */
function rowTimes(r){const m=[...String(r.time||"").matchAll(/(\d{1,2}):(\d{2})(\+?)/g)].map(x=>({h:+x[1],m:+x[2],p:!!x[3],v:+x[1]*60+ +x[2]+(x[3]?.5:0)}));return m.length?{arr:m[0],dep:m[m.length-1]}:null}
const hTxt=t=>t?t.h+"h"+String(t.m).padStart(2,"0")+(t.p?"<small>+30</small>":""):"";
function regMin(r){const v=parseFloat(String(r.reg||"").replace(",","."));return isFinite(v)?v:0}
const fmtReg=m=>{const t=Math.round(m*60),mi=Math.floor(t/60),se=t%60;return se?mi+" min "+String(se).padStart(2,"0"):mi+" min"};
let delayMin=null,quaiDep=null,NEXT=null,QUAI=null;
/* présentation du prochain arrêt selon la page : barre du bas (test.html), carte sur la vue (test2.html), ou classique */
const NEXTUI=/test1\.html/.test(location.pathname)?"banner":/test2\.html/.test(location.pathname)?"card":"bar";
/* proposition 1 : bandeau sous la barre du haut */
function renderBanner(){const B=$("#nban");if(!B||NEXTUI!=="banner")return;const N=NEXT;B.classList.toggle("empty",!N);if(!N)return;B.classList.toggle("quai",N.quai);
 $("#nbL").textContent=N.quai?"À quai":"Arrêt";$("#nbN").textContent=N.name;
 const D=$("#nbD");if(delayMin==null){D.textContent="";D.style.display="none"}else{D.style.display="";const s=delayMin>=.5?"late":delayMin<=-.5?"early":"on";D.dataset.s=s;D.textContent=s==="on"?"à l’heure":(s==="late"?"retard +":"avance −")+mmss(delayMin)}
 const t=N.t;let h="";if(t){if(N.quai){const dt=t.dep.v-nowMin();h="<span>départ <b>"+hTxt(t.dep)+"</b></span>"+(dt>0&&dt<120?'<span class="mu">dans '+(dt<1?Math.round(dt*60)+" s":Math.floor(dt)+" min")+"</span>":"")}
  else h=(t.arr.v!==t.dep.v?"<span>arrivée <b>"+hTxt(t.arr)+"</b></span><span>départ <b>"+hTxt(t.dep)+"</b></span>":"<span><b>"+hTxt(t.arr)+"</b></span>")+'<span class="mu">dans '+N.dist+"</span>"}
 $("#nbT").innerHTML=h;$("#nbR").innerHTML=N.quai?"":N.reg>0?"Tu peux rattraper <b>"+fmtReg(N.reg)+"</b> d’ici "+esc(N.name):"Rien à rattraper d’ici "+esc(N.name)}
function showDelay(d,now){const E=$("#delay"),B=$("#dlBox");const sch=schedAt(d);
 if(sch==null){E.textContent="";E.dataset.s="";delayMin=null;if(B){B.dataset.s="";$("#dlL").textContent="";$("#dlV").textContent=""}return}
 /* à quai : en retard seulement une fois l'heure de départ passée */
 let dm=((nowMin(now)-sch)%1440+1440+720)%1440-720;if(quaiDep!=null){dm=((nowMin(now)-quaiDep)%1440+1440+720)%1440-720;if(dm<0)dm=0}const m=Math.round(dm);delayMin=dm;
 const s=dm>=.5?"late":dm<=-.5?"early":"on";E.dataset.s=s;E.textContent=m>=1?"Retard "+m+" min":m<=-1?"Avance "+(-m)+" min":"À l’heure";
 if(B){B.dataset.s=s;$("#dlL").textContent=s==="late"?"Retard":s==="early"?"Avance":"À l’heure";$("#dlV").textContent=s==="on"?"00:00":(s==="late"?"+":"−")+mmss(dm)}}
/* case « prochain arrêt » : à quai, ou prochain arrêt avec heures et minutes rattrapables d'ici là */
function renderNext(i,cur,spd,km){const B=$("#nsBox");if(!B)return;let j0=null,quai=false;
 if(spd!=null&&spd<2)for(let j=0;j<rows.length;j++)if(isStop(rows[j])&&Math.abs(Dc[j]-cur)<=400&&(j0==null||Math.abs(Dc[j]-cur)<Math.abs(Dc[j0]-cur))){j0=j;quai=true}
 /* à quai, la vitesse GPS tremble (0, 3, 0, 9…) : on n'est reparti qu'après 60 m, ou 5 km/h tenus 6 s */
 {const n=Date.now();if(quai)QUAI={j:j0,d:cur,t:0};else if(QUAI&&rows[QUAI.j]){if((spd||0)>=5)QUAI.t=QUAI.t||n;else QUAI.t=0;
   if(mode==="sim"||Math.abs(cur-QUAI.d)>60||(QUAI.t&&n-QUAI.t>6000))QUAI=null;else{j0=QUAI.j;quai=true}}else QUAI=null}
 if(j0==null)for(let j=i+1;j<rows.length;j++)if(isStop(rows[j])&&Dc[j]>cur){j0=j;break}
 B.classList.toggle("quai",quai);B.classList.remove("dim");quaiDep=null;NEXT=null;
 {let ns="";for(let j=i+1;j<rows.length;j++){const c=rows[j];if(isStop(c)){ns="Arrêt <b>"+esc(stopName(c))+"</b> dans "+km(Dc[j]);break}}$("#ns").innerHTML=ns}
 if(j0==null){$("#nsL").textContent="";$("#nsN").textContent="";$("#nsT").innerHTML="";$("#dlM").textContent="";return}
 const r=rows[j0],t=rowTimes(r);$("#nsN").textContent=stopName(r);$("#nsN").classList.toggle("long",stopName(r).length>16);
 if(quai){$("#nsL").textContent="À quai";let w="";if(t){quaiDep=t.dep.v;const dt=t.dep.v-nowMin();w="départ <b>"+hTxt(t.dep)+"</b>"+(dt>0&&dt<120?" dans "+(dt<1?Math.round(dt*60)+" s":Math.floor(dt)+" min"):"")}$("#nsT").innerHTML=w}
 else{$("#nsL").textContent="Prochain arrêt · "+km(Dc[j0]);$("#nsT").innerHTML=t?(t.arr.v!==t.dep.v?"arr. <b>"+hTxt(t.arr)+"</b> · dép. <b>"+hTxt(t.dep)+"</b>":"<b>"+hTxt(t.arr)+"</b>"):""}
 /* minutes rattrapables : marges de régularité des points d'ici l'arrêt (celle de l'arrêt comprise) */
 let reg=0;if(!quai)for(let j=i+1;j<=j0;j++)if(Dc[j]>cur)reg+=regMin(rows[j]);
 NEXT={j:j0,quai,t,reg,name:stopName(r),dist:km(Dc[j0]),d:Dc[j0]};
 $("#dlM").textContent=reg>0?fmtReg(reg)+" rattrapable"+(reg>=2?"s":""):quai?"":"rien à rattraper"}
/* ---------- schéma de zone ---------- */
let zoneKm=2;
const SVGNS="http://www.w3.org/2000/svg";
function drawZone(i,f,ok){
 const box=$("#zone");if(!box||box.offsetParent===null)return;
 const W=box.clientWidth,H=box.clientHeight;if(!W||!H||!rows.length){box.innerHTML="";return}
 const cur=Dc[i]+f*seg(i),ahead=zoneKm*1000,behind=ahead*.1,top=14,bot=H-26;
 const y=d=>bot-(d-(cur-behind))/(ahead+behind)*(bot-top);const vis=d=>d>=cur-behind&&d<=cur+ahead;
 const tx=Math.round(W*.36),q=[];const occL=[],occR=[];
 const free=(arr,yy,h)=>{for(const o of arr)if(Math.abs(o-yy)<h)return false;arr.push(yy);return true};
 const T=(x,yy,t,c,a)=>q.push('<text x="'+x+'" y="'+yy+'" class="'+c+'"'+(a?' text-anchor="'+a+'"':"")+">"+esc(t)+"</text>");
 /* échelle des km */
 for(let k=1;k<=zoneKm;k++){const yy=y(cur+k*1000);q.push('<line x1="'+(W-10)+'" x2="'+W+'" y1="'+yy+'" y2="'+yy+'" class="zk"/>');if(zoneKm<=5||k%2===0)T(W-14,yy+4,k+" km","zkt","end")}
 /* voie */
 q.push('<line x1="'+tx+'" x2="'+tx+'" y1="'+y(cur)+'" y2="'+top+'" class="ztr"/>','<line x1="'+tx+'" x2="'+tx+'" y1="'+bot+'" y2="'+y(cur)+'" class="ztr past"/>');
 /* limites de la fiche (ruban à gauche de la voie) */
 const rx=tx-16;
 for(let j=0;j<rows.length-1;j++){const a=Dc[j],b=Dc[j+1];if(b<cur-behind||a>cur+ahead)continue;if(rows[j].sec!==rows[j+1].sec)continue;
  q.push('<line x1="'+rx+'" x2="'+rx+'" y1="'+y(Math.max(a,cur-behind))+'" y2="'+y(Math.min(b,cur+ahead))+'" class="zlim"/>')}
 /* changements de la limite effective (avec dégagement) : priorité haute */
 const Z=ltvZones(),Lt=trainLen(),labs=effChanges(cur-behind,cur+ahead,Z,Lt);
 /* LTV */
 for(const z of Z){if(z.d2<cur-behind||z.d1>cur+ahead)continue;const y1=y(Math.max(z.d1,cur-behind)),y2=y(Math.min(z.d2,cur+ahead));
  q.push('<line x1="'+tx+'" x2="'+tx+'" y1="'+y1+'" y2="'+y2+'" class="zltv"/>','<line x1="'+(rx-4)+'" x2="'+(rx-4)+'" y1="'+y1+'" y2="'+y2+'" class="zltvr"/>');
  if(z.k.ann!=null){const da=pkToD(z.sec,z.k.ann);if(da!=null&&vis(da)){const ya=y(da);q.push('<circle cx="'+tx+'" cy="'+ya+'" r="5" class="zann"/>');if(free(occR,ya,20))T(tx+14,ya+4,"Annonce LTV "+z.k.v,"zn ltvt")}}
  for(const d of [z.d1,z.d2])if(vis(d)){const yy=y(d);q.push('<line x1="'+(tx-12)+'" x2="'+(tx+12)+'" y1="'+yy+'" y2="'+yy+'" class="zltvt"/>')}
  const ym=Math.max(top+14,Math.min(bot-4,(y1+y2)/2));if(free(occL,ym,30)){T(rx-12,ym-2,"LTV "+z.k.v,"zv ltv","end");T(rx-12,ym+13,fk(Math.min(z.k.a,z.k.b))+"–"+fk(Math.max(z.k.a,z.k.b)),"zp","end")}}
 for(const c of labs){const yy=y(c.d);q.push('<line x1="'+(rx-6)+'" x2="'+(tx)+'" y1="'+yy+'" y2="'+yy+'" class="zchg'+(c.clr?" clr":"")+'"/>');if(free(occL,yy,30)){T(rx-12,yy+2,String(c.v),"zv"+(c.ltv?" ltv":""),"end");T(rx-12,yy+16,c.clr?"queue dégagée":"","zp","end")}}
 /* changement de ligne */
 for(let j=0;j<rows.length-1;j++)if(rows[j].sec!==rows[j+1].sec){const d=Dc[j+1];if(!vis(d))continue;const yy=y(d);q.push('<line x1="8" x2="'+(W-8)+'" y1="'+yy+'" y2="'+yy+'" class="zsec"/>');const g=geo.sec&&geo.sec[rows[j+1].sec];T(W-14,yy-5,"Changement de ligne"+(g?" "+g.split("/")[0]:""),"zst","end")}
 /* points de la fiche (à droite) : arrêts d'abord */
 const pts=[];for(let j=0;j<rows.length;j++)if(vis(Dc[j]))pts.push(j);pts.sort((a,b)=>(rows[b].stop-rows[a].stop)||a-b);
 for(const j of pts){const r=rows[j],yy=y(Dc[j]),nm=r.sub&&r.ctx?r.ctx:r.name;
  if(r.stop){q.push('<path d="M'+(tx+8)+" "+(yy+6)+"v-8l7-6 7 6v8z\" class=\"zgare"+(Dc[j]<cur?" past":"")+'"/>');if(free(occR,yy,26)){T(tx+28,yy+5,nm,"zn stop"+(Dc[j]<cur?" past":""));}}
  else{if(!free(occR,yy,20))continue;q.push('<line x1="'+(tx-5)+'" x2="'+(tx+5)+'" y1="'+yy+'" y2="'+yy+'" class="ztick"/>');T(tx+14,yy+4,(r.pl?"PL · ":"")+(r.sub&&r.ctx?r.ctx+" "+r.name:nm),"zn"+(Dc[j]<cur?" past":""))}}
 /* train + limite en cours */
 const yt=y(cur);{const e=effLim(cur,Z,Lt);if(ok&&e.v!=null&&free(occL,yt,30))T(rx-12,yt+7,String(e.v),"zv"+(e.ltv?" ltv":""),"end");
  if(Lt>0){const yq=y(cur-Lt);q.push('<line x1="'+tx+'" x2="'+tx+'" y1="'+yt+'" y2="'+Math.min(bot,yq)+'" class="zbody'+(ok?"":" off")+'"/>')}}
 q.push('<path d="M'+tx+" "+(yt-11)+"l9 15h-18z\" class=\"ztrain"+(ok?"":" off")+'"/>');
 box.innerHTML='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+" "+H+'">'+q.join("")+"</svg>";
}

/* ---------- KVB ---------- */
let kvb={mt:"",mf:"",len:""};try{const k=JSON.parse(store("kvb")||"null");if(k)kvb=k}catch(e){}
const num=x=>{const v=+String(x).replace(",",".");return isFinite(v)&&String(x).trim()!==""?v:null};
function kvbCalc(){const mt=num(kvb.mt),mf=num(kvb.mf),len=num(kvb.len);const r={};
 if(mt>0&&mf>=0)r.pct=mf/mt*100;if(len>0)r.L=Math.ceil(len/100);if(mt>0&&mf>0){const d=kvbDecel(mt,mf);if(d.err)r.err=d.err;else{r.dec=d.dec;r.row=d.row;r.next=d.next}}return r}
function renderKvb(){const c=kvbCalc();[["#kMt","mt"],["#kMf","mf"],["#kLen","len"]].forEach(([id,k])=>{const e=$(id);if(e&&document.activeElement!==e)e.value=kvb[k]});
 $("#kvbPct").textContent=c.pct!=null?c.pct.toFixed(1).replace(".",",")+" %":"—";
 $("#kvbL").textContent=c.L!=null?c.L+" ("+c.L*100+" m)":"—";
 $("#kvbChip").textContent=c.dec||c.L?"MA 10 · "+(c.L??"—")+" · "+(c.dec??"—"):"à saisir";$("#kvbChip").classList.toggle("warn",!c.L);
 $("#kvbRes").innerHTML='<div><span class="lab">Catégorie</span><b>MA 10</b></div><div><span class="lab">Longueur</span><b>'+(c.L??"—")+'</b></div><div><span class="lab">Décélération</span><b'+(c.err?' class="err"':"")+">"+(c.dec??"—")+"</b></div>";
 $("#kvbOut").innerHTML=c.err?'<p class="err small">'+esc(c.err)+"</p>":c.dec?'<p class="muted small">Ligne « '+(c.row[0]?c.row[0]+" à "+c.row[1]:"jusqu’à 100")+" t » de la fiche 985 (masse totale arrondie au-dessus, masse freinée au-dessous)."+(c.next?" Décélération "+c.next.dec+" à partir de "+c.next.need+" t freinées.":"")+" Vérifie sur la fiche 985 avant de saisir au KVB.</p>":'<p class="muted small">Saisis la masse totale et la masse freinée totale.</p>'}

/* ---------- LTV lues dans l'avis DEFIT (à valider par le conducteur) ---------- */
/* Empreintes de panneaux déjà vérifiées sur des fiches réelles (panneau d'exécution, vitesse lue à l'œil). */
const PANEL_SEED={"180x180-fe286681":40,"180x180-91d71817":100,"180x180-e783186a":100};
let ltvD=[];try{ltvD=JSON.parse(store("ltvD")||"[]")}catch(e){}
const panelLib=()=>{let l={};try{l=JSON.parse(store("panelLib")||"{}")}catch(e){}return Object.assign({},PANEL_SEED,l)};
function ltvSecOf(x){const lo=Math.min(x.deb??x.pkFrom,x.fin??x.pkTo),hi=Math.max(x.deb??x.pkFrom,x.fin??x.pkTo);
 const secs=[...new Set(rows.map(r=>r.sec))].filter(s=>{const R=secRange(s);return R&&hi>=R[0]-.2&&lo<=R[1]+.2});if(secs.length<=1)return secs[0]||0;
 const nf=GEO.norm(x.from),nt=GEO.norm(x.to);let best=0,bs=-1;
 for(const s of secs){let sc=0;for(const r of rows)if(r.sec===s){const n=GEO.norm(r.sub&&r.ctx?r.ctx:r.name);if(n&&(n===nf||n===nt||nf.startsWith(n+" ")||nt.startsWith(n+" ")))sc++}if(sc>bs){bs=sc;best=s}}return bs>0?best:0}
function prepLtvD(list){const lib=panelLib();for(const x of list){if(x.v==null&&x.key&&lib[x.key]){x.v=lib[x.key];x.src="panneau reconnu"}x.sec=ltvSecOf(x)}return list}
const ltvLine=x=>[x.deb,x.fin,x.v,x.sec||"",x.ref,x.ann??""].join(";");
function ltvApplied(x){return ltv.some(k=>k.note===x.ref)}
function renderLtvSug(){const E=$("#ltvSug");if(!E)return;
 if(!ltvD.length){E.innerHTML='<p class="muted small">Aucune LTV trouvée dans l’avis DEFIT de la fiche importée.</p>';return}
 E.innerHTML='<p class="muted small">Lues dans l’avis DEFIT pour la voie du train. Celles dont la vitesse et les PK ont été lus (dans l’avis ou sur le schéma) sont appliquées d’office ; contrôle-les sur l’extrait (vitesse, PK, voie, jours et heures) et retire celles qui ne s’appliquent pas.</p>'+ltvD.map((x,n)=>{const ok=ltvApplied(x);
  return '<div class="lcard'+(ok?" done":"")+'"><div class="lhd"><b>'+esc(x.from)+" → "+esc(x.to)+'</b><span class="muted small">'+(x.voie?"Voie "+esc(x.voie)+(x.track?" · train sur "+x.track:""):"")+(x.cs?' · <span style="color:var(--ltv)">contre-sens</span>':"")+'</span></div>'+
  '<canvas class="lcrop" data-n="'+n+'"></canvas>'+
  '<div class="lfields">'+(x.img?'<img class="pnl" src="'+x.img+'" alt="Panneau">':"")+
  '<label>Vitesse<input type="number" inputmode="numeric" data-f="v" data-n="'+n+'" value="'+(x.v??"")+'" placeholder="?"></label>'+
  '<label>PK début<input type="number" inputmode="decimal" step="0.001" data-f="deb" data-n="'+n+'" value="'+(x.deb??"")+'" placeholder="?"></label>'+
  '<label>PK fin<input type="number" inputmode="decimal" step="0.001" data-f="fin" data-n="'+n+'" value="'+(x.fin??"")+'" placeholder="?"></label>'+
  '<label>Annonce<input type="number" inputmode="decimal" step="0.001" data-f="ann" data-n="'+n+'" value="'+(x.ann??"")+'" placeholder="—"></label>'+
  '<label>Tronçon<input type="number" inputmode="numeric" data-f="sec" data-n="'+n+'" value="'+(x.sec||"")+'" placeholder="tous"></label></div>'+
  '<div class="lft"><span class="muted small">'+(x.src?"Vitesse : "+esc(x.src)+" (à vérifier)":(x.schema?"Voir le schéma pour la vitesse et les PK":"Vitesse à saisir"))+'</span><span class="lbtns">'+(x.schema?'<button class="btn" data-sch="'+n+'">Voir le schéma</button>':'<button class="btn" data-sch="'+n+'">Schémas</button>')+
  (ok?'<button class="btn" data-off="'+n+'">Retirer</button>':'<button class="btn pri" data-ok="'+n+'">Valider</button>')+"</span></div></div>"}).join("");
 E.querySelectorAll("button[data-sch]").forEach(b=>b.onclick=()=>openSchema(ltvD[+b.dataset.sch]));
 E.querySelectorAll("input[data-f]").forEach(i=>i.oninput=()=>{const x=ltvD[+i.dataset.n],v=i.value===""?null:+i.value;x[i.dataset.f]=v;if(i.dataset.f==="v")x.src="";store("ltvD",JSON.stringify(ltvD))});
 E.querySelectorAll("button[data-ok]").forEach(b=>b.onclick=()=>{const x=ltvD[+b.dataset.ok];
  if(!(x.v>0)||x.deb==null||x.fin==null){b.textContent="Vitesse et PK requis";setTimeout(()=>b.textContent="Valider",1600);return}
  if(x.key){let l={};try{l=JSON.parse(store("panelLib")||"{}")}catch(e){}l[x.key]=x.v;store("panelLib",JSON.stringify(l))}
  const ta=$("#taL");ta.value=(ta.value.trim()?ta.value.trim()+"\n":"")+ltvLine(x);saveLtv()});
 E.querySelectorAll("button[data-off]").forEach(b=>b.onclick=()=>{const x=ltvD[+b.dataset.off];const ta=$("#taL");ta.value=ta.value.split("\n").filter(l=>l.split(";")[4]!==x.ref).join("\n");saveLtv()});
 drawCrops()}
/* extraits de l'avis DEFIT, dessinés depuis le PDF de la fiche gardé sur l'appareil */
let ficheDoc=null;
async function drawCrops(){const C=[...document.querySelectorAll("canvas.lcrop")];if(!C.length)return;
 try{if(!ficheDoc){const f=await idbGet("fiche");if(!f)return;ficheDoc=await pdfLib().getDocument({data:f.slice(0)}).promise}}catch(e){return}
 for(const c of C){const x=ltvD[+c.dataset.n];if(!x)continue;try{const pg=await ficheDoc.getPage(x.page),W=c.parentElement.clientWidth-28,v0=pg.getViewport({scale:1}),dpr=Math.min(window.devicePixelRatio||1,2),sc=W/v0.width*1.15,vp=pg.getViewport({scale:sc*dpr});
  const off=document.createElement("canvas");off.width=vp.width;off.height=vp.height;await pg.render({canvasContext:off.getContext("2d"),viewport:vp}).promise;
  const k=sc*dpr,y0=Math.max(0,x.y0*k),h=Math.min(vp.height,x.y1*k)-y0,x0=v0.width*.07*k,w=Math.min(vp.width-x0,W*dpr);
  c.width=w;c.height=h;c.style.width=w/dpr+"px";c.style.height=h/dpr+"px";c.getContext("2d").drawImage(off,x0,y0,w,h,0,0,w,h)}catch(e){}}}

/* ---------- schémas en annexe de l'avis DEFIT ---------- */
let annex=null,schZoom=1,schCur=0;
async function loadFicheDoc(){if(ficheDoc)return ficheDoc;const f=await idbGet("fiche");if(!f)return null;ficheDoc=await pdfLib().getDocument({data:f.slice(0),isOffscreenCanvasSupported:false}).promise;return ficheDoc}
async function getAnnex(){if(annex)return annex;const d=await loadFicheDoc();if(!d)return null;const out=[];let seenDefit=false;
 for(let p=1;p<=d.numPages;p++){const tc=await (await d.getPage(p)).getTextContent();const lines=[];let cur="",ly=null;
  for(const it of tc.items){if(!it.str.trim())continue;const y=Math.round(it.transform[5]);if(ly!=null&&Math.abs(y-ly)>3){lines.push(cur.trim());cur=""}cur+=it.str+" ";ly=y}lines.push(cur.trim());
  const t=lines.join("\n");if(/Etablissements et points/.test(t))continue;if(/Fiche DEFIT/.test(t)){seenDefit=true;continue}if(!seenDefit)continue;
  const L2=lines.map(l=>l.replace(/\s+/g," ").trim());let tl="";
  for(const re of [/(En gare de .+|\bDe [A-ZÀ-Ü].+ à .+|"?Entre [A-ZÀ-Ü].+ et .+)/i,/(Libellé\s*:?.*)/i])for(let k=0;k<L2.length&&!tl;k++){const m=re.exec(L2[k]);if(m){tl=m[1];if(/^Libellé\s*:?\s*$/i.test(tl))tl=L2[k+1]||""}}
  tl=tl.replace(/^"|"$/g,"").replace(/^SECTION DE LIGNE\s*:?\s*/i,"").replace(/^Libellé\s*:?\s*/i,"").trim();
  out.push({p,title:(tl||"Page "+p).slice(0,60),flat:GEO.norm(t),raw:t.replace(/\s+/g,"")})}
 annex=out;return out}
function guessSchema(x,A){const num=x.schema?(/-(\d{5,})-/.exec(x.schema)||[])[1]:null;
 let i=num?A.findIndex(a=>a.raw.includes(num)):-1;if(i>=0)return i;
 const nf=GEO.norm(x.from),nt=GEO.norm(x.to);const w=n=>n.split(" ").filter(t=>t.length>3);
 let best=-1,bs=0;A.forEach((a,k)=>{let sc=0;for(const t of [...w(nf),...w(nt)])if(a.flat.includes(t))sc++;if(sc>bs){bs=sc;best=k}});return best>=0?best:0}
async function openSchema(x){const V=$("#schv");V.classList.remove("hide");$("#schBody").innerHTML='<div class="empty">Ouverture…</div>';$("#schTabs").innerHTML="";
 let A=null;try{A=await getAnnex()}catch(e){}
 if(!A){$("#schBody").innerHTML='<div class="empty">PDF de la fiche introuvable sur l’appareil : réimporte la fiche (Réglages → Fiche).</div>';return}
 if(!A.length){$("#schBody").innerHTML='<div class="empty">Aucun schéma en annexe dans cette fiche.</div>';return}
 schCur=x?guessSchema(x,A):0;$("#schT").textContent=x?(x.schema?"Schéma "+x.schema:"Schémas")+" · "+x.from+" → "+x.to:"Schémas en annexe";
 $("#schTabs").innerHTML=A.map((a,k)=>'<button data-k="'+k+'">'+esc(a.title)+"</button>").join("");
 $("#schTabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{schCur=+b.dataset.k;drawSchema()});drawSchema()}
async function drawSchema(){const A=annex,B=$("#schBody");if(!A||!A[schCur])return;
 $("#schTabs").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.k===schCur));
 const tb=$("#schTabs").querySelector('[data-k="'+schCur+'"]');if(tb&&tb.scrollIntoView)tb.scrollIntoView({block:"nearest",inline:"center"});
 $("#schPg").textContent=(schCur+1)+" / "+A.length;
 const pg=await ficheDoc.getPage(A[schCur].p),v0=pg.getViewport({scale:1}),dpr=Math.min(window.devicePixelRatio||1,2),W=B.clientWidth-16,H=B.clientHeight-16;
 const sc=Math.min(W/v0.width,H/v0.height)*schZoom,vp=pg.getViewport({scale:sc*dpr});const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;c.style.width=vp.width/dpr+"px";c.style.height=vp.height/dpr+"px";
 await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;B.innerHTML="";B.appendChild(c)}
/* ---------- propositions de design « façon Sirius » (design1/2/3.html) ---------- */
const DUI=(()=>{const m=/design([123])\.html/.exec(location.pathname)||/[?&]d=([123])/.exec(location.search);return m?+m[1]:/test[12]?\.html/.test(location.pathname)||/[?&]d=0/.test(location.search)?0:1})();
const SIR_CLR=["","var(--phT)","var(--phE)","var(--phF)","var(--phM)"];
function sirClock(now){const t=nowMin(now);if(t==null)return"--:--:--";const s=Math.round(((t%1440)+1440)%1440*60);return[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,"0")).join(":")}
function sirDelay(){if(delayMin==null)return"";const s=delayMin>=.5?"late":delayMin<=-.5?"early":"on";return'<span class="sdl" data-s="'+s+'">'+(s==="on"?"à l’heure":(s==="late"?"+":"−")+mmss(delayMin))+"</span>"}
function sirPhase(){const N=ECO.now;if(N)return{t:ECO_TXT[N.p],c:SIR_CLR[N.p],cls:ECO_CLS[N.p],v:N.v,nx:N.nx};
 return{t:ECO.on?(rows.length&&!ecoMass()?"Masse KVB ?":"—"):"Courbe désactivée",c:"",cls:"",v:null,nx:""}}
function sirNextHTML(cur){const N=NEXT;if(!N)return'<div class="snl">Prochain arrêt</div><div class="snn none">—</div>';const t=N.t,r=rows[N.j];
 let h='<div class="snh"><span class="snl">'+(N.quai?"À quai":"Prochain arrêt")+"</span>"+(r&&r.pk!=null?'<span class="spk">PK '+esc(fk(r.pk))+"</span>":"")+(!N.quai&&cur!=null?'<span class="snd">dans '+(m=>m<1000?Math.round(m/50)*50+" m":(m/1000).toFixed(1).replace(".",",")+" km")(Math.max(0,N.d-cur))+"</span>":"")+'</div><div class="snn">'+esc(N.name)+"</div>";
 if(t){h+='<div class="snt">';if(!N.quai)h+="<span>Arrivée <b>"+hTxt(t.arr)+"</b></span>";if(N.quai||t.arr.v!==t.dep.v)h+="<span>Départ <b>"+hTxt(t.dep)+"</b></span>";h+="</div>"}
 if(!N.quai)h+='<div class="snr">'+(N.reg>0?fmtReg(N.reg)+" rattrapable"+(N.reg>=2?"s":""):"rien à rattraper")+"</div>";return h}
/* bandeau en haut de la vue (proposition 3) */
function sirBand(){const P=sirPhase();return'<div class="sband"'+(P.c?' style="color:'+P.c+'"':"")+'><span class="sb-ph">'+esc(P.t)+'</span>'+(P.v!=null?'<span class="sb-v">'+P.v+'<small> km/h</small></span>':"")+(P.nx?'<span class="sb-nx">'+esc(P.nx)+"</span>":"")+"</div>"}
/* en-tête (1) ou colonne (2) */
function sirRender(now,cur){const E=$("#sir");if(!E||(DUI!==1&&DUI!==2))return;const P=sirPhase();
 if(DUI===1){E.innerHTML=sirStateHTML(now,cur,P)+'<div class="snx">'+sirNextHTML(cur)+"</div>";return}
 const ph='<div class="sph '+P.cls+'"'+(P.c?' style="--pc:'+P.c+'"':"")+'><div class="sphl">Conduite conseillée</div><div class="spht">'+esc(P.t)+'</div>'+(P.v!=null?'<div class="sphv"><small>'+(P.t==="Freinage"?"jusqu’à ":P.t==="Maintien"?"à ":"objectif ")+'</small>'+P.v+'<small> km/h</small></div>':"")+(P.nx?'<div class="sphn">'+esc(P.nx)+"</div>":"")+"</div>";
 const ck='<div class="sck"><div class="snl">Heure</div><div class="sckt">'+sirClock(now)+"</div>"+sirDelay()+"</div>";
 E.innerHTML=ph+'<div class="snx">'+sirNextHTML(cur)+"</div>"+ck}
/* case de gauche (vue par défaut) : l'état en grand — conduite conseillée, ou « Arrêt en approche » / « À quai » —
   puis l'heure à la seconde et l'avance ou le retard */
function sirStateHTML(now,cur,P){const N=NEXT,dist=N&&cur!=null?N.d-cur:null;let lbl="Conduite conseillée",big=P.t,cls=P.cls,c=P.c,sub="";
 if(N&&N.quai){lbl="Arrêt";big="À quai";cls="";c="";const t=N.t,tn=nowMin(now);if(t&&tn!=null){const m=((t.dep.v-tn)%1440+1440)%1440;sub=m<=0.05||m>720?"Départ prévu "+hTxt(t.dep):"Départ dans "+mmss(m)}}
 else if(N&&dist!=null&&dist<=2000){lbl="Prochain arrêt dans "+(dist<1000?Math.max(0,Math.round(dist/50)*50)+" m":(dist/1000).toFixed(1).replace(".",",")+" km");big="Arrêt en approche";cls="";c="";sub=P.cls==="rcF"&&P.v!=null?"Freinage, jusqu’à "+P.v+" km/h":P.nx||""}
 else if(!P.cls){/* pas de conseil possible : on le dit sans crier */big=P.t==="Masse KVB ?"?"Masse KVB à saisir":"Pas de conseil";cls="soft";sub=P.t==="Masse KVB ?"?"Menu ≡ → KVB, pour la conduite conseillée":""}
 else if(P.v!=null)sub=P.nx||"";
 const target=P.cls && big===P.t && P.v!=null ? '<span class="state-target" aria-label="Vitesse conseillée">'+esc(String(P.v))+'<small> km/h</small></span>' : "";
 return'<div class="sst '+cls+'"'+(c?' style="--pc:'+c+'"':"")+'><div class="snl">'+esc(lbl)+'</div><div class="state-line"><div class="sstt">'+esc(big)+'</div>'+target+'</div>'+(sub?'<div class="ssts">'+esc(sub)+"</div>":"")+
  '<div class="sstc"><span class="sckt">'+sirClock(now)+"</span>"+sirDelay()+"</div></div>"}
