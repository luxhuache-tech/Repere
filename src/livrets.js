/* ---------- livrets de ligne : PDF importés sur l'appareil, jamais envoyés ni publiés ---------- */
const LIV={idx:null,cur:null,doc:null,zoom:1,busy:false,rend:0};
async function livRead(buf,name){const pdf=await pdfLib().getDocument({data:new Uint8Array(buf.slice(0)),isOffscreenCanvasSupported:false}).promise;
 let all="",p1="";for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p),W=pg.view[2],H=pg.view[3],tc=await pg.getTextContent();
  /* espace seulement s'il y a un vrai blanc entre deux morceaux de texte (sinon « NOISY - LE - SEC ») */
  const L=group(tc.items.filter(i=>i.str.length).map(i=>({s:i.str,f:i.transform[4]/W,x:i.transform[4],w:i.width||0,y:H-i.transform[5]}))).map(l=>{let t="",e=null;for(const i of l){if(e!=null&&i.x-e>1.2&&!/\s$/.test(t))t+=" ";t+=i.s;e=i.x+i.w}return t.replace(/\s+/g," ").trim()}).filter(Boolean);
  const t=L.join("\n");all+=t+"\n";if(p<=2)p1+=t+"\n"}
 const cm=/CTF\s*-\s*LILI\s*-\s*[A-Z]+\s*-\s*\d+/.exec(p1),fm=/CTF-LILI-[A-Z]+-\d+/.exec(name);
 let code=cm?cm[0].replace(/\s+/g,""):fm?fm[0]:name.replace(/\.pdf$/i,"");if(cm&&fm&&fm[0].startsWith(code))code=fm[0];
 else if(cm){const m2=/^\s*(\d+)/.exec(p1.slice(cm.index+cm[0].length));if(m2&&(code+m2[1]).length<=22&&/\d$/.test(code)&&p1.slice(cm.index+cm[0].length).startsWith(" "+m2[1]))code+=m2[1]}
 let title="";for(const ln of (cm?p1.slice(0,cm.index):"").split("\n").map(x=>x.trim()).filter(Boolean))title+=title.endsWith("-")?ln:(title?" ":"")+ln;
 title=title.replace(/\s+/g," ").replace(/^\d+\s*[–-]\s*/,"").trim()||name.replace(/\.pdf$/i,"");
 const ver=/Version\s+(\d+)\s+du\s+([\d-]+)/.exec(p1),app=/Applicable\s+à\s+partir\s+du\s+([\d-]+)/.exec(p1);
 const w=[...new Set(GEO.norm(all).split(" ").filter(x=>x.length>=4&&!/^\d+$/.test(x)))];
 let em,kms;try{em=await emRead(pdf,pdfLib());kms=await emKmSet(pdf)}catch(e){em=[];kms=[]}
 let decl;if(DECL_ON)try{decl=await readDecl(pdf,pdfLib())}catch(e){decl=[]}
 return{decl,em,kms,emv:EM_VER,id:code,code,num:code.split("-").pop(),title,version:ver?ver[1]:"",du:ver?ver[2]:"",app:app?app[1]:"",pages:pdf.numPages,w,tn:GEO.norm(title)}}
async function livImport(files){if(LIV.busy)return;LIV.busy=true;const M=$("#livMsg");const idx=(LIV.idx||[]).slice();let ok=0,bad=[];
 try{for(let i=0;i<files.length;i++){const f=files[i];if(M)M.textContent="Lecture des livrets ("+(i+1)+" / "+files.length+")…";
   try{const buf=await f.arrayBuffer(),x=await livRead(buf,f.name);await idbSet("liv:"+x.id,buf);const k=idx.findIndex(y=>y.id===x.id);if(k>=0)idx[k]=x;else idx.push(x);ok++}
   catch(e){bad.push(f.name)}}
  LIV.idx=idx;dcCache=null;profD=null;lastRow=-1;await idbSet("livIdx",{idx,date:new Date().toISOString().slice(0,10)});
  LIV.msg=(ok?ok+" livret"+(ok>1?"s":"")+" enregistré"+(ok>1?"s":"")+" sur l’iPad.":"")+(bad.length?" Illisible"+(bad.length>1?"s":"")+" : "+bad.join(", ")+".":"")}
 finally{LIV.busy=false;emSecCache=null;emSelFill();renderLiv()}}
/* livrets concernés : noms des points de la fiche retrouvés dans le livret */
const livTok=n=>GEO.norm(n).split(" ").filter(w=>w.length>=4&&!/^\d+$/.test(w)&&!["GARE","POSTE","ACCES","SIGNAL","RACCORDEMENT","CARRE","BIF"].includes(w));
function livScore(x,names){const W=x._w||(x._w=new Set(x.w)),TN=" "+x.tn+" ";let s=0;
 for(const n of names){const t=livTok(n);if(!t.length)continue;const hit=t.filter(w=>W.has(w)).length/t.length;if(hit>=.99)s+=1+(t.some(w=>TN.includes(" "+w+" "))?1:0)}return s}
function livForFiche(){if(!LIV.idx||!rows.length)return[];const names=[...new Set(rows.map(stopName))];
 return LIV.idx.map(x=>({x,s:livScore(x,names)})).filter(o=>o.s>=3).sort((a,b)=>b.s-a.s)}
function livHere(){if(!LIV.idx||!rows.length)return null;const i=Math.min(rows.length-1,Math.floor(s)),cur=Dc[i];
 const names=[...new Set(rows.filter((r,j)=>Dc[j]>=cur-3000&&Dc[j]<=cur+12000).map(stopName))];if(!names.length)return null;
 const b=LIV.idx.map(x=>({x,s:livScore(x,names)})).sort((a,b)=>b.s-a.s)[0];return b&&b.s>=2?b.x:null}
/* titre court : les deux premières extrémités */
function livShort(x){const t=x.title,p=t.split(" / ");if(p.length>1){const b=p[1].split(" ")[0];return(p[0]+" / "+b).replace(/\s+/g," ")}const m=t.length>42?t.slice(0,42).replace(/\s+\S*$/,"")+"…":t;return m}
let livHereId=null;
function livTick(){if(!LIV.idx||$("#side").classList.contains("hide")||sideTab!=="liv")return;const h=livHere(),id=h?h.id:null;if(id!==livHereId){livHereId=id;if(!LIV.cur)renderLiv();else livHint()}}
function livHint(){const E=$("#livHint");if(!E)return;const h=LIV.idx&&livHere();E.innerHTML=h&&(!LIV.cur||LIV.cur.id!==h.id)?'Livret conseillé ici : <button class="lnk" data-liv="'+h.id+'">'+esc(h.num+" · "+livShort(h))+"</button>":"";E.querySelectorAll("button[data-liv]").forEach(b=>b.onclick=()=>livOpen(b.dataset.liv))}
function livCard(x,tag){return'<button class="lcardb" data-liv="'+x.id+'"><span class="ln">'+esc(x.num)+'</span><span class="lt">'+esc(livShort(x))+(livShort(x)!==x.title?'<span class="lf">'+esc(x.title)+"</span>":"")+'<span class="lm">Version '+esc(x.version)+(x.app?", applicable depuis le "+esc(x.app.replace(/-/g,"/")):"")+" · "+x.pages+" pages"+(tag?" · "+tag:"")+"</span></span></button>"}
function renderLiv(){const B=$("#livv");if(!B)return;$("#livBack").classList.toggle("hide",!LIV.cur);$("#livZ").classList.toggle("hide",!LIV.cur);
 const pick='<label class="btn pri livadd">'+(LIV.idx&&LIV.idx.length?"Ajouter ou mettre à jour des livrets":"Importer les livrets (PDF)")+'<input type="file" id="livFile" accept="application/pdf" multiple class="hide"></label>';
 if(!LIV.idx||!LIV.idx.length){B.innerHTML='<div class="livlock"><p>Importe tes livrets de ligne en PDF, plusieurs à la fois si tu veux. Ils restent sur cet iPad : rien n’est envoyé ni publié.</p>'+pick+'<p class="small" id="livMsg">'+esc(LIV.msg||"")+"</p></div>";
  $("#livFile").onchange=e=>{if(e.target.files.length)livImport([...e.target.files])};$("#livT").textContent="Livrets de ligne";return}
 if(LIV.cur){livHint();return}
 $("#livT").textContent="Livrets de ligne";const F=livForFiche(),h=livHere(),fid=new Set(F.map(o=>o.x.id));
 let html=LIV.msg?'<p class="livup">'+esc(LIV.msg)+"</p>":"";LIV.msg="";
 if(h)html+='<h3>Conseillé à ta position</h3>'+livCard(h);
 const fic=F.filter(o=>!h||o.x.id!==h.id);if(fic.length)html+="<h3>Concernés par ta fiche</h3>"+fic.map(o=>livCard(o.x)).join("");
 const rest=LIV.idx.filter(x=>!fid.has(x.id)&&(!h||x.id!==h.id)).sort((a,b)=>a.num.localeCompare(b.num));if(rest.length)html+="<h3>"+(F.length||h?"Autres livrets":"Tous les livrets")+"</h3>"+rest.map(x=>livCard(x)).join("");
 html+='<div class="livfoot">'+pick+'<p class="small muted" id="livMsg">Une version plus récente d’un livret remplace l’ancienne. <button class="lnk" id="livLock">Retirer tous les livrets de l’iPad</button></p></div>';
 B.innerHTML=html;B.querySelectorAll("button[data-liv]").forEach(b=>b.onclick=()=>livOpen(b.dataset.liv));
 $("#livFile").onchange=e=>{if(e.target.files.length)livImport([...e.target.files])};
 $("#livLock").onclick=async()=>{for(const x of LIV.idx)await idbSet("liv:"+x.id,null);await idbSet("livIdx",null);LIV.idx=null;dcCache=null;profD=null;lastRow=-1;LIV.cur=null;renderLiv()}}
async function livOpen(id){const x=LIV.idx.find(y=>y.id===id);if(!x)return;const B=$("#livv");B.innerHTML='<div class="empty">Ouverture…</div>';
 try{const buf=await idbGet("liv:"+id);if(!buf)throw new Error("livret absent de l’iPad : importe-le de nouveau");LIV.doc=await pdfLib().getDocument({data:new Uint8Array(buf.slice(0)),isOffscreenCanvasSupported:false}).promise;LIV.cur=x;LIV.zoom=1;
  $("#livT").textContent=x.num+" · "+livShort(x);store("livCur",id);await livRender(0)}
 catch(e){B.innerHTML='<div class="empty err">Impossible d’ouvrir ce livret : '+esc(e.message)+".</div>"}
 $("#livBack").classList.toggle("hide",!LIV.cur);$("#livZ").classList.toggle("hide",!LIV.cur)}
async function livRender(keep){if(!LIV.doc)return;const my=++LIV.rend,B=$("#livv");const frac=keep&&B.scrollHeight?B.scrollTop/B.scrollHeight:0;
 const W=B.clientWidth-16,dpr=Math.min(window.devicePixelRatio||1,2);B.innerHTML='<div id="livHint" class="livhint"></div>';livHint();
 for(let p=1;p<=LIV.doc.numPages;p++){const pg=await LIV.doc.getPage(p);if(my!==LIV.rend)return;const v0=pg.getViewport({scale:1}),sc=W/v0.width*LIV.zoom,vp=pg.getViewport({scale:sc*dpr});
  const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;c.style.width=vp.width/dpr+"px";c.style.height=vp.height/dpr+"px";B.appendChild(c);
  await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;if(p===1&&frac)B.scrollTop=frac*B.scrollHeight}}
let sideTab=store("sideTab")==="liv"?"liv":"etude";
function setSideTab(t){sideTab=t;store("sideTab",t);document.querySelectorAll("#sideTabs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.st===t));
 document.querySelectorAll(".etd").forEach(e=>e.classList.toggle("hide",t!=="etude"));document.querySelectorAll(".lvd").forEach(e=>e.classList.toggle("hide",t!=="liv"));
 if(t==="liv"){if(LIV.cur&&LIV.doc)livRender(true);else renderLiv()}else setTimeout(()=>renderStudy(),30)}
async function livInit(){try{const d=await idbGet("livIdx");if(d&&d.idx){LIV.idx=d.idx;const c=store("livCur");if(c&&sideTab==="liv"&&!$("#side").classList.contains("hide")&&LIV.idx.some(x=>x.id===c))livOpen(c)}}catch(e){}
 if(sideTab==="liv")renderLiv();setInterval(livTick,3000);setTimeout(declBackfill,1500);setTimeout(emBackfill,2500);emSelFill()}
/* livrets importés avant la lecture des restrictions : on les relit une fois, sur l'iPad */
async function emBackfill(){if(!LIV.idx)return;let ch=false;for(const x of LIV.idx){if(x.emv===EM_VER)continue;try{const buf=await idbGet("liv:"+x.id);if(!buf)continue;const lib=pdfLib();const pdf=await lib.getDocument({data:new Uint8Array(buf.slice(0)),isOffscreenCanvasSupported:false}).promise;x.em=await emRead(pdf,lib);x.kms=await emKmSet(pdf);x.emv=EM_VER;ch=true}catch(e){x.em=[];x.emv=EM_VER;ch=true}}
 if(ch){await idbSet("livIdx",{idx:LIV.idx,date:new Date().toISOString().slice(0,10)});emSecCache=null;lastRow=-1;emSelFill()}}
