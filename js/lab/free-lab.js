/**
 * Free junior lab canvas: toolbar of all registered gear + open stage.
 * Recognized assemblies light a readout; physics stays on public teaching relations.
 */

import {
  EQUIPMENT, EQUIPMENT_GROUPS, equipmentByGroup, drawEquipment, hitEquipment,
  BENCH, INK, MUTED, SEC, RAY, PAPER,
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
    group: 'optics',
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

const TOOLBAR_W = 112;

export function freeLabToolbarWidth() {
  return TOOLBAR_W;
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
  ctx.fillText(L(lang, '从左侧拖入器材；凑齐一套课本实验器材会提示可做的实验', 'Drag gear from the left; matching a textbook set hints the experiment'), TOOLBAR_W + 16, 40);

  // Items on stage.
  for (const it of state.items) {
    drawEquipment(ctx, it.equip, it.x, it.y, { lit: it.equip === 'candle' });
  }

  // Toolbar.
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(0, 0, TOOLBAR_W, h);
  ctx.strokeRect(0, 0, TOOLBAR_W, h);

  let gy = 12;
  for (const g of EQUIPMENT_GROUPS) {
    const ids = equipmentByGroup(g.id);
    if (!ids.length) continue;
    const on = state.group === g.id;
    ctx.fillStyle = on ? SEC : MUTED;
    ctx.font = `${on ? 'bold ' : ''}10px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(L(lang, g.zh, g.en), 8, gy + 8);
    gy += 16;
    if (!on) continue;
    ids.forEach((id, i) => {
      const x = 28 + (i % 2) * 48;
      const y = gy + 22 + Math.floor(i / 2) * 48;
      if (y > h - 20) return;
      drawEquipment(ctx, id, x, y, { lit: false });
    });
    gy += Math.ceil(ids.length / 2) * 48 + 8;
  }

  // Match banner.
  state.match = detectAssembly(state.items);
  if (state.match) {
    ctx.fillStyle = 'rgba(29,78,137,0.12)';
    ctx.fillRect(TOOLBAR_W + 12, h - 48, w - TOOLBAR_W - 24, 32);
    ctx.fillStyle = SEC;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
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

export function freeLabPointer(ev, state, w, h) {
  const { type, x, y } = ev;

  if (type === 'down') {
    // Group tabs.
    let gy = 12;
    for (const g of EQUIPMENT_GROUPS) {
      const ids = equipmentByGroup(g.id);
      if (!ids.length) continue;
      if (x < TOOLBAR_W && y >= gy && y < gy + 16) {
        state.group = g.id;
        return { consumed: true, changed: true };
      }
      gy += 16;
      if (state.group === g.id) {
        for (let i = 0; i < ids.length; i++) {
          const tx = 28 + (i % 2) * 48;
          const ty = gy + 22 + Math.floor(i / 2) * 48;
          if (ty > h - 20) break;
          if (hitEquipment(ids[i], tx, ty, x, y)) {
            state.drag = { fromToolbar: ids[i], equip: ids[i], px: x, py: y };
            return { consumed: true, changed: false };
          }
        }
        gy += Math.ceil(ids.length / 2) * 48 + 8;
      }
    }
    // Stage items (topmost).
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (hitEquipment(it.equip, it.x, it.y, x, y)) {
        state.drag = { itemId: it.id, equip: it.equip, px: x, py: y, ox: it.x, oy: it.y };
        // move to end for z-order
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
          // drop back to toolbar = remove
          state.items = state.items.filter((e) => e.id !== drag.itemId);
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

export function clearFreeLab(state) {
  state.items = [];
  state.drag = null;
  state.match = null;
}
