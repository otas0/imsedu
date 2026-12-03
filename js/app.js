import { BOOKS, REGIONS, findLesson, flatten, getBook } from './curricula/index.js?v=__BUILD__';
import { labFigureSvg } from './curricula/lab-figures.js?v=__BUILD__';
import { getSim, prefetchSims, setImportErrorHandler } from './sims/registry.js?v=__BUILD__';
import { fmt } from './fmt.js?v=__BUILD__';
import { t, tx } from './i18n.js?v=__BUILD__';
import {
  uniChapterOpen,
  uniAllFoldsMap,
  readUniFoldsFrom,
  writeUniFoldsTo,
  pruneUniFoldsIn,
  uniFoldHintFromQuery,
  applyFoldHintEl,
} from './uni-fold.js?v=__BUILD__';
import {
  clearWrongLeavingHousehold,
  clearWrongLeavingDebug,
  isCanvasBufferError,
  toastErrorDetail,
  applyReadoutRowEl,
  applySchemaParam,
  clearStickyReadoutHiOnSchema,
} from './ui-chrome.js?v=__BUILD__';
import {
  createGuidedState,
  drawGuidedBench,
  guidedPointer,
  resetGuidedState,
} from './lab/guided-bench.js?v=__BUILD__';
import { guidedLayoutFor } from './lab/guided-layouts.js?v=__BUILD__';
import {
  createFreeLabState,
  drawFreeLab,
  freeLabPointer,
  freeLabScroll,
  clearFreeLab,
  stopCanvasLive,
  deleteSelected,
  paramsFromCanvas,
  canvasStageRect,
  detectAssembly,
} from './lab/free-lab.js?v=__BUILD__';
import { EQUIPMENT } from './lab/equipment.js?v=__BUILD__';

const DEV_TOAST = new URLSearchParams(location.search).has('dev');
const narrowMq = window.matchMedia('(max-width: 768px)');

/** Same recovery path for #sw-reload and toast Reload: drop SW + Cache Storage, then reload. */
function hardReloadFromUi() {
  const bar = document.getElementById('sw-update');
  if (bar) bar.hidden = true;
  const toast = document.getElementById('toast');
  if (toast) toast.hidden = true;
  // Drop hard-boot KEY so the next paint re-runs BUILD wipe (stale ?v= recovery).
  try { sessionStorage.removeItem('immspfee-edu-hard-boot'); } catch { /* private mode */ }
  const go = () => {
    try {
      const u = new URL(location.href);
      u.searchParams.set('boot', String(Date.now()));
      location.replace(u.pathname + u.search + u.hash);
    } catch {
      location.reload();
    }
  };
  const clearCaches = () => {
    if (!('caches' in window)) return Promise.resolve();
    return caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
  };
  const dropSW = () => {
    if (!('serviceWorker' in navigator)) return Promise.resolve();
    return navigator.serviceWorker.getRegistrations().then((regs) =>
      Promise.all(regs.map((r) => r.unregister())));
  };
  Promise.all([clearCaches(), dropSW()]).then(go, go);
}

function showToast(message, opts = {}) {
  const host = document.getElementById('toast');
  if (!host) return;
  host.hidden = false;
  host.replaceChildren();
  const text = document.createElement('span');
  text.textContent = message;
  host.appendChild(text);
  if (opts.reload) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-reload';
    btn.textContent = t(lang, 'swReload');
    btn.addEventListener('click', () => hardReloadFromUi());
    host.appendChild(btn);
  }
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { host.hidden = true; }, opts.reload ? 12000 : 5000);
}

setImportErrorHandler((err, detail) => {
  const msg = err && err.message ? err.message : String(err);
  if (DEV_TOAST) showToast(`${detail}: ${msg}`, { reload: true });
  else showToast(`${t(lang, 'importFail')} ${detail || ''}`.trim(), { reload: true });
});

function scheduleIdle(fn, timeoutMs = 2500) {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => fn(), { timeout: timeoutMs });
  } else {
    setTimeout(fn, Math.min(400, timeoutMs));
  }
}

/** Prefetch current chapter sims first; remainder of that volume on idle (university is split into subject volumes). */
function prefetchOpenVolume() {
  const book = getBook(bookId);
  const current = findLesson(bookId, lessonId);
  const volId = current?.chapter?.volume;
  if (!volId || !current?.chapter?.id) return;
  const chapterIds = [];
  const volumeRest = [];
  for (const ch of book.chapters) {
    if (ch.volume !== volId) continue;
    for (const sec of ch.sections) {
      for (const ls of sec.lessons) {
        if (!ls.sim) continue;
        if (ch.id === current.chapter.id) chapterIds.push(ls.sim);
        else volumeRest.push(ls.sim);
      }
    }
  }
  prefetchSims(chapterIds);
  const rest = volumeRest.filter((id) => !chapterIds.includes(id));
  if (!rest.length) return;
  scheduleIdle(() => prefetchSims(rest));
}

const LANG_KEY = 'immspfee-edu-lang';
const CHECK_KEY = 'immspfee-edu-checks';
const ROUTE_KEY = 'immspfee-edu-route';
const PHASES = ['introduce', 'explore', 'check', 'debug'];
const TRACKS = ['theory', 'experiment'];
const DEFAULT_ROUTE = { bookId: 'sh-junior', lessonId: 'shj-4-4a', phase: 'introduce', track: 'theory' };

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

let lang = localStorage.getItem(LANG_KEY) === 'zh' ? 'zh' : 'en';
let bookId = DEFAULT_ROUTE.bookId;
let lessonId = DEFAULT_ROUTE.lessonId;
let phase = DEFAULT_ROUTE.phase;
let track = DEFAULT_ROUTE.track;
/** Experiment teach panel spreads over the viewport while true. */
let experimentExpand = false;
/** Global free-lab canvas (`#/lab`); junior gear only. */
let freeLabMode = false;
let freeLabState = createFreeLabState();
/** Lesson equipment placement (`…/setup`); separate from Experiment. */
let placementMode = false;
/** Guided slot-drag state (null when sim has no layout). */
let guidedState = null;
let params = {};
let ui = { drag: null, wrong: false };
let clock = 0;
let playing = false;
let picks = {};
let marked = false;
let query = '';
let lastFrame = 0;
let currentSim = null;
let loadToken = 0;
/** null = idle/ready; string sim id = getSim in flight (do not paint false “failed”). */
let loadingSim = null;

function inPlacementMode() {
  return placementMode && !freeLabMode && !!guidedState;
}

function ensureGuidedForSim(simId) {
  if (!simId || !guidedLayoutFor(simId)) {
    guidedState = null;
    return;
  }
  if (!guidedState || guidedState.simId !== simId) {
    guidedState = createGuidedState(simId);
  }
}

function currentSimId() {
  return lesson()?.sim || null;
}

function lessonHasPlacement() {
  return !!guidedLayoutFor(currentSimId());
}

function passedMap() {
  try { return JSON.parse(localStorage.getItem(CHECK_KEY) || '{}'); } catch { return {}; }
}
function savePassed(lesson, ids) {
  const all = passedMap();
  all[lesson] = ids;
  localStorage.setItem(CHECK_KEY, JSON.stringify(all));
}

function row() {
  return findLesson(bookId, lessonId) || flatten(getBook(bookId))[0];
}
function lesson() { return row().lesson; }
function sim() {
  return currentSim;
}
function tMax() {
  const s = sim();
  if (!s) return 4;
  return typeof s.tMax === 'function' ? s.tMax(params) : 4;
}
function derived() {
  const s = sim();
  if (!s) return null;
  return typeof s.computeForUi === 'function'
    ? s.computeForUi(params, clock, ui)
    : s.compute(params, clock);
}

function parseHash() {
  let raw = location.hash.replace(/^#\/?/, '');
  if (!raw) {
    const saved = localStorage.getItem(ROUTE_KEY) || '';
    raw = saved.replace(/^#\/?/, '');
    if (raw) history.replaceState(null, '', `#/${raw}`);
  }
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'lab') {
    freeLabMode = true;
    placementMode = false;
    return;
  }
  freeLabMode = false;
  if (parts[0] && BOOKS.some((b) => b.id === parts[0])) bookId = parts[0];
  if (parts[1] && findLesson(bookId, parts[1])) lessonId = parts[1];
  if (parts[2] === 'setup') {
    placementMode = true;
  } else if (parts[2] === 'experiment') {
    placementMode = false;
    track = 'experiment';
  } else if (parts[2] && PHASES.includes(parts[2])) {
    placementMode = false;
    track = 'theory';
    phase = parts[2];
  } else {
    placementMode = false;
  }
}

function writeHash() {
  if (freeLabMode) {
    const next = '#/lab';
    if (location.hash !== next) history.replaceState(null, '', next);
    localStorage.setItem(ROUTE_KEY, next);
    document.documentElement.dataset.phase = 'lab';
    document.documentElement.dataset.track = 'lab';
    document.documentElement.dataset.freeLab = '1';
    delete document.documentElement.dataset.placement;
    experimentExpand = false;
    syncExperimentExpand();
    return;
  }
  delete document.documentElement.dataset.freeLab;
  if (placementMode) {
    const next = `#/${bookId}/${lessonId}/setup`;
    if (location.hash !== next) history.replaceState(null, '', next);
    localStorage.setItem(ROUTE_KEY, next);
    document.documentElement.dataset.phase = 'setup';
    document.documentElement.dataset.track = 'setup';
    document.documentElement.dataset.placement = '1';
    experimentExpand = false;
    syncExperimentExpand();
    return;
  }
  delete document.documentElement.dataset.placement;
  const leaf = track === 'experiment' ? 'experiment' : phase;
  const next = `#/${bookId}/${lessonId}/${leaf}`;
  if (location.hash !== next) history.replaceState(null, '', next);
  localStorage.setItem(ROUTE_KEY, next);
  // Narrow layout: explore/check/debug/experiment put the stage above the teach
  // panel so the model is not buried under params (html[data-phase] drives edu.css).
  document.documentElement.dataset.phase = track === 'experiment' ? 'experiment' : phase;
  document.documentElement.dataset.track = track;
  syncExperimentExpand();
}

function enterFreeLab() {
  freeLabMode = true;
  placementMode = false;
  playing = false;
  ui.drag = null;
  if (guidedState) guidedState.drag = null;
  stopCanvasLive(freeLabState);
  writeHash();
  render();
}

function exitFreeLab() {
  freeLabMode = false;
  stopCanvasLive(freeLabState);
  loadLesson(lessonId, track === 'experiment' ? 'experiment' : phase);
}

function enterPlacement() {
  if (!lessonHasPlacement()) return;
  freeLabMode = false;
  placementMode = true;
  playing = false;
  ui.drag = null;
  ensureGuidedForSim(currentSimId());
  writeHash();
  render();
  draw();
}

function exitPlacement() {
  placementMode = false;
  if (guidedState) guidedState.drag = null;
  writeHash();
  render();
  draw();
}

function syncTopBarHeight() {
  const top = document.querySelector('.top');
  const h = top ? Math.ceil(top.getBoundingClientRect().height) : 56;
  document.documentElement.style.setProperty('--edu-top-h', `${Math.max(40, h)}px`);
}

function syncExperimentExpand() {
  if (track !== 'experiment') experimentExpand = false;
  if (experimentExpand) {
    syncTopBarHeight();
    document.documentElement.dataset.experimentExpand = '1';
  } else delete document.documentElement.dataset.experimentExpand;
}

const LOAD_TOAST_MS = 8000;

async function loadLesson(nextId, nextPhase) {
  const token = ++loadToken;
  freeLabMode = false;
  lessonId = nextId;
  if (nextPhase === 'setup') {
    placementMode = true;
  } else if (nextPhase === 'experiment') {
    placementMode = false;
    track = 'experiment';
    phase = 'introduce';
  } else {
    placementMode = false;
    track = 'theory';
    phase = nextPhase || 'introduce';
  }
  const wanted = lesson().sim;
  currentSim = null;
  loadingSim = wanted || null;
  ui = { drag: null, wrong: false };
  clock = 0;
  playing = false;
  picks = {};
  marked = false;
  guidedState = placementMode ? createGuidedState(wanted) : null;
  writeHash();
  render();
  if (!wanted) {
    loadingSim = null;
    params = {};
    if (token === loadToken) draw();
    return;
  }
  const slowToast = setTimeout(() => {
    if (token !== loadToken || loadingSim !== wanted) return;
    showToast(t(lang, 'simLoadSlow'), { reload: true });
  }, LOAD_TOAST_MS);
  let s = await getSim(wanted);
  if (!s) s = await getSim(wanted, { reload: true });
  clearTimeout(slowToast);
  if (token !== loadToken) return;
  loadingSim = null;
  currentSim = s;
  const preset = lesson().preset || {};
  params = s ? { ...s.params, ...preset } : {};
  render();
  if (s) prefetchOpenVolume();
}

function applyPointer(patch) {
  if (!patch) return;
  if (Object.prototype.hasOwnProperty.call(patch, '__clock')) {
    playing = false;
    clock = Math.min(tMax(), Math.max(0, Number(patch.__clock) || 0));
    const range = document.querySelector('.transport input[type=range]');
    const label = document.querySelector('.transport span');
    if (range) range.value = String(clock);
    if (label) label.textContent = `${t(lang, 'time')} ${fmt(clock, 2)} s`;
  }
  const rest = { ...patch };
  delete rest.__clock;
  if (Object.keys(rest).length) {
    params = { ...params, ...rest };
    marked = false;
    syncBench();
  }
  scheduleDraw();
}

function schemaOf(s) {
  if (!s) return [];
  return typeof s.schema === 'function' ? s.schema(params) : s.schema;
}

let drawRaf = 0;
/** Coalesce slider / pointer redraws to one paint+readout rebuild per frame. */
function scheduleDraw() {
  if (drawRaf) return;
  drawRaf = requestAnimationFrame(() => {
    drawRaf = 0;
    draw();
  });
}

function setParam(key, value) {
  const s = sim();
  if (!s) return;
  // Shared with smoke: clamp + onParam must not drift from field inputs / canvas tracks.
  const { params: next, clean, field, extra } = applySchemaParam(s, params, key, value);
  params = next;
  // Schema keys in STICKY_READOUT_HI_BY_SCHEMA clear sticky readout hi (e.g. slit `a`).
  clearStickyReadoutHiOnSchema(key, ui);
  // Leaving household layout drops the debug short overlay so series/parallel stay clean.
  clearWrongLeavingHousehold(key, clean, ui);
  marked = false;
  if (field && field.type !== 'number') renderTeach();
  else if (extra && Object.keys(extra).length) renderTeach();
  else syncBench();
  scheduleDraw();
}

function cssSize() {
  const rect = canvas.getBoundingClientRect();
  return { w: rect.width, h: rect.height };
}

function draw() {
  const { w, h } = cssSize();
  ctx.clearRect(0, 0, w, h);
  if (w < 2 || h < 2) {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, w, h);
    paintReadouts(null);
    return;
  }
  if (freeLabMode) {
    const live = freeLabState.live;
    let liveDraw = null;
    if (live?.sim) {
      const d = typeof live.sim.computeForUi === 'function'
        ? live.sim.computeForUi(live.params, live.clock, live.ui)
        : live.sim.compute(live.params, live.clock);
      liveDraw = { sim: live.sim, params: live.params, d, ui: live.ui };
      paintCanvasLiveReadouts(live.sim, d, live.params, live.ui);
    } else {
      paintFreeLabReadouts();
    }
    drawFreeLab(ctx, w, h, freeLabState, lang, liveDraw);
    return;
  }
  if (inPlacementMode()) {
    drawGuidedBench(ctx, w, h, guidedState, lang);
    paintGuidedReadouts();
    return;
  }
  const s = sim();
  if (!s) {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, w, h);
    paintReadouts(null);
    return;
  }
  const d = typeof s.computeForUi === 'function'
    ? s.computeForUi(params, clock, ui)
    : s.compute(params, clock);
  ui.lang = lang;
  try {
    s.draw(ctx, w, h, params, d, ui);
  } catch (err) {
    if (isCanvasBufferError(err)) {
      const base = t(lang, 'isingCanvasNeed');
      const detail = toastErrorDetail(err);
      showToast(DEV_TOAST && detail ? `${base} (${detail})` : base, { reload: true });
      paintReadouts(d);
      return;
    }
    throw err;
  }
  paintReadouts(d);
}

function paintGuidedReadouts() {
  const host = document.getElementById('readouts');
  host.replaceChildren();
  const title = document.createElement('p');
  title.className = 'readout-kicker';
  title.textContent = t(lang, 'placement');
  host.appendChild(title);
  const rowEl = document.createElement('div');
  const k = document.createElement('span');
  k.textContent = t(lang, 'guidedSetup');
  const v = document.createElement('strong');
  v.textContent = guidedState?.complete ? t(lang, 'guidedReadyShort') : t(lang, 'guidedIncomplete');
  rowEl.append(k, v);
  host.appendChild(rowEl);
}

function paintFreeLabReadouts() {
  const host = document.getElementById('readouts');
  host.replaceChildren();
  const title = document.createElement('p');
  title.className = 'readout-kicker';
  title.textContent = t(lang, 'freeLab');
  host.appendChild(title);
  const rowEl = document.createElement('div');
  const k = document.createElement('span');
  k.textContent = t(lang, 'freeLabGear');
  const v = document.createElement('strong');
  v.textContent = String(freeLabState.items.length);
  rowEl.append(k, v);
  host.appendChild(rowEl);
  freeLabState.match = detectAssembly(freeLabState.items);
  if (freeLabState.match) {
    const matchRow = document.createElement('div');
    const mk = document.createElement('span');
    mk.textContent = t(lang, 'freeLabMatch');
    const mv = document.createElement('strong');
    mv.textContent = lang === 'zh' ? freeLabState.match.title.zh : freeLabState.match.title.en;
    matchRow.append(mk, mv);
    host.appendChild(matchRow);
  }
  if (freeLabState.selectedId) {
    const sel = freeLabState.items.find((it) => it.id === freeLabState.selectedId);
    if (sel) {
      const selRow = document.createElement('div');
      const sk = document.createElement('span');
      sk.textContent = t(lang, 'canvasSelected');
      const sv = document.createElement('strong');
      const def = EQUIPMENT[sel.equip];
      sv.textContent = def ? def.label(lang) : sel.equip;
      selRow.append(sk, sv);
      host.appendChild(selRow);
    }
  }
}

function paintCanvasLiveReadouts(s, d, p, liveUi) {
  const host = document.getElementById('readouts');
  host.replaceChildren();
  if (!s || !d) return;
  const title = document.createElement('p');
  title.className = 'readout-kicker';
  title.textContent = t(lang, 'canvasLive');
  host.appendChild(title);
  for (const item of s.readouts(d, p, liveUi)) {
    const rowEl = document.createElement('div');
    applyReadoutRowEl(rowEl, item);
    const k = document.createElement('span');
    k.textContent = tx(lang, item);
    const v = document.createElement('strong');
    v.textContent = typeof item.value === 'string' ? item.value : tx(lang, item.value);
    rowEl.append(k, v);
    host.appendChild(rowEl);
  }
}

async function startCanvasExperiment() {
  freeLabState.match = detectAssembly(freeLabState.items);
  const match = freeLabState.match;
  if (!match?.simId) return;
  const s = await getSim(match.simId) || await getSim(match.simId, { reload: true });
  if (!s) {
    showToast(t(lang, 'simLoadFail'), { reload: true });
    return;
  }
  const { w, h } = cssSize();
  const stage = canvasStageRect(w, h);
  const mapped = paramsFromCanvas(match.simId, freeLabState.items, stage);
  const nextParams = { ...s.params, ...(mapped || {}) };
  freeLabState.live = {
    simId: match.simId,
    sim: s,
    params: nextParams,
    ui: { drag: null, wrong: false, lang },
    clock: 0,
    playing: false,
  };
  freeLabState.selectedId = null;
  freeLabState.drag = null;
  renderTeach();
  draw();
}

function stopCanvasExperiment() {
  stopCanvasLive(freeLabState);
  renderTeach();
  draw();
}

function applyCanvasLivePatch(patch) {
  const live = freeLabState.live;
  if (!live || !patch) return;
  if (Object.prototype.hasOwnProperty.call(patch, '__clock')) {
    live.playing = false;
    const tmax = typeof live.sim.tMax === 'function' ? live.sim.tMax(live.params) : 4;
    live.clock = Math.min(tmax, Math.max(0, Number(patch.__clock) || 0));
  }
  const rest = { ...patch };
  delete rest.__clock;
  if (Object.keys(rest).length) {
    live.params = { ...live.params, ...rest };
    renderTeach();
  }
  draw();
}

function paintReadouts(d) {
  const host = document.getElementById('readouts');
  host.replaceChildren();
  const s = sim();
  if (!s || !d) return;
  const title = document.createElement('p');
  title.className = 'readout-kicker';
  title.textContent = t(lang, 'readouts');
  host.appendChild(title);
  for (const item of s.readouts(d, params, ui)) {
    const rowEl = document.createElement('div');
    applyReadoutRowEl(rowEl, item);
    const k = document.createElement('span');
    k.textContent = tx(lang, item);
    const v = document.createElement('strong');
    v.textContent = typeof item.value === 'string' ? item.value : tx(lang, item.value);
    rowEl.append(k, v);
    host.appendChild(rowEl);
  }
}

function resize() {
  const { w, h } = cssSize();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(2, Math.floor(w * dpr));
  canvas.height = Math.max(2, Math.floor(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function render() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  renderChrome();
  renderTree();
  renderTeach();
  resize();
}

function renderChrome() {
  document.getElementById('lang-en').setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');
  document.getElementById('lang-zh').setAttribute('aria-pressed', lang === 'zh' ? 'true' : 'false');
  const regionHost = document.getElementById('regions');
  regionHost.replaceChildren();
  for (const region of REGIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = tx(lang, region);
    const book = getBook(bookId);
    btn.className = region.books.includes(book.id) && book.region === region.id ? 'on' : '';
    btn.addEventListener('click', () => {
      const next = getBook(region.books[0]);
      bookId = next.id;
      const first = flatten(next).find((r) => r.lesson.status === 'ready') || flatten(next)[0];
      loadLesson(first.lesson.id, 'introduce');
    });
    regionHost.appendChild(btn);
  }
  const bookHost = document.getElementById('books');
  bookHost.replaceChildren();
  const region = REGIONS.find((r) => r.books.includes(bookId));
  const pickBook = (id) => {
    bookId = id;
    const book = getBook(id);
    const first = flatten(book).find((r) => r.lesson.status === 'ready') || flatten(book)[0];
    loadLesson(first.lesson.id, 'introduce');
  };
  if (narrowMq.matches) {
    bookHost.className = 'seg book-select-wrap';
    const sel = document.createElement('select');
    sel.className = 'book-select';
    sel.setAttribute('aria-label', t(lang, 'books'));
    // At ≤320 the nav row is tight: abbreviate 人教/沪科 in the select; full name stays in title.
    const tightBook = window.matchMedia('(max-width: 320px)').matches;
    const shortBookLabel = (book) => {
      if (!tightBook) return tx(lang, book.title);
      if (book.id.startsWith('pep')) return lang === 'zh' ? '人教' : 'PEP';
      if (book.id.startsWith('sh-')) return lang === 'zh' ? '沪科' : 'SH';
      if (book.id === 'university') return lang === 'zh' ? '大学' : 'Uni';
      return tx(lang, book.title);
    };
    for (const id of region.books) {
      const book = getBook(id);
      const opt = document.createElement('option');
      opt.value = id;
      const label = tx(lang, book.title);
      opt.textContent = shortBookLabel(book);
      opt.title = label;
      if (id === bookId) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.title = tx(lang, getBook(bookId).title);
    sel.addEventListener('change', () => {
      pickBook(sel.value);
      sel.title = tx(lang, getBook(sel.value).title);
    });
    bookHost.appendChild(sel);
  } else {
    bookHost.className = 'seg';
    for (const id of region.books) {
      const book = getBook(id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = tx(lang, book.title);
      btn.className = id === bookId ? 'on' : '';
      btn.addEventListener('click', () => pickBook(id));
      bookHost.appendChild(btn);
    }
  }
  document.getElementById('search').placeholder = t(lang, 'search');
  ensureLabChromeButtons();
  const placeBtn = document.getElementById('placement');
  if (placeBtn) {
    const canPlace = lessonHasPlacement();
    placeBtn.textContent = t(lang, 'placement');
    placeBtn.disabled = !canPlace && !placementMode;
    placeBtn.hidden = false;
    placeBtn.setAttribute('aria-pressed', placementMode ? 'true' : 'false');
    placeBtn.classList.toggle('on', placementMode);
    placeBtn.title = canPlace ? t(lang, 'placement') : t(lang, 'placementUnavailable');
  }
  const freeBtn = document.getElementById('free-lab');
  if (freeBtn) {
    freeBtn.textContent = t(lang, 'freeLab');
    freeBtn.setAttribute('aria-pressed', freeLabMode ? 'true' : 'false');
    freeBtn.classList.toggle('on', freeLabMode);
  }
  const swText = document.getElementById('sw-update-text');
  const swBtn = document.getElementById('sw-reload');
  if (swText) swText.textContent = t(lang, 'swUpdate');
  if (swBtn) swBtn.textContent = t(lang, 'swReload');
}

function ensureLabChromeButtons() {
  const langHost = document.querySelector('.lang');
  if (!langHost) return;
  if (!document.getElementById('placement')) {
    const placeBtn = document.createElement('button');
    placeBtn.type = 'button';
    placeBtn.id = 'placement';
    placeBtn.className = 'free-lab-btn';
    placeBtn.setAttribute('aria-pressed', 'false');
    placeBtn.textContent = t(lang, 'placement');
    placeBtn.addEventListener('click', () => {
      if (placementMode) exitPlacement();
      else enterPlacement();
    });
    langHost.prepend(placeBtn);
  }
  if (!document.getElementById('free-lab')) {
    const freeBtn = document.createElement('button');
    freeBtn.type = 'button';
    freeBtn.id = 'free-lab';
    freeBtn.className = 'free-lab-btn';
    freeBtn.setAttribute('aria-pressed', 'false');
    freeBtn.textContent = t(lang, 'freeLab');
    freeBtn.addEventListener('click', () => {
      if (freeLabMode) exitFreeLab();
      else enterFreeLab();
    });
    const placeBtn = document.getElementById('placement');
    if (placeBtn && placeBtn.nextSibling) langHost.insertBefore(freeBtn, placeBtn.nextSibling);
    else langHost.prepend(freeBtn);
  }
}

function readUniFolds() {
  return readUniFoldsFrom(localStorage);
}

function writeUniFolds(map) {
  writeUniFoldsTo(localStorage, map);
}

function pruneUniFolds(validIds) {
  return pruneUniFoldsIn(localStorage, validIds);
}

function setAllUniFolds(open) {
  const book = getBook('university');
  writeUniFolds(uniAllFoldsMap(book.chapters, open));
  if (bookId === 'university') renderTree();
}

function renderTree() {
  const host = document.getElementById('tree');
  host.replaceChildren();
  const book = getBook(bookId);
  const q = query.trim().toLowerCase();
  let shown = 0;
  const foldBook = bookId === 'university';
  const validIds = new Set(book.chapters.map((ch) => ch.id));
  const foldMap = foldBook ? pruneUniFolds(validIds) : {};
  if (foldBook) {
    const tools = document.createElement('div');
    tools.className = 'fold-tools';
    const current = findLesson(bookId, lessonId);
    if (current?.chapter) {
      const hint = document.createElement('span');
      const fold = uniFoldHintFromQuery(q, current.chapter, {
        currentLabel: t(lang, 'foldCurrent'),
        searchLabel: t(lang, 'foldSearchOpen'),
        chapterTitle: tx(lang, current.chapter.title),
      });
      applyFoldHintEl(hint, fold.chapterId, fold.text, fold.searching);
      tools.appendChild(hint);
    }
    const exp = document.createElement('button');
    exp.type = 'button';
    exp.textContent = t(lang, 'foldExpand');
    exp.addEventListener('click', () => setAllUniFolds(true));
    const col = document.createElement('button');
    col.type = 'button';
    col.textContent = t(lang, 'foldCollapse');
    col.addEventListener('click', () => setAllUniFolds(false));
    tools.append(exp, col);
    host.appendChild(tools);
  }
  for (const volume of book.volumes) {
    const chapters = book.chapters.filter((ch) => ch.volume === volume.id);
    const vol = document.createElement('section');
    const h = document.createElement('h2');
    h.textContent = tx(lang, volume);
    vol.appendChild(h);
    let volCount = 0;
    for (const ch of chapters) {
      const fold = foldBook;
      const block = document.createElement(fold ? 'details' : 'div');
      block.className = 'chapter';
      let chCount = 0;
      const body = document.createElement('div');
      body.className = 'chapter-body';
      for (const sec of ch.sections) {
        const lessons = sec.lessons.filter((ls) => {
          if (!q) return true;
          return `${ls.title.zh} ${ls.title.en} ${sec.title.zh} ${sec.title.en}`.toLowerCase().includes(q);
        });
        if (!lessons.length) continue;
        const secEl = document.createElement('div');
        secEl.className = 'section';
        const sh = document.createElement('p');
        sh.textContent = tx(lang, sec.title);
        secEl.appendChild(sh);
        for (const ls of lessons) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `lesson${ls.id === lessonId ? ' on' : ''}`;
          btn.textContent = tx(lang, ls.title);
          btn.addEventListener('click', () => loadLesson(ls.id, 'introduce'));
          secEl.appendChild(btn);
          chCount += 1;
          shown += 1;
        }
        body.appendChild(secEl);
      }
      if (!chCount) continue;
      if (fold) {
        const sum = document.createElement('summary');
        sum.textContent = tx(lang, ch.title);
        block.append(sum, body);
        const current = findLesson(bookId, lessonId);
        // First visit (no saved map entry): only the current subject is open.
        block.open = uniChapterOpen(ch.id, current?.chapter?.id, foldMap, !!q);
        block.addEventListener('toggle', () => {
          const map = readUniFolds();
          map[ch.id] = block.open;
          writeUniFolds(map);
        });
      } else {
        const chTitle = document.createElement('h3');
        chTitle.textContent = tx(lang, ch.title);
        block.append(chTitle, body);
      }
      vol.appendChild(block);
      volCount += 1;
    }
    if (volCount) host.appendChild(vol);
  }
  if (!shown) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = t(lang, 'empty');
    host.appendChild(empty);
  }
}

function renderTeach() {
  const host = document.getElementById('teach');
  host.replaceChildren();
  if (freeLabMode) {
    const head = document.createElement('header');
    const crumb = document.createElement('p');
    crumb.className = 'crumb';
    crumb.textContent = t(lang, 'freeLab');
    const h = document.createElement('h2');
    h.textContent = t(lang, 'freeLabTitle');
    head.append(crumb, h);
    host.appendChild(head);
    const body = document.createElement('div');
    body.className = 'phase-body';
    body.append(paragraph(
      freeLabState.live ? t(lang, 'canvasLiveBody') : t(lang, 'freeLabBody'),
    ));
    freeLabState.match = detectAssembly(freeLabState.items);
    if (freeLabState.live) {
      const live = freeLabState.live;
      if (live.sim) body.append(canvasBench(live.sim, live));
      if (live.sim?.timed) {
        const play = document.createElement('button');
        play.type = 'button';
        play.className = 'ghost';
        play.textContent = live.playing ? t(lang, 'pause') : t(lang, 'play');
        play.addEventListener('click', () => {
          live.playing = !live.playing;
          if (live.clock >= (typeof live.sim.tMax === 'function' ? live.sim.tMax(live.params) : 4)) {
            live.clock = 0;
          }
          renderTeach();
        });
        body.appendChild(play);
      }
      const stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'primary';
      stop.textContent = t(lang, 'canvasStop');
      stop.addEventListener('click', () => stopCanvasExperiment());
      body.appendChild(stop);
    } else {
      if (freeLabState.match) {
        const run = document.createElement('button');
        run.type = 'button';
        run.className = 'primary';
        run.textContent = t(lang, 'canvasRun');
        run.addEventListener('click', () => { startCanvasExperiment(); });
        body.appendChild(run);
      }
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'ghost';
      clearBtn.textContent = t(lang, 'freeLabClear');
      clearBtn.addEventListener('click', () => {
        clearFreeLab(freeLabState);
        draw();
        renderTeach();
      });
      body.appendChild(clearBtn);
    }
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'ghost';
    exit.textContent = t(lang, 'freeLabExit');
    exit.addEventListener('click', () => exitFreeLab());
    body.appendChild(exit);
    host.append(body, sourcesBlock());
    return;
  }
  if (placementMode) {
    const current = row();
    const head = document.createElement('header');
    const crumb = document.createElement('p');
    crumb.className = 'crumb';
    crumb.textContent = `${tx(lang, current.volume)} · ${t(lang, 'placement')}`;
    const h = document.createElement('h2');
    h.textContent = tx(lang, current.lesson.title);
    head.append(crumb, h);
    host.appendChild(head);
    const body = document.createElement('div');
    body.className = 'phase-body';
    body.append(paragraph(
      guidedState?.complete ? t(lang, 'guidedReady') : t(lang, 'guidedHint'),
    ));
    if (guidedState) {
      const resetSetup = document.createElement('button');
      resetSetup.type = 'button';
      resetSetup.className = 'ghost';
      resetSetup.textContent = t(lang, 'guidedReset');
      resetSetup.addEventListener('click', () => {
        guidedState = resetGuidedState(guidedState);
        renderTeach();
        draw();
      });
      body.appendChild(resetSetup);
    }
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'primary';
    exit.textContent = t(lang, 'placementExit');
    exit.addEventListener('click', () => exitPlacement());
    body.appendChild(exit);
    host.append(body, sourcesBlock());
    return;
  }
  const current = row();
  const s = sim();
  const head = document.createElement('header');
  const crumb = document.createElement('p');
  crumb.className = 'crumb';
  crumb.textContent = `${tx(lang, current.volume)} · ${tx(lang, current.chapter.title)}`;
  const h = document.createElement('h2');
  h.textContent = tx(lang, current.lesson.title);
  head.append(crumb, h);
  host.appendChild(head);

  if (!s) {
    const box = document.createElement('div');
    box.className = 'queued';
    const ht = document.createElement('h3');
    const p = document.createElement('p');
    if (current.lesson.status === 'ready' && current.lesson.sim) {
      if (loadingSim === current.lesson.sim) {
        ht.textContent = t(lang, 'simLoading');
        p.textContent = t(lang, 'simLoadingBody');
      } else {
        ht.textContent = t(lang, 'simLoadFail');
        p.textContent = lang === 'zh'
          ? `已重试一次仍打不开「${current.lesson.sim}」。关掉标签再进站，或在地址后加 ?dev 查看错误。`
          : `Retried once and still could not open “${current.lesson.sim}”. Close the tab and reopen, or add ?dev to see the error.`;
      }
      box.append(ht, p);
    } else {
      ht.textContent = t(lang, 'queuedTitle');
      p.textContent = t(lang, 'queuedBody');
      const intent = document.createElement('p');
      intent.textContent = tx(lang, current.lesson.intent);
      box.append(ht, p, intent);
    }
    host.append(box, sourcesBlock());
    return;
  }

  // Theory and Experiment stay parallel: track toggle, then theory phases or lab text.
  const tracks = document.createElement('div');
  tracks.className = 'tracks';
  tracks.setAttribute('role', 'tablist');
  tracks.setAttribute('aria-label', lang === 'zh' ? '理论与实验' : 'Theory and experiment');
  TRACKS.forEach((id) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', track === id ? 'true' : 'false');
    btn.textContent = t(lang, id === 'theory' ? 'trackTheory' : 'trackExperiment');
    if (track === id) btn.className = 'on';
    btn.addEventListener('click', () => {
      const prev = phase;
      track = id;
      placementMode = false;
      if (id === 'theory') {
        experimentExpand = false;
        clearWrongLeavingDebug(prev, phase, ui);
      } else clearWrongLeavingDebug(prev, 'introduce', ui);
      writeHash();
      renderTeach();
      draw();
    });
    tracks.appendChild(btn);
  });
  if (track === 'experiment') {
    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'experiment-expand';
    expandBtn.setAttribute('aria-pressed', experimentExpand ? 'true' : 'false');
    expandBtn.textContent = t(lang, experimentExpand ? 'experimentCollapse' : 'experimentExpand');
    expandBtn.addEventListener('click', () => {
      experimentExpand = !experimentExpand;
      syncExperimentExpand();
      renderTeach();
    });
    tracks.appendChild(expandBtn);
  }
  host.appendChild(tracks);

  const body = document.createElement('div');
  body.className = 'phase-body';
  const goPhase = (id) => {
    const prev = phase;
    track = 'theory';
    phase = id;
    placementMode = false;
    experimentExpand = false;
    clearWrongLeavingDebug(prev, id, ui);
    writeHash();
    renderTeach();
    draw();
  };

  if (track === 'experiment') {
    if (current.lesson.procedure) body.append(procedureBlock(current.lesson.procedure, current.lesson.sim));
    else body.append(paragraph(t(lang, 'experimentEmpty')));
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ghost';
    back.textContent = t(lang, 'trackTheory');
    back.addEventListener('click', () => goPhase(phase || 'introduce'));
    body.appendChild(back);
    host.append(body, sourcesBlock());
    return;
  }

  const phases = document.createElement('div');
  phases.className = 'phases';
  phases.setAttribute('role', 'tablist');
  PHASES.forEach((id, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', phase === id ? 'true' : 'false');
    btn.textContent = `${i + 1} ${t(lang, id)}`;
    if (phase === id) btn.className = 'on';
    btn.addEventListener('click', () => {
      const prev = phase;
      track = 'theory';
      phase = id;
      clearWrongLeavingDebug(prev, id, ui);
      writeHash();
      renderTeach();
      draw();
    });
    phases.appendChild(btn);
  });
  host.appendChild(phases);

  // Theory only: equation intro — lab steps live under Experiment.
  if (phase === 'introduce') {
    body.append(paragraph(tx(lang, current.lesson.intro)), primary(t(lang, 'toExplore'), () => goPhase('explore')));
  }
  if (phase === 'explore') {
    body.append(bench(s), transport(s), primary(t(lang, 'toCheck'), () => goPhase('check')));
  }
  if (phase === 'check') body.append(paragraph(lang === 'zh' ? '下面的问题按画面上这一组参数计算。要换一组数，先回到探究。' : 'These questions are computed from the setup on the stage. Go back to Explore to change it.'), checkBlock(s), primary(t(lang, 'toDebug'), () => goPhase('debug')));
  if (phase === 'debug') body.append(debugBlock(s), transport(s));
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'ghost';
  const phaseIdx = PHASES.indexOf(phase);
  if (phaseIdx > 0) {
    // 上一步：previous phase (Debug → Check clears ui.wrong via goPhase).
    back.textContent = t(lang, 'back');
    back.addEventListener('click', () => goPhase(PHASES[phaseIdx - 1]));
  } else {
    back.textContent = t(lang, 'reset');
    back.addEventListener('click', () => loadLesson(lessonId, phase));
  }
  body.appendChild(back);
  host.append(body, sourcesBlock());
}

function sourcesBlock() {
  const wrap = document.createElement('footer');
  wrap.className = 'sources';
  const h = document.createElement('h3');
  h.textContent = t(lang, 'about');
  const edition = document.createElement('p');
  edition.textContent = tx(lang, getBook(bookId).edition);
  const note = document.createElement('p');
  note.textContent = t(lang, 'sources');
  const lab = document.createElement('p');
  const a = document.createElement('a');
  a.href = 'https://otas0.github.io/immspfee/';
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = t(lang, 'labLink');
  lab.appendChild(a);
  const repo = document.createElement('p');
  repo.textContent = t(lang, 'labRepo');
  wrap.append(h, edition, note, lab, repo);
  return wrap;
}

function paragraph(text) {
  const p = document.createElement('p');
  p.className = 'intro';
  p.textContent = text;
  return p;
}
function procedureLines(part) {
  if (!part) return [];
  if (Array.isArray(part)) return part;
  if (Array.isArray(part[lang])) return part[lang];
  if (Array.isArray(part.zh)) return part.zh;
  if (Array.isArray(part.en)) return part.en;
  return [];
}
function procedureFigure(simId, sectionKey, index) {
  if (!simId) return null;
  const markup = labFigureSvg(simId, sectionKey, index, lang);
  if (!markup || !markup.includes('<svg')) return null;
  const fig = document.createElement('div');
  fig.className = 'procedure-fig';
  fig.setAttribute('role', 'img');
  fig.setAttribute('aria-label', lang === 'zh' ? '实验示意图' : 'Lab schematic');
  fig.innerHTML = markup;
  return fig;
}
function procedureSection(titleKey, lines, listTag, simId, sectionKey) {
  if (!lines.length) return null;
  const sec = document.createElement('section');
  sec.className = 'procedure-sec';
  const h = document.createElement('h4');
  h.textContent = t(lang, titleKey);
  const list = document.createElement(listTag);
  lines.forEach((line, i) => {
    const li = document.createElement('li');
    const copy = document.createElement('div');
    copy.className = 'procedure-line';
    copy.textContent = line;
    li.appendChild(copy);
    const fig = procedureFigure(simId, sectionKey, i);
    if (fig) li.appendChild(fig);
    list.appendChild(li);
  });
  sec.append(h, list);
  return sec;
}
function procedureBlock(proc, simId = null) {
  const wrap = document.createElement('div');
  wrap.className = 'procedure';
  const h = document.createElement('h3');
  h.textContent = t(lang, 'procedure');
  wrap.appendChild(h);
  // Textbook experiment layout: purpose (optional) → prepare → steps → conclude.
  if (proc && (proc.purpose || proc.prepare || proc.steps || proc.conclude)) {
    const purpose = procedureSection('procedurePurpose', procedureLines(proc.purpose), 'ul', simId, 'purpose');
    const prep = procedureSection('procedurePrepare', procedureLines(proc.prepare), 'ul', simId, 'prepare');
    const steps = procedureSection('procedureSteps', procedureLines(proc.steps), 'ol', simId, 'steps');
    const concl = procedureSection('procedureConclude', procedureLines(proc.conclude), 'ul', simId, 'conclude');
    if (purpose) wrap.appendChild(purpose);
    if (prep) wrap.appendChild(prep);
    if (steps) wrap.appendChild(steps);
    if (concl) wrap.appendChild(concl);
    return wrap;
  }
  const legacy = procedureLines(proc);
  const ol = document.createElement('ol');
  legacy.forEach((step, i) => {
    const li = document.createElement('li');
    const copy = document.createElement('div');
    copy.className = 'procedure-line';
    copy.textContent = step;
    li.appendChild(copy);
    const fig = procedureFigure(simId, 'steps', i);
    if (fig) li.appendChild(fig);
    ol.appendChild(li);
  });
  wrap.appendChild(ol);
  return wrap;
}
function primary(label, fn) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'primary';
  btn.textContent = label;
  btn.addEventListener('click', fn);
  return btn;
}

function canvasBench(s, live) {
  const wrap = document.createElement('div');
  wrap.className = 'bench';
  const h = document.createElement('h3');
  h.textContent = t(lang, 'params');
  wrap.appendChild(h);
  const setLive = (key, raw) => {
    const { params: next } = applySchemaParam(s, live.params, key, raw);
    live.params = next;
    draw();
  };
  for (const field of schemaOf(s)) {
    const rowEl = document.createElement('label');
    rowEl.className = 'field';
    const name = document.createElement('span');
    name.textContent = `${tx(lang, field.label)}${field.unit ? ` (${field.unit})` : ''}`;
    rowEl.appendChild(name);
    if (field.type === 'select') {
      const sel = document.createElement('select');
      for (const op of field.options) {
        const o = document.createElement('option');
        o.value = op.value;
        o.textContent = tx(lang, op);
        if (live.params[field.key] === op.value) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => setLive(field.key, sel.value));
      rowEl.appendChild(sel);
    } else if (field.type === 'toggle') {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!live.params[field.key];
      input.addEventListener('change', () => setLive(field.key, input.checked));
      rowEl.appendChild(input);
    } else {
      const line = document.createElement('span');
      line.className = 'slider';
      const range = document.createElement('input');
      range.type = 'range';
      range.min = String(field.min);
      range.max = String(field.max);
      range.step = String(field.step);
      range.value = String(live.params[field.key]);
      const num = document.createElement('input');
      num.type = 'number';
      num.min = String(field.min);
      num.max = String(field.max);
      num.step = String(field.step);
      num.value = String(live.params[field.key]);
      range.addEventListener('input', () => { num.value = range.value; setLive(field.key, range.value); });
      num.addEventListener('change', () => { range.value = num.value; setLive(field.key, num.value); });
      line.append(range, num);
      rowEl.appendChild(line);
    }
    wrap.appendChild(rowEl);
  }
  return wrap;
}

function bench(s) {
  const wrap = document.createElement('div');
  wrap.className = 'bench';
  wrap.id = 'bench';
  const h = document.createElement('h3');
  h.textContent = t(lang, 'params');
  wrap.appendChild(h);
  for (const field of schemaOf(s)) {
    wrap.appendChild(fieldRow(field));
  }
  return wrap;
}

function fieldRow(field) {
  const rowEl = document.createElement('label');
  rowEl.className = 'field';
  const name = document.createElement('span');
  name.textContent = `${tx(lang, field.label)}${field.unit ? ` (${field.unit})` : ''}`;
  rowEl.appendChild(name);
  if (field.type === 'select') {
    const sel = document.createElement('select');
    for (const op of field.options) {
      const o = document.createElement('option');
      o.value = op.value;
      o.textContent = tx(lang, op);
      if (params[field.key] === op.value) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => setParam(field.key, sel.value));
    rowEl.appendChild(sel);
  } else if (field.type === 'toggle') {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!params[field.key];
    input.addEventListener('change', () => setParam(field.key, input.checked));
    rowEl.appendChild(input);
  } else {
    const line = document.createElement('span');
    line.className = 'slider';
    const range = document.createElement('input');
    range.type = 'range';
    range.min = String(field.min);
    range.max = String(field.max);
    range.step = String(field.step);
    range.value = String(params[field.key]);
    range.dataset.key = field.key;
    const num = document.createElement('input');
    num.type = 'number';
    num.min = String(field.min);
    num.max = String(field.max);
    num.step = String(field.step);
    num.value = String(params[field.key]);
    num.dataset.key = field.key;
    const push = (raw) => setParam(field.key, raw);
    range.addEventListener('input', () => { num.value = range.value; push(range.value); });
    num.addEventListener('change', () => { range.value = num.value; push(num.value); });
    line.append(range, num);
    rowEl.appendChild(line);
  }
  return rowEl;
}

function syncBench() {
  const benchEl = document.getElementById('bench');
  if (!benchEl) return;
  benchEl.querySelectorAll('input[data-key]').forEach((input) => {
    const key = input.dataset.key;
    if (document.activeElement === input) return;
    input.value = String(params[key]);
  });
}

function transport(s) {
  const wrap = document.createElement('div');
  if (!s.timed) return wrap;
  wrap.className = 'transport';
  const play = document.createElement('button');
  play.type = 'button';
  play.textContent = playing ? t(lang, 'pause') : t(lang, 'play');
  play.addEventListener('click', () => {
    playing = !playing;
    if (clock >= tMax()) clock = 0;
    renderTeach();
  });
  const label = document.createElement('span');
  label.textContent = `${t(lang, 'time')} ${fmt(clock, 2)} s`;
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = String(tMax());
  range.step = '0.01';
  range.value = String(clock);
  range.addEventListener('input', () => {
    playing = false;
    clock = Number(range.value);
    draw();
    label.textContent = `${t(lang, 'time')} ${fmt(clock, 2)} s`;
  });
  wrap.append(play, range, label);
  return wrap;
}

function checkBlock(s) {
  const d = s.compute(params, clock);
  const questions = s.checks(d, params);
  const wrap = document.createElement('form');
  wrap.className = 'checks';
  wrap.addEventListener('submit', (ev) => {
    ev.preventDefault();
    marked = true;
    const good = [];
    questions.forEach((question) => {
      if (picks[question.id] === question.answer) good.push(question.id);
    });
    if (good.length === questions.length) savePassed(lessonId, good);
    renderTeach();
  });
  questions.forEach((question, qi) => {
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = `${qi + 1}. ${tx(lang, question)}`;
    field.appendChild(legend);
    question.options.forEach((op, i) => {
      const lab = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = question.id;
      input.value = String(i);
      input.checked = picks[question.id] === i;
      input.addEventListener('change', () => { picks[question.id] = i; marked = false; });
      lab.append(input, document.createTextNode(tx(lang, op)));
      if (marked && picks[question.id] === i) lab.className = i === question.answer ? 'hit' : 'miss';
      field.appendChild(lab);
    });
    wrap.appendChild(field);
  });
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'primary';
  submit.textContent = t(lang, 'submit');
  wrap.appendChild(submit);
  if (marked) {
    const note = document.createElement('p');
    const all = questions.every((question) => picks[question.id] === question.answer);
    note.textContent = all ? t(lang, 'passed') : t(lang, 'missed');
    wrap.appendChild(note);
  }
  return wrap;
}

function debugBlock(s) {
  const wrap = document.createElement('div');
  wrap.className = 'debug';
  const p = document.createElement('p');
  p.className = 'intro';
  p.textContent = tx(lang, s.debug);
  // Household debug always demonstrates the bp–bn battery short.
  if (s.id === 'circuit' && params.layout === 'household' && !ui.wrong) {
    ui.wrong = true;
  }
  const lab = document.createElement('label');
  lab.className = 'mistake';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = !!ui.wrong;
  input.addEventListener('change', () => { ui.wrong = input.checked; draw(); });
  lab.append(input, document.createTextNode(` ${lang === 'zh' ? s.debug.toggleZh : s.debug.toggleEn}`));
  wrap.append(p, lab);
  return wrap;
}

function pointerEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  return { type: ev.type === 'pointerdown' ? 'down' : ev.type === 'pointerup' ? 'up' : 'move', x: ev.clientX - rect.left, y: ev.clientY - rect.top };
}

canvas.addEventListener('wheel', (ev) => {
  if (!freeLabMode) return;
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  if (x >= 160) return;
  ev.preventDefault();
  const { h } = cssSize();
  if (freeLabScroll(freeLabState, ev.deltaY, h)) draw();
}, { passive: false });

function handleCanvasPointerResult(r) {
  if (!r) return;
  if (r.action === 'run') {
    startCanvasExperiment();
    return;
  }
  if (r.action === 'stop') {
    stopCanvasExperiment();
    return;
  }
  if (r.liveEv && freeLabState.live?.sim?.pointer) {
    const live = freeLabState.live;
    const d = typeof live.sim.computeForUi === 'function'
      ? live.sim.computeForUi(live.params, live.clock, live.ui)
      : live.sim.compute(live.params, live.clock);
    const patch = live.sim.pointer(r.liveEv, live.params, d, live.ui);
    if (patch) applyCanvasLivePatch(patch);
    else if (r.liveEv.type === 'up') {
      live.ui.drag = null;
      draw();
    } else draw();
    return;
  }
  if (r.changed) {
    draw();
    renderTeach();
  }
}

canvas.addEventListener('pointerdown', (ev) => {
  if (freeLabMode) {
    canvas.setPointerCapture(ev.pointerId);
    const { w, h } = cssSize();
    handleCanvasPointerResult(freeLabPointer(pointerEvent(ev), freeLabState, w, h));
    return;
  }
  if (inPlacementMode()) {
    canvas.setPointerCapture(ev.pointerId);
    const { w, h } = cssSize();
    const r = guidedPointer(pointerEvent(ev), guidedState, w, h);
    if (r.changed) {
      draw();
      if (guidedState.complete) renderTeach();
    }
    return;
  }
  if (phase === 'check') return;
  const s = sim();
  if (!s?.pointer) return;
  canvas.setPointerCapture(ev.pointerId);
  const patch = s.pointer(pointerEvent(ev), params, derived(), ui);
  if (patch) applyPointer(patch);
});
canvas.addEventListener('pointermove', (ev) => {
  if (freeLabMode) {
    if (!freeLabState.drag && !freeLabState.live?.ui?.drag) return;
    const { w, h } = cssSize();
    handleCanvasPointerResult(freeLabPointer(pointerEvent(ev), freeLabState, w, h));
    return;
  }
  if (inPlacementMode()) {
    if (!guidedState.drag) return;
    const { w, h } = cssSize();
    const r = guidedPointer(pointerEvent(ev), guidedState, w, h);
    if (r.changed) draw();
    return;
  }
  if (!ui.drag) return;
  const s = sim();
  const patch = s?.pointer?.(pointerEvent(ev), params, derived(), ui);
  if (patch) applyPointer(patch);
});
canvas.addEventListener('pointerup', (ev) => {
  if (freeLabMode) {
    const { w, h } = cssSize();
    handleCanvasPointerResult(freeLabPointer(pointerEvent(ev), freeLabState, w, h));
    return;
  }
  if (inPlacementMode()) {
    const wasIncomplete = !guidedState.complete;
    const { w, h } = cssSize();
    const r = guidedPointer(pointerEvent(ev), guidedState, w, h);
    if (r.changed) {
      draw();
      if (wasIncomplete && guidedState.complete) renderTeach();
    } else draw();
    return;
  }
  const s = sim();
  const patch = s?.pointer?.(pointerEvent(ev), params, derived(), ui);
  ui.drag = null;
  if (patch) applyPointer(patch);
  else draw();
});

document.getElementById('lang-en').addEventListener('click', () => { lang = 'en'; localStorage.setItem(LANG_KEY, lang); render(); });
document.getElementById('lang-zh').addEventListener('click', () => { lang = 'zh'; localStorage.setItem(LANG_KEY, lang); render(); });
document.getElementById('search').addEventListener('input', (ev) => { query = ev.target.value; renderTree(); });
window.addEventListener('resize', () => {
  if (experimentExpand) syncTopBarHeight();
  resize();
});
new ResizeObserver(() => resize()).observe(document.querySelector('.stage-wrap'));
window.addEventListener('hashchange', () => {
  parseHash();
  if (freeLabMode) {
    writeHash();
    render();
    return;
  }
  if (placementMode) {
    loadLesson(lessonId, 'setup');
    return;
  }
  loadLesson(lessonId, track === 'experiment' ? 'experiment' : phase);
});
window.addEventListener('keydown', (ev) => {
  if (freeLabMode && (ev.key === 'Backspace' || ev.key === 'Delete')) {
    if (deleteSelected(freeLabState)) {
      ev.preventDefault();
      draw();
      renderTeach();
    }
    return;
  }
  if (ev.key === 'Escape' && freeLabMode) {
    if (freeLabState.live) stopCanvasExperiment();
    else exitFreeLab();
    return;
  }
  if (ev.key === 'Escape' && placementMode) {
    exitPlacement();
    return;
  }
  if (ev.key !== 'Escape' || !experimentExpand) return;
  experimentExpand = false;
  syncExperimentExpand();
  renderTeach();
});

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0);
  if (freeLabMode && freeLabState.live?.playing && freeLabState.live.sim) {
    const live = freeLabState.live;
    const tmax = typeof live.sim.tMax === 'function' ? live.sim.tMax(live.params) : 4;
    live.clock = Math.min(tmax, live.clock + dt);
    if (live.clock >= tmax) live.playing = false;
    draw();
    if (!live.playing) renderTeach();
  } else if (playing) {
    clock = Math.min(tMax(), clock + dt);
    if (clock >= tMax()) playing = false;
    draw();
    const label = document.querySelector('.transport span');
    const range = document.querySelector('.transport input');
    if (label) label.textContent = `${t(lang, 'time')} ${fmt(clock, 2)} s`;
    if (range && document.activeElement !== range) range.value = String(clock);
    if (!playing) renderTeach();
  }
  lastFrame = now;
  requestAnimationFrame(tick);
}

parseHash();
if (!findLesson(bookId, lessonId)) {
  bookId = DEFAULT_ROUTE.bookId;
  lessonId = DEFAULT_ROUTE.lessonId;
  phase = DEFAULT_ROUTE.phase;
}
if (freeLabMode) {
  writeHash();
  render();
} else if (placementMode) {
  loadLesson(lessonId, 'setup');
} else {
  loadLesson(lessonId, track === 'experiment' ? 'experiment' : phase);
}
requestAnimationFrame(tick);

function showSwUpdate() {
  const bar = document.getElementById('sw-update');
  if (bar) bar.hidden = false;
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js?v=__BUILD__').then((reg) => {
      if (reg.waiting) showSwUpdate();
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) showSwUpdate();
        });
      });
    }).catch(() => {});
  });
  const reloadBtn = document.getElementById('sw-reload');
  if (reloadBtn) {
    reloadBtn.addEventListener('click', () => hardReloadFromUi());
  }
}

narrowMq.addEventListener('change', () => renderChrome());
// After first lesson settle — do not race the open getSim with a full-volume prefetch.
scheduleIdle(() => prefetchOpenVolume(), 2000);
