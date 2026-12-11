// Client-side PNG exports. Private photos never leave the browser except for retrieval from their existing signed URLs.
const NS='http://www.w3.org/2000/svg';
const INK='#142238',BLUE='#174ee8',MUTED='#5c718c',PAPER='#fff',MAP='#f1f6fc';
export const pluralPlaces=n=>n+' '+(n%100>=11&&n%100<=14?'мест':n%10===1?'место':n%10>=2&&n%10<=4?'места':'мест');
function round(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function fill(ctx,x,y,w,h,r,color){round(ctx,x,y,w,h,r);ctx.fillStyle=color;ctx.fill()}
function text(ctx,value,x,y,size,color=INK,weight=600){ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textBaseline='top';ctx.textAlign='left';ctx.fillText(String(value),x,y)}
function fit(ctx,value,x,y,max,size,color=INK,weight=600,min=20){let s=String(value||'');while(size>min){ctx.font=weight+' '+size+'px Arial, sans-serif';if(ctx.measureText(s).width<=max)break;size-=1}ctx.font=weight+' '+size+'px Arial, sans-serif';if(ctx.measureText(s).width>max){while(s.length&&ctx.measureText(s+'…').width>max)s=s.slice(0,-1);s+='…'}text(ctx,s,x,y,size,color,weight)}
function wrap(ctx,value,x,y,max,size,color=MUTED,weight=400,lines=2){ctx.font=weight+' '+size+'px Arial, sans-serif';const words=String(value||'').trim().split(/\s+/);let rows=[],line='';for(const word of words){const test=line?line+' '+word:word;if(line&&ctx.measureText(test).width>max){rows.push(line);line=word}else line=test}if(line)rows.push(line);const truncated=rows.length>lines;rows=rows.slice(0,lines).map((s,i)=>i===lines-1&&truncated?s+'…':s);rows.forEach((s,i)=>fit(ctx,s,x,y+i*size*1.35,max,size,color,weight,size));return rows.length*size*1.35}
function imageFromBlob(blob){return new Promise((resolve,reject)=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);resolve(im)};im.onerror=()=>{URL.revokeObjectURL(u);reject(Error('Не удалось прочитать изображение.'))};im.src=u})}
async function svgImage(svg){return imageFromBlob(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}))}
async function photo(url){const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Не удалось загрузить фото. Обновите страницу и повторите экспорт.');return imageFromBlob(await r.blob())}
function crop(ctx,img,x,y,w,h,r=20){ctx.save();round(ctx,x,y,w,h,r);ctx.clip();const k=Math.max(w/img.width,h/img.height);ctx.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k);ctx.restore()}
function contain(ctx,img,x,y,w,h){const k=Math.min(w/img.width,h/img.height);ctx.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k)}
function canvas(){const c=document.createElement('canvas');c.width=1920;c.height=1080;const ctx=c.getContext('2d');if(!ctx)throw Error('Экспорт недоступен.');ctx.fillStyle=PAPER;ctx.fillRect(0,0,c.width,c.height);return {c,ctx}}
async function brand(ctx,icon){const node=new DOMParser().parseFromString(icon,'image/svg+xml').documentElement;node.setAttribute('width','156');node.setAttribute('height','156');const im=await svgImage(node);ctx.drawImage(im,48,30,78,78);text(ctx,'Внуков',144,31,42,INK,700);text(ctx,'и там и тут',144,72,37,INK,700)}
function credit(ctx,x=1868,y=1033,local=false){ctx.textAlign='right';ctx.font='400 17px Arial, sans-serif';ctx.fillStyle=MUTED;ctx.textBaseline='top';ctx.fillText(local?'Natural Earth · © OpenStreetMap contributors':'Natural Earth',x,y);ctx.textAlign='left'}
async function download(c,name){const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));if(!blob)throw Error('Не удалось создать PNG.');const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
export async function exportMapPoster({svg,icon,period,count,mode,trip,localCredit=false}){
 const {c,ctx}=canvas();await brand(ctx,icon);
 const title=trip?'Карта путешествия':'Карта путешествий';
 ctx.textAlign='right';ctx.textBaseline='top';ctx.font='600 25px Arial, sans-serif';ctx.fillStyle=MUTED;ctx.fillText(title,1870,60);ctx.textAlign='left';
 fill(ctx,40,130,1840,840,30,MAP);ctx.save();round(ctx,40,130,1840,840,30);ctx.clip();contain(ctx,await svgImage(svg),50,142,1820,816);ctx.restore();
 fit(ctx,trip?trip.title:period,48,994,700,34,INK,700);
 text(ctx,pluralPlaces(count),790,998,29,BLUE,700);
 text(ctx,trip?String(trip.year):mode,1150,1001,25,MUTED,500);credit(ctx,1868,1033,localCredit);
 await download(c,'vnukov-map-'+(trip?trip.id:period==='Все годы'?'all':period)+'.png');
}
function tripDates(t){const date=d=>d.split('-').reverse().join('.');return t.start_date?[date(t.start_date),t.end_date?date(t.end_date):''].filter(Boolean).join(' — '):t.trip_month?new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(t.year,t.trip_month-1,1))):String(t.year)}
export async function exportTripPoster({svg,icon,trip,count,localCredit=false}){
 const urls=[...new Set([trip.cover,...(trip.photos||[]).map(p=>p.url)].filter(Boolean))].slice(0,3);
 const [map,...photos]=await Promise.all([svgImage(svg),...urls.map(photo)]);
 const {c,ctx}=canvas();await brand(ctx,icon);
 ctx.fillStyle='#f0f5fc';ctx.fillRect(40,132,1840,896);
 fit(ctx,trip.title,70,158,1050,76,INK,700);text(ctx,tripDates(trip),74,249,28,MUTED,500);
 text(ctx,'ЛИЧНАЯ ГЕОГРАФИЯ',1370,167,23,BLUE,700);text(ctx,String(trip.year),1370,202,48,BLUE,700);
 const mapW=photos.length?1000:1780;
 fill(ctx,70,310,mapW,510,20,'#e4edf5');ctx.save();round(ctx,70,310,mapW,510,20);ctx.clip();contain(ctx,map,70,310,mapW,510);ctx.restore();
 if(photos.length){const x=1090,w=760;if(photos.length===1)crop(ctx,photos[0],x,310,w,510,20);else{crop(ctx,photos[0],x,310,w,308,20);if(photos.length===2)crop(ctx,photos[1],x,630,w,190,20);else{crop(ctx,photos[1],x,630,374,190,20);crop(ctx,photos[2],x+386,630,374,190,20)}}}
 const companion=trip.solo?'Один':(trip.people||[]).join(', ');
 const duration=trip.start_date&&trip.end_date?Math.round((Date.parse(trip.end_date)-Date.parse(trip.start_date))/86400000)+1:null;
 const facts=[['МЕСТА',pluralPlaces((trip.geo||[]).length||count),(trip.places||[]).join(' → ')],['КОМПАНИЯ',companion||'Не указана',''],[trip.memories?'ВОСПОМИНАНИЕ':'ПРОДОЛЖИТЕЛЬНОСТЬ',trip.memories|| (duration>0?duration+' '+(duration%100>=11&&duration%100<=14?'дней':duration%10===1?'день':duration%10>=2&&duration%10<=4?'дня':'дней'):'—'),trip.memories&&duration>0?duration+' дн. в поездке':'']];
 for(const [i,[label,value,note]] of facts.entries()){const x=70+i*600;fill(ctx,x,840,580,164,18,'#fff');text(ctx,label,x+22,855,18,MUTED,700);const used=wrap(ctx,value,x+22,883,536,i===2?30:36,i===0?BLUE:INK,700,2);if(note&&used<70)wrap(ctx,note,x+22,883+used+4,536,21,MUTED,500,1)}
 credit(ctx,1850,1041,localCredit);await download(c,'vnukov-trip-'+trip.id+'.png');
}

const timelineTripWord=n=>n+' '+(n%100>=11&&n%100<=14?'путешествий':n%10===1?'путешествие':n%10>=2&&n%10<=4?'путешествия':'путешествий');
const timelineYear=t=>Number(t.year||t.trip_year);
function timelineDate(t){
 const fmt=d=>String(d).split('-').reverse().join('.');
 if(t.start_date)return fmt(t.start_date)+(t.end_date&&t.end_date!==t.start_date?' — '+fmt(t.end_date):'');
 if(t.trip_month){const names=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];return (names[Number(t.trip_month)-1]||'')+' '+timelineYear(t);}
 return 'Дата не уточнена';
}
function timelinePages(trips){
 const key=t=>String(timelineYear(t)).padStart(4,'0')+'-'+String(t.trip_month||Number((t.start_date||'').slice(5,7))||13).padStart(2,'0')+'-'+String(Number((t.start_date||'').slice(8,10))||32).padStart(2,'0');
 const sorted=trips.slice().sort((a,b)=>key(a).localeCompare(key(b))||String(a.title).localeCompare(String(b.title),'ru'));
 const pages=[];let page=[],height=0,last=null;for(const t of sorted){const y=timelineYear(t),cost=156+(y!==last?92:0);if(page.length&&(height+cost>1920||page.length>=10)){pages.push(page);page=[];height=0;last=null;}height+=156+(y!==last?92:0);page.push(t);last=y;}if(page.length)pages.push(page);return pages;
}
function timelineLine(g,x1,y1,x2,y2,color,width=1,dash=[]){g.save();g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
function timelineDot(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function timelineGrid(g,x,y,w,h){g.save();round(g,x,y,w,h,34);g.clip();g.translate(x+w*.89,y+h*.67);g.rotate(-.27);g.strokeStyle='#ffffff25';g.lineWidth=1.3;for(const rx of [60,122,192]){g.beginPath();g.ellipse(0,0,rx,192,0,0,Math.PI*2);g.stroke()}for(const ry of [57,118,192]){g.beginPath();g.ellipse(0,0,192,ry,0,0,Math.PI*2);g.stroke()}timelineLine(g,-192,0,192,0,'#ffffff25',1.3);timelineLine(g,0,-192,0,192,'#ffffff25',1.3);g.restore()}
export async function makeTimelinePosters({trips,icon}){
 if(!trips.length)throw Error('Добавьте хотя бы одно путешествие.');
 const pages=timelinePages(trips),years=trips.map(timelineYear),period=Math.min(...years)===Math.max(...years)?String(years[0]):Math.min(...years)+' — '+Math.max(...years);
 const allPlaces=new Set(trips.flatMap(t=>(t.geo||[]).map(p=>p.latitude!=null&&p.longitude!=null?Number(p.latitude).toFixed(4)+','+Number(p.longitude).toFixed(4):[p.name,p.country,p.region].join('|').toLowerCase())));
 const mark=icon?await imageFromBlob(new Blob([icon],{type:'image/svg+xml;charset=utf-8'})).catch(()=>null):null;
 const results=[];
 for(let pi=0;pi<pages.length;pi++){
  const list=pages[pi],groups=new Map();for(const t of list){const y=timelineYear(t);if(!groups.has(y))groups.set(y,[]);groups.get(y).push(t)}
  const W=1080,H=Math.max(1440,390+groups.size*92+list.length*156+102),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');if(!g)throw Error('Экспорт недоступен.');
  g.fillStyle='#f7faff';g.fillRect(0,0,W,H);
  if(mark)g.drawImage(mark,48,36,64,64);text(g,'Внуков',mark?126:48,35,29,INK,750);text(g,'и там и тут',mark?126:48,65,27,INK,750);
  g.textAlign='right';g.textBaseline='top';g.font='600 25px Arial';g.fillStyle=MUTED;g.fillText(period,W-48,48);g.textAlign='left';
  fill(g,48,124,984,218,32,BLUE);timelineGrid(g,48,124,984,218);
  text(g,'ЛИЧНАЯ ГЕОГРАФИЯ  /  ХРОНОЛОГИЯ',82,151,20,'#d7e5ff',600);
  text(g,'И там, и тут.',78,191,79,'#fff',750);
  text(g,timelineTripWord(trips.length)+(allPlaces.size?'  ·  '+pluralPlaces(allPlaces.size):''),84,286,26,'#ffffff',500);
  const photos=await Promise.all(list.map(t=>t.cover?photo(t.cover).catch(()=>null):Promise.resolve(null)));const byTrip=new Map(list.map((t,i)=>[t.id,photos[i]]));
  let y=378,index=0;const lineX=206;timelineLine(g,lineX,y+54,lineX,y+groups.size*92+list.length*156-28,'#a8bdf3',2,[5,9]);
  for(const [year,items] of groups){
   text(g,String(year),48,y+2,49,BLUE,750);timelineDot(g,lineX,y+35,9,BLUE);timelineLine(g,lineX+18,y+35,1032,y+35,'#dce5f4',1.5);
   text(g,timelineTripWord(trips.filter(t=>timelineYear(t)===year).length),242,y+3,23,MUTED,500);y+=92;
   for(const t of items){
    timelineDot(g,lineX,y+57,10,'#ff6234');timelineDot(g,lineX,y+57,4,'#fff');timelineLine(g,lineX+12,y+57,238,y+57,'#c7d5f1',1.6);
    fill(g,238,y,794,138,20,'#fff');const img=byTrip.get(t.id),tx=262,available=img?524:742;
    if(img)crop(g,img,814,y+10,208,118,14);
    fit(g,timelineDate(t),tx,y+15,available,20,BLUE,650,16);
    fit(g,t.title||'Путешествие',tx,y+45,available,37,INK,750,24);
    const locations=[...new Set((t.places||[]).filter(Boolean))].join(' · ');
    if(locations)fit(g,locations,tx,y+94,available,22,MUTED,500,18);
    y+=156;index++;
   }
  }
  timelineLine(g,48,H-83,1032,H-83,'#dce5f4',1.5);text(g,'МОЯ ИСТОРИЯ ПУТЕШЕСТВИЙ',48,H-58,18,MUTED,650);
  if(pages.length>1){g.textAlign='right';g.font='600 20px Arial';g.fillStyle=BLUE;g.fillText(String(pi+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0'),1032,H-59);g.textAlign='left';}
  results.push({canvas:c,filename:'vnukov-timeline-'+period.replace(/[^0-9]+/g,'-')+(pages.length>1?'-'+(pi+1):'')+'.png'});
 }
 return results;
}
export async function downloadTimelinePoster(poster){await download(poster.canvas,poster.filename)}
