/**
 * Guided Experiment setup: dashed slots + tray drag. Completing placement unlocks the live sim.
 */

import { EQUIPMENT, drawEquipment, hitEquipment, BENCH, INK, MUTED, SEC, RAY, PAPER } from './equipment.js?v=__BUILD__';
import { guidedLayoutFor } from './guided-layouts.js?v=__BUILD__';

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

/** Create fresh setup state for a sim (or null if no guided layout). */
export function createGuidedState(simId) {
  const layout = guidedLayoutFor(simId);
  if (!layout) return null;
  return {
    simId,
    complete: false,
    /** @type {Record<string, string|null>} slotId → equipId */
    placed: Object.fromEntries(layout.slots.map((s) => [s.id, null])),
    /** tray tokens still available (equip ids, duplicates allowed) */
    tray: layout.tray.slice(),
    /** { kind:'tray'|'slot', index?, slotId?, equip } | null */
    drag: null,
  };
}

export function guidedIsComplete(state) {
  if (!state) return true;
  const layout = guidedLayoutFor(state.simId);
  if (!layout) return true;
  return layout.slots.every((s) => state.placed[s.id] === s.equip);
}

function slotXY(slot, w, h) {
  return { x: slot.x * w, y: slot.y * h };
}

function trayOrigin(w, h) {
  return { x: 16, y: h - 56, gap: 52 };
}

export function drawGuidedBench(ctx, w, h, state, lang) {
  const layout = guidedLayoutFor(state.simId);
  if (!layout) return;

  ctx.fillStyle = BENCH;
  ctx.fillRect(0, 0, w, h);

  // Table top band.
  ctx.fillStyle = '#f7f1e6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  const tableY = h * 0.78;
  ctx.beginPath();
  ctx.moveTo(24, tableY);
  ctx.lineTo(w - 24, tableY);
  ctx.lineTo(w - 40, h - 70);
  ctx.lineTo(40, h - 70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = 'bold 13px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(L(lang, layout.title.zh, layout.title.en), 16, 22);

  ctx.fillStyle = MUTED;
  ctx.font = '12px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
  ctx.fillText(
    state.complete
      ? L(lang, '器材已就位 — 实验可运行', 'Setup complete — experiment unlocked')
      : L(lang, '把下方器材拖入虚线标记位', 'Drag tray gear into the dashed slots'),
    16,
    42,
  );

  // Slots.
  for (const slot of layout.slots) {
    const { x, y } = slotXY(slot, w, h);
    const def = EQUIPMENT[slot.equip];
    const hw = (def?.w || 40) * 0.55;
    const hh = (def?.h || 40) * 0.55;
    const filled = state.placed[slot.id];
    ctx.save();
    ctx.setLineDash(filled ? [] : [5, 4]);
    ctx.strokeStyle = filled ? SEC : MUTED;
    ctx.lineWidth = filled ? 1.6 : 1.3;
    ctx.strokeRect(x - hw, y - hh, hw * 2, hh * 2);
    ctx.setLineDash([]);
    ctx.restore();

    const lab = slot.label ? L(lang, slot.label.zh, slot.label.en) : '';
    if (lab) {
      ctx.fillStyle = MUTED;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lab, x, y + hh + 12);
    }
    if (filled) drawEquipment(ctx, filled, x, y, { lit: filled === 'candle' });
  }

  // Tray.
  const tray = trayOrigin(w, h);
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(8, h - 78, w - 16, 70);
  ctx.strokeRect(8, h - 78, w - 16, 70);
  ctx.fillStyle = MUTED;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(L(lang, '器材盘', 'Tray'), 16, h - 64);

  state.tray.forEach((equipId, i) => {
    const x = tray.x + 28 + i * tray.gap;
    const y = h - 32;
    drawEquipment(ctx, equipId, x, y, { lit: equipId === 'candle' });
  });

  // Dragging ghost.
  if (state.drag && state.drag.px != null) {
    drawEquipment(ctx, state.drag.equip, state.drag.px, state.drag.py, {
      lit: state.drag.equip === 'candle',
    });
  }

  if (!state.complete) {
    ctx.fillStyle = RAY;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(L(lang, '未完成', 'Incomplete'), w - 16, 22);
  }
}

/**
 * Pointer handler for guided setup.
 * @returns {{ consumed: boolean, changed: boolean }}
 */
export function guidedPointer(ev, state, w, h) {
  if (!state || state.complete) return { consumed: false, changed: false };
  const layout = guidedLayoutFor(state.simId);
  if (!layout) return { consumed: false, changed: false };

  const { type, x, y } = ev;
  let changed = false;

  if (type === 'down') {
    // Tray hit (rightmost first).
    const tray = trayOrigin(w, h);
    for (let i = state.tray.length - 1; i >= 0; i--) {
      const tx = tray.x + 28 + i * tray.gap;
      const ty = h - 32;
      if (hitEquipment(state.tray[i], tx, ty, x, y)) {
        state.drag = { kind: 'tray', index: i, equip: state.tray[i], px: x, py: y };
        return { consumed: true, changed: false };
      }
    }
    // Filled slot hit → pick up.
    for (const slot of layout.slots) {
      const filled = state.placed[slot.id];
      if (!filled) continue;
      const { x: sx, y: sy } = slotXY(slot, w, h);
      if (hitEquipment(filled, sx, sy, x, y)) {
        state.placed[slot.id] = null;
        state.drag = { kind: 'slot', slotId: slot.id, equip: filled, px: x, py: y };
        changed = true;
        return { consumed: true, changed };
      }
    }
    return { consumed: false, changed: false };
  }

  if (type === 'move' && state.drag) {
    state.drag.px = x;
    state.drag.py = y;
    return { consumed: true, changed: true };
  }

  if (type === 'up' && state.drag) {
    const drag = state.drag;
    state.drag = null;
    // Find nearest matching empty slot.
    let best = null;
    let bestD = 48;
    for (const slot of layout.slots) {
      if (state.placed[slot.id]) continue;
      if (slot.equip !== drag.equip) continue;
      const { x: sx, y: sy } = slotXY(slot, w, h);
      const d = Math.hypot(sx - x, sy - y);
      if (d < bestD) {
        bestD = d;
        best = slot;
      }
    }
    if (best) {
      state.placed[best.id] = drag.equip;
      if (drag.kind === 'tray') state.tray.splice(drag.index, 1);
      changed = true;
    } else if (drag.kind === 'tray') {
      // return to tray — already there
    } else if (drag.kind === 'slot') {
      // put back into tray
      state.tray.push(drag.equip);
      changed = true;
    }
    state.complete = guidedIsComplete(state);
    return { consumed: true, changed: true };
  }

  return { consumed: false, changed };
}

export function resetGuidedState(state) {
  if (!state) return null;
  return createGuidedState(state.simId);
}
