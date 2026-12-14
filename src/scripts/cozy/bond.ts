import type { ShortId } from './shorts';
export type { ShortId };

// Read only on a meaningful action, never from an animation frame. Feelings fade
// independently so a long absence doesn't leave anyone jealous or overtired.
const key = 'nekocode.friends.v1';
type Action = 'pat' | 'play' | 'mouse' | 'greet' | 'caught' | 'escape' | 'miss' | 'rest';
const actions: Action[] = ['pat','play','mouse','greet','caught','escape','miss','rest'];
const fresh = () => ({warmth:0, energy:0, attention:0, trust:0, caution:0, focus:0, seen:0});
type Memory = ReturnType<typeof fresh>;
let cache = fresh();
let saving = true;
try { saving = localStorage.getItem(key) !== 'off' } catch { saving=false }
function read() {
  let m = {...cache};
  if (saving) try {
    const saved=JSON.parse(localStorage.getItem(key) || '{}');
    m = fresh();
    for (const k of Object.keys(m) as (keyof Memory)[])
      if(Number.isFinite(saved[k])) m[k] = Math.max(0,Math.min(k==='seen'?Date.now():10,saved[k]));
  } catch { /* No storage in a private web view. */ }
  const hours = Math.max(0,Date.now()-m.seen)/3600000;
  m.warmth*=2**(-hours/72);
  m.energy*=2**(-hours/2);
  m.attention*=2**(-hours/3);
  m.trust*=2**(-hours/96);
  m.caution*=2**(-hours/.4);
  m.focus*=2**(-hours/.8);
  return m;
}
function save(m:Memory) {
  m.seen=Date.now();
  cache=m;
  try { if(saving)localStorage.setItem(key,JSON.stringify(m)) } catch { saving=false }
}
const previous=read();
let greeting=previous.seen>0 && Date.now()-previous.seen>=48*3600000;
if(!document.hidden)save(previous);
document.addEventListener('visibilitychange',()=>{
  const m=read();
  if(!document.hidden && m.seen && Date.now()-m.seen>=48*3600000)greeting=true;
  save(m);
});
export const welcomeDue=()=>greeting;
export function greeted(){greeting=false}
export function remembers(){return saving}
export function setMemory(on:boolean) {
  saving=on;greeting=false;cache=fresh();
  try { localStorage.setItem(key,on?'{}':'off') } catch { saving=false }
  window.dispatchEvent(new Event('friends-change'));
}
window.addEventListener('storage',e=>{
  if(e.key!==key && e.key!==null)return;
  saving=e.newValue!=='off';cache=fresh();greeting=false;
  window.dispatchEvent(new Event('friends-change'));
});
export function bond(action:Action){
  const m=read();
  if(action==='pat'){m.warmth+=2; m.attention-=3; m.energy-=1.5; m.caution-=1}
  if(action==='mouse'){m.attention+=2; m.trust+=1; m.energy+=.7}
  if(action==='greet'){m.trust+=3;m.caution-=2;m.attention+=1}
  if(action==='play'){m.energy+=2; m.focus+=.65;m.attention-=1;m.warmth-=.3}
  if(action==='caught'){m.caution+=4;m.focus-=3;m.energy-=1}
  if(action==='escape'){m.focus+=2;m.caution-=2;m.trust+=1}
  if(action==='miss'){m.focus+=2;m.energy+=.65;m.attention-=1}
  if(action==='rest'){m.focus-=2;m.energy-=3;m.attention-=1;m.caution-=2}
  for (const k of Object.keys(m) as (keyof Memory)[])
    if(k!=='seen')m[k]=Math.min(10,Math.max(0,m[k]));
  save(m);
  window.dispatchEvent(new Event('friends-change'));
}
window.addEventListener('neko-bond',e=>{
  const name=(e as CustomEvent).detail;
  if(actions.includes(name))bond(name);
});
window.addEventListener('neko-miss',()=>bond('miss'));
export function afterDark(){
  const h=new Date().getHours();
  return h>=20 || h<6;
}
export function friends(){
  const m=read();
  const neko=m.attention>=3.5?'jealous':m.focus>=3.6&&m.energy>1?'determined':
    m.energy>=3?'playful':m.warmth>=3?'cuddly':afterDark()?'sleepy':'curious';
  const mumo=m.caution>=2.5?'cautious':m.trust>=3?'bold':
    m.energy>=3?'cheeky':m.warmth>=3?'gentle':afterDark()?'drowsy':'curious';
  return {neko,mumo,drive:m.focus/10,trust:m.trust/10,alert:m.caution/10};
}
export const stories: Record<ShortId,string>={
  caught:'Caught in the act',box:'The forbidden box',sneeze:'Ah… achoo!',copy:'Copycat',
  tail:'Tail trouble',nap:'The little blanket',biscuits:'Making biscuits',welcome:'Welcome back'
};
// A weighted draw without replacement. Repeat a favorite only after other
// choices have had a turn. Rare returns and tab-switch surprises have own cues.
export function choose<T extends string>(pool:T[],weight:(name:T)=>number){
  const weights=pool.map(weight);
  let r=Math.random()*weights.reduce((a,b)=>a+b,0);
  return pool.find((_,i)=>(r-=weights[i])<0) ?? pool[pool.length-1];
}
let recent:ShortId[]=[];
export function pickStory():ShortId {
  const {neko,mumo}=friends();
  const choices:ShortId[]=['box','sneeze','copy','tail','nap','biscuits'];
  return choose(choices.filter(id=>!recent.includes(id)),id=>{
    if(id==='nap' && (afterDark()||mumo==='gentle'))return 6;
    if(id==='biscuits'&&neko==='cuddly')return 8;
    if(id==='copy'&&(mumo==='bold'||neko==='jealous'))return 7;
    if(id==='box'&&mumo==='cautious')return 6;
    if(id==='tail'&&(neko==='playful'||neko==='determined'))return 7;
    return 1;
  });
}
export function sawStory(id:ShortId){
  recent=[id,...recent.filter(s=>s!==id)].slice(0,3);
  if(id==='nap')bond('rest');
}
