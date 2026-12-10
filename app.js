import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm';
import {disposeMap,showTravelMap,attachPlacePicker} from './map.js?v=4';
let chosenPlaces=[];
const db=createClient('https://uuvqpsywvubdaapgfqwj.supabase.co','sb_publishable_w9ndhsUnkr9_Lh2pog5reA_Sw6S2YES');
const view=document.querySelector('#view'), nav=document.querySelector('nav'), avatar=document.querySelector('.avatar');
let user=null, trips=[], people=[], profile=null, selected=new Set(), pending=[], current='home', generation=0, busy=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=async q=>{const {data,error}=await q;if(error)throw error;return data};
const err=e=>{const el=document.querySelector('#message');if(el)el.textContent=e?.message||String(e);};
const message='<p id="message" role="status" class="muted"></p>';
const mapArt='<svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+Array.from({length:15},(_,i)=>'<path d="M-30 '+(i*15-80)+' Q60 '+(i*15+65)+' 180 '+(i*15-30)+' T430 '+(i*15+35)+'" fill="none" stroke="#90b5d1" stroke-width=".8" opacity=".8"/>').join('')+'<circle cx="285" cy="70" r="13" fill="#e1edf6" stroke="#f46c42" stroke-width="2"/><path d="M285 45v12m0 26v12m-25-25h12m26 0h12" stroke="#f46c42" stroke-width="2"/></svg>';
let lastLinkRequest=0;
const authParams=new URLSearchParams(location.hash.slice(1));
const authQuery=new URLSearchParams(location.search);
const linkError=authParams.get('error_code')||authQuery.get('error_code')||authParams.get('error')||authQuery.get('error');
let initialAuthMessage=linkError?'Ссылка недействительна или уже использована. Запросите новую ссылку.':'';
function authError(e){
 if(e?.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(e?.code))return 'Достигнут лимит отправки писем. Попробуйте позже.';
 if(e?.code==='email_address_not_authorized'||/email address not authorized/i.test(e?.message||''))return 'Почтовый сервис пока не разрешает отправку на этот адрес.';
 return 'Не удалось отправить ссылку. '+(e?.message||'Проверьте подключение и повторите попытку.');
}
function authScreen(email=''){
 document.body.dataset.screen='auth';nav.hidden=true;avatar.hidden=true;
 if(email){
  view.innerHTML='<div class="eyebrow">Личная география путешествий</div><section class="panel"><h2>Проверьте почту</h2><p>Ссылка для входа запрошена для <strong>'+esc(email)+'</strong>.</p><p class="muted">Откройте последнее письмо от Supabase и нажмите на ссылку в этом же браузере. Если письма нет, проверьте папку «Спам».</p><button class="primary" id="resendLink">Отправить повторно</button><button class="secondary" id="changeEmail" style="margin-top:12px">Изменить почту</button>'+message+'</section>';
  document.querySelector('#changeEmail').onclick=()=>authScreen();
  const b=document.querySelector('#resendLink');
  const tick=()=>{if(!b.isConnected)return;const sec=Math.max(0,Math.ceil((lastLinkRequest+60000-Date.now())/1000));b.disabled=sec>0;b.textContent=sec?'Отправить повторно через '+sec+' с':'Отправить повторно';if(sec)setTimeout(tick,1000);};
  b.onclick=()=>requestLink(email,b);tick();return;
 }
 view.innerHTML='<div class="eyebrow">Личная география путешествий</div><section class="panel"><h2>Вход в приложение</h2><p class="muted">Введите электронную почту. Мы отправим одноразовую ссылку для входа в ваш личный архив.</p><form id="authForm"><label class="field">Электронная почта<input type="email" name="email" required autocomplete="email" placeholder="name@example.com"></label><button class="primary">Получить ссылку</button></form>'+message+'</section>';
 if(initialAuthMessage){document.querySelector('#message').textContent=initialAuthMessage;initialAuthMessage='';}
 document.querySelector('#authForm').onsubmit=e=>{e.preventDefault();requestLink(String(new FormData(e.target).get('email')).trim(),e.target.querySelector('button'));};
}
async function requestLink(address,b){
 if(b.disabled)return;b.disabled=true;
 try{await get(db.auth.signInWithOtp({email:address,options:{shouldCreateUser:true,emailRedirectTo:'https://ahmariina.github.io/vnukov/'}}));lastLinkRequest=Date.now();if(!user)authScreen(address);}
 catch(e){err(authError(e));}
 finally{if(b.isConnected)b.disabled=false;}
}
async function load(uid){
 const [p,t,ps,links,photos,pr]=await Promise.all([
 get(db.from('companions').select('id,name,avatar_path').eq('user_id',uid).order('name')),
 get(db.from('trips').select('*').eq('user_id',uid).order('trip_year',{ascending:false}).order('created_at',{ascending:false})),
 get(db.from('places').select('*').eq('user_id',uid).order('position')),
 get(db.from('trip_companions').select('*').eq('user_id',uid)),
 get(db.from('photos').select('*').eq('user_id',uid).order('position')),
 get(db.from('profiles').select('*').eq('user_id',uid).maybeSingle())]);
 const paths=photos.map(x=>x.object_path);const urls=paths.length?await get(db.storage.from('travel-media').createSignedUrls(paths,3600)):[];
 if(user?.id!==uid)return;
 people=p;profile=pr;
 trips=t.map(x=>({...x,year:x.trip_year,places:ps.filter(y=>y.trip_id===x.id).map(y=>y.name),geo:ps.filter(y=>y.trip_id===x.id),people:links.filter(y=>y.trip_id===x.id).map(y=>p.find(z=>z.id===y.companion_id)?.name).filter(Boolean),photos:photos.filter(y=>y.trip_id===x.id).map(y=>({...y,url:urls.find(z=>z.path===y.object_path)?.signedUrl})),cover:urls.find(y=>y.path===(photos.find(z=>z.trip_id===x.id&&z.is_cover)||photos.find(z=>z.trip_id===x.id))?.object_path)?.signedUrl}));
 avatar.textContent=(profile?.display_name||user.email||'?').slice(0,2).toUpperCase();
}
async function sessionChanged(session){
 const next=session?.user||null;if(next?.id===user?.id&&next)return;
 disposeMap();chosenPlaces=[];const token=++generation;user=next;trips=[];people=[];profile=null;selected=new Set();pending=[];busy=false;
 if(!user){authScreen();return}
 nav.hidden=true;avatar.hidden=true;view.innerHTML='<p class="muted">Загружаем ваш архив…</p>';
 try{await load(user.id);if(token!==generation)return;nav.hidden=false;avatar.hidden=false;render('home')}
 catch(e){if(token!==generation)return;view.innerHTML='<section class="panel"><h2>Не удалось загрузить архив</h2>'+message+'<button class="secondary" id="retry">Повторить</button> <button class="secondary" id="logout">Выйти</button></section>';err(e);document.querySelector('#retry').onclick=()=>{user=null;sessionChanged(session)};document.querySelector('#logout').onclick=()=>db.auth.signOut();}
}
const summary=()=>'<div class="panel stats"><div><strong>'+trips.length+'</strong><small>поездок</small></div><div><strong>'+new Set(trips.flatMap(t=>t.places.map(p=>p.toLocaleLowerCase()))).size+'</strong><small>мест</small></div><div><strong>'+new Set(trips.map(t=>t.year)).size+'</strong><small>лет в пути</small></div></div>';
const card=t=>'<article class="trip"><div class="trip-media">'+(t.cover?'<img class="cover" src="'+esc(t.cover)+'" alt="Обложка поездки" loading="lazy">':'<div class="trip-placeholder">'+mapArt+'<span>ПУТЕШЕСТВИЕ / '+esc(t.year)+'</span></div>')+'<span class="trip-year">'+esc(t.year)+'</span></div><div class="trip-body"><span class="eyebrow">Личный архив</span><h3>'+esc(t.title)+'</h3><p class="trip-places">'+t.places.map(esc).join(' · ')+'</p><div class="chips">'+(t.solo?'<span class="chip">Один</span>':'')+t.people.map(x=>'<span class="chip person-chip"><span class="initial">'+esc(x.slice(0,1).toUpperCase())+'</span>'+esc(x)+'</span>').join('')+'</div>'+(t.memories?'<p class="trip-memory">'+esc(t.memories)+'</p>':'')+'<button class="trip-open" data-trip="'+esc(t.id)+'">Открыть путешествие <span aria-hidden="true">↗</span></button></div></article>';
function render(name){
 if(!user||busy)return;disposeMap();current=name;document.body.dataset.screen=name;document.querySelectorAll('nav button').forEach(b=>b.dataset.view===name?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(name==='home'){view.innerHTML='<div class="home-heading"><h2>Моя география<span class="accent">.</span></h2></div><div class="home-layout"><div id="travelMap"></div><aside class="home-side"><div class="section-heading"><h3>За все годы</h3></div>'+summary()+'<div class="section-heading"><h3>Последнее путешествие</h3>'+(trips.length?'<button class="text-button" data-view="archive">Все ↗</button>':'')+'</div>'+(trips.length?card(trips[0]):'<section class="panel empty"><div class="empty-art" aria-hidden="true">'+mapArt+'<span>01</span></div><h3>Первая точка на карте</h3><p>Добавьте поездку, даже если помните только год.</p><button class="primary" data-view="add">Добавить путешествие</button></section>')+'</aside></div>';showTravelMap(document.querySelector('#travelMap'),trips,detail);}
 else if(name==='archive'){view.innerHTML='<div class="eyebrow">Хронология / личный архив</div><h2>Путешествия<span class="accent">.</span></h2><label class="field">Год<select id="yearFilter"><option value="">Все годы</option>'+[...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a).map(y=>'<option>'+y+'</option>').join('')+'</select></label><div id="tripList">'+(trips.length?trips.map(card).join(''):'<p class="muted">Пока нет путешествий.</p>')+'</div>';document.querySelector('#yearFilter').onchange=e=>document.querySelector('#tripList').innerHTML=trips.filter(t=>!e.target.value||String(t.year)===e.target.value).map(card).join('');}
 else if(name==='stats'){view.innerHTML='<div class="eyebrow">География в цифрах</div><h2>Статистика<span class="accent">.</span></h2>'+summary()+'<div class="panel"><h3>По годам</h3>'+([...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a).map(y=>'<p class="row"><span>'+y+'</span><strong>'+trips.filter(t=>t.year===y).length+'</strong></p>').join('')||'<p class="muted">Данные появятся после первой поездки.</p>')+'</div>';}
 else if(name==='profile'){view.innerHTML='<h2>Профиль</h2><section class="panel"><p class="muted">'+esc(user.email)+'</p><form id="profileForm"><label class="field">Ваше имя<input name="name" maxlength="100" value="'+esc(profile?.display_name||'')+'"></label><button class="primary">Сохранить</button></form>'+message+'<button class="secondary" id="logout">Выйти из аккаунта</button></section>';document.querySelector('#profileForm').onsubmit=async e=>{e.preventDefault();try{const uid=user.id;profile=await get(db.from('profiles').upsert({user_id:uid,display_name:String(new FormData(e.target).get('name')).trim()}).select().single());if(user?.id!==uid)return;avatar.textContent=(profile.display_name||user.email).slice(0,2).toUpperCase();document.querySelector('#message').textContent='Имя сохранено.'}catch(e){err(e)}};document.querySelector('#logout').onclick=async()=>{try{await get(db.auth.signOut());await sessionChanged(null)}catch(e){err(e)}};}
 else if(name==='add'){selected=new Set();pending=[];view.innerHTML='<div class="eyebrow">Новая запись / личный архив</div><h2>Новое путешествие<span class="accent">.</span></h2><form id="tripForm"><label class="field">Фотографии (до 10; первая — обложка)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple></label><label class="field">Название<input name="title" required maxlength="160" placeholder="Например, выходные в Пскове"></label><fieldset class="date-block"><legend>Когда путешествовали?</legend><div class="date-modes"><label><input type="radio" name="dateMode" value="year" checked><span>Год</span></label><label><input type="radio" name="dateMode" value="month"><span>Месяц</span></label><label><input type="radio" name="dateMode" value="exact"><span>Точные даты</span></label></div><div id="approxDates"><label class="field">Год<input name="year" type="text" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="2024" value="'+new Date().getFullYear()+'"></label><label class="field" id="monthField" hidden>Месяц<select name="month" disabled><option value="">Выберите месяц</option>'+['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'].map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('')+'</select></label></div><div id="exactDates" hidden><label class="field">Начало<input name="start" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10" disabled></label><label class="field">Окончание (если известно)<input name="end" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10" disabled></label></div><p class="date-hint">Укажите только то, что помните.</p></fieldset><div class="field">Посещённые места<div id="placePicker" class="field"></div></div><div class="field">С кем был<div class="chips" id="people"></div><div class="row"><input id="newPerson" maxlength="100" placeholder="Имя спутника"><button type="button" class="secondary" id="addPerson">+</button></div><label><input name="solo" type="checkbox" style="width:auto"> Путешествовал один</label></div><label class="field">Теги (через запятую)<input name="tags" placeholder="Природа, автомобиль"></label><label class="field">Воспоминания<textarea name="memories" placeholder="Что запомнилось?"></textarea></label><button class="primary">Сохранить</button>'+message+'</form>';chosenPlaces=attachPlacePicker(document.querySelector('#placePicker'));bindTripDates(document.querySelector('#tripForm'));drawPeople();document.querySelector('#addPerson').onclick=()=>{const input=document.querySelector('#newPerson');const n=input.value.trim();if(!n)return;let p=[...people,...pending].find(x=>x.name.toLocaleLowerCase()===n.toLocaleLowerCase());if(!p){p={id:crypto.randomUUID(),name:n};pending.push(p)}selected.add(p.id);input.value='';document.querySelector('[name=solo]').checked=false;drawPeople()};document.querySelector('[name=solo]').onchange=e=>{if(e.target.checked){selected.clear();drawPeople()}};document.querySelector('#tripForm').onsubmit=saveTrip;}
}
function drawPeople(){const el=document.querySelector('#people');el.replaceChildren();for(const p of [...people,...pending]){const b=document.createElement('button');b.type='button';b.className='chip';const initial=document.createElement("span");initial.className="initial";initial.textContent=p.name.slice(0,1).toUpperCase();b.classList.add("person-chip");b.append(initial,document.createTextNode(p.name));b.setAttribute('aria-pressed',selected.has(p.id));b.onclick=()=>{selected.has(p.id)?selected.delete(p.id):selected.add(p.id);if(selected.size)document.querySelector('[name=solo]').checked=false;drawPeople()};el.append(b)}}
function bindTripDates(form){
 const approx=form.querySelector('#approxDates'),exact=form.querySelector('#exactDates'),month=form.querySelector('#monthField'),year=form.elements.year,monthInput=form.elements.month,start=form.elements.start,end=form.elements.end;
 function sync(){const mode=form.elements.dateMode.value,isExact=mode==='exact',isMonth=mode==='month';approx.hidden=isExact;exact.hidden=!isExact;month.hidden=!isMonth;year.disabled=isExact;year.required=!isExact;monthInput.disabled=!isMonth;monthInput.required=isMonth;start.disabled=!isExact;start.required=isExact;end.disabled=!isExact;}
 for(const r of form.querySelectorAll('[name=dateMode]'))r.addEventListener('change',sync);
 for(const input of [start,end])input.addEventListener('blur',()=>{const v=input.value.trim();if(/^\d{8}$/.test(v))input.value=v.slice(0,2)+'.'+v.slice(2,4)+'.'+v.slice(4);});
 sync();
}
function parseTripDate(value){
 const v=String(value||'').trim();if(!v)return null;
 const m=v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)||v.match(/^(\d{2})(\d{2})(\d{4})$/);
 if(!m)return false;const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]);if(y<1800||y>2200||mo<1||mo>12||d<1||d>31)return false;
 const dt=new Date(Date.UTC(y,mo-1,d));if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return false;
 return String(y)+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function readTripDates(f){
 const mode=f.get('dateMode');if(mode==='exact'){
 const start=parseTripDate(f.get('start')),end=parseTripDate(f.get('end'));
 if(!start||end===false)throw Error('Введите корректную дату в формате ДД.ММ.ГГГГ.');
 if(end&&end<start)throw Error('Окончание не может быть раньше начала.');
 return {year:Number(start.slice(0,4)),month:Number(start.slice(5,7)),start,end};
 }
 const year=Number(f.get('year')),month=mode==='month'?Number(f.get('month')):null;
 if(!Number.isInteger(year)||year<1800||year>2200)throw Error('Введите год четырьмя цифрами.');
 if(mode==='month'&&(!Number.isInteger(month)||month<1||month>12))throw Error('Выберите месяц.');
 return {year,month,start:null,end:null};
}
async function saveTrip(e){
 e.preventDefault();if(busy||!user)return;const uid=user.id,f=new FormData(e.target),button=e.target.querySelector('button.primary'),split=s=>String(s||'').split(',').map(p=>p.trim()).filter(Boolean),places=chosenPlaces.map(p=>({...p})),files=f.getAll('photos').filter(x=>x.size),title=String(f.get('title')).trim(),dateMode=f.get('dateMode');let year,month,start,end;
 try{({year,month,start,end}=readTripDates(f));}catch(e){err(e);return}
 if(!title||!places.length){err('Укажите название и посещённые места.');return}
 if(files.length>10||files.some(x=>x.size>15728640||!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(x.type))){err('До 10 фотографий в поддерживаемом формате, каждая до 15 МБ.');return}
 busy=true;button.disabled=true;let tripId=null,complete=false;const uploaded=[],chosen=[...selected];
 try{
 const added=pending.filter(p=>chosen.includes(p.id));if(added.length)await get(db.from('companions').insert(added.map(p=>({...p,user_id:uid}))));
 tripId=crypto.randomUUID();
 await get(db.from('trips').insert({id:tripId,user_id:uid,title,trip_year:year,trip_month:month,start_date:start,end_date:end,memories:String(f.get('memories')),tags:split(f.get('tags')),solo:f.get('solo')==='on'}));
 await get(db.from('places').insert(places.map((p,position)=>({user_id:uid,trip_id:tripId,...p,position}))));
 if(chosen.length)await get(db.from('trip_companions').insert(chosen.map(companion_id=>({user_id:uid,trip_id:tripId,companion_id}))));
 for(const [position,file] of files.entries()){const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'})[file.type];const path=uid+'/'+tripId+'/'+crypto.randomUUID()+'.'+ext;await get(db.storage.from('travel-media').upload(path,file,{contentType:file.type,upsert:false}));uploaded.push(path);await get(db.from('photos').insert({user_id:uid,trip_id:tripId,object_path:path,position,is_cover:position===0}));}
 complete=true;await load(uid);if(user?.id!==uid)return;busy=false;render('home');
 }catch(e){let cleanupFailed=false;if(!complete&&user?.id===uid){if(tripId){const r=await db.from('trips').delete().eq('user_id',uid).eq('id',tripId);cleanupFailed=!!r.error;}if(uploaded.length){const r=await db.storage.from('travel-media').remove(uploaded);cleanupFailed=cleanupFailed||!!r.error;}try{people=await get(db.from('companions').select('id,name,avatar_path').eq('user_id',uid).order('name'));pending=pending.filter(p=>!people.some(x=>x.id===p.id));drawPeople()}catch{}}if(user?.id===uid)err(complete?'Поездка сохранена, но не удалось обновить архив. Откройте приложение заново.':(cleanupFailed?'Не удалось полностью отменить сохранение. Проверьте архив. ':'Не удалось сохранить: ')+(e.message||e));}
 finally{if(user?.id===uid){busy=false;button.disabled=complete;}}
}
function detail(id){const t=trips.find(x=>x.id===id);if(!t)return;disposeMap();document.body.dataset.screen='detail';view.innerHTML='<button class="secondary" data-view="archive">← Архив</button>'+card(t)+'<section class="panel"><h3>Фотографии</h3><div class="gallery">'+t.photos.filter(p=>p.url).map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(p.url)+'" alt="Фото путешествия" loading="lazy"></a>').join('')+'</div><p class="muted">'+esc([t.start_date,t.end_date].filter(Boolean).join(' — '))+'</p><div class="chips">'+t.tags.map(x=>'<span class="chip">'+esc(x)+'</span>').join('')+'</div></section><div id="tripMap"></div>';current='detail';showTravelMap(document.querySelector('#tripMap'),[t],()=>{}, {filter:false});}
document.addEventListener('click',e=>{if(!user||busy)return;const b=e.target.closest('[data-view]'),t=e.target.closest('[data-trip]');if(b){render(b.dataset.view);window.scrollTo(0,0)}else if(t){detail(t.dataset.trip);window.scrollTo(0,0)}});
nav.hidden=true;avatar.hidden=true;view.innerHTML='<p class="muted">Подключение…</p>';
db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>sessionChanged(session),0)});
