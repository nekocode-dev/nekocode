// One open activity owns its DOM, keyboard handler and animation clock.
export const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export const art=(name:string)=>'/assets/arcade/'+name+'.webp';
export const neko=(name:string)=>'/assets/studio/neko-'+name+'.webp';
export const chick='/assets/projects/chickubo/chick.webp';
export const img=(name:string,cls=name)=>picture(art(name),cls);
export const picture=(src:string,cls:string)=>'<img alt="" draggable="false" class="'+cls+'" src="'+src+'">';
export { mouse } from '../mouse';
export const cat='<div class="pal"><div class="muzzle">'+picture(neko('base'),'coat')+
  '<i class="play-eye"><b></b></i><i class="play-eye right"><b></b></i></div>'+
  picture(neko('grip-left'),'mitt')+picture(neko('grip-right'),'mitt two')+
  picture(neko('heart'),'like')+picture(neko('question'),'huh')+'</div>';

export function memory(name:string){
  try { return localStorage.getItem('nekocode.arcade.'+name) || fallback.get(name) || ''; }
  catch {return fallback.get(name)||''}
}
const fallback=new Map<string,string>();
export function remember(name:string,value='1'){
  fallback.set(name,value);
  try {
    if(value)localStorage.setItem('nekocode.arcade.'+name,value);
    else localStorage.removeItem('nekocode.arcade.'+name);
    return true;
  } catch {return false}
}
export const smooth=(t:number)=>t*t*(3-2*t);
export const arc=(t:number)=>4*t*(1-t);

export class Stage {
  el:HTMLElement;
  board:HTMLElement;
  controls:HTMLElement;
  note:HTMLElement;
  signal:AbortSignal;
  private controller=new AbortController();
  private clock=0;
  private last=0;
  private raf=0;
  private jobs=new Set<(now:number)=>boolean>();
  constructor(el:HTMLElement,game:string,public open:(id:string)=>void,public postcard:()=>void){
    this.el=el;
    this.signal=this.controller.signal;
    el.innerHTML='<div class="arc-board '+game+'"></div><p class="arc-message" role="status"></p><div class="arc-keys"></div><div class="arc-help"></div>';
    this.board=this.find('.arc-board');
    this.controls=this.find('.arc-keys');
    this.note=this.find('.arc-message');
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){cancelAnimationFrame(this.raf);this.raf=this.last=0}
      else this.schedule();
    },{signal:this.signal});
  }
  find<T extends HTMLElement=HTMLElement>(selector:string){return this.el.querySelector<T>(selector)!}
  say(text:string){this.note.textContent=text}
  help(text:string){this.find('.arc-help').textContent=text}
  button(label:string,fn:()=>void,parent=this.controls){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;
    parent.append(b);return b;
  }
  keys(fn:(key:string)=>void){
    document.addEventListener('keydown',e=>{
      if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey && !e.isComposing)fn(e.key.toLowerCase());
    },{signal:this.signal})
  }
  private schedule(){
    if(!this.raf && this.jobs.size && !document.hidden && !this.signal.aborted)
      this.raf=requestAnimationFrame(this.tick);
  }
  private tick=(now:number)=>{
    this.raf=0;
    this.clock+=this.last?Math.max(0,Math.min(50,now-this.last)):0;
    this.last=now;
    for(const job of Array.from(this.jobs))if(job(this.clock))this.jobs.delete(job);
    if(!this.jobs.size)this.last=0;
    this.schedule();
  }
  // Stop a sequence at an await boundary when the dialog is closed or replaced.
  frame(ms:number,draw?:(t:number)=>void){
    if(draw && reduced.matches)ms=0;
    const start=this.clock;
    return new Promise<void>(resolve=>{
      if(this.signal.aborted)return;
      if(!ms){draw?.(1);resolve();return}
      this.jobs.add(now=>{
        const t=Math.min(1,(now-start)/ms);
        draw?.(t);
        if(t>=1)resolve();
        return t>=1;
      });
      this.schedule();
    });
  }
  gaze(x:number,y=0){
    const head=this.el.querySelector<HTMLElement>('.pal');if(!head)return;
    head.style.setProperty('--x',x*36+'%');
    head.style.setProperty('--y',y*32+'%');
  }
  mood(state='' as ''|'happy'|'puzzled'){
    this.board.dataset.mood=state;
  }
  win(moment:string){
    this.mood('happy');remember('win.'+moment);
    if(reduced.matches)return;
    for(let i=0;i<6;i++){
      const star=new Image();star.alt='';star.className='arc-star';star.src=neko(i%3?'spark':'heart');
      this.board.append(star);
      const dx=(i%2===0?-1:1)*(1.4+Math.floor(i/2)*1.35);
      const anim=star.animate(Array.from({length:16},(_,j)=>{
        const t=j/15;
        return {transform:'translate('+dx*t*1.3+'em,'+(-arc(t)*(4+i%3)+1.3*t)+'em) rotate('+(dx*15*t)+'deg) scale('+(.4+.7*arc(t))+')',opacity:Math.min(1,t*10,(1-t)*4)};
      }),{duration:780+i*38,delay:i*28,easing:'ease-out'});
      anim.onfinish=()=>star.remove();
    }
  }
  dispose(){this.controller.abort();cancelAnimationFrame(this.raf);this.jobs.clear();this.el.replaceChildren()}
}
