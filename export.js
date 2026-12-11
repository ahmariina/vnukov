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

/* All PNGs are made in memory. Only the explicit preview download button saves them. */
function posterSurface(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const g=canvas.getContext('2d');if(!g)throw Error('Экспорт недоступен.');g.fillStyle='#f8faff';g.fillRect(0,0,w,h);return {canvas,g};}
function mesh(g,x,y,w,h,opacity=1){
 g.save();g.globalAlpha=opacity;g.beginPath();g.rect(x,y,w,h);g.clip();
 for(const [fx,fy,r,stops] of [
  [.94,.87,.76,[[0,'#ffb99b'],[.47,'#ffd9b7'],[1,'#ffd9b700']]],
  [.15,.94,.68,[[0,'#a4bdec'],[.48,'#d7e4ff'],[1,'#d7e4ff00']]],
  [.69,.99,.49,[[0,'#e1b5df'],[.45,'#f1d8ed'],[1,'#f1d8ed00']]],
  [.56,.38,.48,[[0,'#fff0d4'],[1,'#fff0d400']]]
 ]){const cx=x+w*fx,cy=y+h*fy,rad=Math.max(w*.65,h)*r;const grad=g.createRadialGradient(cx,cy,0,cx,cy,rad);for(const [p,c] of stops)grad.addColorStop(p,c);g.fillStyle=grad;g.fillRect(x,y,w,h);}
 g.restore();
}

// Same vector gradient and cartographic artwork as the authorization screen.
let brandBackdropPromise;
function brandBackdrop(){
 if(!brandBackdropPromise)brandBackdropPromise=Promise.all(['./travel-mesh.svg?v=27','./cartography.svg?v=26'].map(url=>photo(url).catch(()=>null)));
 return brandBackdropPromise;
}
async function drawBrandBackdrop(g,w,h){
 const [gradient,contours]=await brandBackdrop();
 if(gradient)g.drawImage(gradient,0,0,w,h);
 else{const base=g.createLinearGradient(0,0,w,h);base.addColorStop(0,'#ffb66c');base.addColorStop(.55,'#ff9b88');base.addColorStop(1,'#e5a7bc');g.fillStyle=base;g.fillRect(0,0,w,h);g.save();g.translate(0,h);g.scale(w,h);const cool=g.createRadialGradient(0,0,0,0,0,.8);cool.addColorStop(0,'#59b5f7');cool.addColorStop(.45,'#83b9ee');cool.addColorStop(1,'#83b9ee00');g.fillStyle=cool;g.fillRect(0,-1,1,1);g.restore();}
 if(contours){g.save();g.globalAlpha=.95;g.drawImage(contours,0,0,w,h);g.restore();}
}
function posterPin(g,x,y,r,color='#ff6234'){
 g.save();g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();g.restore();
}

function softRoute(g,x,y,w,h,opacity=.55){
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.globalAlpha=opacity;const cx=x+w*.81,cy=y+h*.5,r=Math.max(1,Math.min(w*.16,h*.43));
 g.strokeStyle='#7d9bcf';g.lineWidth=1.3;g.save();g.translate(cx,cy);g.rotate(-.27);g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
 for(const rx of [r*.34,r*.67,r]){g.beginPath();g.ellipse(0,0,rx,r,0,0,Math.PI*2);g.stroke();}
 for(const ry of [r*.31,r*.65]){g.beginPath();g.ellipse(0,0,r,ry,0,0,Math.PI*2);g.stroke();}
 g.beginPath();g.moveTo(-r,0);g.lineTo(r,0);g.moveTo(0,-r);g.lineTo(0,r);g.stroke();g.restore();
 const ax=x+w*.13,ay=y+h*.71,bx=x+w*.86,by=y+h*.33;
 g.strokeStyle='#4476d5';g.lineWidth=2.2;g.setLineDash([6,9]);g.beginPath();g.moveTo(ax,ay);g.bezierCurveTo(x+w*.39,y+h*.94,x+w*.44,y+h*.06,bx,by);g.stroke();g.setLineDash([]);
 for(const [px,py,col] of [[ax,ay,'#5185eb'],[bx,by,'#ff6234']]){g.fillStyle='#fff';g.beginPath();g.arc(px,py,8,0,Math.PI*2);g.fill();g.fillStyle=col;g.beginPath();g.arc(px,py,5,0,Math.PI*2);g.fill();}
 g.restore();
}
async function smallBrand(g,icon,x=48,y=36){
 let im=null;if(icon){try{const node=new DOMParser().parseFromString(icon,'image/svg+xml').documentElement;node.setAttribute('width','160');node.setAttribute('height','160');im=await svgImage(node)}catch{}}
 if(im)g.drawImage(im,x,y,64,64);const tx=x+(im?78:0);text(g,'Внуков',tx,y,29,INK,750);text(g,'и там и тут',tx,y+30,27,INK,750);
}
function rightText(g,value,x,y,size,color=MUTED,weight=600){g.save();g.textAlign='right';g.textBaseline='top';g.font=weight+' '+size+'px Arial, sans-serif';g.fillStyle=color;g.fillText(String(value),x,y);g.restore()}
function tripDates(t){const date=d=>d.split('-').reverse().join('.');return t.start_date?[date(t.start_date),t.end_date&&t.end_date!==t.start_date?date(t.end_date):''].filter(Boolean).join(' — '):t.trip_month?new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(t.year,t.trip_month-1,1))):String(t.year)}
export async function makeMapPoster({svg,icon,period,count,mode,trip,localCredit=false}){
 const {canvas:c,g}=posterSurface(1920,1080);mesh(g,0,0,1920,1080,.42);await smallBrand(g,icon,60,35);
 rightText(g,trip?'КАРТА ПУТЕШЕСТВИЯ':'ГЕОГРАФИЯ ПУТЕШЕСТВИЙ',1860,49,21,BLUE,650);
 fit(g,trip?trip.title:'Карта путешествий',60,131,1290,68,INK,750,36);rightText(g,trip?tripDates(trip):period,1860,154,26,MUTED,500);
 fill(g,60,228,1800,680,26,'#eef4fc');g.save();round(g,60,228,1800,680,26);g.clip();contain(g,await svgImage(svg),60,228,1800,680);g.restore();
 text(g,pluralPlaces(count),64,947,42,BLUE,750);fit(g,mode||'',64,1005,800,21,MUTED,500,18);
 g.save();g.globalAlpha=.6;softRoute(g,990,918,870,150,.52);g.restore();credit(g,1860,1051,localCredit);
 return {canvas:c,filename:'vnukov-map-'+(trip?trip.id:period==='Все годы'?'all':period)+'.png'};
}
export async function makeTripPoster({icon,trip,svg=null,localCredit=false}){
 const urls=[...new Set([trip.cover,...(trip.photos||[]).map(p=>p.url)].filter(Boolean))].slice(0,3);
 const [photos,routeMap]=await Promise.all([Promise.all(urls.map(url=>photo(url).catch(()=>null))).then(list=>list.filter(Boolean)),svg?svgImage(svg):Promise.resolve(null)]);
 if(urls.length&&!photos.length)throw Error('Не удалось загрузить фотографии. Обновите страницу и повторите.');
 const H=photos.length?1720:1240,{canvas:c,g}=posterSurface(1080,H);await drawBrandBackdrop(g,1080,H);
 await smallBrand(g,icon,56,36);
 fit(g,trip.title||'Путешествие',56,142,968,85,INK,750,39);
 text(g,tripDates(trip),58,242,28,'#34445c',500);
 if(photos.length===1)crop(g,photos[0],48,304,984,484,24);
 else if(photos.length>1){crop(g,photos[0],48,304,650,484,24);const x=710,w=322;if(photos.length===2)crop(g,photos[1],x,304,w,484,24);else{crop(g,photos[1],x,304,w,236,20);crop(g,photos[2],x,552,w,236,20);}}
 const mapY=photos.length?812:304,mapH=400;
 g.save();round(g,48,mapY,984,mapH,24);g.clip();g.fillStyle='#ffffff';g.fillRect(48,mapY,984,mapH);
 if(routeMap)contain(g,routeMap,48,mapY,984,mapH);
 else{text(g,'Карта недоступна',78,mapY+35,26,MUTED,600);softRoute(g,80,mapY+80,920,mapH-100,.75);}
 g.restore();if(routeMap)rightText(g,localCredit?'Natural Earth · © OpenStreetMap contributors':'Natural Earth',1028,mapY+mapH+7,15,'#364c65',400);
 const detailsY=mapY+mapH+38;
 const allLocations=[...new Set((trip.places||[]).filter(Boolean))];
 const norm=s=>String(s||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
 const locations=allLocations.length===1&&norm(allLocations[0])===norm(trip.title)?[]:allLocations;
 const companion=trip.solo?'Один':(trip.people||[]).join(', ');
 const facts=Boolean(locations.length||companion||trip.memories);
 if(facts){
  const inner=76,right=1024,blockH=(locations.length||companion?138:0)+(trip.memories?172:0);
  fill(g,48,detailsY,984,Math.max(138,blockH),24,'#fffffff2');
  let y=detailsY+25;
  if(locations.length){text(g,'МЕСТА',inner,y,19,MUTED,650);wrap(g,locations.join(' · '),inner,y+34,companion?610:910,32,INK,700,2);}
  if(companion){const x=locations.length?724:inner;text(g,'СПУТНИКИ',x,y,19,MUTED,650);wrap(g,companion,x,y+34,locations.length?280:900,28,INK,650,2);}
  if(locations.length||companion)y+=138;
  if(trip.memories){if(locations.length||companion)timelineLine(g,inner,y-14,right-20,y-14,'#e1e6ee',1.2);text(g,'ВОСПОМИНАНИЕ',inner,y,19,MUTED,650);wrap(g,trip.memories,inner,y+32,908,26,INK,500,3);}
 }
 return {canvas:c,filename:'vnukov-trip-'+trip.id+'.png'};
}

export function openPosterPreview({title,wide=false,periods=null,generate}){
 const dialog=document.createElement('dialog');dialog.className='poster-dialog clean-preview'+(wide?' poster-dialog-wide':'');dialog.setAttribute('aria-label',title);
 dialog.innerHTML='<div class="preview-head"><h2></h2><label class="preview-period"><select aria-label="Период"></select></label><button type="button" class="preview-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="preview-stage"></div><div class="preview-status" role="status"></div><div class="preview-footer"><div class="preview-pages" hidden><button type="button" data-timeline-prev aria-label="Предыдущий лист">←</button><span></span><button type="button" data-timeline-next aria-label="Следующий лист">→</button></div><button type="button" class="preview-save" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Скачать PNG</span></button></div>';
 dialog.querySelector('h2').textContent=title;
 const select=dialog.querySelector('select'),status=dialog.querySelector('.preview-status'),preview=dialog.querySelector('.preview-stage'),save=dialog.querySelector('.preview-save'),saveLabel=save.querySelector('span'),pager=dialog.querySelector('.preview-pages'),prev=pager.querySelector('[data-timeline-prev]'),next=pager.querySelector('[data-timeline-next]'),number=pager.querySelector('span');
 if(periods){for(const [value,label] of periods)select.append(new Option(label,value));}else select.closest('label').hidden=true;
 let token=0,page=0,posters=[];const display=()=>{preview.replaceChildren();if(posters[page]){const canvas=posters[page].canvas;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title+', лист '+(page+1));preview.append(canvas);}pager.hidden=posters.length<=1;number.textContent=(page+1)+' / '+posters.length;prev.disabled=page<=0;next.disabled=page>=posters.length-1;save.disabled=!posters.length;saveLabel.textContent=posters.length>1?'Скачать лист '+(page+1):'Скачать PNG'};
 async function refresh(){const request=++token;posters=[];page=0;display();status.textContent='Создаём изображение…';try{const result=await generate(select.value);if(request!==token||!dialog.isConnected)return;posters=Array.isArray(result)?result:[result];status.textContent='';display()}catch(e){if(request===token&&dialog.isConnected)status.textContent=e.message||'Не удалось создать изображение.'}}
 select.onchange=refresh;prev.onclick=()=>{if(page>0){page--;display()}};next.onclick=()=>{if(page<posters.length-1){page++;display()}};save.onclick=async()=>{if(!posters[page])return;save.disabled=true;try{await download(posters[page].canvas,posters[page].filename)}catch(e){status.textContent=e.message||'Не удалось скачать PNG.'}finally{if(dialog.isConnected)save.disabled=!posters.length}};
 dialog.querySelector('.preview-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{token++;dialog.remove()},{once:true});document.body.append(dialog);dialog.showModal();refresh();return dialog;
}

const timelineTripWord=n=>n+' '+(n%100>=11&&n%100<=14?'путешествий':n%10===1?'путешествие':n%10>=2&&n%10<=4?'путешествия':'путешествий');
const timelineYear=t=>Number(t.year||t.trip_year);
function timelineDate(t){
 const year=String(timelineYear(t)),fmt=d=>{const [y,m,day]=String(d).split('-');return day+'.'+m+(y===year?'':'.'+y)};
 if(t.start_date)return fmt(t.start_date)+(t.end_date&&t.end_date!==t.start_date?' — '+fmt(t.end_date):'');
 if(t.trip_month){const names=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];return names[Number(t.trip_month)-1]||'';}
 return '';
}
function timelinePages(trips){
 const key=t=>String(timelineYear(t)).padStart(4,'0')+'-'+String(t.trip_month||Number((t.start_date||'').slice(5,7))||13).padStart(2,'0')+'-'+String(Number((t.start_date||'').slice(8,10))||32).padStart(2,'0');
 const sorted=trips.slice().sort((a,b)=>key(a).localeCompare(key(b))||String(a.title).localeCompare(String(b.title),'ru'));
 const pages=[];let page=[],height=0,last=null;for(const t of sorted){const y=timelineYear(t),cost=156+(y!==last?72:0);if(page.length&&(height+cost>1920||page.length>=10)){pages.push(page);page=[];height=0;last=null;}height+=156+(y!==last?72:0);page.push(t);last=y;}if(page.length)pages.push(page);return pages;
}
function timelineLine(g,x1,y1,x2,y2,color,width=1,dash=[]){g.save();g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
function timelineDot(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function timelineGrid(g,x,y,w,h){g.save();round(g,x,y,w,h,34);g.clip();g.translate(x+w*.89,y+h*.67);g.rotate(-.27);g.strokeStyle='#ffffff25';g.lineWidth=1.3;for(const rx of [60,122,192]){g.beginPath();g.ellipse(0,0,rx,192,0,0,Math.PI*2);g.stroke()}for(const ry of [57,118,192]){g.beginPath();g.ellipse(0,0,192,ry,0,0,Math.PI*2);g.stroke()}timelineLine(g,-192,0,192,0,'#ffffff25',1.3);timelineLine(g,0,-192,0,192,'#ffffff25',1.3);g.restore()}
export async function makeTimelinePosters({trips,icon}){
 if(!trips.length)throw Error('Добавьте хотя бы одно путешествие.');
 const pages=timelinePages(trips),years=trips.map(timelineYear),period=Math.min(...years)===Math.max(...years)?String(years[0]):Math.min(...years)+' — '+Math.max(...years);
 const results=[];
 for(let pi=0;pi<pages.length;pi++){
  const list=pages[pi],groups=new Map();for(const t of list){const y=timelineYear(t);if(!groups.has(y))groups.set(y,[]);groups.get(y).push(t)}
  const W=1080,H=232+groups.size*72+list.length*156+134,{canvas:c,g}=posterSurface(W,H);
  await drawBrandBackdrop(g,W,H);
  fill(g,48,220,984,groups.size*72+list.length*156+26,26,'#fffffff2');
  await smallBrand(g,icon,56,36);
  text(g,'Хронология путешествий',56,135,57,INK,700);
  
  const photos=await Promise.all(list.map(t=>t.cover?photo(t.cover).catch(()=>null):Promise.resolve(null)));const byTrip=new Map(list.map((t,i)=>[t.id,photos[i]]));
  let y=240;const lineX=203;timelineLine(g,lineX,y+31,lineX,y+groups.size*72+list.length*156-78,'#bfcce0',1.5,[4,7]);
  const normalized=s=>String(s||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  for(const [year,items] of groups){
   text(g,String(year),56,y+8,43,INK,650);timelineDot(g,lineX,y+31,5.5,'#8ba0bd');timelineLine(g,lineX+19,y+31,1024,y+31,'#dce4ef',1.25);y+=72;
   for(const [j,t] of items.entries()){
    timelineDot(g,lineX,y+67,6,'#ff6234');timelineLine(g,lineX+10,y+67,229,y+67,'#c7d4e5',1.2);
    const img=byTrip.get(t.id),tx=246,available=img?529:772;
    if(img)crop(g,img,814,y+7,210,126,12);
    const date=timelineDate(t),name=t.title||'Путешествие';
    if(date)fit(g,date,tx,y+12,available,22,MUTED,400,17);
    fit(g,name,tx,date?y+42:y+24,available,37,INK,700,25);
    const locations=[...new Set((t.places||[]).filter(Boolean))].filter(p=>normalized(p)!==normalized(name)).join(' · ');
    if(locations)fit(g,locations,tx,date?y+94:y+76,available,23,MUTED,400,18);
    if(j<items.length-1)timelineLine(g,246,y+146,1024,y+146,'#dce4ef',1.1);
    y+=156;
   }
  }
  
  if(pages.length>1)rightText(g,String(pi+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0'),1024,H-32,18,'#34445c',500);
  results.push({canvas:c,filename:'vnukov-timeline-'+period.replace(/[^0-9]+/g,'-')+(pages.length>1?'-'+(pi+1):'')+'.png'});
 }
 return results;
}
