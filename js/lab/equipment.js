/**
 * Junior lab equipment registry (optics / mechanics / fluids / circuits / measure).
 * English is the source language for comments. Labels follow `lang`.
 * University / modern abstract gear is intentionally out of scope.
 * Drawing stays pure Canvas 2D (2.5D extrusion / glass / shadows) — no image assets.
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

/* ── shared 2.5D helpers ─────────────────────────────────────────── */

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

function withShadow(ctx, drawFn, blur = 5, alpha = 0.18, ox = 2, oy = 3) {
  ctx.save();
  ctx.shadowColor = `rgba(28,28,28,${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = ox;
  ctx.shadowOffsetY = oy;
  drawFn();
  ctx.restore();
}

function topEllipse(ctx, cx, cy, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function glassFill(ctx, pathFn, c0, c1) {
  const g = ctx.createLinearGradient(-10, -20, 12, 24);
  g.addColorStop(0, c0);
  g.addColorStop(0.45, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  pathFn();
  ctx.fill();
}

function bevelBody(ctx, x, y, w, h, r, face, edge) {
  withShadow(ctx, () => {
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = face;
    ctx.fill();
  }, 4, 0.14);
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Top highlight edge
  ctx.strokeStyle = edge || 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1);
  ctx.lineTo(x + w - r, y + 1);
  ctx.stroke();
}

function terminalDot(ctx, x, y, fill = INK) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function meter(ctx, x, y, letter) {
  ctx.save();
  ctx.translate(x, y);
  withShadow(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#e8e4da';
    ctx.fill();
  }, 4, 0.16);
  const face = ctx.createRadialGradient(-3, -4, 2, 0, 0, 12);
  face.addColorStop(0, PAPER);
  face.addColorStop(1, '#e4e0d6');
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.strokeStyle = MUTED;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, 1);
  terminalDot(ctx, -14, 10, '#c8c4bc');
  terminalDot(ctx, 14, 10, '#c8c4bc');
  ctx.restore();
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
      // Ellipse base (holder)
      withShadow(ctx, () => {
        topEllipse(ctx, 0, 12, 11, 4, '#cfc8ba', null);
      }, 3, 0.15, 1, 2);
      topEllipse(ctx, 0, 12, 11, 4, '#d8d1c2', INK);
      // Wax body with slight taper via rounded rect + side shade
      const wax = ctx.createLinearGradient(-8, 0, 8, 0);
      wax.addColorStop(0, '#f0e8d4');
      wax.addColorStop(0.45, PAPER);
      wax.addColorStop(1, '#e4dcc8');
      withShadow(ctx, () => {
        roundRect(ctx, -7, -26, 14, 36, 3);
        ctx.fillStyle = wax;
        ctx.fill();
      }, 3, 0.12);
      roundRect(ctx, -7, -26, 14, 36, 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Wick
      ctx.strokeStyle = '#3a342c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(0, -30);
      ctx.stroke();
      if (lit) {
        const flame = ctx.createRadialGradient(0, -36, 1, 0, -34, 10);
        flame.addColorStop(0, '#fff6d0');
        flame.addColorStop(0.45, '#ffc978');
        flame.addColorStop(1, 'rgba(196,73,29,0.15)');
        ctx.fillStyle = flame;
        ctx.beginPath();
        ctx.moveTo(0, -46);
        ctx.bezierCurveTo(7, -36, 5, -28, 0, -28);
        ctx.bezierCurveTo(-5, -28, -7, -36, 0, -46);
        ctx.fill();
        ctx.strokeStyle = RAY;
        ctx.lineWidth = 1.1;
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
      withShadow(ctx, () => {
        ctx.fillStyle = 'rgba(140,180,205,0.35)';
        ctx.fillRect(-5, -34, 10, 68);
      }, 4, 0.12);
      const g = ctx.createLinearGradient(-5, 0, 5, 0);
      g.addColorStop(0, 'rgba(180,210,230,0.55)');
      g.addColorStop(0.5, 'rgba(220,240,250,0.35)');
      g.addColorStop(1, 'rgba(140,180,205,0.5)');
      ctx.fillStyle = g;
      ctx.fillRect(-5, -34, 10, 68);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-5, -34, 10, 68);
      // Specular edge
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3.5, -32);
      ctx.lineTo(-3.5, 32);
      ctx.stroke();
      ctx.restore();
    },
  },
  planeMirror: {
    id: 'planeMirror', group: 'optics', w: 18, h: 70, tags: ['mirror'],
    label: (lang) => L(lang, '平面镜', 'Plane mirror'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      // Frame
      withShadow(ctx, () => {
        ctx.fillStyle = '#b8b2a6';
        ctx.fillRect(-5, -35, 8, 70);
      }, 4, 0.14);
      const silver = ctx.createLinearGradient(-4, 0, 4, 0);
      silver.addColorStop(0, '#c8d4e0');
      silver.addColorStop(0.4, '#eef4f8');
      silver.addColorStop(1, '#a8b8c8');
      ctx.fillStyle = silver;
      ctx.fillRect(-3.5, -33, 5, 66);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-5, -35, 8, 70);
      for (let i = -30; i < 30; i += 8) {
        ctx.beginPath();
        ctx.moveTo(3, i);
        ctx.lineTo(10, i + 4);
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
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(0, -30);
        ctx.quadraticCurveTo(13, 0, 0, 30);
        ctx.quadraticCurveTo(-13, 0, 0, -30);
        ctx.closePath();
      };
      withShadow(ctx, () => {
        path();
        ctx.fillStyle = 'rgba(150,190,215,0.4)';
        ctx.fill();
      }, 4, 0.14);
      glassFill(ctx, path, 'rgba(160,200,225,0.55)', 'rgba(230,245,255,0.45)');
      path();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Inner highlight arc
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2, -22);
      ctx.quadraticCurveTo(-8, 0, -2, 22);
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
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(-9, -28);
        ctx.quadraticCurveTo(1, 0, -9, 28);
        ctx.lineTo(-5, 28);
        ctx.quadraticCurveTo(4, 0, -5, -28);
        ctx.closePath();
        ctx.moveTo(9, -28);
        ctx.quadraticCurveTo(-1, 0, 9, 28);
        ctx.lineTo(5, 28);
        ctx.quadraticCurveTo(-4, 0, 5, -28);
        ctx.closePath();
      };
      withShadow(ctx, () => {
        path();
        ctx.fillStyle = 'rgba(150,190,215,0.35)';
        ctx.fill();
      }, 3, 0.12);
      glassFill(ctx, path, 'rgba(160,200,225,0.5)', 'rgba(230,245,255,0.4)');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      path();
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
      withShadow(ctx, () => {
        ctx.fillStyle = '#e8e2d4';
        ctx.fillRect(-5, -26, 10, 52);
      }, 4, 0.14);
      const face = ctx.createLinearGradient(-5, 0, 5, 0);
      face.addColorStop(0, '#f7f2e6');
      face.addColorStop(1, '#ebe4d4');
      ctx.fillStyle = face;
      ctx.fillRect(-5, -26, 10, 52);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-5, -26, 10, 52);
      // Extruded right face
      ctx.beginPath();
      ctx.moveTo(5, -26);
      ctx.lineTo(15, -19);
      ctx.lineTo(15, 27);
      ctx.lineTo(5, 26);
      ctx.closePath();
      ctx.fillStyle = '#d9d2c2';
      ctx.fill();
      ctx.stroke();
      // Top bevel
      ctx.beginPath();
      ctx.moveTo(-5, -26);
      ctx.lineTo(5, -26);
      ctx.lineTo(15, -19);
      ctx.lineTo(5, -19);
      ctx.closePath();
      ctx.fillStyle = '#f0ebe0';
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
      withShadow(ctx, () => {
        ctx.fillStyle = '#2a2a2a';
        ctx.fillRect(-7, -28, 14, 56);
      }, 4, 0.16);
      const card = ctx.createLinearGradient(-7, 0, 7, 0);
      card.addColorStop(0, '#1a1a1a');
      card.addColorStop(0.5, '#333');
      card.addColorStop(1, '#222');
      ctx.fillStyle = card;
      ctx.fillRect(-7, -28, 14, 56);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-7, -28, 14, 56);
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    },
  },
  opticalRail: {
    id: 'opticalRail', group: 'optics', w: 160, h: 28, tags: ['bench'],
    label: (lang) => L(lang, '光具座', 'Optical bench'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      // Legs
      ctx.fillStyle = '#b8b0a2';
      ctx.fillRect(-66, 4, 8, 8);
      ctx.fillRect(58, 4, 8, 8);
      bevelBody(ctx, -72, -7, 144, 14, 3, '#d4cec2', 'rgba(255,255,255,0.45)');
      // Groove
      ctx.fillStyle = 'rgba(60,55,48,0.18)';
      roundRect(ctx, -68, -2, 136, 4, 1);
      ctx.fill();
      // Scale ticks every ~4 cm visual
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      for (let i = -60; i <= 60; i += 12) {
        ctx.beginPath();
        ctx.moveTo(i, -7);
        ctx.lineTo(i, i % 24 === 0 ? 2 : -1);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  /** Directed single beam; `props.angle` in degrees (0 = +x, screen y-down). */
  laserPen: {
    id: 'laserPen', group: 'optics', w: 56, h: 22, tags: ['light', 'ray'],
    label: (lang) => L(lang, '激光笔', 'Laser pen'),
    draw: (ctx, x, y, o = {}) => {
      const ang = ((o.angle ?? 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      withShadow(ctx, () => {
        bevelBody(ctx, -22, -6, 36, 12, 3, '#2c2c2c', 'rgba(255,255,255,0.25)');
      }, 3, 0.14);
      roundRect(ctx, -22, -6, 36, 12, 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Nose / aperture
      ctx.fillStyle = '#c4491d';
      ctx.beginPath();
      ctx.arc(16, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      // Stub beam (full scene draws the live ray)
      ctx.strokeStyle = RAY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(34, 0);
      ctx.stroke();
      ctx.restore();
    },
  },
  /** Box that emits parallel rays; `props.angle` aims the bundle. */
  parallelSource: {
    id: 'parallelSource', group: 'optics', w: 48, h: 44, tags: ['light', 'ray'],
    label: (lang) => L(lang, '平行光源', 'Parallel source'),
    draw: (ctx, x, y, o = {}) => {
      const ang = ((o.angle ?? 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      withShadow(ctx, () => {
        bevelBody(ctx, -18, -16, 28, 32, 4, '#d8e4f0', 'rgba(255,255,255,0.5)');
      }, 3, 0.12);
      roundRect(ctx, -18, -16, 28, 32, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Slit grill
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      for (const yy of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(6, yy);
        ctx.lineTo(12, yy);
        ctx.stroke();
      }
      ctx.strokeStyle = RAY;
      ctx.lineWidth = 1.6;
      for (const yy of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(14, yy);
        ctx.lineTo(28, yy);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  /** Divergent point source; `props.angle` aims the fan centre. */
  pointSource: {
    id: 'pointSource', group: 'optics', w: 36, h: 36, tags: ['light', 'ray', 'object'],
    label: (lang) => L(lang, '点光源', 'Point source'),
    draw: (ctx, x, y, o = {}) => {
      const ang = ((o.angle ?? 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#fff0c8';
        ctx.fill();
      }, 4, 0.16);
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
      glow.addColorStop(0, '#fff8e0');
      glow.addColorStop(0.55, '#ffd078');
      glow.addColorStop(1, 'rgba(196,73,29,0.2)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = RAY;
      ctx.lineWidth = 1.4;
      for (const d of [-28, -14, 0, 14, 28]) {
        const a = ang + (d * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  block: {
    id: 'block', group: 'mechanics', w: 48, h: 36, tags: ['mass'],
    label: (lang) => L(lang, '木块', 'Block'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.fillStyle = '#e4dcc8';
        ctx.fillRect(-20, -12, 40, 24);
      }, 4, 0.15);
      const wood = ctx.createLinearGradient(-20, -12, -20, 12);
      wood.addColorStop(0, '#f2ebe0');
      wood.addColorStop(1, '#ddd4c2');
      ctx.fillStyle = wood;
      ctx.fillRect(-20, -12, 40, 24);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-20, -12, 40, 24);
      // Right extrusion
      ctx.beginPath();
      ctx.moveTo(20, -12);
      ctx.lineTo(28, -18);
      ctx.lineTo(28, 6);
      ctx.lineTo(20, 12);
      ctx.closePath();
      ctx.fillStyle = '#cfc6b4';
      ctx.fill();
      ctx.stroke();
      // Top face
      ctx.beginPath();
      ctx.moveTo(-20, -12);
      ctx.lineTo(-12, -18);
      ctx.lineTo(28, -18);
      ctx.lineTo(20, -12);
      ctx.closePath();
      ctx.fillStyle = '#ebe4d6';
      ctx.fill();
      ctx.stroke();
      // Grain
      ctx.strokeStyle = 'rgba(94,88,78,0.25)';
      ctx.lineWidth = 1;
      for (let i = -8; i <= 8; i += 8) {
        ctx.beginPath();
        ctx.moveTo(-16, i);
        ctx.lineTo(16, i);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  weight: {
    id: 'weight', group: 'mechanics', w: 28, h: 32, tags: ['mass'],
    label: (lang) => L(lang, '砝码', 'Weight'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        roundRect(ctx, -10, -6, 20, 20, 2);
        ctx.fillStyle = '#b8b4ac';
        ctx.fill();
      }, 3, 0.16);
      const metal = ctx.createLinearGradient(-10, -6, 10, 14);
      metal.addColorStop(0, '#d8d4cc');
      metal.addColorStop(1, '#a8a49c');
      roundRect(ctx, -10, -6, 20, 20, 2);
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Ring
      ctx.beginPath();
      ctx.arc(0, -12, 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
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
      withShadow(ctx, () => {
        ctx.strokeStyle = '#8a8478';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-60, 0);
        ctx.lineTo(60, 0);
        ctx.stroke();
      }, 3, 0.14, 1, 2);
      const bar = ctx.createLinearGradient(0, -3, 0, 3);
      bar.addColorStop(0, '#e8e2d4');
      bar.addColorStop(0.5, '#cfc8ba');
      bar.addColorStop(1, '#b8b0a2');
      ctx.strokeStyle = bar;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-60, 0);
      ctx.lineTo(60, 0);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Fulcrum
      ctx.fillStyle = '#d4cec2';
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(12, 4);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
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
      withShadow(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fillStyle = '#d8d2c6';
        ctx.fill();
      }, 4, 0.15);
      // Rim
      const rim = ctx.createRadialGradient(-3, -4, 2, 0, 0, 15);
      rim.addColorStop(0, PAPER);
      rim.addColorStop(0.7, '#ddd6c8');
      rim.addColorStop(1, '#b8b0a2');
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fillStyle = rim;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Groove
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Hub
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#6a6458';
      ctx.fill();
      // Axle bracket
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(0, -22);
      ctx.moveTo(-6, -22);
      ctx.lineTo(6, -22);
      ctx.stroke();
      ctx.restore();
    },
  },
  springScale: {
    id: 'springScale', group: 'mechanics', w: 36, h: 72, tags: ['measure', 'force'],
    label: (lang) => L(lang, '弹簧测力计', 'Spring scale'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        roundRect(ctx, -11, -32, 22, 52, 3);
        ctx.fillStyle = '#e8e2d4';
        ctx.fill();
      }, 4, 0.14);
      bevelBody(ctx, -11, -32, 22, 52, 3, PAPER, 'rgba(255,255,255,0.5)');
      // Inset window
      roundRect(ctx, -7, -26, 14, 36, 2);
      ctx.fillStyle = 'rgba(220,235,245,0.55)';
      ctx.fill();
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      ctx.stroke();
      // Spring coils
      ctx.strokeStyle = SEC;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      let yy = -22;
      for (let i = 0; i < 5; i++) {
        ctx.moveTo(0, yy);
        ctx.quadraticCurveTo(i % 2 ? 6 : -6, yy + 3.5, 0, yy + 7);
        yy += 7;
      }
      ctx.stroke();
      // Hook
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-5, 22);
      ctx.lineTo(5, 22);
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
      withShadow(ctx, () => {
        ctx.fillStyle = '#d8d2c6';
        ctx.fillRect(-62, -3, 124, 8);
      }, 3, 0.12, 1, 2);
      const plank = ctx.createLinearGradient(0, -3, 0, 5);
      plank.addColorStop(0, '#ebe4d6');
      plank.addColorStop(1, '#cfc8ba');
      ctx.fillStyle = plank;
      ctx.fillRect(-62, -3, 124, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-62, -3, 124, 8);
      for (let i = -56; i < 60; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 5);
        ctx.lineTo(i - 5, 10);
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 1;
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
      const level = o.level == null ? 0.55 : o.level;
      const ly = 18 - level * 36;
      // Liquid body
      ctx.fillStyle = 'rgba(29,78,137,0.22)';
      ctx.beginPath();
      ctx.moveTo(-16, ly);
      ctx.lineTo(-16, 18);
      ctx.quadraticCurveTo(0, 22, 16, 18);
      ctx.lineTo(16, ly);
      ctx.closePath();
      ctx.fill();
      // Meniscus
      ctx.strokeStyle = SEC;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-16, ly);
      ctx.quadraticCurveTo(0, ly - 3, 16, ly);
      ctx.stroke();
      // Glass walls
      withShadow(ctx, () => {
        ctx.strokeStyle = 'rgba(28,28,28,0.15)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, -20);
        ctx.lineTo(-18, 18);
        ctx.quadraticCurveTo(0, 24, 18, 18);
        ctx.lineTo(18, -20);
        ctx.stroke();
      }, 2, 0.1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-18, -20);
      ctx.lineTo(-18, 18);
      ctx.quadraticCurveTo(0, 24, 18, 18);
      ctx.lineTo(18, -20);
      ctx.stroke();
      // Top ellipse opening
      topEllipse(ctx, 0, -20, 18, 5, 'rgba(220,235,245,0.35)', INK);
      // Spout lip hint
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, -22);
      ctx.quadraticCurveTo(22, -24, 18, -16);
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
      // Side wall gradient
      const wall = ctx.createLinearGradient(-12, 0, 12, 0);
      wall.addColorStop(0, 'rgba(180,210,230,0.25)');
      wall.addColorStop(0.5, 'rgba(220,240,250,0.12)');
      wall.addColorStop(1, 'rgba(160,195,220,0.3)');
      ctx.fillStyle = wall;
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(-12, 22);
      ctx.quadraticCurveTo(0, 28, 12, 22);
      ctx.lineTo(12, -26);
      ctx.closePath();
      ctx.fill();
      if (o.level != null) {
        const ly = 22 - o.level * 44;
        ctx.fillStyle = 'rgba(29,78,137,0.25)';
        ctx.fillRect(-10.5, ly, 21, 22 - ly);
        ctx.strokeStyle = SEC;
        ctx.beginPath();
        ctx.moveTo(-10.5, ly);
        ctx.quadraticCurveTo(0, ly - 2, 10.5, ly);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(-12, 22);
      ctx.quadraticCurveTo(0, 28, 12, 22);
      ctx.lineTo(12, -26);
      ctx.stroke();
      topEllipse(ctx, 0, -26, 12, 3.5, 'rgba(220,235,245,0.4)', INK);
      for (let i = 1; i <= 4; i++) {
        const yy = 18 - i * 10;
        ctx.beginPath();
        ctx.moveTo(3, yy);
        ctx.lineTo(11, yy);
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 1;
        ctx.stroke();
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
      ctx.fillStyle = 'rgba(29,78,137,0.18)';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-18, 18);
      ctx.quadraticCurveTo(-2, 22, 14, 18);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      withShadow(ctx, () => {
        ctx.strokeStyle = 'rgba(28,28,28,0.12)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, -18);
        ctx.lineTo(-20, 18);
        ctx.quadraticCurveTo(-2, 24, 16, 18);
        ctx.lineTo(16, -6);
        ctx.lineTo(28, 0);
        ctx.lineTo(28, 6);
        ctx.lineTo(16, 0);
        ctx.lineTo(16, -18);
        ctx.stroke();
      }, 2, 0.1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, -18);
      ctx.lineTo(-20, 18);
      ctx.quadraticCurveTo(-2, 24, 16, 18);
      ctx.lineTo(16, -6);
      ctx.lineTo(28, 0);
      ctx.lineTo(28, 6);
      ctx.lineTo(16, 0);
      ctx.lineTo(16, -18);
      ctx.stroke();
      topEllipse(ctx, -2, -18, 18, 4.5, 'rgba(220,235,245,0.35)', INK);
      ctx.restore();
    },
  },
  cell: {
    id: 'cell', group: 'circuits', w: 40, h: 36, tags: ['power'],
    label: (lang) => L(lang, '电源', 'Cell'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        roundRect(ctx, -14, -12, 20, 24, 2);
        ctx.fillStyle = '#e4e0d6';
        ctx.fill();
      }, 3, 0.14);
      bevelBody(ctx, -14, -12, 20, 24, 2, PAPER);
      // Long plate (+)
      ctx.fillStyle = RAY;
      ctx.fillRect(8, -14, 3, 28);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(8, -14, 3, 28);
      // Short plate (−)
      ctx.fillStyle = SEC;
      ctx.fillRect(-18, -8, 2.5, 16);
      ctx.strokeRect(-18, -8, 2.5, 16);
      terminalDot(ctx, -22, 0);
      terminalDot(ctx, 16, 0, RAY);
      ctx.fillStyle = RAY;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', 22, -8);
      ctx.restore();
    },
  },
  switch: {
    id: 'switch', group: 'circuits', w: 48, h: 28, tags: ['circuit'],
    label: (lang) => L(lang, '开关', 'Switch'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        roundRect(ctx, -20, -8, 40, 16, 3);
        ctx.fillStyle = '#e8e2d4';
        ctx.fill();
      }, 3, 0.12);
      bevelBody(ctx, -20, -8, 40, 16, 3, PAPER);
      terminalDot(ctx, -14, 0);
      terminalDot(ctx, 14, 0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      if (o.closed !== false) ctx.lineTo(14, 0);
      else ctx.lineTo(10, -10);
      ctx.stroke();
      ctx.restore();
    },
  },
  lamp: {
    id: 'lamp', group: 'circuits', w: 32, h: 36, tags: ['circuit'],
    label: (lang) => L(lang, '小灯泡', 'Lamp'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      if (o.lit) {
        const glow = ctx.createRadialGradient(0, -2, 2, 0, -2, 20);
        glow.addColorStop(0, 'rgba(255,220,100,0.55)');
        glow.addColorStop(1, 'rgba(255,200,60,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -2, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      // Base
      withShadow(ctx, () => {
        roundRect(ctx, -7, 8, 14, 8, 2);
        ctx.fillStyle = '#c8c4bc';
        ctx.fill();
      }, 2, 0.12);
      roundRect(ctx, -7, 8, 14, 8, 2);
      ctx.fillStyle = '#b8b4ac';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Glass dome
      const dome = ctx.createRadialGradient(-3, -6, 2, 0, -2, 12);
      dome.addColorStop(0, o.lit ? '#fff6c8' : PAPER);
      dome.addColorStop(1, o.lit ? '#f0c040' : '#e4e0d6');
      ctx.beginPath();
      ctx.arc(0, -2, 11, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fillStyle = dome;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Filament
      ctx.strokeStyle = o.lit ? RAY : MUTED;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(4, 0);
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
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-16, 0);
      ctx.moveTo(16, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      terminalDot(ctx, -22, 0);
      terminalDot(ctx, 22, 0);
      bevelBody(ctx, -16, -7, 32, 14, 2, '#e8dcc8');
      // Color bands
      const bands = [RAY, SEC, '#c4a035', INK];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(-10 + i * 6, -7, 3, 14);
      });
      ctx.restore();
    },
  },
  rheostat: {
    id: 'rheostat', group: 'circuits', w: 56, h: 32, tags: ['circuit'],
    label: (lang) => L(lang, '滑动变阻器', 'Rheostat'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      bevelBody(ctx, -22, -6, 44, 14, 2, PAPER);
      // Coil lines
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      for (let i = -18; i <= 18; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, -5);
        ctx.lineTo(i, 6);
        ctx.stroke();
      }
      // Slider rod
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, -14);
      ctx.lineTo(20, -14);
      ctx.stroke();
      ctx.fillStyle = SEC;
      ctx.fillRect(2, -18, 6, 8);
      ctx.strokeRect(2, -18, 6, 8);
      terminalDot(ctx, -24, 0);
      terminalDot(ctx, 24, 0);
      ctx.restore();
    },
  },
  ammeter: {
    id: 'ammeter', group: 'circuits', w: 36, h: 36, tags: ['meter'],
    label: (lang) => L(lang, '电流表', 'Ammeter'),
    draw: (ctx, x, y) => meter(ctx, x, y, 'A'),
  },
  voltmeter: {
    id: 'voltmeter', group: 'circuits', w: 36, h: 36, tags: ['meter'],
    label: (lang) => L(lang, '电压表', 'Voltmeter'),
    draw: (ctx, x, y) => meter(ctx, x, y, 'V'),
  },
  wire: {
    id: 'wire', group: 'circuits', w: 48, h: 16, tags: ['circuit'],
    label: (lang) => L(lang, '导线', 'Wire'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.strokeStyle = '#4a6a3a';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
      }, 2, 0.12, 1, 1);
      ctx.strokeStyle = '#2a5a28';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      terminalDot(ctx, -18, 0, '#c8c4bc');
      terminalDot(ctx, 18, 0, '#c8c4bc');
      ctx.restore();
    },
  },
  barMagnet: {
    id: 'barMagnet', group: 'em', w: 64, h: 28, tags: ['magnet'],
    label: (lang) => L(lang, '条形磁铁', 'Bar magnet'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        roundRect(ctx, -26, -11, 52, 22, 3);
        ctx.fillStyle = '#d8d2c6';
        ctx.fill();
      }, 4, 0.15);
      const nG = ctx.createLinearGradient(-26, 0, 0, 0);
      nG.addColorStop(0, 'rgba(196,73,29,0.45)');
      nG.addColorStop(1, 'rgba(196,73,29,0.2)');
      ctx.fillStyle = nG;
      roundRect(ctx, -26, -11, 26, 22, 3);
      ctx.fill();
      const sG = ctx.createLinearGradient(0, 0, 26, 0);
      sG.addColorStop(0, 'rgba(29,78,137,0.2)');
      sG.addColorStop(1, 'rgba(29,78,137,0.45)');
      ctx.fillStyle = sG;
      ctx.fillRect(0, -11, 26, 22);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      roundRect(ctx, -26, -11, 52, 22, 3);
      ctx.stroke();
      ctx.fillStyle = RAY;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', -13, 1);
      ctx.fillStyle = SEC;
      ctx.fillText('S', 13, 1);
      ctx.restore();
    },
  },
  ruler: {
    id: 'ruler', group: 'measure', w: 120, h: 24, tags: ['measure'],
    label: (lang) => L(lang, '刻度尺', 'Ruler'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.fillStyle = '#e8e0c8';
        ctx.fillRect(-52, -8, 104, 16);
      }, 3, 0.12, 1, 2);
      const wood = ctx.createLinearGradient(0, -8, 0, 8);
      wood.addColorStop(0, '#f5edd8');
      wood.addColorStop(1, '#e0d6bc');
      ctx.fillStyle = wood;
      ctx.fillRect(-52, -8, 104, 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-52, -8, 104, 16);
      for (let i = 0; i <= 10; i++) {
        const xx = -50 + i * 10;
        ctx.beginPath();
        ctx.moveTo(xx, -8);
        ctx.lineTo(xx, i % 5 === 0 ? 5 : 0);
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.fillStyle = MUTED;
          ctx.font = '8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(String(i), xx, 2);
        }
      }
      ctx.restore();
    },
  },
  stopwatch: {
    id: 'stopwatch', group: 'measure', w: 40, h: 40, tags: ['measure'],
    label: (lang) => L(lang, '秒表', 'Stopwatch'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, 2, 15, 0, Math.PI * 2);
        ctx.fillStyle = '#d8d2c6';
        ctx.fill();
      }, 4, 0.15);
      const face = ctx.createRadialGradient(-3, -2, 2, 0, 2, 15);
      face.addColorStop(0, PAPER);
      face.addColorStop(1, '#e4e0d6');
      ctx.beginPath();
      ctx.arc(0, 2, 15, 0, Math.PI * 2);
      ctx.fillStyle = face;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Crown
      ctx.fillStyle = '#c8c4bc';
      ctx.fillRect(-3, -16, 6, 5);
      ctx.strokeRect(-3, -16, 6, 5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -8);
      ctx.moveTo(0, 2);
      ctx.lineTo(9, 7);
      ctx.stroke();
      if (o.t != null) {
        ctx.fillStyle = MUTED;
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${o.t}s`, 0, 14);
      }
      ctx.restore();
    },
  },
  balance: {
    id: 'balance', group: 'measure', w: 80, h: 48, tags: ['measure'],
    label: (lang) => L(lang, '天平', 'Balance'),
    draw: (ctx, x, y) => {
      ctx.save();
      ctx.translate(x, y);
      withShadow(ctx, () => {
        ctx.fillStyle = '#d8d2c6';
        ctx.fillRect(-18, 14, 36, 4);
      }, 2, 0.12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 14);
      ctx.moveTo(-18, 14);
      ctx.lineTo(18, 14);
      ctx.moveTo(-30, -10);
      ctx.lineTo(30, -10);
      ctx.stroke();
      // Pans with slight 2.5D
      for (const sx of [-30, 30]) {
        ctx.beginPath();
        ctx.ellipse(sx, 2, 10, 4, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(232,226,212,0.8)';
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 8, -10);
        ctx.lineTo(sx - 10, 0);
        ctx.moveTo(sx + 8, -10);
        ctx.lineTo(sx + 10, 0);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  thermometer: {
    id: 'thermometer', group: 'measure', w: 24, h: 64, tags: ['measure', 'thermal'],
    label: (lang) => L(lang, '温度计', 'Thermometer'),
    draw: (ctx, x, y, o = {}) => {
      ctx.save();
      ctx.translate(x, y);
      // Tube
      withShadow(ctx, () => {
        roundRect(ctx, -4, -30, 8, 44, 3);
        ctx.fillStyle = 'rgba(220,235,245,0.5)';
        ctx.fill();
      }, 3, 0.12);
      roundRect(ctx, -4, -30, 8, 44, 3);
      ctx.fillStyle = 'rgba(220,235,245,0.55)';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Liquid column from T (ambient 20 → full near 100)
      const T = o.T == null ? 20 : o.T;
      const frac = Math.max(0.08, Math.min(0.92, (T + 20) / 120));
      const colH = frac * 40;
      ctx.fillStyle = RAY;
      roundRect(ctx, -2, 14 - colH, 4, colH, 1);
      ctx.fill();
      // Bulb
      const bulb = ctx.createRadialGradient(-1, 18, 1, 0, 20, 7);
      bulb.addColorStop(0, '#ff8a50');
      bulb.addColorStop(1, RAY);
      ctx.beginPath();
      ctx.arc(0, 20, 7, 0, Math.PI * 2);
      ctx.fillStyle = bulb;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Scale ticks
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 5; i++) {
        const yy = -24 + i * 10;
        ctx.beginPath();
        ctx.moveTo(4, yy);
        ctx.lineTo(7, yy);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
};

export const EQUIPMENT_IDS = Object.keys(EQUIPMENT);

/** Placeable ray / beam sources (not imaging candles). */
export const RAY_SOURCE_IDS = ['laserPen', 'parallelSource', 'pointSource'];

export function isRaySource(equip) {
  return RAY_SOURCE_IDS.includes(equip);
}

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

/**
 * Hit-test: elongated gear uses AABB; compact gear uses a circle.
 */
export function hitEquipment(id, x, y, px, py) {
  const def = EQUIPMENT[id];
  if (!def) return false;
  const aspect = Math.max(def.w, def.h) / Math.max(1, Math.min(def.w, def.h));
  if (aspect >= 2.2) {
    return Math.abs(px - x) <= def.w * 0.55 && Math.abs(py - y) <= def.h * 0.55;
  }
  const r = Math.max(def.w, def.h) * 0.45;
  return kitHit(x, y, px, py, Math.max(18, r));
}

export function equipHalfExtents(id) {
  const def = EQUIPMENT[id];
  return {
    hw: Math.max(12, (def?.w || 40) * 0.5),
    hh: Math.max(12, (def?.h || 40) * 0.5),
  };
}

/**
 * Connection terminals for circuit snap / acceptance circles (bench coords).
 * @returns {{ x: number, y: number }[]}
 */
export function equipTerminals(id, x, y) {
  switch (id) {
    case 'cell': return [{ x: x - 22, y }, { x: x + 16, y }];
    case 'switch': return [{ x: x - 14, y }, { x: x + 14, y }];
    case 'lamp': return [{ x, y: y + 12 }];
    case 'resistor': return [{ x: x - 22, y }, { x: x + 22, y }];
    case 'rheostat': return [{ x: x - 24, y }, { x: x + 24, y }];
    case 'ammeter':
    case 'voltmeter': return [{ x: x - 14, y: y + 10 }, { x: x + 14, y: y + 10 }];
    case 'wire': return [{ x: x - 18, y }, { x: x + 18, y }];
    default: return [];
  }
}
