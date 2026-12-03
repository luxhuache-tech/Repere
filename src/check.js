/* ---------- checklist de départ : s'ouvre à l'import d'une fiche ---------- */
const CHECK=[
 {k:"veh",t:"1er véhicule"},
 {k:"att",t:"Attelage"},
 {k:"frein",t:"Régime de frein bien réglé"},
 {k:"atess",t:"ATESS réglé"},
 {k:"fanaux",t:"Fanaux"},
 {k:"kvb",t:"Données KVB",kvb:true},
 {k:"gsm",t:"GSM GFU"},
 {k:"radio",t:"Radio"},
 {k:"bf",t:"BF",n:"Icompo à remplir si HLP"},
 {k:"fam",t:"Frein à main bien desserré, frein direct sur desserrage"},
 {k:"gir",t:"Girafon bien renseigné"},
 {k:"vie",t:"Données de vie du train prises en photo"},
 {k:"aum",t:"AUM"}];
let chk={};try{chk=JSON.parse(store("chk")||"{}")}catch(e){}
function chkSave(){store("chk",JSON.stringify(chk));chkCount()}
function chkCount(){const n=CHECK.filter(c=>chk[c.k]).length,b=$("#chkBadge");for(const e of [b,$("#chkBadge2")])if(e){e.textContent=n+" / "+CHECK.length;e.classList.toggle("done",n===CHECK.length)}return n}
function renderCheck(){const L=$("#chkList");if(!L)return;const kc=kvbCalc();
 L.innerHTML=CHECK.map(c=>{const extra=c.kvb?(kc.dec||kc.L?"MA 10 · "+(kc.L??"—")+" · "+(kc.dec??"—"):"non saisies"):c.n||"";
  return'<label class="ck'+(chk[c.k]?" on":"")+'"><input type="checkbox" data-k="'+c.k+'"'+(chk[c.k]?" checked":"")+'><span class="cbox" aria-hidden="true"></span><span class="ct">'+esc(c.t)+(extra?'<span class="cn">'+esc(extra)+"</span>":"")+"</span>"+(c.kvb?'<button class="btn ckb" data-kvb="1">Régler</button>':"")+"</label>"}).join("");
 L.querySelectorAll("input[data-k]").forEach(i=>i.onchange=()=>{chk[i.dataset.k]=i.checked;i.closest(".ck").classList.toggle("on",i.checked);chkSave();chkFoot()});
 L.querySelectorAll("button[data-kvb]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();$("#chkv").classList.add("hide");view("K");$("#menu").classList.remove("hide");chkBack=true});
 chkFoot()}
function chkFoot(){const n=chkCount(),r=CHECK.length-n;$("#chkGo").textContent=r?"Fermer ("+r+" restant"+(r>1?"s":"")+")":"Tout est vérifié";$("#chkGo").classList.toggle("pri",!r)}
function openCheck(reset){if(reset){chk={};chkSave()}renderCheck();$("#chkv").classList.remove("hide")}
let chkBack=false;
