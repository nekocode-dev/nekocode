/** One short-lived hunt. All positions are viewport pixels. */
export function startPeek(
  layer: HTMLElement, template: HTMLTemplateElement, pawWidth: number, fromLeft: boolean,
  x: number, y: number, chase: (x: number, y: number) => void,
) {
  const cat = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  // Keep the head nearly three times as wide as the extended paw, leaving space on phones.
  const width = Math.min(3.25 * pawWidth, innerWidth * .43, innerHeight * .48);
  const sign = fromLeft ? 1 : -1;
  const lean = width * .46;
  const eyeX = fromLeft ? lean : innerWidth - lean;
  const margin = width * .63;
  const bound = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
  // Leave enough room underneath the face for a reaching paw, or peek below a high tap.
  const above = y > margin + width * .78;
  const anchor = bound(y + (above ? -.88 : .88) * width, margin, innerHeight - margin);
  const room = width * 1.1;
  const side = (above && anchor > room) || innerHeight-anchor < room ? -1 : 1;
  cat.style.setProperty('--tail-side',String(-side));
  const tail = cat.querySelector<HTMLElement>('.neko-tail')!;
  let pointerX = x, pointerY = y, eyeY = anchor;
  let frame = 0, hide = 0, remove = 0, stalk = 0, contact = 0, recover = 0, release = 0;
  let canChase = true;

  cat.dataset.edge = fromLeft ? 'left' : 'right';
  cat.dataset.mood = 'watch';
  cat.style.fontSize = width + 'px';
  cat.style.setProperty('--lean',lean + 'px');
  // Reveal the complete face together, including on a cold cache.
  cat.style.visibility = 'hidden';

  function look() {
    frame = 0;
    const travel = bound((pointerY - y) * .43, -width, width);
    // Keep the neck next to the outstretched arm. The eyes can keep tracking a dodge.
    if (!release) eyeY = bound(anchor + travel,side < 0 ? room : margin,innerHeight - (side > 0 ? room : margin));
    const dx = (pointerX - eyeX) * sign;
    const dy = pointerY - eyeY;
    const angle = Math.atan2(dy, Math.max(width,dx));
    const tilt = 1.15 + bound(angle * .23,-.10,.14);
    // Rotate the gaze into face coordinates so pupils follow the cursor on either edge.
    const scale = 34 / Math.max(width * .54, Math.hypot(dx,dy));
    const c = Math.cos(tilt), s = Math.sin(tilt);
    cat.style.transform = 'translateY(' + eyeY + 'px) scaleX(' + sign + ')';
    cat.style.setProperty('--tilt',tilt + 'rad');
    cat.style.setProperty('--look-x',(dx*c + dy*s)*scale + '%');
    cat.style.setProperty('--look-y',(dy*c - dx*s)*scale + '%');
  }

  function stop() {
    clearTimeout(hide);
    clearTimeout(remove);
    cancelChase();
    cancelAnimationFrame(frame);
    document.removeEventListener('pointermove', follow);
    cat.remove();
  }

  function linger() {
    clearTimeout(hide);
    hide = window.setTimeout(() => {
      document.removeEventListener('pointermove', follow);
      cat.classList.add('retreat');
      remove = window.setTimeout(stop, 330);
    }, 2100);
  }

  // After a double tap, moving the cursor can bait one extra swat.
  function follow(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(look);
    if (!canChase || stalk || event.buttons || Math.hypot(pointerX-x,pointerY-y) < 40) return;
    linger();
    stalk = window.setTimeout(() => {
      canChase = false;
      const target = document.elementFromPoint(pointerX,pointerY);
      if (!target || target.closest('form,dialog,button,a,input,select,textarea,[contenteditable]')) return;
      chase(pointerX,pointerY);
    }, 420);
  }

  function aim(px: number, py: number) {
    pointerX = px;
    pointerY = py;
    cancelAnimationFrame(frame);
    look();
    linger();
  }

  function cancelChase() {
    canChase = false;
    clearTimeout(stalk);
    stalk = 0;
    clearTimeout(contact);
    clearTimeout(recover);
    clearTimeout(release);
    release = 0;
  }

  function tickle(px: number, py: number) {
    // A third tap in the same spot always finishes the combo, even if the tail
    // has swung underneath it. Measure the moving fur, ignoring empty pixels.
    if (cat.style.visibility === 'hidden' || Math.hypot(px-x,py-y) < 18) return false;
    const touched = Array.from(tail.querySelectorAll('i')).some(point => {
      const box = point.getBoundingClientRect();
      return Math.hypot(px-box.left-box.width/2,py-box.top-box.height/2) < width*.145;
    });
    if (!touched) return false;
    cancelChase();
    linger();
    cat.dataset.mood = 'watch';
    tail.animate([
      {transform:'rotate(0)'}, {transform:'rotate(-21deg)'}, {transform:'rotate(7deg)'},
      {transform:'rotate(-9deg)'}, {transform:'rotate(3deg)'}, {transform:'rotate(0)'}
    ],{duration:660,easing:'ease-out'});
    canChase = true;
    return true;
  }

  // Hit-test the moving face without putting a clickable layer over the page.
  function pet(px: number, py: number) {
    if (cat.style.visibility === 'hidden' || Math.abs(px-eyeX) > width * .56) return false;
    const [a,b] = Array.from(cat.querySelectorAll('.eye'), e => e.getBoundingClientRect());
    const cx = (a.left+a.right+b.left+b.right)/4;
    const cy = (a.top+a.bottom+b.top+b.bottom)/4;
    if (Math.hypot(px-cx,py-cy) > width * .43) return false;
    cancelChase();
    linger();
    cat.dataset.mood = 'petted';
    recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, 1650);
    return true;
  }

  function pounce(node: HTMLElement, px: number, py: number, radius: number, delay: number) {
    cancelChase();
    aim(px,py);
    cat.dataset.mood = 'ready';
    release = window.setTimeout(() => {
      release = 0;
      look();
    }, delay + 390);
    contact = window.setTimeout(() => {
      if (!node.isConnected) {
        cat.dataset.mood = 'watch';
        return;
      }
      // Aim is locked when the paw launches. A last-moment dodge can fool Neko.
      const missed = Math.hypot(pointerX-px,pointerY-py) > radius;
      node.classList.toggle('dodged', missed);
      cat.dataset.mood = missed ? 'missed' : 'caught';
      recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, missed ? 940 : 390);
    }, delay);
  }

  look();
  layer.append(cat);
  Promise.all(Array.from(cat.querySelectorAll('img'), img => img.decode()))
    .then(() => { cat.style.visibility = 'visible'; })
    .catch(stop);
  cat.style.transition = 'transform .32s cubic-bezier(.22,.7,.3,1)';
  document.addEventListener('pointermove',follow,{passive:true});
  linger();
  return {
    fromLeft, aim, pounce, pet, tickle, stop,
    get active() { return cat.isConnected && !cat.classList.contains('retreat'); },
    get shoulderY() { return eyeY + (above ? .38 : -.32) * width; },
  };
}
