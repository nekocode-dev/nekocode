function kitten(template: HTMLTemplateElement) {
  const cat = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  cat.dataset.mood = 'watch';
  cat.dataset.mouth = 'smile';
  return cat;
}

function decodeArt(cat: HTMLElement) {
  // A late reaction sprite should never prevent the kitten from appearing.
  const body = cat.querySelectorAll<HTMLImageElement>('.neko-face img, .grip, .neko-tail img');
  return Promise.all(Array.from(body, img => img.decode()));
}

// Test the moving head in screen coordinates without blocking the underlying page.
function strokeHead(cat: HTMLElement, px: number, py: number) {
  if (!cat.isConnected || cat.style.visibility === 'hidden') return false;
  const width = parseFloat(getComputedStyle(cat).fontSize);
  const [a,b] = Array.from(cat.querySelectorAll('.eye'), e => e.getBoundingClientRect());
  const cx = (a.left+a.right+b.left+b.right)/4;
  const cy = (a.top+a.bottom+b.top+b.bottom)/4;
  const ears = Array.from(cat.querySelectorAll('.ear'));
  if (Math.hypot(px-cx,py-cy) > width * .43 && !ears.some(ear => {
    const box = ear.getBoundingClientRect();
    return Math.hypot(px-box.x-box.width/2,py-box.y-box.height/2) < width*.19;
  })) return false;
  cat.dataset.mood = 'petted';
  ears.forEach((ear,i) => {
    ear.getAnimations().forEach(animation => animation.cancel());
    ear.animate([0,-9,3,-4,0].map(angle => ({
      transform: 'rotate(' + (i ? -angle : angle) + 'deg)',
    })),{duration:470,delay:i*75,easing:'ease-in-out'});
  });
  return true;
}

export type Cursor = { x: number; y: number };

/** A single quiet visit per idle period. Only a deliberate pat can make sound. */
export function idlePeek(
  layer: HTMLElement, template: HTMLTemplateElement, grips: HTMLTemplateElement, cursor?: Cursor,
) {
  const cat = kitten(template);
  cat.classList.add('idle');
  cat.querySelector('.tail-root')!.remove();
  cat.append(grips.content.cloneNode(true));
  const slide = cat.querySelector<HTMLElement>('.neko-slide')!;
  const reach = cat.querySelector<HTMLElement>('.idle-reach')!;
  const eyes = cat.querySelectorAll<HTMLElement>('.eye');
  const paws = cat.querySelectorAll<HTMLElement>('.grip');
  let origin: DOMRect;
  let width: number;
  let recover = 0, frame = 0, impact = 0, release = 0;
  let moved = false;
  let previousAim: Cursor | undefined;
  let swing: Animation | undefined;
  const contact = 265;

  function measure() {
    // Use the actual fixed layer to account for scrollbars and mobile toolbars.
    origin = cat.getBoundingClientRect();
    width = parseFloat(getComputedStyle(cat).fontSize);
  }

  function linger() {
    cat.classList.add('engaged');
    clearTimeout(release);
    release = window.setTimeout(() => cat.classList.remove('engaged'), 1350);
  }

  function swat(aim: Cursor) {
    const left = aim.x < origin.left;
    const grip = paws[left ? 0 : 1].getBoundingClientRect();
    const wrist = grip.x + grip.width / 2;
    const x = aim.x - origin.left;
    const y = Math.min(aim.y - origin.top, -.055 * width);
    const angle = Math.atan2(aim.x - wrist, width * .16 - y);
    const pose = (dx: number, dy: number, turn: number) =>
      'translate(' + dx + 'px,' + dy + 'px) rotate(' + turn + 'rad)';
    const tucked = pose(wrist - origin.left, width * .11, 0);
    reach.style.setProperty('--impact-time',contact + 'ms');
    cat.dataset.swat = left ? 'left' : 'right';
    previousAim = aim;
    swing = reach.animate([
      {transform:tucked, offset:0},
      {transform:tucked, offset:.10, easing:'cubic-bezier(.22,.65,.32,1)'},
      {transform:pose(x,y,angle), offset:contact/720, easing:'ease-out'},
      {transform:pose(x,y + width * .018,angle), offset:.57, easing:'ease-in-out'},
      {transform:tucked, offset:1},
    ],{duration:720,fill:'both'});
    // Lock the aim at launch. The eyes keep tracking a last-second dodge.
    impact = window.setTimeout(() => {
      const caught = cursor && Math.hypot(cursor.x-aim.x,cursor.y-aim.y) < width * .14;
      cat.dataset.mood = caught ? 'caught' : 'missed';
      recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, caught ? 420 : 920);
    },contact);
    swing.onfinish = () => {
      delete cat.dataset.swat;
      swing?.cancel();
      swing = undefined;
    };
  }

  function track() {
    frame = 0;
    if (!cursor || !cat.isConnected || cat.hidden) return;
    const a = eyes[0].getBoundingClientRect(), b = eyes[1].getBoundingClientRect();
    const cx = (a.left+a.right+b.left+b.right)/4, cy = (a.top+a.bottom+b.top+b.bottom)/4;
    const dx = cursor.x - cx, dy = cursor.y - cy;
    // Use the eye line as a local axis, including while the head is tilting.
    const angle = Math.atan2(b.top+b.bottom-a.top-a.bottom,b.left+b.right-a.left-a.right);
    const c = Math.cos(angle), s = Math.sin(angle);
    const scale = 34 / Math.max(width * .32, Math.hypot(dx,dy));
    cat.style.setProperty('--look-x',(dx*c + dy*s)*scale + '%');
    cat.style.setProperty('--look-y',(dy*c - dx*s)*scale + '%');
    cat.classList.add('tracking');
    if (moved) {
      const phase = slide.getAnimations()[0]?.effect?.getComputedTiming().progress ?? 0;
      if (phase >= .32 && phase < .84) {
        moved = false;
        const near = Math.hypot(Math.abs(cursor.x-origin.left)-width*.47,origin.top-cursor.y) < width*.88;
        if (!near) previousAim = undefined;
        else {
          linger();
          const fresh = !previousAim || Math.hypot(cursor.x-previousAim.x,cursor.y-previousAim.y) > width*.38;
          if (fresh && !swing && cat.dataset.mood === 'watch') swat(cursor);
        }
      }
    }
    frame = requestAnimationFrame(track);
  }

  function follow(point?: Cursor, canSwat = false) {
    cursor = point;
    moved = canSwat;
    if (!cursor) cat.classList.remove('tracking');
    else if (!frame && cat.isConnected && !cat.hidden) frame = requestAnimationFrame(track);
  }

  function stop() {
    cancelAnimationFrame(frame);
    swing?.cancel();
    clearTimeout(impact);
    clearTimeout(release);
    clearTimeout(recover);
    cat.remove();
  }
  function pet(x: number, y: number) {
    if (cat.hidden || !strokeHead(cat,x,y)) return false;
    moved = false;
    // A deliberate pat takes priority over a swat that is still winding up.
    if (swing && swing.playbackRate > 0 && Number(swing.currentTime) < contact) swing.reverse();
    clearTimeout(impact);
    clearTimeout(recover);
    recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, 1250);
    return true;
  }
  // Start the animation only once both paws and every face layer are ready.
  paws[1].addEventListener('animationend',stop,{once:true});
  // WebKit starts image loads for cloned template images when connected to the DOM.
  cat.hidden = true;
  layer.append(cat);
  decodeArt(cat).then(() => {
    if (!cat.isConnected) return;
    cat.hidden = false;
    measure();
    follow(cursor,moved);
  }).catch(stop);
  return { stop, pet, follow, measure, get active() { return cat.isConnected; } };
}

/** One short-lived hunt. All positions are viewport pixels. */
export function startPeek(
  layer: HTMLElement, template: HTMLTemplateElement, pawWidth: number, fromLeft: boolean,
  x: number, y: number, chase: (x: number, y: number) => void,
) {
  const cat = kitten(template);
  // Reserve space for a curled tail behind the head, opposite the first reach.
  // Pick its direction once so chasing the cursor never flips the tail.
  const available = Math.max(y,innerHeight-y);
  const width = Math.min(3.25 * pawWidth, innerWidth * .43, innerHeight * .45, available / 1.7);
  const sign = fromLeft ? 1 : -1;
  const lean = width * .46;
  const eyeX = fromLeft ? lean : innerWidth - lean;
  const margin = width * .63;
  const bound = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
  const above = y >= Math.min(innerHeight / 2, width * 2.05);
  const room = width * 1.08;
  const minEye = above ? room : margin;
  const maxEye = innerHeight - (above ? margin : room);
  const anchor = bound(y + (above ? -.88 : .88) * width, minEye, maxEye);
  cat.style.setProperty('--tail-side',above ? '1' : '-1');
  const tail = cat.querySelector<HTMLElement>('.neko-tail')!;
  let pointerX = x, pointerY = y, eyeY = anchor;
  let frame = 0, hide = 0, remove = 0, stalk = 0, contact = 0, recover = 0, release = 0;
  let canChase = true;

  cat.dataset.edge = fromLeft ? 'left' : 'right';
  cat.style.fontSize = width + 'px';
  cat.style.setProperty('--lean',lean + 'px');
  // Reveal the complete face together, including on a cold cache.
  cat.style.visibility = 'hidden';

  function look() {
    frame = 0;
    const travel = bound((pointerY - y) * .43, -width, width);
    // Keep the neck next to the outstretched arm. The eyes can keep tracking a dodge.
    if (!release) eyeY = bound(anchor + travel,minEye,maxEye);
    const dx = (pointerX - eyeX) * sign;
    const dy = pointerY - eyeY;
    const angle = Math.atan2(dy, Math.max(width,dx));
    const tilt = (above ? 1.35 : 1.15) + bound(angle * .23,-.10,.14);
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
      {transform:'rotate(0)'}, {transform:'rotate(-10deg)'}, {transform:'rotate(9deg)'},
      {transform:'rotate(-5deg)'}, {transform:'rotate(3deg)'}, {transform:'rotate(0)'}
    ],{duration:660,easing:'ease-out'});
    canChase = true;
    return true;
  }

  // Hit-test the moving face without putting a clickable layer over the page.
  function pet(px: number, py: number) {
    if (!strokeHead(cat,px,py)) return false;
    cancelChase();
    linger();
    recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, 1650);
    return true;
  }

  function mouth(time: number) {
    const pose = time < .055 || time >= .51 ? 'smile' : time < .14 || time > .38 ? 'chirp' : 'meow';
    if (cat.dataset.mouth !== pose) cat.dataset.mouth = pose;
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
  decodeArt(cat)
    .then(() => { cat.style.visibility = 'visible'; })
    .catch(stop);
  cat.style.transition = 'transform .32s cubic-bezier(.22,.7,.3,1)';
  document.addEventListener('pointermove',follow,{passive:true});
  linger();
  return {
    fromLeft, aim, pounce, pet, tickle, stop, mouth,
    get active() { return cat.isConnected && !cat.classList.contains('retreat'); },
    // Reach past the nearer cheek, including when the cursor crosses eye level.
    get shoulderY() { return eyeY + (pointerY >= eyeY ? .29 : -.40) * width; },
  };
}
