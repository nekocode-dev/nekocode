import { modes, rivals, shots } from '../data/pikolbol';
import { earn } from './stickers';

const root = document.querySelector<HTMLElement>('.piko')!;
const get = <T extends HTMLElement = HTMLElement>(selector:string) => root.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector:string) => Array.from(root.querySelectorAll<T>(selector));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function billboard() {
  const scene = get('.pk-hero');
  const pause = get<HTMLButtonElement>('.pk-pause');
  const update = () => { pause.hidden = calm.matches; };
  update();
  calm.addEventListener('change', update);
  pause.addEventListener('click', () => {
    const paused = scene.classList.toggle('paused');
    pause.setAttribute('aria-label', paused ? 'Resume scene' : 'Pause scene');
  });
  new IntersectionObserver(([entry]) => {
    scene.classList.toggle('offstage', !entry.isIntersecting);
  }).observe(scene);
}

function gallery() {
  const viewer = get<HTMLDialogElement>('.pk-lightbox');
  const screen = get<HTMLAnchorElement>('.pk-screen');
  const image = get<HTMLImageElement>('.pk-screen img');
  const large = get<HTMLImageElement>('.pk-lightbox img');
  const rails = all('[data-rail]');
  const choices = all('[data-mode]');
  const about = all('[data-about]');
  let chapter = 0;
  const positions = modes.map(() => 0);

  function show(index:number) {
    const rail = Array.from(rails[chapter].querySelectorAll('a'));
    const position = (index + rail.length) % rail.length;
    positions[chapter] = position;
    const link = rail[position];
    const title = link.dataset.title!;
    const caption = link.dataset.caption!;
    rail.forEach((thumb,i) => thumb.setAttribute('aria-current', String(i === position)));
    screen.href = link.href;
    image.alt = modes[chapter].name + ' — ' + title + '. ' + caption;
    image.src = link.href;
    get('.pk-caption strong').textContent = title;
    get('.pk-caption p').textContent = caption;
    if (viewer.open) {
      large.alt = image.alt;
      large.src = link.href;
      get('.pk-lightbox strong').textContent = title + ' · ' + (position+1) + ' / ' + rail.length;
    }
    if (!calm.matches) (viewer.open ? large : image).animate([{opacity:.62},{opacity:1}],{duration:190});
  }

  choices.forEach((button,i) => button.addEventListener('click', () => {
    if (chapter === i) return;
    chapter = i;
    choices.forEach((item,j) => {
      item.setAttribute('aria-pressed',String(i===j));
      about[j].hidden = rails[j].hidden = i!==j;
    });
    show(positions[chapter]);
  }));
  rails.forEach(rail => rail.querySelectorAll('a').forEach((thumb,i) => {
    thumb.addEventListener('click',e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      show(i);
    });
  }));
  const move = (step:number) => show(positions[chapter]+step);
  all('[data-prev]').forEach(button => button.addEventListener('click', () => move(-1)));
  all('[data-next]').forEach(button => button.addEventListener('click', () => move(1)));
  get('.pk-tour').addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const target = event.target as HTMLElement;
    if (choices.includes(target)) {
      const next = choices[(chapter+step+choices.length)%choices.length];
      next.click();
      next.focus();
    } else {
      move(step);
      if (target.closest('.pk-thumbs')) rails[chapter].querySelector<HTMLElement>('[aria-current=true]')?.focus();
    }
  });
  let swiped = false;
  const swipeTargets: HTMLElement[] = [screen,large];
  for (const photo of swipeTargets) {
    let startX = 0, startY = 0;
    photo.addEventListener('pointerdown',e => {
      swiped = false;
      startX = e.clientX;
      startY = e.clientY;
      if (e.isPrimary) photo.setPointerCapture(e.pointerId);
    });
    photo.addEventListener('pointerup',e => {
      const delta = e.clientX - startX;
      if (!e.isPrimary || Math.abs(delta) < 40 || Math.abs(e.clientY-startY) > Math.abs(delta)*.62) return;
      swiped = true;
      move(delta < 0 ? 1 : -1);
    });
  }
  screen.addEventListener('click',e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (swiped && e.detail) return;
    viewer.showModal();
    show(positions[chapter]);
  });
  get('.pk-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click',e => { if (e.target === viewer) viewer.close(); });
}

function match() {
  const board = get('.pk-match');
  const score = get('.pk-score b');
  const prompt = get('.pk-prompt');
  const cards = all<HTMLButtonElement>('[data-shot]');
  const ball = get('.pk-ball');
  const hand = get('.pk-hand');
  const again = get('.pk-again');
  const win = get('.pk-win');
  const rivalName = get('.pk-score span:last-child');
  let step = 0;
  let returning = false;
  const order = [...rivals];
  // Load alternate faces and comic callouts before the first card lands.
  const ready = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    board.querySelectorAll('img').forEach(img => { img.loading = 'eager'; });
    ready.disconnect();
  }, {rootMargin:'400px'});
  ready.observe(board);
  function render() {
    const rival = order[step];
    const answer = shots.find(shot => shot.id === rival.answer)!;
    score.textContent = step+' / '+rivals.length;
    rivalName.textContent = rival.name;
    all('.pk-them').forEach(player => player.hidden = player.dataset.player !== rival.id);
    all('[data-sign]').forEach(sign => sign.hidden = sign.dataset.sign !== answer.sign);
    prompt.textContent = rival.name+' hits a '+rival.shot+'. Match the '+answer.symbol+'!';
    if (!calm.matches) get('.pk-call').animate([{scale:'.45'},{scale:'1.13'},{scale:'1'}],{duration:300});
  }

  async function play(card:HTMLButtonElement) {
    if (returning || step >= rivals.length) return;
    const rival = order[step];
    const shot = shots.find(s => s.id === card.dataset.shot)!;
    if (shot.id !== rival.answer) {
      const answer = shots.find(s => s.id === rival.answer)!;
      prompt.textContent = shot.name+' uses the '+shot.symbol+'. Try the '+answer.symbol+'!';
      if (!calm.matches) card.animate([0,-6,6,-4,4,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:320});
      return;
    }

    returning = true;
    cards.forEach(button => button.setAttribute('aria-disabled','true'));
    const effect = get('[data-say="'+shot.id+'"]');
    effect.hidden = false;
    board.classList.add('good');
    prompt.textContent = shot.name+'! '+shot.hint+'.';
    score.textContent = (++step)+' / '+rivals.length;
    if (!calm.matches) {
      // A quick incoming ball, a slower return, then a short bounce off the court.
      const arc = shot.id === 'lob' ? 60 : shot.id === 'drop' ? 39 : 27;
      const end = shot.id === 'drop' ? 55 : 84;
      const path = Array.from({length:25},(_,frame) => {
        const t = frame/24;
        return {
          offset: .26+.62*t, left: (29 + (end-29)*t)+'%',
          top: (53 + 19*t - arc*4*t*(1-t))+'%', rotate: (t*340-80)+'deg'
        };
      });
      ball.animate([
        {left:'58%',top:'48%',rotate:'0deg',offset:0},
        ...path,
        {left:(end+4)+'%',top:'57%',rotate:'320deg',opacity:0,offset:1}
      ],{duration:1010, easing:'linear'});
    }
    await new Promise(resolve => window.setTimeout(resolve,calm.matches ? 600 : 1010));
    effect.hidden = true;
    board.classList.remove('good');
    cards.forEach(button => button.removeAttribute('aria-disabled'));
    returning = false;
    if (step < rivals.length) {
      render();
      return;
    }
    board.classList.add('finished');
    const hadFocus = cards.some(card => card === document.activeElement);
    hand.hidden = true;
    win.hidden = again.hidden = false;
    prompt.textContent = 'Panalo! Three rallies won. Your sticker is in Neko’s book.';
    earn('pikolbol');
    if (hadFocus) again.focus({preventScroll:true});
  }
  cards.forEach(card => card.addEventListener('click', () => play(card)));
  again.addEventListener('click', () => {
    step = 0;
    // A rematch always opens against a different rival.
    const next = 1 + Math.floor(Math.random() * (order.length-1));
    [order[0],order[next]] = [order[next],order[0]];
    board.classList.remove('finished');
    win.hidden = again.hidden = true;
    hand.hidden = false;
    render();
    cards[0].focus({preventScroll:true});
  });
}

billboard();
gallery();
match();
