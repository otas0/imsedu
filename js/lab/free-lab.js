/**
 * Junior equipment canvas: place gear on the bench; matching optics/mechanics
 * scenes draw equation-backed overlays (virtual images, etc.) in place — never
 * navigate away to a lesson. GeoGebra-style: select, drag, delete, edit freely.
 */

import {
  EQUIPMENT, EQUIPMENT_GROUPS, equipmentByGroup, drawEquipment, hitEquipment,
  BENCH, INK, MUTED, SEC, PAPER,
} from './equipment.js?v=__BUILD__';
import { GUIDED_LAYOUTS } from './guided-layouts.js?v=__BUILD__';
import { planeMirrorImage, thinLens } from '../physics/optics.js?v=__BUILD__';

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

let _uid = 1;
function uid() {
  return `e${_uid++}`;
}

/** Selection outline (GeoGebra-like accent). */
export const SELECT = '#2d70b3';
const GHOST = '#5b8ec9';
const PX_PER_CM = 6;

export function createFreeLabState() {
  return {
    /** @type {{ id: string, equip: string, x: number, y: number }[]} */
    items: [],
    drag: null,
    group: 'optics',
    scroll: 0,
    match: null,
    /** Inferred on-canvas scene (always computed). */
    scene: null,
    selectedId: null,
    /** Show construction rays / measurement emphasis. */
    live: false,
    runBtn: null,
    /** Hit target for on-halo delete (×). */
    deleteBtn: null,
  };
}

/** Loose canvas recipes (candle + plane mirror → imaging) plus textbook trays. */
const CANVAS_RECIPES = [
  {
    simId: 'plane-mirror',
    title: { zh: '平面镜成像', en: 'Plane-mirror imaging' },
    need: { candle: 1, planeMirror: 1 },
    score: 3,
  },
  {
    simId: 'plane-mirror',
    title: { zh: '平面镜成像', en: 'Plane-mirror imaging' },
    need: { candle: 1, glassPlate: 1 },
    score: 3,
  },
  {
    simId: 'convex-lens',
    title: { zh: '凸透镜成像', en: 'Convex-lens imaging' },
    need: { candle: 1, convexLens: 1 },
    score: 4,
  },
  {
    simId: 'pinhole',
    title: { zh: '小孔成像', en: 'Pinhole imaging' },
    need: { candle: 1, pinholeCard: 1 },
    score: 3,
  },
  {
    simId: 'reflection',
    title: { zh: '光的反射', en: 'Reflection' },
    need: { planeMirror: 1 },
    score: 1,
  },
];

function countEquip(items) {
  const have = {};
  for (const it of items) have[it.equip] = (have[it.equip] || 0) + 1;
  return have;
}

export function detectAssembly(items) {
  const have = countEquip(items);
  let best = null;
  for (const recipe of CANVAS_RECIPES) {
    const ok = Object.keys(recipe.need).every((k) => (have[k] || 0) >= recipe.need[k]);
    if (!ok) continue;
    if (!best || recipe.score > best.score) {
      best = { simId: recipe.simId, title: recipe.title, score: recipe.score };
    }
  }
  for (const layout of Object.values(GUIDED_LAYOUTS)) {
    const need = {};
    for (const id of layout.tray) need[id] = (need[id] || 0) + 1;
    const ok = Object.keys(need).every((k) => (have[k] || 0) >= need[k]);
    if (!ok) continue;
    const score = Object.values(need).reduce((a, b) => a + b, 0) + 0.5;
    if (!best || score > best.score) best = { simId: layout.simId, title: layout.title, score };
  }
  return best;
}

/**
 * Infer a drawable physics scene from placed gear (positions drive the model).
 * @returns {null | { kind: string, title: object, readout: object[], ghost?: object, rays?: object[] }}
 */
export function inferScene(items, lang = 'zh') {
  const candles = items.filter((it) => it.equip === 'candle');
  const mirror = items.find((it) => it.equip === 'planeMirror' || it.equip === 'glassPlate');
  const lens = items.find((it) => it.equip === 'convexLens');
  const hole = items.find((it) => it.equip === 'pinholeCard');
  const screen = items.find((it) => it.equip === 'screen');

  if (mirror && candles.length >= 1) {
    // Prefer object on the clearer side of the mirror (larger |Δx|).
    const obj = candles.reduce((a, b) => (
      Math.abs(a.x - mirror.x) >= Math.abs(b.x - mirror.x) ? a : b
    ));
    const dPx = Math.abs(obj.x - mirror.x);
    const dCm = Math.max(0.5, dPx / PX_PER_CM);
    const phys = planeMirrorImage({ d: dCm, h: 8 });
    const gx = mirror.x + Math.sign(mirror.x - obj.x || 1) * dPx;
    const gy = obj.y;
    return {
      kind: 'plane-mirror',
      simId: 'plane-mirror',
      title: { zh: '平面镜成像', en: 'Plane-mirror imaging' },
      obj,
      mirror,
      ghost: { equip: 'candle', x: gx, y: gy },
      rays: [
        { x1: obj.x, y1: obj.y - 20, x2: mirror.x, y2: obj.y - 20 },
        { x1: mirror.x, y1: obj.y - 20, x2: gx, y2: gy - 20, dash: true },
      ],
      readout: [
        { en: 'Object distance d', zh: '物距 d', value: `${dCm.toFixed(1)} cm` },
        { en: 'Image distance', zh: '像距', value: `${phys.imageD.toFixed(1)} cm` },
        { en: 'Image', zh: '像', value: L(lang, '虚像 · 正立 · 等大', 'virtual, erect, same size') },
      ],
    };
  }

  if (lens && candles.length >= 1) {
    const obj = candles[0];
    const uPx = Math.abs(obj.x - lens.x);
    const u = Math.max(2, uPx / PX_PER_CM);
    const f = 12;
    const image = thinLens({ u, f, h: 6 });
    const scene = {
      kind: 'convex-lens',
      simId: 'convex-lens',
      title: { zh: '凸透镜成像', en: 'Convex-lens imaging' },
      obj,
      lens,
      f,
      readout: [
        { en: 'u', zh: '物距 u', value: `${u.toFixed(1)} cm` },
        { en: 'f', zh: '焦距 f', value: `${f} cm` },
      ],
    };
    if (Number.isFinite(image.v)) {
      const side = Math.sign(lens.x - obj.x || 1);
      const gx = lens.x + side * image.v * PX_PER_CM;
      const gy = obj.y + (image.orient === 'inverted' ? 0 : 0);
      // Flip vertically for inverted real images (shift marker).
      scene.ghost = {
        equip: 'candle',
        x: gx,
        y: gy,
        inverted: image.orient === 'inverted',
        virtual: image.kind === 'virtual',
      };
      scene.readout.push(
        { en: 'v', zh: '像距 v', value: `${image.v.toFixed(1)} cm` },
        {
          en: 'Image',
          zh: '像',
          value: L(
            lang,
            `${image.kind === 'real' ? '实像' : '虚像'} · ${image.orient === 'inverted' ? '倒立' : '正立'}`,
            `${image.kind}, ${image.orient}`,
          ),
        },
      );
      if (screen) {
        const s = Math.abs(screen.x - lens.x) / PX_PER_CM;
        scene.readout.push({
          en: 'Screen',
          zh: '光屏',
          value: Math.abs(s - Math.abs(image.v)) < 1.5
            ? L(lang, '大致对准清晰像', 'near sharp image')
            : L(lang, '未对准像面', 'off the image plane'),
        });
      }
    } else {
      scene.readout.push({ en: 'v', zh: '像距 v', value: '∞' });
    }
    return scene;
  }

  if (hole && candles.length >= 1) {
    const obj = candles[0];
    const u = Math.max(1, Math.abs(obj.x - hole.x) / PX_PER_CM);
    const v = screen ? Math.max(1, Math.abs(screen.x - hole.x) / PX_PER_CM) : u;
    const m = v / u;
    return {
      kind: 'pinhole',
      simId: 'pinhole',
      title: { zh: '小孔成像', en: 'Pinhole imaging' },
      obj,
      hole,
      screen,
      ghost: screen
        ? {
          equip: 'candle',
          x: screen.x,
          y: obj.y + (obj.y > hole.y ? -18 : 18),
          inverted: true,
          virtual: false,
        }
        : null,
      readout: [
        { en: 'u', zh: '物距', value: `${u.toFixed(1)} cm` },
        { en: 'v', zh: '像距', value: `${v.toFixed(1)} cm` },
        { en: '|m|', zh: '|m|', value: m.toFixed(2) },
        { en: 'Image', zh: '像', value: L(lang, '倒立实像', 'inverted real') },
      ],
    };
  }

  return null;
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

function drawGhost(ctx, ghost, lang) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  if (ghost.inverted) {
    ctx.translate(ghost.x, ghost.y);
    ctx.scale(1, -1);
    drawEquipment(ctx, ghost.equip, 0, 0, { lit: false });
  } else {
    drawEquipment(ctx, ghost.equip, ghost.x, ghost.y, { lit: false });
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = GHOST;
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.4;
  const def = EQUIPMENT[ghost.equip];
  const hw = Math.max(14, (def?.w || 36) * 0.5);
  const hh = Math.max(14, (def?.h || 36) * 0.5);
  ctx.strokeRect(ghost.x - hw, ghost.y - hh, hw * 2, hh * 2);
  ctx.setLineDash([]);
  ctx.fillStyle = GHOST;
  ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    ghost.virtual === false
      ? L(lang, '实像', 'real image')
      : L(lang, '虚像', 'virtual image'),
    ghost.x,
    ghost.y + hh + 14,
  );
  ctx.restore();
}

function drawSceneOverlay(ctx, scene, live, lang) {
  if (!scene) return;
  if (live && scene.rays) {
    for (const r of scene.rays) {
      ctx.save();
      ctx.strokeStyle = SELECT;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(r.dash ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();
      ctx.restore();
    }
  }
  drawGhost(ctx, scene.ghost, lang);
}

function drawStatusBar(ctx, w, h, state, lang) {
  const scene = state.scene;
  const match = state.match;
  if (!scene && !match) {
    state.runBtn = null;
    return;
  }
  const barY = h - 48;
  const barX = TOOLBAR_W + 12;
  const barW = w - TOOLBAR_W - 24;
  const title = scene?.title || match?.title;
  ctx.fillStyle = scene ? 'rgba(30,107,58,0.10)' : 'rgba(29,78,137,0.12)';
  ctx.fillRect(barX, barY, barW, 36);
  ctx.strokeStyle = scene ? '#1e6b3a' : SEC;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, 35);

  ctx.fillStyle = scene ? '#1e6b3a' : SEC;
  ctx.font = '12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tip = scene
    ? L(lang, `${title.zh} · 拖动器材可编辑`, `${title.en} · drag gear to edit`)
    : L(lang, `可做：${title.zh}`, `Ready: ${title.en}`);
  ctx.fillText(tip, barX + 12, barY + 18);

  const btnW = lang === 'zh' ? 88 : 100;
  const btnH = 26;
  const btnX = barX + barW - btnW - 8;
  const btnY = barY + 5;
  const on = !!state.live;
  ctx.fillStyle = on ? PAPER : SEC;
  ctx.strokeStyle = on ? '#1e6b3a' : SEC;
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeRect(btnX + 0.5, btnY + 0.5, btnW - 1, btnH - 1);
  ctx.fillStyle = on ? '#1e6b3a' : PAPER;
  ctx.font = 'bold 12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    on ? L(lang, '隐藏光线', 'Hide rays') : L(lang, '开始实验', 'Run experiment'),
    btnX + btnW / 2,
    btnY + btnH / 2 + 0.5,
  );
  state.runBtn = { x: btnX, y: btnY, w: btnW, h: btnH };
}

export function drawFreeLab(ctx, w, h, state, lang) {
  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, w, h);

  // Bench table.
  ctx.fillStyle = '#f7f1e6';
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

  state.scene = inferScene(state.items, lang);
  state.match = detectAssembly(state.items);
  state.deleteBtn = null;

  // Physics overlay behind / with gear.
  drawSceneOverlay(ctx, state.scene, state.live, lang);

  for (const it of state.items) {
    if (it.id === state.selectedId) drawSelectionHalo(ctx, it, state);
    drawEquipment(ctx, it.equip, it.x, it.y, { lit: it.equip === 'candle' });
  }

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
      '拖入器材即在台面仿真；点选后可删除。蜡烛+平面镜 → 虚像',
      'Place gear to simulate on the bench; select to delete. Candle + mirror → virtual image',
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
  const layout = toolbarLayout(state, h);

  if (type === 'down') {
    if (hitBox(state.deleteBtn, x, y)) {
      state.selectedId = state.deleteBtn.itemId;
      return { consumed: true, changed: true, action: 'delete' };
    }
    if (hitBox(state.runBtn, x, y)) {
      return { consumed: true, changed: true, action: state.live ? 'stop' : 'run' };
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
            state.drag = { fromToolbar: row.equip, equip: row.equip, px: x, py: y };
            state.selectedId = null;
            return { consumed: true, changed: true };
          }
        }
      }
      return { consumed: true, changed: false };
    }

    // Always allow selecting / dragging placed gear (live stays on canvas).
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (hitEquipment(it.equip, it.x, it.y, x, y)) {
        state.selectedId = it.id;
        state.drag = { itemId: it.id, equip: it.equip, px: x, py: y, ox: it.x, oy: it.y };
        state.items.splice(i, 1);
        state.items.push(it);
        return { consumed: true, changed: true };
      }
    }
    if (state.selectedId) {
      state.selectedId = null;
      return { consumed: true, changed: true };
    }
    return { consumed: false, changed: false };
  }

  if (type === 'move' && state.drag) {
    state.drag.px = x;
    state.drag.py = y;
    if (state.drag.itemId) {
      const it = state.items.find((e) => e.id === state.drag.itemId);
      if (it) {
        it.x = x;
        it.y = y;
      }
    }
    return { consumed: true, changed: true };
  }

  if (type === 'up' && state.drag) {
    const drag = state.drag;
    state.drag = null;
    if (drag.fromToolbar) {
      if (x > TOOLBAR_W + 8) {
        const id = uid();
        state.items.push({ id, equip: drag.equip, x, y });
        state.selectedId = id;
      }
      return { consumed: true, changed: true };
    }
    if (drag.itemId) {
      const it = state.items.find((e) => e.id === drag.itemId);
      if (it) {
        if (x < TOOLBAR_W) {
          state.items = state.items.filter((e) => e.id !== drag.itemId);
          if (state.selectedId === drag.itemId) state.selectedId = null;
        } else {
          it.x = x;
          it.y = y;
        }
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
  state.items = [];
  state.drag = null;
  state.match = null;
  state.scene = null;
  state.scroll = 0;
  state.selectedId = null;
  state.live = false;
  state.runBtn = null;
  state.deleteBtn = null;
}

export function stopCanvasLive(state) {
  state.live = false;
}

export function startCanvasLive(state) {
  state.live = true;
}

export function deleteSelected(state) {
  if (!state.selectedId) return false;
  state.items = state.items.filter((e) => e.id !== state.selectedId);
  state.selectedId = null;
  state.deleteBtn = null;
  return true;
}
