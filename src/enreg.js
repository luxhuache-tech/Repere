/* ---------- enregistrement de conduite (pour régler le modèle de traction) ----------
   1 point par seconde en GPS : temps, distance, vitesse, précision, limite, pente, conseil, retard.
   Gardé sur l'iPad (10 derniers trajets) ; export JSON ; envoi automatique vers un dépôt GitHub PRIVÉ si un jeton est réglé. */
const REC={trip:null,last:0,saved:0,up:0,sha:{}};
function recKey(){return"trajet:"+REC.trip.id}
function recTick(cur,spd,now){if(mode==="sim"||!gps||(now-gps.ts)/1000>3||!rows.length)return;if(now-REC.last<1000)return;REC.last=now;
 /* nouvelle fiche importée en cours de route : le trajet précédent est clos et envoyé, un nouveau commence */
 const sig=rows.length+":"+rows[0].pk+":"+rows[rows.length-1].pk+":"+(rows[0].train||"");
 if(REC.trip&&REC.trip.sig&&REC.trip.sig!==sig){recSave();recUpload(false);REC.trip=null}
 if(!REC.trip){const tr=($("#ficheT")||{}).textContent||"";const dt=new Date(now);REC.trip={id:dt.toISOString().slice(0,16).replace(/[:T]/g,"-")+"_"+tr.replace(/\W/g,""),train:tr,sig,start:now,mt:+kvb.mt||null,mf:+kvb.mf||null,len:+kvb.len||null,loco:"E4000",p:[]}}
 /* masse et longueur : la dernière saisie KVB fait foi (souvent saisie après le départ de l'enregistrement) */
 REC.trip.locoNum=store("locoNum")||null;
 if(+kvb.mt)REC.trip.mt=+kvb.mt;if(+kvb.mf)REC.trip.mf=+kvb.mf;if(+kvb.len)REC.trip.len=+kvb.len;
 const g=typeof gradAt==="function"?gradAt(cur):null,L=effLim(cur,ltvZones(),trainLen()).v,E=ECO.now;
 REC.trip.p.push([Math.round((now-REC.trip.start)/100)/10,Math.round(cur),Math.round(spd*10)/10,Math.round(gps.acc||0),L,g&&g.g!=null?Math.round(g.g*10)/10:null,E?E.p:0,E?E.v:null,delayMin==null?null:Math.round(delayMin*60)]);
 if(now-REC.saved>30000){REC.saved=now;recSave()}
 if(now-REC.up>15*60000){REC.up=now;recUpload(false)}}
async function recSave(){if(!REC.trip)return;const T={...REC.trip,cols:["t_s","d_m","v_kmh","prec_m","lim","pente","phase","v_conseil","retard_s"]};await idbSet(recKey(),T);
 let L=[];try{L=JSON.parse(store("trajets")||"[]")}catch(e){}if(!L.includes(T.id)){L.push(T.id);while(L.length>10){const o=L.shift();idbSet("trajet:"+o,null)}store("trajets",JSON.stringify(L))}}
async function recAll(){let L=[];try{L=JSON.parse(store("trajets")||"[]")}catch(e){}const out=[];for(const id of L){const T=await idbGet("trajet:"+id);if(T)out.push(T)}return out}
/* envoi vers un dépôt GitHub privé : réglages « recRepo » (propriétaire/dépôt) et « recTok » (jeton, saisi dans l'appli, jamais ailleurs) */
async function recUpload(manual){const repo=store("recRepo"),tok=store("recTok");if(!repo||!tok){if(manual)setSt("warn","Envoi automatique non réglé.");return false}
 await recSave();let ok=0,ko=0;for(const T of await recAll()){const path="trajets/"+T.id+".json",u="https://api.github.com/repos/"+repo+"/contents/"+path,H={Authorization:"Bearer "+tok,Accept:"application/vnd.github+json"};
  try{let sha=REC.sha[T.id];if(!sha){const g=await fetch(u,{headers:H});if(g.ok)sha=(await g.json()).sha}
   const body=JSON.stringify(T),b64=btoa(unescape(encodeURIComponent(body)));
   if(sha&&REC.len&&REC.len[T.id]===body.length){ok++;continue}
   const r=await fetch(u,{method:"PUT",headers:H,body:JSON.stringify({message:"Trajet "+T.id,content:b64,...(sha?{sha}:{})})});
   if(r.ok){REC.sha[T.id]=(await r.json()).content.sha;(REC.len=REC.len||{})[T.id]=body.length;ok++}else ko++}catch(e){ko++}}
 if(manual)setSt(ko?"warn":"ok",ko?"Envoi : "+ko+" trajet(s) en échec (réseau ou jeton ?).":"Envoyé : "+ok+" trajet(s).");return!ko}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&REC.trip){recSave();recUpload(false)}});
async function recMenu(){const all=await recAll(),n=all.length,pts=all.reduce((a,T)=>a+T.p.length,0),repo=store("recRepo");
 const c=prompt("Enregistrements de conduite : "+n+" trajet(s), "+Math.round(pts/60)+" min.\n"+(repo?"Envoi automatique vers "+repo+" : actif.":"Envoi automatique : non réglé.")+"\n\n1 = exporter le fichier\n2 = envoyer maintenant\n3 = régler l'envoi automatique\n4 = tout effacer","1");
 if(c==="1"){await recSave();const b=new Blob([JSON.stringify(await recAll())],{type:"application/json"}),f=new File([b],"repere-trajets.json",{type:"application/json"});
  if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=f.name;a.click()}}
 else if(c==="2")recUpload(true);
 else if(c==="3"){const r=prompt("Dépôt GitHub PRIVÉ (propriétaire/nom) :",repo||"luxhuache-tech/Repere-trajet");if(r==null)return;const t=prompt("Jeton GitHub (accès Contents en écriture à ce seul dépôt). Laisse vide pour garder l'actuel, « - » pour désactiver :","");
  store("recRepo",r.trim());if(t==="-"){store("recTok",null);store("recRepo",null)}else if(t)store("recTok",t.trim());setSt("ok","Envoi automatique "+(store("recTok")?"réglé.":"désactivé."))}
 else if(c==="4"&&confirm("Effacer tous les enregistrements de conduite de l’iPad ?")){for(const T of all)await idbSet("trajet:"+T.id,null);store("trajets","[]");REC.trip=null;setSt("ok","Enregistrements effacés.")}}
