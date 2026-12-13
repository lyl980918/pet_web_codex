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
const appleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const mobileVideo = matchMedia('(max-width: 760px), (max-height: 540px) and (max-width: 960px)');
const shortScreen = matchMedia('(max-height: 600px)');
const stage = $('.stage');
const story = $('.story');
const hero = $('.hero');
const heroArt = $('.hero-visual');
const heroCopy = $('.hero-copy');
const heroFoot = $('.hero-foot');
const material = $('.material');
const paperStill = $('.paper-still');
const layerIntro = $('.layer-intro');
const machine = $('.machine');
const machineArt = $('.machine-art');
const machineCopy = $('.machine-copy');
const fold = $('.fold');
const foldCopy = $('.fold-copy');
const sections = $$('.section').slice(0, 3);
const shots = $$('.shot');
const processImages = $$('.machine-art img');
const flutes = $('#flutes');
let cinematic = false;
let viewport = 0;
let frame = 0;
let layoutFrame = 0;
let stageWidth = 0;
let stageHeight = 0;
let storyTop = 0;
let headerHeight = 0;
let productOffset = 0;

// Keep the first paint, scripts and offline previews independent of the CDN.
const mediaHost = 'https://cdn.lankebox.cn/';
const useCDN = ['https://www.lankebox.cn', 'https://lankebox.cn'].includes(location.origin);
if (useCDN) {
  const connection = document.createElement('link');
  connection.rel = 'preconnect';
  connection.href = mediaHost;
  document.head.append(connection);
  for (const img of $$('.machine-art img, .products img, .info img, .about img')) {
    const attr = img.hasAttribute('srcset') ? 'srcset' : 'src';
    const original = img.getAttribute(attr);
    img.addEventListener('error', () => img.setAttribute(attr, original), { once: true });
    img.setAttribute(attr, original.replace(/(^|,\s*)assets\//g, '$1' + mediaHost + 'assets/'));
  }
}

// Retry only once, and only if the failed source is still selected.
function loadClip(video, path, onRetry) {
  if (useCDN) {
    const url = mediaHost + path;
    video.onerror = () => {
      if (video.src !== url) return;
      video.onerror = null;
      video.src = path;
      onRetry?.();
    };
    video.src = url;
  } else {
    video.src = path;
  }
}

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
function highlight(id, y, light) {
  header.classList.toggle('solid', y > 24);
  header.classList.toggle('light', light);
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
function revealSlide(slide) {
  slide.parentElement.hidden = false;
  slide.loading = 'eager';
}
function changeSlide(delta) {
  current = (current + delta + frames.length) % frames.length;
  const [line1, line2, sub] = frames[current];
  hero.classList.remove('enter');
  const next = slides[current];
  revealSlide(next);
  function swap() {
    if (slides[current] !== next) return;
    slides.forEach((slide) => {
      slide.classList.toggle('active', slide === next);
      slide.setAttribute('aria-hidden', String(slide !== next));
    });
  }
  // Keep the previous shot visible if the swipe beats the network.
  if (next.complete) swap();
  else next.addEventListener('load', swap, { once: true });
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

// Let the lead photo paint before competing with the other two slides or WebGL.
function afterHero() {
  if (reduce.matches || scrollY > viewport) return;
  if (cinematic) initScene();
  if (!navigator.connection?.saveData) {
    // Prioritize the next shot. Video stills can wait for actual scroll intent.
    if (appleMobile) $('.layer-poster').loading = 'eager';
    for (const el of slides.slice(1)) revealSlide(el);
  }
}
function warmup() {
  if ('requestIdleCallback' in window) window.requestIdleCallback(afterHero, { timeout: 700 });
  else setTimeout(afterHero, 80);
}
if (slides[0].complete) warmup();
else slides[0].addEventListener('load', warmup, { once: true });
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
let lastDust = -Infinity;
let mouseX = 0,
  mouseY = 0;
function drawDust(now) {
  dustFrame = 0;
  if (reduce.matches || document.hidden || now >= dustUntil || scrollY > viewport * 0.59) {
    ctx.clearRect(0, 0, dust.width, dust.height);
    return;
  }
  // The very slow specks don't need a full canvas redraw at 90/120 Hz.
  if (now - lastDust < 1000 / 60 - 1) {
    dustFrame = requestAnimationFrame(drawDust);
    return;
  }
  lastDust = now;
  ctx.clearRect(0, 0, dust.width, dust.height);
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
  let path;
  let blobURL;
  let fallback;
  // Native byte-range requests can decode the first GOP while later frames load.
  function prepare() {
    video.poster = video.dataset.poster;
    video.preload = 'auto';
    path = mobileVideo.matches ? video.dataset.mobile : video.dataset.src;
    loadClip(video, path);
  }
  function update() {
    if (reduce.matches || !Number.isFinite(video.duration) || video.seeking) return;
    const desired = Math.round(Math.max(0, video.duration * 24 - 1) * progress);
    if (desired === lastFrame) return;
    lastFrame = desired;
    video.currentTime = (desired + 0.25) / 24;
  }
  // A basic preview server may ignore Range. Chrome then clamps every seek to zero.
  video.addEventListener('loadeddata', async () => {
    if (
      !blobURL &&
      !fallback &&
      !reduce.matches &&
      video.duration > 0 &&
      (!video.seekable.length || !video.seekable.end(0))
    ) {
      const controller = new AbortController();
      fallback = controller;
      try {
        const response = await fetch(path, { signal: controller.signal });
        if (!response.ok) return;
        const file = await response.blob();
        if (controller.signal.aborted || reduce.matches) return;
        blobURL = URL.createObjectURL(file);
        video.src = blobURL;
      } catch {
        // Leave the native poster or the first decoded frame in place.
      } finally {
        if (fallback === controller) fallback = null;
      }
    } else update();
  });
  video.addEventListener('loadedmetadata', update);
  video.addEventListener('seeked', update);
  video.addEventListener('emptied', () => {
    lastFrame = -1;
    if (!video.hasAttribute('src')) {
      fallback?.abort();
      if (blobURL) URL.revokeObjectURL(blobURL);
      blobURL = null;
    }
  });
  return (p) => {
    progress = clamp(p);
    if (!video.hasAttribute('src')) prepare();
    if (video.readyState >= 2) update();
  };
}

// A paused video can stay on its poster indefinitely during iOS touch scrolling.
// Each WebP sheet holds four Blender frames. Keep only nearby sheets in memory
// and leave the last drawn frame visible while a new sheet is in flight.
function scrollClip(video, name, count) {
  if (!appleMobile) return scrubber(video);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return scrubber(video);
  canvas.className = 'sequence';
  canvas.hidden = true;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', video.getAttribute('aria-label'));
  video.after(canvas);
  const sheets = new Map();
  let target = -1;

  function draw() {
    if (target < 0 || reduce.matches) return;
    // A six-row overview spans the entire clip, even on a cold cache or fast fling.
    const detail = sheets.get(Math.floor(target / 4));
    const full = detail?.complete && detail.naturalWidth > 0;
    const sheet = full ? detail : sheets.get('preview');
    if (!sheet?.complete || !sheet.naturalWidth) return;
    const cols = full ? 2 : count / 12;
    const tile = full ? target % 4 : Math.round((target / (count - 1)) * (count / 2 - 1));
    const w = sheet.naturalWidth / cols;
    const h = sheet.naturalHeight / (full ? 2 : 6);
    const scale = full ? 1 : 4;
    if (canvas.width !== w * scale || canvas.height !== h * scale) {
      canvas.width = w * scale;
      canvas.height = h * scale;
    }
    const x = (tile % cols) * w;
    const y = Math.floor(tile / cols) * h;
    ctx.drawImage(sheet, x, y, w, h, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;
    video.hidden = true;
  }

  function requestSheet(index) {
    const preview = index === 'preview';
    if (sheets.has(index) || (!preview && (index < 0 || index * 4 >= count))) return;
    const img = new Image();
    const path = 'assets/scroll/' + name + '/' + index + '.webp';
    sheets.set(index, img);
    img.decoding = 'async';
    if (preview) img.fetchPriority = 'high';
    img.onload = () => {
      if (preview || index === Math.floor(target / 4)) draw();
    };
    img.onerror = () => {
      if (img.src === mediaHost + path) img.src = path;
      else sheets.delete(index);
    };
    img.src = useCDN ? mediaHost + path : path;
    // A stalled CDN request may never fire an error. Rescue only the small
    // overview, never duplicate the stream of high-resolution sheets.
    if (preview && useCDN) {
      setTimeout(() => {
        if (sheets.get(index) === img && !img.complete && img.src === mediaHost + path) img.src = path;
      }, 2500);
    }
  }

  function discard(index, img) {
    img.onload = img.onerror = null;
    if (!img.complete) img.removeAttribute('src');
    sheets.delete(index);
  }
  reduce.addEventListener('change', () => {
    if (!reduce.matches) return;
    for (const [index, img] of sheets) discard(index, img);
    target = -1;
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
    video.style.removeProperty('scale');
    video.hidden = false;
  });
  return (progress) => {
    if (!video.poster) video.poster = video.dataset.poster;
    const next = Math.round(clamp(progress) * (count - 1));
    if (next === target) return;
    const direction = next > target ? 1 : -1;
    target = next;
    const index = Math.floor(next / 4);
    for (const [key, img] of sheets) {
      if (key !== 'preview' && Math.abs(key - index) > 1) discard(key, img);
    }
    requestSheet('preview');
    requestSheet(index);
    draw();
    // Follow the gesture even before the first frame arrives. The sequence
    // replaces the whole poster element, so the real frames retain their crop.
    if (canvas.hidden) video.style.scale = String(1 + 0.16 * next / (count - 1));
    if (!navigator.connection?.saveData) requestSheet(index + direction);
  };
}
const rollers = scrollClip($('.machine video'), 'rollers', 84);
const carton = scrollClip($('.fold video'), 'carton', 60);
let scene;
let loading;
async function initScene() {
  if (loading || scene) return;
  loading = true;
  try {
    const { createFlutes } = await import('./assets/flutes/scene.js?v=3');
    const ready = await createFlutes(flutes);
    if (reduce.matches) {
      ready.dispose();
      loading = false;
      return;
    }
    scene = ready;
    schedule();
  } catch {
    flutes.hidden = true;
    // Keep the static render visible on devices without WebGL 2.
  }
}

function drawPaper(progress) {
  if (!scene) {
    // Keep moving through the inline still while the mesh and textures load.
    paperStill.style.transform = 'scale(' + (1 + 0.64 * progress * progress) + ')';
    return;
  }
  try {
    if (cinematic) scene.render(progress, stageWidth, stageHeight);
    else scene.render(progress);
    flutes.classList.add('rendered');
  } catch {
    // A failed framebuffer allocation must not interrupt the rest of the story.
    flutes.hidden = true;
    scene.dispose();
    scene = null;
  }
}

function showShot(shot, opacity, interactive = false) {
  shot.style.opacity = opacity;
  shot.classList.toggle('visible', opacity > 0);
  shot.classList.toggle('interactive', interactive);
  const inert = !interactive;
  if (shot.inert !== inert) shot.inert = inert;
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
  // Fade in only the upper layer. Fading both at once exposes the black stage.
  showShot(hero, enterPaper < 1 ? 1 : 0, t < 0.29);
  heroArt.style.filter = enterPaper > 0 && enterPaper < 1 ? 'blur(' + 12 * enterPaper + 'px)' : 'none';
  showShot(material, enterMachine < 1 ? enterPaper : 0, t >= 0.61 && t < 2.2);
  showShot(machine, enterFold < 1 ? enterMachine : 0, showControls > 0.4);
  showShot(fold, enterFold, t >= 4.6);
  if (t < 0.8) {
    const exit = smooth(0.06, 0.43, t);
    caption(heroCopy, 1 - exit, -exit * 70);
    heroFoot.style.opacity = 1 - smooth(0, 0.19, t);
    heroArt.style.transform = 'scale(' + (1 + t * t * 1.38) + ')';
  }
  if (t > 0 && t < 2.55) initScene();
  if (t >= 0.26 && t <= 2.55) {
    // Keep the paper lit through the dissolve, before the shader fades to black.
    drawPaper(0.92 * clamp((t - 0.55) / 1.98));
    const intro = smooth(0.4, 0.72, t);
    const outro = smooth(1.36, 1.7, t);
    caption(layerIntro, intro * (1 - outro), 38 * (1 - intro - outro));
  }
  if (t > 0.08 && t < 4.48) rollers((t - 2.25) / 2.06);
  if (t > 2.1 && t < 4.7) {
    machineArt.style.setProperty('--shade', Math.sqrt(showControls));
    caption(machineCopy, showControls, 48 * (1 - showControls));
  }
  // Don't compete for bandwidth during the rollers' close-up or after a jump to Products.
  if (t > 3.55 && t < 6.75) carton((t - 4.45) / 1.45);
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
  const press = progress(machine);
  const box = progress(fold);
  if (layers > -0.4 && layers < 1) {
    initScene();
    drawPaper(0.83 * smooth(0.14, 0.98, layers));
  }
  if (press > -0.35 && press < 1) rollers(smooth(0.13, 0.92, press));
  if (box > -0.35 && box < 1) carton(smooth(0.15, 0.8, box));
}

function paint() {
  frame = 0;
  const y = window.scrollY;
  const t = Math.max(0, (y - storyTop) / viewport);
  // Finish layout reads before mutating the sticky scenes, particularly on iOS.
  const height = innerHeight;
  const productTop = sections[0].getBoundingClientRect().top;
  productOffset = productTop - headerHeight;
  const capability = cinematic ? t > 2.4 : machine.getBoundingClientRect().top < height * 0.55;
  let id = capability ? 'capability' : 'top';
  if (productTop < height * 0.43) {
    id = sections[0].id;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top < height * 0.43) id = sections[i].id;
    }
  }
  if (height + y >= document.documentElement.scrollHeight - 3) id = 'process';
  if (cinematic) {
    if (t < 7) animateStory(Math.min(6, t));
    else {
      for (const shot of shots) if (!shot.inert) shot.inert = true;
    }
    sections[0].style.setProperty('--product-scale', 1 - 0.18 * smooth(0, 1, 7 - t));
  } else if (!reduce.matches) {
    animateInFlow();
  }
  highlight(id, y, y > 24 && productTop < headerHeight * 0.6);
}
function schedule() {
  if (!frame && !layoutFrame) frame = requestAnimationFrame(paint);
}

const narrow = matchMedia('(max-width: 920px)');
function layout() {
  if (frame) cancelAnimationFrame(frame);
  const previousViewport = viewport;
  const wasCinematic = cinematic;
  const enable = !reduce.matches && !shortScreen.matches;
  if (cinematic && !enable) {
    sections[0].style.removeProperty('--product-scale');
    for (const el of shots) {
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
      flutes.classList.remove('rendered');
    }
    for (const video of $$('.story video')) {
      video.poster = video.dataset.poster;
      if (!video.hasAttribute('src')) continue;
      video.removeAttribute('src');
      video.load();
    }
  }
  cinematic = enable;
  document.documentElement.classList.toggle('cinematic', enable);
  if (!narrow.matches) setMenu(false);
  // The track is seven small viewports long. Only the visible stage grows
  // when the address bar retracts, so a toolbar change cannot rewind the shot.
  viewport = cinematic ? story.getBoundingClientRect().height / 7 : innerHeight;
  stageWidth = stage.clientWidth;
  stageHeight = cinematic ? stage.clientHeight : innerHeight;
  storyTop = story.offsetTop;
  headerHeight = header.offsetHeight;
  // A resize can move the catalog by seven times the viewport change.
  // Correct only the remaining shift after the browser's own scroll anchoring.
  if (currentSection === sections[0].id && (previousViewport !== viewport || wasCinematic !== cinematic)) {
    const shift = sections[0].getBoundingClientRect().top - headerHeight - productOffset;
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
  }
  if (dust.width !== stageWidth || dust.height !== stageHeight) {
    dust.width = Math.max(1, stageWidth);
    dust.height = Math.max(1, stageHeight);
    stir();
  }
  paint();
}
window.addEventListener('scroll', schedule, { passive: true });
function scheduleLayout() {
  if (layoutFrame) return;
  layoutFrame = requestAnimationFrame(() => {
    layoutFrame = 0;
    layout();
  });
}
window.addEventListener('resize', scheduleLayout);
if (appleMobile) window.visualViewport?.addEventListener('resize', scheduleLayout);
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
    const next = processImages[selected - 1];
    function displaySelection() {
      if (next && !operations[selected].open) return;
      machineArt.classList.toggle('detail', Boolean(next));
      processImages.forEach((img) => img.classList.toggle('active', img === next));
    }
    if (next) {
      next.hidden = false;
      next.loading = 'eager';
      if (!next.complete) {
        next.addEventListener('load', displaySelection, { once: true });
        return;
      }
    }
    displaySelection();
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
function playFilm() {
  if (!filmDialog.open) return;
  film.play().catch(() => {
    /* Standard video controls remain available. */
  });
}
$('.film-open').onclick = () => {
  if (!film.poster) film.poster = film.dataset.poster;
  if (useCDN && !film.hasAttribute('src')) {
    const source = $$('source', film).find((el) => !el.media || matchMedia(el.media).matches);
    loadClip(film, source.getAttribute('src'), playFilm);
  }
  filmDialog.showModal();
  playFilm();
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
