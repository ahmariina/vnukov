// Client-side PNG exports. Private photos never leave the browser except for retrieval from their existing signed URLs.
const NS='http://www.w3.org/2000/svg';
const INK='#142238',BLUE='#215cce',MUTED='#5c718c',PAPER='#fff',MAP='#f1f6fc';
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
