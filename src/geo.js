/* ---------- géométrie : bases SNCF Réseau -> PK depuis GPS ---------- */
const GEO={};
GEO.pk=v=>{if(v==null||v==="")return null;if(typeof v==="number")return v;const s=String(v).trim().replace(",",".");let m=/^(-?\d+)\+(\d{1,3})$/.exec(s);if(m)return(+m[1])+(m[1].startsWith("-")?-1:1)*(+m[2].padEnd(3,"0"))/1000;return isNaN(+s)?null:+s};
GEO.norm=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase().replace(/[^A-Z0-9]+/g," ").replace(/\bSAINTES\b/g,"STES").replace(/\bSAINTE\b/g,"STE").replace(/\bSAINT\b/g,"ST").replace(/\s+/g," ").trim();
GEO.lk=o=>{const r={};for(const k in o)r[k.toLowerCase()]=o[k];return r};
GEO.csv=t=>{t=t.replace(/^﻿/,"");const first=t.slice(0,t.indexOf("\n"));const sep=(first.match(/;/g)||[]).length>=(first.match(/,/g)||[]).length?";":",";const rows=[];let row=[],f="",q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===sep){row.push(f);f=""}else if(c==="\n"){row.push(f.replace(/\r$/,""));rows.push(row);row=[];f=""}else f+=c}if(f||row.length){row.push(f);rows.push(row)}const h=rows.shift().map(x=>x.trim().toLowerCase());return rows.filter(r=>r.length>1).map(r=>{const o={};h.forEach((k,i)=>o[k]=r[i]);return o})};
/* coordonnées d'un enregistrement (GeoJSON, export JSON ODS, CSV) */
GEO.pt=(p,g)=>{if(g&&g.type==="Point")return g.coordinates;const gs=p.geo_shape;if(gs){const G=gs.geometry||gs;if(G&&G.type==="Point")return G.coordinates;if(typeof gs==="string"){try{const j=JSON.parse(gs);if(j.type==="Point")return j.coordinates}catch(e){}}}
 if(p.x_wgs84!=null&&p.y_wgs84!=null&&p.x_wgs84!==""){const x=+String(p.x_wgs84).replace(",","."),y=+String(p.y_wgs84).replace(",",".");if(isFinite(x)&&isFinite(y))return[x,y]}
 const gp=p.geo_point_2d||p["geo point"]||p.c_geo;if(gp){if(Array.isArray(gp))return[gp[1],gp[0]];if(gp.lat!=null)return[+gp.lon,+gp.lat];const m=String(gp).split(/[,;]\s*/);if(m.length===2)return[+m[1],+m[0]]}return null};
GEO.lines=(p,g)=>{let G=g||null;const gs=p.geo_shape;if(!G&&gs){G=gs.geometry||gs;if(typeof G==="string"){try{G=JSON.parse(G)}catch(e){G=null}}}if(!G)return[];if(G.type==="LineString")return[G.coordinates];if(G.type==="MultiLineString")return G.coordinates;return[]};
/* lecture d'un fichier : renvoie {gares:[], lignes:[]} */
GEO.parse=text=>{const out={gares:[],lignes:[]};let recs=[];const t=text.trim();
 if(t[0]==="{"||t[0]==="["){const j=JSON.parse(t);const arr=Array.isArray(j)?j:(j.features||j.results||[]);recs=arr.map(f=>f.type==="Feature"?{p:GEO.lk(f.properties||{}),g:f.geometry}:{p:GEO.lk(f.fields||f),g:f.geometry||null})}
 else recs=GEO.csv(t).map(p=>({p,g:null}));
 for(const{p,g}of recs){const cl=p.code_ligne!=null?String(p.code_ligne).trim():"";if(!cl)continue;const rg=+(p.rg_troncon||1)||1;
  const L=GEO.lines(p,g);
  if(L.length){out.lignes.push({cl,rg,lib:p.lib_ligne||"",pkd:GEO.pk(p.pkd),pkf:GEO.pk(p.pkf),parts:L.filter(c=>c.length>1)});continue}
  const c=GEO.pt(p,g),pk=GEO.pk(p.pk),n=p.libelle||p.nom||p.nom_gare||"";if(c&&pk!=null&&n)out.gares.push({n,k:GEO.norm(n),cl,rg,pk,lon:+(+c[0]).toFixed(6),lat:+(+c[1]).toFixed(6)})}
 return out};

/* ---------- géodésie locale ---------- */
const R=6371008.8,D2R=Math.PI/180;
GEO.xy=(lon,lat,c)=>[lon*D2R*R*c,lat*D2R*R];
GEO.dist=(a,b)=>{const c=Math.cos((a[1]+b[1])/2*D2R);const dx=(b[0]-a[0])*D2R*R*c,dy=(b[1]-a[1])*D2R*R;return Math.hypot(dx,dy)};
/* projection d'un point sur une polyligne : {d (m), s (m depuis le début)} */
GEO.proj=(pc,cum,lon,lat)=>{const c=Math.cos(lat*D2R),P=GEO.xy(lon,lat,c);let best={d:1e12,s:0};
 for(let i=0;i<pc.length-1;i++){const A=GEO.xy(pc[i][0],pc[i][1],c),B=GEO.xy(pc[i+1][0],pc[i+1][1],c);const vx=B[0]-A[0],vy=B[1]-A[1],L2=vx*vx+vy*vy;let u=L2?((P[0]-A[0])*vx+(P[1]-A[1])*vy)/L2:0;u=Math.max(0,Math.min(1,u));const d=Math.hypot(A[0]+u*vx-P[0],A[1]+u*vy-P[1]);if(d<best.d)best={d,s:cum[i]+u*(cum[i+1]-cum[i])}}return best};
GEO.at=(pc,cum,s)=>{let i=0;while(i<cum.length-2&&cum[i+1]<s)i++;const u=cum[i+1]>cum[i]?(s-cum[i])/(cum[i+1]-cum[i]):0;return[pc[i][0]+u*(pc[i+1][0]-pc[i][0]),pc[i][1]+u*(pc[i+1][1]-pc[i][1])]};
/* interpolation dans un calage [[s,pk],...] trié par s */
GEO.interp=(cal,s)=>{if(cal.length<2)return null;let i=0;while(i<cal.length-2&&cal[i+1][0]<s)i++;const a=cal[i],b=cal[i+1];return a[1]+(s-a[0])*(b[1]-a[1])/(b[0]-a[0]||1)};
GEO.inv=(cal,pk)=>{for(let i=0;i<cal.length-1;i++){const a=cal[i],b=cal[i+1];if((pk-a[1])*(pk-b[1])<=0&&a[1]!==b[1])return a[0]+(pk-a[1])*(b[0]-a[0])/(b[1]-a[1])}return null};

/* ---------- construction d'une ligne calée ---------- */
/* pieces: [{c,cum,cal,anch:[{n,pk,s}]}] ; les gares de la base (coordonnées projetées sur la ligne) servent de points de calage */
GEO.build=(lignes,gares,cl,rg)=>{const pieces=[];const G=gares.filter(g=>g.cl===cl&&(!rg||g.rg===rg));
 for(const l of lignes.filter(l=>l.cl===cl&&(!rg||l.rg===rg)))for(const pc of l.parts){
  const cum=[0];for(let i=1;i<pc.length;i++)cum.push(cum[i-1]+GEO.dist(pc[i-1],pc[i]));const Lm=cum[cum.length-1];if(Lm<20)continue;
  const anch=[];for(const g of G){const p=GEO.proj(pc,cum,g.lon,g.lat);if(p.d<=60)anch.push({n:g.n,pk:g.pk,s:p.s,d:p.d})}
  anch.sort((a,b)=>a.s-b.s);
  /* sens du kilométrage */
  let dir=0;if(anch.length>=2){const a=anch[0],b=anch[anch.length-1];dir=Math.sign(b.pk-a.pk)}
  let cal=anch.map(a=>[a.s,a.pk]);
  if(l.pkd!=null&&l.pkf!=null&&l.parts.length===1){let e0=[0,l.pkd],e1=[Lm,l.pkf];if(dir&&Math.sign(l.pkf-l.pkd)!==dir){e0=[0,l.pkf];e1=[Lm,l.pkd]}
   if(!dir)dir=Math.sign(e1[1]-e0[1])||1;cal=[e0,...cal,e1]}
  else if(cal.length>=1){const d=dir||1;cal=[[0,cal[0][1]-d*cal[0][0]/1000],...cal,[Lm,cal[cal.length-1][1]+d*(Lm-cal[cal.length-1][0])/1000]]}
  /* garder un calage monotone (on retire les points incohérents) */
  const mono=[];for(const p of cal){if(mono.length&&(p[0]-mono[mono.length-1][0]<1||Math.sign(p[1]-mono[mono.length-1][1])!==dir&&p[1]!==mono[mono.length-1][1]))continue;mono.push(p)}
  if(mono.length<2)continue;
  pieces.push({c:pc.map(q=>[+(+q[0]).toFixed(6),+(+q[1]).toFixed(6)]),cum,cal:mono,anch,dir})}
 return{cl,rg,lib:(lignes.find(l=>l.cl===cl)||{}).lib||"",pieces}};

/* PK d'une coordonnée sur une ligne calée : liste des candidats triés par distance */
GEO.locate=(line,lon,lat)=>{const out=[];for(const p of line.pieces){const pr=GEO.proj(p.c,p.cum,lon,lat);const pk=GEO.interp(p.cal,pr.s);if(pk!=null)out.push({d:pr.d,pk,piece:p})}return out.sort((a,b)=>a.d-b.d)};
GEO.point=(line,pk)=>{for(const p of line.pieces){const s=GEO.inv(p.cal,pk);if(s!=null)return GEO.at(p.c,p.cum,s)}return null};

/* contrôle « une gare retirée » : PK recalculé à partir des autres points de calage */
GEO.loo=(line,name)=>{for(const p of line.pieces){const i=p.anch.findIndex(a=>a.n===name);if(i<0)continue;const a=p.anch[i];const cal=p.cal.filter(c=>Math.abs(c[0]-a.s)>0.5);const pk=GEO.interp(cal,a.s);return pk}return null};

/* identification de la ligne de chaque tronçon de la fiche, par les noms et PK des gares */
GEO.match=(rows,gares)=>{const idx={};for(const g of gares)(idx[g.k]=idx[g.k]||[]).push(g);const res={};
 const find=k=>{if(idx[k])return idx[k];if(k.length<4)return[];const o=[];for(const kk in idx)if(kk.startsWith(k+" ")||k.startsWith(kk+" "))o.push(...idx[kk]);return o};
 for(const r of rows){/* un point de la fiche ne vaut la gare que s'il s'agit de la gare elle-même (nom de gare, ou « BV » sous le nom de la gare) */
  if(r.sub&&!/^\|?\s*BV\b/.test(r.name))continue;const nm=r.sub&&r.ctx?r.ctx:r.name;const k=GEO.norm(nm);if(!k)continue;const c=find(k).filter(g=>Math.abs(g.pk-r.pk)<=3);if(!c.length)continue;const S=(res[r.sec]=res[r.sec]||{});for(const g of c){const key=g.cl+"/"+g.rg;(S[key]=S[key]||[]).push({row:r,g})}}
 const out={};for(const sec in res){const ranked=Object.entries(res[sec]).map(([key,m])=>{const seen=new Set();m=m.filter(x=>{const u=x.row.name+"|"+x.row.pk;if(seen.has(u))return false;seen.add(u);return true});return{key,m,score:m.length-m.reduce((a,x)=>a+Math.abs(x.g.pk-x.row.pk),0)/10}}).sort((a,b)=>b.score-a.score);out[sec]=ranked}return out};

if(typeof module!=="undefined")module.exports=GEO;
