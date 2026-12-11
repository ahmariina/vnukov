import {makeMapPoster,makeTripPoster,openPosterPreview} from './export.js?v=28';
// Vector geography: Natural Earth via world-atlas and bundled public hydrology; trip coordinates stay local.
let version=0, cleanup=null, geographyPromise, hydroPromise;
function hydro(){if(!hydroPromise){const files=[...Array.from({length:4},(_,i)=>'hydro-0-'+i),...Array.from({length:6},(_,i)=>'hydro-1-'+i)];hydroPromise=Promise.all(files.map(n=>fetch('./geo/'+n+'.json').then(r=>{if(!r.ok)throw Error('hydro data');return r.json()}))).then(parts=>parts.flatMap(p=>p.features)).catch(e=>{hydroPromise=null;throw e});}return hydroPromise;}
export function disposeMap(){version++;if(cleanup){cleanup();cleanup=null}}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const valid=p=>p.latitude!=null&&p.longitude!=null&&Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude))&&Math.abs(Number(p.latitude))<=90&&Math.abs(Number(p.longitude))<=180;
const unique=pts=>{const m=new Map();for(const p of pts){const key=Number(p.latitude).toFixed(5)+','+Number(p.longitude).toFixed(5);if(!m.has(key))m.set(key,[]);m.get(key).push(p)}return [...m.values()]};
const NS='http://www.w3.org/2000/svg';
const normCountry=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const countryAliases={'United States of America':'US','Russian Federation':'RU','Russia':'RU','United Kingdom':'GB','Czech Republic':'CZ','South Korea':'KR','North Korea':'KP','Dem. Rep. Congo':'CD','Congo':'CG','Dominican Rep.':'DO','Bosnia and Herz.':'BA','Central African Rep.':'CF','Eq. Guinea':'GQ','S. Sudan':'SS','Ivory Coast':'CI','Myanmar':'MM','Burma':'MM','East Timor':'TL','Turkey':'TR','Vietnam':'VN','Laos':'LA','Syria':'SY','Iran':'IR','Venezuela':'VE','Bolivia':'BO','Tanzania':'TZ','Moldova':'MD','Brunei':'BN','Taiwan':'TW','Palestine':'PS','Kosovo':'XK','Macedonia':'MK','Swaziland':'SZ','Solomon Is.':'SB','Falkland Is.':'FK','United States':'US','США':'US','Великобритания':'GB','Англия':'GB','ОАЭ':'AE','Чехия':'CZ','Южная Корея':'KR','КНДР':'KP','РФ':'RU','Российская Федерация':'RU','Белоруссия':'BY','Молдавия':'MD','Киргизия':'KG','Вьетнам':'VN','Турция':'TR'};
const regionCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
function countryIndex(features,d3){
 const localized=new Map(),featureByName=new Map(),featureByCode=new Map(),info=new Map(),cache=new WeakMap();
 let en,ru;try{en=new Intl.DisplayNames(['en'],{type:'region'});ru=new Intl.DisplayNames(['ru'],{type:'region'})}catch{}
 for(const code of regionCodes)for(const name of [code,en?.of(code),ru?.of(code)])if(name)localized.set(normCountry(name),code);
 for(const [name,code] of Object.entries(countryAliases))localized.set(normCountry(name),code);
 for(const f of features){const name=f.properties?.name||'',code=String(f.id)==='643'?'RU':localized.get(normCountry(name));const label=code?ru?.of(code)||name:name;info.set(f,{name:label||name,code});for(const n of [name,label,f.id])if(n!=null)featureByName.set(normCountry(n),f);if(code&&!featureByCode.has(code))featureByCode.set(code,f);}
 function resolve(p){if(cache.has(p))return cache.get(p);let f=null;for(const value of [p.country_code,p.country]){const k=normCountry(value);if(!k)continue;f=featureByCode.get(localized.get(k))||featureByName.get(k);if(f)break;}if(!f&&valid(p))f=features.find(f=>d3.geoContains(f,[Number(p.longitude),Number(p.latitude)]))||null;f=f||null;cache.set(p,f);return f;}
 return {resolve,info,russia:features.find(f=>String(f.id)==='643')||featureByCode.get('RU')};
}
function travelDate(t){const date=d=>String(d).split('-').reverse().join('.');if(t.start_date)return date(t.start_date)+(t.end_date&&t.end_date!==t.start_date?' — '+date(t.end_date):'');if(t.trip_month){const names=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];return (names[Number(t.trip_month)-1]||'')+' '+t.year;}return String(t.year||'Дата не указана');}
const travelOrder=t=>t.start_date||String(t.year||'0000')+'-'+String(t.trip_month||0).padStart(2,'0')+'-00';
const visitLabel=n=>n+' '+(n%100>=11&&n%100<=14?'поездок':n%10===1?'поездка':n%10>=2&&n%10<=4?'поездки':'поездок');
const brandIcon="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><defs><clipPath id=\"clip\"><rect width=\"64\" height=\"64\" rx=\"18\"/></clipPath><linearGradient id=\"warm\" x1=\"0\" y1=\"0\" x2=\".7\" y2=\"1\"><stop stop-color=\"#ffac64\"/><stop offset=\".46\" stop-color=\"#ff8254\"/><stop offset=\"1\" stop-color=\"#e78fa9\"/></linearGradient><radialGradient id=\"cool\" cx=\".35\" cy=\".87\" r=\".59\"><stop stop-color=\"#568bdc\"/><stop offset=\".55\" stop-color=\"#819eb9\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"#a18caf\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"mist\" cx=\".62\" cy=\".99\" r=\".45\"><stop stop-color=\"#e2dce2\" stop-opacity=\".86\"/><stop offset=\"1\" stop-color=\"#e2dce2\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"sun\" cx=\".16\" cy=\".26\" r=\".55\"><stop stop-color=\"#ffba6e\"/><stop offset=\"1\" stop-color=\"#ffba6e\" stop-opacity=\"0\"/></radialGradient></defs><g clip-path=\"url(#clip)\"><rect width=\"64\" height=\"64\" fill=\"url(#warm)\"/><rect width=\"64\" height=\"64\" fill=\"url(#sun)\"/><rect width=\"64\" height=\"64\" fill=\"url(#cool)\"/><rect width=\"64\" height=\"64\" fill=\"url(#mist)\"/></g><g stroke=\"#fffdf8\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"><path d=\"M22 43C38 43 42 32 33 29S18 32 20 24C22 17 33 17 42 17\"/><circle cx=\"18\" cy=\"43\" r=\"4.3\"/><path d=\"M40 11l8 6-8 6\"/></g></svg>";
function placeCount(n){return n+' '+(n%100>=11&&n%100<=14?'мест':n%10===1?'место':n%10>=2&&n%10<=4?'места':'мест');}
function svgEl(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(k!=='xmlns')n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n}
// Regional overview: equidistant cylindrical projection, 40° standard parallel.
// Rotate longitude so the date line does not split Russia; use the same projection
// for the country silhouette, administrative boundaries, markers and exports.
function russiaProjection(d3,feature){
 const factor=Math.cos(40*Math.PI/180);
 const raw=(lambda,phi)=>[lambda*factor,phi];
 raw.invert=(x,y)=>[x/factor,y];
 return d3.geoProjection(raw).rotate([-100,0]).precision(.15).fitExtent([[36,36],[964,524]],feature);
}
function geography(){
 if(!geographyPromise)geographyPromise=Promise.all([
 fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json').then(r=>{if(!r.ok)throw Error('map data');return r.json()}),
 import('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/+esm'),
 import('https://cdn.jsdelivr.net/npm/d3-geo@3.1.1/+esm')
 ]).then(([data,topo,d3])=>({features:topo.feature(data,data.objects.countries).features.filter(f=>String(f.id)!=='010'),d3})).catch(e=>{geographyPromise=null;throw e});
 return geographyPromise;
}
let russiaRegionsPromise;
function russiaRegions(d3){
 if(!russiaRegionsPromise)russiaRegionsPromise=(async()=>{
  const urls=['https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/9469f09/releaseData/gbOpen/RUS/ADM1/geoBoundaries-RUS-ADM1_simplified.geojson','https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/RUS/ADM1/geoBoundaries-RUS-ADM1_simplified.geojson'];
  for(const url of urls){try{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)continue;const data=await r.json();if(!Array.isArray(data.features)||data.features.length<80)continue;
   return data.features.filter(f=>f.geometry?.type==='Polygon'||f.geometry?.type==='MultiPolygon').map(f=>{const fix=coords=>d3.geoArea({type:'Polygon',coordinates:coords})>2*Math.PI?coords.map(ring=>ring.slice().reverse()):coords;const g=f.geometry;return {...f,geometry:{...g,coordinates:g.type==='Polygon'?fix(g.coordinates):g.coordinates.map(fix)}}});
  }catch{}}
  throw Error('Не удалось загрузить границы регионов.');
 })().catch(e=>{russiaRegionsPromise=null;throw e;});
 return russiaRegionsPromise;
}
const frequencyPalette=['#f1f3f6','#ffccad','#ffa06c','#f47436','#dc4817','#ab2c0d'];
const frequencyBand=n=>n<=0?0:n===1?1:n===2?2:n<=4?3:n<=7?4:5;

export function showTravelMap(root,trips,onTrip,{filter=true,route=false}={}){
 disposeMap();const v=version;const section=el('section',null,'map-section atlas-map');root.append(section);
 const bar=el('div',null,'atlas-toolbar');section.append(bar);
 const year=el('select');year.setAttribute('aria-label','Год путешествий');year.append(new Option('Все годы',''));for(const y of [...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a))year.append(new Option(String(y),String(y)));if(filter)bar.append(year);
 const modes=el('div',null,'map-modes');bar.append(modes);
 const actions=el('div',null,'map-actions');bar.append(actions);
 const frequencyBtn=null;
 const exportBtn=el('button','Экспорт карты','map-action');exportBtn.type='button';if(!route)actions.append(exportBtn);
 const collageBtn=route?el('button','Карточка путешествия','map-action map-collage'):null;if(collageBtn){collageBtn.type='button';actions.append(collageBtn);}
 const openBtn=el('button','⛶','map-action map-expand');openBtn.type='button';openBtn.setAttribute('aria-label','Открыть карту на весь экран');openBtn.title='На весь экран';actions.append(openBtn);
 const canvas=el('div',null,'atlas-canvas');section.append(canvas);const svg=svgEl('svg',{xmlns:NS,viewBox:'0 0 1000 560',role:'group','aria-label':'Карта посещённых мест',preserveAspectRatio:'xMidYMid meet'});canvas.append(svg);
 const previews=el('div',null,'map-previews');canvas.append(previews);
 const tools=el('div',null,'atlas-zoom');tools.hidden=true;canvas.append(tools);for(const [label,factor] of [['+',.75],['−',1.33]]){const b=el('button',label);b.type='button';b.setAttribute('aria-label',label==='+'?'Приблизить':'Отдалить');b.onclick=()=>zoom(factor,.5,.5);tools.append(b)}
 const popup=el('div',null,'atlas-popup atlas-popup-anchored');popup.hidden=true;canvas.append(popup);
 const footer=el('div',null,'atlas-footer');section.append(footer);const status=el('span','Загружаем карту…');status.setAttribute('role','status');const legend=el('span',null,'frequency-legend');legend.hidden=true;for(const [j,label] of ['0','1','2','3–4','5–7','8+'].entries()){const item=el('span',null,'frequency-key');const swatch=el('i',null,'frequency-band');swatch.style.backgroundColor=frequencyPalette[j];item.append(swatch,el('span',label));legend.append(item);}legend.setAttribute('aria-label','Количество путешествий по странам');const credit=el('span','Natural Earth','atlas-credit');footer.append(status,legend,credit);
 let mode=route?'all':'world',frequency=false,data=null,index=null,groups=[],countryVisits=new Map(),projection=null,box=[0,0,1000,560],initial=box.slice(),full=false,dialog=null,drag=null,suppress=false,previousOverflow='',frame=0,settleTimer=0,previewEnabled=false,previewNodes=new Map(),activePreviews=[],previewSelectionDirty=true;
 const selectedTrips=()=>trips.filter(t=>!year.value||String(t.year)===year.value);
 const inRussia=p=>Boolean(index?.russia&&index.resolve(p)===index.russia);
 function getGroups(){return unique(selectedTrips().flatMap(t=>(t.geo||[]).filter(p=>valid(p)&&(mode!=='ru'||inRussia(p))).map(p=>({...p,tripId:t.id,tripTitle:t.title,year:t.year}))))}
 function countCountries(){countryVisits=new Map();for(const t of selectedTrips())for(const p of [...(t.geo||[]),...String(t.country||'').split(',').map(country=>({country:country.trim()})).filter(p=>p.country)]){const f=index.resolve(p);if(!f)continue;let visits=countryVisits.get(f);if(!visits)countryVisits.set(f,visits=new Map());let visit=visits.get(t.id);if(!visit)visits.set(t.id,visit={trip:t,places:new Set()});if(p.name)visit.places.add(p.name);}}
 function queueDraw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(v===version)drawMarkers(null,false)});clearTimeout(settleTimer);settleTimer=setTimeout(()=>{if(v===version)drawMarkers(null,true)},140);}
 function setBox(b,immediate=false){box=b;svg.setAttribute('viewBox',b.join(' '));if(immediate)drawMarkers();else queueDraw()}
 function zoom(f,x,y){const w=Math.max(initial[2]/18,Math.min(initial[2]*2,box[2]*f));const h=w*box[3]/box[2];setBox([box[0]+(box[2]-w)*x,box[1]+(box[3]-h)*y,w,h]);popup.hidden=true}
 let markerLayer,localLayer,localData=null,regionLayer=null,regionFeatures=null,regionLoading=false,popupAnchor=null,projectedGroups=[];const measure=document.createElement('canvas').getContext('2d'),textWidths=new Map();
 function screenPoint(xy){const r=svg.getBoundingClientRect(),cr=canvas.getBoundingClientRect(),k=Math.min(r.width/box[2],r.height/box[3]);return [r.left-cr.left+(r.width-box[2]*k)/2+(xy[0]-box[0])*k,r.top-cr.top+(r.height-box[3]*k)/2+(xy[1]-box[1])*k];}
 function positionPopup(){if(popup.hidden||!popupAnchor||!projection)return;const [x,y]=screenPoint(popupAnchor),cr=canvas.getBoundingClientRect();if(x<0||y<0||x>cr.width||y>cr.height){popup.hidden=true;return;}const w=popup.offsetWidth,h=popup.offsetHeight;const left=Math.max(8,Math.min(cr.width-w-8,x-w/2));const above=y-h-22>=8;const top=above?y-h-22:Math.max(8,Math.min(cr.height-h-8,y+22));popup.style.left=left+'px';popup.style.top=top+'px';popup.style.setProperty('--anchor-x',Math.max(12,Math.min(w-12,x-left))+'px');popup.dataset.side=above?'above':'below';}
 function photoStack(t){const stack=el('span',null,'photo-stack');const urls=[...new Set([t.cover,...(t.photos||[]).map(p=>p.url)].filter(Boolean))].slice(0,3);for(const [i,url] of urls.entries()){const img=el('img');img.src=url;img.decoding='async';img.alt=i?'':'Фото путешествия';img.style.setProperty('--stack-i',i);stack.append(img)}return stack;}
 function resetPreviews(){for(const n of previewNodes.values())n.remove();previewNodes.clear();activePreviews=[];previewEnabled=false;previewSelectionDirty=true;}
 function renderPreviews(visible,scale,occupied,settled){if(route||frequency){previews.hidden=true;return;}const was=previewEnabled;const zoomRatio=box[2]/initial[2];if(previewEnabled?zoomRatio>=.38:zoomRatio<=.26)previewEnabled=!previewEnabled;previews.hidden=!previewEnabled;if(!previewEnabled)return;
  if(!was)previewSelectionDirty=true;
  const cr=canvas.getBoundingClientRect();
  if(settled||previewSelectionDirty){const candidates=new Map(),placed=[];for(const {g,xy} of visible)for(const p of g){const t=trips.find(t=>t.id===p.tripId);if(t&&!candidates.has(t.id)&&(t.cover||(t.photos||[]).some(p=>p.url)))candidates.set(t.id,{t,xy});}
   const previous=new Set(activePreviews.map(x=>x.t.id));const ordered=[...candidates.values()].sort((a,b)=>Number(previous.has(b.t.id))-Number(previous.has(a.t.id)));activePreviews=[];
   for(const item of ordered){const [x,y]=screenPoint(item.xy),b=[x-59,y-118,x+59,y-18];if(b[0]<8||b[1]<8||b[2]>cr.width-8||b[3]>cr.height-8||placed.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))continue;activePreviews.push(item);placed.push(b);}
   const active=new Set(activePreviews.map(x=>x.t.id));for(const [id,n] of previewNodes)n.hidden=!active.has(id);
   previewSelectionDirty=false;
  }
  for(const {t,xy} of activePreviews){let btn=previewNodes.get(t.id);if(!btn){btn=el('button',null,'map-photo-preview');btn.type='button';btn.append(photoStack(t),el('strong',t.title),el('small',String(t.year)));btn.onclick=()=>{closeFull();onTrip(t.id)};previews.append(btn);previewNodes.set(t.id,btn);}const [x,y]=screenPoint(xy);btn.hidden=false;btn.style.transform='translate3d('+Math.round(x-59)+'px,'+Math.round(y-118)+'px,0)';}
 }
 function initPopup(title,anchor){popupAnchor=anchor;popup.classList.remove('country-popup','place-popup');popup.replaceChildren();const close=el('button','×','popup-close');close.type='button';close.setAttribute('aria-label','Закрыть');close.onclick=()=>popup.hidden=true;popup.append(close,el('strong',title));}
 function revealPopup(){popup.hidden=false;positionPopup();requestAnimationFrame(positionPopup)}
 function showPopup(g){const p=g[0];initPopup(p.name,projection([Number(p.longitude),Math.max(-89.5,Math.min(89.5,Number(p.latitude)))]));popup.classList.add('place-popup');const visits=[...new Map(g.map(x=>[x.tripId,x])).values()].sort((a,b)=>travelOrder(trips.find(t=>t.id===b.tripId)||b).localeCompare(travelOrder(trips.find(t=>t.id===a.tripId)||a)));popup.append(el('small',visitLabel(visits.length),'place-visit-count'));const list=el('div',null,'place-visit-list');for(const x of visits){const b=el('button',null,'place-visit');b.type='button';const t=trips.find(t=>t.id===x.tripId);if(t&&(t.cover||(t.photos||[]).some(p=>p.url)))b.append(photoStack(t));else{const thumb=el('span',null,'place-thumb-empty');thumb.textContent='↗';b.append(thumb);}const meta=el('span',null,'place-visit-meta');meta.append(el('strong',x.tripTitle),el('small',t?travelDate(t):String(x.year)));b.append(meta,el('span','↗','place-visit-arrow'));b.onclick=()=>{closeFull();onTrip(x.tripId)};list.append(b)}popup.append(list);revealPopup()}

 function showCountry(f,anchor){if(suppress)return;initPopup(index.info.get(f)?.name||f.properties?.name||'Страна',anchor);popup.classList.add('country-popup');const visits=[...(countryVisits.get(f)?.values()||[])].sort((a,b)=>travelOrder(b.trip).localeCompare(travelOrder(a.trip)));popup.append(el('small',visits.length?visitLabel(visits.length):'Пока нет посещений','country-visit-count'));const list=el('div',null,'country-visit-list');for(const {trip,places} of visits){const b=el('button',null,'country-visit');b.type='button';b.append(el('small',travelDate(trip)),el('span',trip.title,'country-trip-name'));if(places.size)b.append(el('span',[...places].join(' · '),'country-trip-places'));b.onclick=()=>{closeFull();onTrip(trip.id)};list.append(b)}popup.append(list);revealPopup();}
 function countryAnchor(f,e){const path=data.d3.geoPath(projection);if(e&&Number.isFinite(e.clientX)){const r=svg.getBoundingClientRect(),k=Math.min(r.width/box[2],r.height/box[3]);return [box[0]+(e.clientX-r.left-(r.width-box[2]*k)/2)/k,box[1]+(e.clientY-r.top-(r.height-box[3]*k)/2)/k];}const c=path.centroid(f);return c.every(Number.isFinite)?c:[box[0]+box[2]/2,box[1]+box[3]/2];}

 function drawMarkers(exportSize=null,settled=true){
  if(!markerLayer||!projection)return;markerLayer.replaceChildren();if(frequency){previews.hidden=true;if(!exportSize)positionPopup();return;}
  const r=exportSize||svg.getBoundingClientRect(),px=Math.max(.001,Math.min((r.width||1000)/box[2],(r.height||560)/box[3])),scale=1/px;
  const factor=exportSize?(route?1.12:1.65):1,fontSize=(route?30:12)*factor,markerRadius=(route?10:4.7)*factor,haloRadius=(route?17:9)*factor,markerStroke=(route?3:1.8)*factor,labelGap=(route?23:14)*factor;
  const visible=projectedGroups;
  const inside=([x,y],pad=0)=>x>=box[0]+pad&&x<=box[0]+box[2]-pad&&y>=box[1]+pad&&y<=box[1]+box[3]-pad;
  if(route){
   const ordered=(trips[0]?.geo||[]).slice().sort((a,b)=>(a.position||0)-(b.position||0));
   for(let i=1;i<ordered.length;i++){const a=ordered[i-1],b=ordered[i];if(!valid(a)||!valid(b))continue;
    const A=projection([Number(a.longitude),Math.max(-89.5,Math.min(89.5,Number(a.latitude)))]),B=projection([Number(b.longitude),Math.max(-89.5,Math.min(89.5,Number(b.latitude)))]);
    if(!A||!B||![...A,...B].every(Number.isFinite))continue;
    const d=Math.hypot(B[0]-A[0],B[1]-A[1]);if(d<scale*2||Math.abs(B[0]-A[0])>650)continue;
    if(mode==='ru'&&![a,b].every(inRussia))continue;
    const dx=B[0]-A[0],dy=B[1]-A[1],sign=dx<0?-1:1,bulge=d*.7;
    const cx=(A[0]+B[0])/2+sign*dy/d*bulge,cy=(A[1]+B[1])/2-sign*dx/d*bulge;
    markerLayer.append(svgEl('path',{d:'M'+A.join(' ')+' Q'+cx+' '+cy+' '+B.join(' '),fill:'none',stroke:'#174ee8','stroke-width':5.5*factor*scale,'stroke-dasharray':(13*factor*scale)+' '+(9*factor*scale),'stroke-linecap':'round','pointer-events':'none',opacity:.88}));
   }
  }
  const occupied=visible.filter(p=>inside(p.xy)).map(({xy:[x,y]})=>[x-(haloRadius+2)*scale,y-(haloRadius+2)*scale,x+(haloRadius+2)*scale,y+(haloRadius+2)*scale]);
  const intersects=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const ctx=measure;if(ctx)ctx.font='600 '+fontSize+'px Arial, sans-serif';
  const labels=svgEl('g',{class:'map-city-labels','pointer-events':'none','aria-hidden':'true',focusable:'false'});const maxVisits=Math.max(1,...groups.map(g=>new Set(g.map(p=>p.tripId)).size));
  for(const {g,xy:[x,y]} of visible){
   if(!inside([x,y],-25*scale))continue;const p=g[0],mark=svgEl('g',{transform:'translate('+x+' '+y+') scale('+scale+')',tabindex:'0',role:'button','aria-label':p.name});
   const n=new Set(g.map(p=>p.tripId)).size,strength=maxVisits===1?1:(n-1)/(maxVisits-1);const alpha=frequency ? .30+.70*strength:1;
    mark.append(svgEl('circle',{r:frequency?haloRadius*(.65+.65*strength):haloRadius,fill:'#ff6234',opacity:frequency ? .08+.17*strength:.15}),svgEl('circle',{r:frequency?markerRadius*(.65+.55*strength):markerRadius,fill:'#ff6234','fill-opacity':alpha,stroke:'#fff','stroke-width':markerStroke}));
   mark.addEventListener('click',e=>{e.stopPropagation();if(suppress)return;if(!full)openFull();showPopup(g)});
   mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!full)openFull();showPopup(g)}});markerLayer.append(mark);
   if(!inside([x,y],8*scale))continue;
   const widthKey=fontSize+'|'+p.name;if(!textWidths.has(widthKey))textWidths.set(widthKey,ctx?ctx.measureText(p.name).width:p.name.length*fontSize*.6);const w=(textWidths.get(widthKey)+12)*scale,h=(fontSize+6)*scale;
   const candidates=[[x-w/2,y-labelGap*scale-h],[x+labelGap*scale,y-h/2],[x-w-labelGap*scale,y-h/2],[x-w/2,y+labelGap*scale]];
   for(const [lx,ly] of candidates){const b=[lx,ly,lx+w,ly+h];if(!inside([b[0],b[1]],3*scale)||!inside([b[2],b[3]],3*scale)||occupied.some(q=>intersects(b,q)))continue;
    occupied.push(b);labels.append(svgEl('text',{x:lx+w/2,y:ly+(fontSize+1)*scale,'text-anchor':'middle','pointer-events':'none',focusable:'false',style:'-webkit-user-select:none;user-select:none;pointer-events:none',fill:'#19344f',stroke:'#f7faff','stroke-width':(route?4:2.8)*scale,'stroke-linejoin':'round','paint-order':'stroke','font-size':fontSize*scale,'font-weight':600,'font-family':'Arial, sans-serif'},p.name));break;
   }
  }
  markerLayer.append(labels);if(!exportSize){renderPreviews(visible,scale,occupied,settled);positionPopup();}
 }
 function paintLocal(){if(!localLayer||!projection)return;localLayer.replaceChildren();if(!localData||mode!=='all'||!route)return;const path=data.d3.geoPath(projection);for(const f of localData){const d=path(f);if(!d)continue;const polygon=f.geometry.type==='Polygon'||f.geometry.type==='MultiPolygon';localLayer.append(svgEl('path',{d,fill:polygon?'#bad7ed':'none',stroke:'#9ebed6','stroke-width':polygon ? .85 : 1.15,'vector-effect':'non-scaling-stroke','stroke-linejoin':'round','stroke-linecap':'round'}))}}
 let localPromise=null;
 function loadLocal(){if(localPromise)return localPromise;const pts=(trips[0]?.geo||[]).filter(valid);if(!pts.length)return Promise.resolve();const lats=pts.map(p=>Number(p.latitude)),lons=pts.map(p=>Number(p.longitude)),south=Math.min(...lats)-4,north=Math.max(...lats)+4,west=Math.min(...lons)-7,east=Math.max(...lons)+7;
 function orient(ring,outer){let area=0;for(let i=1;i<ring.length;i++)area+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];return (outer?area>0:area<0)?ring.slice().reverse():ring;}
 function normalize(f){const g=f.geometry;return {...f,geometry:g.type==='Polygon'?{...g,coordinates:g.coordinates.map((r,i)=>orient(r,i===0))}:g.type==='MultiPolygon'?{...g,coordinates:g.coordinates.map(p=>p.map((r,i)=>orient(r,i===0)))}:g};}
 function near(f){let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;function scan(a){if(typeof a[0]==='number'){minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);minY=Math.min(minY,a[1]);maxY=Math.max(maxY,a[1]);}else for(const v of a)scan(v);}scan(f.geometry.coordinates);return maxY>=south&&minY<=north&&(east-west>180||maxX>=west&&minX<=east||maxX+360>=west&&minX+360<=east||maxX-360>=west&&minX-360<=east);}
 if(v===version&&mode==='all')status.textContent='Загружаем географические детали…';
 localPromise=hydro().then(features=>{localData=features.filter(near).map(normalize);if(v===version&&mode==='all'){paintLocal();status.textContent='';}}).catch(()=>{localPromise=null;if(v===version&&mode==='all')status.textContent='Не удалось загрузить озёра и реки. Обновите страницу.'});return localPromise;}
 function paintRegions(){if(!regionLayer||!projection||mode!=='ru'||!regionFeatures)return;regionLayer.replaceChildren();const path=data.d3.geoPath(projection);for(const f of regionFeatures){const d=path(f);if(d)regionLayer.append(svgEl('path',{d,fill:'none',stroke:'#527ba0','stroke-width':'.42','stroke-linejoin':'round','stroke-linecap':'round','vector-effect':'non-scaling-stroke'}));}}
 function requestRegions(){if(regionFeatures){paintRegions();return;}if(regionLoading)return;regionLoading=true;status.textContent='Загружаем регионы…';russiaRegions(data.d3).then(features=>{regionFeatures=features;if(v===version&&mode==='ru'){paintRegions();status.textContent='';credit.textContent='Natural Earth · geoBoundaries / © OpenStreetMap';}}).catch(()=>{if(v===version&&mode==='ru')status.textContent='Границы регионов не загрузились. Переключите карту и повторите.'}).finally(()=>{regionLoading=false;});}
 function redraw(){if(!data||v!==version)return;groups=getGroups();countCountries();popup.hidden=true;resetPreviews();legend.hidden=!frequency;section.classList.toggle('frequency-map',frequency);
 const {d3,features}=data;const coords=groups.map(g=>[Number(g[0].longitude),Math.max(-89.5,Math.min(89.5,Number(g[0].latitude)))]);
 let rotation=0;if(mode==='ru')rotation=-100;else if(mode==='all'&&coords.length){const rad=Math.PI/180;rotation=-Math.atan2(coords.reduce((a,p)=>a+Math.sin(p[0]*rad),0),coords.reduce((a,p)=>a+Math.cos(p[0]*rad),0))/rad}
 projection=mode==='ru'&&index.russia?russiaProjection(d3,index.russia):d3.geoNaturalEarth1().rotate([rotation,0]).fitExtent([[10,10],[990,550]],{type:'Sphere'});
 projectedGroups=groups.map(g=>({g,xy:projection([Number(g[0].longitude),Math.max(-89.5,Math.min(89.5,Number(g[0].latitude)))])})).filter(p=>p.xy&&p.xy.every(Number.isFinite));const path=d3.geoPath(projection);svg.replaceChildren();
 const lands=svgEl('g',{fill:route&&mode==='all'?'#f0f3ed':'#adc9eb',stroke:route&&mode==='all'?'#c6d6df':'#fff','stroke-width':'.65','stroke-linejoin':'round'});
 const shown=mode==='ru'?features.filter(f=>f===index.russia):features;
  const frequencyColor=n=>frequencyPalette[frequencyBand(n)];
  for(const f of shown){const d=path(f);if(!d)continue;const n=countryVisits.get(f)?.size||0;const attrs={d,'vector-effect':'non-scaling-stroke'};
   if(frequency){const shade=frequencyColor(n,f),outline=n?'#'+[1,3,5].map(i=>Math.round(parseInt(shade.slice(i,i+2),16)*.79).toString(16).padStart(2,'0')).join(''):'#b6c4d9';Object.assign(attrs,{fill:shade,stroke:outline,'stroke-width':n?'.9':'.65',style:'--country-outline:'+outline});}
   const land=svgEl('path',attrs);if(!route){land.setAttribute('class','country-path');land.setAttribute('role','button');land.setAttribute('aria-label',(index.info.get(f)?.name||f.properties?.name||'Страна')+' · '+visitLabel(n));if(n)land.setAttribute('tabindex','0');land.addEventListener('click',e=>{e.stopPropagation();if(!suppress)showCountry(f,countryAnchor(f,e))});land.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showCountry(f,countryAnchor(f))}});}lands.append(land);
  }if(frequency){for(const node of Array.from(lands.children)){if(node.getAttribute('stroke-width')==='.9')lands.append(node);}}svg.append(lands);
 regionLayer=svgEl('g',{'pointer-events':'none',opacity:'.84'});svg.append(regionLayer);if(mode==='ru')paintRegions();
 localLayer=svgEl('g',{'pointer-events':'none'});svg.append(localLayer);paintLocal();markerLayer=svgEl('g');svg.append(markerLayer);
 let points=coords.map(projection);
 if(mode==='ru'&&index.russia)initial=[0,0,1000,560];
 else if(mode!=='world'&&points.length){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;const w=Math.min(1000,Math.max(route?(points.length>1?7:22):145,(Math.max(...xs)-Math.min(...xs))*(route?2:1.55),(Math.max(...ys)-Math.min(...ys))*(route?2.3:1.8)*1000/560));initial=[cx-w/2,cy-w*560/2000,w,w*560/1000]}else initial=[0,0,1000,560];
 setBox(initial.slice(),true);status.textContent='';credit.textContent=mode==='ru'&&regionFeatures?'Natural Earth · geoBoundaries / © OpenStreetMap':'Natural Earth';if(mode==='ru')requestRegions();if(route&&mode==='all')loadLocal();
 }
 function openFull(){if(full||v!==version)return;full=true;dialog=el('dialog',null,'atlas-dialog');dialog.setAttribute('aria-label','Полноэкранная карта');document.body.append(dialog);dialog.append(section);previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';openBtn.textContent='×';openBtn.title='Закрыть карту';openBtn.setAttribute('aria-label','Закрыть полноэкранную карту');tools.hidden=false;dialog.addEventListener('cancel',e=>{e.preventDefault();closeFull()});dialog.showModal();requestAnimationFrame(()=>drawMarkers());}
 function closeFull(){if(!full)return;full=false;popup.hidden=true;tools.hidden=true;root.append(section);dialog.close();dialog.remove();dialog=null;document.body.style.overflow=previousOverflow;openBtn.textContent='⛶';openBtn.title='На весь экран';openBtn.setAttribute('aria-label','Открыть карту на весь экран');requestAnimationFrame(()=>drawMarkers())}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>drawMarkers()):null;observer?.observe(svg);cleanup=()=>{observer?.disconnect();if(frame)cancelAnimationFrame(frame);clearTimeout(settleTimer);closeFull();section.remove()};
 openBtn.onclick=()=>full?closeFull():openFull();
 svg.addEventListener('click',()=>{if(suppress)return;if(!full)openFull();else popup.hidden=true});
 svg.addEventListener('wheel',e=>{if(!full)return;e.preventDefault();const r=svg.getBoundingClientRect(),k=Math.min(r.width/box[2],r.height/box[3]),w=box[2]*k,h=box[3]*k;zoom(Math.exp(Math.max(-150,Math.min(150,e.deltaY))*.0025),Math.max(0,Math.min(1,(e.clientX-r.left-(r.width-w)/2)/w)),Math.max(0,Math.min(1,(e.clientY-r.top-(r.height-h)/2)/h)))},{passive:false});
 svg.addEventListener('selectstart',e=>e.preventDefault());
 svg.addEventListener('dragstart',e=>e.preventDefault());
 svg.addEventListener('pointerdown',e=>{if(!full||e.target.closest('g[role=button]'))return;drag={x:e.clientX,y:e.clientY,b:box.slice()};suppress=false;});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!suppress&&Math.abs(dx)+Math.abs(dy)<=4)return;if(!suppress){suppress=true;svg.setPointerCapture(e.pointerId);}const r=svg.getBoundingClientRect(),k=Math.max(drag.b[2]/r.width,drag.b[3]/r.height);setBox([drag.b[0]-dx*k,drag.b[1]-dy*k,drag.b[2],drag.b[3]]);popup.hidden=true});
 for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave'])svg.addEventListener(type,()=>{drag=null;setTimeout(()=>suppress=false,0)});
 function snapshot(width,height,fitRoute=false){
  const oldMode=mode,oldBox=box.slice();
  try{
   if(fitRoute){mode='all';redraw();const ratio=width/height,cx=box[0]+box[2]/2,cy=box[1]+box[3]/2,w=Math.max(box[2],box[3]*ratio),h=w/ratio;setBox([cx-w/2,cy-h/2,w,h],true);}
   drawMarkers({width,height});
   const copy=svg.cloneNode(true);if(fitRoute){const land=copy.firstElementChild;if(land?.getAttribute('fill')==='#f0f3ed')land.setAttribute('fill','#ffffff');}if(frequency||fitRoute){copy.prepend(svgEl('rect',{x:box[0],y:box[1],width:box[2],height:box[3],fill:frequency?'#f7faff':'#ffffff'}));}copy.setAttribute('width',width);copy.setAttribute('height',height);copy.removeAttribute('role');return copy;
  }finally{if(fitRoute){mode=oldMode;redraw();setBox(oldBox)}else drawMarkers();}
 }
 const modeLabel=()=>({world:'Мир',ru:'Россия',all:'Маршрут'})[mode]+(frequency?' · Частота посещений':'');
 async function runExport(){if(!data||exportBtn.disabled)return;popup.hidden=true;try{const shot=snapshot(1800,680);const period=year.value||'Все годы',count=groups.length,caption=modeLabel()+(mode==='ru'&&regionFeatures?' · geoBoundaries':'');openPosterPreview({title:'Карта путешествий',description:'Изображение карты за выбранный период.',wide:true,generate:()=>makeMapPoster({svg:shot,icon:brandIcon,period,count,mode:caption,localCredit:mode==='ru'&&Boolean(regionFeatures)})});}catch(e){status.textContent=e?.message||'Не удалось создать изображение.'}}
 exportBtn.onclick=runExport;if(collageBtn)collageBtn.onclick=()=>{popup.hidden=true;const trip=trips[0];openPosterPreview({title:'Карточка путешествия',description:'Фотографии, карта маршрута и воспоминания.',generate:async()=>{if(!data)throw Error('Карта ещё загружается. Откройте предпросмотр повторно.');let shot=null;if((trip.geo||[]).some(valid)){await loadLocal();if(v!==version)throw Error('Путешествие закрыто.');shot=snapshot(984,400,true);}return makeTripPoster({icon:brandIcon,trip,svg:shot,localCredit:false});}});};
 for(const [id,label] of (route?[['all','Маршрут'],['world','Мир'],['ru','Россия']]:[['world','Мир'],['ru','Россия'],['frequency','Частота']])){const b=el('button',label,'chip');b.type='button';b.setAttribute('aria-pressed',String(id===mode));b.onclick=()=>{frequency=id==='frequency';mode=frequency?'world':id;for(const x of modes.children)x.setAttribute('aria-pressed',String(x===b));redraw()};modes.append(b)}
 if(frequencyBtn)frequencyBtn.onclick=()=>{if(!data)return;frequency=!frequency;frequencyBtn.setAttribute('aria-pressed',String(frequency));const old=box.slice();redraw();setBox(old,true)};
 year.onchange=redraw;exportBtn.disabled=true;if(collageBtn)collageBtn.disabled=true;return geography().then(d=>{if(v!==version)return;data=d;index=countryIndex(d.features,d.d3);exportBtn.disabled=false;if(collageBtn)collageBtn.disabled=false;redraw()}).catch(()=>{if(v===version)status.textContent='Не удалось загрузить карту. Обновите страницу.'});
}
export function attachPlacePicker(root,initial=[]){
 const selected=initial.map(p=>({name:p.name,region:p.region??null,country:p.country??null,latitude:p.latitude??null,longitude:p.longitude??null}));let request=0;
 const name=el('input');name.setAttribute('enterkeyhint','search');name.placeholder='Название города или места';name.maxLength=180;name.setAttribute('aria-label','Название места');
 const search=el('button','Найти','secondary');search.type='button';
 const row=el('div',null,'row');row.append(name,search);root.append(row);
 const hint=el('p','Поиск передаёт только введённое название сервису Open-Meteo / GeoNames. Не вводите домашние адреса или личные сведения.','muted');root.append(hint);
 const results=el('div',null,'geo-results');root.append(results);
 const manual=el('details');manual.append(el('summary','Добавить вручную'));root.append(manual);
 const country=el('input');country.placeholder='Страна (необязательно)';country.setAttribute('aria-label','Страна');
 const region=el('input');region.placeholder='Регион (необязательно)';region.setAttribute('aria-label','Регион');
 const lat=el('input'),lon=el('input');for(const [n,p] of [[lat,'Широта'],[lon,'Долгота']]){n.type='number';n.step='any';n.placeholder=p;n.setAttribute('aria-label',p)}
 lat.min=-90;lat.max=90;lon.min=-180;lon.max=180;const coords=el('div',null,'row');coords.append(lat,lon);
 const add=el('button','Добавить место','secondary');add.type='button';manual.append(country,region,coords,add);
 const list=el('div',null,'geo-selected');root.append(list);
 const msg=el('p',null,'muted');msg.setAttribute('role','status');root.append(msg);
 function draw(){list.replaceChildren();selected.forEach((p,i)=>{const item=el('div',null,'row geo-item');const col=el('div');col.append(el('strong',p.name),el('div',[p.region,p.country].filter(Boolean).join(' · ')+(valid(p)?' · на карте':' · без координат'),'muted'));const b=el('button','×','secondary');b.type='button';b.setAttribute('aria-label','Удалить '+p.name);b.onclick=()=>{selected.splice(i,1);draw()};item.append(col,b);list.append(item)})}
 function select(p){if(selected.some(x=>x.name===p.name&&x.latitude===p.latitude&&x.longitude===p.longitude&&x.country===p.country)){msg.textContent='Это место уже добавлено.';return}selected.push(p);draw();name.value='';country.value='';region.value='';lat.value='';lon.value='';results.replaceChildren();msg.textContent='';request++;search.disabled=false}
 function searchOnEnter(e){if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();e.stopPropagation();if(!e.repeat&&!search.disabled)search.click();}
 name.addEventListener('keydown',searchOnEnter);
 for(const field of [country,region,lat,lon])field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!e.repeat&&!add.disabled)add.click();}});
 search.onclick=async()=>{if(search.disabled)return;const q=name.value.trim();if(q.length<2){msg.textContent='Введите название места.';return}const id=++request;search.disabled=true;msg.textContent='Ищем…';results.replaceChildren();
 try{const u=new URL('https://geocoding-api.open-meteo.com/v1/search');u.search=new URLSearchParams({name:q,count:'10',language:'ru',format:'json'});const r=await fetch(u,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(id!==request||!root.isConnected)return;msg.textContent=data.results?.length?'Выберите нужное место:':'Ничего не найдено. Можно добавить вручную.';for(const p of data.results||[]){const b=el('button',p.name+' — '+[p.admin1,p.country].filter(Boolean).join(', '),'secondary geo-result');b.type='button';b.onclick=()=>select({name:p.name,region:p.admin1||null,country:p.country_code==='RU'?'Россия':p.country||null,latitude:p.latitude,longitude:p.longitude});results.append(b)}}
 catch(e){if(id===request)msg.textContent='Поиск недоступен. Добавьте место вручную.'}finally{if(id===request)search.disabled=false}};
 add.onclick=()=>{const n=name.value.trim();if(!n){msg.textContent='Введите название места выше.';return}const has=lat.value!==''||lon.value!=='';if(has&&(lat.value===''||lon.value===''||!lat.validity.valid||!lon.validity.valid)){msg.textContent='Введите обе корректные координаты или оставьте их пустыми.';return}select({name:n,country:country.value.trim()||null,region:region.value.trim()||null,latitude:has?Number(lat.value):null,longitude:has?Number(lon.value):null})};
 root.append(el('small','Поиск: Open-Meteo, данные GeoNames.','muted'));draw();return selected;
}
