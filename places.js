/* Public POI locations: © OpenStreetMap contributors, ODbL; see README for source objects.
 * Only explicit user searches of public place names use Photon. No automatic typing requests. */
"use strict";
const Places=(()=>{
 const catalog=[
  {jp:"イオン具志川店",kana:"いおんぐしかわてん",romaji:"AEON Gushikawa",detail:"うるま市",coord:[26.33785,127.84478],aliases:["AEON Gushikawa","AEON Gushikawa Shopping Center","イオン具志川","イオン具志川ショッピングセンター","具志川ジャスコ","永旺具志川","Ion Gushikawa"]},
  {jp:"イオンモール沖縄ライカム",kana:"いおんもーるおきなわらいかむ",romaji:"AEON Mall Okinawa Rycom",detail:"北中城村",coord:[26.31404,127.79586],aliases:["AEON Rycom","AEON Mall Rycom","AEON Mall Okinawa Rycom","Rycom","イオンライカム","ライカム","永旺夢樂城沖繩來客夢","永旺梦乐城冲绳来客梦"]},
  {jp:"サンエー具志川メインシティ",kana:"さんえーぐしかわめいんしてぃ",romaji:"SAN-A Gushikawa Main City",detail:"うるま市",coord:[26.3526,127.82533],aliases:["SAN-A Main City","San A Main City","Sanea Main City","San-A Gushikawa Main City","Gushikawa Main City","Main City","サンエーメインシティ","具志川メインシティ","メインシティ","サンエー具志川メインシティ"]}
 ];
 const normalize=s=>String(s||"").normalize("NFKC").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[\s‐‑–—-]/g,"").toLowerCase();
 const known=s=>{const n=normalize(s);const p=catalog.find(p=>[p.jp,p.kana,p.romaji,...p.aliases].some(x=>normalize(x)===n));return p?{text:p.jp,coord:[...p.coord],kind:"poi",jp:p.jp,kana:p.kana,romaji:p.romaji,detail:p.detail}:null};
 // Parse pasted coordinate pairs locally. Distinguish malformed coordinates from place names.
 function parseGPS(raw){
  const value=String(raw??"").normalize("NFKC").replace(/−/g,"-").trim();
  const prefix=/^(?:📍\uFE0F?\s*)?GPS\s*:?\s*/i;
  const marked=prefix.test(value)||/^📍/u.test(value);
  const body=value.replace(prefix,"").replace(/^📍\uFE0F?\s*/u,"").trim();
  const looks=marked||/^[-+]?\d+(?:\.\d+)?\s*[,、;]\s*[-+]?/u.test(body);
  if(!looks)return null;
  const m=body.match(/^([-+]?(?:\d+(?:\.\d*)?|\.\d+))\s*[,、;]\s*([-+]?(?:\d+(?:\.\d*)?|\.\d+))$/u);
  if(!m)return {coord:null};
  const coord=[Number(m[1]),Number(m[2])];
  return {coord:coord.every(Number.isFinite)&&Math.abs(coord[0])<=90&&Math.abs(coord[1])<=180?coord:null};
 }
 const formatGPS=coord=>coord.map(n=>String(+n.toFixed(7))).join(", ");
 // Address-like strings should stay in the local address lookup / explicit Maps fallback.
 const addressLike=s=>!!parseGPS(s)||/[市町村].*\d|〒|\d{3}-\d{4}|丁目|番地|\d\s*[-－]\s*\d|^\s*\d+\s|\b(?:street|road|avenue|apartment|apt\.?|zip)\b/i.test(String(s).normalize("NFKC"));
 const bounds=[127.4,26,128.4,26.95];
 const memo=new Map();let queue=Promise.resolve(),last=0;
 const clean=s=>typeof s==="string"?s.trim().slice(0,180):"";
 function unpack(data){const out=[];for(const f of Array.isArray(data?.features)?data.features:[]){const p=f?.properties||{},a=f?.geometry?.coordinates;if(f?.geometry?.type!=="Point"||!Array.isArray(a)||a.length<2||!a.slice(0,2).every(Number.isFinite))continue;
  const [lon,lat]=a;if(lon<bounds[0]||lon>bounds[2]||lat<bounds[1]||lat>bounds[3]||p.countrycode&&String(p.countrycode).toUpperCase()!=="JP")continue;
  const name=clean(p.name);if(!name)continue;const detail=[p.street,p.district,p.locality,p.city,p.county,p.state].map(clean).filter((x,i,a)=>x&&x!==name&&a.indexOf(x)===i).join(" · ");
  if(out.some(x=>normalize(x.text)===normalize(name)&&Math.hypot(x.coord[0]-lat,x.coord[1]-lon)<0.00015))continue;
  out.push({text:name,coord:[lat,lon],kind:"poi",detail});if(out.length>=7)break;
 }return out}
 function lookup(raw){const q=String(raw||"").trim().slice(0,120),k=normalize(q);if(q.length<2||addressLike(q))return Promise.resolve([]);if(memo.has(k))return memo.get(k);
  const task=queue.catch(()=>{}).then(async()=>{const wait=Math.max(0,1100-(Date.now()-last));if(wait)await new Promise(r=>setTimeout(r,wait));const u=new URL("https://photon.komoot.io/api/");u.searchParams.set("q",q);u.searchParams.set("bbox",bounds.join(","));u.searchParams.set("limit","7");
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);last=Date.now();try{const res=await fetch(u.href,{signal:ctl.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!res.ok)throw Error("Place search unavailable");return unpack(await res.json())}finally{clearTimeout(timer)}});
  queue=task.catch(()=>{});memo.set(k,task);task.catch(()=>memo.delete(k));if(memo.size>35)memo.delete(memo.keys().next().value);return task;
 }
 return {catalog,known,lookup,addressLike,unpack,parseGPS,formatGPS};
})();
if(typeof module!=="undefined")module.exports=Places;
if(typeof window!=="undefined")window.Places=Places;
