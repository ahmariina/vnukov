// Interactive map and explicit place search. No personal notes, account data or trip dates are sent to map services.
let activeMap=null, version=0;
export function disposeMap(){version++;if(activeMap){activeMap.remove();activeMap=null}}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const valid=p=>p.latitude!=null&&p.longitude!=null&&Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude))&&Math.abs(Number(p.latitude))<=90&&Math.abs(Number(p.longitude))<=180;
const unique=pts=>{const m=new Map();for(const p of pts){const key=Number(p.latitude).toFixed(5)+','+Number(p.longitude).toFixed(5);if(!m.has(key))m.set(key,[]);m.get(key).push(p)}return [...m.values()]};
export function showTravelMap(root,trips,onTrip,{filter=true}={}){
 disposeMap();const v=version;const section=el('section',null,'map-section');root.append(section);
 const bar=el('div',null,'row map-bar');section.append(bar);bar.append(el('h3','Карта путешествий'));
 const year=el('select');year.setAttribute('aria-label','Год путешествий');year.append(new Option('Все годы',''));for(const y of [...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a))year.append(new Option(String(y),String(y)));if(filter)bar.append(year);
 const modes=el('div',null,'chips map-modes');section.append(modes);
 const canvas=el('div',null,'geo-map');canvas.setAttribute('aria-label','Интерактивная карта посещённых мест');section.append(canvas);
 const status=el('p',null,'muted');section.append(status);
 if(!window.L){status.textContent='Не удалось загрузить карту. Проверьте подключение к интернету.';return}
 const L=window.L,map=L.map(canvas,{scrollWheelZoom:false,worldCopyJump:true,minZoom:2,maxZoom:18}).setView([45,30],2);activeMap=map;
 const tile=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
 tile.on('tileerror',()=>{if(v===version)status.textContent='Некоторые участки карты не загрузились. Точки сохранены.'});
 const layer=L.layerGroup().addTo(map);let mode='all';
 function redraw(){
  if(v!==version)return;layer.clearLayers();
  const subset=trips.filter(t=>!year.value||String(t.year)===year.value);
  const pts=subset.flatMap(t=>(t.geo||[]).map(p=>({...p,tripId:t.id,tripTitle:t.title,year:t.year}))).filter(p=>mode!=='ru'||p.country==='Россия'||p.country==='Russian Federation'||p.country==='Russia'||p.country_code==='RU');
  const located=pts.filter(valid),groups=unique(located);
  for(const g of groups){const p=g[0],lat=Math.max(-85,Math.min(85,Number(p.latitude)));const marker=L.circleMarker([lat,Number(p.longitude)],{radius:Math.min(15,7+Math.sqrt(g.length-1)*3),color:'#fff',weight:2,fillColor:'#f46c42',fillOpacity:1}).addTo(layer);
   const pop=el('div');pop.append(el('strong',p.name));if(p.region||p.country)pop.append(el('p',[p.region,p.country].filter(Boolean).join(' · ')));
   const seen=new Set();for(const x of g){if(seen.has(x.tripId))continue;seen.add(x.tripId);const b=el('button',x.tripTitle+' · '+x.year,'map-trip-link');b.type='button';b.onclick=()=>onTrip(x.tripId);pop.append(b)}marker.bindPopup(pop);
  }
  if(mode==='world'){map.setView([25,15],2)}else if(mode==='ru'){map.setView([62,95],3)}else if(located.length){map.fitBounds(L.latLngBounds(located.map(p=>[Math.max(-85,Math.min(85,Number(p.latitude))),Number(p.longitude)])),{padding:[35,35],maxZoom:10})}else map.setView([45,30],2);
  status.textContent=groups.length+' точек на карте'+(pts.length>located.length?' · без координат: '+(pts.length-located.length):'')+(pts.length?'':' · добавьте места в путешествии');
 }
 for(const [id,label] of [['all','Все места'],['ru','Россия'],['world','Мир']]){const b=el('button',label,'chip');b.type='button';b.setAttribute('aria-pressed',String(id===mode));b.onclick=()=>{mode=id;for(const x of modes.children)x.setAttribute('aria-pressed',String(x===b));redraw()};modes.append(b)}
 year.onchange=redraw;redraw();requestAnimationFrame(()=>{if(v===version)map.invalidateSize()});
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
