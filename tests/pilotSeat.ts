import {expect,type Locator} from '@playwright/test';

// Measure the painted stack in one frame, including the clipped fold. Merely
// comparing rectangles would also pass with Mumo behind the entire plane.
export async function expectPilotSeat(scene:Locator){
  await expect.poll(()=>scene.evaluate(root=>{
    const rear=root.querySelector<HTMLElement>('.ledge-prop,.toy-plane')!;
    const front=root.querySelector<HTMLElement>('.paper-fold')!;
    const body=root.querySelector<HTMLElement>('.mm-rump')!;
    const nose=root.querySelector('.mm-snout')!.getBoundingClientRect();
    const paper=rear.getBoundingClientRect(),fold=front.getBoundingClientRect();
    const aligned=(['x','y','width','height'] as const).every(k=>Math.abs(paper[k]-fold[k])<1);
    const parts=[rear,body,front];
    const events=parts.map(p=>p.style.pointerEvents);
    try{
      parts.forEach(p=>p.style.pointerEvents='auto');
      const stackAt=(x:number,y:number)=>document.elementsFromPoint(x,y).filter(el=>parts.includes(el as HTMLElement));
      const noseClear=!stackAt(nose.x+nose.width/2,nose.y+nose.height/2).includes(front);
      let visible=false,tucked=false;
      for(const dx of [.4,.45,.5]){
        for(const dy of [.28,.34,.4,.46,.5,.54]){
          const [a,b,c]=stackAt(paper.x+paper.width*dx,paper.y+paper.height*dy);
          visible ||= a===body && b===rear;
          tucked ||= a===front && b===body && c===rear;
        }
      }
      return {aligned,visible,tucked,noseClear};
    }finally{
      parts.forEach((p,i)=>p.style.pointerEvents=events[i]);
    }
  })).toEqual({aligned:true,visible:true,tucked:true,noseClear:true});
}
