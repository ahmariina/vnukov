import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm';
import {disposeMap,showTravelMap,attachPlacePicker} from './map.js?v=34';
import {makeTimelinePosters,openPosterPreview} from './export.js?v=28';
let chosenPlaces=[];
const db=createClient('https://uuvqpsywvubdaapgfqwj.supabase.co','sb_publishable_w9ndhsUnkr9_Lh2pog5reA_Sw6S2YES');
const view=document.querySelector('#view'), nav=document.querySelector('nav'), avatar=document.querySelector('.avatar');
let user=null, trips=[], people=[], profile=null, selected=new Set(), pending=[], current='home', generation=0, busy=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=async q=>{const {data,error}=await q;if(error)throw error;return data};
const err=e=>{const el=document.querySelector('#message');if(el)el.textContent=e?.message||String(e);};
const message='<p id="message" role="status" class="muted"></p>';
const mapArt='<svg viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+Array.from({length:15},(_,i)=>'<path d="M-30 '+(i*15-80)+' Q60 '+(i*15+65)+' 180 '+(i*15-30)+' T430 '+(i*15+35)+'" fill="none" stroke="#90b5d1" stroke-width=".8" opacity=".8"/>').join('')+'<circle cx="285" cy="70" r="13" fill="#e1edf6" stroke="#ff6234" stroke-width="2"/><path d="M285 45v12m0 26v12m-25-25h12m26 0h12" stroke="#ff6234" stroke-width="2"/></svg>';
const SITE='https://ahmariina.github.io/vnukov/';
const authParams=new URLSearchParams(location.hash.slice(1)),authQuery=new URLSearchParams(location.search);
const linkError=authParams.get('error_code')||authQuery.get('error_code')||authParams.get('error')||authQuery.get('error');
let initialAuthMessage=linkError?'Ссылка недействительна или уже использована. Запросите новую ссылку.':'';
let recovering=!linkError&&(authParams.get('type')==='recovery'||authQuery.get('type')==='recovery'),authBusy=false;
function authError(e){
 const m=e?.message||'',code=e?.code;
 if(e?.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(code))return 'Слишком много запросов. Попробуйте позже.';
 if(code==='email_address_not_authorized'||/email address not authorized/i.test(m))return 'Встроенная почта Supabase не разрешает отправку на этот адрес.';
 if(code==='invalid_credentials'||/invalid login credentials/i.test(m))return 'Неверная почта или пароль.';
 if(code==='email_not_confirmed'||/email not confirmed/i.test(m))return 'Сначала подтвердите почту.';
 if(code==='weak_password')return 'Выберите более надёжный пароль.';
 if(code==='reauthentication_needed')return 'Для смены пароля войдите заново или воспользуйтесь восстановлением.';
 return 'Не удалось выполнить действие. '+(m||'Повторите попытку.');
}
function bindPasswordVisibility(root){
 for(const input of root.querySelectorAll('input[type=password]')){
  if(input.closest('.password-wrap'))continue;
  const wrap=document.createElement('span');wrap.className='password-wrap';input.before(wrap);wrap.append(input);
  const b=document.createElement('button');b.type='button';b.className='password-eye';b.setAttribute('aria-label','Показать пароль');b.setAttribute('aria-pressed','false');
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
  b.innerHTML=icon+'</svg>';b.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');b.innerHTML=icon+(show?'<path d="m3 3 18 18"/>':'')+'</svg>';};wrap.append(b);
 }
}
function tripCountryValue(f,places){return String(f.get('country')||'').trim()||[...new Set(places.map(p=>String(p.country||'').trim()).filter(Boolean))].join(', ')||null;}
function authScreen(mode='login',email='',notice=''){
 document.body.dataset.screen='auth';nav.hidden=true;avatar.hidden=true;
 const signup=mode==='signup',reset=mode==='reset',magic=mode==='magic',recover=mode==='recover',login=mode==='login';
 const title=signup?'Регистрация':reset?'Восстановление пароля':magic?'Вход по ссылке':recover?'Новый пароль':'Вход в аккаунт';
 const pass=login||signup||recover;
 view.innerHTML='<section class="panel auth-panel"><h2>'+title+'</h2><p class="auth-subtitle">'+(signup?'Начните своё путешествие':reset?'Получите ссылку для смены пароля':magic?'Для аккаунтов, созданных без пароля':recover?'Придумайте новый пароль':'Продолжите своё путешествие')+'</p><form id="authForm">'+(!recover?'<label class="field">Электронная почта<input type="email" name="email" required autocomplete="email" placeholder="name@example.com" value="'+esc(email)+'"></label>':'')+(pass?'<label class="field">Пароль<input type="password" name="password" required '+(signup||recover?'minlength="8" autocomplete="new-password" placeholder="Не менее 8 символов"':'autocomplete="current-password" placeholder="Ваш пароль"')+'></label>':'')+'<button class="primary">'+(signup?'Создать аккаунт':reset||magic?'Получить ссылку':recover?'Сохранить пароль':'Войти')+'</button></form><div class="auth-links">'+(login?'<button type="button" class="text-button" data-auth-mode="signup">Создать аккаунт</button><button type="button" class="text-button" data-auth-mode="reset">Забыли пароль?</button><button type="button" class="text-button auth-legacy-link" data-auth-mode="magic">Войти по ссылке</button>':!recover?'<button type="button" class="text-button" data-auth-mode="login">Вернуться ко входу</button>':'')+'</div>'+message+'</section>';
 const form=document.querySelector('#authForm'),msg=document.querySelector('#message');bindPasswordVisibility(form);msg.textContent=notice||initialAuthMessage;initialAuthMessage='';
 for(const b of view.querySelectorAll('[data-auth-mode]'))b.onclick=()=>{if(!authBusy)authScreen(b.dataset.authMode,form.elements.email?.value||'')};
 form.onsubmit=async ev=>{
  ev.preventDefault();if(authBusy)return;authBusy=true;const b=form.querySelector('button.primary'),f=new FormData(form),address=String(f.get('email')||'').trim(),password=String(f.get('password')||'');b.disabled=true;msg.textContent='';
  try{
   if(signup){const d=await get(db.auth.signUp({email:address,password,options:{emailRedirectTo:SITE}}));if(!d.session&&form.isConnected)authScreen('login',address,'Если регистрация доступна, письмо для подтверждения отправлено. Проверьте почту и войдите.');}
   else if(reset){await get(db.auth.resetPasswordForEmail(address,{redirectTo:SITE}));if(form.isConnected)msg.textContent='Если аккаунт существует, ссылка отправлена. Проверьте почту и спам.';}
   else if(magic){await get(db.auth.signInWithOtp({email:address,options:{shouldCreateUser:false,emailRedirectTo:SITE}}));if(form.isConnected)msg.textContent='Проверьте почту и спам. После входа установите пароль в профиле.';}
   else if(recover){await get(db.auth.updateUser({password}));const d=await get(db.auth.getSession());recovering=false;user=null;await sessionChanged(d.session);}
   else{await get(db.auth.signInWithPassword({email:address,password}));}
  }catch(e){if(form.isConnected)msg.textContent=authError(e);}
  finally{authBusy=false;if(form.isConnected){b.disabled=false;if(form.elements.password)form.elements.password.value='';}}
 };
}
function bindPasswordForm(){
 const form=document.querySelector('#accountPasswordForm');if(!form)return;bindPasswordVisibility(form);form.onsubmit=async ev=>{
  ev.preventDefault();const button=form.querySelector('button'),msg=form.querySelector('[role=status]'),password=form.elements.password.value;button.disabled=true;msg.textContent='';
  try{await get(db.auth.updateUser({password}));if(form.isConnected){form.reset();msg.textContent='Пароль сохранён. Теперь можно входить по почте и паролю.';}}
  catch(e){if(form.isConnected)msg.textContent=authError(e);}
  finally{if(form.isConnected)button.disabled=false;}
 };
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
 if(!user){authScreen();window.finishLaunch?.();return}
 nav.hidden=true;avatar.hidden=true;view.innerHTML='<p class="muted">Загружаем ваш архив…</p>';
 try{await load(user.id);if(token!==generation)return;nav.hidden=false;avatar.hidden=false;const ready=render('home');if(document.getElementById('launch-screen')){await Promise.race([Promise.resolve(ready),new Promise(resolve=>setTimeout(resolve,8000))]);if(token===generation)window.finishLaunch?.();}}
 catch(e){if(token!==generation)return;view.innerHTML='<section class="panel"><h2>Не удалось загрузить архив</h2>'+message+'<button class="secondary" id="retry">Повторить</button> <button class="secondary" id="logout">Выйти</button></section>';err(e);document.querySelector('#retry').onclick=()=>{user=null;sessionChanged(session)};document.querySelector('#logout').onclick=()=>db.auth.signOut();window.finishLaunch?.();}
}
const plural=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
const countLabel=(n,forms)=>n+' '+plural(n,forms);
const tripPlaces=t=>t.geo||[];
const keyPlace=p=>p.latitude!=null&&p.longitude!=null?Number(p.latitude).toFixed(4)+','+Number(p.longitude).toFixed(4):[p.name,p.region,p.country].map(x=>String(x||'').trim().toLowerCase()).join('|');
const coordsValid=p=>p&&p.latitude!=null&&p.longitude!=null&&Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude));
function distanceKm(lat1,lon1,lat2,lon2){const r=Math.PI/180,a=(Math.sin((lat2-lat1)*r/2)**2)+Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin((lon2-lon1)*r/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))))}
function calculateStats(list,home){
 const places=new Map(),years=new Map(),seasons=new Map(),companions=new Map();let longest=null,far=null;
 for(const t of list){years.set(t.year,(years.get(t.year)||0)+1);const seen=new Set();
 for(const p of tripPlaces(t)){const key=keyPlace(p);if(!seen.has(key)){seen.add(key);const old=places.get(key);places.set(key,{name:p.name,n:(old?.n||0)+1})}if(home?.home_lat!=null&&home?.home_lon!=null&&coordsValid(p)){const km=distanceKm(home.home_lat,home.home_lon,p.latitude,p.longitude);if(!far||km>far.km)far={name:p.name,km}}}
 const m=Number(t.trip_month||(t.start_date||'').slice(5,7));if(m>=1&&m<=12){const season=['Зима','Весна','Лето','Осень'][Math.floor(m%12/3)];seasons.set(season,(seasons.get(season)||0)+1)}
 for(const p of new Set(t.people||[]))companions.set(p,(companions.get(p)||0)+1);
 if(t.start_date&&t.end_date){const days=Math.round((Date.parse(t.end_date)-Date.parse(t.start_date))/86400000)+1;if(days>0&&(!longest||days>longest.days))longest={days,title:t.title,year:t.year}}}
 const top=m=>{const values=[...m.entries()];if(!values.length)return null;const n=Math.max(...values.map(x=>typeof x[1]==='number'?x[1]:x[1].n));const winners=values.filter(x=>(typeof x[1]==='number'?x[1]:x[1].n)===n).map(x=>typeof x[1]==='number'?String(x[0]):x[1].name);return {n,names:[...new Set(winners)]}};
 return {places:places.size,years,year:top(years),season:top(seasons),companion:top(companions),place:top(places),longest,far};
}
const summary=()=>{const n=calculateStats(trips,profile);return '<div class="panel stats"><div><strong>'+trips.length+'</strong><small>'+plural(trips.length,['поездка','поездки','поездок'])+'</small></div><div><strong>'+n.places+'</strong><small>'+plural(n.places,['место','места','мест'])+'</small></div></div>'};
function extraTravelStats(){const visits=new Map(),months=Array(12).fill(0),countries=new Set(),peopleSet=new Set();let solo=0,company=0,unknown=0,total=0,largest=null,shortest=null;const pts=[];for(const t of trips){const unique=new Map((t.geo||[]).map(p=>[keyPlace(p),p]));total+=unique.size;if(!largest||unique.size>largest.n)largest={n:unique.size,title:t.title};for(const [k,p] of unique){visits.set(k,(visits.get(k)||0)+1);if(p.country)countries.add(p.country);if(coordsValid(p))pts.push(p)}const m=Number(t.trip_month||(t.start_date||'').slice(5,7));if(m>=1&&m<=12)months[m-1]++;if(t.solo)solo++;else if(t.people?.length){company++;t.people.forEach(p=>peopleSet.add(p))}else unknown++;if(t.start_date&&t.end_date){const d=Math.round((Date.parse(t.end_date)-Date.parse(t.start_date))/86400000)+1;if(d>0&&(!shortest||d<shortest.d))shortest={d,title:t.title}}}
 const repeated=[...visits.values()].filter(n=>n>1).length;const extremes=[['Север','latitude',1],['Юг','latitude',-1],['Восток','longitude',1],['Запад','longitude',-1]].map(([label,key,sign])=>{const p=pts.reduce((a,b)=>!a||sign*Number(b[key])>sign*Number(a[key])?b:a,null);return '<div><small>'+label+'</small><strong>'+esc(p?.name||'—')+'</strong></div>'}).join('');
 const names=['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'],max=Math.max(1,...months);const chart=months.map((n,i)=>'<div class="month-col"><b>'+n+'</b><i style="height:'+Math.max(3,n/max*84)+'px"></i><small>'+names[i]+'</small></div>').join('');
 const fact=(label,value,note='')=>'<div class="extra-fact"><small>'+label+'</small><strong>'+value+'</strong><span>'+note+'</span></div>';
 return '<section class="stats-section"><div class="stats-section-head"><h3>Четыре стороны света</h3></div><div class="compass-facts">'+extremes+'</div></section><section class="stats-section"><div class="stats-section-head"><h3>Календарь поездок</h3><span>По месяцу начала</span></div><div class="month-chart">'+chart+'</div></section><section class="stats-section"><div class="stats-section-head"><h3>Привычки в путешествиях</h3></div><div class="extra-facts">'+fact('Страны',countries.size||'—','По указанным странам')+fact('Мест за поездку',trips.length?(total/trips.length).toLocaleString('ru-RU',{maximumFractionDigits:1}):'—','В среднем')+fact('Возвращения',repeated,'Места, посещённые повторно')+fact('Самая насыщенная поездка',largest?largest.n:'—',esc(largest?.title||''))+fact('Самая короткая поездка',shortest?countLabel(shortest.d,['день','дня','дней']):'—',esc(shortest?.title||''))+fact('Разных спутников',peopleSet.size)+'</div><div class="company-breakdown"><h3>С кем в дорогу</h3><div class="company-meter">'+[solo,company,unknown].map((n,i)=>'<i class="company-'+i+'" style="flex:'+n+'"></i>').join('')+'</div><div class="company-legend"><span>Один — '+solo+'</span><span>В компании — '+company+'</span><span>Не указано — '+unknown+'</span></div></div></section>';
}

function openTimelineExport(){
 if(!trips.length)return;const snapshot=trips.slice();const periods=[['','Все годы'],...[...new Set(snapshot.map(t=>t.year))].sort((a,b)=>b-a).map(y=>[String(y),String(y)])];const logo=fetch('./icon.svg?v=16').then(r=>r.ok?r.text():null).catch(()=>null);
 openPosterPreview({title:'Таймлайн',periods,generate:async period=>makeTimelinePosters({trips:snapshot.filter(t=>!period||String(t.year)===period),icon:await logo})});
}

function statsMarkup(){
 const n=calculateStats(trips,profile),nTrips=trips.length,tripWord=k=>plural(k,['поездка','поездки','поездок']);
 const icons={pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>'};
 const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
 const rank=(x,none='Пока нет данных')=>!x?{value:'—',note:none}:x.names.length>1?{value:'Пока без лидера',note:x.names.length+' · по '+x.n+' '+(x.n===1?'поездке':'поездки')}: {value:esc(x.names[0]),note:countLabel(x.n,['поездка','поездки','поездок'])};
 const row=(k,label,obj)=>'<div class="record-row"><span class="record-icon">'+icon(k)+'</span><div class="record-label">'+label+'</div><div class="record-result"><strong>'+obj.value+'</strong><small>'+obj.note+'</small></div></div>';
 const y=n.year,yearText=y&&y.names.length===1?esc(y.names[0]):'—',yearNote=!y?'Добавьте первое путешествие':y.names.length>1?'Несколько лет с одинаковым результатом':countLabel(y.n,['поездка','поездки','поездок'])+' за год';
 const max=Math.max(1,...n.years.values());
 const graph=[...n.years.entries()].sort((a,b)=>a[0]-b[0]).map(([yr,k])=>'<div class="timeline-row"><span>'+yr+'</span><div class="timeline-track"><i style="width:'+k/max*100+'%"></i></div><b>'+k+'</b></div>').join('');
 const far=n.far?{value:Math.round(n.far.km).toLocaleString('ru-RU')+' км',note:esc(n.far.name)+' · по прямой'}:{value:'—',note:profile?.home_city?'Нужны координаты посещённых мест':'<button class="text-button" data-view="profile">Указать город проживания ↗</button>'};
 const longest=n.longest?{value:countLabel(n.longest.days,['день','дня','дней']),note:esc(n.longest.title+' · '+n.longest.year)+(n.longest.days>365?' · проверьте даты':'')}:{value:'—',note:'Нужны даты начала и окончания'};
 return '<div class="stats-heading"><span class="stats-kicker">География путешествий</span><h2>Путешествия в цифрах<span class="accent">.</span></h2></div><div class="stats-overview"><div class="stats-total"><span>За всё время</span><div class="stats-total-numbers"><div><strong>'+nTrips+'</strong><small>'+tripWord(nTrips)+'</small></div><div><strong>'+n.places+'</strong><small>'+plural(n.places,['место','места','мест'])+'</small></div></div></div><div class="stats-highlight brand-cartography"><span>Самый насыщенный год</span><strong>'+yearText+'</strong><small>'+yearNote+'</small></div></div><section class="stats-section"><div class="stats-section-head"><h3>Хронология</h3><button type="button" class="timeline-export-button" id="timelineExport" '+(nTrips?'':'disabled')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg> Скачать таймлайн</button></div>'+(graph?'<div class="timeline">'+graph+'</div>':'<p class="muted">Здесь появится история путешествий.</p>')+'</section><section class="stats-section"><div class="stats-section-head"><h3>Личные рекорды</h3><span>За всё время</span></div><div class="records">'+row('compass','Самая дальняя точка',far)+row('clock','Самая долгая поездка',longest)+row('pin','Самое посещаемое место',rank(n.place))+row('people','Самый частый спутник',rank(n.companion))+row('sun','Самый популярный сезон',rank(n.season,'Нужны месяцы поездок'))+'</div></section>'+extraTravelStats();
}
const card=t=>'<article class="trip"><button type="button" class="trip-media trip-cover-link" data-trip="'+esc(t.id)+'" aria-label="Открыть путешествие: '+esc(t.title)+'">'+(t.cover?'<img class="cover" src="'+esc(t.cover)+'" alt="Обложка поездки" loading="lazy">':'<div class="trip-placeholder brand-cartography"><span>ПУТЕШЕСТВИЕ / '+esc(t.year)+'</span></div>')+'<span class="trip-year">'+esc(t.year)+'</span></button><div class="trip-body"><span class="eyebrow">Путешествие</span><h3>'+esc(t.title)+'</h3><p class="trip-places">'+t.places.map(esc).join(' · ')+'</p><div class="chips">'+(t.solo?'<span class="chip">Один</span>':'')+t.people.map(x=>'<span class="chip person-chip"><span class="initial">'+esc(x.slice(0,1).toUpperCase())+'</span>'+esc(x)+'</span>').join('')+'</div>'+(t.memories?'<p class="trip-memory">'+esc(t.memories)+'</p>':'')+'<button class="trip-open" data-trip="'+esc(t.id)+'">Открыть путешествие <span aria-hidden="true">↗</span></button></div></article>';
function render(name){
 if(!user||busy)return;disposeMap();current=name;document.body.dataset.screen=name;document.querySelectorAll('nav button').forEach(b=>b.dataset.view===name?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(name==='home'){view.innerHTML='<div id="travelMap"></div>';return showTravelMap(document.querySelector('#travelMap'),trips,detail);}
 else if(name==='archive'){view.innerHTML='<div class="eyebrow">Хронология путешествий</div><h2>Путешествия<span class="accent">.</span></h2><label class="field">Год<select id="yearFilter"><option value="">Все годы</option>'+[...new Set(trips.map(t=>t.year))].sort((a,b)=>b-a).map(y=>'<option>'+y+'</option>').join('')+'</select></label><div id="tripList">'+(trips.length?trips.map(card).join(''):'<section class="archive-empty brand-cartography"><h3>Всё начинается с поездки.</h3><p>Добавьте первое путешествие на свою карту.</p><button class="archive-empty-action" data-view="add">Добавить путешествие</button></section>')+'</div>';document.querySelector('#yearFilter').onchange=e=>document.querySelector('#tripList').innerHTML=trips.filter(t=>!e.target.value||String(t.year)===e.target.value).map(card).join('');}
 else if(name==='stats'){view.innerHTML=statsMarkup();document.querySelector('#timelineExport').onclick=openTimelineExport;}
 else if(name==='profile'){view.innerHTML='<h2>Профиль</h2><section class="panel"><p class="muted">'+esc(user.email)+'</p><form id="profileForm"><label class="field">Ваше имя<input name="name" maxlength="100" value="'+esc(profile?.display_name||'')+'"></label><button class="primary">Сохранить</button></form>'+message+'<button class="secondary" id="logout">Выйти из аккаунта</button></section><section class="panel"><h3>Город проживания</h3><p class="muted">Для расчёта расстояний до посещённых мест. Только город, без адреса.</p><div id="homeCityCurrent" class="home-current">'+esc(profile?.home_city||'Не указан')+'</div><label class="field">Найти город<input id="homeCityQuery" placeholder="Например, Москва" maxlength="100"></label><button class="secondary" id="homeSearch">Найти</button><div id="homeResults" class="geo-results"></div><p id="homeMessage" class="muted" role="status"></p><button class="text-button" id="clearHome">Удалить город</button></section>';document.querySelector('#profileForm').onsubmit=async e=>{e.preventDefault();try{const uid=user.id;profile=await get(db.from('profiles').upsert({user_id:uid,display_name:String(new FormData(e.target).get('name')).trim()}).select().single());if(user?.id!==uid)return;avatar.textContent=(profile.display_name||user.email).slice(0,2).toUpperCase();document.querySelector('#message').textContent='Имя сохранено.'}catch(e){err(e)}};document.querySelector('#logout').onclick=async()=>{try{await get(db.auth.signOut());await sessionChanged(null)}catch(e){err(e)}};bindHomeCity();view.insertAdjacentHTML('beforeend','<section class="panel"><h3>Пароль для входа</h3><p class="muted">Установите пароль, чтобы входить без письма. Если пароль уже есть, здесь его можно изменить.</p><form id="accountPasswordForm"><label class="field">Новый пароль<input type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="Не менее 8 символов"></label><button class="primary">Сохранить пароль</button><p class="muted" role="status"></p></form></section>');bindPasswordForm();}
 else if(name==='add'){selected=new Set();pending=[];view.innerHTML='<div class="eyebrow">Новая запись</div><h2>Новое путешествие<span class="accent">.</span></h2><form id="tripForm"><div class="trip-form-column"><div class="trip-photos"><label class="field">Фотографии (до 10; первая — обложка)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple></label></div><label class="field">Название<input name="title" required maxlength="160" placeholder="Например, выходные в Пскове"></label><label class="field">Страна<input name="country" maxlength="500" placeholder="Например, Россия, Италия"><small class="muted country-field-hint">Если оставить пустым, возьмём страны из добавленных мест.</small></label><fieldset class="date-block"><legend>Когда путешествовали?</legend><div class="date-modes"><label><input type="radio" name="dateMode" value="year" checked><span>Год</span></label><label><input type="radio" name="dateMode" value="month"><span>Месяц</span></label><label><input type="radio" name="dateMode" value="exact"><span>Точные даты</span></label></div><div id="approxDates"><label class="field">Год<input name="year" type="text" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="2024" value="'+new Date().getFullYear()+'"></label><label class="field" id="monthField" hidden>Месяц<select name="month" disabled><option value="">Выберите месяц</option>'+['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'].map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('')+'</select></label></div><div id="exactDates" hidden><label class="field">Начало<input name="start" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10" disabled></label><label class="field">Окончание (если известно)<input name="end" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10" disabled></label></div><p class="date-hint">Укажите только то, что помните.</p></fieldset></div><div class="trip-form-column"><div class="field">Посещённые места<div id="placePicker" class="field"></div></div><div class="field">С кем был<div class="chips" id="people"></div><div class="row"><input id="newPerson" maxlength="100" placeholder="Имя спутника"><button type="button" class="secondary" id="addPerson">+</button></div><label><input name="solo" type="checkbox" style="width:auto"> Путешествовал один</label></div><label class="field">Теги (через запятую)<input name="tags" placeholder="Природа, автомобиль"></label><label class="field">Воспоминания<textarea name="memories" placeholder="Что запомнилось?"></textarea></label></div><button class="primary">Сохранить</button>'+message+'</form>';chosenPlaces=attachPlacePicker(document.querySelector('#placePicker'));bindTripDates(document.querySelector('#tripForm'));drawPeople();document.querySelector('#addPerson').onclick=()=>{const input=document.querySelector('#newPerson');const n=input.value.trim();if(!n)return;let p=[...people,...pending].find(x=>x.name.toLocaleLowerCase()===n.toLocaleLowerCase());if(!p){p={id:crypto.randomUUID(),name:n};pending.push(p)}selected.add(p.id);input.value='';document.querySelector('[name=solo]').checked=false;drawPeople()};document.querySelector('#newPerson').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!e.repeat)document.querySelector('#addPerson').click();}});document.querySelector('[name=solo]').onchange=e=>{if(e.target.checked){selected.clear();drawPeople()}};document.querySelector('#tripForm').onsubmit=saveTrip;}
}
function bindHomeCity(){
 const uid=user.id,q=document.querySelector('#homeCityQuery'),results=document.querySelector('#homeResults'),msg=document.querySelector('#homeMessage'),search=document.querySelector('#homeSearch');
 async function save(p){if(user?.id!==uid||!msg.isConnected)return;try{const updated=await get(db.from('profiles').upsert({user_id:uid,home_city:p?.name||null,home_lat:p?.latitude??null,home_lon:p?.longitude??null}).select().single());if(user?.id!==uid)return;profile=updated;if(msg.isConnected){document.querySelector('#homeCityCurrent').textContent=profile.home_city||'Не указан';results.replaceChildren();q.value='';msg.textContent='Сохранено.'}}catch(e){msg.textContent='Не удалось сохранить город.'}}
 q.setAttribute('enterkeyhint','search');q.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!e.repeat&&!search.disabled)search.click();}});
 search.onclick=async()=>{if(search.disabled)return;const term=q.value.trim();if(term.length<2){msg.textContent='Введите название города.';return}search.disabled=true;results.replaceChildren();msg.textContent='Ищем…';try{const u=new URL('https://geocoding-api.open-meteo.com/v1/search');u.search=new URLSearchParams({name:term,count:'8',language:'ru',format:'json'});const r=await fetch(u,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('search');const d=await r.json();if(user?.id!==uid||!msg.isConnected)return;msg.textContent=d.results?.length?'Выберите нужный город:':'Ничего не найдено.';for(const p of d.results||[]){const b=document.createElement('button');b.type='button';b.className='secondary geo-result';b.textContent=[p.name,p.admin1,p.country].filter(Boolean).join(' · ');b.onclick=()=>save({name:p.name,latitude:p.latitude,longitude:p.longitude});results.append(b)}}catch(e){if(msg.isConnected)msg.textContent='Поиск недоступен. Попробуйте позже.'}finally{search.disabled=false}};
 document.querySelector('#clearHome').onclick=()=>save(null);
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
 await get(db.from('trips').insert({id:tripId,user_id:uid,title,country:tripCountryValue(f,places),trip_year:year,trip_month:month,start_date:start,end_date:end,memories:String(f.get('memories')),tags:split(f.get('tags')),solo:f.get('solo')==='on'}));
 await get(db.from('places').insert(places.map((p,position)=>({user_id:uid,trip_id:tripId,...p,position}))));
 if(chosen.length)await get(db.from('trip_companions').insert(chosen.map(companion_id=>({user_id:uid,trip_id:tripId,companion_id}))));
 for(const [position,file] of files.entries()){const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'})[file.type];const path=uid+'/'+tripId+'/'+crypto.randomUUID()+'.'+ext;await get(db.storage.from('travel-media').upload(path,file,{contentType:file.type,upsert:false}));uploaded.push(path);await get(db.from('photos').insert({user_id:uid,trip_id:tripId,object_path:path,position,is_cover:position===0}));}
 complete=true;await load(uid);if(user?.id!==uid)return;busy=false;render('home');
 }catch(e){let cleanupFailed=false;if(!complete&&user?.id===uid){if(tripId){const r=await db.from('trips').delete().eq('user_id',uid).eq('id',tripId);cleanupFailed=!!r.error;}if(uploaded.length){const r=await db.storage.from('travel-media').remove(uploaded);cleanupFailed=cleanupFailed||!!r.error;}try{people=await get(db.from('companions').select('id,name,avatar_path').eq('user_id',uid).order('name'));pending=pending.filter(p=>!people.some(x=>x.id===p.id));drawPeople()}catch{}}if(user?.id===uid)err(complete?'Поездка сохранена, но не удалось обновить архив. Откройте приложение заново.':(cleanupFailed?'Не удалось полностью отменить сохранение. Проверьте архив. ':'Не удалось сохранить: ')+(e.message||e));}
 finally{if(user?.id===uid){busy=false;button.disabled=complete;}}
}
function openTripEditor(id){
 const t=trips.find(x=>x.id===id);if(!t||busy)return;
 render('add');const form=document.querySelector('#tripForm');if(!form)return;document.body.dataset.screen='edit';current='edit';
 view.querySelector('h2').innerHTML='Редактирование<span class="accent">.</span>';
 const kicker=view.querySelector('.eyebrow');if(kicker)kicker.textContent='Путешествие / изменения';
 const back=document.createElement('button');back.type='button';back.className='text-button detail-back';back.textContent='← К путешествию';back.onclick=()=>{if(!busy)detail(t.id)};view.prepend(back);
 form.elements.title.value=t.title;form.elements.country.value=t.country||[...new Set((t.geo||[]).map(p=>p.country).filter(Boolean))].join(', ');form.elements.memories.value=t.memories||'';form.elements.tags.value=(t.tags||[]).join(', ');
 form.elements.year.value=t.year;form.elements.month.value=t.trip_month||'';const date=d=>d?d.split('-').reverse().join('.'):'';
 form.elements.start.value=date(t.start_date);form.elements.end.value=date(t.end_date);const mode=t.start_date?'exact':t.trip_month?'month':'year';form.querySelector('[name=dateMode][value='+mode+']').checked=true;form.querySelector('[name=dateMode][value='+mode+']').dispatchEvent(new Event('change'));
 const picker=form.querySelector('#placePicker');picker.replaceChildren();chosenPlaces=attachPlacePicker(picker,t.geo||[]);
 selected=new Set(people.filter(p=>t.people.includes(p.name)).map(p=>p.id));form.elements.solo.checked=Boolean(t.solo);drawPeople();
 const keep=new Set(t.photos.map(p=>p.id)),queued=[];const input=form.elements.photos,photoField=input.closest('label');photoField.firstChild.textContent='Добавить фотографии';const oldPhotos=document.createElement('div');oldPhotos.className='edit-photo-grid';photoField.before(oldPhotos);const queueGrid=document.createElement('div');queueGrid.className='edit-photo-grid edit-photo-queue';photoField.after(queueGrid);const photoCount=document.createElement('p');photoCount.className='photo-queue-count';photoCount.setAttribute('role','status');queueGrid.after(photoCount);const updateCount=()=>{photoCount.textContent=(keep.size+queued.length)+' / 10 фотографий'+(queued.length?' · новых: '+queued.length:'')+'. Можно добавлять в несколько заходов.';};
 for(const p of t.photos){const tile=document.createElement('div');tile.className='edit-photo';if(p.url){const img=document.createElement('img');img.src=p.url;img.alt='Фото путешествия';tile.append(img)}else tile.textContent='Фото';const btn=document.createElement('button');btn.type='button';btn.className='edit-photo-remove';btn.textContent='×';btn.setAttribute('aria-label','Убрать фотографию');btn.onclick=()=>{if(busy)return;if(keep.has(p.id)){keep.delete(p.id);tile.classList.add('removed');btn.textContent='↶';btn.setAttribute('aria-label','Вернуть фотографию')}else{if(keep.size+queued.length>=10){photoCount.textContent='Лимит 10 фотографий. Сначала уберите другую фотографию.';return;}keep.add(p.id);tile.classList.remove('removed');btn.textContent='×';btn.setAttribute('aria-label','Убрать фотографию')}updateCount();};tile.append(btn);oldPhotos.append(tile)}
 const fileKey=f=>[f.name,f.size,f.lastModified,f.type].join('|');
 input.addEventListener('change',()=>{if(busy)return;let skipped=0;for(const file of Array.from(input.files||[])){if(!file.size||file.size>15728640||!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||queued.some(q=>fileKey(q.file)===fileKey(file))||keep.size+queued.length>=10){skipped++;continue;}const url=URL.createObjectURL(file),item={file,url};queued.push(item);
 const tile=document.createElement('div');tile.className='edit-photo queued-photo';const img=document.createElement('img');img.src=url;img.alt=file.name;img.onerror=()=>{img.remove();const name=document.createElement('span');name.className='queued-filename';name.textContent=file.name;tile.prepend(name)};tile.append(img);
 const badge=document.createElement('span');badge.className='queued-photo-label';badge.textContent='Новое';tile.append(badge);
 const b=document.createElement('button');b.type='button';b.className='edit-photo-remove';b.textContent='×';b.setAttribute('aria-label','Убрать новое фото');b.onclick=()=>{if(busy)return;const i=queued.indexOf(item);if(i>=0)queued.splice(i,1);URL.revokeObjectURL(url);tile.remove();updateCount();};tile.append(b);queueGrid.append(tile);}
 input.value='';updateCount();if(skipped)photoCount.textContent+=' Не добавлено: '+skipped+' (дубликаты, формат, размер или лимит).';});
 updateCount();const observer=new MutationObserver(()=>{if(!form.isConnected){for(const q of queued)URL.revokeObjectURL(q.url);observer.disconnect();}});observer.observe(view,{childList:true,subtree:true});
 const submit=form.querySelector('button.primary');submit.textContent='Сохранить изменения';form.onsubmit=e=>saveTripEdits(e,t,keep,queued.map(q=>q.file));
 const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary edit-cancel';cancel.textContent='Отмена';cancel.onclick=()=>{if(!busy)detail(t.id)};submit.after(cancel);
 window.scrollTo(0,0);
}
async function saveTripEdits(e,t,keep,files){
 e.preventDefault();if(busy||!user)return;const uid=user.id,form=e.target,button=form.querySelector('button.primary'),f=new FormData(form),title=String(f.get('title')||'').trim(),places=chosenPlaces.map(p=>({name:p.name,region:p.region??null,country:p.country??null,latitude:p.latitude??null,longitude:p.longitude??null}));let dates;
 try{dates=readTripDates(f)}catch(e){err(e);return}if(!title||!places.length){err('Укажите название и посещённые места.');return}
 if(files.length+keep.size>10||files.some(x=>x.size>15728640||!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(x.type))){err('До 10 фотографий в поддерживаемом формате, каждая до 15 МБ.');return}
 busy=true;button.disabled=true;const uploaded=[];let saved=false,attempted=false;
 try{
 for(const file of files){const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'})[file.type];const path=uid+'/'+t.id+'/'+crypto.randomUUID()+'.'+ext;await get(db.storage.from('travel-media').upload(path,file,{contentType:file.type,upsert:false}));uploaded.push(path)}
 const companions=[...people,...pending].filter(p=>selected.has(p.id)).map(p=>({id:p.id,name:p.name}));
 const payload={title,country:tripCountryValue(f,places),trip_year:dates.year,trip_month:dates.month,start_date:dates.start,end_date:dates.end,memories:String(f.get('memories')||''),tags:String(f.get('tags')||'').split(',').map(s=>s.trim()).filter(Boolean),solo:f.get('solo')==='on'};
 attempted=true;await get(db.rpc('edit_travel_trip',{p_trip_id:t.id,p_data:payload,p_places:places,p_companions:companions,p_new_photos:uploaded,p_keep_photos:[...keep]}));saved=true;
 const removed=t.photos.filter(p=>!keep.has(p.id)).map(p=>p.object_path);if(removed.length){try{await db.storage.from('travel-media').remove(removed)}catch{}}
 await load(uid);if(user?.id!==uid)return;busy=false;detail(t.id);
 }catch(e){if(!saved&&uploaded.length&&user?.id===uid){try{if(!attempted){await db.storage.from('travel-media').remove(uploaded)}else{const linked=await get(db.from('photos').select('object_path').eq('user_id',uid).eq('trip_id',t.id).in('object_path',uploaded));const unused=uploaded.filter(p=>!linked.some(x=>x.object_path===p));if(unused.length)await db.storage.from('travel-media').remove(unused)}}catch{}}if(user?.id===uid)err(saved?'Изменения сохранены. Не удалось обновить страницу.':('Не удалось сохранить: '+(e.message||e)))}
 finally{if(user?.id===uid){busy=false;button.disabled=saved;}}
}
function detail(id){
 const t=trips.find(x=>x.id===id);if(!t)return;disposeMap();document.body.dataset.screen='detail';current='detail';
 const dates=[t.start_date,t.end_date].filter(Boolean).map(d=>d.split('-').reverse().join('.')).join(' — ')||(t.trip_month?new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(new Date(t.year,t.trip_month-1,1)):String(t.year));
 view.innerHTML='<button class="text-button detail-back" data-view="archive">← Все путешествия</button><div class="detail-title"><div><span class="stats-kicker">'+esc(dates)+'</span><h2>'+esc(t.title)+'<span class="accent">.</span></h2></div><button type="button" class="secondary trip-edit-button" id="editTrip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m14 5 5 5M4 20l5-1 12-12-5-5L4 14z"/></svg>Редактировать</button></div><div id="tripMap"></div><div class="detail-route-note">Пунктир — условная связь мест в порядке добавления, не фактический путь.</div><section class="detail-content"><div class="detail-meta">'+(t.country?'<h3>Страна</h3><p>'+esc(t.country)+'</p>':'')+'<h3>Места</h3><p>'+t.places.map(esc).join(' → ')+'</p>'+(t.people.length||t.solo?'<h3>Спутники</h3><div class="chips">'+(t.solo?'<span class="chip">Один</span>':'')+t.people.map(x=>'<span class="chip person-chip"><span class="initial">'+esc(x.slice(0,1).toUpperCase())+'</span>'+esc(x)+'</span>').join('')+'</div>':'')+(t.memories?'<h3>Воспоминания</h3><p class="detail-memory">'+esc(t.memories)+'</p>':'')+(t.tags.length?'<div class="chips">'+t.tags.map(x=>'<span class="chip">'+esc(x)+'</span>').join('')+'</div>':'')+'</div>'+(t.photos.some(p=>p.url)?'<div><h3>Фотографии</h3><div class="gallery">'+t.photos.filter(p=>p.url).map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(p.url)+'" alt="Фото путешествия" loading="lazy"></a>').join('')+'</div></div>':'')+'</section>';
 document.querySelector('#editTrip').onclick=()=>openTripEditor(t.id);showTravelMap(document.querySelector('#tripMap'),[t],()=>{}, {filter:false,route:true});
}
document.addEventListener('click',e=>{if(!user||busy)return;const b=e.target.closest('[data-view]'),t=e.target.closest('[data-trip]');if(b){render(b.dataset.view);window.scrollTo(0,0)}else if(t){detail(t.dataset.trip);window.scrollTo(0,0)}});
nav.hidden=true;avatar.hidden=true;view.innerHTML='<p class="muted">Подключение…</p>';
db.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY')recovering=true;setTimeout(()=>{if(event==='SIGNED_OUT')recovering=false;if(recovering&&session){disposeMap();authScreen('recover');window.finishLaunch?.();return;}if(!session)recovering=false;sessionChanged(session);},0)});
