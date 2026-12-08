/**
 * Junior equipment canvas: place gear on the bench; matching optics/mechanics
 * scenes draw equation-backed overlays (virtual images, etc.) in place — never
 * navigate away to a lesson. GeoGebra-style: select, drag, delete, edit freely.
 */

import {
  EQUIPMENT, EQUIPMENT_GROUPS, equipmentByGroup, drawEquipment, hitEquipment,
  equipHalfExtents, equipTerminals, BENCH, INK, MUTED, SEC, PAPER,
} from './equipment.js?v=__BUILD__';
import {
  detectAssembly,
  inferScene,
  inferScenes,
  drawSceneOverlay,
  hitAimProbe,
  sceneIndexForItem,
  focusedReadout,
  placementSeatHints,
  scenePlacementOk,
} from './canvas-scenes.js?v=__BUILD__';

export {
  detectAssembly, inferScene, inferScenes, drawSceneOverlay, hitAimProbe,
  sceneIndexForItem, focusedReadout, placementSeatHints, scenePlacementOk,
};

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

let _uid = 1;
function uid() {
  return `e${_uid++}`;
}

/** Selection outline (GeoGebra-like accent). */
export const SELECT = '#2d70b3';

const STORE_KEY = 'imsedu-edu-canvas-v1';
/** Fallback when localStorage is missing (Node tests / private mode). */
const _memStore = Object.create(null);

function canvasStore() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch { /* private mode */ }
  return {
    getItem: (k) => (_memStore[k] ?? null),
    setItem: (k, v) => { _memStore[k] = String(v); },
    removeItem: (k) => { delete _memStore[k]; },
  };
}

export function createFreeLabState() {
  return {
    /** @type {{ id: string, equip: string, x: number, y: number, props?: object }[]} */
    items: [],
    drag: null,
    group: 'optics',
    scroll: 0,
    match: null,
    /** Inferred on-canvas scene (always computed). */
    scene: null,
    /** Primary selection (last picked); kept in sync with selectedIds. */
    selectedId: null,
    /** @type {string[]} Multi-select set (GeoGebra-style). */
    selectedIds: [],
    /** Emphasize labels / construction marks on the active scene. */
    live: false,
    runBtn: null,
    /** Hit target for on-halo delete (×). */
    deleteBtn: null,
    /** Synthetic aim probe for lone mirror / glass (reflection & refraction). */
    probes: null,
    /** Alignment guides while dragging. */
    guides: null,
    /** Focused mixed-scene group index. */
    focusIdx: 0,
    /** Clickable group chips in the status bar. */
    groupBtns: null,
    /** Undo / redo stacks of bench snapshots. */
    history: [],
    redo: [],
    /** Toolbar double-click tracking. */
    lastToolbarTap: null,
    /** Fingerprint of last auto-live assembly (avoid fighting 收起). */
    autoLiveFp: null,
    /** User explicitly hid theory labels. */
    liveUserOff: false,
    /** Join / acceptance markers while dragging. */
    joins: null,
    /** Partial-recipe seat hints. */
    seatHints: null,
    /** Rubber-band marquee while dragging empty stage. */
    marquee: null,
    /** Soft snap to grid/peers (tool chrome toggle). */
    snapOn: true,
    /** Last pointer in stage coords (tool chrome). */
    cursor: null,
    /** In-memory clipboard for ⌘C / ⌘V (not persisted). */
    clipboard: null,
  };
}

/** @returns {string[]} */
export function selectionOf(state) {
  const alive = (ids) => (ids || []).filter((id) => id && state.items.some((it) => it.id === id));
  if (Array.isArray(state.selectedIds) && state.selectedIds.length) {
    const keep = alive(state.selectedIds);
    if (keep.length) return keep;
  }
  if (state.selectedId && state.items.some((it) => it.id === state.selectedId)) {
    return [state.selectedId];
  }
  return [];
}

export function setSelection(state, ids) {
  const uniq = [];
  const seen = new Set();
  for (const id of ids || []) {
    if (!id || seen.has(id)) continue;
    if (!state.items.some((it) => it.id === id)) continue;
    seen.add(id);
    uniq.push(id);
  }
  state.selectedIds = uniq;
  state.selectedId = uniq.length ? uniq[uniq.length - 1] : null;
}

function cloneItems(items) {
  return items.map((it) => ({
    id: it.id,
    equip: it.equip,
    x: it.x,
    y: it.y,
    props: it.props ? { ...it.props } : undefined,
  }));
}

function snapshotOf(state) {
  return {
    items: cloneItems(state.items),
    selectedId: state.selectedId,
    selectedIds: selectionOf(state),
    probes: state.probes ? JSON.parse(JSON.stringify(state.probes)) : null,
    focusIdx: state.focusIdx || 0,
  };
}

function applySnapshot(state, snap) {
  state.items = cloneItems(snap.items);
  setSelection(state, snap.selectedIds || (snap.selectedId ? [snap.selectedId] : []));
  state.probes = snap.probes;
  state.focusIdx = snap.focusIdx || 0;
  state.drag = null;
  state.guides = null;
  state.marquee = null;
  state.joins = null;
}

function pushHistory(state) {
  if (!state.history) state.history = [];
  state.history.push(snapshotOf(state));
  if (state.history.length > 40) state.history.shift();
  state.redo = [];
}

export function undoFreeLab(state) {
  if (!state.history?.length) return false;
  if (!state.redo) state.redo = [];
  state.redo.push(snapshotOf(state));
  applySnapshot(state, state.history.pop());
  return true;
}

export function redoFreeLab(state) {
  if (!state.redo?.length) return false;
  if (!state.history) state.history = [];
  state.history.push(snapshotOf(state));
  if (state.history.length > 40) state.history.shift();
  applySnapshot(state, state.redo.pop());
  return true;
}

export function persistFreeLab(state) {
  try {
    canvasStore().setItem(STORE_KEY, JSON.stringify({
      items: cloneItems(state.items),
      probes: state.probes,
      focusIdx: state.focusIdx || 0,
      live: !!state.live,
      group: state.group,
    }));
  } catch { /* quota / private mode */ }
}

export function restoreFreeLab(state) {
  try {
    const raw = canvasStore().getItem(STORE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!Array.isArray(data.items)) return false;
    state.items = cloneItems(data.items);
    state.probes = data.probes || null;
    state.focusIdx = data.focusIdx || 0;
    state.live = !!data.live;
    if (data.group !== undefined) state.group = data.group;
    setSelection(state, []);
    state.history = [];
    state.redo = [];
    return true;
  } catch {
    return false;
  }
}

export function placeEquipAt(state, equip, x, y, stage) {
  pushHistory(state);
  const id = uid();
  const placed = { id, equip, x, y };
  if (equip === 'switch') placed.props = { closed: true };
  if (equip === 'stopwatch') placed.props = { t: 0 };
  if (equip === 'laserPen' || equip === 'parallelSource' || equip === 'pointSource') {
    placed.props = { angle: 0 };
  }
  state.items.push(placed);
  snapItem(state, placed, stage);
  clampItem(placed, stage?.w || state.stageW, stage?.h || state.stageH);
  state.guides = null;
  setSelection(state, [id]);
  state.probes = null;
  return id;
}

/** Recipe-aware spawn for double-click tray drops (avoids stacking at one point). */
export function smartSpawnPoint(state, equip, w, h) {
  const stage = canvasStageRect(w, h);
  const cx = stage.x0 + stage.sw * 0.5;
  const cy = stage.y0 + stage.sh * 0.48;
  const recipes = {
    opticalRail: { x: cx, y: stage.y0 + stage.sh * 0.70 },
    candle: { x: stage.x0 + stage.sw * 0.28, y: cy },
    laserPen: { x: stage.x0 + stage.sw * 0.24, y: cy },
    parallelSource: { x: stage.x0 + stage.sw * 0.22, y: cy },
    pointSource: { x: stage.x0 + stage.sw * 0.26, y: cy },
    convexLens: { x: cx, y: cy },
    concaveLens: { x: cx, y: cy },
    screen: { x: stage.x0 + stage.sw * 0.72, y: cy },
    planeMirror: { x: cx, y: cy },
    glassPlate: { x: cx, y: cy },
    pinholeCard: { x: cx, y: cy },
    cell: { x: stage.x0 + stage.sw * 0.26, y: cy },
    switch: { x: stage.x0 + stage.sw * 0.40, y: cy },
    lamp: { x: stage.x0 + stage.sw * 0.54, y: cy },
    ammeter: { x: stage.x0 + stage.sw * 0.68, y: cy },
    voltmeter: { x: stage.x0 + stage.sw * 0.54, y: cy - 48 },
    resistor: { x: stage.x0 + stage.sw * 0.40, y: cy + 40 },
    rheostat: { x: stage.x0 + stage.sw * 0.40, y: cy + 40 },
    wire: { x: stage.x0 + stage.sw * 0.40, y: cy + 56 },
    beaker: { x: cx - 30, y: cy },
    thermometer: { x: cx + 10, y: cy - 10 },
    cylinder: { x: cx + 40, y: cy },
    overflowCan: { x: cx - 20, y: cy },
    lever: { x: cx, y: cy + 20 },
    weight: { x: cx - 40, y: cy - 10 },
    block: { x: cx - 36, y: cy - 8 },
    springScale: { x: cx, y: cy - 20 },
    pulley: { x: cx, y: cy - 30 },
    surface: { x: cx, y: cy + 36 },
    ruler: { x: cx, y: cy + 50 },
    barMagnet: { x: cx, y: cy },
    balance: { x: cx, y: cy },
    stopwatch: { x: stage.x0 + stage.sw * 0.82, y: stage.y0 + 40 },
  };
  let { x, y } = recipes[equip] || { x: cx, y: cy };
  // Fan out when the preferred seat is occupied.
  const occupied = (px, py) => state.items.some((it) => Math.hypot(it.x - px, it.y - py) < 30);
  for (let tries = 0; tries < 14 && occupied(x, y); tries += 1) {
    x += 26 + (tries % 3) * 4;
    y += (tries % 2 === 0 ? 14 : -10);
  }
  return { x, y };
}

export function cycleFocus(state, dir = 1) {
  const n = state.scene?.kind === 'mixed' ? state.scene.scenes?.length || 0 : 0;
  if (n < 2) return false;
  state.focusIdx = ((state.focusIdx || 0) + dir + n) % n;
  return true;
}

export function duplicateSelected(state) {
  const ids = selectionOf(state);
  if (!ids.length) return false;
  const drafts = [];
  for (const sid of ids) {
    const it = state.items.find((e) => e.id === sid);
    if (!it) continue;
    drafts.push({
      equip: it.equip,
      x: it.x + 28,
      y: it.y + 18,
      props: it.props ? { ...it.props } : undefined,
    });
  }
  if (!drafts.length) return false;
  pushHistory(state);
  const created = [];
  for (const d of drafts) {
    const id = uid();
    const copy = { id, ...d };
    state.items.push(copy);
    snapItem(state, copy, { w: state.stageW, h: state.stageH });
    clampItem(copy, state.stageW, state.stageH);
    created.push(id);
  }
  state.guides = null;
  setSelection(state, created);
  return true;
}

export function nudgeSelected(state, dx, dy, opts = {}) {
  const ids = selectionOf(state);
  if (!ids.length) return false;
  if (!state.drag) pushHistory(state);
  const skipSnap = !!opts.skipSnap || state.snapOn === false;
  for (const sid of ids) {
    const it = state.items.find((e) => e.id === sid);
    if (!it) continue;
    it.x += dx;
    it.y += dy;
    if (!skipSnap) snapItem(state, it, { w: state.stageW, h: state.stageH });
    else clampItem(it, state.stageW, state.stageH);
  }
  state.guides = null;
  return true;
}

export function selectAllFreeLab(state) {
  if (!state.items.length) return false;
  setSelection(state, state.items.map((it) => it.id));
  return true;
}

export function copySelection(state) {
  const ids = selectionOf(state);
  if (!ids.length) return false;
  state.clipboard = ids.map((sid) => {
    const it = state.items.find((e) => e.id === sid);
    return it
      ? { equip: it.equip, x: it.x, y: it.y, props: it.props ? { ...it.props } : undefined }
      : null;
  }).filter(Boolean);
  return state.clipboard.length > 0;
}

export function pasteClipboard(state) {
  if (!state.clipboard?.length) return false;
  pushHistory(state);
  const created = [];
  for (const raw of state.clipboard) {
    const id = uid();
    const copy = {
      id,
      equip: raw.equip,
      x: raw.x + 28,
      y: raw.y + 18,
      props: raw.props ? { ...raw.props } : undefined,
    };
    state.items.push(copy);
    snapItem(state, copy, { w: state.stageW, h: state.stageH });
    clampItem(copy, state.stageW, state.stageH);
    created.push(id);
  }
  // Shift clipboard so repeated paste fans out.
  state.clipboard = state.clipboard.map((c) => ({ ...c, x: c.x + 28, y: c.y + 18, props: c.props ? { ...c.props } : undefined }));
  setSelection(state, created);
  state.guides = null;
  return true;
}

/**
 * Align selected gear. Modes: left|right|center|top|bottom|middle|hdist|vdist
 */
export function alignSelection(state, mode) {
  const ids = selectionOf(state);
  if (ids.length < 2) return false;
  const pts = ids.map((id) => state.items.find((e) => e.id === id)).filter(Boolean);
  if (pts.length < 2) return false;
  pushHistory(state);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  if (mode === 'left') pts.forEach((p) => { p.x = minX; });
  else if (mode === 'right') pts.forEach((p) => { p.x = maxX; });
  else if (mode === 'center') pts.forEach((p) => { p.x = midX; });
  else if (mode === 'top') pts.forEach((p) => { p.y = minY; });
  else if (mode === 'bottom') pts.forEach((p) => { p.y = maxY; });
  else if (mode === 'middle') pts.forEach((p) => { p.y = midY; });
  else if (mode === 'hdist') {
    const sorted = [...pts].sort((a, b) => a.x - b.x);
    const span = sorted[sorted.length - 1].x - sorted[0].x;
    sorted.forEach((p, i) => {
      p.x = sorted[0].x + (span * i) / (sorted.length - 1);
    });
  } else if (mode === 'vdist') {
    const sorted = [...pts].sort((a, b) => a.y - b.y);
    const span = sorted[sorted.length - 1].y - sorted[0].y;
    sorted.forEach((p, i) => {
      p.y = sorted[0].y + (span * i) / (sorted.length - 1);
    });
  } else return false;
  for (const p of pts) clampItem(p, state.stageW, state.stageH);
  state.guides = null;
  return true;
}

export function moveSelectedTo(state, id, x, y) {
  const it = state.items.find((e) => e.id === id);
  if (!it) return false;
  pushHistory(state);
  it.x = x;
  it.y = y;
  if (state.snapOn !== false) snapItem(state, it, { w: state.stageW, h: state.stageH });
  clampItem(it, state.stageW, state.stageH);
  state.guides = null;
  return true;
}

/** Rotate ray sources (and any gear with props.angle) by delta degrees. */
export function rotateSelected(state, deltaDeg) {
  const ids = selectionOf(state);
  if (!ids.length) return false;
  const targets = ids
    .map((id) => state.items.find((e) => e.id === id))
    .filter((it) => it && (it.equip === 'laserPen' || it.equip === 'parallelSource' || it.equip === 'pointSource'));
  if (!targets.length) return false;
  pushHistory(state);
  for (const it of targets) {
    if (!it.props) it.props = { angle: 0 };
    const a = (Number(it.props.angle) || 0) + deltaDeg;
    it.props.angle = ((a % 360) + 360) % 360;
    if (it.props.angle > 180) it.props.angle -= 360;
  }
  return true;
}

export function setSelectedAngle(state, angleDeg) {
  const ids = selectionOf(state);
  if (ids.length !== 1) return false;
  const it = state.items.find((e) => e.id === ids[0]);
  if (!it || !(it.equip === 'laserPen' || it.equip === 'parallelSource' || it.equip === 'pointSource')) {
    return false;
  }
  pushHistory(state);
  if (!it.props) it.props = {};
  let a = Number(angleDeg);
  if (!Number.isFinite(a)) return false;
  a = ((a % 360) + 360) % 360;
  if (a > 180) a -= 360;
  it.props.angle = a;
  return true;
}

export function cycleItemSelection(state, dir = 1) {
  if (!state.items.length) return false;
  const ids = state.items.map((it) => it.id);
  const cur = selectionOf(state);
  let idx = cur.length === 1 ? ids.indexOf(cur[0]) : -1;
  idx = (idx + dir + ids.length) % ids.length;
  setSelection(state, [ids[idx]]);
  syncFocusFromSelection(state);
  return true;
}

function syncFocusFromSelection(state) {
  if (!state.selectedId || !state.scene) return;
  const idx = sceneIndexForItem(state.scene, state.selectedId);
  if (idx >= 0) state.focusIdx = idx;
}

const SNAP_PX = 10;
const RAIL_SLOT = 24;
const GRID = 12;

function clampItem(it, w, h) {
  if (!w || !h) return;
  const { hw, hh } = equipHalfExtents(it.equip);
  const stage = canvasStageRect(w, h);
  it.x = Math.max(stage.x0 + hw, Math.min(stage.x0 + stage.sw - hw, it.x));
  it.y = Math.max(stage.y0 + hh, Math.min(stage.y0 + stage.sh - hh, it.y));
}

function isOpticsEquip(equip) {
  const tags = EQUIPMENT[equip]?.tags || [];
  return tags.includes('optics') || tags.includes('lens') || tags.includes('mirror')
    || tags.includes('light') || tags.includes('object') || tags.includes('ray')
    || equip === 'candle' || equip === 'screen' || equip === 'pinholeCard';
}

function isCircuitEquip(equip) {
  const tags = EQUIPMENT[equip]?.tags || [];
  return tags.includes('circuit') || tags.includes('power') || tags.includes('meter');
}

/** Soft snap to peers / optical rail / terminals / light grid while dragging. */
function snapItem(state, it, stage) {
  const guides = [];
  const joins = [];
  let snappedY = false;
  let snappedX = false;
  const rail = state.items.find((e) => e.equip === 'opticalRail' && e.id !== it.id);
  const onOptics = isOpticsEquip(it.equip);
  if (rail && onOptics && Math.abs(it.y - rail.y) <= SNAP_PX + 8) {
    it.y = rail.y;
    snappedY = true;
    guides.push({ kind: 'h', y: rail.y });
    const railHw = equipHalfExtents('opticalRail').hw;
    const rel = it.x - rail.x;
    if (Math.abs(rel) <= railHw) {
      const slot = Math.round(rel / RAIL_SLOT) * RAIL_SLOT;
      if (Math.abs(rel - slot) <= SNAP_PX + 6) {
        it.x = rail.x + slot;
        snappedX = true;
        guides.push({ kind: 'v', x: it.x });
      }
    }
  } else if (rail && Math.abs(it.y - rail.y) <= SNAP_PX + 4) {
    it.y = rail.y;
    snappedY = true;
    guides.push({ kind: 'h', y: rail.y });
  }

  // Circuit terminal snap (nearest terminal pair within 18 px).
  if (isCircuitEquip(it.equip)) {
    const myTerms = equipTerminals(it.equip, it.x, it.y);
    let best = null;
    for (const other of state.items) {
      if (other.id === it.id) continue;
      if (!isCircuitEquip(other.equip)) continue;
      const ot = equipTerminals(other.equip, other.x, other.y);
      for (const a of myTerms) {
        for (const b of ot) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 18 && (!best || d < best.d)) {
            best = { d, dx: b.x - a.x, dy: b.y - a.y, x: b.x, y: b.y };
          }
        }
      }
    }
    if (best) {
      it.x += best.dx;
      it.y += best.dy;
      snappedX = true;
      snappedY = true;
      joins.push({ x: best.x, y: best.y });
      guides.push({ kind: 'h', y: it.y });
      guides.push({ kind: 'v', x: it.x });
    }
  }

  // Nearest-peer wins (avoids last-match jitter).
  let bestY = null;
  let bestYd = SNAP_PX + 1;
  let bestX = null;
  let bestXd = SNAP_PX + 1;
  for (const other of state.items) {
    if (other.id === it.id) continue;
    const dy = Math.abs(it.y - other.y);
    if (!snappedY && dy <= SNAP_PX && dy < bestYd) {
      bestYd = dy;
      bestY = other.y;
    }
    const dx = Math.abs(it.x - other.x);
    if (!snappedX && dx <= SNAP_PX && dx < bestXd) {
      bestXd = dx;
      bestX = other.x;
    }
  }
  if (bestY != null) {
    it.y = bestY;
    snappedY = true;
    guides.push({ kind: 'h', y: bestY });
  }
  if (bestX != null) {
    it.x = bestX;
    snappedX = true;
    guides.push({ kind: 'v', x: bestX });
  }

  // Soft grid align when snap is on and not already peer/rail locked.
  if (state.snapOn !== false) {
    if (!snappedX) {
      const gx = Math.round(it.x / GRID) * GRID;
      if (Math.abs(it.x - gx) <= 4) {
        it.x = gx;
        guides.push({ kind: 'v', x: gx });
      }
    }
    if (!snappedY) {
      const gy = Math.round(it.y / GRID) * GRID;
      if (Math.abs(it.y - gy) <= 4) {
        it.y = gy;
        guides.push({ kind: 'h', y: gy });
      }
    }
  }

  const w = stage?.w || state.stageW;
  const h = stage?.h || state.stageH;
  if (w && h) clampItem(it, w, h);
  state.guides = guides.length ? guides : null;
  state.joins = joins.length ? joins : null;
}

function assemblyFingerprint(state) {
  const kinds = state.scene?.kind === 'mixed'
    ? (state.scene.scenes || []).map((s) => s.kind).join('+')
    : (state.scene?.kind || '');
  const gear = state.items.map((it) => it.equip).slice().sort().join(',');
  return `${kinds}|${gear}|ok=${scenePlacementOk(state.scene) ? 1 : 0}`;
}

/** Auto-expand theory labels once placement is good (respects user 收起). */
function maybeAutoLive(state) {
  if (!state.scene) return;
  const ok = scenePlacementOk(state.scene);
  const fp = assemblyFingerprint(state);
  if (ok && state.autoLiveFp !== fp && !state.liveUserOff) {
    state.live = true;
    state.autoLiveFp = fp;
  }
  if (!ok && state.autoLiveFp && state.autoLiveFp.split('|')[0] !== fp.split('|')[0]) {
    // Assembly changed away from prior ready set — allow a future auto-live.
    state.autoLiveFp = null;
  }
}

function prioritizeReadout(rows) {
  if (!rows?.length) return [];
  const placeRe = /Align|对齐|Rail|光具座|Hang|悬挂|Screen|光屏|Switch|开关|Probe|探头|Path|通路/;
  const lawRe = /Law|定律|θ|I\b|F₁|F =|u\b|v\b|Snell|斯涅尔|d′|像距/;
  const place = [];
  const law = [];
  const rest = [];
  for (const row of rows) {
    const blob = `${row.en}${row.zh}${row.value}`;
    if (placeRe.test(blob)) place.push(row);
    else if (lawRe.test(blob)) law.push(row);
    else rest.push(row);
  }
  return [...place, ...law, ...rest];
}

/** @deprecated kept for callers that mapped into textbook sims */
export function paramsFromCanvas(simId, items, stage) {
  const scene = inferScene(items, 'en');
  if (!scene || scene.simId !== simId) return null;
  if (simId === 'plane-mirror' && scene.readout?.[0]) {
    const d = Number.parseFloat(String(scene.readout[0].value));
    return Number.isFinite(d) ? { d, h: 8 } : null;
  }
  return null;
}

const TOOLBAR_W = 156;
const HEADER_H = 30;
const ROW_H = 56;
const ICON_SCALE = 0.52;
const PAD_X = 10;
const BODY_PAD = 6;

export function freeLabToolbarWidth() {
  return TOOLBAR_W;
}

export function canvasStageRect(w, h) {
  return {
    x0: TOOLBAR_W + 8,
    y0: 52,
    sw: Math.max(40, w - TOOLBAR_W - 16),
    sh: Math.max(40, h - 52 - 56),
  };
}

export function toolbarLayout(state, h, lang = 'zh') {
  const headers = [];
  const rows = [];
  let y = 8;
  let body = null;

  for (const g of EQUIPMENT_GROUPS) {
    const ids = equipmentByGroup(g.id);
    if (!ids.length) continue;
    const open = state.group === g.id;
    headers.push({
      id: g.id,
      y,
      h: HEADER_H,
      open,
      label: L(lang, g.zh, g.en),
    });
    y += HEADER_H;
    if (!open) continue;

    const contentH = ids.length * ROW_H + BODY_PAD * 2;
    const bodyTop = y;
    let below = 0;
    let seen = false;
    for (const g2 of EQUIPMENT_GROUPS) {
      if (g2.id === g.id) { seen = true; continue; }
      if (!seen) continue;
      if (equipmentByGroup(g2.id).length) below += HEADER_H;
    }
    const avail = Math.max(56, h - bodyTop - 8 - below);
    body = { y: bodyTop, h: avail, contentH };
    const scrollMax = Math.max(0, contentH - avail);
    if (state.scroll > scrollMax) state.scroll = scrollMax;
    if (state.scroll < 0) state.scroll = 0;

    ids.forEach((id, i) => {
      const rowY = bodyTop + BODY_PAD + i * ROW_H + ROW_H / 2 - state.scroll;
      rows.push({
        id,
        equip: id,
        x: PAD_X + 22,
        y: rowY,
        top: bodyTop + BODY_PAD + i * ROW_H - state.scroll,
        bottom: bodyTop + BODY_PAD + (i + 1) * ROW_H - state.scroll,
      });
    });
    y = bodyTop + avail;
  }

  return { headers, rows, body };
}

function drawScaledEquip(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(ICON_SCALE, ICON_SCALE);
  drawEquipment(ctx, id, 0, 0, { lit: false });
  ctx.restore();
}

function drawSelectionHalo(ctx, it, state) {
  const def = EQUIPMENT[it.equip];
  const hw = Math.max(18, (def?.w || 40) * 0.55);
  const hh = Math.max(18, (def?.h || 40) * 0.55);
  const x0 = it.x - hw - 5;
  const y0 = it.y - hh - 5;
  const bw = hw * 2 + 10;
  const bh = hh * 2 + 10;
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x0, y0, bw, bh);
  const tick = 7;
  const x1 = x0 + bw;
  const y1 = y0 + bh;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + tick); ctx.lineTo(x0, y0); ctx.lineTo(x0 + tick, y0);
  ctx.moveTo(x1 - tick, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + tick);
  ctx.moveTo(x0, y1 - tick); ctx.lineTo(x0, y1); ctx.lineTo(x0 + tick, y1);
  ctx.moveTo(x1 - tick, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - tick);
  ctx.stroke();
  // Delete chip (×)
  const dx = x1 - 11;
  const dy = y0 + 11;
  ctx.fillStyle = '#9d2c2c';
  ctx.beginPath();
  ctx.arc(dx, dy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(dx - 3.5, dy - 3.5);
  ctx.lineTo(dx + 3.5, dy + 3.5);
  ctx.moveTo(dx + 3.5, dy - 3.5);
  ctx.lineTo(dx - 3.5, dy + 3.5);
  ctx.stroke();
  ctx.restore();
  state.deleteBtn = { x: dx - 10, y: dy - 10, w: 20, h: 20, itemId: it.id };
}

function syncProbes(state, scene) {
  if (scene?.probes?.aim) {
    if (!state.probes) state.probes = {};
    if (!state.probes.aim) state.probes.aim = { ...scene.probes.aim };
  } else if (state.probes && !scene?.probes) {
    // Clear stale aim when gear now provides a real source (candle, etc.).
    state.probes = null;
  }
}

function drawEmptyTips(ctx, w, h, lang) {
  const tips = [
    { zh: '激光 / 平行光 / 点光源 → 反射、折射与透镜', en: 'Laser / parallel / point → reflect, refract, lenses' },
    { zh: '平行光 + 凸透镜会聚 · 凹透镜发散', en: 'Parallel + convex focuses · concave diverges' },
    { zh: '电源 + 灯泡 → 通路亮灯（可与光学并存）', en: 'Cell + lamp → lights (mix with optics)' },
  ];
  const x0 = TOOLBAR_W + 28;
  const y0 = h * 0.38;
  ctx.fillStyle = MUTED;
  ctx.font = '13px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(L(lang, '从左侧拖入器材开始实验：', 'Drag gear from the left to begin:'), x0, y0 - 18);
  tips.forEach((tip, i) => {
    const y = y0 + i * 34;
    ctx.fillStyle = 'rgba(29,78,137,0.08)';
    ctx.fillRect(x0, y, Math.min(360, w - TOOLBAR_W - 60), 28);
    ctx.strokeStyle = 'rgba(29,78,137,0.28)';
    ctx.strokeRect(x0 + 0.5, y + 0.5, Math.min(360, w - TOOLBAR_W - 60) - 1, 27);
    ctx.fillStyle = SEC;
    ctx.font = '12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(L(lang, tip.zh, tip.en), x0 + 12, y + 14);
  });
}

function drawGuides(ctx, guides, w, h) {
  if (!guides?.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(45,112,179,0.55)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (const g of guides) {
    ctx.beginPath();
    if (g.kind === 'h') {
      ctx.moveTo(TOOLBAR_W + 8, g.y);
      ctx.lineTo(w - 8, g.y);
    } else {
      ctx.moveTo(g.x, 48);
      ctx.lineTo(g.x, h - 56);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawJoins(ctx, joins) {
  if (!joins?.length) return;
  ctx.save();
  for (const j of joins) {
    ctx.strokeStyle = 'rgba(30,107,58,0.7)';
    ctx.fillStyle = 'rgba(30,107,58,0.15)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(j.x, j.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawRailMarkers(ctx, rail) {
  if (!rail) return;
  ctx.save();
  ctx.fillStyle = 'rgba(29,78,137,0.4)';
  const hw = equipHalfExtents('opticalRail').hw;
  const n = Math.floor(hw / RAIL_SLOT);
  for (let k = -n; k <= n; k += 1) {
    ctx.beginPath();
    ctx.arc(rail.x + k * RAIL_SLOT, rail.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSeatHints(ctx, hints, lang) {
  if (!hints?.missing?.length) return;
  ctx.save();
  for (const seat of hints.missing) {
    ctx.globalAlpha = 0.35;
    drawEquipment(ctx, seat.equip, seat.x, seat.y, { lit: false });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(29,78,137,0.45)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    const { hw, hh } = equipHalfExtents(seat.equip);
    ctx.strokeRect(seat.x - hw, seat.y - hh, hw * 2, hh * 2);
    const lab = seat.label ? L(lang, seat.label.zh, seat.label.en) : EQUIPMENT[seat.equip]?.label(lang);
    if (lab) {
      ctx.fillStyle = SEC;
      ctx.font = '10px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(lab, seat.x, seat.y + hh + 4);
    }
  }
  ctx.restore();
}

function drawCircuitAccept(ctx, items, dragEquip) {
  if (!isCircuitEquip(dragEquip)) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(30,107,58,0.35)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  for (const it of items) {
    if (!isCircuitEquip(it.equip)) continue;
    for (const t of equipTerminals(it.equip, it.x, it.y)) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStatusBar(ctx, w, h, state, lang) {
  const scene = state.scene;
  const match = state.match;
  state.groupBtns = null;
  if (!scene && !match) {
    state.runBtn = null;
    return;
  }
  const groups = scene?.kind === 'mixed' && Array.isArray(scene.scenes) ? scene.scenes : null;
  const barH = groups && groups.length > 1 ? 58 : 44;
  const barY = h - barH - 8;
  const barX = TOOLBAR_W + 12;
  const barW = w - TOOLBAR_W - 24;
  const title = scene?.title || match?.title;
  ctx.fillStyle = scene ? 'rgba(30,107,58,0.10)' : 'rgba(29,78,137,0.12)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeStyle = scene ? '#1e6b3a' : SEC;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);

  const btnW = lang === 'zh' ? 88 : 108;
  const btnH = 26;
  const btnX = barX + barW - btnW - 8;
  const btnY = barY + (barH - btnH) / 2;

  let chipY = barY + 14;
  if (groups && groups.length > 1) {
    state.groupBtns = [];
    let gx = barX + 10;
    ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textBaseline = 'middle';
    groups.forEach((g, i) => {
      const name = lang === 'en' ? g.title.en : g.title.zh;
      const short = name.length > 8 ? `${name.slice(0, 7)}…` : name;
      const tw = ctx.measureText(short).width + 16;
      if (gx + tw > btnX - 8) return;
      const on = (state.focusIdx || 0) === i;
      ctx.fillStyle = on ? '#1e6b3a' : 'rgba(255,255,255,0.7)';
      ctx.fillRect(gx, barY + 6, tw, 18);
      ctx.strokeStyle = on ? '#1e6b3a' : 'rgba(29,78,137,0.35)';
      ctx.strokeRect(gx + 0.5, barY + 6.5, tw - 1, 17);
      ctx.fillStyle = on ? PAPER : SEC;
      ctx.textAlign = 'center';
      ctx.fillText(short, gx + tw / 2, barY + 15);
      state.groupBtns.push({ x: gx, y: barY + 6, w: tw, h: 18, idx: i });
      gx += tw + 6;
    });
    chipY = barY + 36;
  } else {
    ctx.fillStyle = scene ? '#1e6b3a' : SEC;
    ctx.font = 'bold 12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tip = scene
      ? L(lang, title.zh, title.en)
      : L(lang, `可做：${title.zh}`, `Ready: ${title.en}`);
    ctx.fillText(tip, barX + 12, barY + 14);
    chipY = barY + 28;
  }

  const rows = prioritizeReadout(focusedReadout(scene, state.focusIdx || 0));
  if (rows.length) {
    ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let chipX = barX + 12;
    const maxChipX = btnX - 12;
    const limit = barH >= 58 ? 4 : 3;
    for (const row of rows.slice(0, limit)) {
      const key = lang === 'en' ? row.en : row.zh;
      const text = `${key} ${row.value}`;
      const tw = ctx.measureText(text).width + 14;
      if (chipX + tw > maxChipX) break;
      const placeish = /Align|对齐|Rail|光具座|Hang|Path|通路|离轴|未/.test(`${row.en}${row.zh}${row.value}`);
      const lawish = /Law|定律|I =|F₁L₁|θᵢ =|1\/u/.test(`${row.en}${row.zh}${row.value}`);
      ctx.fillStyle = placeish
        ? 'rgba(196,73,29,0.12)'
        : lawish
          ? 'rgba(30,107,58,0.14)'
          : 'rgba(255,255,255,0.65)';
      ctx.fillRect(chipX, chipY - 7, tw, 14);
      ctx.fillStyle = placeish ? RAY : lawish ? '#1e6b3a' : INK;
      ctx.fillText(text, chipX + 6, chipY);
      chipX += tw + 6;
    }
  } else if (scene && scenePlacementOk(scene) && !state.live) {
    ctx.fillStyle = SEC;
    ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(L(lang, '器材就位 — 点开展开标注看定律', 'Ready — show labels for the law'), barX + 12, chipY);
  }

  const on = !!state.live;
  ctx.fillStyle = on ? PAPER : SEC;
  ctx.strokeStyle = on ? '#1e6b3a' : SEC;
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeRect(btnX + 0.5, btnY + 0.5, btnW - 1, btnH - 1);
  ctx.fillStyle = on ? '#1e6b3a' : PAPER;
  ctx.font = 'bold 12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    on ? L(lang, '收起标注', 'Hide labels') : L(lang, '展开标注', 'Show labels'),
    btnX + btnW / 2,
    btnY + btnH / 2 + 0.5,
  );
  state.runBtn = { x: btnX, y: btnY, w: btnW, h: btnH };
}

export function drawFreeLab(ctx, w, h, state, lang) {
  state.stageW = w;
  state.stageH = h;
  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, w, h);

  // Soft alignment grid on the work area (matches SNAP GRID = 12 visual rhythm).
  ctx.save();
  ctx.strokeStyle = 'rgba(94,88,78,0.08)';
  ctx.lineWidth = 1;
  for (let x = TOOLBAR_W + 24; x < w - 12; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, h - 56);
    ctx.stroke();
  }
  for (let y = 60; y < h - 56; y += 24) {
    ctx.beginPath();
    ctx.moveTo(TOOLBAR_W + 12, y);
    ctx.lineTo(w - 12, y);
    ctx.stroke();
  }
  ctx.restore();

  // Bench table (matches BENCH paper tone).
  ctx.fillStyle = BENCH;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(TOOLBAR_W + 20, h * 0.82);
  ctx.lineTo(w - 20, h * 0.82);
  ctx.lineTo(w - 36, h - 24);
  ctx.lineTo(TOOLBAR_W + 36, h - 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  state.scene = inferScene(state.items, lang, state.probes);
  syncProbes(state, state.scene);
  // Re-infer once aim was seeded so probes stick for hit-testing.
  if (state.probes?.aim) {
    state.scene = inferScene(state.items, lang, state.probes);
  }
  state.match = detectAssembly(state.items);
  state.deleteBtn = null;
  const stage = canvasStageRect(w, h);
  state.seatHints = placementSeatHints(state.items, stage);
  maybeAutoLive(state);

  // Clamp focus to available groups.
  if (state.scene?.kind === 'mixed' && state.scene.scenes?.length) {
    state.focusIdx = Math.max(0, Math.min(state.scene.scenes.length - 1, state.focusIdx || 0));
  } else {
    state.focusIdx = 0;
  }

  drawGuides(ctx, state.guides, w, h);
  drawJoins(ctx, state.joins);
  if (state.drag && isOpticsEquip(state.drag.equip)) {
    const rail = state.items.find((e) => e.equip === 'opticalRail');
    if (rail) drawRailMarkers(ctx, rail);
  }
  if (state.drag) drawCircuitAccept(ctx, state.items, state.drag.equip);
  if (!state.scene || !scenePlacementOk(state.scene)) drawSeatHints(ctx, state.seatHints, lang);
  drawSceneOverlay(ctx, state.scene, state.live, lang, state.focusIdx);

  if (!state.items.length && !state.drag) drawEmptyTips(ctx, w, h, lang);

  const focusUsed = new Set(
    state.scene?.kind === 'mixed'
      ? (state.scene.scenes?.[state.focusIdx || 0]?.used || [])
      : (state.scene?.used || []),
  );

  // Focus hull around the active assembly.
  if (state.scene?.kind === 'mixed' && focusUsed.size) {
    const pts = state.items.filter((it) => focusUsed.has(it.id));
    if (pts.length) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const it of pts) {
        const def = EQUIPMENT[it.equip];
        const hw = Math.max(16, (def?.w || 40) * 0.5);
        const hh = Math.max(16, (def?.h || 40) * 0.5);
        minX = Math.min(minX, it.x - hw);
        minY = Math.min(minY, it.y - hh);
        maxX = Math.max(maxX, it.x + hw);
        maxY = Math.max(maxY, it.y + hh);
      }
      ctx.save();
      ctx.strokeStyle = 'rgba(30,107,58,0.45)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(minX - 8, minY - 8, maxX - minX + 16, maxY - minY + 16);
      ctx.restore();
    }
  }

  // Soft overlap rings when centers crowd (UX only — no repulsion).
  for (let i = 0; i < state.items.length; i += 1) {
    for (let j = i + 1; j < state.items.length; j += 1) {
      const a = state.items[i];
      const b = state.items[j];
      const da = equipHalfExtents(a.equip);
      const db = equipHalfExtents(b.equip);
      const thresh = Math.min(da.hw + db.hw, da.hh + db.hh) * 0.35;
      if (Math.hypot(a.x - b.x, a.y - b.y) < Math.max(16, thresh)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(196,73,29,0.35)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(a.x, a.y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const selected = new Set(selectionOf(state));
  for (const it of state.items) {
    if (selected.has(it.id)) drawSelectionHalo(ctx, it, state);
    const inFocus = !focusUsed.size || focusUsed.has(it.id) || state.scene?.kind !== 'mixed';
    ctx.save();
    if (!inFocus) ctx.globalAlpha = 0.55;
    const opts = {
      lit: it.equip === 'candle' || (it.equip === 'lamp' && !!state.scene?.lampOn && inFocus),
      angle: it.props?.angle ?? 0,
    };
    if (it.equip === 'switch') {
      opts.closed = it.props?.closed !== false && !!state.scene?.switchClosed;
      if (it.props?.closed === false) opts.closed = false;
      else if (it.props?.closed === true) opts.closed = true;
    }
    if (it.equip === 'stopwatch' && it.props?.t != null) opts.t = it.props.t;
    if (it.equip === 'thermometer') {
      let T = 20;
      const beaker = state.items.find((e) => e.equip === 'beaker');
      const candle = state.items.find((e) => e.equip === 'candle');
      if (beaker && Math.abs(it.x - beaker.x) < 28 && it.y > beaker.y - 30 && it.y < beaker.y + 28) T = 80;
      else if (candle && Math.hypot(candle.x - it.x, candle.y - it.y) < 90) T = 48;
      if (it.props?.T != null && Number.isFinite(it.props.T)) T = it.props.T;
      opts.T = T;
    }
    drawEquipment(ctx, it.equip, it.x, it.y, opts);
    if (it.id === state.selectedId) {
      const def = EQUIPMENT[it.equip];
      ctx.fillStyle = SELECT;
      ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const xy = ` · (${Math.round(it.x)}, ${Math.round(it.y)})`;
      ctx.fillText((def ? def.label(lang) : it.equip) + xy, it.x, it.y + Math.max(18, (def?.h || 36) * 0.45) + 6);
    }
    ctx.restore();
  }

  if (state.marquee) {
    const m = state.marquee;
    const x0 = Math.min(m.x0, m.x1);
    const y0 = Math.min(m.y0, m.y1);
    const bw = Math.abs(m.x1 - m.x0);
    const bh = Math.abs(m.y1 - m.y0);
    ctx.save();
    ctx.fillStyle = 'rgba(45,112,179,0.08)';
    ctx.strokeStyle = 'rgba(45,112,179,0.65)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.fillRect(x0, y0, bw, bh);
    ctx.strokeRect(x0, y0, bw, bh);
    ctx.restore();
  }

  // Tool chrome strip (GeoGebra-like status).
  const nSel = selected.size;
  const snapLabel = state.snapOn === false
    ? L(lang, '吸附关', 'Snap off')
    : L(lang, '吸附开', 'Snap on');
  const cur = state.cursor;
  const curTxt = cur ? `(${Math.round(cur.x)}, ${Math.round(cur.y)})` : '';
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(L(lang, '画布', 'Canvas'), TOOLBAR_W + 16, 22);
  ctx.fillStyle = MUTED;
  ctx.font = '12px sans-serif';
  ctx.fillText(
    L(
      lang,
      `选择 ${nSel} · ${snapLabel} · 框选/⇧点选 · ⌘C/V · [ ] 旋转 · Tab 切换件 ${curTxt}`,
      `Select ${nSel} · ${snapLabel} · marquee/⇧click · ⌘C/V · [ ] rotate · Tab items ${curTxt}`,
    ),
    TOOLBAR_W + 16,
    40,
  );

  // Toolbar.
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(0, 0, TOOLBAR_W, h);
  ctx.strokeRect(0, 0, TOOLBAR_W, h);

  const layout = toolbarLayout(state, h, lang);
  for (const hdr of layout.headers) {
    ctx.fillStyle = hdr.open ? 'rgba(29,78,137,0.08)' : PAPER;
    ctx.fillRect(1, hdr.y, TOOLBAR_W - 2, hdr.h);
    if (hdr.open) {
      ctx.strokeStyle = 'rgba(29,78,137,0.25)';
      ctx.beginPath();
      ctx.moveTo(8, hdr.y + hdr.h - 0.5);
      ctx.lineTo(TOOLBAR_W - 8, hdr.y + hdr.h - 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = hdr.open ? SEC : MUTED;
    ctx.font = `${hdr.open ? 'bold ' : ''}12px "IBM Plex Sans", "Source Han Sans SC", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${hdr.open ? '▼' : '▶'}  ${hdr.label}`, 10, hdr.y + hdr.h / 2);
  }

  if (layout.body) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(1, layout.body.y, TOOLBAR_W - 2, layout.body.h);
    ctx.clip();
    for (const row of layout.rows) {
      if (row.bottom < layout.body.y || row.top > layout.body.y + layout.body.h) continue;
      drawScaledEquip(ctx, row.equip, row.x, row.y);
      const def = EQUIPMENT[row.equip];
      ctx.fillStyle = INK;
      ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(def ? def.label(lang) : row.equip, row.x + 28, row.y);
    }
    if (layout.body.contentH > layout.body.h + 1) {
      ctx.fillStyle = 'rgba(94,88,78,0.55)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('↕', TOOLBAR_W / 2, layout.body.y + layout.body.h - 2);
    }
    ctx.restore();
  }

  drawStatusBar(ctx, w, h, state, lang);

  if (state.drag) {
    drawEquipment(ctx, state.drag.equip, state.drag.px, state.drag.py, {
      lit: state.drag.equip === 'candle',
    });
  }
}

function hitScaledEquip(id, x, y, px, py) {
  const def = EQUIPMENT[id];
  if (!def) return false;
  const r = Math.max(def.w, def.h) * 0.45 * ICON_SCALE;
  return Math.hypot(px - x, py - y) <= Math.max(16, r);
}

function hitBox(b, x, y) {
  return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

/**
 * @returns {{ consumed: boolean, changed: boolean, action?: 'run'|'stop'|'delete' }}
 */
export function freeLabPointer(ev, state, w, h) {
  const { type, x, y } = ev;
  const shift = !!ev.shiftKey;
  const layout = toolbarLayout(state, h);
  if (type === 'move' || type === 'down' || type === 'up') {
    if (x >= TOOLBAR_W) state.cursor = { x, y };
  }

  if (type === 'down') {
    if (hitBox(state.deleteBtn, x, y)) {
      setSelection(state, [state.deleteBtn.itemId]);
      return { consumed: true, changed: true, action: 'delete' };
    }
    if (hitBox(state.runBtn, x, y)) {
      if (state.live) state.liveUserOff = true;
      else state.liveUserOff = false;
      return { consumed: true, changed: true, action: state.live ? 'stop' : 'run' };
    }
    if (state.groupBtns?.length) {
      for (const b of state.groupBtns) {
        if (hitBox(b, x, y)) {
          state.focusIdx = b.idx;
          return { consumed: true, changed: true };
        }
      }
    }

    if (x < TOOLBAR_W) {
      for (const hdr of layout.headers) {
        if (y >= hdr.y && y < hdr.y + hdr.h) {
          if (state.group === hdr.id) state.group = null;
          else {
            state.group = hdr.id;
            state.scroll = 0;
          }
          return { consumed: true, changed: true };
        }
      }
      if (layout.body && y >= layout.body.y && y < layout.body.y + layout.body.h) {
        for (const row of layout.rows) {
          if (row.bottom < layout.body.y || row.top > layout.body.y + layout.body.h) continue;
          const inRow = y >= row.top && y < row.bottom;
          if (inRow || hitScaledEquip(row.equip, row.x, row.y, x, y)) {
            const now = Date.now();
            const last = state.lastToolbarTap;
            if (last && last.equip === row.equip && now - last.t < 400) {
              state.lastToolbarTap = null;
              const seat = smartSpawnPoint(state, row.equip, w, h);
              placeEquipAt(state, row.equip, seat.x, seat.y, { w, h });
              return { consumed: true, changed: true };
            }
            state.lastToolbarTap = { equip: row.equip, t: now };
            state.drag = { fromToolbar: row.equip, equip: row.equip, px: x, py: y };
            setSelection(state, []);
            return { consumed: true, changed: true };
          }
        }
      }
      return { consumed: true, changed: false };
    }

    const scene = state.scene || inferScene(state.items, 'zh', state.probes);
    if (hitAimProbe(scene, x, y)) {
      if (!state.probes) state.probes = {};
      if (!state.probes.aim) state.probes.aim = { ...(scene.probes?.aim || { x, y }) };
      state.drag = { aim: true, px: x, py: y };
      setSelection(state, []);
      return { consumed: true, changed: true };
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (hitEquipment(it.equip, it.x, it.y, x, y)) {
        const cur = selectionOf(state);
        if (shift) {
          if (cur.includes(it.id)) setSelection(state, cur.filter((id) => id !== it.id));
          else setSelection(state, [...cur, it.id]);
        } else if (!cur.includes(it.id)) {
          setSelection(state, [it.id]);
        }
        const ids = selectionOf(state);
        pushHistory(state);
        const origins = {};
        for (const sid of ids) {
          const p = state.items.find((e) => e.id === sid);
          if (p) origins[sid] = { x: p.x, y: p.y };
        }
        state.drag = {
          itemId: it.id,
          equip: it.equip,
          px: x,
          py: y,
          ox: it.x,
          oy: it.y,
          startX: x,
          startY: y,
          moved: false,
          groupIds: ids,
          origins,
        };
        // Bring primary to front.
        state.items.splice(i, 1);
        state.items.push(it);
        syncFocusFromSelection(state);
        return { consumed: true, changed: true };
      }
    }
    // Empty stage → marquee (Shift keeps prior selection as additive base).
    state.drag = { marquee: true, px: x, py: y };
    state.marquee = { x0: x, y0: y, x1: x, y1: y, additive: shift, base: shift ? selectionOf(state) : [] };
    if (!shift) setSelection(state, []);
    return { consumed: true, changed: true };
  }

  if (type === 'move' && state.drag) {
    if (state.drag.aim) {
      state.drag.px = x;
      state.drag.py = y;
      if (!state.probes) state.probes = {};
      state.probes.aim = { x, y, synthetic: true };
      return { consumed: true, changed: true };
    }
    if (state.drag.marquee) {
      state.marquee = {
        ...(state.marquee || { x0: state.drag.px, y0: state.drag.py, additive: false, base: [] }),
        x1: x,
        y1: y,
      };
      return { consumed: true, changed: true };
    }
    if (state.drag.fromToolbar) {
      if (x > TOOLBAR_W + 8) {
        const preview = { id: '__preview__', equip: state.drag.equip, x, y };
        snapItem(state, preview, { w, h });
        state.drag.px = preview.x;
        state.drag.py = preview.y;
        state.drag.preview = true;
      } else {
        state.drag.px = x;
        state.drag.py = y;
        state.drag.preview = false;
        state.guides = null;
        state.joins = null;
      }
      return { consumed: true, changed: true };
    }
    state.drag.px = x;
    state.drag.py = y;
    if (state.drag.itemId) {
      if (state.drag.startX != null
        && Math.hypot(x - state.drag.startX, y - state.drag.startY) > 5) {
        state.drag.moved = true;
      }
      if (state.drag.moved && state.drag.origins) {
        const dx = x - state.drag.startX;
        const dy = y - state.drag.startY;
        for (const sid of state.drag.groupIds || [state.drag.itemId]) {
          const it = state.items.find((e) => e.id === sid);
          const o = state.drag.origins[sid];
          if (!it || !o) continue;
          it.x = o.x + dx;
          it.y = o.y + dy;
          if (state.snapOn !== false) snapItem(state, it, { w, h });
          else clampItem(it, w, h);
        }
      }
    }
    return { consumed: true, changed: true };
  }

  if (type === 'up' && state.drag) {
    const drag = state.drag;
    state.drag = null;
    state.guides = null;
    state.joins = null;
    if (drag.aim) {
      if (!state.probes) state.probes = {};
      state.probes.aim = { x, y, synthetic: true };
      return { consumed: true, changed: true };
    }
    if (drag.marquee) {
      const m = state.marquee;
      state.marquee = null;
      if (m) {
        const x0 = Math.min(m.x0, m.x1);
        const x1 = Math.max(m.x0, m.x1);
        const y0 = Math.min(m.y0, m.y1);
        const y1 = Math.max(m.y0, m.y1);
        const hit = state.items
          .filter((it) => it.x >= x0 && it.x <= x1 && it.y >= y0 && it.y <= y1)
          .map((it) => it.id);
        if (m.additive) setSelection(state, [...(m.base || []), ...hit]);
        else setSelection(state, hit);
        syncFocusFromSelection(state);
      }
      return { consumed: true, changed: true };
    }
    if (drag.fromToolbar) {
      const dropX = drag.preview ? drag.px : x;
      const dropY = drag.preview ? drag.py : y;
      if (dropX > TOOLBAR_W + 8) {
        pushHistory(state);
        const id = uid();
        const placed = { id, equip: drag.equip, x: dropX, y: dropY };
        if (drag.equip === 'switch') placed.props = { closed: true };
        if (drag.equip === 'stopwatch') placed.props = { t: 0 };
        if (drag.equip === 'laserPen' || drag.equip === 'parallelSource' || drag.equip === 'pointSource') {
          placed.props = { angle: 0 };
        }
        state.items.push(placed);
        snapItem(state, placed, { w, h });
        clampItem(placed, w, h);
        state.guides = null;
        state.joins = null;
        setSelection(state, [id]);
        state.probes = null;
        state.liveUserOff = false;
      }
      return { consumed: true, changed: true };
    }
    if (drag.itemId) {
      const ids = drag.groupIds || [drag.itemId];
      if (x < TOOLBAR_W) {
        state.items = state.items.filter((e) => !ids.includes(e.id));
        setSelection(state, []);
        state.probes = null;
      } else if (!drag.moved) {
        const it = state.items.find((e) => e.id === drag.itemId);
        if (it) {
          if (it.equip === 'switch') {
            if (!it.props) it.props = {};
            it.props.closed = !(it.props.closed !== false);
          } else if (it.equip === 'stopwatch') {
            if (!it.props) it.props = {};
            it.props.t = Math.round(((it.props.t || 0) + 1) * 100) / 100;
          }
        }
        syncFocusFromSelection(state);
      } else {
        for (const sid of ids) {
          const it = state.items.find((e) => e.id === sid);
          if (!it) continue;
          if (state.snapOn !== false) snapItem(state, it, { w, h });
          clampItem(it, w, h);
        }
        state.guides = null;
        syncFocusFromSelection(state);
      }
      return { consumed: true, changed: true };
    }
  }

  return { consumed: false, changed: false };
}

export function freeLabScroll(state, dy, h) {
  if (!state.group) return false;
  const layout = toolbarLayout(state, h);
  if (!layout.body) return false;
  const max = Math.max(0, layout.body.contentH - layout.body.h);
  const next = Math.max(0, Math.min(max, state.scroll + dy));
  if (next === state.scroll) return false;
  state.scroll = next;
  return true;
}

export function clearFreeLab(state) {
  if (state.items.length) pushHistory(state);
  state.items = [];
  state.drag = null;
  state.match = null;
  state.scene = null;
  state.scroll = 0;
  setSelection(state, []);
  state.live = false;
  state.runBtn = null;
  state.deleteBtn = null;
  state.probes = null;
  state.guides = null;
  state.joins = null;
  state.seatHints = null;
  state.marquee = null;
  state.focusIdx = 0;
  state.groupBtns = null;
  state.autoLiveFp = null;
  state.liveUserOff = false;
  persistFreeLab(state);
}

export function stopCanvasLive(state) {
  state.live = false;
  state.liveUserOff = true;
}

export function startCanvasLive(state) {
  state.live = true;
  state.liveUserOff = false;
}

export function deleteSelected(state) {
  const ids = selectionOf(state);
  if (!ids.length) return false;
  pushHistory(state);
  const drop = new Set(ids);
  state.items = state.items.filter((e) => !drop.has(e.id));
  setSelection(state, []);
  state.deleteBtn = null;
  state.probes = null;
  return true;
}

/**
 * Keyboard: arrows nudge, ⌘/Ctrl+Z undo, ⌘C/V clipboard, ⌘A select-all, Tab items.
 * @returns {{ consumed: boolean, changed: boolean }}
 */
export function freeLabKey(ev, state) {
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && (ev.key === 'z' || ev.key === 'Z')) {
    if (ev.shiftKey) {
      const ok = redoFreeLab(state);
      return { consumed: true, changed: ok };
    }
    if (undoFreeLab(state)) return { consumed: true, changed: true };
    return { consumed: true, changed: false };
  }
  if (mod && (ev.key === 'y' || ev.key === 'Y')) {
    const ok = redoFreeLab(state);
    return { consumed: true, changed: ok };
  }
  if (mod && (ev.key === 'd' || ev.key === 'D')) {
    if (duplicateSelected(state)) return { consumed: true, changed: true };
    return { consumed: true, changed: false };
  }
  if (mod && (ev.key === 'a' || ev.key === 'A')) {
    const ok = selectAllFreeLab(state);
    return { consumed: true, changed: ok };
  }
  if (mod && (ev.key === 'c' || ev.key === 'C')) {
    const ok = copySelection(state);
    return { consumed: true, changed: ok };
  }
  if (mod && (ev.key === 'v' || ev.key === 'V')) {
    const ok = pasteClipboard(state);
    return { consumed: true, changed: ok };
  }
  if (mod && (ev.key === 'g' || ev.key === 'G')) {
    state.snapOn = state.snapOn === false;
    return { consumed: true, changed: true };
  }
  if (ev.key === 'Tab') {
    // Tab cycles bench items; Ctrl+Tab keeps mixed-scene focus chips.
    if (mod) {
      const ok = cycleFocus(state, ev.shiftKey ? -1 : 1);
      return { consumed: ok, changed: ok };
    }
    const ok = cycleItemSelection(state, ev.shiftKey ? -1 : 1);
    return { consumed: true, changed: ok };
  }
  // ,[.] rotate ray sources (Shift = 15°, else 5°).
  if (ev.key === '[' || ev.key === ']' || ev.key === ',' || ev.key === '.') {
    const big = ev.shiftKey ? 15 : 5;
    const dir = (ev.key === ']' || ev.key === '.') ? big : -big;
    const ok = rotateSelected(state, dir);
    return { consumed: ok, changed: ok };
  }
  const step = ev.altKey ? 1 : (ev.shiftKey ? 10 : 2);
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
    const dx = ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0;
    const dy = ev.key === 'ArrowUp' ? -step : ev.key === 'ArrowDown' ? step : 0;
    const ok = nudgeSelected(state, dx, dy, { skipSnap: !!ev.altKey });
    return { consumed: ok, changed: ok };
  }
  return { consumed: false, changed: false };
}
