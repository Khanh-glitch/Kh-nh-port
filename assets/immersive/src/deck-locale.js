export const localeKey='menniverse.cockpit.locale';
const valid=x=>x==='en'||x==='vi';
function initial(){
 try{
  const local=new URL(location.href).searchParams.get('lang');
  const outside=parent!==window?new URL(parent.location.href).searchParams.get('lang'):null;
  const remembered=localStorage.getItem(localeKey);
  return [local,outside,remembered].find(valid)??'vi';
 }catch{return 'vi';}
}
let current=initial();
const observers=new Set();
export const language=()=>current;
export const say=(vi,en,lang=current)=>lang==='en'?en:vi;
export function observeLocale(fn){observers.add(fn);return ()=>observers.delete(fn);}
function update(lang){if(!valid(lang)||lang===current)return;current=lang;for(const fn of observers)fn(lang);}
export function setLocale(lang){
 if(!valid(lang))return;
 try{
  localStorage.setItem(localeKey,lang);
  const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(history.state,'',url);
  if(parent!==window)parent.postMessage({type:'MENNIVERSE_DECK_LOCALE',lang},location.origin);
 }catch{}
 update(lang);
}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key===localeKey)update(e.newValue);});
export function localeControls(){
 const row=document.createElement('div');row.className='mrd-locales';row.setAttribute('role','group');
 const buttons=['vi','en'].map(lang=>{
  const b=document.createElement('button');b.type='button';b.className='mrd-locale';
  b.dataset.locale=lang;b.textContent=lang.toUpperCase();b.addEventListener('click',()=>setLocale(lang));row.append(b);return b;
 });
 const update=()=>{
  row.setAttribute('aria-label',say('Ngôn ngữ cockpit','Cockpit language'));
  for(const b of buttons){b.setAttribute('aria-pressed',String(b.dataset.locale===language()));b.title=b.dataset.locale==='vi'?'Tiếng Việt':'English';}
 };
 update();return {row,update};
}