(function(){
const CATS=[["painostus","Painostus"],["sabotaasi","Vakoilu ja sabotaasi"],["maahantulo","Maahantulo"],["informaatio","Informaatio"],["kyber","Kyber"]];
const CATN=Object.fromEntries(CATS);
const safeCat=c=>Object.prototype.hasOwnProperty.call(CATN,c)?c:"painostus";
const CONF=[["oikeus","Tuomioistuin tai syyttäjä"],["viranomainen","Turvallisuusviranomainen"],["poliittinen","Poliitikon arvio"],["epaily","Epäilty, ei vahvistettu"]];
const CONFN=Object.fromEntries(CONF);
const safeConf=c=>Object.prototype.hasOwnProperty.call(CONFN,c)?c:"epaily";
const isProvisional=e=>typeof e.provisional==="boolean"?e.provisional:e.origin==="paivittainen";
const PROV_TIP="Lisätty päivittäisessä seurannassa ilman virallista lähdettä tai ennen viikkotarkistusta";
const CN={FI:"Suomi",SE:"Ruotsi",NO:"Norja",DK:"Tanska",EE:"Viro",LV:"Latvia",LT:"Liettua",PL:"Puola",DE:"Saksa",GB:"Iso-Britannia",IE:"Irlanti",NL:"Alankomaat",BE:"Belgia",LU:"Luxemburg",FR:"Ranska",IT:"Italia",RO:"Romania",BG:"Bulgaria",CZ:"Tšekki",SK:"Slovakia",AT:"Itävalta",HU:"Unkari",ES:"Espanja",PT:"Portugali",SI:"Slovenia",HR:"Kroatia",GR:"Kreikka",MT:"Malta",CY:"Kypros",EU:"EU / useita maita",BY:"Valko-Venäjä",RS:"Serbia",RU:"Venäjä",UA:"Ukraina",US:"Yhdysvallat"};
const THREADN=Object.assign(Object.create(null),{"kylmalaitteet":"Kylmälaiteiskut","starlink":"Starlink-iskut","pommiuhkaukset":"Pommiuhkaukset","mustameri":"Mustameren drooni-iskut","baltia-droonit":"Droonit Baltiassa","latvian-raja":"Latvian itäraja","viron-raja":"Viro ja Venäjän raja","brasov":"Brașovin sabotaasiverkosto","tusk-isku":"Iskusuunnitelma Tuskia vastaan","suomenlahti-droonit":"Droonit Suomenlahdella"});

let events=[], weeks=[], status=null, runsData=null, europeMap=null, mapLoadFailed=false, loadedOnce=false, activeThreads=0;
const PAGE=25;
const MAP_PERIODS=[["year","Kuluva vuosi"],["month","Kuluva kuukausi"],["week","Kuluva viikko"],["all","Kaikki"]];
const MONTHS_FI=["tammikuu","helmikuu","maaliskuu","huhtikuu","toukokuu","kesäkuu","heinäkuu","elokuu","syyskuu","lokakuu","marraskuu","joulukuu"];
const st={repWeek:"latest",mapPeriod:"year",cats:new Set(),confs:new Set(),text:"",country:null,logLimit:PAGE};

const $=id=>document.getElementById(id);
const applyStyle=(n,s)=>{for(const p of String(s).split(";")){const i=p.indexOf(":");if(i>0)n.style.setProperty(p.slice(0,i).trim(),p.slice(i+1).trim())}};
const el=(t,a={},...kids)=>{const n=document.createElement(t);for(const[k,v]of Object.entries(a)){if(k==="class")n.className=v;else if(k==="style")applyStyle(n,v);else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else if(k==="href"){if(/^https?:\/\//i.test(String(v)))n.setAttribute(k,v)}else n.setAttribute(k,v)}for(const c of kids.flat()){if(c==null||c===false)continue;n.append(c.nodeType?c:document.createTextNode(String(c)))}return n};
const svgEl=(t,a={},...kids)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",t);for(const[k,v]of Object.entries(a||{})){if(v==null||v===false)continue;if(k==="style")applyStyle(n,v);else n.setAttribute(k,String(v))}for(const c of kids.flat()){if(c==null||c===false)continue;n.append(c.nodeType?c:document.createTextNode(String(c)))}return n};
const pad=n=>String(n).padStart(2,"0");
const isoDate=s=>{const d=s?new Date(s):null;return d&&!isNaN(d)?d:null};
const fmt=d=>{if(!d)return"";const[y,m,dd]=d.slice(0,10).split("-");return `${+dd}.${+m}.${y}`};
const fmtShort=d=>{if(!d)return"";const[,m,dd]=d.slice(0,10).split("-");return `${+dd}.${+m}.`};
function isoWeek(d){const t=new Date(d+"T12:00:00Z");const day=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-day+3);const f=new Date(Date.UTC(t.getUTCFullYear(),0,4));return 1+Math.round(((t-f)/864e5-3+((f.getUTCDay()+6)%7))/7)}
const wkOf=e=>e.week||isoWeek(e.published||e.date);
/* vuosi+viikko lajittelua varten (vuodenvaihteen viikot oikeaan vuoteen) */
const wkKey=e=>{const d=e.published||e.date||"";let y=+d.slice(0,4);const m=+d.slice(5,7),w=wkOf(e);if(w<=2&&m===12)y++;else if(w>=52&&m===1)y--;return y*100+w};
const sortLog=a=>a.slice().sort((x,y)=>wkKey(y)-wkKey(x)||(y.date||"").localeCompare(x.date||"")||(y.published||"").localeCompare(x.published||""));

function allWeeks(){const s=new Set(weeks.map(w=>w.week));events.forEach(e=>s.add(wkOf(e)));return[...s].sort((a,b)=>a-b)}
function latestWeek(){const ws=allWeeks();return ws.length?ws[ws.length-1]:null}
function repWeek(){return st.repWeek==="latest"?latestWeek():+st.repWeek}

function filtered(opts={}){const q=st.text.trim().toLowerCase();
  if(opts.base)return events.slice();
  return events.filter(e=>{
    if(st.cats.size&&!st.cats.has(e.category))return false;
    if(st.confs.size&&!st.confs.has(e.confidence))return false;
    if(st.country&&!(e.countries||[]).includes(st.country))return false;
    if(q){const hay=[e.title,e.summary,e.claimant,e.attribution,(e.countries||[]).join(" "),THREADN[e.thread]||""].join(" ").toLowerCase();if(!hay.includes(q))return false}
    return true})}

function setStatus(kind,text){$("statusDot").className="dot"+(kind?" "+kind:"");$("statusText").textContent=text}

function renderControls(){
  const sel=$("fWeek");sel.replaceChildren();const lw=latestWeek();
  allWeeks().slice().reverse().forEach(w=>{const wd=weeks.find(x=>x.week===w);sel.append(el("option",{value:w===lw?"latest":String(w)},`Viikko ${w}`+(wd?` (${fmtShort(wd.start)}–${fmtShort(wd.end)})`+(wd.partial?" kesken":""):" (kesken)")+(w===lw?" · uusin":"")))});
  sel.value=[...sel.options].some(o=>o.value===st.repWeek)?st.repWeek:"latest";
  const fc=$("fCat");fc.replaceChildren();CATS.forEach(([k,n])=>fc.append(el("button",{class:"chip",type:"button","aria-pressed":String(st.cats.has(k)),onclick:()=>{st.cats.has(k)?st.cats.delete(k):st.cats.add(k);render()}},el("i",{style:`background:var(--c-${k})`}),n)));
  const fk=$("fConf");fk.replaceChildren();CONF.forEach(([k,n])=>fk.append(el("button",{class:"chip",type:"button","aria-pressed":String(st.confs.has(k)),onclick:()=>{st.confs.has(k)?st.confs.delete(k):st.confs.add(k);render()}},el("i",{style:`background:var(--k-${k})`}),n)));
  const fcn=$("fCountry");fcn.hidden=!st.country;if(st.country)fcn.textContent=`Maa: ${CN[st.country]||st.country} ✕`;
}

function renderSummary(){
  const wk=latestWeek();const wd=weeks.find(w=>w.week===wk);
  if(wk==null){$("pictureLabel").textContent="Koko seurantajakso";$("pictureTitle").textContent=weeks.length?`Viikot ${Math.min(...allWeeks())}–${Math.max(...allWeeks())}`:"Ei dataa";$("pictureText").textContent="Viikkokatsauksia ei vielä ole."}
  else if(wd){$("pictureLabel").textContent=wd.partial?"Kuluva viikko · kesken":"Viikon kuva";$("pictureTitle").textContent=`Viikko ${wk} · ${fmt(wd.start)}–${fmt(wd.end)}`+(wd.partial?" · kesken":"");$("pictureText").textContent=wd.picture;$("pictureText").className=""}
  else{$("pictureLabel").textContent="Kuluva viikko";$("pictureTitle").textContent=`Viikko ${wk} · kesken`;$("pictureText").textContent="Viikko kootaan lopulliseksi viikkoraportiksi seuraavana maanantaina."}
  const list=wk!=null?events.filter(e=>wkOf(e)===wk):[];const ws=allWeeks();
  const prev=wk!=null?events.filter(e=>wkOf(e)===wk-1):null;
  const prevF=prev;
  const kpis=$("kpis");kpis.replaceChildren();
  const delta=(a,b)=>b==null?"":(a-b===0?"± 0 ed. viikkoon":(a-b>0?"+":"−")+Math.abs(a-b)+" ed. viikkoon");
  const attributed=list.filter(e=>e.attribution&&e.attribution!=="ei nimetty"&&(e.confidence==="oikeus"||e.confidence==="viranomainen")).length;
  const fi=list.filter(e=>e.finland).length;
  const cards=[[list.length,"Tapahtumaa tällä viikolla",prevF?delta(list.length,prevF.length):""],[attributed,"Viranomaisen tai oikeuden nimeämä tekijä",prevF?delta(attributed,prevF.filter(e=>e.attribution!=="ei nimetty"&&(e.confidence==="oikeus"||e.confidence==="viranomainen")).length):""],[fi,"Koskee Suomea",prevF?delta(fi,prevF.filter(e=>e.finland).length):""],[list.filter(isProvisional).length,"Alustavia",""]];
  cards.forEach(([n,l,d])=>kpis.append(el("div",{class:"kpi"},el("b",{},n),el("span",{},l),d?el("span",{class:"delta"},d):null)));
}

function showMapTip(ev,target,name,n){
  const tip=$("mapTooltip"),wrap=$("mapWrap");
  if(!tip||!wrap)return;
  tip.textContent=`${name}: ${n} tapahtumaa`;
  tip.hidden=false;
  const wr=wrap.getBoundingClientRect();
  let x,y;
  if(ev&&typeof ev.clientX==="number"&&ev.clientX>0){x=ev.clientX-wr.left;y=ev.clientY-wr.top}
  else{const tr=target.getBoundingClientRect();x=tr.left+tr.width/2-wr.left;y=tr.top+tr.height/2-wr.top}
  const tw=tip.offsetWidth||120,th=tip.offsetHeight||28;
  const clampedX=Math.max(tw/2+6,Math.min(wr.width-tw/2-6,x));
  const clampedY=y-th-10<6?y+14:y-th-10;
  tip.style.setProperty("left",`${Math.round(clampedX)}px`);
  tip.style.setProperty("top",`${Math.round(clampedY)}px`);
}
function hideMapTip(){const tip=$("mapTooltip");if(tip)tip.hidden=true}

function isoWeekKey(dateObj){
  const t=new Date(Date.UTC(dateObj.getFullYear(),dateObj.getMonth(),dateObj.getDate()));
  const day=(t.getUTCDay()+6)%7;
  t.setUTCDate(t.getUTCDate()-day+3);
  const y=t.getUTCFullYear();
  const f=new Date(Date.UTC(y,0,4));
  const w=1+Math.round(((t-f)/864e5-3+((f.getUTCDay()+6)%7))/7);
  return {year:y,week:w,key:y*100+w};
}
function filterMapEvents(list){
  const now=new Date(),y=now.getFullYear(),m=now.getMonth()+1;
  const p=st.mapPeriod;
  if(p==="all")return {list,label:"kaikki viikot"};
  if(p==="year"){
    const yStr=String(y);
    return {list:list.filter(e=>String(e.published||e.date||"").slice(0,4)===yStr),label:`vuosi ${y}`};
  }
  if(p==="month"){
    const ym=`${y}-${pad(m)}`;
    return {list:list.filter(e=>String(e.published||e.date||"").slice(0,7)===ym),label:`${MONTHS_FI[m-1]} ${y}`};
  }
  const wk=isoWeekKey(now);
  return {list:list.filter(e=>wkKey(e)===wk.key),label:`viikko ${wk.week} · ${wk.year}`};
}
function renderMapControls(){
  const mp=$("mapPeriod");
  if(!mp)return;
  mp.replaceChildren();
  MAP_PERIODS.forEach(([k,n])=>mp.append(el("button",{
    class:"chip",
    type:"button",
    "aria-pressed":String(st.mapPeriod===k),
    onclick:()=>{if(st.mapPeriod===k)return;st.mapPeriod=k;renderMap()}
  },n)));
}
function renderMap(){
  renderMapControls();
  const {list,label}=filterMapEvents(filtered({base:true}));
  const cnt=Object.create(null);list.forEach(e=>(e.countries||[]).forEach(c=>{if(c!=="__proto__"&&c!=="constructor"&&c!=="prototype")cnt[c]=(cnt[c]||0)+1}));
  const box=$("tiles");box.replaceChildren();hideMapTip();
  $("mapScope").textContent=loadedOnce?`${label} · ${list.length} tapahtumaa`:label;
  if(!europeMap){
    box.append(el("div",{class:"empty-state"},mapLoadFailed?"Karttapohjaa ei voitu ladata.":"Ladataan karttaa…"));
    $("others").replaceChildren();
    return;
  }
  const countries=europeMap.countries||[];
  const onMap=new Set(countries.map(c=>c.code));
  const max=Math.max(1,...countries.map(c=>cnt[c.code]||0));
  const svg=svgEl("svg",{viewBox:europeMap.viewBox,class:"eu-map",role:"img","aria-label":"Euroopan tapahtumakartta"});
  const bgLayer=svgEl("g",{class:"map-bg-layer","aria-hidden":"true"});
  (europeMap.bg||[]).forEach(b=>bgLayer.append(svgEl("path",{class:"map-bg",d:b.d})));
  svg.append(bgLayer);

  const cLayer=svgEl("g",{class:"map-countries"});
  const lLayer=svgEl("g",{class:"map-labels","aria-hidden":"true"});
  // Piirrä Suomi, valittu maa ja pienet markkerimaat viimeisenä, jotteivät reunukset peity.
  const ordered=countries.slice().sort((a,b)=>{
    const pa=(a.marker?2:0)+(a.code==="FI"?3:0)+(st.country===a.code?4:0);
    const pb=(b.marker?2:0)+(b.code==="FI"?3:0)+(st.country===b.code?4:0);
    return pa-pb;
  });
  ordered.forEach(c=>{
    const code=c.code,name=CN[code]||code,n=cnt[code]||0;
    const lvl=n?Math.min(4,Math.max(1,Math.ceil(n/max*4))):0;
    const active=st.country===code;
    const canClick=n>0||active;
    const cls=`country h${lvl}`+(code==="FI"?" fi":"")+(n?"":" empty")+(c.marker?" has-marker":"");
    const selectCountry=()=>{if(!canClick)return;st.country=active?null:code;render();if(st.country)goTab("tapahtumat")};
    const g=svgEl("g",{
      class:cls,
      role:"button",
      tabindex:canClick?"0":"-1",
      "aria-pressed":String(active),
      "aria-disabled":String(!canClick),
      "aria-label":`${name}: ${n} tapahtumaa`,
      "data-cc":code,
    });
    g.append(svgEl("path",{class:"map-shape",d:c.d}));
    if(c.marker){
      g.append(svgEl("circle",{class:"map-marker",cx:c.label[0],cy:c.label[1],r:8.5}));
    }
    if(canClick){
      g.addEventListener("click",selectCountry);
      g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectCountry()}});
    }
    g.addEventListener("pointerenter",e=>showMapTip(e,g,name,n));
    g.addEventListener("pointermove",e=>showMapTip(e,g,name,n));
    g.addEventListener("pointerleave",hideMapTip);
    g.addEventListener("focus",()=>showMapTip(null,g,name,n));
    g.addEventListener("blur",hideMapTip);
    cLayer.append(g);
    if(n>0){
      const tCls=`map-n${lvl>=3?" inv":""}${c.marker?" marker-n":""}`;
      lLayer.append(svgEl("text",{class:tCls,x:c.label[0],y:c.label[1],"dominant-baseline":"central","text-anchor":"middle"},String(n)));
    }
  });
  svg.append(cLayer,lLayer);
  box.append(svg);

  const oth=Object.entries(cnt).filter(([k])=>!onMap.has(k));
  $("others").replaceChildren();
  if(oth.length){
    $("others").append("Kartan ulkopuolella: ");
    oth.forEach(([k,n],i)=>{
      $("others").append(el("button",{class:"reset",type:"button",onclick:()=>{st.country=st.country===k?null:k;render();if(st.country)goTab("tapahtumat")}},`${CN[k]||k} ${n}`),i<oth.length-1?", ":"");
    });
  }
}

function renderTrend(){
  const ws=allWeeks();const base=filtered({ignoreWeek:true,base:true});
  const W=960,H=240,pl=30,pr=10,pt=14,pb=28;const iw=W-pl-pr,ih=H-pt-pb;
  const data=ws.map(w=>({w:Number(w)||0,c:CATS.map(([k])=>base.filter(e=>wkOf(e)===w&&e.category===k).length)}));
  const max=Math.max(4,...data.map(d=>d.c.reduce((a,b)=>a+b,0)));const step=max<=10?2:5;const top=Math.ceil(max/step)*step;
  const y=v=>pt+ih-(v/top)*ih;const bw=ws.length?Math.min(64,iw/ws.length*0.58):0;const x=i=>pl+(i+0.5)*(iw/Math.max(1,ws.length));
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,width:"100%",role:"img","aria-label":"Pinottu pylväskaavio tapahtumista luokittain viikoittain"});
  for(let v=0;v<=top;v+=step){svg.append(svgEl("line",{x1:pl,x2:W-pr,y1:y(v),y2:y(v),stroke:"var(--line)","stroke-width":1}),svgEl("text",{x:pl-6,y:y(v)+3,"text-anchor":"end"},String(v)))}
  const wk=null;
  data.forEach((d,i)=>{let acc=0;d.c.forEach((n,j)=>{if(!n)return;const y0=y(acc),y1=y(acc+n);svg.append(svgEl("rect",{x:x(i)-bw/2,y:y1,width:bw,height:Math.max(0,y0-y1-1),fill:`var(--c-${CATS[j][0]})`,opacity:wk==null||wk===d.w?1:.45},svgEl("title",{},`Viikko ${d.w}: ${CATS[j][1]} ${n}`)));acc+=n});
    const tot=acc;svg.append(svgEl("text",{x:x(i),y:y(tot)-4,"text-anchor":"middle",style:"fill:var(--ink)"},String(tot)),svgEl("text",{x:x(i),y:H-8,"text-anchor":"middle",style:wk===d.w?"fill:var(--ink);font-weight:600":null},`vk ${d.w}${weeks.some(x=>x.week===d.w&&!x.partial)?"":"*"}`))});
  const lg=el("div",{class:"legend"},CATS.map(([k,n])=>el("span",{},el("i",{class:"cs",style:`background:var(--c-${k});width:10px;height:10px`})," "+n)));if(ws.some(w=>!weeks.some(x=>x.week===w&&!x.partial)))lg.append(el("span",{},"* viikko kesken"));
  $("trend").replaceChildren(svg,lg);
  const list=filtered({base:true});const by=Object.create(null);list.forEach(e=>{const a=e.attribution||"ei nimetty";if(a!=="__proto__"&&a!=="constructor"&&a!=="prototype")by[a]=(by[a]||0)+1});
  const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]);const m=Math.max(1,...rows.map(r=>r[1]));
  const at=$("attr");at.replaceChildren(el("div",{class:"eyebrow"},"Nimetty tekijä"+(wk==null?" · kaikki viikot":` · viikko ${wk}`)));
  rows.forEach(([a,n])=>at.append(el("div",{class:"attr-row"},el("span",{},a),el("div",{class:"bar"},el("i",{style:`width:${n/m*100}%;${a==="ei nimetty"?"background:var(--k-epaily)":""}`})),el("span",{class:"mono"},n))));
  if(!rows.length)at.append(el("div",{class:"muted"},"Ei tapahtumia valinnoilla."));
}

function evCard(e,inLog=false){
  return el("article",inLog?{class:"ev",id:"ev-"+e.id}:{class:"ev"},
    el("div",{class:"when"},el("span",{},fmt(e.date)),e.published&&e.published!==e.date?el("span",{},"julk. "+fmtShort(e.published)):null,inLog?null:el("span",{},"vk "+wkOf(e))),
    el("div",{class:"cat",style:`--c:var(--c-${safeCat(e.category)})`},
      el("h3",{},e.title),
      el("div",{class:"meta"},
        el("span",{class:"catdot"},CATN[e.category]||e.category),
        el("span",{class:"pill",style:`color:var(--k-${safeConf(e.confidence)})`},CONFN[e.confidence]||e.confidence),
        el("span",{class:"who"},"Tekijä: "+(e.attribution||"ei nimetty")),
        el("span",{class:"cc-tag"},(e.countries||[]).join(" · ")),
        e.finland?el("span",{class:"fi-tag"},"Suomi"):null,
        isProvisional(e)?el("span",{class:"daily",title:PROV_TIP},"Alustava"):null),
      el("p",{},e.summary),
      e.claimant?el("div",{class:"claim"},"Väitteen esittää: "+e.claimant):null,
      (e.sources&&e.sources.length)?el("details",{class:"srcs-d",open:""},el("summary",{},`Lähteet (${e.sources.length})`),
        el("ul",{class:"srcs"},e.sources.map(s=>el("li",{},el("a",{href:s.u,target:"_blank",rel:"noopener noreferrer"},s.t),s.d?el("span",{class:"muted"}," · "+fmt(s.d)):null)))):null,
))}

function weekHead(w,n){const wd=weeks.find(x=>x.week===w);
  return el("div",{class:"wk-head"},el("h3",{},`Viikko ${w}`),wd&&wd.start?el("span",{class:"mono muted",style:"font-size:12px"},`${fmtShort(wd.start)}–${fmt(wd.end)}`):null,
    el("span",{class:"eyebrow"},`${n} tapahtumaa`+(!wd||wd.partial?" · kesken":"")))}

let logKey="";
const filterKey=()=>JSON.stringify([[...st.cats].sort(),[...st.confs].sort(),st.text.trim().toLowerCase(),st.country]);
function renderLog(){
  const list=sortLog(filtered());const k=filterKey();if(k!==logKey){logKey=k;st.logLimit=PAGE}
  $("logCount").textContent=`${list.length} tapahtumaa`+(list.length>st.logLimit?` · näytetään ${st.logLimit}`:"");
  const log=$("log");log.replaceChildren();
  if(!list.length){log.append(el("div",{class:"empty-state"},events.length?"Ei tapahtumia näillä suodattimilla.":"Tapahtumia ei vielä ole."));return}
  const per=Object.create(null);list.forEach(e=>{const q=wkKey(e);per[q]=(per[q]||0)+1});
  let cur=null;list.slice(0,st.logLimit).forEach(e=>{const q=wkKey(e);if(q!==cur){cur=q;log.append(weekHead(wkOf(e),per[q]))}log.append(evCard(e,true))});
  const rest=list.length-st.logLimit;
  if(rest>0)log.append(el("button",{class:"more",type:"button",onclick:()=>{st.logLimit+=PAGE;renderLog()}},`Näytä lisää (${Math.min(PAGE,rest)}) · ${rest} jäljellä`));
}

function renderLatest(){
  const box=$("latest");box.replaceChildren();const key=e=>(e.published||e.date||"");
  const top=events.slice().sort((a,b)=>key(b).localeCompare(key(a))||(b.date||"").localeCompare(a.date||"")).slice(0,6);
  if(!top.length){box.append(el("li",{class:"muted"},loadedOnce?"Ei tapahtumia.":"Ladataan…"));return}
  top.forEach(e=>box.append(el("li",{},el("button",{type:"button",title:"Näytä tapahtuma Tapahtumat-välilehdellä",onclick:()=>jumpTo(e.id)},
    el("span",{class:"d"},fmtShort(key(e))),el("span",{class:"c",style:`--c:var(--c-${safeCat(e.category)})`,title:CATN[e.category]||""}),el("span",{class:"t"},e.title),
    el("span",{class:"x"},(e.countries||[]).join(" "),isProvisional(e)?el("span",{class:"u",title:PROV_TIP}," · alustava"):null)))))
}

const THREAD_GREY=30,THREAD_HIDE=60;
function daysSince(d){const t=Date.parse((d||"").slice(0,10)+"T12:00:00Z");return isNaN(t)?0:Math.floor((Date.now()-t)/864e5)}
function renderThreads(){
  const box=$("threads");box.replaceChildren();const groups=Object.create(null);
  filtered({ignoreWeek:true,base:true}).forEach(e=>{if(e.thread&&e.thread!=="__proto__"&&e.thread!=="constructor"&&e.thread!=="prototype")(groups[e.thread]=groups[e.thread]||[]).push(e)});
  let hidden=0;const gs=[];
  Object.entries(groups).filter(([,a])=>a.length>1).forEach(([k,a])=>{
    a.sort((x,y)=>(y.published||y.date).localeCompare(x.published||x.date));
    const newest=a[0],oldest=a[a.length-1],age=daysSince(newest.published||newest.date);
    if(age>THREAD_HIDE){hidden++;return}
    gs.push([k,a,age,oldest,newest])});
  activeThreads=gs.length;
  gs.sort((x,y)=>(x[2]>THREAD_GREY)-(y[2]>THREAD_GREY)||y[1].length-x[1].length);
  if(!gs.length)box.append(el("div",{class:"muted"},"Ei seurattavia jatkuvia aiheita."));
  gs.forEach(([k,a,age,oldest,newest])=>{
    const isStale=age>THREAD_GREY;
    box.append(el("div",{class:"thread"+(isStale?" stale":"")},
      el("div",{class:"thread-head"},
        el("h3",{style:"font-size:15px"},THREADN[k]||k),
        isStale?el("span",{class:"stale-badge"},`Hiljainen · ${age} pv`):null),
      el("div",{class:"eyebrow"},`${a.length} käännettä · ${fmtShort(oldest.published||oldest.date)}–${fmtShort(newest.published||newest.date)}`),
      isStale?el("div",{class:"quiet"},`Poistuu listalta, kun yli ${THREAD_HIDE} päivää.`):null,
      el("ol",{},a.map((e,i)=>el("li",{class:i===0?"is-latest":null,style:`--c:var(--c-${safeCat(e.category)})`},
        el("div",{class:"d-row"},
          i===0?el("span",{class:"latest-badge"},"Uusin"):null,
          el("span",{class:"d"},fmt(e.published||e.date)+" · "+(CONFN[e.confidence]||""))),
        el("span",{class:"t-title"},e.title))))))});
  if(hidden)box.append(el("div",{class:"muted",style:"grid-column:1/-1;font-size:12px"},`${hidden} päättynyttä aihetta piilotettu (ei uusia käänteitä yli ${THREAD_HIDE} päivään). Tapahtumat näkyvät edelleen Tapahtumat-välilehdellä.`));
}

function renderFinland(){
  const fe=$("fiEvents");fe.replaceChildren();
  const list=events.filter(e=>e.finland).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.published||"").localeCompare(a.published||""));
  $("fiScope").textContent=`${list.length} tapahtumaa`;
  if(!list.length){fe.append(el("div",{class:"empty-state"},"Ei Suomea koskevia tapahtumia."));return}
  list.forEach(e=>fe.append(evCard(e)));
}

const safeLink=(u,t)=>(typeof u==="string"&&/^https?:\/\/[^\s<>"']+$/i.test(u.trim()))?el("a",{href:u.trim(),target:"_blank",rel:"noopener noreferrer"},t||u):t;

function renderRuns(){
  const srcs=(runsData&&Array.isArray(runsData.sources))?runsData.sources:[];
  const offN=srcs.filter(s=>s.group==="viranomainen").length, newsN=srcs.length-offN;
  $("srcScope").textContent=srcs.length?`${offN} viranomaislähdettä · ${newsN} uutismediaa`:"";

  const stTbl=$("srcTable");stTbl.replaceChildren();
  if(srcs.length){
    stTbl.append(el("thead",{},el("tr",{},...["Lähde","Ryhmä"].map(h=>el("th",{scope:"col"},h)))));
    stTbl.append(el("tbody",{},...srcs.map(s=>el("tr",{},
      el("th",{scope:"row"},safeLink(s.url,s.name)),
      el("td",{},s.group==="viranomainen"?"Viranomainen":"Uutismedia")))));
  }else stTbl.append(el("tbody",{},el("tr",{},el("td",{class:"muted"},"Ei lähdetietoja vielä."))));
}

function weekBounds(y,w){const j4=new Date(Date.UTC(y,0,4));const mon=new Date(j4);mon.setUTCDate(j4.getUTCDate()-((j4.getUTCDay()+6)%7)+(w-1)*7);const sun=new Date(mon);sun.setUTCDate(mon.getUTCDate()+6);const f=x=>x.toISOString().slice(0,10);return[f(mon),f(sun)]}
let repText="";
function renderReport(){
  const box=$("rep");box.replaceChildren();repText="";const wk=repWeek();
  {const ws=allWeeks();const ci=wk==null?ws.length:ws.indexOf(wk);$("repPrev").disabled=ci<=0;$("repNext").disabled=wk==null||ci>=ws.length-1;}
  if(wk==null){$("repScope").textContent="";box.append(el("p",{class:"muted"},"Ei viikkoja raportoitavaksi."));$("repCopy").hidden=true;return}
  const wd=weeks.find(w=>w.week===wk);
  const evs=events.filter(e=>wkOf(e)===wk);
  const yr=(wd&&wd.year)||+String((evs[0]&&(evs[0].published||evs[0].date))||new Date().toISOString()).slice(0,4);
  const [s,e]=wd&&wd.start?[wd.start,wd.end]:weekBounds(yr,wk);
  const hasProv=evs.some(isProvisional);
  $("repScope").textContent=wd&&wd.partial?(hasProv?"Kesken · sisältää alustavia tapahtumia":"Kesken · viikko vielä meneillään"):wd?(wd.verifiedAt?`Tarkistettu ${fmt(wd.verifiedAt)}`:"Koottu viikkokatsauksesta"):(hasProv?"Kesken · sisältää alustavia tapahtumia":"Kesken · viikko vielä meneillään");
  const title=`Euroopan turvallisuuskatsaus, viikko ${wk} (${fmtShort(s)}–${fmt(e)})`;
  const refs=[],refIdx=new Map();const ref=src=>{if(!refIdx.has(src.u)){refs.push(src);refIdx.set(src.u,refs.length)}return refIdx.get(src.u)};
  const lines=[title,""];
  box.append(el("h3",{class:"rep-title"},title));
  if(wd&&wd.picture){box.append(el("h4",{},"Viikon kuva"),el("p",{},wd.picture));lines.push("VIIKON KUVA",wd.picture,"")}
  CATS.forEach(([k,n])=>{const a=evs.filter(x=>x.category===k).sort((x,y)=>(x.date||"").localeCompare(y.date||""));if(!a.length)return;
    box.append(el("h4",{},n));lines.push(n.toUpperCase());
    const ul=el("ul");a.forEach(x=>{const ns=(x.sources||[]).filter(z=>z&&z.u).map(ref);const r=ns.length?`[${ns.join(", ")}]`:"";const flag=isProvisional(x)?" alustava":"";
      ul.append(el("li",{},el("strong",{},x.title+". "),x.summary||"",el("span",{class:"ref"},r+flag)));lines.push(`- ${x.title}. ${x.summary||""} ${r}${flag}`.trim())});
    box.append(ul);lines.push("")});
  if(!evs.length)box.append(el("p",{class:"muted",style:"margin-top:10px"},"Tälle viikolle ei ole kirjattuja tapahtumia."));
  const fi=evs.filter(x=>x.finland).sort((x,y)=>(x.date||"").localeCompare(y.date||""));
  if(fi.length){box.append(el("h4",{},"Tapahtumat Suomessa"));lines.push("TAPAHTUMAT SUOMESSA");const ul=el("ul");
    fi.forEach(x=>{const ns=(x.sources||[]).filter(z=>z&&z.u).map(ref);const r=ns.length?`[${ns.join(", ")}]`:"";
      ul.append(el("li",{},el("span",{class:"mono muted"},fmt(x.date)+" "),el("strong",{},x.title+". "),x.summary||"",el("span",{class:"ref"},r)));lines.push(`- ${fmt(x.date)} ${x.title}. ${x.summary||""} ${r}`.trim())});box.append(ul);lines.push("")}
  if(refs.length){box.append(el("h4",{},"Lähteet"));lines.push("LÄHTEET");
    box.append(el("ol",{class:"src"},refs.map((r,i)=>{lines.push(`${i+1}. ${r.t}${r.d?", "+fmt(r.d):""}. ${r.u}`);return el("li",{},el("a",{href:r.u,target:"_blank",rel:"noopener noreferrer"},r.t),r.d?el("span",{class:"muted"}," · "+fmt(r.d)):null)})))}
  repText=lines.join("\n");$("repCopy").hidden=!evs.length;
}

function renderConfLegend(){const b=$("confLegend");b.replaceChildren();CONF.forEach(([k,n])=>b.append(el("span",{class:"pill",style:`color:var(--k-${k})`},n)))}

function renderFresh(){
  if(!loadedOnce)return;const s=status;const n=`${events.length} tapahtumaa · ${weeks.length} viikkokatsausta`;
  const d=s&&s.lastUpdated?isoDate(s.lastUpdated):null;
  if(d){setStatus("live",`Päivitetty ${d.getDate()}.${d.getMonth()+1}. klo ${pad(d.getHours())}.${pad(d.getMinutes())}`);$("status").title=n}
  else{setStatus("live",n);$("status").title=""}
}
function renderTabCounts(){if(!loadedOnce)return;$("tabn-tapahtumat").textContent=events.length;$("tabn-suomi").textContent=events.filter(e=>e.finland).length;$("tabn-aiheet").textContent=activeThreads||""}
function render(){renderFresh();renderControls();renderSummary();renderLatest();renderReport();renderMap();renderTrend();renderLog();renderThreads();renderFinland();renderRuns();renderTabCounts();
  const ft=$("foot");
  ft.replaceChildren(
    "Tiedot perustuvat julkisiin viranomais- ja uutislähteisiin (",
    el("button",{class:"reset",type:"button",onclick:()=>goTab("lahteet")},"Lähteet"),
    "). Tiivistelmät on laadittu omin sanoin; tarkista yksityiskohdat alkuperäislähteistä.",
    loadedOnce?` ${events.length} tapahtumaa, ${weeks.length} viikkokatsausta.`:""
  )}

$("fWeek").addEventListener("change",e=>{st.repWeek=e.target.value;render()});
let tq;$("fText").addEventListener("input",e=>{clearTimeout(tq);tq=setTimeout(()=>{st.text=e.target.value;render()},150)});
$("fReset").addEventListener("click",()=>{st.cats.clear();st.confs.clear();st.text="";st.country=null;$("fText").value="";render()});
$("repCopy").addEventListener("click",async()=>{const b=$("repCopy");
  try{await navigator.clipboard.writeText(repText);b.textContent="Kopioitu";setTimeout(()=>{b.textContent="Kopioi teksti"},1500)}
  catch(err){let ta=$("repTa");if(!ta){ta=el("textarea",{id:"repTa",class:"rep-copy","aria-label":"Raportin teksti, kopioi itse"});$("rep").after(ta)}ta.value=repText;ta.focus();ta.select()}});
function repStep(d){const ws=allWeeks();const i=ws.indexOf(repWeek())+d;if(i<0||i>=ws.length)return;st.repWeek=ws[i]===latestWeek()?"latest":String(ws[i]);render();$("report").scrollIntoView({block:"start"})}
$("repPrev").addEventListener("click",()=>repStep(-1));$("repNext").addEventListener("click",()=>repStep(1));
$("fCountry").addEventListener("click",()=>{st.country=null;render()});
const TABS=["yleiskuva","viikkoraportti","tapahtumat","aiheet","suomi","lahteet"];
function showTab(t){if(!TABS.includes(t))t="yleiskuva";
  TABS.forEach(k=>{const on=k===t;$("tab-"+k).hidden=!on;const b=$("tabbtn-"+k);b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1});
  try{localStorage.setItem("tk-tab",t)}catch(e){}}
function goTab(t){if(location.hash.slice(1)===t)showTab(t);else location.hash=t;window.scrollTo(0,0)}
window.addEventListener("hashchange",()=>{const h=location.hash.slice(1);if(TABS.includes(h))showTab(h)});
document.querySelectorAll(".tab").forEach(b=>{b.addEventListener("click",()=>goTab(b.dataset.tab));
  b.addEventListener("keydown",e=>{const i=TABS.indexOf(b.dataset.tab);let n=null;if(e.key==="ArrowRight")n=(i+1)%TABS.length;else if(e.key==="ArrowLeft")n=(i+TABS.length-1)%TABS.length;if(n!=null){e.preventDefault();goTab(TABS[n]);$("tabbtn-"+TABS[n]).focus()}})});
function stickyH(){const f=$("filters");return document.querySelector(".tabs").offsetHeight+(getComputedStyle(f).position==="sticky"?f.offsetHeight+6:0)}
function jumpTo(id){
  st.cats.clear();st.confs.clear();st.text="";st.country=null;$("fText").value="";
  const i=sortLog(events).findIndex(e=>e.id===id);
  logKey=filterKey();st.logLimit=Math.max(PAGE,Math.ceil((i+1)/PAGE)*PAGE);
  render();
  if(location.hash.slice(1)!=="tapahtumat")history.pushState(null,"","#tapahtumat");
  showTab("tapahtumat");
  const c=$("ev-"+id);if(!c)return;
  window.scrollTo({top:c.getBoundingClientRect().top+window.scrollY-stickyH()-12});
  c.classList.remove("flash");void c.offsetWidth;c.classList.add("flash")}
$("latestAll").addEventListener("click",()=>goTab("tapahtumat"));
/* teema: tallennettu valinta tai järjestelmän asetus */
const mqDark=matchMedia("(prefers-color-scheme: dark)");
function effTheme(){return document.documentElement.dataset.theme||(mqDark.matches?"dark":"light")}
function paintThemeBtn(){const d=effTheme()==="dark";const b=$("themeBtn");b.textContent=d?"\u2600\uFE0E":"\u263E";const l=d?"Vaihda vaaleaan teemaan":"Vaihda tummaan teemaan";b.setAttribute("aria-label",l);b.title=l}
$("themeBtn").addEventListener("click",()=>{const n=effTheme()==="dark"?"light":"dark";const r=document.documentElement;
  if(n===(mqDark.matches?"dark":"light")){delete r.dataset.theme;try{localStorage.removeItem("tk-theme")}catch(e){}}
  else{r.dataset.theme=n;try{localStorage.setItem("tk-theme",n)}catch(e){}}
  paintThemeBtn()});
mqDark.addEventListener("change",paintThemeBtn);paintThemeBtn();
/* pysyvän välilehtipalkin korkeus suodatinpalkkia ja vierityskohtia varten */
{const tb=document.querySelector(".tabs");const f=()=>document.documentElement.style.setProperty("--tabs-h",tb.offsetHeight+"px");f();if(window.ResizeObserver)new ResizeObserver(f).observe(tb)}
renderConfLegend();render();
{let t=location.hash.slice(1);if(!TABS.includes(t)){t="yleiskuva";try{const v=localStorage.getItem("tk-tab");if(TABS.includes(v))t=v}catch(e){}}showTab(t)}

/* ---- Data: data.json ja runs.json ---- */
const REFRESH_MS=10*60*1000;
async function getJson(name){const r=await fetch(name+"?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error(name+": HTTP "+r.status);return r.json()}
async function getStaticJson(name){const r=await fetch(name);if(!r.ok)throw new Error(name+": HTTP "+r.status);return r.json()}
async function load(){
  const tasks=[getJson("data.json"),getJson("runs.json")];
  if(!europeMap)tasks.push(getStaticJson("assets/europe-map.json"));
  const [dataRes,runsRes,mapRes]=await Promise.allSettled(tasks);
  if(mapRes){
    if(mapRes.status==="fulfilled"&&mapRes.value&&Array.isArray(mapRes.value.countries)){europeMap=mapRes.value;mapLoadFailed=false}
    else if(!europeMap)mapLoadFailed=true;
  }
  if(dataRes.status==="fulfilled"){
    const d=dataRes.value;
    events=Array.isArray(d.events)?d.events:[];
    weeks=(Array.isArray(d.weeks)?d.weeks:[]).filter(w=>w&&w.week);
    status=(d.meta&&d.meta.status)||null;
    const it=d.meta&&d.meta.threads&&d.meta.threads.items;
    if(it)Object.entries(it).forEach(([k,v])=>{if(k!=="__proto__"&&k!=="constructor"&&k!=="prototype"&&v&&typeof v.name==="string"&&v.name)THREADN[k]=v.name});
  }
  if(runsRes.status==="fulfilled")runsData=runsRes.value;
  if(dataRes.status==="rejected"&&!loadedOnce){
    setStatus("warn","Tietoja ei voitu ladata. Lataa sivu myöhemmin uudelleen.");
    return;
  }
  loadedOnce=true;
  render();
  if([dataRes,runsRes].some(x=>x.status==="rejected"))setStatus("warn","Osa tiedoista ei latautunut. Näytetyt tiedot voivat olla vanhoja.");
}
load();
setInterval(load,REFRESH_MS);
})();
