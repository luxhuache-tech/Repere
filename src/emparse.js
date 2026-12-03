/* ---------- restrictions des engins moteurs, lues directement dans les livrets (rubrique 3.2) ----------
   Lecture du tableau « Série | Restrictions / Commentaires » à partir des filets du tableau (traits du PDF),
   pour toutes les séries d'engins. Rien n'est envoyé : tout se fait sur l'iPad au moment de l'import du livret. */
const EM_VER=2;
/* traits horizontaux / verticaux d'une page (rectangles fins), en coordonnées PDF */
async function emRules(pg,lib){const ol=await pg.getOperatorList(),O=lib.OPS,H=[],V=[];let M=[1,0,0,1,0,0];const st=[];
 const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const P=(x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
 for(let i=0;i<ol.fnArray.length;i++){const f=ol.fnArray[i],a=ol.argsArray[i];
  if(f===O.save)st.push(M);else if(f===O.restore)M=st.pop()||[1,0,0,1,0,0];else if(f===O.transform)M=mul(M,a);
  else if(f===O.constructPath){const ops=a[0],c=a[1];let k=0,cp=null;for(const op of ops){
    if(op===O.rectangle){const p=P(c[k],c[k+1]),q=P(c[k]+c[k+2],c[k+1]+c[k+3]);k+=4;
     const x0=Math.min(p[0],q[0]),x1=Math.max(p[0],q[0]),y0=Math.min(p[1],q[1]),y1=Math.max(p[1],q[1]);
     if(y1-y0<2.5&&x1-x0>20)H.push({y:(y0+y1)/2,x0,x1});else if(x1-x0<2.5&&y1-y0>4)V.push({x:(x0+x1)/2,y0,y1})}
    else if(op===O.moveTo){cp=P(c[k],c[k+1]);k+=2}
    else if(op===O.lineTo){const q=P(c[k],c[k+1]);k+=2;if(cp){const dx=Math.abs(q[0]-cp[0]),dy=Math.abs(q[1]-cp[1]);
      if(dy<1.5&&dx>20)H.push({y:(q[1]+cp[1])/2,x0:Math.min(q[0],cp[0]),x1:Math.max(q[0],cp[0])});else if(dx<1.5&&dy>4)V.push({x:(q[0]+cp[0])/2,y0:Math.min(q[1],cp[1]),y1:Math.max(q[1],cp[1])})}cp=q}else if(op===O.curveTo){k+=6}else if(op===O.curveTo2||op===O.curveTo3){k+=4}}}}
 return{H,V}}
/* lignes de texte d'une zone, de haut en bas */
function emLines(items){const L=[];for(const it of items.slice().sort((a,b)=>b.y-a.y||a.x-b.x)){const l=L.find(l=>Math.abs(l.y-it.y)<3);if(l)l.it.push(it);else L.push({y:it.y,it:[it]})}
 return L.sort((a,b)=>b.y-a.y).map(l=>{l.it.sort((a,b)=>a.x-b.x);let t="",e=null;for(const i of l.it){if(e!=null&&i.x-e>1.2&&!/\s$/.test(t))t+=" ";t+=i.s;e=i.x+i.w}return{y:l.y,x:l.it[0].x,t:t.replace(/\s+/g," ").trim()}}).filter(l=>l.t)}
/* découpe le tableau en cellules (série, texte) */
async function emCells(pdf,lib){const cells=[];let on=false,done=false;
 for(let p=1;p<=pdf.numPages&&!done;p++){const pg=await pdf.getPage(p),tc=await pg.getTextContent();
  const items=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width||0}));
  const txt=emLines(items).map(l=>l.t).join("\n");
  if(!on){if(txt.split("\n").some(l=>/3\.2\.?\s*Compatibilit[ée] des engins moteurs/i.test(l)&&!/\.{4}/.test(l)))on=true;else continue}
  else if(!/Restrictions\s*\/\s*Commentaires/i.test(txt))break;
  if(txt.split("\n").some(l=>/3\.3\.?\s*Conditions particuli/i.test(l)&&!/\.{4}/.test(l)))done=true;
  const hd=items.filter(i=>/Restrictions/.test(i.s));if(!hd.length)continue;
  const R=await emRules(pg,lib);
  /* colonnes : trait vertical juste à gauche de l'en-tête « Restrictions » */
  const hx=Math.min(...hd.map(i=>i.x)),xs=[...new Set(R.V.map(v=>Math.round(v.x)))].sort((a,b)=>a-b);
  const split=xs.filter(x=>x<hx-1).pop();if(split==null)continue;const left=Math.min(...R.H.filter(h=>h.x1>split-3&&h.x0<split-10).map(h=>h.x0),split-60);
  const right=xs.find(x=>x>hx+20)??1e4;
  const HL=R.H.filter(h=>h.x0<split-10&&h.x1>split-3),HR=R.H.filter(h=>h.x0<split+10&&h.x1>split+50);
  const ys0=[...new Set(HL.filter(h=>HR.some(r=>Math.abs(r.y-h.y)<2)).map(h=>Math.round(h.y)))].sort((a,b)=>b-a),ys=[];for(const y of ys0)if(!ys.length||ys[ys.length-1]-y>4)ys.push(y);
  const cut=done?Math.max(...items.filter(i=>/^\s*3\.3\.?/.test(i.s)||/Conditions particuli/.test(i.s)).map(i=>i.y),-1e4):-1e4;
  for(let k=0;k+1<ys.length;k++){const top=ys[k],bot=ys[k+1];if(bot<cut)break;
   const In=items.filter(i=>i.y<top-1&&i.y>bot+1&&i.x>=left-2&&i.x<right);
   const S=emLines(In.filter(i=>i.x<split-1)).map(l=>l.t),T=emLines(In.filter(i=>i.x>=split-1));
   const ser=S.join(" ").trim();if(!ser||/^S[ée]rie$/i.test(ser)||/^Engins moteurs/i.test(ser))continue;
   cells.push({ser,lines:T})}}
 return cells}
/* noms de séries d'une cellule */
function emTokens(s){const out=[];s=s.replace(/EUDODUAL/gi,"EURODUAL");
 const re=/\b(BR\s?188|TRAXX\s?MS3|EURO\s?DUAL|EURO\s?\d{4}|E\s?4000|CLASS\s?66|DE-?18|Y\s?\d{4}|\d{3,5}(?:\s?-\s?(?:MIDI|\d{3}))?)\b/gi;let m;
 while((m=re.exec(s))){let t=m[1].toUpperCase().replace(/\s+/g,"").replace(/^EURO(?=\d)/,"EURO ");if(/^E4000$/.test(t))t="E4000";if(t==="EURODUAL")t="EURODUAL";if(t==="TRAXXMS3"||/^\d{3}$/.test(t)&&t!=="400")continue;if(t==="DE-18"||t==="DE18")continue;out.push(t.replace("-MIDI"," MIDI"))}
 return[...new Set(out)]}
const emKm=s=>{s=s.replace(/\s/g,"");let m=/^(\d+)\+(\d{1,3})$/.exec(s);if(m)return+m[1]+ +m[2].padEnd(3,"0")/1000;return+s.replace(",",".")};
const EM_KM=/(?:km|pk)\.?\s*(\d{1,3}(?:[.,]\d{1,3}|\s?\+\s?\d{3})?)/gi;
/* texte d'une cellule → restrictions */
function emParse(lines){const items=[],notes=[];const st=[];let cur=null;
 const SP=/(?:VL|Vmax)\s*=?\s*(?:\d{2,3}|MA|ME)/i;
 for(const l of lines){const t=l.t;if(/^(•|o\s|▪|-\s|\uf0b7|\uf0a7|\uf02d|\u2022)/.test(t)||/^(INTERDIT|Interdiction|Restrictions?\s*:|Sans restriction)/i.test(t)||!cur||/:\s*$/.test(cur.t)||/\.\s*$/.test(cur.t)&&/^[A-ZÉÀ0-9]/.test(t)||SP.test(t)&&SP.test(cur.t)||/^du\s+(?:km|pk)/i.test(t)&&SP.test(cur.t)||/:\s*$/.test(t)&&/^[A-ZÉÀ]/.test(t)&&!/[-–]\s*$/.test(cur.t)){cur={t};st.push(cur)}else cur.t+=" "+t}
 let mode="",rng=null,voie=null;const anyKm=st.some(o=>/(?:km|pk)\.?\s*\d/i.test(o.t))||st.filter(o=>SP.test(o.t)).length>1;
 for(const o of st){let t=o.t.replace(/^[•▪]\s*|^o\s+|^-\s+/,"").trim();
  if(/^Sans restriction/i.test(t))continue;
  const h=/^(INTERDIT|Interdiction|Restrictions?)\s*(?::\s*(.*))?$/i.exec(t);if(h){mode=/^Interd/i.test(h[1])?"I":"R";rng=null;voie=null;t=(h[2]||"").trim();if(!t)continue}
  let kms=[...t.matchAll(EM_KM)].map(m=>emKm(m[1])).filter(x=>x>=0&&x<2000);
  if(!/\bdu\s+(?:km|pk)/i.test(t)&&/\baux?\s+(?:km|pk)/i.test(t)){const L=[...t.matchAll(/\b(\d{1,3}(?:[.,]\d{3}|\+\d{3}))\b/g)].map(m=>emKm(m[1]));if(L.length>1)kms=L}
  const sp=/(?:VL|Vmax)\s*=?\s*(\d{2,3})\s*km\s*\/?\s*[hk]/i.exec(t),ma=/(?:VL|Vmax)\s*=?\s*((?:MA|ME)\s?\d{2,3})/i.exec(t);
  const vq=/\bsur\s+(?:les?\s+)?(?:voies?\b|V\s?\d|EV\d|MG\b|\dV\b)|autres voies|voie\s+(?:de jonction|[A-Z0-9]+)/i.exec(t);
  if(mode==="I"){notes.push("Interdit : "+t);continue}
  if(!sp&&!ma){/* en-tête de contexte : « Du km A au km B : », « Voie 2 : », « Ligne … : » */
   if(kms.length>=2)rng=[Math.min(...kms),Math.max(...kms)];else rng=null;
   if(/^(?:Voies?\b|V\d|EV\d|MG\b|\dV\b)/i.test(t)&&/:\s*$/.test(t))voie=t.replace(/\s*:\s*$/,"");else if(kms.length<2)voie=null;
   if(t&&!/:\s*$/.test(t)&&!(kms.length>=2&&t.length<60)&&!voie)notes.push(t);continue}
  if(kms.length>=2&&/\baux?\s+(?:km|pk)/i.test(t)&&!/\bdu\s+(?:km|pk)|\(km/i.test(t)){for(const x of kms)items.push({a:+(x-.05).toFixed(3),b:+(x+.05).toFixed(3),v:null,voie:"selon type",txt:t.length<90?t:"Vmax "+(ma?ma[1]:"")+" au km "+x});continue}
  let a=null,b=null;if(kms.length>=2){a=Math.min(...kms);b=Math.max(...kms)}else if(kms.length===1){a=kms[0]-.05;b=kms[0]+.05}else if(rng){[a,b]=rng}
  const vv=vq?t.slice(vq.index).replace(/^sur\s+(?:les?\s+)?/i,"").replace(/\s*du\s+(?:km|pk).*$/i,"").replace(/[,.]\s*$/,"").slice(0,40):voie;
  const txt=(sp?"VL "+sp[1]:"Vmax "+ma[1].replace(/\s/g,""))+(vv?" ("+vv+")":"")+(/si HLP/i.test(t)?" si HLP":"");
  if(a==null&&sp&&!vv&&!vq&&!anyKm&&!/si HLP|UM mixtes|raccordement|\bsur\s+l/i.test(t)){items.push({a:-1,b:1e5,v:+sp[1],voie:null,txt:"VL "+sp[1]+" (toute la ligne)"});continue}
  if(a==null||/si HLP|UM mixtes/i.test(t)){notes.push((voie&&!vq?voie+" : ":"")+t);continue}
  /* plusieurs vitesses par voie dans un même énoncé : alerte, avec le texte complet */
  /* « V1 et V2 » / « voies 1 et 2 » : les deux voies principales, on l'applique à la limite */
  const both=vv&&/^(?:les\s+)?(?:voies?\s*)?V?1\s*(?:et|-|\/)\s*V?2$/i.test(vv.trim());
  if(both&&sp){items.push({a:+a.toFixed(3),b:+b.toFixed(3),v:+sp[1],voie:null,txt:"VL "+sp[1]+" (V1 et V2)"});continue}
  items.push({a:+a.toFixed(3),b:+b.toFixed(3),v:sp&&!vv?+sp[1]:null,voie:vv||(sp?null:"selon type"),txt:sp&&!vv?txt:t.length<=160?t:t.slice(0,157)+"…"})}
 return{items,notes}}
/* un livret → {groupes:[{tok:[séries], items, notes}]} */
async function emRead(pdf,lib){const cells=await emCells(pdf,lib),G=[];
 for(const c of cells){const tok=emTokens(c.ser);if(!tok.length)continue;const r=emParse(c.lines);
  let g=G.find(g=>g.tok.some(x=>tok.includes(x)));if(!g){g={tok:[],items:[],notes:[]};G.push(g)}
  for(const x of tok)if(!g.tok.includes(x))g.tok.push(x);for(const it of r.items)if(!g.items.some(y=>y.a===it.a&&y.b===it.b&&y.txt===it.txt))g.items.push(it);for(const n of r.notes)if(!g.notes.includes(n))g.notes.push(n)}
 return G}
/* tous les PK cités dans le livret (au 0,1 km), pour savoir sur quels tronçons de la fiche il s'applique */
async function emKmSet(pdf){const S=new Set();for(let p=1;p<=pdf.numPages;p++){const tc=await (await pdf.getPage(p)).getTextContent();const t=tc.items.map(i=>i.str).join(" ");
 for(const m of t.matchAll(/\b(\d{1,3})\s?[.,+]\s?(\d{3})\b/g))S.add(Math.round((+m[1]+ +m[2]/1000)*10))}return[...S]}
if(typeof module!=="undefined")module.exports={emRead,emParse,emTokens,emCells};
