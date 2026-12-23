/* Direct timetable routing; no live tracking. Data: OTTOP and Okinawa Bus / Toyo Bus, CC BY 4.0. */
"use strict";
const Planner=(()=>{
  const rad=Math.PI/180;
  const distance=(a,b)=>{const d=(b[0]-a[0])*rad,e=(b[1]-a[1])*rad,v=Math.sin(d/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(e/2)**2;return Math.round(12742000*Math.asin(Math.min(1,Math.sqrt(v))))};
  const textNorm=s=>String(s??"").normalize("NFKC").replace(/[\s　]/g,"").replace(/[‐‑‒–—―−ー]/g,"-");
  const stopNorm=s=>textNorm(s).replace(/\(沖縄市\)$/,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/-/g,"").toLowerCase();
  const coords=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)&&x[0]>=-90&&x[0]<=90&&x[1]>=-180&&x[1]<=180;
  let feedsPromise;
  async function fetchTimeout(url,options={},ms=12000){const c=new AbortController(),id=setTimeout(()=>c.abort(),ms);try{const res=await fetch(url,{...options,signal:c.signal});if(!res.ok)throw Error("data "+res.status);return res}finally{clearTimeout(id)}}
  async function getFeeds(){if(!feedsPromise)feedsPromise=Promise.all(["okinawa","toyo"].map(async n=>{let r=await fetchTimeout("./gtfs-"+n+".json.gz");const bytes=await r.arrayBuffer();if(new Uint8Array(bytes)[0]===0x1f){const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));return JSON.parse(await new Response(stream).text())}return JSON.parse(new TextDecoder().decode(bytes))})).catch(e=>{feedsPromise=null;throw e});return feedsPromise}
  const stopCoords=s=>[s[3],s[4]];
  function candidates(feed,place,radius=1100){
    const matches=new Map();
    if(place?.coord&&coords(place.coord)){feed.stops.forEach((s,i)=>{const d=distance(place.coord,stopCoords(s));if(d<=radius)matches.set(i,d)});return matches}
    const n=stopNorm(place?.text);if(!n)return matches;
    feed.stops.forEach((s,i)=>{if(s.slice(0,3).some(x=>stopNorm(x)===n))matches.set(i,null)});return matches
  }
  function dateInfo(ms){const d=new Date(ms+9*3600000);const y=d.getUTCFullYear(),m=d.getUTCMonth()+1,day=d.getUTCDate();return {id:y*10000+m*100+day,weekday:(d.getUTCDay()+6)%7,midnight:Date.UTC(y,m-1,day)-9*3600000}}
  function active(service,day){const [cal,exceptions]=service;if(exceptions[day.id])return exceptions[day.id]===1;return !!cal&&day.id>=cal[0]&&day.id<=cal[1]&&cal[2][day.weekday]==="1"}
  const walkEstimate=m=>m==null?0:Math.ceil(m*1.4/65)+2;
  function direct(feeds,from,to,now=Date.now()){
    const found=[],today=dateInfo(now);
    const days=[-1,0,1].map(i=>dateInfo(today.midnight+i*86400000));
    for(const f of feeds){
      const starts=candidates(f,from),ends=candidates(f,to);
      if(!starts.size||!ends.size)continue;
      const options=f.patterns.map(p=>{const out=[];for(let i=0;i<p[2].length;i++){const a=p[2][i];if(!starts.has(a[0])||a[3]!==0)continue;for(let j=i+1;j<p[2].length;j++){const b=p[2][j];if(a[0]!==b[0]&&ends.has(b[0])&&b[4]===0)out.push([a,b,starts.get(a[0]),ends.get(b[0])])}}return out});
      for(const day of days){
        if(day.id<+f.start||day.id>+f.end)continue;
        const serviceActive=f.services.map(s=>active(s,day));
        for(const [tripIndex,[pi,si,start]] of f.trips.entries()){
          if(!serviceActive[si]||!options[pi].length)continue;
          const [ri,terminal]=f.patterns[pi],route=f.routes[ri];
          for(const [a,b,walk1,walk2] of options[pi]){
            const departure=day.midnight+(start+a[2])*1000,arrival=day.midnight+(start+b[1])*1000;
            if(departure<now+walkEstimate(walk1)*60000||departure>now+24*3600000||arrival<departure)continue;
            found.push({tripKey:f.operator+"|"+day.id+"|"+tripIndex,operator:f.operator,route:route[0],line:route[1],terminal,from:f.stops[a[0]],to:f.stops[b[0]],departure,arrival,walk1,walk2,score:arrival+walkEstimate(walk2)*60000})
          }
        }
      }
    }
    found.sort((a,b)=>a.score-b.score||((a.walk1||0)+(a.walk2||0))-((b.walk1||0)+(b.walk2||0)));
    const unique=new Set();return found.filter(x=>{const key=x.tripKey;if(unique.has(key))return false;unique.add(key);return true}).slice(0,5)
  }
  const ADDRESS_BASE="https://japanese-addresses-v2.geoloniamaps.com/api/ja/"+encodeURIComponent("沖縄県");
  const normAddr=s=>textNorm(s).replace(/[ー−]/g,"-").replace(/^日本/,"").replace(/^〒?\d{3}-?\d{4}/,"").replace(/^沖縄県/,"");
  let citiesPromise;
  const cityCache=new Map();
  async function cities(){if(!citiesPromise)citiesPromise=fetchTimeout(ADDRESS_BASE+".json").then(r=>r.json()).then(r=>r.data).catch(e=>{citiesPromise=null;throw e});return citiesPromise}
  async function townData(city){if(!cityCache.has(city)){const p=fetchTimeout(ADDRESS_BASE+"/"+encodeURIComponent(city)+".json").then(r=>r.json()).then(r=>r.data).catch(e=>{cityCache.delete(city);throw e});cityCache.set(city,p)}return cityCache.get(city)}
  const numberParts=s=>s.replace(/番地(?:の)?|番(?:地)?|号|の/g,"-").replace(/-+$/,"").split("-").filter(Boolean);
  function parseNumbers(s){const n=numberParts(s);return n.length&&n.length<=3&&n.every(x=>/^\d+$/.test(x))?n.map(x=>String(+x)):null}
  async function geocode(address){
    let input=normAddr(address);const cs=await cities();
    const hit=cs.flatMap(x=>[x.city, (x.county||"")+x.city].map(prefix=>({x,prefix}))).sort((a,b)=>b.prefix.length-a.prefix.length).find(c=>input.startsWith(c.prefix));
    if(!hit)return null;
    input=input.slice(hit.prefix.length).replace(/^大字/,"");
    let city=(hit.x.county||"")+hit.x.city;
    let ts;try{ts=await townData(city)}catch(e){if(city===hit.x.city)throw e;city=hit.x.city;ts=await townData(city)}
    const matches=[];
    for(const town of ts){
      const base=(town.oaza_cho||"")+(town.koaza||"");
      if(!base)continue;
      const prefixes=town.chome?[base+town.chome,base+town.chome_n+"丁目",base+town.chome_n+"-"]:[base];
      for(const p of prefixes){if(input.startsWith(p))matches.push({town,p,rest:input.slice(p.length).replace(/^-/,"")})}
    }
    matches.sort((a,b)=>b.p.length-a.p.length);
    const match=matches[0];if(!match)return null;
    const parts=parseNumbers(match.rest);if(!parts)return null;
    const {town}=match,range=town.csv_ranges||{},types=town.rsdt?["住居表示","地番"]:["地番","住居表示"];
    for(const type of types){const r=range[type];if(!r||!Number.isInteger(r.start)||!Number.isInteger(r.length)||r.length<=0||r.length>1500000)continue;
      const u=ADDRESS_BASE+"/"+encodeURIComponent(city)+"-"+encodeURIComponent(type)+".txt";
      const response=await fetchTimeout(u,{headers:{Range:"bytes="+r.start+"-"+(r.start+r.length-1)}});
      if(response.status!==206)continue;
      const body=await response.text();const lines=body.trim().split(/\r?\n/);
      const results=[];
      for(const line of lines.slice(2)){const fields=line.split(",");if(fields.length!==5||!fields[3]||!fields[4])continue;
        const nums=fields.slice(0,3).filter(Boolean).map(x=>String(+x));
        if(nums.join("-")!==parts.join("-"))continue;
        const c=[+fields[4],+fields[3]];if(coords(c))results.push(c);
      }
      if(results.length===1||results.length>1&&results.every(c=>distance(c,results[0])<20))return {coord:results[0],kind:"address"};
    }
    return null
  }
  function mapsURL(from,to,mode="transit"){
    const url=new URL("https://www.google.com/maps/dir/");url.searchParams.set("api","1");
    const value=p=>p?.coord&&coords(p.coord)?p.coord.join(","):p?.text?p.text+", Okinawa, Japan":"";
    if(value(from))url.searchParams.set("origin",value(from));if(value(to))url.searchParams.set("destination",value(to));url.searchParams.set("travelmode",mode);return url.href
  }
  const time=ms=>new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(ms);
  return {getFeeds,direct,geocode,coords,distance,candidates,stopNorm,stopCoords,mapsURL,time,dateInfo,walkEstimate};
})();
if(typeof module!=="undefined")module.exports=Planner;

if(typeof window!=="undefined")window.Planner=Planner;
