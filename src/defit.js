/* ---------- lecture des LTV dans la fiche DEFIT ----------
   Les PK des panneaux sont du texte ; la vitesse est une image de panneau.
   Chaque image de panneau est reconnue par son empreinte : la première fois, le conducteur
   saisit la vitesse, ensuite l'appli la retrouve seule (et la montre toujours pour contrôle). */
const DEFIT={};
DEFIT.hash=img=>{const d=img.data;let h=2166136261>>>0;const st=Math.max(1,Math.floor(d.length/4096));for(let i=0;i<d.length;i+=st){h^=d[i];h=Math.imul(h,16777619)>>>0}return img.width+"x"+img.height+"-"+h.toString(16)};
DEFIT.toUrl=img=>{try{if(typeof document==="undefined")return null;const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const x=c.getContext("2d"),o=x.createImageData(img.width,img.height),d=img.data,n=img.width*img.height;
 if(img.kind===3)o.data.set(d.subarray?d.subarray(0,n*4):d.slice(0,n*4));else if(img.kind===2)for(let i=0;i<n;i++){o.data[4*i]=d[3*i];o.data[4*i+1]=d[3*i+1];o.data[4*i+2]=d[3*i+2];o.data[4*i+3]=255}
 else if(img.kind===1){const rb=Math.ceil(img.width/8);for(let y=0;y<img.height;y++)for(let xx=0;xx<img.width;xx++){const b=(d[y*rb+(xx>>3)]>>(7-(xx&7)))&1,v=b?255:0,k=4*(y*img.width+xx);o.data[k]=o.data[k+1]=o.data[k+2]=v;o.data[k+3]=255}}else return null;
 x.putImageData(o,0,0);return c.toDataURL("image/png")}catch(e){return null}};
async function pageImages(pg){const out=[];try{const ops=await pg.getOperatorList(),O=pdfjsLib.OPS,U=pdfjsLib.Util,H=pg.view[3];let ctm=[1,0,0,1,0,0];const st=[];
 for(let i=0;i<ops.fnArray.length;i++){const fn=ops.fnArray[i],a=ops.argsArray[i];
  if(fn===O.save)st.push(ctm.slice());else if(fn===O.restore)ctm=st.pop()||ctm;else if(fn===O.transform)ctm=U.transform(ctm,a);
  else if(fn===O.paintImageXObject||fn===O.paintJpegXObject){const nm=a[0];const w=Math.hypot(ctm[0],ctm[1]),h=Math.hypot(ctm[2],ctm[3]);
   let img=null;try{const src=nm.startsWith("g_")?pg.commonObjs:pg.objs;img=await new Promise(res=>{try{src.get(nm,res)}catch(e){res(null)}})}catch(e){}
   out.push({x:ctm[4],y:H-ctm[5]-h,w,h,img})}}}catch(e){}return out}
/* lignes de texte d'une page DEFIT -> blocs */
DEFIT.blocks=(lines,W)=>{const B=[];let b=null;
 const hdr=/^(.+?)\s+-\s+\S+.*?\((\d+(?:,\d+)?)\)\s*>\s*(.+?)\s+-\s+\S+.*?\((\d+(?:,\d+)?)\)/;
 for(const l of lines){const t=l.map(i=>i.s).reduce((a,c,k,A)=>a+(k&&!(A[k-1].length>1&&/-$/.test(A[k-1]))?" ":"")+c,"").replace(/\s+/g," ").trim();const m=hdr.exec(t);
  if(m){b={from:m[1].trim(),pkFrom:+m[2].replace(",","."),to:m[3].trim(),pkTo:+m[4].replace(",","."),y0:l.y-12,y1:1e9,voie:"",ref:"",cs:false,pks:[],schema:"",lines:[t]};B.push(b);continue}
  if(!b)continue;if(/^Page \d+ sur/.test(t)||/^Itinéraire/.test(t)){b.y1=Math.min(b.y1,l.y-4);b=null;continue}
  b.lines.push(t);
  const v=/Voie\s*:\s*(.*?)(?:\s+\d{4}-[A-Z]+-\d+.*)?$/.exec(t);if(v&&!b.voie)b.voie=v[1].trim();
  const r=/(\d{4})-([A-Z]+)-(\d{5,})-(\d+)-[\d.]+/.exec(t);if(r&&!b.ref){b.ref=r[0];b.type=r[2];b.num=r[3]}
  if(/Contre-sens/i.test(t))b.cs=true;
  const sc=/N°\s*(\d{4}-[A-Z]+-\d+-\d+)/.exec(t);if(sc)b.schema=sc[1];
  if(l.every(i=>/^\d{1,3}\.\d{2,3}$/.test(i.s))&&l.length>=2)b.pks.push(...l.map(i=>({pk:+i.s,x:i.f*W})));
 }
 for(let k=0;k<B.length;k++){if(B[k+1]&&B[k].y1===1e9)B[k].y1=B[k+1].y0-2}
 return B};
/* vitesse donnée par le libellé d'un schéma (« LTV 100 – … ») */
DEFIT.schemaSpeed=(txts,num)=>{for(const t of txts){if(!t.includes(num))continue;const m=/LTV\s*(\d{2,3})\b/.exec(t.replace(/\s+/g," "));if(m)return +m[1]}return null};
/* lecture d'un schéma de LTV en annexe (texte vectoriel : vitesses des panneaux, PK, noms de voies).
   On garde les panneaux de la voie du train ; vitesse de la LTV = la plus basse ; dans le sens de marche,
   1er panneau = annonce (TIV à distance), 2e = exécution (début), dernier = fin. */
DEFIT.readSchema=async(pdf,num,track,inc,voie)=>{if(!num||!track)return null;const P=[],F=[];
 /* voies du train citées par l'avis (« V1B1 - V1 ») ; sinon toute voie de même numéro que la voie du train */
 const tok=new Set([...String(voie||"").matchAll(/\bV[0-9][A-Z0-9]*\b/g)].map(m=>m[0]));const mine=l=>tok.size?tok.has(l):l===track;
 const isTrack=s=>/^V[12][A-Z0-9]*$/.test(s),pkRe=/^\d{1,3},\d{1,3}$/;
 for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p),H=pg.view[3],tc=await pg.getTextContent();const txt=tc.items.map(i=>i.str).join(" ").replace(/\s+/g," ").replace(/ ?- ?/g,"-");
  if(!txt.replace(/[\s_]+/g,"").includes("SCH"+num))continue;
  const it=tc.items.filter(i=>i.str.trim()).map(i=>({s:i.str.trim(),x:i.transform[4]+(i.width||0)/2,y:H-i.transform[5]}));
  const yEnd=Math.min(...it.filter(i=>/^Schéma$|^Seule$/.test(i.s)).map(i=>i.y),1e9);const I=it.filter(i=>i.y<yEnd-2);
  const lab=I.filter(i=>isTrack(i.s)),spd=I.filter(i=>/^\d{2,3}$/.test(i.s)&&+i.s>=10&&+i.s<=160&&+i.s%10===0),pks=I.filter(i=>pkRe.test(i.s));
  /* une voie = la droite entre son étiquette de gauche et celle de droite (les voies ne sont pas toujours horizontales) */
  const G={};for(const l of lab)(G[l.s]=G[l.s]||[]).push(l);const TR=Object.entries(G).map(([s,L])=>{L.sort((a,b)=>a.x-b.x);const a=L[0],b=L[L.length-1];return{s,a,b}});
  const yAt=(t,x)=>t.b.x-t.a.x>150?t.a.y+(t.b.y-t.a.y)*(x-t.a.x)/(t.b.x-t.a.x):t.a.y;
  const near=o=>{let L=null,dl=1e9;for(const t of TR){const dy=Math.abs(yAt(t,o.x)-o.y);if(dy<dl){dl=dy;L=t}}return{L,dl}};
  const used=new Set();
  for(const s of spd){const {L,dl}=near(s);if(!L||dl>45)continue;
   let K=null,dk=1e9;for(const k of pks){const dx=Math.abs(k.x-s.x),dy=Math.abs(k.y-s.y);if(dy<60&&dx<70&&dx<dk){dk=dx;K=k}}
   if(K)used.add(K);if(K&&mine(L.s))P.push({v:+s.s,pk:+K.s.replace(",",".")})}
  /* PK sans panneau chiffré, du côté de la voie du train : tableau de reprise (fin de la LTV) */
  for(const k of pks){if(used.has(k))continue;const {L,dl}=near(k);if(L&&dl<80&&mine(L.s))F.push(+k.s.replace(",","."))}}
 if(!P.length)return null;const vmin=Math.min(...P.map(p=>p.v));const Q=[...new Map(P.filter(p=>p.v===vmin).map(p=>[p.pk,p])).values()].sort((a,b)=>inc?a.pk-b.pk:b.pk-a.pk);
 let R=Q.length>=3?{v:vmin,ann:Q[0].pk,deb:Q[1].pk,fin:Q[Q.length-1].pk}:Q.length===2?{v:vmin,ann:null,deb:Q[0].pk,fin:Q[1].pk}:{v:vmin,ann:null,deb:Q[0].pk,fin:null};
 const last=R.fin??R.deb,nx=F.filter(x=>inc?x>last&&x-last<=2.5:x<last&&last-x<=2.5).sort((a,b)=>inc?a-b:b-a)[0];if(nx!=null){R.fin=nx;R.rep=true}
 return R};
DEFIT.track=(voie,inc)=>{const T=[...String(voie||"").matchAll(/\bV\s?([12])\b/g)].map(m=>"V"+m[1]);const u=[...new Set(T)];return u.length===1?u[0]:inc?"V1":"V2"};
async function readDefit(pdf,pages,schemaTxt){
 const lib=(()=>{try{return JSON.parse(store("panelLib")||"{}")}catch(e){return{}}})();const out=[];
 for(const p of pages){const pg=await pdf.getPage(p),W=pg.view[2],H=pg.view[3],tc=await pg.getTextContent();
  const lines=group(tc.items.filter(i=>i.str.trim()).map(i=>({s:i.str.trim(),f:i.transform[4]/W,y:H-i.transform[5]})));
  const B=DEFIT.blocks(lines,W).filter(b=>b.type==="LTV");if(!B.length)continue;
  const imgs=await pageImages(pg);
  for(const b of B){const y1=b.y1===1e9?H:b.y1;
   /* panneaux : images à peu près carrées dans le bloc, alignées au-dessus des PK */
   const pan=imgs.filter(m=>m.y>b.y0&&m.y+m.h<y1+2&&m.w>12&&m.w<90&&m.h/m.w>.8&&m.h/m.w<1.6).sort((a,c)=>a.x-c.x);
   const pk=b.pks.slice().sort((a,c)=>a.x-c.x);
   let ann=null,deb=null,fin=null;if(pk.length>=3)[ann,deb,fin]=pk.map(x=>x.pk);else if(pk.length===2)[deb,fin]=pk.map(x=>x.pk);
   let pnl=null;if(pk.length>=2&&pan.length){const xd=pk[pk.length>=3?1:0].x;pnl=pan.reduce((a,c)=>Math.abs(c.x+c.w/2-xd)<Math.abs(a.x+a.w/2-xd)?c:a)}
   const key=pnl&&pnl.img&&pnl.img.data?DEFIT.hash(pnl.img):null;
   let v=null,src="";if(key&&lib[key]){v=lib[key];src="panneau reconnu"}
   if(v==null&&b.schema){const sv=DEFIT.schemaSpeed(schemaTxt,b.num);if(sv){v=sv;src="libellé du schéma"}}
   const inc=b.pkTo>=b.pkFrom,track=DEFIT.track(b.voie,inc);
   if(b.schema&&(v==null||deb==null||fin==null)){try{const S=await DEFIT.readSchema(pdf,b.schema,track,inc,b.voie);if(S){if(v==null&&S.v){v=S.v;src="schéma"}if(deb==null&&S.deb!=null){deb=S.deb;fin=S.fin;ann=S.ann;src=src||"schéma"}}}catch(e){}}
   out.push({track,page:p,y0:b.y0,y1,from:b.from,to:b.to,pkFrom:b.pkFrom,pkTo:b.pkTo,voie:b.voie,ref:b.ref,cs:b.cs,ann,deb,fin,schema:b.schema,v,src,key,img:pnl&&pnl.img?DEFIT.toUrl(pnl.img):null})}}
 return out}
