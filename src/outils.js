/* ---------- barre du haut : PK noté (punaise), horaires, luminosité et thème ---------- */
let LASTCUR=null;
const PINS={get l(){try{return JSON.parse(store("pins")||"[]")}catch(e){return[]}},set l(v){store("pins",JSON.stringify(v));pinBadge()}};
function pinBadge(){const b=$("#pinBadge");if(b)b.textContent=PINS.l.length||""}
/* une touche : on note le PK actuel, la ligne, le point le plus proche, l'heure et le train ; la note se met plus tard */
function pinAdd(){const pk0=parseFloat(($("#pk").textContent||"").replace(/^≈\s*/,"").replace(",","."));if(!rows.length||LASTCUR==null||isNaN(pk0)){setSt("warn","Pas de position connue : rien à noter.");return}
 const cur=LASTCUR;let j=0;while(j<Dc.length-1&&Dc[j+1]<=cur)j++;const r=rows[j],nx=rows[j+1];
 const near=nx&&Math.abs(Dc[j+1]-cur)<Math.abs(cur-Dc[j])?nx:r;const pkT=($("#pk").textContent||"").replace(/^≈\s*/,"");
 const pk=parseFloat(pkT.replace(",","."));const cl=geo.sec&&geo.sec[r.sec]?geo.sec[r.sec].split("/")[0]:"";
 const L=PINS.l;L.push({id:Date.now(),t:Date.now(),pk:isNaN(pk)?null:pk,cl,near:stopName(near),train:($("#ficheT")||{}).textContent||"",note:""});PINS.l=L;
 const B=$("#pinBtn");B.classList.add("flash");setTimeout(()=>B.classList.remove("flash"),900);setSt("ok","PK "+pkT+" noté"+(cl?" (ligne "+cl+")":"")+" — à retrouver dans le menu, PK notés.");lastRow=-1}
function pinOpen(){pinRender();openOv("#ovPins")}
function pinRender(){const E=$("#pinList");if(!E)return;const L=PINS.l.slice().reverse();
 E.innerHTML=L.length?L.map(p=>{const d=new Date(p.t);const dt=d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"})+" "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
  return'<div class="pinr" data-id="'+p.id+'"><div class="pc"><b>PK '+(p.pk!=null?fk(p.pk):"?")+"</b>"+(p.cl?' <span class="pm">ligne '+esc(p.cl)+"</span>":"")+'<div class="pm">'+dt+(p.train?" · train "+esc(p.train):"")+(p.near?" · près de "+esc(p.near):"")+'</div><input placeholder="Ajouter une note…" value="'+esc(p.note||"")+'"></div><button class="ic pdel" aria-label="Supprimer"><svg class="i"><use href="#i-x"/></svg></button></div>'}).join(""):'<p class="muted">Aucun PK noté. Pendant la conduite, touche la punaise en haut à droite : le PK actuel est noté tout de suite, tu ajoutes la note plus tard ici.</p>';
 E.querySelectorAll(".pinr").forEach(R=>{const id=+R.dataset.id;R.querySelector("input").onchange=e=>{const L=PINS.l;const p=L.find(p=>p.id===id);if(p){p.note=e.target.value;PINS.l=L}};
  R.querySelector(".pdel").onclick=()=>{PINS.l=PINS.l.filter(p=>p.id!==id);pinRender();lastRow=-1}})}
function pinExport(){const L=PINS.l;if(!L.length)return;const txt=L.map(p=>new Date(p.t).toLocaleString("fr-FR")+" ; train "+(p.train||"")+" ; ligne "+(p.cl||"")+" ; PK "+(p.pk!=null?fk(p.pk):"?")+" ; près de "+(p.near||"")+" ; "+(p.note||"")).join("\n");
 if(navigator.share)navigator.share({title:"PK notés",text:txt}).catch(()=>{});else{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain"}));a.download="pk-notes.txt";a.click()}}
/* punaises sur la bande de voie, pour les PK notés sur la même ligne */
function pinsDraw(q,X,yT,d0,d1){const L=PINS.l;if(!L.length||!rows.length)return;const secs=[...new Set(rows.map(r=>r.sec))];
 for(const p of L){if(p.pk==null||!p.cl)continue;for(const sec of secs){const s=geo.sec&&geo.sec[sec];if(!s||s.split("/")[0]!==p.cl)continue;const R=secRange(sec);if(!R||p.pk<R[0]-.05||p.pk>R[1]+.05)continue;
  const d=pkToD(sec,p.pk);if(d==null||d<d0||d>d1)continue;const x=X(d);q.push('<path d="M'+x+" "+(yT-15)+"l-6 -10h12z\" class=\"rpin\"><title>"+esc((p.note||"PK noté")+" — PK "+fk(p.pk))+"</title></path>");break}}}
/* luminosité : voile noir par-dessus l'appli (la luminosité de l'écran elle-même n'est pas accessible à une page web) */
function lumSet(v){v=Math.max(25,Math.min(100,+v||100));store("lum",v);const D=$("#dim");if(D)D.style.opacity=((100-v)/100*.8).toFixed(3);const R=$("#lumR");if(R)R.value=v}
/* thème automatique selon la hauteur du soleil, là où est le train (sinon en Champagne) */
function sunElev(t,lat,lon){const r=Math.PI/180,d=t/864e5+2440587.5-2451545,g=(357.529+.98560028*d)*r,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=(23.439-3.6e-7*d)*r;
 const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),gmst=(18.697374558+24.06570982441908*d)%24,H=(gmst*15+lon)*r-ra;
 return Math.asin(Math.sin(lat*r)*Math.sin(dec)+Math.cos(lat*r)*Math.cos(dec)*Math.cos(H))/r}
function themeAuto(){if(store("themeMode")!=="auto")return;const lat=gps&&gps.lat!=null?gps.lat:48.3,lon=gps&&gps.lon!=null?gps.lon:4.1,el=sunElev(Date.now(),lat,lon);
 const t=el>2?"jour":el>-6?"soir":"nuit";if(document.documentElement.dataset.theme!==t)setTheme(t,true);const A=$("#lumAuto");if(A)A.textContent="Auto : "+(t==="jour"?"Jour, soleil levé":t==="soir"?"Sombre, crépuscule":"Nuit, soleil couché")+"."}
function themeMode(m){store("themeMode",m);if(m==="auto")themeAuto();else setTheme(m);lumUI()}
function lumUI(){const m=store("themeMode")||document.documentElement.dataset.theme||"soir";document.querySelectorAll("#thSw3 button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t3===m));const A=$("#lumAuto");if(A&&m!=="auto")A.textContent=""}
