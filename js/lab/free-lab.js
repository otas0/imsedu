/**
 * Free junior lab canvas: toolbar of all registered gear + open stage.
 * Recognized assemblies light a readout; physics stays on public teaching relations.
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

const TOOLBAR_W = 156;
const HEADER_H = 30;
const ROW_H = 56;
const ICON_SCALE = 0.52;
const PAD_X = 10;
const BODY_PAD = 6;

export function freeLabToolbarWidth() {
  return TOOLBAR_W;
}

/**
 * Shared accordion geometry for draw + hit.
 * @returns {{
 *   headers: { id: string, y: number, h: number, open: boolean, label: string }[],
 *   rows: { id: string, x: number, y: number, equip: string }[],
 *   body: { y: number, h: number, contentH: number } | null,
 * }}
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
    // Reserve room for remaining closed headers below.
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

export function drawFreeLab(ctx, w, h, state, lang) {
  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, w, h);

  // Stage table.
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

  ctx.fillStyle = INK;
  ctx.font = 'bold 13px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(L(lang, '自由实验室', 'Free lab'), TOOLBAR_W + 16, 22);
  ctx.fillStyle = MUTED;
  ctx.font = '12px sans-serif';
  ctx.fillText(
    L(lang, '从左侧拖入器材；凑齐一套课本实验器材会提示可做的实验', 'Drag gear from the left; matching a textbook set hints the experiment'),
    TOOLBAR_W + 16,
    40,
  );

  // Items on stage.
  for (const it of state.items) {
    drawEquipment(ctx, it.equip, it.x, it.y, { lit: it.equip === 'candle' });
  }

  // Toolbar panel.
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(0, 0, TOOLBAR_W, h);
  ctx.strokeRect(0, 0, TOOLBAR_W, h);

  const layout = toolbarLayout(state, h, lang);

  // Headers (accordion).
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
    const chev = hdr.open ? '▼' : '▶';
    ctx.fillText(`${chev}  ${hdr.label}`, 10, hdr.y + hdr.h / 2);
  }

  // Open section body (clipped).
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

    // Scroll hint when body overflows.
    if (layout.body.contentH > layout.body.h + 1) {
      ctx.fillStyle = 'rgba(94,88,78,0.55)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('↕', TOOLBAR_W / 2, layout.body.y + layout.body.h - 2);
    }
    ctx.restore();
  }

  // Match banner.
  state.match = detectAssembly(state.items);
  if (state.match) {
    ctx.fillStyle = 'rgba(29,78,137,0.12)';
    ctx.fillRect(TOOLBAR_W + 12, h - 48, w - TOOLBAR_W - 24, 32);
    ctx.fillStyle = SEC;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      L(lang, `可做：${state.match.title.zh}`, `Ready for: ${state.match.title.en}`),
      TOOLBAR_W + 20,
      h - 28,
    );
  }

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

export function freeLabPointer(ev, state, w, h) {
  const { type, x, y } = ev;
  const layout = toolbarLayout(state, h);

  if (type === 'down') {
    // Accordion headers: toggle open / switch section.
    if (x < TOOLBAR_W) {
      for (const hdr of layout.headers) {
        if (y >= hdr.y && y < hdr.y + hdr.h) {
          if (state.group === hdr.id) {
            state.group = null;
          } else {
            state.group = hdr.id;
            state.scroll = 0;
          }
          return { consumed: true, changed: true };
        }
      }
      // Gear in open body.
      if (layout.body && y >= layout.body.y && y < layout.body.y + layout.body.h) {
        for (const row of layout.rows) {
          if (row.bottom < layout.body.y || row.top > layout.body.y + layout.body.h) continue;
          const inRow = y >= row.top && y < row.bottom && x < TOOLBAR_W;
          if (inRow || hitScaledEquip(row.equip, row.x, row.y, x, y)) {
            state.drag = { fromToolbar: row.equip, equip: row.equip, px: x, py: y };
            return { consumed: true, changed: false };
          }
        }
      }
    }
    // Stage items (topmost).
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (hitEquipment(it.equip, it.x, it.y, x, y)) {
        state.drag = { itemId: it.id, equip: it.equip, px: x, py: y, ox: it.x, oy: it.y };
        state.items.splice(i, 1);
        state.items.push(it);
        return { consumed: true, changed: true };
      }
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
        state.items.push({ id: uid(), equip: drag.equip, x, y });
      }
      return { consumed: true, changed: true };
    }
    if (drag.itemId) {
      const it = state.items.find((e) => e.id === drag.itemId);
      if (it) {
        if (x < TOOLBAR_W) {
          state.items = state.items.filter((e) => e.id !== drag.itemId);
        } else {
          it.x = x;
          it.y = y;
        }
      }
      return { consumed: true, changed: true };
    }
  }

  // Wheel-like scroll via pointer move with no drag is not available; support
  // vertical drag on the body gutter through a dedicated scroll gesture:
  if (type === 'wheel' && x < TOOLBAR_W && layout.body) {
    const max = Math.max(0, layout.body.contentH - layout.body.h);
    state.scroll = Math.max(0, Math.min(max, state.scroll + (ev.dy || 0)));
    return { consumed: true, changed: true };
  }

  return { consumed: false, changed: false };
}

/** Apply toolbar scroll delta (from wheel events on the stage canvas). */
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
}
