/**
 * Junior equipment canvas: accordion toolbar + open stage.
 * Matching a textbook tray can start the live equation-backed sim (GeoGebra-style).
 */

import {
  EQUIPMENT, EQUIPMENT_GROUPS, equipmentByGroup, drawEquipment, hitEquipment,
  BENCH, INK, MUTED, SEC, PAPER,
} from './equipment.js?v=__BUILD__';
import { GUIDED_LAYOUTS } from './guided-layouts.js?v=__BUILD__';

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

let _uid = 1;
function uid() {
  return `e${_uid++}`;
}

/** Selection outline (GeoGebra-like accent). */
export const SELECT = '#2d70b3';

export function createFreeLabState() {
  return {
    /** @type {{ id: string, equip: string, x: number, y: number }[]} */
    items: [],
    /** { fromToolbar?: string, itemId?: string, equip: string, px: number, py: number } | null */
    drag: null,
    /** Open accordion section id, or null when all collapsed. */
    group: 'optics',
    /** Vertical scroll inside the open section body (px). */
    scroll: 0,
    match: null,
    /** Selected stage item id. */
    selectedId: null,
    /**
     * Live experiment on the stage (null = build mode).
     * { simId, sim, params, ui, clock, playing }
     */
    live: null,
    /** Cached hit rect for the run / stop control. */
    runBtn: null,
  };
}

/** Simple recipe match: if stage contains at least the tray multiset of a guided layout. */
export function detectAssembly(items) {
  const have = {};
  for (const it of items) have[it.equip] = (have[it.equip] || 0) + 1;
  let best = null;
  for (const layout of Object.values(GUIDED_LAYOUTS)) {
    const need = {};
    for (const id of layout.tray) need[id] = (need[id] || 0) + 1;
    const ok = Object.keys(need).every((k) => (have[k] || 0) >= need[k]);
    if (!ok) continue;
    const score = Object.values(need).reduce((a, b) => a + b, 0);
    if (!best || score > best.score) best = { simId: layout.simId, title: layout.title, score };
  }
  return best;
}

/**
 * Map placed gear positions into schema-friendly defaults for a few junior sims.
 * Falls back to null → caller uses sim.params.
 */
export function paramsFromCanvas(simId, items, stage) {
  const { x0, y0, sw, sh } = stage;
  const midY = y0 + sh * 0.5;
  const by = (equip) => items.filter((it) => it.equip === equip);
  const one = (equip) => by(equip)[0] || null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  if (simId === 'plane-mirror') {
    const glass = one('glassPlate');
    const candles = by('candle');
    if (!glass || candles.length < 1) return null;
    const obj = candles.reduce((a, b) => (Math.abs(a.x - glass.x) >= Math.abs(b.x - glass.x) ? a : b));
    const dist = Math.abs(obj.x - glass.x);
    const d = clamp(Math.round(dist / Math.max(8, sw) * 24), 4, 30);
    return { d, h: 8 };
  }
  if (simId === 'convex-lens') {
    const lens = one('convexLens');
    const candle = one('candle');
    const screen = one('screen');
    if (!lens || !candle) return null;
    const uPx = Math.abs(candle.x - lens.x);
    const u = clamp(Math.round(uPx / Math.max(8, sw) * 60), 5, 60);
    const out = { u, f: 15, h: 6, aperture: 4 };
    if (screen) {
      const vPx = Math.abs(screen.x - lens.x);
      out.screen = clamp(Math.round(vPx / Math.max(8, sw) * 60), 5, 80);
    }
    return out;
  }
  if (simId === 'pinhole') {
    const hole = one('pinholeCard');
    const candle = one('candle');
    const screen = one('screen');
    if (!hole || !candle) return null;
    const u = clamp(Math.round(Math.abs(candle.x - hole.x) / Math.max(8, sw) * 40), 4, 40);
    const out = { u, h: 6, d: 0.4 };
    if (screen) out.v = clamp(Math.round(Math.abs(screen.x - hole.x) / Math.max(8, sw) * 40), 4, 50);
    return out;
  }
  if (simId === 'reflection') {
    const mirror = one('planeMirror');
    if (!mirror) return null;
    // Angle from how far the mirror sits above/below mid-band (teaching toy).
    const dy = mirror.y - midY;
    const theta = clamp(Math.round(40 + (dy / Math.max(1, sh * 0.35)) * 25), 0, 80);
    return { theta };
  }
  if (simId === 'refraction') {
    return { theta: 35, n1: 1, n2: 1.5 };
  }
  if (simId === 'lever') {
    const weights = by('weight');
    if (weights.length < 2) return null;
    const sorted = [...weights].sort((a, b) => a.x - b.x);
    const span = Math.max(40, sw * 0.5);
    const left = clamp((sorted[0].x - (x0 + sw * 0.5)) / span, -1, 0);
    const right = clamp((sorted[1].x - (x0 + sw * 0.5)) / span, 0, 1);
    return {
      F1: 4,
      F2: 6,
      L1: clamp(Math.round(Math.abs(left) * 10) / 10 || 0.3, 0.1, 1),
      L2: clamp(Math.round(Math.abs(right) * 10) / 10 || 0.2, 0.1, 1),
    };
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

/**
 * Shared accordion geometry for draw + hit.
 */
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

function drawSelectionHalo(ctx, it) {
  const def = EQUIPMENT[it.equip];
  const hw = Math.max(18, (def?.w || 40) * 0.55);
  const hh = Math.max(18, (def?.h || 40) * 0.55);
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([]);
  ctx.strokeRect(it.x - hw - 5, it.y - hh - 5, hw * 2 + 10, hh * 2 + 10);
  // Corner ticks (GeoGebra-ish selection).
  const tick = 7;
  const x0 = it.x - hw - 5;
  const y0 = it.y - hh - 5;
  const x1 = x0 + hw * 2 + 10;
  const y1 = y0 + hh * 2 + 10;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + tick); ctx.lineTo(x0, y0); ctx.lineTo(x0 + tick, y0);
  ctx.moveTo(x1 - tick, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + tick);
  ctx.moveTo(x0, y1 - tick); ctx.lineTo(x0, y1); ctx.lineTo(x0 + tick, y1);
  ctx.moveTo(x1 - tick, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - tick);
  ctx.stroke();
  ctx.restore();
}

function drawRunBar(ctx, w, h, state, lang) {
  const barY = h - 48;
  const barX = TOOLBAR_W + 12;
  const barW = w - TOOLBAR_W - 24;
  ctx.fillStyle = state.live ? 'rgba(30,107,58,0.12)' : 'rgba(29,78,137,0.12)';
  ctx.fillRect(barX, barY, barW, 36);
  ctx.strokeStyle = state.live ? '#1e6b3a' : SEC;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, 35);

  const label = state.live
    ? L(lang, `实验中：${state.match?.title?.zh || ''}`, `Running: ${state.match?.title?.en || ''}`)
    : L(lang, `可做：${state.match.title.zh}`, `Ready: ${state.match.title.en}`);
  ctx.fillStyle = state.live ? '#1e6b3a' : SEC;
  ctx.font = '12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, barX + 12, barY + 18);

  const btnW = lang === 'zh' ? 88 : 108;
  const btnH = 26;
  const btnX = barX + barW - btnW - 8;
  const btnY = barY + 5;
  ctx.fillStyle = state.live ? PAPER : SEC;
  ctx.strokeStyle = state.live ? '#1e6b3a' : SEC;
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeRect(btnX + 0.5, btnY + 0.5, btnW - 1, btnH - 1);
  ctx.fillStyle = state.live ? '#1e6b3a' : PAPER;
  ctx.font = 'bold 12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    state.live ? L(lang, '停止实验', 'Stop') : L(lang, '开始实验', 'Run experiment'),
    btnX + btnW / 2,
    btnY + btnH / 2 + 0.5,
  );
  state.runBtn = { x: btnX, y: btnY, w: btnW, h: btnH };
}

/**
 * @param {object|null} liveDraw — optional { sim, params, d, ui } to paint the live model in the stage.
 */
export function drawFreeLab(ctx, w, h, state, lang, liveDraw = null) {
  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, w, h);

  const stage = canvasStageRect(w, h);

  if (liveDraw?.sim) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(stage.x0, stage.y0, stage.sw, stage.sh);
    ctx.clip();
    ctx.translate(stage.x0, stage.y0);
    try {
      liveDraw.sim.draw(ctx, stage.sw, stage.sh, liveDraw.params, liveDraw.d, liveDraw.ui);
    } catch {
      ctx.fillStyle = MUTED;
      ctx.font = '12px sans-serif';
      ctx.fillText(L(lang, '仿真绘制失败', 'Sim draw failed'), 16, 24);
    }
    ctx.restore();
  } else {
    // Empty bench table.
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

    for (const it of state.items) {
      if (it.id === state.selectedId) drawSelectionHalo(ctx, it);
      drawEquipment(ctx, it.equip, it.x, it.y, { lit: it.equip === 'candle' });
    }
  }

  ctx.fillStyle = INK;
  ctx.font = 'bold 13px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(L(lang, '画布', 'Canvas'), TOOLBAR_W + 16, 22);
  ctx.fillStyle = MUTED;
  ctx.font = '12px sans-serif';
  ctx.fillText(
    state.live
      ? L(lang, '拖动手柄调参数；点「停止实验」回到摆放', 'Drag handles to tune; Stop returns to build')
      : L(lang, '从左侧拖入器材；凑齐课本套装后点「开始实验」', 'Drag gear from the left; Run when a textbook set matches'),
    TOOLBAR_W + 16,
    40,
  );

  // Toolbar panel.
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

  state.match = detectAssembly(state.items);
  if (state.match || state.live) {
    if (!state.match && state.live) {
      state.match = { simId: state.live.simId, title: GUIDED_LAYOUTS[state.live.simId]?.title || { zh: state.live.simId, en: state.live.simId }, score: 1 };
    }
    if (state.match) drawRunBar(ctx, w, h, state, lang);
  } else {
    state.runBtn = null;
  }

  if (state.drag && !state.live) {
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

function hitRunBtn(state, x, y) {
  const b = state.runBtn;
  if (!b) return false;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

/**
 * @returns {{ consumed: boolean, changed: boolean, action?: 'run'|'stop', liveEv?: object }}
 */
export function freeLabPointer(ev, state, w, h) {
  const { type, x, y } = ev;
  const layout = toolbarLayout(state, h);
  const stage = canvasStageRect(w, h);

  if (type === 'down') {
    if (hitRunBtn(state, x, y)) {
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
      if (!state.live && layout.body && y >= layout.body.y && y < layout.body.y + layout.body.h) {
        for (const row of layout.rows) {
          if (row.bottom < layout.body.y || row.top > layout.body.y + layout.body.h) continue;
          const inRow = y >= row.top && y < row.bottom && x < TOOLBAR_W;
          if (inRow || hitScaledEquip(row.equip, row.x, row.y, x, y)) {
            state.drag = { fromToolbar: row.equip, equip: row.equip, px: x, py: y };
            state.selectedId = null;
            return { consumed: true, changed: true };
          }
        }
      }
      return { consumed: true, changed: false };
    }

    // Live sim: forward pointer into stage local coords.
    if (state.live?.sim?.pointer) {
      if (x >= stage.x0 && y >= stage.y0 && x <= stage.x0 + stage.sw && y <= stage.y0 + stage.sh) {
        return {
          consumed: true,
          changed: false,
          liveEv: {
            type: 'down',
            x: x - stage.x0,
            y: y - stage.y0,
          },
        };
      }
      return { consumed: false, changed: false };
    }

    // Build mode: select / drag stage items.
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

  if (type === 'move') {
    if (state.live?.sim?.pointer && state.live.ui?.drag) {
      return {
        consumed: true,
        changed: false,
        liveEv: { type: 'move', x: x - stage.x0, y: y - stage.y0 },
      };
    }
    if (state.drag) {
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
    return { consumed: false, changed: false };
  }

  if (type === 'up') {
    if (state.live?.sim?.pointer) {
      const had = !!state.live.ui?.drag;
      return {
        consumed: had,
        changed: had,
        liveEv: { type: 'up', x: x - stage.x0, y: y - stage.y0 },
      };
    }
    if (state.drag) {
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
  state.scroll = 0;
  state.selectedId = null;
  state.live = null;
  state.runBtn = null;
}

export function stopCanvasLive(state) {
  if (state.live) state.live.ui = { drag: null, wrong: false };
  state.live = null;
}

export function deleteSelected(state) {
  if (!state.selectedId || state.live) return false;
  state.items = state.items.filter((e) => e.id !== state.selectedId);
  state.selectedId = null;
  return true;
}
