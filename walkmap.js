/* On-demand pedestrian routing. FOSSGIS / OSRM; map data © OpenStreetMap contributors. */
"use strict";
const WalkMap=(()=>{
 const ROUTER="https://routing.openstreetmap.de/routed-foot/route/v1/driving/";
 const ATTRIBUTION='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
 const pair=p=>p[1].toFixed(6)+","+p[0].toFixed(6);
 const url=(a,b)=>{if(!valid(a)||!valid(b))throw Error("invalid coordinates");return ROUTER+pair(a)+";"+pair(b)+"?overview=full&geometries=geojson&steps=false&alternatives=false&radiuses=80;80"};
 function parse(data){
  const r=data?.routes?.[0], w=data?.waypoints;
  if(data?.code!=="Ok"||!r||!Number.isFinite(r.distance)||r.distance<0||!Number.isFinite(r.duration)||r.duration<0||r.geometry?.type!=="LineString"||!Array.isArray(r.geometry.coordinates)||r.geometry.coordinates.length<2||r.geometry.coordinates.length>20000||!Array.isArray(w)||w.length!==2)throw Error("no walking route");
  const points=r.geometry.coordinates.map(p=>[p[1],p[0]]);
  if(!points.every(valid))throw Error("invalid geometry");
  const snaps=w.map(x=>x?.location?[x.location[1],x.location[0]]:null);
  const gap=w.map(x=>x?.distance);
  if(!snaps.every(valid)||!gap.every(x=>Number.isFinite(x)&&x>=0&&x<=100))throw Error("invalid stop access");
  return {points,metres:Math.round(r.distance),minutes:r.duration===0?0:Math.max(1,Math.ceil(r.duration/60)),duration:r.duration,snaps,gap};
 }
 let lastRequest=0,queue=Promise.resolve(),cache=new Map(),pending=new Map(),active=null,leafletPromise=null;
 async function fetchRoute(a,b){
  const endpoint=url(a,b),hit=cache.get(endpoint);if(hit&&Date.now()-hit.time<300000)return hit.route;if(pending.has(endpoint))return pending.get(endpoint);
  const task=queue.catch(()=>{}).then(async()=>{
   const wait=Math.max(0,1100-(Date.now()-lastRequest));if(wait)await new Promise(r=>setTimeout(r,wait));lastRequest=Date.now();
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
   try{
    const response=await fetch(endpoint,{signal:controller.signal,credentials:"omit",referrerPolicy:"strict-origin-when-cross-origin"});
    if(!response.ok)throw Error("routing "+response.status);
    const result=parse(await response.json());if(cache.size>=12)cache.delete(cache.keys().next().value);
    cache.set(endpoint,{route:result,time:Date.now()});return result;
   }finally{clearTimeout(timer)}
  });
  queue=task;pending.set(endpoint,task);try{return await task}finally{pending.delete(endpoint)}
 }
 function loadLeaflet(){
  if(!leafletPromise){
   leafletPromise=new Promise((resolve,reject)=>{
    const css=document.createElement("link");css.rel="stylesheet";css.href="./vendor/leaflet.css";
    const js=document.createElement("script");js.src="./vendor/leaflet.js";js.async=true;
    const timeout=setTimeout(()=>fail(),12000);let cssReady=false,jsReady=false,settled=false;
    function fail(){if(settled)return;settled=true;clearTimeout(timeout);css.remove();js.remove();reject(Error("map unavailable"))}
    function done(){if(!settled&&cssReady&&jsReady){if(!window.L?.map){fail();return}settled=true;clearTimeout(timeout);resolve(window.L)}}
    css.onload=()=>{cssReady=true;done()};js.onload=()=>{jsReady=true;done()};css.onerror=js.onerror=fail;document.head.append(css,js);
   }).catch(e=>{leafletPromise=null;throw e});
  }
  return leafletPromise
 }
 function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function close(){
  if(!active)return;const a=active;active=null;
  if(a.map){try{a.map.remove()}catch{}}
  a.panel.hidden=true;a.panel.replaceChildren();a.button.setAttribute("aria-expanded","false");a.button.textContent=a.labels.open;
 }
 function attach(parent,options){
  const {from,to,fromLabel,toLabel,departure,labels,googleURL}=options;
  if(!valid(from)||!valid(to))return;
  const block=node("div","walk-block"),button=node("button","secondary wide compact",labels.open);button.type="button";button.setAttribute("aria-expanded","false");
  const note=node("p","tiny walk-privacy",labels.privacy),panel=node("div","walk-panel");panel.hidden=true;block.append(button,note,panel);parent.append(block);
  function external(label,href){const link=node("a","button secondary wide compact",label);link.href=href;link.target="_blank";link.rel="noopener noreferrer";return link}
  function credits(){const line=node("p","tiny walk-credits");const o=node("a",null,"© OpenStreetMap");o.href="https://www.openstreetmap.org/copyright";o.target="_blank";o.rel="noopener noreferrer";const f=node("a",null,"FOSSGIS / OSRM");f.href="https://routing.openstreetmap.de/about.html";f.target="_blank";f.rel="noopener noreferrer";const fix=node("a",null,labels.fix);fix.href="https://www.openstreetmap.org/fixthemap";fix.target="_blank";fix.rel="noopener noreferrer";line.append(o,document.createTextNode(" · "),f,document.createTextNode(" · "),fix);return line}
  button.addEventListener("click",async()=>{
   if(active?.button===button){close();return}
   close();const current={button,panel,labels,map:null};active=current;panel.hidden=false;button.textContent=labels.close;button.setAttribute("aria-expanded","true");
   const status=node("p","hint walk-status",labels.loading);status.setAttribute("role","status");panel.append(status);
   try{
    const result=await fetchRoute(from,to);
    if(active!==current||!panel.isConnected)return;
    status.textContent=labels.estimate;status.className="hint";
    const summary=node("div","walk-summary");summary.append(node("strong",null,"🚶 "+new Intl.NumberFormat(document.documentElement.lang).format(result.metres)+" m · "+result.minutes+" "+labels.minutes),node("p","tiny",labels.routeData));
    panel.prepend(summary);
    const tooLate=departure&&Date.now()+(result.duration+120)*1000>departure;
    if(tooLate)panel.append(node("p","notice",labels.late));
    if(result.gap.some(x=>x>25))panel.append(node("p","notice",labels.snap));
    const legend=node("div","walk-legend");legend.append(node("span","walk-start","● "+fromLabel),node("span","walk-end","● "+toLabel));
    const mapContainer=node("div","walk-map");mapContainer.setAttribute("role","region");mapContainer.setAttribute("aria-label",labels.mapLabel);
    panel.append(mapContainer,legend,credits(),external(labels.google,googleURL));
    try{
      const L=await loadLeaflet();
      if(active!==current||!panel.isConnected)return;
      const map=L.map(mapContainer,{scrollWheelZoom:false,zoomControl:true,attributionControl:true,dragging:true});current.map=map;
      const tileURL=window.OKINAWA_BUS_CONFIG?.walkTileURL||"https://tile.openstreetmap.org/{z}/{x}/{y}.png";
      const tiles=L.tileLayer(tileURL,{maxZoom:19,attribution:ATTRIBUTION,keepBuffer:1,referrerPolicy:"strict-origin-when-cross-origin"});
      let warned=false;tiles.on("tileerror",()=>{if(!warned){warned=true;panel.append(node("p","hint",labels.tileError))}});
      tiles.addTo(map);
      L.polyline(result.points,{color:"#1673ca",weight:5,opacity:0.95,lineJoin:"round"}).addTo(map);
      for(const [i,p] of [from,to].entries()){
       if(result.gap[i]>3)L.polyline([p,result.snaps[i]],{color:"#66747d",weight:3,dashArray:"4 6"}).addTo(map);
       L.circleMarker(p,{radius:9,color:"#fff",weight:3,fillColor:i?"#176b46":"#1673ca",fillOpacity:1}).addTo(map);
      }
      map.fitBounds(L.latLngBounds([...result.points,from,to]),{padding:[22,25],maxZoom:17});
    }catch(e){if(active!==current)return;if(current.map){try{current.map.remove()}catch{}current.map=null}mapContainer.remove();panel.append(node("p","hint",labels.tileError))}
   }catch(e){
    if(active!==current||!panel.isConnected)return;
    panel.replaceChildren(node("p","notice",labels.error),external(labels.google,googleURL),credits());
   }
  });
 }
 return {attach,close,fetchRoute,parse,url};
})();
if(typeof window!=="undefined")window.WalkMap=WalkMap;
if(typeof module!=="undefined")module.exports=WalkMap;
