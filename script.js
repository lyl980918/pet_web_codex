'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (x) => Math.min(1, Math.max(0, x));
function smooth(start, end, x) {
  const t = clamp((x - start) / (end - start));
  return t * t * (3 - 2 * t);
}

const header = $('.header');
const menu = $('.menu');
const navLinks = $$('nav a');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const shortScreen = matchMedia('(max-height: 600px)');
const stage = $('.stage');
const story = $('.story');
const hero = $('.hero');
const heroArt = $('.hero-visual');
const heroCopy = $('.hero-copy');
const heroFoot = $('.hero-foot');
const material = $('.material');
const layerIntro = $('.layer-intro');
const machine = $('.machine');
const machineArt = $('.machine-art');
const machineCopy = $('.machine-copy');
const fold = $('.fold');
const foldCopy = $('.fold-copy');
const sections = $$('.section');
const flutes = $('#flutes');
let cinematic = false;
let viewport = 0;
let frame = 0;

function setMenu(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '收起导航' : '打开导航');
}
menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', (event) => {
  if (!header.contains(event.relatedTarget)) setMenu(false);
});

// Positions inside the sticky sequence are measured in viewport heights.
const cue = { top: 0, material: 1.04, capability: 3.34 };
function visit(hash, instant = false) {
  const id = hash.slice(1) || 'top';
  const target = document.getElementById(id);
  if (!target) return;
  if (target.classList.contains('info')) {
    visit('#about', true);
    if (!target.open) target.showModal();
    return;
  }
  const destination =
    cinematic && Object.hasOwn(cue, id)
      ? story.offsetTop + cue[id] * viewport
      : target.getBoundingClientRect().top + window.scrollY - (id === 'top' ? 0 : header.offsetHeight);
  // Don't run every intervening camera move when jumping across chapters.
  const jump = Math.abs(destination - window.scrollY) > viewport * 2.25;
  const behavior = instant || reduce.matches || jump ? 'instant' : 'smooth';
  window.scrollTo({ top: Math.max(0, destination), behavior });
  if (jump && !instant && !reduce.matches) {
    document.body.animate([{ opacity: 0.44 }, { opacity: 1 }], { duration: 330, easing: 'ease-out' });
  }
}
for (const link of $$('a[href^="#"]')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    const hash = link.getAttribute('href');
    if (location.hash !== hash) history.pushState(null, '', hash);
    visit(hash);
    if (link.closest('nav') && header.classList.contains('open')) menu.focus();
  });
}
window.addEventListener('popstate', () => visit(location.hash, true));
let currentSection;
function highlight(id, y) {
  header.classList.toggle('solid', y > 24);
  header.classList.toggle('light', y > 24 && sections[0].getBoundingClientRect().top < header.offsetHeight * 0.6);
  if (id === currentSection) return;
  currentSection = id;
  navLinks.forEach((link) => {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

// No automatic carousel advance. The reader decides when to change the shot.
const frames = [
  ['一纸成箱，', '层层守护。', '专注瓦楞纸箱定制与配套包装生产'],
  ['精准进纸，', '印刻细节。', '开槽、印刷、模切，衔接每一道工序'],
  ['一箱一型，', '量身定制。', '从工业配件到冷链食品，按需设计箱型'],
];
let current = 0;
const slides = $$('.slide-art img');
const copy = $('.slide-copy');
const lineBreak = document.createElement('br');
function changeSlide(delta) {
  current = (current + delta + frames.length) % frames.length;
  const [line1, line2, sub] = frames[current];
  hero.classList.remove('enter');
  slides.forEach((slide, i) => {
    slide.classList.toggle('active', i === current);
    slide.setAttribute('aria-hidden', String(i !== current));
  });
  $('.current').textContent = '0' + (current + 1);
  $('.track i').style.transform = 'translateX(' + current * 100 + '%)';
  $('.headline').replaceChildren(line1, lineBreak, line2);
  $('p', copy).textContent = sub;
  copy.classList.remove('changing');
  void copy.offsetWidth;
  copy.classList.add('changing');
}
$('.next').onclick = () => changeSlide(1);
$('.prev').onclick = () => changeSlide(-1);
hero.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') changeSlide(1);
  if (event.key === 'ArrowLeft') changeSlide(-1);
});
slides.slice(1).forEach((el) => el.setAttribute('aria-hidden', 'true'));
hero.classList.add('enter');
let touch;
hero.addEventListener(
  'touchstart',
  (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true }
);
hero.addEventListener(
  'touchend',
  (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.6)) changeSlide(dx < 0 ? 1 : -1);
    touch = null;
  },
  { passive: true }
);

// Use brief bursts of drifting paper dust, including from pointer motion.
const dust = $('.dust');
const ctx = dust.getContext('2d');
const specks = Array.from({ length: 115 }, () => ({
  x: 0.3 + Math.random() * 0.7,
  y: Math.random(),
  r: 0.25 + Math.random() ** 3 * 1.8,
  speed: 0.25 + Math.random(),
  phase: Math.random() * Math.PI * 2,
}));
let dustFrame,
  dustUntil = 0;
let mouseX = 0,
  mouseY = 0;
function drawDust(now) {
  dustFrame = 0;
  ctx.clearRect(0, 0, dust.width, dust.height);
  if (reduce.matches || document.hidden || now >= dustUntil || scrollY > innerHeight) return;
  const t = now / 1000;
  const fade = clamp((dustUntil - now) / 1200);
  ctx.fillStyle = '#ffc77b';
  for (const p of specks) {
    const x = dust.width * p.x + 10 * Math.sin(t * 0.3 + p.phase) + mouseX * p.r;
    const y = ((dust.height * (1 + p.y) - ((t * 7 * p.speed) % dust.height)) % dust.height) + mouseY * p.r;
    ctx.globalAlpha = fade * (0.2 + 0.18 * Math.sin(t * p.speed + p.phase));
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  dustFrame = requestAnimationFrame(drawDust);
}
function stir() {
  if (!ctx || reduce.matches || dustFrame || scrollY > innerHeight) return;
  dustUntil = performance.now() + 4800;
  dustFrame = requestAnimationFrame(drawDust);
}
hero.addEventListener('pointermove', (e) => {
  if (reduce.matches || e.pointerType !== 'mouse') return;
  mouseX = (e.clientX / innerWidth - 0.5) * 10;
  mouseY = (e.clientY / innerHeight - 0.5) * 10;
  heroArt.style.setProperty('--x', Math.min(0, mouseX * 1.6) + 'px');
  heroArt.style.setProperty('--y', mouseY * 0.8 + 'px');
  stir();
});

// Coalesce seeks while the decoder works. Always present the most recent
// scroll position instead of queuing intermediate video frames.
function scrubber(video) {
  let progress = 0;
  let lastFrame = -1;
  let loading = false;
  let url;

  // A fully buffered Blob remains seekable on static hosts without Range support.
  async function prepare() {
    loading = true;
    try {
      const response = await fetch(video.dataset.src);
      if (!response.ok) throw new Error(response.status);
      const blob = await response.blob();
      if (reduce.matches) return;
      url = URL.createObjectURL(blob);
      video.preload = 'auto';
      video.src = url;
    } catch {
      // Direct playback is also available for a file:// preview.
      if (!reduce.matches) video.src = video.dataset.src;
    } finally {
      loading = false;
    }
  }
  function update() {
    if (reduce.matches || !Number.isFinite(video.duration) || video.seeking) return;
    const desired = Math.round(Math.max(0, video.duration * 24 - 1) * progress);
    if (desired === lastFrame) return;
    lastFrame = desired;
    video.currentTime = (desired + 0.25) / 24;
  }
  video.addEventListener('loadeddata', update);
  video.addEventListener('seeked', update);
  video.addEventListener('emptied', () => {
    if (url && !video.hasAttribute('src')) {
      URL.revokeObjectURL(url);
      url = null;
    }
    lastFrame = -1;
  });
  return (p) => {
    progress = clamp(p);
    if (!video.hasAttribute('src') && !loading) prepare();
    if (video.readyState >= 2) update();
  };
}
const rollers = scrubber($('.machine video'));
const carton = scrubber($('.fold video'));
let scene;
let loading;
async function initScene() {
  if (loading || scene) return;
  loading = true;
  try {
    const { createFlutes } = await import('./assets/flutes/scene.js');
    if (!reduce.matches) {
      scene = createFlutes(flutes);
      schedule();
    } else loading = false;
  } catch {
    flutes.hidden = true;
    // Keep the static render visible on devices without WebGL 2.
  }
}

function showShot(shot, opacity, interactive = false) {
  shot.style.opacity = opacity;
  shot.classList.toggle('visible', opacity > 0);
  shot.classList.toggle('interactive', interactive);
  shot.inert = !interactive;
}
function caption(el, amount, y) {
  el.style.opacity = amount;
  el.style.transform = 'translate3d(0,' + y + 'px,0)';
}
function animateStory(t) {
  const enterPaper = smooth(0.35, 0.59, t);
  const enterMachine = smooth(2.16, 2.53, t);
  const enterFold = smooth(4.19, 4.48, t);
  const showControls = smooth(2.65, 3.16, t) * (1 - smooth(4, 4.33, t));
  showShot(hero, 1 - enterPaper, t < 0.29);
  heroArt.style.filter = enterPaper > 0 && enterPaper < 1 ? 'blur(' + 12 * enterPaper + 'px)' : 'none';
  showShot(material, enterPaper * (1 - enterMachine), t >= 0.61 && t < 2.2);
  showShot(machine, enterMachine * (1 - enterFold), showControls > 0.4);
  showShot(fold, enterFold, t >= 4.6);
  if (t < 0.8) {
    const exit = smooth(0.06, 0.43, t);
    caption(heroCopy, 1 - exit, -exit * 70);
    heroFoot.style.opacity = 1 - smooth(0, 0.19, t);
    heroArt.style.transform = 'scale(' + (1 + t * t * 1.38) + ')';
  }
  if (t < 2.55) initScene();
  if (t >= 0.26 && t <= 2.55) {
    const p = clamp((t - 0.55) / 1.91);
    if (scene) scene.render(p);
    const intro = smooth(0.4, 0.72, t);
    const outro = smooth(1.36, 1.7, t);
    caption(layerIntro, intro * (1 - outro), 38 * (1 - intro - outro));
  }
  if (t > 0.48 && t < 4.68) rollers((t - 2.25) / 2.06);
  if (t > 2.1 && t < 4.7) {
    machineArt.style.setProperty('--shade', Math.sqrt(showControls));
    caption(machineCopy, showControls, 48 * (1 - showControls));
  }
  if (t > 2.68) carton((t - 4.45) / 1.45);
  if (t > 4) {
    const progress = smooth(4.31, 4.72, t) * (1 - smooth(5.03, 5.42, t));
    caption(foldCopy, progress, 22 * (1 - progress));
  }
}
// Short landscape windows use normal document flow. Keep each clip linked
// to its own visible bounds, so even a tall text panel remains reachable.
function animateInFlow() {
  const progress = (element) => {
    const rect = element.getBoundingClientRect();
    return (viewport - rect.top) / (viewport + rect.height);
  };
  const layers = progress(material);
  if (layers > -0.4 && layers < 1) {
    initScene();
    if (scene) scene.render(0.83 * smooth(0.14, 0.98, layers));
  }
  const press = progress(machine);
  if (press > -0.35 && press < 1) rollers(smooth(0.13, 0.92, press));
  const box = progress(fold);
  if (box > -0.35 && box < 1) carton(smooth(0.15, 0.8, box));
}

function paint() {
  frame = 0;
  const y = window.scrollY;
  const t = Math.max(0, (y - story.offsetTop) / viewport);
  let id = 'top';
  if (cinematic) {
    if (t < 7) animateStory(Math.min(6, t));
    else {
      for (const el of $$('.shot.interactive')) el.inert = true;
    }
    if (t > 2.4) id = 'capability';
  } else {
    if (!reduce.matches) animateInFlow();
    if (machine.getBoundingClientRect().top < innerHeight * 0.55) id = 'capability';
  }
  for (const section of sections.slice(0, 3)) {
    if (section.getBoundingClientRect().top < innerHeight * 0.43) id = section.id;
  }
  if (innerHeight + y >= document.documentElement.scrollHeight - 3) id = 'process';
  if (cinematic) {
    const distance = 7 - t;
    sections[0].style.setProperty('--product-scale', 1 - 0.18 * smooth(0, 1, distance));
  }
  highlight(id, y);
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(paint);
}

const narrow = matchMedia('(max-width: 920px)');
function layout() {
  const enable = !reduce.matches && !shortScreen.matches;
  if (cinematic && !enable) {
    sections[0].style.removeProperty('--product-scale');
    for (const el of $$('.shot')) {
      el.inert = false;
      el.removeAttribute('style');
      el.classList.remove('visible', 'interactive');
    }
    [heroArt, heroCopy, heroFoot, layerIntro, machineArt, machineCopy, foldCopy].forEach((el) =>
      el.removeAttribute('style')
    );
  }
  if (reduce.matches) {
    if (scene) {
      scene.dispose();
      scene = null;
      loading = false;
    }
    for (const video of $$('.story video')) {
      if (!video.hasAttribute('src')) continue;
      video.removeAttribute('src');
      video.load();
    }
  }
  cinematic = enable;
  document.documentElement.classList.toggle('cinematic', enable);
  if (!narrow.matches) setMenu(false);
  viewport = cinematic ? stage.offsetHeight : innerHeight;
  dust.width = Math.max(1, innerWidth);
  dust.height = Math.max(1, innerHeight);
  stir();
  paint();
}
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', layout);
reduce.addEventListener('change', layout);
layout();
if (location.hash) {
  visit(location.hash, true);
  window.addEventListener('load', () => visit(location.hash, true), { once: true });
}

// The stills relate the selected process to its actual operation.
const operations = $$('details');
operations.forEach((operation) => {
  operation.addEventListener('toggle', () => {
    if (operation.open) {
      for (const other of operations) if (other !== operation) other.open = false;
    }
    const selected = operations.findIndex((el) => el.open);
    machineArt.classList.toggle('detail', selected > 0);
    $$('.machine-art img').forEach((img, i) => img.classList.toggle('active', i + 1 === selected));
  });
});

const tabs = $$('.product-nav button');
function selectProduct(active) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === active));
    tab.tabIndex = i === active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = i !== active;
  });
}
tabs.forEach((tab, i) => {
  tab.onclick = () => selectProduct(i);
  tab.onkeydown = (e) => {
    const move = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 };
    if (!(e.key in move)) return;
    e.preventDefault();
    const target = (move[e.key] + tabs.length) % tabs.length;
    selectProduct(target);
    tabs[target].focus({ preventScroll: true });
  };
});

const filmDialog = $('#film');
const film = $('#film video');
$('.film-open').onclick = () => {
  filmDialog.showModal();
  film.play().catch(() => {
    /* Standard video controls remain available. */
  });
};
filmDialog.addEventListener('close', () => {
  film.pause();
  film.currentTime = 0;
});
$$('[data-dialog]').forEach((btn) => {
  btn.onclick = () => document.getElementById(btn.dataset.dialog).showModal();
});
$$('dialog').forEach((modal) => {
  $('.close', modal).onclick = () => modal.close();
  modal.addEventListener('close', () => {
    if (location.hash === '#' + modal.id) history.replaceState(null, '', '#about');
  });
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  });
});

let resetCopy;
$('.wechat').onclick = async () => {
  const label = $('.wechat small');
  try {
    await navigator.clipboard.writeText('15161306333');
    label.textContent = '微信号已复制';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(label.nextSibling);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    label.textContent = '请手动复制微信号';
  }
  clearTimeout(resetCopy);
  resetCopy = setTimeout(() => (label.textContent = '复制微信号'), 2800);
};

$$('.service li').forEach((el, i) => el.style.setProperty('--n', i));
const reveal = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('seen');
      reveal.unobserve(target);
      if (target.id !== 'about' || reduce.matches) continue;
      for (const label of $$('dd span', target).slice(1)) {
        const value = Number(label.textContent);
        const start = performance.now();
        function count(time) {
          const p = clamp((time - start) / 950);
          label.textContent = Math.round(value * (1 - (1 - p) ** 3));
          if (p < 1) requestAnimationFrame(count);
        }
        requestAnimationFrame(count);
      }
    }
  },
  { threshold: 0.17 }
);
reveal.observe($('#about'));
reveal.observe($('#process'));
