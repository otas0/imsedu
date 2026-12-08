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
  createFreeLabState,
  drawFreeLab,
  freeLabPointer,
  freeLabScroll,
  freeLabKey,
  clearFreeLab,
  stopCanvasLive,
  startCanvasLive,
  deleteSelected,
  undoFreeLab,
  redoFreeLab,
  duplicateSelected,
  persistFreeLab,
  restoreFreeLab,
  detectAssembly,
  inferScene,
  focusedReadout,
  selectionOf,
  setSelection,
  selectAllFreeLab,
  copySelection,
  pasteClipboard,
  alignSelection,
  moveSelectedTo,
  rotateSelected,
  setSelectedAngle,
} from './lab/free-lab.js?v=__BUILD__';
import { EQUIPMENT, hitEquipment, isRaySource } from './lab/equipment.js?v=__BUILD__';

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
/** Free-lab stage fills the viewport below the top bar while true. */
let canvasExpand = false;
/** Global free-lab canvas (`#/lab`); junior gear only. */
let freeLabMode = false;
let freeLabState = createFreeLabState();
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
    return;
  }
  freeLabMode = false;
  if (parts[0] && BOOKS.some((b) => b.id === parts[0])) bookId = parts[0];
  if (parts[1] && findLesson(bookId, parts[1])) lessonId = parts[1];
  // Legacy `#/…/setup` (old Place gear mode) → canvas.
  if (parts[2] === 'setup') {
    freeLabMode = true;
  } else if (parts[2] === 'experiment') {
    track = 'experiment';
  } else if (parts[2] && PHASES.includes(parts[2])) {
    track = 'theory';
    phase = parts[2];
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
    syncCanvasExpand();
    return;
  }
  canvasExpand = false;
  delete document.documentElement.dataset.freeLab;
  delete document.documentElement.dataset.placement;
  syncCanvasExpand();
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
  playing = false;
  ui.drag = null;
  if (!freeLabState.items.length) restoreFreeLab(freeLabState);
  writeHash();
  render();
}

function exitFreeLab() {
  freeLabMode = false;
  canvasExpand = false;
  syncCanvasExpand();
  stopCanvasLive(freeLabState);
  loadLesson(lessonId, track === 'experiment' ? 'experiment' : phase);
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

function syncCanvasExpand() {
  if (!freeLabMode) canvasExpand = false;
  if (canvasExpand) {
    syncTopBarHeight();
    document.documentElement.dataset.canvasExpand = '1';
  } else delete document.documentElement.dataset.canvasExpand;
}

const LOAD_TOAST_MS = 8000;

async function loadLesson(nextId, nextPhase) {
  const token = ++loadToken;
  freeLabMode = false;
  lessonId = nextId;
  if (nextPhase === 'setup') {
    // Old Place gear route retired → open free canvas instead.
    enterFreeLab();
    return;
  } else if (nextPhase === 'experiment') {
    track = 'experiment';
    phase = 'introduce';
  } else {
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
    drawFreeLab(ctx, w, h, freeLabState, lang);
    paintFreeLabReadouts();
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

  const scene = freeLabState.scene
    || inferScene(freeLabState.items, lang, freeLabState.probes);
  freeLabState.scene = scene;
  freeLabState.match = detectAssembly(freeLabState.items);

  if (scene) {
    const matchRow = document.createElement('div');
    const mk = document.createElement('span');
    mk.textContent = t(lang, 'freeLabMatch');
    const mv = document.createElement('strong');
    if (scene.kind === 'mixed' && scene.scenes?.length) {
      const g = scene.scenes[Math.max(0, Math.min(scene.scenes.length - 1, freeLabState.focusIdx || 0))];
      mv.textContent = `${lang === 'zh' ? g.title.zh : g.title.en} (${(freeLabState.focusIdx || 0) + 1}/${scene.scenes.length})`;
    } else {
      mv.textContent = lang === 'zh' ? scene.title.zh : scene.title.en;
    }
    matchRow.append(mk, mv);
    host.appendChild(matchRow);
    for (const item of focusedReadout(scene, freeLabState.focusIdx || 0)) {
      const r = document.createElement('div');
      const rk = document.createElement('span');
      rk.textContent = tx(lang, item);
      const rv = document.createElement('strong');
      rv.textContent = item.value;
      r.append(rk, rv);
      host.appendChild(r);
    }
  } else if (freeLabState.match) {
    const matchRow = document.createElement('div');
    const mk = document.createElement('span');
    mk.textContent = t(lang, 'freeLabMatch');
    const mv = document.createElement('strong');
    mv.textContent = lang === 'zh' ? freeLabState.match.title.zh : freeLabState.match.title.en;
    matchRow.append(mk, mv);
    host.appendChild(matchRow);
  }

  const selIds = selectionOf(freeLabState);
  if (selIds.length) {
    const selRow = document.createElement('div');
    const sk = document.createElement('span');
    sk.textContent = t(lang, 'canvasSelected');
    const sv = document.createElement('strong');
    if (selIds.length === 1) {
      const sel = freeLabState.items.find((it) => it.id === selIds[0]);
      const def = sel && EQUIPMENT[sel.equip];
      sv.textContent = sel
        ? `${def ? def.label(lang) : sel.equip} (${Math.round(sel.x)}, ${Math.round(sel.y)})`
        : '—';
    } else {
      sv.textContent = String(selIds.length);
    }
    selRow.append(sk, sv);
    host.appendChild(selRow);
  }
}

function startCanvasExperiment() {
  // Stay on #/lab: toggle construction rays on the placed gear (never open a lesson).
  if (!freeLabState.scene && !detectAssembly(freeLabState.items)) return;
  startCanvasLive(freeLabState);
  renderTeach();
  draw();
}

function stopCanvasExperiment() {
  stopCanvasLive(freeLabState);
  renderTeach();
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
  if (placeBtn) placeBtn.remove();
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
  const stalePlace = document.getElementById('placement');
  if (stalePlace) stalePlace.remove();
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
    langHost.prepend(freeBtn);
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
    freeLabState.scene = inferScene(freeLabState.items, lang, freeLabState.probes);
    freeLabState.match = detectAssembly(freeLabState.items);
    body.append(paragraph(
      freeLabState.scene ? t(lang, 'canvasLiveBody') : t(lang, 'freeLabBody'),
    ));
    const selIds = selectionOf(freeLabState);
    if (selIds.length === 1) {
      const sel = freeLabState.items.find((it) => it.id === selIds[0]);
      if (sel) {
        const insp = document.createElement('div');
        insp.className = 'schema';
        const def = EQUIPMENT[sel.equip];
        const title = document.createElement('p');
        title.className = 'crumb';
        title.textContent = def ? def.label(lang) : sel.equip;
        insp.appendChild(title);
        for (const axis of ['x', 'y']) {
          const lab = document.createElement('label');
          lab.textContent = axis.toUpperCase();
          const input = document.createElement('input');
          input.type = 'number';
          input.step = '1';
          input.value = String(Math.round(sel[axis]));
          input.addEventListener('change', () => {
            const n = Number(input.value);
            if (!Number.isFinite(n)) return;
            const nx = axis === 'x' ? n : sel.x;
            const ny = axis === 'y' ? n : sel.y;
            if (moveSelectedTo(freeLabState, sel.id, nx, ny)) {
              persistFreeLab(freeLabState);
              draw();
              renderTeach();
            }
          });
          lab.appendChild(input);
          insp.appendChild(lab);
        }
        if (isRaySource(sel.equip)) {
          const lab = document.createElement('label');
          lab.textContent = t(lang, 'canvasAngle');
          const input = document.createElement('input');
          input.type = 'number';
          input.step = '1';
          input.value = String(Math.round(sel.props?.angle || 0));
          input.addEventListener('change', () => {
            if (setSelectedAngle(freeLabState, Number(input.value))) {
              persistFreeLab(freeLabState);
              draw();
              renderTeach();
            }
          });
          lab.appendChild(input);
          insp.appendChild(lab);
          const rotRow = document.createElement('div');
          rotRow.className = 'tracks';
          for (const [delta, label] of [[-15, '−15°'], [15, '+15°']]) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ghost';
            btn.textContent = label;
            btn.addEventListener('click', () => {
              if (rotateSelected(freeLabState, delta)) {
                persistFreeLab(freeLabState);
                draw();
                renderTeach();
              }
            });
            rotRow.appendChild(btn);
          }
          insp.appendChild(rotRow);
        }
        body.appendChild(insp);
      }
    }
    if (selIds.length) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'primary';
      del.textContent = t(lang, 'canvasDelete');
      del.addEventListener('click', () => {
        if (deleteSelected(freeLabState)) {
          persistFreeLab(freeLabState);
          draw();
          renderTeach();
        }
      });
      body.appendChild(del);
      const dup = document.createElement('button');
      dup.type = 'button';
      dup.className = 'ghost';
      dup.textContent = t(lang, 'canvasDuplicate');
      dup.addEventListener('click', () => {
        if (duplicateSelected(freeLabState)) {
          persistFreeLab(freeLabState);
          draw();
          renderTeach();
        }
      });
      body.appendChild(dup);
    }
    if (selIds.length >= 2) {
      const alignRow = document.createElement('div');
      alignRow.className = 'tracks';
      const modes = [
        ['left', 'canvasAlignLeft'],
        ['center', 'canvasAlignCenter'],
        ['right', 'canvasAlignRight'],
        ['top', 'canvasAlignTop'],
        ['middle', 'canvasAlignMiddle'],
        ['bottom', 'canvasAlignBottom'],
        ['hdist', 'canvasDistH'],
        ['vdist', 'canvasDistV'],
      ];
      for (const [mode, key] of modes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ghost';
        btn.textContent = t(lang, key);
        btn.addEventListener('click', () => {
          if (alignSelection(freeLabState, mode)) {
            persistFreeLab(freeLabState);
            draw();
            renderTeach();
          }
        });
        alignRow.appendChild(btn);
      }
      body.appendChild(alignRow);
    }
    if (freeLabState.scene || freeLabState.match) {
      const run = document.createElement('button');
      run.type = 'button';
      run.className = freeLabState.live ? 'ghost' : 'primary';
      run.textContent = freeLabState.live ? t(lang, 'canvasStop') : t(lang, 'canvasRun');
      run.addEventListener('click', () => {
        if (freeLabState.live) stopCanvasExperiment();
        else startCanvasExperiment();
      });
      body.appendChild(run);
    }
    if (freeLabState.history?.length) {
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'ghost';
      undo.textContent = t(lang, 'canvasUndo');
      undo.addEventListener('click', () => {
        if (undoFreeLab(freeLabState)) {
          persistFreeLab(freeLabState);
          draw();
          renderTeach();
        }
      });
      body.appendChild(undo);
    }
    if (freeLabState.redo?.length) {
      const redo = document.createElement('button');
      redo.type = 'button';
      redo.className = 'ghost';
      redo.textContent = t(lang, 'canvasRedo');
      redo.addEventListener('click', () => {
        if (redoFreeLab(freeLabState)) {
          persistFreeLab(freeLabState);
          draw();
          renderTeach();
        }
      });
      body.appendChild(redo);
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
    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'ghost canvas-expand';
    expandBtn.setAttribute('aria-pressed', canvasExpand ? 'true' : 'false');
    expandBtn.textContent = t(lang, canvasExpand ? 'canvasCollapse' : 'canvasExpand');
    expandBtn.addEventListener('click', () => {
      canvasExpand = !canvasExpand;
      syncCanvasExpand();
      requestAnimationFrame(() => { draw(); renderTeach(); });
    });
    body.appendChild(expandBtn);
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'ghost';
    exit.textContent = t(lang, 'freeLabExit');
    exit.addEventListener('click', () => exitFreeLab());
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
  return {
    type: ev.type === 'pointerdown' ? 'down' : ev.type === 'pointerup' ? 'up' : 'move',
    x: ev.clientX - rect.left,
    y: ev.clientY - rect.top,
    shiftKey: !!ev.shiftKey,
    altKey: !!ev.altKey,
    metaKey: !!ev.metaKey,
    ctrlKey: !!ev.ctrlKey,
  };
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

canvas.addEventListener('contextmenu', (ev) => {
  if (!freeLabMode) return;
  ev.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  if (x < 160) return;
  // Hit-test topmost gear; select if needed, then offer delete / duplicate / copy.
  let hit = null;
  for (let i = freeLabState.items.length - 1; i >= 0; i -= 1) {
    const it = freeLabState.items[i];
    if (hitEquipment(it.equip, it.x, it.y, x, y)) {
      hit = it;
      break;
    }
  }
  if (hit && !selectionOf(freeLabState).includes(hit.id)) setSelection(freeLabState, [hit.id]);
  const menu = document.createElement('div');
  menu.className = 'canvas-menu';
  menu.style.cssText = `position:fixed;left:${ev.clientX}px;top:${ev.clientY}px;z-index:40;background:#fffdf8;border:1px solid #1c1c1c;padding:4px;display:flex;flex-direction:column;gap:2px;min-width:140px;box-shadow:0 4px 16px rgba(0,0,0,0.12)`;
  const add = (label, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'text-align:left;border:0;background:transparent;padding:6px 10px;cursor:pointer;font:inherit';
    b.addEventListener('click', () => {
      menu.remove();
      fn();
    });
    menu.appendChild(b);
  };
  if (selectionOf(freeLabState).length) {
    add(t(lang, 'canvasDuplicate'), () => {
      if (duplicateSelected(freeLabState)) { persistFreeLab(freeLabState); draw(); renderTeach(); }
    });
    add(t(lang, 'canvasCopy'), () => { copySelection(freeLabState); });
    add(t(lang, 'canvasDelete'), () => {
      if (deleteSelected(freeLabState)) { persistFreeLab(freeLabState); draw(); renderTeach(); }
    });
    const raySel = selectionOf(freeLabState)
      .map((id) => freeLabState.items.find((e) => e.id === id))
      .some((it) => it && isRaySource(it.equip));
    if (raySel) {
      add(`${t(lang, 'canvasRotate')} −15°`, () => {
        if (rotateSelected(freeLabState, -15)) { persistFreeLab(freeLabState); draw(); renderTeach(); }
      });
      add(`${t(lang, 'canvasRotate')} +15°`, () => {
        if (rotateSelected(freeLabState, 15)) { persistFreeLab(freeLabState); draw(); renderTeach(); }
      });
    }
  }
  add(t(lang, 'canvasSelectAll'), () => {
    if (selectAllFreeLab(freeLabState)) { draw(); renderTeach(); }
  });
  if (freeLabState.clipboard?.length) {
    add(t(lang, 'canvasPaste'), () => {
      if (pasteClipboard(freeLabState)) { persistFreeLab(freeLabState); draw(); renderTeach(); }
    });
  }
  const snapLabel = freeLabState.snapOn === false ? t(lang, 'canvasSnapOn') : t(lang, 'canvasSnapOff');
  add(snapLabel, () => {
    freeLabState.snapOn = freeLabState.snapOn === false;
    draw();
    renderTeach();
  });
  const closer = () => { menu.remove(); window.removeEventListener('pointerdown', closer, true); };
  window.addEventListener('pointerdown', closer, true);
  document.body.appendChild(menu);
});

function handleCanvasPointerResult(r) {
  if (!r) return;
  if (r.action === 'delete') {
    deleteSelected(freeLabState);
    draw();
    renderTeach();
    return;
  }
  if (r.action === 'run') {
    startCanvasExperiment();
    return;
  }
  if (r.action === 'stop') {
    stopCanvasExperiment();
    return;
  }
  if (r.changed) {
    persistFreeLab(freeLabState);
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
  if (phase === 'check') return;
  const s = sim();
  if (!s?.pointer) return;
  canvas.setPointerCapture(ev.pointerId);
  const patch = s.pointer(pointerEvent(ev), params, derived(), ui);
  if (patch) applyPointer(patch);
});
canvas.addEventListener('pointermove', (ev) => {
  if (freeLabMode) {
    if (!freeLabState.drag) return;
    const { w, h } = cssSize();
    handleCanvasPointerResult(freeLabPointer(pointerEvent(ev), freeLabState, w, h));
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
  if (experimentExpand || canvasExpand) syncTopBarHeight();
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
  loadLesson(lessonId, track === 'experiment' ? 'experiment' : phase);
});
window.addEventListener('keydown', (ev) => {
  if (freeLabMode) {
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (ev.key === 'Backspace' || ev.key === 'Delete') {
      if (deleteSelected(freeLabState)) {
        ev.preventDefault();
        persistFreeLab(freeLabState);
        draw();
        renderTeach();
      }
      return;
    }
    const keyRes = freeLabKey(ev, freeLabState);
    if (keyRes.consumed) {
      ev.preventDefault();
      if (keyRes.changed) {
        persistFreeLab(freeLabState);
        draw();
        renderTeach();
      }
      return;
    }
    if (ev.key === 'Escape') {
      if (canvasExpand) {
        canvasExpand = false;
        syncCanvasExpand();
        draw();
        renderTeach();
        return;
      }
      if (freeLabState.live) stopCanvasExperiment();
      else exitFreeLab();
      return;
    }
  }
  if (ev.key !== 'Escape' || !experimentExpand) return;
  experimentExpand = false;
  syncExperimentExpand();
  renderTeach();
});

function tick(now) {
  if (playing) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0);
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
