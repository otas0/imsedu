/**
 * Junior lab equipment registry (optics / mechanics / fluids / circuits / measure).
 * English is the source language for comments. Labels follow `lang`.
 * University / modern abstract gear is intentionally out of scope.
 */

import { hit as kitHit } from '../sims/kit.js?v=__BUILD__';

export const INK = '#1c1c1c';
export const MUTED = '#5e584e';
export const RAY = '#c4491d';
export const SEC = '#1d4e89';
export const PAPER = '#fffdf8';
export const BENCH = '#f3efe6';

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

/** @typedef {{ id: string, group: string, label: (lang: string) => string, w: number, h: number, draw: Function, tags?: string[] }} EquipDef */

/** @type {Record<string, EquipDef>} */
export const EQUIPMENT = {
  candle: {
    id: 'candle', group: 'optics', w: 36, h: 56, tags: ['light', 'object'],
    label: (lang) => L(lang, '蜡烛', 'Candle'),
    draw: (ctx, x, y, o = {}) => {
      const lit = o.lit !== false;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      roundRect(ctx, -8, -28, 16, 36, 3);
      ctx.fill();
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = '#ffe0c2';
        ctx.strokeStyle = RAY;
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.bezierCurveTo(6, -34, 4, -28, 0, -28);
        ctx.bezierCurveTo(-4, -28, -6, -34, 0, -42);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  glassPlate: {
    id: 'glassPlate', group: 'optics', w: 18, h: 70, tags: ['mirror', 'optics'],
    label: (lang) => L(lang, '玻璃板', 'Glass plate'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(160,190,210,0.35)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-4, -34, 8, 68);
      ctx.strokeRect(-4, -34, 8, 68);
      ctx.restore();
    },
  },
  planeMirror: {
    id: 'planeMirror', group: 'optics', w: 18, h: 70, tags: ['mirror'],
    label: (lang) => L(lang, '平面镜', 'Plane mirror'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#dfe8f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-3, -34, 6, 68);
      ctx.strokeRect(-3, -34, 6, 68);
      for (let i = -30; i < 30; i += 8) {
        ctx.beginPath();
        ctx.moveTo(3, i);
        ctx.lineTo(9, i + 4);
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  convexLens: {
    id: 'convexLens', group: 'optics', w: 28, h: 64, tags: ['lens'],
    label: (lang) => L(lang, '凸透镜', 'Convex lens'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(180,210,230,0.35)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(12, 0, 0, 30);
      ctx.quadraticCurveTo(-12, 0, 0, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  },
  concaveLens: {
    id: 'concaveLens', group: 'optics', w: 28, h: 64, tags: ['lens'],
    label: (lang) => L(lang, '凹透镜', 'Concave lens'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.quadraticCurveTo(2, 0, -8, 28);
      ctx.moveTo(8, -28);
      ctx.quadraticCurveTo(-2, 0, 8, 28);
      ctx.stroke();
      ctx.restore();
    },
  },
  screen: {
    id: 'screen', group: 'optics', w: 40, h: 56, tags: ['optics'],
    label: (lang) => L(lang, '光屏', 'Screen'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#f3efe4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-4, -26, 8, 52);
      ctx.strokeRect(-4, -26, 8, 52);
      ctx.beginPath();
      ctx.moveTo(4, -26);
      ctx.lineTo(14, -20);
      ctx.lineTo(14, 26);
      ctx.lineTo(4, 26);
      ctx.closePath();
      ctx.fillStyle = '#e8e2d4';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  },
  pinholeCard: {
    id: 'pinholeCard', group: 'optics', w: 36, h: 56, tags: ['optics'],
    label: (lang) => L(lang, '小孔纸板', 'Pinhole card'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#2a2a2a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-6, -28, 12, 56);
      ctx.strokeRect(-6, -28, 12, 56);
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  },
  opticalRail: {
    id: 'opticalRail', group: 'optics', w: 160, h: 24, tags: ['bench'],
    label: (lang) => L(lang, '光具座', 'Optical bench'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#d8d2c6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      roundRect(ctx, -70, -6, 140, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  },
  block: {
    id: 'block', group: 'mechanics', w: 48, h: 36, tags: ['mass'],
    label: (lang) => L(lang, '木块', 'Block'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-20, -12, 40, 24);
      ctx.strokeRect(-20, -12, 40, 24);
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath();
      ctx.moveTo(20, -12);
      ctx.lineTo(28, -18);
      ctx.lineTo(28, 6);
      ctx.lineTo(20, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  },
  weight: {
    id: 'weight', group: 'mechanics', w: 28, h: 32, tags: ['mass'],
    label: (lang) => L(lang, '砝码', 'Weight'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#c8c4bc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-10, -8, 20, 20);
      ctx.strokeRect(-10, -8, 20, 20);
      ctx.beginPath();
      ctx.arc(0, -12, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
  },
  lever: {
    id: 'lever', group: 'mechanics', w: 140, h: 28, tags: ['machine'],
    label: (lang) => L(lang, '杠杆', 'Lever'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-60, 0);
      ctx.lineTo(60, 0);
      ctx.stroke();
      ctx.fillStyle = '#ddd8ce';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(12, 4);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  },
  pulley: {
    id: 'pulley', group: 'mechanics', w: 40, h: 40, tags: ['machine'],
    label: (lang) => L(lang, '滑轮', 'Pulley'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.restore();
    },
  },
  springScale: {
    id: 'springScale', group: 'mechanics', w: 36, h: 72, tags: ['measure', 'force'],
    label: (lang) => L(lang, '弹簧测力计', 'Spring scale'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-10, -32, 20, 52);
      ctx.strokeRect(-10, -32, 20, 52);
      ctx.beginPath();
      let yy = -28;
      for (let i = 0; i < 6; i++) {
        ctx.moveTo(0, yy);
        ctx.quadraticCurveTo(i % 2 ? 8 : -8, yy + 4, 0, yy + 8);
        yy += 8;
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, 22);
      ctx.lineTo(6, 22);
      ctx.lineTo(0, 30);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    },
  },
  surface: {
    id: 'surface', group: 'mechanics', w: 140, h: 24, tags: ['friction'],
    label: (lang) => L(lang, '桌面', 'Surface'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-60, 0);
      ctx.lineTo(60, 0);
      ctx.stroke();
      for (let i = -56; i < 60; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - 5, 6);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  beaker: {
    id: 'beaker', group: 'fluids', w: 48, h: 56, tags: ['liquid'],
    label: (lang) => L(lang, '烧杯', 'Beaker'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-18, -22);
      ctx.lineTo(-18, 20);
      ctx.lineTo(18, 20);
      ctx.lineTo(18, -22);
      ctx.stroke();
      const level = o.level == null ? 0.55 : o.level;
      const ly = 20 - level * 38;
      ctx.fillStyle = 'rgba(29,78,137,0.18)';
      ctx.fillRect(-16.5, ly, 33, 20 - ly);
      ctx.strokeStyle = SEC;
      ctx.beginPath();
      ctx.moveTo(-16.5, ly);
      ctx.lineTo(16.5, ly);
      ctx.stroke();
      ctx.restore();
    },
  },
  cylinder: {
    id: 'cylinder', group: 'fluids', w: 36, h: 64, tags: ['liquid', 'measure'],
    label: (lang) => L(lang, '量筒', 'Graduated cylinder'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -28);
      ctx.lineTo(-12, 24);
      ctx.quadraticCurveTo(0, 30, 12, 24);
      ctx.lineTo(12, -28);
      ctx.stroke();
      for (let i = 1; i <= 4; i++) {
        const yy = 20 - i * 10;
        ctx.beginPath();
        ctx.moveTo(4, yy);
        ctx.lineTo(11, yy);
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (o.level != null) {
        const ly = 24 - o.level * 48;
        ctx.fillStyle = 'rgba(29,78,137,0.2)';
        ctx.fillRect(-10.5, ly, 21, 24 - ly);
      }
      ctx.restore();
    },
  },
  overflowCan: {
    id: 'overflowCan', group: 'fluids', w: 56, h: 56, tags: ['liquid'],
    label: (lang) => L(lang, '溢水杯', 'Overflow can'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, -20);
      ctx.lineTo(-20, 20);
      ctx.lineTo(16, 20);
      ctx.lineTo(16, -8);
      ctx.lineTo(28, -2);
      ctx.lineTo(28, 4);
      ctx.lineTo(16, -2);
      ctx.lineTo(16, -20);
      ctx.stroke();
      ctx.fillStyle = 'rgba(29,78,137,0.16)';
      ctx.fillRect(-18, 0, 32, 18);
      ctx.restore();
    },
  },
  cell: {
    id: 'cell', group: 'circuits', w: 36, h: 36, tags: ['power'],
    label: (lang) => L(lang, '电源', 'Cell'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(-6, 10);
      ctx.moveTo(2, -16);
      ctx.lineTo(2, 16);
      ctx.stroke();
      ctx.fillStyle = RAY;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', -14, -2);
      ctx.restore();
    },
  },
  switch: {
    id: 'switch', group: 'circuits', w: 44, h: 28, tags: ['circuit'],
    label: (lang) => L(lang, '开关', 'Switch'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-12, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(12, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      if (o.closed) ctx.lineTo(12, 0);
      else ctx.lineTo(8, -10);
      ctx.stroke();
      ctx.restore();
    },
  },
  lamp: {
    id: 'lamp', group: 'circuits', w: 32, h: 32, tags: ['circuit'],
    label: (lang) => L(lang, '小灯泡', 'Lamp'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      if (o.lit) {
        ctx.fillStyle = 'rgba(244, 196, 48, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = o.lit ? '#f4c430' : PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(-6, 6);
      ctx.lineTo(6, -6);
      ctx.stroke();
      ctx.restore();
    },
  },
  resistor: {
    id: 'resistor', group: 'circuits', w: 48, h: 24, tags: ['circuit'],
    label: (lang) => L(lang, '电阻', 'Resistor'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-16, -7, 32, 14);
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-16, 0);
      ctx.moveTo(16, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      ctx.restore();
    },
  },
  rheostat: {
    id: 'rheostat', group: 'circuits', w: 56, h: 28, tags: ['circuit'],
    label: (lang) => L(lang, '滑动变阻器', 'Rheostat'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-20, -7, 40, 14);
      ctx.beginPath();
      ctx.moveTo(4, -16);
      ctx.lineTo(4, -7);
      ctx.stroke();
      ctx.restore();
    },
  },
  ammeter: {
    id: 'ammeter', group: 'circuits', w: 32, h: 32, tags: ['meter'],
    label: (lang) => L(lang, '电流表', 'Ammeter'),
    draw: (ctx, x, y) => meter(ctx, x, y, 'A'),
  },
  voltmeter: {
    id: 'voltmeter', group: 'circuits', w: 32, h: 32, tags: ['meter'],
    label: (lang) => L(lang, '电压表', 'Voltmeter'),
    draw: (ctx, x, y) => meter(ctx, x, y, 'V'),
  },
  wire: {
    id: 'wire', group: 'circuits', w: 48, h: 16, tags: ['circuit'],
    label: (lang) => L(lang, '导线', 'Wire'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      ctx.restore();
    },
  },
  barMagnet: {
    id: 'barMagnet', group: 'em', w: 64, h: 28, tags: ['magnet'],
    label: (lang) => L(lang, '条形磁铁', 'Bar magnet'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(196,73,29,0.2)';
      ctx.fillRect(-24, -10, 24, 20);
      ctx.fillStyle = 'rgba(29,78,137,0.2)';
      ctx.fillRect(0, -10, 24, 20);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-24, -10, 48, 20);
      ctx.fillStyle = RAY;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', -12, 4);
      ctx.fillStyle = SEC;
      ctx.fillText('S', 12, 4);
      ctx.restore();
    },
  },
  ruler: {
    id: 'ruler', group: 'measure', w: 120, h: 24, tags: ['measure'],
    label: (lang) => L(lang, '刻度尺', 'Ruler'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-50, -8, 100, 16);
      ctx.strokeRect(-50, -8, 100, 16);
      for (let i = 0; i <= 10; i++) {
        const xx = -50 + i * 10;
        ctx.beginPath();
        ctx.moveTo(xx, -8);
        ctx.lineTo(xx, i % 5 === 0 ? 4 : 0);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  stopwatch: {
    id: 'stopwatch', group: 'measure', w: 40, h: 40, tags: ['measure'],
    label: (lang) => L(lang, '秒表', 'Stopwatch'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, 2);
      ctx.lineTo(8, 6);
      ctx.stroke();
      ctx.restore();
    },
  },
  balance: {
    id: 'balance', group: 'measure', w: 80, h: 48, tags: ['measure'],
    label: (lang) => L(lang, '天平', 'Balance'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 16);
      ctx.moveTo(-16, 16);
      ctx.lineTo(16, 16);
      ctx.moveTo(-28, -8);
      ctx.lineTo(28, -8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-28, 0, 8, Math.PI, 0);
      ctx.arc(28, 0, 8, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    },
  },
  thermometer: {
    id: 'thermometer', group: 'measure', w: 24, h: 64, tags: ['measure', 'thermal'],
    label: (lang) => L(lang, '温度计', 'Thermometer'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.fillStyle = RAY;
      ctx.beginPath();
      ctx.arc(0, 18, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    },
  },
};

export const EQUIPMENT_IDS = Object.keys(EQUIPMENT);

export const EQUIPMENT_GROUPS = [
  { id: 'optics', zh: '光学', en: 'Optics' },
  { id: 'mechanics', zh: '力学', en: 'Mechanics' },
  { id: 'fluids', zh: '流体', en: 'Fluids' },
  { id: 'circuits', zh: '电路', en: 'Circuits' },
  { id: 'em', zh: '电磁', en: 'EM' },
  { id: 'measure', zh: '测量', en: 'Measure' },
];

export function equipmentByGroup(groupId) {
  return EQUIPMENT_IDS.filter((id) => EQUIPMENT[id].group === groupId);
}

export function drawEquipment(ctx, id, x, y, opts = {}) {
  const def = EQUIPMENT[id];
  if (!def) return;
  def.draw(ctx, x, y, opts);
  if (opts.label) {
    ctx.save();
    ctx.fillStyle = opts.labelFill || INK;
    ctx.font = '11px "IBM Plex Sans", "Source Han Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(typeof opts.label === 'string' ? opts.label : def.label(opts.lang || 'zh'), x, y + def.h / 2 - 4);
    ctx.restore();
  }
}

export function hitEquipment(id, x, y, px, py) {
  const def = EQUIPMENT[id];
  if (!def) return false;
  const r = Math.max(def.w, def.h) * 0.45;
  return kitHit(x, y, px, py, Math.max(18, r));
}

function meter(ctx, x, y, letter) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, 1);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
