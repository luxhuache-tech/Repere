/* ---------- du terrain au profil de la voie ----------
   Une voie ne suit pas le relief à 100 m près : elle enchaîne de longues sections de déclivité
   constante, raccordées en douceur. On part de l'altitude du terrain (bruitée par les remblais,
   tranchées et ponts), on en tire une pente sur 1 km, bornée à ±25 ‰, puis on regroupe en
   sections d'au moins 600 m. La déclivité mesurée SNCF Réseau reste prioritaire là où elle existe. */
const PENTE={WIN:5,MAXEST:25,TOL:2.5,MINSEG:0.6,NOISE:4};
/* T : échantillons d'un tronçon triés par PK {pk, z, o, cl, rg} ; D : déclivités SNCF ; grad(D,cl,rg,pk) */
function shapeSection(T,D,grad){const n=T.length;if(!n)return;
 /* 1. ouvrages et trous : interpolation linéaire */
 const bad=T.map(s=>s.z==null||!!s.o),zi=new Array(n).fill(null);
 for(let i=0;i<n;i++){if(!bad[i]){zi[i]=T[i].z;continue}let a=i-1;while(a>=0&&bad[a])a--;let b=i;while(b<n&&bad[b])b++;
  for(let k=i;k<b;k++)zi[k]=a>=0&&b<n?T[a].z+(T[b].z-T[a].z)*(T[k].pk-T[a].pk)/(T[b].pk-T[a].pk):a>=0?T[a].z:b<n?T[b].z:null;i=b-1}
 /* 2. médiane sur 700 m : enlève les pointes (remblai, tranchée) */
 const zm=zi.map((_,i)=>{const w=[];for(let k=Math.max(0,i-3);k<=Math.min(n-1,i+3);k++)if(zi[k]!=null)w.push(zi[k]);w.sort((a,b)=>a-b);return w.length?w[w.length>>1]:null});
 /* 3. pente par moindres carrés sur ±500 m, et dispersion autour de la droite */
 const ge=new Array(n).fill(null),nz=new Array(n).fill(0);
 for(let i=0;i<n;i++){let sx=0,sy=0,sxx=0,sxy=0,c=0;const P=[];
  for(let k=Math.max(0,i-PENTE.WIN);k<=Math.min(n-1,i+PENTE.WIN);k++){if(zm[k]==null||Math.abs(T[k].pk-T[i].pk)>PENTE.WIN*0.1+0.05)continue;const x=T[k].pk-T[i].pk,y=zm[k];sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;c++;P.push([x,y])}
  const den=c*sxx-sx*sx;if(c<4||den<=1e-9)continue;const sl=(c*sxy-sx*sy)/den,ic=(sy-sl*sx)/c;
  let e=0;for(const[x,y]of P)e+=(y-(ic+sl*x))**2;nz[i]=Math.sqrt(e/c);ge[i]=Math.max(-PENTE.MAXEST,Math.min(PENTE.MAXEST,sl))}
 /* 4. moyenne glissante sur 1 km, puis mesure SNCF prioritaire */
 const gs=ge.map((_,i)=>{let a=0,c=0;for(let k=Math.max(0,i-PENTE.WIN);k<=Math.min(n-1,i+PENTE.WIN);k++)if(ge[k]!=null){a+=ge[k];c++}return c?a/c:null});
 for(let i=0;i<n;i++){const s=T[i],m=grad?grad(D,s.cl,s.rg,s.pk):null;
  if(m!=null){s.g=m;s.src="S"}else if(gs[i]!=null){s.g=gs[i];s.src=nz[i]>PENTE.NOISE?"U":"I"}else{s.g=null;s.src=""}}
 /* 5. sections : valeurs voisines regroupées, sections estimées trop courtes fusionnées */
 const G=[],near=(i,j)=>Math.abs(T[j].pk-T[i].pk)<0.15;
 for(let i=0;i<n;i++){const s=T[i],g=G[G.length-1],est=s.src!=="S";
  if(g&&s.g!=null&&g.v!=null&&g.est===est&&near(g.e,i)&&(est?Math.abs(s.g-g.v)<=PENTE.TOL:Math.abs(s.g-g.v)<=0.35)){g.e=i;g.sum+=s.g;g.c++;g.v=g.sum/g.c;g.u+=s.src==="U"?1:0}
  else G.push({a:i,e:i,sum:s.g??0,c:s.g==null?0:1,v:s.g,est,u:s.src==="U"?1:0})}
 const len=g=>T[g.e].pk-T[g.a].pk+0.1,mer=x=>x&&x.est&&x.v!=null;
 for(;;){let k=-1,best=1e9;
  G.forEach((g,j)=>{if(!mer(g)||len(g)>=PENTE.MINSEG)return;const L=G[j-1],R=G[j+1];if(!(mer(L)&&near(L.e,g.a))&&!(mer(R)&&near(g.e,R.a)))return;if(len(g)<best){best=len(g);k=j}});
  if(k<0)break;const g=G[k],L=G[k-1],R=G[k+1],lo=mer(L)&&near(L.e,g.a),ro=mer(R)&&near(g.e,R.a);
  const t=lo&&ro?(Math.abs(L.v-g.v)<=Math.abs(R.v-g.v)?L:R):lo?L:R,j=G.indexOf(t);
  const m={a:Math.min(t.a,g.a),e:Math.max(t.e,g.e),sum:t.sum+g.sum,c:t.c+g.c,est:true,u:t.u+g.u};m.v=m.sum/m.c;G.splice(Math.min(k,j),2,m)}
 /* bout estimé trop court collé seulement à une section mesurée (souvent en bout de ligne, à une bifurcation) : il prend sa valeur */
 G.forEach((g,j)=>{if(!mer(g)||len(g)>=PENTE.MINSEG)return;const L=G[j-1],R=G[j+1],lS=L&&!L.est&&L.v!=null&&near(L.e,g.a),rS=R&&!R.est&&R.v!=null&&near(g.e,R.a);
  if(!lS&&!rS)return;if((mer(L)&&near(L.e,g.a))||(mer(R)&&near(g.e,R.a)))return;g.v=(lS?L:R).v;g.sum=g.v*g.c});
 /* 6. valeurs finales : arrondi au ‰ pour l'estimation, section incertaine si le terrain est trop bruité */
 for(const g of G){const unc=g.est&&g.u>(g.e-g.a+1)/2;for(let i=g.a;i<=g.e;i++){const s=T[i];if(g.v==null){s.g=null;continue}
  s.g=g.est?Math.round(g.v):Math.round(g.v*10)/10;s.src=g.est?(unc?"U":"I"):"S";s.b=i===g.a&&(g.est?len(g)>=PENTE.MINSEG:true)?1:0}}
 /* 7. altitude de la voie : intégration des pentes, recalée sur la tendance du terrain */
 let z0=zm.find(v=>v!=null);if(z0==null)return;const zr=[z0];for(let i=1;i<n;i++){const dk=T[i].pk-T[i-1].pk,g=T[i-1].g??0;zr.push(zr[i-1]+g*dk)}
 const dr=zr.map((v,i)=>zm[i]==null?0:zm[i]-v),off=dr.map((_,i)=>{let a=0,c=0;for(let k=Math.max(0,i-25);k<=Math.min(n-1,i+25);k++){a+=dr[k];c++}return a/c});
 /* là où la déclivité SNCF est connue, la courbe en découle seule : un seul recalage d'altitude pour toute la section mesurée */
 for(let i=0;i<n;){if(T[i].src!=="S"){i++;continue}let j=i;while(j+1<n&&T[j+1].src==="S")j++;let a=0;for(let k=i;k<=j;k++)a+=dr[k];a/=j-i+1;for(let k=i;k<=j;k++)off[k]=a;i=j+1}
 /* passage progressif (1 km) entre le recalage d'une section mesurée et celui du terrain : pas de marche dans la courbe */
 const oS=off.slice(),isS=i=>T[i].src==="S",B=10;
 for(let i=0;i<n;i++){if(isS(i))continue;let best=null;
  for(let k=1;k<=B;k++){for(const j of[i-k,i+k])if(j>=0&&j<n&&isS(j)){best=[k,oS[j]];break}if(best)break}
  if(best)off[i]=best[1]+(oS[i]-best[1])*best[0]/(B+1)}
 T.forEach((s,i)=>s.zs=Math.round((zr[i]+off[i])*10)/10)}
if(typeof module!=="undefined")module.exports={shapeSection,PENTE};
