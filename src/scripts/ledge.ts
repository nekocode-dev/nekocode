export function ease(t:number) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Both kittens transfer their weight between two stationary grips. The lead
// paw finishes its reach before the trailing one ever leaves the ledge.
export function ledgeStep(t:number, travel:number, width:number) {
  const direction=Math.sign(travel);
  const lead=ease(t/.43), trail=ease((t-.57)/.43);
  const body=.38*lead + .24*ease((t-.32)/.36) + .38*trail;
  const effort=Math.min(1,Math.abs(travel)/(.35*width));
  const hang=Math.sin(Math.PI*t), heave=Math.sin(2*Math.PI*t);
  return {
    body,
    rise:(.04*heave*heave-.052*hang**8)*effort,
    tilt:direction*(5*hang+3*heave)*effort,
    paw(index:number) {
      const first=index===(direction>0 ? 1 : 0);
      const progress=first?lead:trail;
      const arc=4*progress*(1-progress)*effort;
      return {progress,arc,angle:direction*(first?-13:10)*arc};
    }
  };
}
