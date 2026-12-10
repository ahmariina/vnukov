// Vector geography: Natural Earth via world-atlas; no personal data sent to map provider.
let version=0, cleanup=null, geographyPromise;
export function disposeMap(){version++;if(cleanup){cleanup();cleanup=null}}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const valid=p=>p.latitude!=null&&p.longitude!=null&&Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude))&&Math.abs(Number(p.latitude))<=90&&Math.abs(Number(p.longitude))<=180;
const unique=pts=>{const m=new Map();for(const p of pts){const key=Number(p.latitude).toFixed(5)+','+Number(p.longitude).toFixed(5);if(!m.has(key))m.set(key,[]);m.get(key).push(p)}return [...m.values()]};
const NS='http://www.w3.org/2000/svg';
const brandIcon="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><defs><linearGradient id=\"b\" x1=\"0\" y1=\"1\" x2=\"1\" y2=\"0\"><stop stop-color=\"#124cef\"/><stop offset=\".43\" stop-color=\"#5185f7\"/><stop offset=\".76\" stop-color=\"#ff9072\"/><stop offset=\"1\" stop-color=\"#ff6c38\"/></linearGradient><radialGradient id=\"c\" cx=\".9\" cy=\"1\" r=\".7\"><stop stop-color=\"#b39bff\"/><stop offset=\"1\" stop-color=\"#59cbf9\" stop-opacity=\"0\"/></radialGradient></defs><rect width=\"64\" height=\"64\" rx=\"17\" fill=\"url(#b)\"/><rect width=\"64\" height=\"64\" rx=\"17\" fill=\"url(#c)\"/><path d=\"M32 10 Q34 29 54 32 Q35 34 32 54 Q30 35 10 32 Q29 30 32 10Z\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"32\" r=\"4\" fill=\"#ff7548\"/></svg>";
function placeCount(n){return n+' '+(n%100>=11&&n%100<=14?'мест':n%10===1?'место':n%10>=2&&n%10<=4?'места':'мест');}
function svgEl(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(k!=='xmlns')n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n}
function geography(){
 if(!geographyPromise)geographyPromise=Promise.all([
 fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json').then(r=>{if(!r.ok)throw Error('map data');return r.json()}),
 import('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/+esm'),
 import('https://cdn.jsdelivr.net/npm/d3-geo@3.1.1/+esm')
 ]).then(([data,topo,d3])=>({features:topo.feature(data,data.objects.countries).features.filter(f=>String(f.id)!=='010'),d3})).catch(e=>{geographyPromise=null;throw e});
 return geographyPromise;
}
export function showTravelMap(root,trips,onTrip,{filter=true,route=false}={}){
 disposeMap();const v=version;const section=el('section',null,'map-section atlas-map');root.append(section);
 const bar=el('div',null,'atlas-toolbar');section.append(bar);
 const year=el('select');year.setAttribute('aria-label','Год путешествий');year.append(new Option('Все годы',''));for(const y of [...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a))year.append(new Option(String(y),String(y)));if(filter)bar.append(year);
 const modes=el('div',null,'map-modes');bar.append(modes);
 const actions=el('div',null,'map-actions');bar.append(actions);
 const exportBtn=el('button','Экспорт карты','map-action');exportBtn.type='button';actions.append(exportBtn);
 const openBtn=el('button','⛶','map-action map-expand');openBtn.type='button';openBtn.setAttribute('aria-label','Открыть карту на весь экран');openBtn.title='На весь экран';actions.append(openBtn);
 const canvas=el('div',null,'atlas-canvas');section.append(canvas);const svg=svgEl('svg',{xmlns:NS,viewBox:'0 0 1000 560',role:'img','aria-label':'Карта посещённых мест',preserveAspectRatio:'xMidYMid meet'});canvas.append(svg);
 const tools=el('div',null,'atlas-zoom');tools.hidden=true;canvas.append(tools);for(const [label,factor] of [['+',.75],['−',1.33]]){const b=el('button',label);b.type='button';b.setAttribute('aria-label',label==='+'?'Приблизить':'Отдалить');b.onclick=()=>zoom(factor,.5,.5);tools.append(b)}
 const popup=el('div',null,'atlas-popup');popup.hidden=true;canvas.append(popup);
 const footer=el('div',null,'atlas-footer');section.append(footer);const status=el('span','Загружаем карту…');status.setAttribute('role','status');footer.append(status,el('span','Natural Earth','atlas-credit'));
 let mode=route?'all':'world',data=null,groups=[],projection=null,box=[0,0,1000,560],initial=box.slice(),full=false,dialog=null,drag=null,suppress=false,previousOverflow='';
 function setBox(b){box=b;svg.setAttribute('viewBox',b.join(' '));drawMarkers()}
 function zoom(f,x,y){const w=Math.max(initial[2]/18,Math.min(initial[2]*2,box[2]*f));const h=w*box[3]/box[2];setBox([box[0]+(box[2]-w)*x,box[1]+(box[3]-h)*y,w,h]);popup.hidden=true}
 function getGroups(){return unique(trips.filter(t=>!year.value||String(t.year)===year.value).flatMap(t=>(t.geo||[]).map(p=>({...p,tripId:t.id,tripTitle:t.title,year:t.year}))).filter(p=>mode!=='ru'||['россия','russian federation','russia','ru'].includes(String(p.country||p.country_code||'').trim().toLowerCase())).filter(valid))}
 let markerLayer;
 function showPopup(g){popup.replaceChildren();const close=el('button','×','popup-close');close.type='button';close.setAttribute('aria-label','Закрыть');close.onclick=()=>popup.hidden=true;popup.append(close,el('strong',g[0].name));for(const x of [...new Map(g.map(x=>[x.tripId,x])).values()]){const b=el('button',x.tripTitle+' · '+x.year,'map-trip-link');b.type='button';b.onclick=()=>{closeFull();onTrip(x.tripId)};popup.append(b)}popup.hidden=false}
 function drawMarkers(){
  if(!markerLayer||!projection)return;markerLayer.replaceChildren();
  const r=svg.getBoundingClientRect(),px=Math.max(.001,Math.min((r.width||1000)/box[2],(r.height||560)/box[3])),scale=1/px;
  const fontSize=route?20:12,markerRadius=route?7:4.7,haloRadius=route?13:9,markerStroke=route?2.5:1.8,labelGap=route?19:14;
  const visible=groups.map(g=>({g,xy:projection([Number(g[0].longitude),Math.max(-89.5,Math.min(89.5,Number(g[0].latitude)))])})).filter(p=>p.xy&&p.xy.every(Number.isFinite));
  const inside=([x,y],pad=0)=>x>=box[0]+pad&&x<=box[0]+box[2]-pad&&y>=box[1]+pad&&y<=box[1]+box[3]-pad;
  if(route){
   const ordered=(trips[0]?.geo||[]).slice().sort((a,b)=>(a.position||0)-(b.position||0));
   for(let i=1;i<ordered.length;i++){const a=ordered[i-1],b=ordered[i];if(!valid(a)||!valid(b))continue;
    const A=projection([Number(a.longitude),Math.max(-89.5,Math.min(89.5,Number(a.latitude)))]),B=projection([Number(b.longitude),Math.max(-89.5,Math.min(89.5,Number(b.latitude)))]);
    if(!A||!B||![...A,...B].every(Number.isFinite))continue;
    const d=Math.hypot(B[0]-A[0],B[1]-A[1]);if(d<scale*2||Math.abs(B[0]-A[0])>650)continue;
    const dx=B[0]-A[0],dy=B[1]-A[1],sign=dx<0?-1:1,bulge=d*.7;
    const cx=(A[0]+B[0])/2+sign*dy/d*bulge,cy=(A[1]+B[1])/2-sign*dx/d*bulge;
    markerLayer.append(svgEl('path',{d:'M'+A.join(' ')+' Q'+cx+' '+cy+' '+B.join(' '),fill:'none',stroke:'#215cce','stroke-width':3.4*scale,'stroke-dasharray':(8*scale)+' '+(6*scale),'stroke-linecap':'round','pointer-events':'none',opacity:.88}));
   }
  }
  const occupied=visible.filter(p=>inside(p.xy)).map(({xy:[x,y]})=>[x-(haloRadius+2)*scale,y-(haloRadius+2)*scale,x+(haloRadius+2)*scale,y+(haloRadius+2)*scale]);
  const intersects=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const ctx=document.createElement('canvas').getContext('2d');if(ctx)ctx.font='600 '+fontSize+'px Arial, sans-serif';
  const labels=svgEl('g',{'pointer-events':'none'});
  for(const {g,xy:[x,y]} of visible){
   const p=g[0],mark=svgEl('g',{transform:'translate('+x+' '+y+') scale('+scale+')',tabindex:'0',role:'button','aria-label':p.name});
   mark.append(svgEl('circle',{r:haloRadius,fill:'#f45b39',opacity:.15}),svgEl('circle',{r:markerRadius,fill:'#f45b39',stroke:'#fff','stroke-width':markerStroke}));
   mark.addEventListener('click',e=>{e.stopPropagation();if(suppress)return;if(!full)openFull();showPopup(g)});
   mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!full)openFull();showPopup(g)}});markerLayer.append(mark);
   if(!inside([x,y],8*scale))continue;
   const w=((ctx?ctx.measureText(p.name).width:p.name.length*fontSize*.6)+12)*scale,h=(fontSize+6)*scale;
   const candidates=[[x-w/2,y-labelGap*scale-h],[x+labelGap*scale,y-h/2],[x-w-labelGap*scale,y-h/2],[x-w/2,y+labelGap*scale]];
   for(const [lx,ly] of candidates){const b=[lx,ly,lx+w,ly+h];if(!inside([b[0],b[1]],3*scale)||!inside([b[2],b[3]],3*scale)||occupied.some(q=>intersects(b,q)))continue;
    occupied.push(b);labels.append(svgEl('text',{x:lx+w/2,y:ly+(fontSize+1)*scale,'text-anchor':'middle',fill:'#19344f',stroke:'#f7faff','stroke-width':(route?4:2.8)*scale,'stroke-linejoin':'round','paint-order':'stroke','font-size':fontSize*scale,'font-weight':600,'font-family':'Arial, sans-serif'},p.name));break;
   }
  }
  markerLayer.append(labels);
 }
 function redraw(){if(!data||v!==version)return;groups=getGroups();popup.hidden=true;
 const {d3,features}=data;const coords=groups.map(g=>[Number(g[0].longitude),Math.max(-89.5,Math.min(89.5,Number(g[0].latitude)))]);
 let rotation=0;if(mode==='ru')rotation=-100;else if(mode==='all'&&coords.length){const rad=Math.PI/180;rotation=-Math.atan2(coords.reduce((a,p)=>a+Math.sin(p[0]*rad),0),coords.reduce((a,p)=>a+Math.cos(p[0]*rad),0))/rad}
 projection=d3.geoNaturalEarth1().rotate([rotation,0]).fitExtent([[10,10],[990,550]],{type:'Sphere'});
 const path=d3.geoPath(projection);svg.replaceChildren();
 const lands=svgEl('g',{fill:'#adc9eb',stroke:'#fff','stroke-width':'.65','stroke-linejoin':'round'});
 for(const f of features){const d=path(f);if(d)lands.append(svgEl('path',{d,'vector-effect':'non-scaling-stroke'}))}svg.append(lands);
 markerLayer=svgEl('g');svg.append(markerLayer);
 let points=coords.map(projection);if(mode==='ru')points=[[19,41],[19,70],[100,78],[179,67],[180,50],[100,41],[-170,65]].map(projection);
 if(mode!=='world'&&points.length){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;const w=Math.min(1000,Math.max(route?(points.length>1?12:65):145,(Math.max(...xs)-Math.min(...xs))*(route?2:1.55),(Math.max(...ys)-Math.min(...ys))*(route?2.3:1.8)*1000/560));initial=[cx-w/2,cy-w*560/2000,w,w*560/1000]}else initial=[0,0,1000,560];
 setBox(initial.slice());status.textContent='';
 }
 function openFull(){if(full||v!==version)return;full=true;dialog=el('dialog',null,'atlas-dialog');dialog.setAttribute('aria-label','Полноэкранная карта');document.body.append(dialog);dialog.append(section);previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';openBtn.textContent='×';openBtn.title='Закрыть карту';openBtn.setAttribute('aria-label','Закрыть полноэкранную карту');tools.hidden=false;dialog.addEventListener('cancel',e=>{e.preventDefault();closeFull()});dialog.showModal();requestAnimationFrame(drawMarkers);}
 function closeFull(){if(!full)return;full=false;popup.hidden=true;tools.hidden=true;root.append(section);dialog.close();dialog.remove();dialog=null;document.body.style.overflow=previousOverflow;openBtn.textContent='⛶';openBtn.title='На весь экран';openBtn.setAttribute('aria-label','Открыть карту на весь экран');requestAnimationFrame(drawMarkers)}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>drawMarkers()):null;observer?.observe(svg);cleanup=()=>{observer?.disconnect();closeFull();section.remove()};
 openBtn.onclick=()=>full?closeFull():openFull();
 svg.addEventListener('click',()=>{if(suppress)return;if(!full)openFull();else popup.hidden=true});
 svg.addEventListener('wheel',e=>{if(!full)return;e.preventDefault();const r=svg.getBoundingClientRect(),k=Math.min(r.width/box[2],r.height/box[3]),w=box[2]*k,h=box[3]*k;zoom(Math.exp(Math.max(-150,Math.min(150,e.deltaY))*.0025),Math.max(0,Math.min(1,(e.clientX-r.left-(r.width-w)/2)/w)),Math.max(0,Math.min(1,(e.clientY-r.top-(r.height-h)/2)/h)))},{passive:false});
 svg.addEventListener('pointerdown',e=>{if(!full||e.target.closest('[role=button]'))return;drag={x:e.clientX,y:e.clientY,b:box.slice()};suppress=false;svg.setPointerCapture(e.pointerId)});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)suppress=true;const r=svg.getBoundingClientRect(),k=Math.max(drag.b[2]/r.width,drag.b[3]/r.height);setBox([drag.b[0]-dx*k,drag.b[1]-dy*k,drag.b[2],drag.b[3]]);popup.hidden=true});
 for(const type of ['pointerup','pointercancel'])svg.addEventListener(type,()=>{drag=null;setTimeout(()=>suppress=false,0)});
 exportBtn.onclick=async()=>{if(!data)return;exportBtn.disabled=true;let url;try{
 const out=svgEl('svg',{xmlns:NS,width:1920,height:1080,viewBox:'0 0 1920 1080'});out.append(svgEl('rect',{width:1920,height:1080,fill:'#f7faff'}));
 const logo=document.importNode(new DOMParser().parseFromString(brandIcon,'image/svg+xml').documentElement,true);logo.setAttribute('x',60);logo.setAttribute('y',40);logo.setAttribute('width',92);logo.setAttribute('height',92);out.append(logo);
 for(const [text,y] of [['Внуков',76],['и там и тут',119]])out.append(svgEl('text',{x:172,y,fill:'#131f30','font-family':'Arial, sans-serif','font-size':48,'font-weight':700,'letter-spacing':'-2'},text));
 const subtitle=route?(trips[0]?.title||'Путешествие')+' · '+(trips[0]?.year||''):'Карта путешествий · '+(year.value||'Все годы');
 out.append(svgEl('text',{x:60,y:177,fill:'#456488','font-family':'Arial, sans-serif','font-size':26},subtitle+' · '+placeCount(groups.length)));
 const copy=svg.cloneNode(true);copy.setAttribute('x',40);copy.setAttribute('y',200);copy.setAttribute('width',1840);copy.setAttribute('height',820);copy.removeAttribute('role');out.append(copy);
 out.append(svgEl('text',{x:1860,y:1048,'text-anchor':'end',fill:'#657d99','font-family':'Arial, sans-serif','font-size':16},'Natural Earth'));
 url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(out)],{type:'image/svg+xml;charset=utf-8'}));const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});const c=document.createElement('canvas');c.width=1920;c.height=1080;c.getContext('2d').drawImage(img,0,0);const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));if(!blob)throw Error('export');const download=URL.createObjectURL(blob),a=el('a');a.href=download;a.download='vnukov-map-'+(year.value||'all')+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(download),30000);
 }catch(e){status.textContent='Не удалось сохранить карту. Попробуйте ещё раз.'}finally{if(url)URL.revokeObjectURL(url);exportBtn.disabled=false}};
 for(const [id,label] of (route?[['all','Маршрут'],['world','Мир'],['ru','Россия']]:[['world','Мир'],['ru','Россия'],['all','Мои места']])){const b=el('button',label,'chip');b.type='button';b.setAttribute('aria-pressed',String(id===mode));b.onclick=()=>{mode=id;for(const x of modes.children)x.setAttribute('aria-pressed',String(x===b));redraw()};modes.append(b)}
 year.onchange=redraw;exportBtn.disabled=true;geography().then(d=>{if(v!==version)return;data=d;exportBtn.disabled=false;redraw()}).catch(()=>{if(v===version)status.textContent='Не удалось загрузить карту. Обновите страницу.'});
}
export function attachPlacePicker(root){
 const selected=[];let request=0;
 const name=el('input');name.placeholder='Название города или места';name.maxLength=180;name.setAttribute('aria-label','Название места');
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
 search.onclick=async()=>{const q=name.value.trim();if(q.length<2){msg.textContent='Введите название места.';return}const id=++request;search.disabled=true;msg.textContent='Ищем…';results.replaceChildren();
 try{const u=new URL('https://geocoding-api.open-meteo.com/v1/search');u.search=new URLSearchParams({name:q,count:'10',language:'ru',format:'json'});const r=await fetch(u,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(id!==request||!root.isConnected)return;msg.textContent=data.results?.length?'Выберите нужное место:':'Ничего не найдено. Можно добавить вручную.';for(const p of data.results||[]){const b=el('button',p.name+' — '+[p.admin1,p.country].filter(Boolean).join(', '),'secondary geo-result');b.type='button';b.onclick=()=>select({name:p.name,region:p.admin1||null,country:p.country_code==='RU'?'Россия':p.country||null,latitude:p.latitude,longitude:p.longitude});results.append(b)}}
 catch(e){if(id===request)msg.textContent='Поиск недоступен. Добавьте место вручную.'}finally{if(id===request)search.disabled=false}};
 add.onclick=()=>{const n=name.value.trim();if(!n){msg.textContent='Введите название места выше.';return}const has=lat.value!==''||lon.value!=='';if(has&&(lat.value===''||lon.value===''||!lat.validity.valid||!lon.validity.valid)){msg.textContent='Введите обе корректные координаты или оставьте их пустыми.';return}select({name:n,country:country.value.trim()||null,region:region.value.trim()||null,latitude:has?Number(lat.value):null,longitude:has?Number(lon.value):null})};
 root.append(el('small','Поиск: Open-Meteo, данные GeoNames.','muted'));return selected;
}
