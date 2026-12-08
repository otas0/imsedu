/**
 * On-canvas physics scenes for the junior equipment bench.
 * Positions of placed gear drive public teaching relations (optics first).
 */

import {
  reflectionLaw, snell, planeMirrorImage, thinLens, thinLensRay, lensScreen, pinholeImage,
} from '../physics/optics.js?v=__BUILD__';
import { lever, pulley } from '../physics/machines.js?v=__BUILD__';
import { hooke, friction as frictionLaw } from '../physics/mech.js?v=__BUILD__';
import {
  densityLab, solidPressure, hydrostatics, archimedes, floatState, weighingBuoyancy, torricelli,
} from '../physics/fluids.js?v=__BUILD__';
import { barMagnet } from '../physics/em.js?v=__BUILD__';
import { melting as meltingLaw, boiling as boilingLaw } from '../physics/motion.js?v=__BUILD__';
import {
  rulerReading, stopwatchReading, balanceReading, thermometerReading,
} from '../physics/measure.js?v=__BUILD__';
import {
  EQUIPMENT, drawEquipment, isRaySource, INK, MUTED, SEC,
} from './equipment.js?v=__BUILD__';
import { GUIDED_LAYOUTS } from './guided-layouts.js?v=__BUILD__';

const RAY = '#c4491d';
const RAY2 = '#1d4e89';
const GHOST = '#5b8ec9';
const PX_PER_CM = 6;
const N_GLASS = 1.5;
/** Candle flame tip offset above equipment seat (px). All tip-based rays share this. */
const CANDLE_TIP = 20;
/** Laser aperture along aim (matches equipment.js nose at local x≈16). */
const LASER_APERTURE_PX = 16;

function L(lang, zh, en) {
  return lang === 'en' ? en : zh;
}

function ro(en, zh, value) {
  return { en, zh, value };
}

function one(items, equip) {
  return items.find((it) => it.equip === equip) || null;
}

function many(items, equip) {
  return items.filter((it) => it.equip === equip);
}

/** Prefer directed ray gear, then candle, for optics sources. */
function pickLightSource(items) {
  const order = ['laserPen', 'parallelSource', 'pointSource', 'candle'];
  for (const id of order) {
    const it = one(items, id);
    if (it) {
      return {
        item: it,
        kind: id,
        x: it.x,
        y: it.y,
        angle: Number(it.props?.angle) || 0,
        synthetic: false,
      };
    }
  }
  return null;
}

function rayDir(angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return { dx: Math.cos(a), dy: Math.sin(a) };
}

/** Emission point at the aperture of a directed source (along its aim). */
function sourceAperture(light, along = LASER_APERTURE_PX) {
  const { dx, dy } = rayDir(light.angle || 0);
  return { x: light.x + dx * along, y: light.y + dy * along, dx, dy };
}

/** Parallel-bundle origin for offset `off` (px, perpendicular to aim). */
function parallelOrigin(light, off, along = 16) {
  const { dx, dy } = rayDir(light.angle || 0);
  // Perpendicular in screen coords (rotate aim by +90°): (-dy, dx)
  return {
    x: light.x + dx * along - dy * off,
    y: light.y + dy * along + dx * off,
    dx,
    dy,
  };
}

/** Hit of a ray from (x,y) along angle onto a vertical line at mx (finite height). */
function hitVerticalMirror(srcX, srcY, angleDeg, mx, my, halfH = 34) {
  const { dx, dy } = rayDir(angleDeg);
  if (Math.abs(dx) < 1e-6) return null;
  const t = (mx - srcX) / dx;
  if (t <= 0) return null;
  const hy = srcY + dy * t;
  if (hy < my - halfH || hy > my + halfH) {
    // Clamp to tip so students still see a miss-hint ray.
    const cy = Math.max(my - halfH, Math.min(my + halfH, hy));
    return { x: mx, y: cy, t, miss: Math.abs(hy - cy) > 0.5, rawY: hy, dx, dy };
  }
  return { x: mx, y: hy, t, miss: false, rawY: hy, dx, dy };
}

/** Advance a lab-slope ray from (x,y) by pixel length along ±x propagation. */
function advanceSlope(x, y, alphaLab, prop, len) {
  const dx = prop * len;
  return { x: x + dx, y: y + alphaLab * dx };
}

function countEquip(items) {
  const have = {};
  for (const it of items) have[it.equip] = (have[it.equip] || 0) + 1;
  return have;
}

function hasNeed(have, need) {
  return Object.keys(need).every((k) => (have[k] || 0) >= need[k]);
}

/** Loose canvas recipes (priority by score). */
export const CANVAS_RECIPES = [
  { simId: 'circuit', title: { zh: '电路', en: 'Circuit' }, need: { cell: 1, lamp: 1 }, score: 8 },
  { simId: 'convex-lens', title: { zh: '凸透镜成像', en: 'Convex-lens imaging' }, need: { candle: 1, convexLens: 1 }, score: 7 },
  { simId: 'convex-lens', title: { zh: '平行光会聚', en: 'Parallel focus' }, need: { parallelSource: 1, convexLens: 1 }, score: 7 },
  { simId: 'convex-lens', title: { zh: '点光源成像', en: 'Point-source imaging' }, need: { pointSource: 1, convexLens: 1 }, score: 6 },
  { simId: 'vision', title: { zh: '平行光发散', en: 'Parallel diverge' }, need: { parallelSource: 1, concaveLens: 1 }, score: 7 },
  { simId: 'vision', title: { zh: '凹透镜成像', en: 'Concave-lens imaging' }, need: { candle: 1, concaveLens: 1 }, score: 6 },
  { simId: 'vision', title: { zh: '点光源凹透镜', en: 'Point + concave' }, need: { pointSource: 1, concaveLens: 1 }, score: 6 },
  { simId: 'vision', title: { zh: '激光 + 凹透镜', en: 'Laser + concave' }, need: { laserPen: 1, concaveLens: 1 }, score: 5 },
  { simId: 'pinhole', title: { zh: '小孔成像', en: 'Pinhole imaging' }, need: { candle: 1, pinholeCard: 1 }, score: 6 },
  { simId: 'plane-mirror', title: { zh: '平面镜成像', en: 'Plane-mirror imaging' }, need: { candle: 1, planeMirror: 1 }, score: 6 },
  { simId: 'plane-mirror', title: { zh: '平面镜成像', en: 'Plane-mirror imaging' }, need: { candle: 2, glassPlate: 1 }, score: 7 },
  { simId: 'refraction', title: { zh: '光的折射', en: 'Refraction' }, need: { candle: 1, glassPlate: 1 }, score: 5 },
  { simId: 'refraction', title: { zh: '光的折射', en: 'Refraction' }, need: { laserPen: 1, glassPlate: 1 }, score: 5 },
  { simId: 'refraction', title: { zh: '光的折射', en: 'Refraction' }, need: { parallelSource: 1, glassPlate: 1 }, score: 5 },
  { simId: 'refraction', title: { zh: '光的折射', en: 'Refraction' }, need: { pointSource: 1, glassPlate: 1 }, score: 5 },
  { simId: 'reflection', title: { zh: '光的反射', en: 'Reflection' }, need: { laserPen: 1, planeMirror: 1 }, score: 6 },
  { simId: 'reflection', title: { zh: '光的反射', en: 'Reflection' }, need: { parallelSource: 1, planeMirror: 1 }, score: 5 },
  { simId: 'reflection', title: { zh: '光的反射', en: 'Reflection' }, need: { pointSource: 1, planeMirror: 1 }, score: 5 },
  { simId: 'reflection', title: { zh: '光的反射', en: 'Reflection' }, need: { candle: 1, planeMirror: 1 }, score: 4 },
  { simId: 'reflection', title: { zh: '光的反射', en: 'Reflection' }, need: { planeMirror: 1 }, score: 2 },
  { simId: 'refraction', title: { zh: '光的折射', en: 'Refraction' }, need: { glassPlate: 1 }, score: 2 },
  { simId: 'lever', title: { zh: '杠杆', en: 'Lever' }, need: { lever: 1, weight: 1 }, score: 5 },
  { simId: 'lever', title: { zh: '杠杆', en: 'Lever' }, need: { lever: 1, block: 1 }, score: 5 },
  { simId: 'pulley', title: { zh: '滑轮组', en: 'Pulley' }, need: { pulley: 1, weight: 1 }, score: 4 },
  { simId: 'spring-scale', title: { zh: '弹簧测力计', en: 'Spring scale' }, need: { springScale: 1 }, score: 3 },
  { simId: 'friction', title: { zh: '摩擦力', en: 'Friction' }, need: { block: 1, springScale: 1, surface: 1 }, score: 5 },


  { simId: 'density-lab', title: { zh: '测密度', en: 'Density lab' }, need: { cylinder: 1, block: 1 }, score: 4 },
  { simId: 'archimedes', title: { zh: '阿基米德原理', en: 'Archimedes' }, need: { overflowCan: 1, block: 1 }, score: 4 },
  { simId: 'float-sink', title: { zh: '漂浮与下沉', en: 'Float and sink' }, need: { beaker: 1, block: 1 }, score: 4 },
  { simId: 'buoyancy-weigh', title: { zh: '浸没称重', en: 'Weigh under liquid' }, need: { springScale: 1, beaker: 1, block: 1 }, score: 5 },
  { simId: 'solid-pressure', title: { zh: '固体压强', en: 'Solid pressure' }, need: { block: 1, surface: 1 }, score: 3 },
  { simId: 'liquid-pressure', title: { zh: '液体压强', en: 'Liquid pressure' }, need: { beaker: 1 }, score: 2 },
  { simId: 'atmosphere', title: { zh: '大气压', en: 'Atmosphere' }, need: { beaker: 1, cylinder: 1 }, score: 3 },
  { simId: 'balance', title: { zh: '天平', en: 'Balance' }, need: { balance: 1 }, score: 3 },
  { simId: 'ruler', title: { zh: '刻度尺', en: 'Ruler' }, need: { ruler: 1 }, score: 2 },
  { simId: 'stopwatch', title: { zh: '秒表', en: 'Stopwatch' }, need: { stopwatch: 1 }, score: 2 },
  { simId: 'thermometer', title: { zh: '温度计', en: 'Thermometer' }, need: { thermometer: 1 }, score: 2 },
  { simId: 'melting', title: { zh: '熔化', en: 'Melting' }, need: { beaker: 1, thermometer: 1 }, score: 3 },
  { simId: 'boiling', title: { zh: '沸腾', en: 'Boiling' }, need: { beaker: 1, thermometer: 1, candle: 1 }, score: 4 },
  { simId: 'bar-magnet', title: { zh: '条形磁铁', en: 'Bar magnet' }, need: { barMagnet: 1 }, score: 2 },
];

export function detectAssembly(items) {
  const have = countEquip(items);
  let best = null;
  for (const recipe of CANVAS_RECIPES) {
    if (!hasNeed(have, recipe.need)) continue;
    if (!best || recipe.score > best.score) {
      best = { simId: recipe.simId, title: recipe.title, score: recipe.score };
    }
  }
  for (const layout of Object.values(GUIDED_LAYOUTS)) {
    const need = {};
    for (const id of layout.tray) need[id] = (need[id] || 0) + 1;
    if (!hasNeed(have, need)) continue;
    const score = Object.values(need).reduce((a, b) => a + b, 0) + 0.25;
    if (!best || score > best.score) best = { simId: layout.simId, title: layout.title, score };
  }
  return best;
}

/**
 * Ghost seats for missing pieces of a partial guided recipe (free-lab hints only).
 * @param {{ x0: number, y0: number, sw: number, sh: number }} stage
 */
export function placementSeatHints(items, stage) {
  if (!stage || !items?.length) return null;
  const have = countEquip(items);
  let best = null;
  for (const layout of Object.values(GUIDED_LAYOUTS)) {
    const need = {};
    for (const id of layout.tray) need[id] = (need[id] || 0) + 1;
    const haveSome = Object.keys(need).some((k) => (have[k] || 0) > 0);
    if (!haveSome || hasNeed(have, need)) continue;
    const used = { ...have };
    const missing = [];
    for (const slot of layout.slots) {
      if ((used[slot.equip] || 0) > 0) {
        used[slot.equip] -= 1;
        continue;
      }
      const fy = typeof slot.y === 'number' ? slot.y : 0.55;
      missing.push({
        equip: slot.equip,
        x: stage.x0 + slot.x * stage.sw,
        y: stage.y0 + fy * stage.sh,
        label: slot.label,
      });
    }
    if (!missing.length) continue;
    if (!best || missing.length < best.missing.length) {
      best = { simId: layout.simId, title: layout.title, missing };
    }
  }
  return best;
}

/** True when the focused/primary scene reports placement-ready theory. */
export function scenePlacementOk(scene) {
  if (!scene) return false;
  if (scene.kind === 'mixed') return (scene.scenes || []).some((s) => !!s.placementOk);
  return !!scene.placementOk;
}

function arrow(ctx, x1, y1, x2, y2, color, width = 2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const ah = 8;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - ux * ah - uy * 4, y2 - uy * ah + ux * 4);
  ctx.lineTo(x2 - ux * ah + uy * 4, y2 - uy * ah - ux * 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function dashLine(ctx, x1, y1, x2, y2, color, width = 1.2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, color = MUTED, size = 11, align = 'left') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${size}px "IBM Plex Sans", "Source Han Sans SC", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function angleArc(ctx, cx, cy, fromAng, toAng, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, fromAng, toAng, fromAng > toAng);
  ctx.stroke();
  ctx.restore();
}

/** Reflect direction across a vertical mirror (normal along ±x). */
function reflectVertical(dx, dy) {
  return { dx: -dx, dy };
}

/**
 * One reflected ray against a vertical mirror. Returns draw payload + law.
 * Angle from the surface normal (reflectionLaw).
 */
function reflectOne(srcX, srcY, hx, hy, mx) {
  const faceLeft = srcX <= mx;
  const nx = faceLeft ? -1 : 1;
  const approachX = faceLeft ? (mx - srcX) : (srcX - mx);
  const approachY = hy - srcY;
  const thetaDeg = Math.abs(Math.atan2(approachY, Math.max(1e-6, approachX)) * 180 / Math.PI);
  const law = reflectionLaw({ theta: thetaDeg }); // physics clamps 0–89°
  const rayLen = 120;
  const incLabX = hx - srcX;
  const incLabY = hy - srcY;
  const rLabX = -incLabX;
  const rLabY = incLabY;
  const rLen = Math.hypot(rLabX, rLabY) || 1;
  return {
    faceLeft,
    nx,
    law,
    hx,
    hy,
    sx: srcX,
    sy: srcY,
    rex: hx + (rLabX / rLen) * rayLen,
    rey: hy + (rLabY / rLen) * rayLen,
  };
}

function offsetsForSource(kind) {
  if (kind === 'parallelSource') return [-14, 0, 14];
  if (kind === 'pointSource') return [-28, -14, 0, 14, 28];
  return [0];
}

/**
 * Build reflection scene: incident + reflected rays, θi = θr from the normal.
 * Sources: laser / parallel / point / candle, or a synthetic aim for a lone mirror.
 */
function sceneReflection(items, lang, probes) {
  const mirror = one(items, 'planeMirror');
  if (!mirror) return null;
  const light = pickLightSource(items);
  const mx = mirror.x;
  let primary;
  const bundle = [];

  if (light && (light.kind === 'laserPen' || light.kind === 'parallelSource' || light.kind === 'pointSource')) {
    const base = light.angle;
    for (const off of offsetsForSource(light.kind)) {
      const ang = light.kind === 'pointSource' ? base + off : base;
      let ox;
      let oy;
      if (light.kind === 'parallelSource') {
        const o = parallelOrigin(light, off);
        ox = o.x;
        oy = o.y;
      } else if (light.kind === 'laserPen') {
        const a = sourceAperture(light);
        ox = a.x;
        oy = a.y;
      } else {
        ox = light.x;
        oy = light.y;
      }
      const hit = hitVerticalMirror(ox, oy, ang, mx, mirror.y);
      if (!hit) continue;
      // Vector reflection on a vertical mirror: (dx,dy) → (−dx, dy).
      const { dx, dy } = rayDir(ang);
      const bounce = reflectVertical(dx, dy);
      const bLen = Math.hypot(bounce.dx, bounce.dy) || 1;
      const rayLen = 120;
      const faceLeft = ox <= mx;
      const nx = faceLeft ? -1 : 1;
      const approachX = Math.abs(mx - ox);
      const approachY = hit.y - oy;
      const thetaDeg = Math.abs(Math.atan2(approachY, Math.max(1e-6, approachX)) * 180 / Math.PI);
      const law = reflectionLaw({ theta: thetaDeg });
      bundle.push({
        faceLeft,
        nx,
        law,
        hx: hit.x,
        hy: hit.y,
        sx: ox,
        sy: oy,
        rex: hit.x + (bounce.dx / bLen) * rayLen,
        rey: hit.y + (bounce.dy / bLen) * rayLen,
        miss: hit.miss,
      });
    }
    primary = bundle.find((r) => !r.miss) || bundle[0];
  } else {
    const candle = light?.kind === 'candle' ? light.item : one(items, 'candle');
    const src = candle || (probes?.aim
      ? { x: probes.aim.x, y: probes.aim.y, synthetic: true }
      : { x: mirror.x - 110, y: mirror.y - 36, synthetic: true });
    // Candle rays leave the flame tip, not the equipment seat.
    const sy0 = candle ? src.y - CANDLE_TIP : src.y;
    const hy = Math.max(mirror.y - 28, Math.min(mirror.y + 28, sy0));
    primary = reflectOne(src.x, sy0, mx, hy, mx);
    primary.synthetic = !!src.synthetic;
    bundle.push(primary);
  }

  if (!primary) return null;
  const { hx, hy, nx, law, faceLeft, rex, rey, sx, sy } = primary;
  const nLen = 50;
  const nnx = hx + nx * nLen;
  const nny = hy;
  const aimReady = !!(light || probes?.aim);
  const score = light?.kind === 'laserPen' ? 6
    : light && isRaySource(light.kind) ? 5
      : light?.kind === 'candle' ? 5
        : 2;

  return {
    kind: 'reflection',
    simId: 'reflection',
    title: { zh: '光的反射', en: 'Reflection' },
    score,
    placementOk: aimReady,
    src: { x: sx, y: sy, synthetic: !!primary.synthetic, kind: light?.kind || 'aim' },
    mirror,
    hit: { x: hx, y: hy },
    law,
    draw(ctx, live) {
      dashLine(ctx, hx, hy - nLen, hx, hy + nLen, MUTED, 1);
      dashLine(ctx, hx, hy, nnx, nny, MUTED, 1.2);
      label(ctx, L(lang, '法线', 'normal'), nnx + nx * 4, nny - 10, MUTED, 10);
      for (const r of bundle) {
        const w = r === primary ? 2.4 : 1.5;
        arrow(ctx, r.sx, r.sy, r.hx, r.hy, RAY, w);
        if (!r.miss) arrow(ctx, r.hx, r.hy, r.rex, r.rey, RAY2, w);
      }
      if (primary.synthetic) {
        ctx.save();
        ctx.fillStyle = RAY;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        label(ctx, L(lang, '入射点（可拖）', 'aim (drag)'), sx, sy - 14, RAY, 10, 'center');
      }
      const arcR = live ? 30 : 22;
      angleArc(ctx, hx, hy, -Math.PI / 2, -Math.PI / 2 + (faceLeft ? 1 : -1) * (law.theta * Math.PI / 180), arcR, RAY);
      angleArc(ctx, hx, hy, -Math.PI / 2, -Math.PI / 2 + (faceLeft ? -1 : 1) * (law.thetaR * Math.PI / 180), arcR - 4, RAY2);
      label(ctx, `θᵢ=${law.theta.toFixed(0)}°`, hx - nx * 36, hy - 22, RAY, 11, 'center');
      label(ctx, `θᵣ=${law.thetaR.toFixed(0)}°`, hx + nx * 36, hy - 22, RAY2, 11, 'center');
      if (live) label(ctx, 'θᵢ = θᵣ', hx, hy + 40, SEC, 12, 'center');
    },
    readout: [
      ro('θᵢ (from normal)', '入射角 θᵢ', `${law.theta.toFixed(1)}°`),
      ro('θᵣ (from normal)', '反射角 θᵣ', `${law.thetaR.toFixed(1)}°`),
      ro('Source', '光源', light
        ? (EQUIPMENT[light.kind]?.label(lang) || light.kind)
        : L(lang, '可拖入射点', 'draggable aim')),
      ro('Law', '定律', L(lang, '反射角等于入射角（从法线量）', 'θᵣ = θᵢ from the normal')),
    ],
    probes: primary.synthetic ? { aim: { x: sx, y: sy } } : null,
  };
}

/**
 * Refraction through a vertical glass slab (glassPlate).
 * Laser / parallel / point / candle (or synthetic aim) → air→glass→air with Snell.
 */
function sceneRefraction(items, lang, probes) {
  const glass = one(items, 'glassPlate');
  if (!glass) return null;
  // Prefer refraction when not a dual-candle imaging setup.
  const candles = many(items, 'candle');
  if (candles.length >= 2) return null;
  const light = pickLightSource(items);
  let src;
  let aimedRay = null; // { ox, oy, ang, hitY } for directed electric sources
  if (light && light.kind !== 'candle') {
    const ang = light.angle;
    const origin = light.kind === 'laserPen'
      ? sourceAperture(light)
      : light.kind === 'parallelSource'
        ? parallelOrigin(light, 0)
        : { x: light.x, y: light.y };
    const faceHint = origin.x <= glass.x;
    const enterFace = faceHint ? glass.x - 10 : glass.x + 10;
    const hit = hitVerticalMirror(origin.x, origin.y, ang, enterFace, glass.y, 36);
    if (hit) {
      aimedRay = { ox: origin.x, oy: origin.y, ang, hitY: hit.y, miss: !!hit.miss };
      src = { x: origin.x, y: origin.y, synthetic: false, kind: light.kind };
    } else {
      aimedRay = { ox: origin.x, oy: origin.y, ang, hitY: glass.y, miss: true };
      src = { x: origin.x, y: origin.y, synthetic: false, kind: light.kind };
    }
  } else {
    const candle = light?.kind === 'candle' ? light.item : candles[0];
    if (candle) {
      src = { x: candle.x, y: candle.y - CANDLE_TIP, synthetic: false, kind: 'candle', seatY: candle.y };
    } else {
      src = probes?.aim
        ? { x: probes.aim.x, y: probes.aim.y, synthetic: true }
        : { x: glass.x - 100, y: glass.y - 30, synthetic: true };
    }
  }
  const slabHalf = 10;
  const left = glass.x - slabHalf;
  const right = glass.x + slabHalf;
  const faceLeft = src.x <= glass.x;
  const enterX = faceLeft ? left : right;
  const exitX = faceLeft ? right : left;
  const beamMiss = !!(aimedRay && aimedRay.miss);
  const hy = aimedRay
    ? Math.max(glass.y - 30, Math.min(glass.y + 30, aimedRay.hitY))
    : Math.max(glass.y - 30, Math.min(glass.y + 30, src.y));
  // Incidence from the normal using the drawn chord (origin → enter face).
  const dx = enterX - src.x;
  const dy = hy - src.y;
  let theta1;
  if (aimedRay) {
    const { dx: rdx, dy: rdy } = rayDir(aimedRay.ang);
    theta1 = Math.abs(Math.atan2(rdy, Math.max(1e-6, Math.abs(rdx))) * 180 / Math.PI);
  } else {
    theta1 = Math.abs(Math.atan2(dy, Math.max(1e-6, Math.abs(dx))) * 180 / Math.PI);
  }
  const into = beamMiss ? { tir: false, theta2: null } : snell({ theta: theta1, n1: 1, n2: N_GLASS });
  let tirEntry = !beamMiss && !!(into.tir || into.theta2 == null);
  let tirExit = false;
  let theta2 = into.theta2;
  let exit = null;
  let pathInside = null;
  let bounceExit = null;
  if (!beamMiss && !tirEntry) {
    // Inside slab: ray continues with angle theta2 from normal.
    const signY = Math.sign(dy) || (aimedRay ? Math.sign(Math.sin((aimedRay.ang * Math.PI) / 180)) : 1) || 1;
    const t2 = (theta2 * Math.PI) / 180;
    const across = (exitX - enterX);
    const runY = Math.tan(t2) * Math.abs(across) * signY;
    const midY = hy + runY;
    pathInside = { x1: enterX, y1: hy, x2: exitX, y2: midY };
    const out = snell({ theta: theta2, n1: N_GLASS, n2: 1 });
    if (out.tir || out.theta2 == null) {
      // Glass→air TIR at the exit face (not the entry face).
      tirExit = true;
      const bounce = reflectVertical(exitX - enterX, midY - hy);
      const bl = Math.hypot(bounce.dx, bounce.dy) || 1;
      bounceExit = {
        x: exitX + (bounce.dx / bl) * 90,
        y: midY + (bounce.dy / bl) * 90,
        y0: midY,
      };
    } else {
      const tOut = (out.theta2 * Math.PI) / 180;
      const outLen = 110;
      const outX = exitX + (faceLeft ? 1 : -1) * Math.cos(tOut) * outLen;
      const outY = midY + Math.sin(tOut) * outLen * signY;
      exit = { x: outX, y: outY, theta: out.theta2, y0: midY };
    }
  }
  const tir = tirEntry || tirExit;

  const aimReady = !!(light || probes?.aim);
  const score = light && isRaySource(light.kind) ? 5 : light?.kind === 'candle' ? 5 : 2;
  return {
    kind: 'refraction',
    simId: 'refraction',
    title: { zh: '光的折射', en: 'Refraction' },
    score,
    placementOk: aimReady && !tir && !beamMiss,
    src,
    glass,
    into,
    tir,
    draw(ctx, live) {
      // Slab faces
      ctx.save();
      ctx.strokeStyle = SEC;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(left, glass.y - 40);
      ctx.lineTo(left, glass.y + 40);
      ctx.moveTo(right, glass.y - 40);
      ctx.lineTo(right, glass.y + 40);
      ctx.stroke();
      ctx.restore();
      if (beamMiss && aimedRay) {
        // True aim misses the slab — do not invent a false chord to the clamped edge.
        const { dx: rdx, dy: rdy } = rayDir(aimedRay.ang);
        const missLen = 140;
        dashLine(ctx, aimedRay.ox, aimedRay.oy, aimedRay.ox + rdx * missLen, aimedRay.oy + rdy * missLen, MUTED, 1.6);
        label(ctx, L(lang, '光束未打中玻璃板', 'beam misses the plate'), glass.x, glass.y - 48, MUTED, 11, 'center');
        return;
      }
      dashLine(ctx, enterX - 40, hy, enterX + 40, hy, MUTED, 1); // rough normal
      arrow(ctx, src.x, src.y, enterX, hy, RAY, 2.4);
      if (src.synthetic) {
        ctx.save();
        ctx.fillStyle = RAY;
        ctx.beginPath();
        ctx.arc(src.x, src.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (tirEntry) {
        // Air→glass never TIRs for n₂>n₁; keep a bounce only if Snell flags it.
        const bounce = reflectVertical(enterX - src.x, hy - src.y);
        const bl = Math.hypot(bounce.dx, bounce.dy) || 1;
        arrow(ctx, enterX, hy, enterX + (bounce.dx / bl) * 90, hy + (bounce.dy / bl) * 90, '#a33', 2.2);
        label(ctx, L(lang, '全反射', 'TIR'), enterX + 8, hy - 16, '#a33', 11);
      } else if (tirExit && pathInside && bounceExit) {
        ctx.save();
        ctx.strokeStyle = '#2a6a4b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pathInside.x1, pathInside.y1);
        ctx.lineTo(pathInside.x2, pathInside.y2);
        ctx.stroke();
        ctx.restore();
        arrow(ctx, pathInside.x2, bounceExit.y0, bounceExit.x, bounceExit.y, '#a33', 2.2);
        label(ctx, L(lang, '出射面全反射', 'TIR at exit'), exitX + 8, bounceExit.y0 - 16, '#a33', 11);
        label(ctx, `θ₁=${theta1.toFixed(0)}°`, enterX - 28, hy - 18, RAY, 11, 'center');
        label(ctx, `θ₂=${into.theta2.toFixed(0)}°`, (enterX + exitX) / 2, (hy + pathInside.y2) / 2 - 12, '#2a6a4b', 11, 'center');
      } else if (pathInside && exit) {
        ctx.save();
        ctx.strokeStyle = '#2a6a4b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pathInside.x1, pathInside.y1);
        ctx.lineTo(pathInside.x2, pathInside.y2);
        ctx.stroke();
        ctx.restore();
        arrow(ctx, pathInside.x2, pathInside.y2, exit.x, exit.y, RAY2, 2.4);
        label(ctx, `θ₁=${theta1.toFixed(0)}°`, enterX - 28, hy - 18, RAY, 11, 'center');
        label(ctx, `θ₂=${into.theta2.toFixed(0)}°`, (enterX + exitX) / 2, (hy + pathInside.y2) / 2 - 12, '#2a6a4b', 11, 'center');
        label(ctx, `θ₃=${exit.theta.toFixed(0)}°`, exit.x, exit.y - 12, RAY2, 11, 'center');
        if (live) {
          label(ctx, 'n₁sinθ₁ = n₂sinθ₂', glass.x, glass.y + 52, SEC, 11, 'center');
        }
      }
    },
    readout: [
      ro('Source', '光源', light
        ? (EQUIPMENT[light.kind]?.label(lang) || light.kind)
        : L(lang, '可拖入射点', 'draggable aim')),
      ...(beamMiss
        ? [ro('Align', '对齐', L(lang, '把光束对准玻璃板', 'aim the beam at the glass plate'))]
        : tir
          ? [
            ro('θ₁', '入射角 θ₁', `${theta1.toFixed(1)}°`),
            ro('n₂', '玻璃 n', String(N_GLASS)),
            ro('Result', '结果', tirExit
              ? L(lang, '玻璃→空气全反射（出射面）', 'TIR at glass→air exit face')
              : L(lang, '全反射（无折射出射）', 'Total internal reflection')),
          ]
          : [
            ro('θ₁ (air)', '空气中入射角 θ₁', `${theta1.toFixed(1)}°`),
            ro('θ₂ (glass)', '玻璃中折射角 θ₂', `${(into.theta2 ?? 0).toFixed(1)}°`),
            ro('n₁ sinθ₁', 'n₁ sinθ₁', (Math.sin((theta1 * Math.PI) / 180)).toFixed(3)),
            ro('n₂ sinθ₂', 'n₂ sinθ₂', (N_GLASS * Math.sin(((into.theta2 ?? 0) * Math.PI) / 180)).toFixed(3)),
            ro('Law', '定律', L(lang, '斯涅尔定律 n₁sinθ₁ = n₂sinθ₂', 'Snell: n₁sinθ₁ = n₂sinθ₂')),
          ]),
    ],
    probes: src.synthetic ? { aim: { x: src.x, y: src.y } } : null,
  };
}

function scenePlaneMirror(items, lang) {
  const mirror = one(items, 'planeMirror') || one(items, 'glassPlate');
  const candles = many(items, 'candle');
  if (!mirror || candles.length < 1) return null;
  // Dual candle + glass → imaging; single candle + planeMirror → imaging + note.
  // If single candle + glassPlate only, refraction wins (handled earlier).
  if (mirror.equip === 'glassPlate' && candles.length < 2) return null;
  const obj = candles.reduce((a, b) => (
    Math.abs(a.x - mirror.x) >= Math.abs(b.x - mirror.x) ? a : b
  ));
  const dPx = Math.abs(obj.x - mirror.x);
  const dCm = Math.max(0.5, dPx / PX_PER_CM);
  const tipY = obj.y - CANDLE_TIP;
  const hCm = Math.abs(tipY - mirror.y) / PX_PER_CM || 8;
  const phys = planeMirrorImage({ d: dCm, h: hCm });
  const gx = 2 * mirror.x - obj.x;
  // Mirror tip across the plane; candle seat follows tip + CANDLE_TIP.
  const tipImgY = 2 * mirror.y - tipY;
  const gy = tipImgY + CANDLE_TIP;
  const match = candles.find((c) => c.id !== obj.id);
  const matchOk = !match || Math.hypot(match.x - gx, match.y - gy) < 24;
  return {
    kind: 'plane-mirror',
    simId: 'plane-mirror',
    title: { zh: '平面镜成像', en: 'Plane-mirror imaging' },
    score: 6,
    placementOk: true,
    ghost: { equip: 'candle', x: gx, y: gy, virtual: true },
    draw(ctx, live) {
      dashLine(ctx, obj.x, tipY, gx, tipImgY, MUTED, 1);
      dashLine(ctx, mirror.x, mirror.y - 50, mirror.x, mirror.y + 50, INK, 1.5);
      if (live) {
        // Tip construction only (no fake seat→mirror-centre light ray).
        arrow(ctx, obj.x, tipY, mirror.x, tipY, RAY, 1.8);
        dashLine(ctx, mirror.x, tipY, gx, tipImgY, GHOST, 1.5);
        // Oblique tip ray to a point on the mirror, then dashed to tip image.
        const my = mirror.y + Math.sign(tipY - mirror.y || -1) * 18;
        arrow(ctx, obj.x, tipY, mirror.x, my, RAY2, 1.5);
        dashLine(ctx, mirror.x, my, gx, tipImgY, GHOST, 1.3);
        label(ctx, L(lang, '虚像', 'virtual image'), gx, gy + 40, GHOST, 11, 'center');
        label(ctx, 'd′ = d', (obj.x + gx) / 2, Math.min(tipY, tipImgY) - 16, SEC, 11, 'center');
      }
      if (match) {
        const err = Math.hypot(match.x - gx, match.y - gy);
        label(
          ctx,
          err < 24 ? L(lang, '像侧蜡烛已对准', 'match candle aligned') : L(lang, '像侧蜡烛未对准虚像', 'match candle off image'),
          match.x,
          match.y + 42,
          err < 24 ? '#1e6b3a' : '#a33',
          10,
          'center',
        );
      }
    },
    readout: [
      ro('Object distance d', '物距 d', `${dCm.toFixed(1)} cm`),
      ro('Image distance', '像距', `${phys.imageD.toFixed(1)} cm`),
      ro('Image', '像', L(lang, '虚像 · 正立 · 等大 · 左右相反', 'virtual, erect, same size, laterally reversed')),
      ro('Law', '定律', L(lang, '像距等于物距', 'image distance equals object distance')),
      ...(match ? [ro('Align', '对齐', matchOk
        ? L(lang, '像侧已对准', 'match aligned')
        : L(lang, '把像侧蜡烛拖到虚像处', 'drag match candle onto the image'))] : []),
    ],
  };
}

/**
 * Parallel rays through a convex lens → converge at the focal point (u → ∞ ⇒ v = f).
 */
function sceneParallelFocus(items, lang) {
  const lens = one(items, 'convexLens');
  const src = one(items, 'parallelSource');
  if (!lens || !src) return null;
  // Prefer candle imaging when both are present.
  if (one(items, 'candle')) return null;
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const f = 12;
  const fPx = f * PX_PER_CM;
  const ang = Number(src.props?.angle) || 0;
  const side = src.x <= lens.x ? 1 : -1;
  const focusX = lens.x + side * fPx;
  const AXIS_EPS = 14;
  // Axial-parallel teaching: require near-zero aim (not ±12° while drawing horizontals).
  const aligned = Math.abs(lens.y - axisY) <= AXIS_EPS
    && Math.abs(src.y - axisY) <= AXIS_EPS + 8
    && Math.abs(ang) <= 2;
  const placementOk = aligned;
  // Object at infinity → image at f (thinLens with large u).
  const image = thinLens({ u: 1e6, f, h: 1 });
  return {
    kind: 'convex-lens',
    simId: 'convex-lens',
    title: { zh: '平行光会聚', en: 'Parallel rays → focus' },
    score: 7,
    placementOk,
    readout: [
      ro('u', '物距 u', '∞'),
      ro('f', '焦距 f', `${f} cm`),
      ro('v', '像距 v', `${f} cm`),
      ro('Law', '定律', L(lang, '平行于主轴的光线经凸透镜后过焦点', 'axial parallel rays meet at F')),
      ro('Align', '对齐', aligned
        ? L(lang, '平行光已对准光轴', 'bundle on optical axis')
        : L(lang, '把平行光源对准光轴（角度≈0°）', 'aim parallel source along the axis (angle ≈ 0°)')),
    ],
    draw(ctx, live) {
      const axisL = rail ? rail.x - 70 : Math.min(src.x, lens.x) - 40;
      const axisR = rail ? rail.x + 70 : Math.max(src.x, lens.x) + 80;
      dashLine(ctx, axisL, axisY, axisR, axisY, MUTED, 1);
      dashLine(ctx, lens.x - fPx, axisY - 8, lens.x - fPx, axisY + 8, MUTED, 1);
      dashLine(ctx, lens.x + fPx, axisY - 8, lens.x + fPx, axisY + 8, MUTED, 1);
      label(ctx, 'F', lens.x - fPx, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', lens.x + fPx, axisY + 18, MUTED, 10, 'center');
      if (!aligned) {
        label(ctx, L(lang, '对准光轴后再看会聚', 'align to axis, then focus'), lens.x, axisY - 36, RAY, 11, 'center');
        return;
      }
      const prop = side;
      const aim = prop > 0 ? 0 : 180;
      const offs = [-14, 0, 14];
      for (const off of offs) {
        const o = parallelOrigin({ x: src.x, y: axisY, angle: aim }, off);
        arrow(ctx, o.x, o.y, lens.x, o.y, RAY, off === 0 ? 2.2 : 1.5);
        // Axial parallel rays through a convex lens meet at F on the far side.
        arrow(ctx, lens.x, o.y, focusX, axisY, RAY2, off === 0 ? 2.2 : 1.5);
      }
      ctx.save();
      ctx.fillStyle = SEC;
      ctx.beginPath();
      ctx.arc(focusX, axisY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      label(ctx, L(lang, '焦点', 'focus'), focusX, axisY - 14, SEC, 10, 'center');
      if (live) {
        label(ctx, 'u→∞ ⇒ v=f', lens.x, axisY + 44, SEC, 11, 'center');
        label(ctx, `1/v = 1/f − 1/u ≈ 1/f`, lens.x, axisY + 58, MUTED, 10, 'center');
      }
    },
    image,
  };
}

/**
 * Point source through a thin lens: conjugate point imaging + fan of rays.
 * (Do not reuse candle tip constructions — a point has no object height.)
 */
function scenePointLens(items, lang, fCm) {
  const lens = one(items, fCm > 0 ? 'convexLens' : 'concaveLens');
  const obj = one(items, 'pointSource');
  if (!lens || !obj) return null;
  if (one(items, 'candle') || one(items, 'parallelSource')) return null;
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const AXIS_EPS = 14;
  const aligned = Math.abs(lens.y - axisY) <= AXIS_EPS && Math.abs(obj.y - axisY) <= AXIS_EPS + 10;
  const prop = obj.x <= lens.x ? 1 : -1;
  const u = Math.max(2, Math.abs(obj.x - lens.x) / PX_PER_CM);
  const hObjCm = (obj.y - axisY) / PX_PER_CM;
  const image = thinLens({ u, f: fCm, h: Math.abs(hObjCm) < 1e-6 ? 1e-3 : hObjCm });
  const side = Math.sign(lens.x - obj.x || 1);
  const ix = Number.isFinite(image.v) ? lens.x + side * image.v * PX_PER_CM : lens.x;
  const iy = axisY + (image.m || 0) * (obj.y - axisY);
  const fPx = Math.abs(fCm) * PX_PER_CM;
  const apertures = [-18, -9, 0, 9, 18];
  return {
    kind: fCm > 0 ? 'convex-lens' : 'vision',
    simId: fCm > 0 ? 'convex-lens' : 'vision',
    title: fCm > 0
      ? { zh: '点光源成像', en: 'Point-source imaging' }
      : { zh: '点光源 · 凹透镜', en: 'Point + concave lens' },
    score: 6,
    placementOk: aligned && Number.isFinite(image.v),
    ghost: Number.isFinite(image.v)
      ? { equip: 'pointSource', x: ix, y: iy, virtual: image.kind === 'virtual' }
      : null,
    readout: [
      ro('u', '物距 u', `${u.toFixed(1)} cm`),
      ro('f', '焦距 f', `${fCm} cm`),
      ro('h', '物高 h', `${hObjCm.toFixed(2)} cm`),
      ...(Number.isFinite(image.v)
        ? [
          ro('v', '像距 v', `${image.v.toFixed(1)} cm`),
          ro('m', '放大率 m', image.m.toFixed(2)),
          ro('Image', '像', L(
            lang,
            `${image.kind === 'real' ? '实像' : '虚像'} · 点像`,
            `${image.kind} point image`,
          )),
        ]
        : [ro('v', '像距 v', '∞')]),
      ro('Align', '对齐', aligned
        ? L(lang, '点光源与透镜共轴', 'point source co-axial with lens')
        : L(lang, '请对齐到光轴高度', 'align to the optical axis')),
    ],
    draw(ctx, live) {
      dashLine(ctx, Math.min(obj.x, lens.x) - 40, axisY, Math.max(obj.x, lens.x) + 80, axisY, MUTED, 1);
      dashLine(ctx, lens.x - fPx, axisY - 8, lens.x - fPx, axisY + 8, MUTED, 1);
      dashLine(ctx, lens.x + fPx, axisY - 8, lens.x + fPx, axisY + 8, MUTED, 1);
      label(ctx, 'F', lens.x - fPx, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', lens.x + fPx, axisY + 18, MUTED, 10, 'center');
      if (!aligned || !Number.isFinite(image.v)) {
        label(ctx, L(lang, '对齐光轴后显示点像光路', 'align axis to show point-image rays'), lens.x, axisY - 36, RAY, 11, 'center');
        return;
      }
      for (const ap of apertures) {
        const hitY = axisY + ap;
        if (Math.abs(ap) > 30) continue;
        arrow(ctx, obj.x, obj.y, lens.x, hitY, RAY, ap === 0 ? 2 : 1.3);
        if (image.kind === 'real') {
          arrow(ctx, lens.x, hitY, ix, iy, RAY2, ap === 0 ? 2 : 1.3);
        } else {
          // Real outgoing diverges; dashed backward through the virtual image.
          const alphaIn = (hitY - obj.y) / (lens.x - obj.x || prop);
          const hCm = (hitY - axisY) / PX_PER_CM;
          const { alphaOut } = thinLensRay({ h: hCm, alpha: alphaIn, f: fCm, prop });
          const end = advanceSlope(lens.x, hitY, alphaOut, prop, 100);
          arrow(ctx, lens.x, hitY, end.x, end.y, RAY2, ap === 0 ? 2 : 1.3);
          dashLine(ctx, lens.x, hitY, ix, iy, GHOST, 1.1);
        }
      }
      ctx.save();
      ctx.fillStyle = SEC;
      ctx.beginPath();
      ctx.arc(ix, iy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      label(ctx, L(lang, image.kind === 'real' ? '实像点' : '虚像点', image.kind === 'real' ? 'real image' : 'virtual image'), ix, iy - 12, SEC, 10, 'center');
      if (live) label(ctx, '1/u + 1/v = 1/f', lens.x, axisY + 44, SEC, 11, 'center');
    },
  };
}

function sceneConvexLens(items, lang) {
  const lens = one(items, 'convexLens');
  const obj = one(items, 'candle');
  if (!lens || !obj) return null;
  const screen = one(items, 'screen');
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const AXIS_EPS = 14;
  const onAxis = (it) => Math.abs(it.y - axisY) <= AXIS_EPS;
  const aligned = onAxis(lens) && onAxis(obj) && (!screen || onAxis(screen));
  const u = Math.max(2, Math.abs(obj.x - lens.x) / PX_PER_CM);
  const f = 12;
  const fPx = f * PX_PER_CM;
  const tipY = obj.y - CANDLE_TIP;
  const hObj = tipY - axisY;
  const hCm = hObj / PX_PER_CM;
  const image = thinLens({ u, f, h: Math.abs(hCm) < 1e-6 ? 6 : Math.abs(hCm) });
  // Signed screen distance in the same real-is-positive frame as image.v.
  const side = Math.sign(lens.x - obj.x || 1);
  const screenSigned = screen
    ? side * (screen.x - lens.x) / PX_PER_CM
    : (Number.isFinite(image.v) ? image.v : u);
  const screenInfo = lensScreen({ aperture: 3, screen: screenSigned }, image);
  const sharp = !!(screen && image.kind === 'real' && screenInfo.aligned && screenSigned > 0);
  const placementOk = aligned && (!screen || Number.isFinite(image.v));
  const ix = Number.isFinite(image.v) ? lens.x + side * image.v * PX_PER_CM : lens.x;
  const iy = axisY + (image.m || 0) * hObj;
  const prop = obj.x <= lens.x ? 1 : -1;
  const fObjX = lens.x - side * fPx; // object-side F
  const fImgX = lens.x + side * fPx; // image-side F′
  const scene = {
    kind: 'convex-lens',
    simId: 'convex-lens',
    title: { zh: '凸透镜成像', en: 'Convex-lens imaging' },
    score: 7,
    placementOk,
    readout: [
      ro('u', '物距 u', `${u.toFixed(1)} cm`),
      ro('f', '焦距 f', `${f} cm`),
      ...(rail ? [ro('Rail', '光具座', aligned
        ? L(lang, '已对齐光轴', 'on optical axis')
        : L(lang, '离轴（拖到光具座高度）', 'off-axis — drag to rail height'))] : [
        ro('Align', '对齐', aligned
          ? L(lang, '物镜共轴', 'object & lens co-axial')
          : L(lang, '请水平对齐物与透镜', 'align object and lens horizontally'))]),
    ],
    draw(ctx, live) {
      // Optical axis: prefer the rail when present; F marks sit on axisY.
      const axisL = rail ? rail.x - 70 : Math.min(obj.x, lens.x) - 40;
      const axisR = rail ? rail.x + 70 : Math.max(obj.x, lens.x) + 80;
      dashLine(ctx, axisL, axisY, axisR, axisY, MUTED, 1);
      dashLine(ctx, fObjX, axisY - 8, fObjX, axisY + 8, MUTED, 1);
      dashLine(ctx, fImgX, axisY - 8, fImgX, axisY + 8, MUTED, 1);
      label(ctx, 'F', fObjX, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', fImgX, axisY + 18, MUTED, 10, 'center');
      if (!aligned) {
        label(ctx, L(lang, '拖到光轴高度后再看成像', 'align to axis, then image'), lens.x, axisY - 36, RAY, 11, 'center');
        return;
      }
      if (!Number.isFinite(image.v)) return;
      // Junior triad for the flame tip (one object point):
      // (1) parallel → through F′  (2) through optical centre  (3) through F → parallel.
      // (1) Parallel at tip height.
      arrow(ctx, obj.x, tipY, lens.x, tipY, RAY, 1.6);
      {
        const { alphaOut } = thinLensRay({ h: hCm, alpha: 0, f, prop });
        const end = advanceSlope(lens.x, tipY, alphaOut, prop, Math.max(80, Math.abs(ix - lens.x) + 40));
        if (image.kind === 'real') {
          arrow(ctx, lens.x, tipY, ix, iy, RAY2, 1.6); // passes through F′ by thin-lens identity
        } else {
          arrow(ctx, lens.x, tipY, end.x, end.y, RAY2, 1.5);
          dashLine(ctx, lens.x, tipY, ix, iy, GHOST, 1.2); // back to virtual tip
        }
      }
      // (2) Undeviated through optical centre (tip → centre → tip image).
      arrow(ctx, obj.x, tipY, lens.x, axisY, RAY, 1.3);
      if (image.kind === 'real') arrow(ctx, lens.x, axisY, ix, iy, RAY2, 1.2);
      else dashLine(ctx, lens.x, axisY, ix, iy, GHOST, 1.2);
      // (3) Through object-side F → emerges parallel to the axis at hitY (= iy by thin lens).
      {
        const den = (fObjX - obj.x) || 1e-6;
        const tLens = (lens.x - obj.x) / den;
        const hitY = tipY + tLens * (axisY - tipY);
        // Always draw the construction (clip only the glyph later if needed).
        arrow(ctx, obj.x, tipY, lens.x, hitY, RAY, 1.2);
        if (image.kind === 'real') {
          arrow(ctx, lens.x, hitY, ix, hitY, RAY2, 1.2); // parallel to axis
        } else {
          arrow(ctx, lens.x, hitY, lens.x + prop * 90, hitY, RAY2, 1.2);
          dashLine(ctx, lens.x, hitY, ix, iy, GHOST, 1.1);
        }
      }
      if (screen) {
        label(
          ctx,
          sharp
            ? L(lang, '光屏：清晰实像', 'screen: sharp')
            : L(lang, `光屏：失焦 ~${screenInfo.blurCm?.toFixed?.(1) ?? '—'} cm`, `screen: defocus ~${screenInfo.blurCm?.toFixed?.(1) ?? '—'} cm`),
          screen.x,
          screen.y - 36,
          sharp ? '#1e6b3a' : MUTED,
          10,
          'center',
        );
      }
      if (live) {
        label(ctx, `u=${u.toFixed(1)}`, (obj.x + lens.x) / 2, axisY + 28, MUTED, 10, 'center');
        label(ctx, `v=${image.v.toFixed(1)}`, (lens.x + ix) / 2, axisY - 28, MUTED, 10, 'center');
        label(ctx, '1/u + 1/v = 1/f', lens.x, axisY + 44, SEC, 11, 'center');
      }
    },
  };
  if (Number.isFinite(image.v)) {
    // Erect: tip = seat − CANDLE_TIP. Inverted drawGhost flips about seat → tip = seat + CANDLE_TIP.
    const ghostSeatY = image.orient === 'inverted' ? iy - CANDLE_TIP : iy + CANDLE_TIP;
    scene.ghost = {
      equip: 'candle',
      x: ix,
      y: ghostSeatY,
      inverted: image.orient === 'inverted',
      virtual: image.kind === 'virtual',
    };
    scene.readout.push(
      ro('Object', '物', EQUIPMENT[obj.equip]?.label(lang) || obj.equip),
      ro('v', '像距 v', `${image.v.toFixed(1)} cm`),
      ro('m', '放大率 m', image.m.toFixed(2)),
      ro('Image', '像', L(
        lang,
        `${image.kind === 'real' ? '实像' : '虚像'} · ${image.orient === 'inverted' ? '倒立' : '正立'} · ${image.size === 'magnified' ? '放大' : image.size === 'diminished' ? '缩小' : '等大'}`,
        `${image.kind}, ${image.orient}, ${image.size}`,
      )),
    );
    if (screen) {
      scene.readout.push(ro('Screen', '光屏', sharp
        ? L(lang, '对准清晰实像', 'sharp real image')
        : L(lang, `失焦（模糊约 ${screenInfo.blurCm?.toFixed?.(1) ?? '—'} cm）`, `defocused (~${screenInfo.blurCm?.toFixed?.(1) ?? '—'} cm)`)));
    }
  } else {
    scene.readout.push(ro('v', '像距 v', '∞'));
  }
  return scene;
}

/**
 * Parallel rays through a concave lens → diverge as if from the near-side focus F.
 * (u → ∞ ⇒ v = f < 0; virtual focus on the incident side.)
 */
function sceneParallelDiverge(items, lang) {
  const lens = one(items, 'concaveLens');
  const src = one(items, 'parallelSource');
  if (!lens || !src) return null;
  if (one(items, 'candle') || one(items, 'pointSource')) return null;
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const fCm = -12;
  const fPx = Math.abs(fCm) * PX_PER_CM;
  const ang = Number(src.props?.angle) || 0;
  const fromLeft = src.x <= lens.x;
  // Virtual focus F on the incident side.
  const focusX = lens.x + (fromLeft ? -1 : 1) * fPx;
  const AXIS_EPS = 14;
  const aligned = Math.abs(lens.y - axisY) <= AXIS_EPS
    && Math.abs(src.y - axisY) <= AXIS_EPS + 8
    && Math.abs(ang) <= 2;
  const image = thinLens({ u: 1e6, f: fCm, h: 1 });
  return {
    kind: 'vision',
    simId: 'vision',
    title: { zh: '平行光发散', en: 'Parallel rays → diverge' },
    score: 7,
    placementOk: aligned,
    readout: [
      ro('u', '物距 u', '∞'),
      ro('f', '焦距 f', `${fCm} cm`),
      ro('v', '像距 v', `${fCm} cm`),
      ro('Law', '定律', L(lang, '平行于主轴的光线经凹透镜后发散，反向延长线过焦点', 'axial parallel rays diverge; extensions through F')),
      ro('Align', '对齐', aligned
        ? L(lang, '平行光已对准光轴', 'bundle on optical axis')
        : L(lang, '把平行光源对准光轴（角度≈0°）', 'aim parallel source along the axis (angle ≈ 0°)')),
    ],
    image,
    draw(ctx, live) {
      const axisL = rail ? rail.x - 70 : Math.min(src.x, lens.x) - 40;
      const axisR = rail ? rail.x + 70 : Math.max(src.x, lens.x) + 80;
      dashLine(ctx, axisL, axisY, axisR, axisY, MUTED, 1);
      dashLine(ctx, lens.x - fPx, axisY - 8, lens.x - fPx, axisY + 8, MUTED, 1);
      dashLine(ctx, lens.x + fPx, axisY - 8, lens.x + fPx, axisY + 8, MUTED, 1);
      label(ctx, 'F', lens.x - fPx, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', lens.x + fPx, axisY + 18, MUTED, 10, 'center');
      if (!aligned) {
        label(ctx, L(lang, '对准光轴后再看发散', 'align to axis, then diverge'), lens.x, axisY - 36, RAY, 11, 'center');
        return;
      }
      const prop = fromLeft ? 1 : -1;
      const aim = prop > 0 ? 0 : 180;
      const offs = [-14, 0, 14];
      for (const off of offs) {
        const o = parallelOrigin({ x: src.x, y: axisY, angle: aim }, off);
        arrow(ctx, o.x, o.y, lens.x, o.y, RAY, off === 0 ? 2.2 : 1.5);
        // α′_lab = α − (h/f)·prop; horizontal incident ⇒ α = 0.
        const hCm = (o.y - axisY) / PX_PER_CM;
        const { alphaOut } = thinLensRay({ h: hCm, alpha: 0, f: fCm, prop });
        const end = advanceSlope(lens.x, o.y, alphaOut, prop, 110);
        arrow(ctx, lens.x, o.y, end.x, end.y, RAY2, off === 0 ? 2.2 : 1.5);
        // Backward extension through the virtual focus F on the incident side.
        if (off !== 0) dashLine(ctx, lens.x, o.y, focusX, axisY, GHOST, 1.1);
      }
      ctx.save();
      ctx.fillStyle = SEC;
      ctx.beginPath();
      ctx.arc(focusX, axisY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      label(ctx, L(lang, '虚焦点', 'virtual focus'), focusX, axisY - 14, SEC, 10, 'center');
      if (live) {
        label(ctx, 'u→∞ ⇒ v=f (<0)', lens.x, axisY + 44, SEC, 11, 'center');
        label(ctx, '1/u + 1/v = 1/f', lens.x, axisY + 58, MUTED, 10, 'center');
      }
    },
  };
}

/** Single laser through a thin lens (convex or concave) via α′_lab = α − (h/f)·prop. */
function sceneLaserLens(items, lang, kind) {
  const lens = one(items, kind === 'concave' ? 'concaveLens' : 'convexLens');
  const laser = one(items, 'laserPen');
  if (!lens || !laser) return null;
  // Prefer object/parallel scenes when those sources are also present.
  if (one(items, 'candle') || one(items, 'pointSource') || one(items, 'parallelSource')) return null;
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const fCm = kind === 'concave' ? -12 : 12;
  const fPx = Math.abs(fCm) * PX_PER_CM;
  const ang = Number(laser.props?.angle) || 0;
  const aperture = sourceAperture({ x: laser.x, y: laser.y, angle: ang });
  const { dx, dy } = rayDir(ang);
  if (Math.abs(dx) < 1e-6) return null;
  const prop = dx >= 0 ? 1 : -1;
  const t = (lens.x - aperture.x) / dx;
  if (t <= 0) return null;
  const hitY = aperture.y + dy * t;
  const hPx = hitY - axisY;
  const hCm = hPx / PX_PER_CM;
  const alphaIn = dy / dx; // lab slope
  const { alphaOut } = thinLensRay({ h: hCm, alpha: alphaIn, f: fCm, prop });
  const end = advanceSlope(lens.x, hitY, alphaOut, prop, 130);
  const onLens = Math.abs(hPx) <= 32;
  const aligned = Math.abs(laser.y - axisY) <= 40;
  return {
    kind: kind === 'concave' ? 'vision' : 'convex-lens',
    simId: kind === 'concave' ? 'vision' : 'convex-lens',
    title: kind === 'concave'
      ? { zh: '激光 + 凹透镜', en: 'Laser + concave lens' }
      : { zh: '激光 + 凸透镜', en: 'Laser + convex lens' },
    score: 5,
    placementOk: onLens && aligned,
    readout: [
      ro('f', '焦距 f', `${fCm} cm`),
      ro('h', '入射高度 h', `${hCm.toFixed(1)} cm`),
      ro('α', '入射斜率 α', alphaIn.toFixed(3)),
      ro('α′', '出射斜率 α′', alphaOut.toFixed(3)),
      ro('Law', '定律', L(lang, '薄透镜：α′ = α − (h/f)·prop', 'thin lens: α′ = α − (h/f)·prop')),
      ...(onLens ? [] : [ro('Hit', '入射', L(lang, '光束未打在镜片上', 'beam misses the lens'))]),
    ],
    draw(ctx, live) {
      dashLine(ctx, Math.min(laser.x, lens.x) - 30, axisY, Math.max(laser.x, lens.x) + 80, axisY, MUTED, 1);
      dashLine(ctx, lens.x - fPx, axisY - 8, lens.x - fPx, axisY + 8, MUTED, 1);
      dashLine(ctx, lens.x + fPx, axisY - 8, lens.x + fPx, axisY + 8, MUTED, 1);
      label(ctx, 'F', lens.x - fPx, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', lens.x + fPx, axisY + 18, MUTED, 10, 'center');
      arrow(ctx, aperture.x, aperture.y, lens.x, hitY, RAY, 2.2);
      if (onLens) arrow(ctx, lens.x, hitY, end.x, end.y, RAY2, 2.2);
      if (live) label(ctx, 'α′ = α − (h/f)·prop', lens.x, axisY + 44, SEC, 11, 'center');
    },
  };
}

function sceneConcaveLens(items, lang) {
  const lens = one(items, 'concaveLens');
  const obj = one(items, 'candle');
  if (!lens || !obj) return null;
  const rail = one(items, 'opticalRail');
  const axisY = rail ? rail.y : lens.y;
  const AXIS_EPS = 14;
  const onAxis = (it) => Math.abs(it.y - axisY) <= AXIS_EPS;
  const aligned = onAxis(lens) && onAxis(obj);
  const u = Math.max(2, Math.abs(obj.x - lens.x) / PX_PER_CM);
  const f = -12;
  const fPx = Math.abs(f) * PX_PER_CM;
  const tipY = obj.y - CANDLE_TIP;
  const hObj = tipY - axisY;
  const hCm = hObj / PX_PER_CM;
  const image = thinLens({ u, f, h: Math.abs(hCm) < 1e-6 ? 6 : Math.abs(hCm) });
  const side = Math.sign(lens.x - obj.x || 1); // +1 when object is to the left
  const prop = obj.x <= lens.x ? 1 : -1;
  const gx = Number.isFinite(image.v)
    ? lens.x + side * image.v * PX_PER_CM
    : lens.x;
  // Tip image from m = −v/u; candle seat follows tip + CANDLE_TIP.
  const tipImgY = Number.isFinite(image.m) ? axisY + image.m * hObj : tipY;
  const ghostY = tipImgY + CANDLE_TIP;
  // Near-side (incident) F and far-side F′ marks.
  const fNearX = lens.x - side * fPx;
  const fFarX = lens.x + side * fPx;
  return {
    kind: 'vision',
    simId: 'vision',
    title: { zh: '凹透镜成像', en: 'Concave-lens imaging' },
    score: 6,
    placementOk: aligned && image.kind === 'virtual',
    ghost: Number.isFinite(image.v)
      ? {
        equip: 'candle',
        x: gx,
        y: ghostY,
        virtual: true,
        inverted: image.orient === 'inverted',
      }
      : null,
    readout: [
      ro('Object', '物', EQUIPMENT[obj.equip]?.label(lang) || obj.equip),
      ro('u', '物距 u', `${u.toFixed(1)} cm`),
      ro('f', '焦距 f', `${f} cm`),
      ...(rail ? [ro('Rail', '光具座', aligned
        ? L(lang, '已对齐光轴', 'on optical axis')
        : L(lang, '离轴（拖到光具座高度）', 'off-axis — drag to rail height'))] : [
        ro('Align', '对齐', aligned
          ? L(lang, '物镜共轴', 'object & lens co-axial')
          : L(lang, '请水平对齐物与透镜', 'align object and lens horizontally'))]),
      ...(Number.isFinite(image.v)
        ? [
          ro('v', '像距 v', `${image.v.toFixed(1)} cm`),
          ro('m', '放大率 m', image.m.toFixed(2)),
          ro('Image', '像', L(
            lang,
            `${image.kind === 'real' ? '实像' : '虚像'} · ${image.orient === 'inverted' ? '倒立' : '正立'} · ${image.size === 'magnified' ? '放大' : image.size === 'diminished' ? '缩小' : '等大'}`,
            `${image.kind}, ${image.orient}, ${image.size}`,
          )),
        ]
        : [ro('v', '像距 v', '∞')]),
    ],
    draw(ctx, live) {
      const axisL = rail ? rail.x - 70 : Math.min(obj.x, lens.x) - 40;
      const axisR = rail ? rail.x + 70 : Math.max(obj.x, lens.x) + 80;
      dashLine(ctx, axisL, axisY, axisR, axisY, MUTED, 1);
      dashLine(ctx, fNearX, axisY - 8, fNearX, axisY + 8, MUTED, 1);
      dashLine(ctx, fFarX, axisY - 8, fFarX, axisY + 8, MUTED, 1);
      label(ctx, 'F', fNearX, axisY + 18, MUTED, 10, 'center');
      label(ctx, 'F′', fFarX, axisY + 18, MUTED, 10, 'center');
      if (!aligned) {
        label(ctx, L(lang, '拖到光轴高度后再看成像', 'align to axis, then image'), lens.x, axisY - 36, RAY, 11, 'center');
        return;
      }
      if (!Number.isFinite(image.v)) return;
      // (1) Parallel → diverges; backward through near-side F to tip image.
      arrow(ctx, obj.x, tipY, lens.x, tipY, RAY, 1.6);
      {
        const { alphaOut } = thinLensRay({ h: hCm, alpha: 0, f, prop });
        const end = advanceSlope(lens.x, tipY, alphaOut, prop, 100);
        arrow(ctx, lens.x, tipY, end.x, end.y, RAY2, 1.5);
        dashLine(ctx, lens.x, tipY, fNearX, axisY, GHOST, 1.1);
        dashLine(ctx, lens.x, tipY, gx, tipImgY, GHOST, 1.1);
      }
      // (2) Through optical centre → undeviated (extend back to virtual tip).
      arrow(ctx, obj.x, tipY, lens.x, axisY, RAY, 1.3);
      dashLine(ctx, lens.x, axisY, gx, tipImgY, GHOST, 1.2);
      // (3) Aimed at far-side F′ → emerges parallel; dash back to tip image.
      {
        const den = (fFarX - obj.x) || 1e-6;
        const tLens = (lens.x - obj.x) / den;
        const hitY = tipY + tLens * (axisY - tipY);
        arrow(ctx, obj.x, tipY, lens.x, hitY, RAY, 1.2);
        arrow(ctx, lens.x, hitY, lens.x + prop * 90, hitY, RAY2, 1.2);
        dashLine(ctx, lens.x, hitY, gx, tipImgY, GHOST, 1.1);
      }
      if (live) {
        label(ctx, `u=${u.toFixed(1)}`, (obj.x + lens.x) / 2, axisY + 28, MUTED, 10, 'center');
        label(ctx, `v=${image.v.toFixed(1)}`, (lens.x + gx) / 2, axisY - 28, MUTED, 10, 'center');
        label(ctx, '1/u + 1/v = 1/f', lens.x, axisY + 44, SEC, 11, 'center');
      }
    },
  };
}

function scenePinhole(items, lang) {
  const hole = one(items, 'pinholeCard');
  const obj = one(items, 'candle');
  if (!hole || !obj) return null;
  const screen = one(items, 'screen');
  const tipY = obj.y - CANDLE_TIP;
  const u = Math.max(1, Math.abs(obj.x - hole.x) / PX_PER_CM);
  const v = screen ? Math.max(1, Math.abs(screen.x - hole.x) / PX_PER_CM) : u;
  // Object height from flame tip to hole height (similar triangles).
  const Hcm = Math.max(0.5, Math.abs(tipY - hole.y) / PX_PER_CM);
  const img = pinholeImage({ u, v, d: 0.4, H: Hcm });
  // Inverted: tip image on the opposite side of the hole from the object tip.
  const tipOff = tipY - hole.y;
  const screenTipY = hole.y - tipOff * (v / u);
  const ghostY = screenTipY + CANDLE_TIP;
  const onOppositeSide = !screen || Math.sign(screen.x - hole.x) !== Math.sign(obj.x - hole.x)
    || Math.sign(screen.x - hole.x) === 0;
  return {
    kind: 'pinhole',
    simId: 'pinhole',
    title: { zh: '小孔成像', en: 'Pinhole imaging' },
    score: 6,
    placementOk: !!(screen && onOppositeSide),
    ghost: screen
      ? { equip: 'candle', x: screen.x, y: ghostY, inverted: true, virtual: false }
      : null,
    readout: [
      ro('u', '物距', `${u.toFixed(1)} cm`),
      ro('H', '物高', `${Hcm.toFixed(1)} cm`),
      ...(screen
        ? [
          ro('v', '像距', `${v.toFixed(1)} cm`),
          ro('h', '像高 h=Hv/u', `${img.hImg.toFixed(1)} cm`),
          ro('|m|', '|m|≈v/u', (v / u).toFixed(2)),
          ro('Image', '像', L(lang, '倒立实像', 'inverted real')),
          ro('Spot', '光斑尺度', `${img.spot.toFixed(2)} cm`),
        ]
        : [ro('Screen', '光屏', L(lang, '未放置（先放光屏）', 'missing — place a screen'))]),
      ...(screen && !onOppositeSide
        ? [ro('Align', '对齐', L(lang, '光屏应在小孔另一侧', 'put the screen on the far side of the hole'))]
        : []),
    ],
    draw(ctx, live) {
      if (!screen) {
        if (live) label(ctx, L(lang, '放置光屏看倒立实像', 'place a screen for the inverted image'), hole.x, hole.y - 36, MUTED, 11, 'center');
        return;
      }
      // Tip → hole → inverted tip on screen (similar triangles).
      arrow(ctx, obj.x, tipY, hole.x, hole.y, RAY, 1.5);
      arrow(ctx, hole.x, hole.y, screen.x, screenTipY, RAY2, 1.5);
      // Seat → hole → inverted seat (optional second construction).
      dashLine(ctx, obj.x, obj.y, hole.x, hole.y, MUTED, 1);
      dashLine(ctx, hole.x, hole.y, screen.x, ghostY, MUTED, 1);
      if (live) {
        label(ctx, 'h = H v / u', (hole.x + screen.x) / 2, Math.min(tipY, screenTipY) - 14, SEC, 11, 'center');
        label(ctx, L(lang, '倒立实像', 'inverted real'), screen.x, screenTipY + 28, RAY2, 10, 'center');
      }
    },
  };
}

function sceneLever(items, lang) {
  const beam = one(items, 'lever');
  if (!beam) return null;
  // Only loads on the beam span teach lever theory (no off-bench fallback).
  const rawLoads = [...many(items, 'weight'), ...many(items, 'block')];
  if (!rawLoads.length) return null;
  const onBeam = rawLoads.filter((load) => Math.abs(load.x - beam.x) <= 70 && load.y <= beam.y + 28);
  const leftOf = onBeam.filter((load) => load.x < beam.x - 8);
  const rightOf = onBeam.filter((load) => load.x > beam.x + 8);
  if (!onBeam.length || !leftOf.length || !rightOf.length) {
    return {
      kind: 'lever',
      simId: 'lever',
      title: { zh: '杠杆', en: 'Lever' },
      score: 5,
      placementOk: false,
      readout: [
        ro('Align', '对齐', L(lang, '把砝码/木块放到杠杆两端', 'set loads on both sides of the beam')),
      ],
      draw(ctx) {
        dashLine(ctx, beam.x, beam.y - 36, beam.x, beam.y + 36, MUTED, 1);
        label(ctx, L(lang, '支点', 'fulcrum'), beam.x, beam.y + 44, MUTED, 10, 'center');
        label(ctx, L(lang, '拖到杠杆两端', 'drag onto both arms'), beam.x, beam.y - 28, RAY, 11, 'center');
      },
    };
  }
  const left = leftOf.sort((a, b) => a.x - b.x)[0];
  const right = rightOf.sort((a, b) => b.x - a.x)[0];
  // Demo scale: 60 px ≈ 1 m arm; G = mg with g = 10 (block 0.5 kg, weight 0.4 kg).
  const L1 = Math.max(0.05, Math.abs(left.x - beam.x) / (PX_PER_CM * 10));
  const L2 = Math.max(0.05, Math.abs(right.x - beam.x) / (PX_PER_CM * 10));
  const loadWeight = (it) => (it.equip === 'block' ? 5 : 4); // N
  const F1 = loadWeight(left);
  const F2 = loadWeight(right);
  const out = lever({ F1, L1, F2, L2 });
  // tau = F1 L1 − F2 L2 > 0 → left-heavy → CCW on the usual school diagram.
  const tip = out.tau > 0 ? 'ccw' : 'cw';
  return {
    kind: 'lever',
    simId: 'lever',
    title: { zh: '杠杆', en: 'Lever' },
    score: 5,
    placementOk: true,
    readout: [
      ro('F₁L₁', '动力矩', `${out.tau1.toFixed(2)} N·m`),
      ro('F₂L₂', '阻力矩', `${out.tau2.toFixed(2)} N·m`),
      ro('Balance', '平衡', out.balanced
        ? L(lang, '力矩平衡', 'moments balance')
        : L(lang, tip === 'cw' ? '顺时针倾' : '逆时针倾', tip === 'cw' ? 'tips CW' : 'tips CCW')),
      ro('Law', '定律', L(lang, 'F₁L₁ = F₂L₂', 'F₁L₁ = F₂L₂')),
    ],
    draw(ctx, live) {
      dashLine(ctx, beam.x, beam.y - 36, beam.x, beam.y + 36, MUTED, 1);
      label(ctx, L(lang, '支点', 'fulcrum'), beam.x, beam.y + 44, MUTED, 10, 'center');
      const a1 = 28 + Math.min(40, out.tau1 * 40);
      const a2 = 28 + Math.min(40, out.tau2 * 40);
      // Weight arrows point down (+y).
      arrow(ctx, left.x, left.y - 10, left.x, left.y - 10 + a1, RAY, 2.2);
      arrow(ctx, right.x, right.y - 10, right.x, right.y - 10 + a2, RAY2, 2.2);
      if (live) {
        label(ctx, `F₁L₁=${out.tau1.toFixed(2)}`, left.x, left.y - 14, RAY, 10, 'center');
        label(ctx, `F₂L₂=${out.tau2.toFixed(2)}`, right.x, right.y - 14, RAY2, 10, 'center');
        label(ctx, 'F₁L₁ = F₂L₂ ?', beam.x, beam.y - 42, SEC, 11, 'center');
        if (!out.balanced) {
          label(ctx, tip === 'cw' ? '↻' : '↺', beam.x, beam.y - 58, SEC, 16, 'center');
        }
      }
    },
  };
}

function scenePulley(items, lang) {
  const pulleys = many(items, 'pulley');
  const load = one(items, 'weight');
  if (!pulleys.length || !load) return null;
  const n = Math.min(4, Math.max(1, pulleys.length * 2));
  const out = pulley({ n, G: 12, Gp: 2, s: 0.5 });
  return {
    kind: 'pulley',
    simId: 'pulley',
    title: { zh: '滑轮组', en: 'Pulley' },
    score: 4,
    placementOk: true,
    readout: [
      ro('n', '绳子段数 n', String(out.n)),
      ro('F', '拉力 F', `${out.F.toFixed(2)} N`),
      ro('η', '理想效率', out.eta == null ? '—' : `${(out.eta * 100).toFixed(0)}%`),
    ],
    draw(ctx, live) {
      const top = pulleys[0];
      ctx.save();
      ctx.strokeStyle = SEC;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      for (const p of pulleys) ctx.lineTo(p.x, p.y);
      ctx.lineTo(load.x, load.y - 14);
      ctx.stroke();
      ctx.restore();
      arrow(ctx, load.x + 28, load.y, load.x + 28, load.y - 36 - out.F * 2, RAY, 2);
      if (live) label(ctx, `F=${out.F.toFixed(1)} N`, load.x + 40, load.y - 20, RAY, 11);
    },
  };
}

function sceneSpring(items, lang) {
  const scale = one(items, 'springScale');
  if (!scale) return null;
  const candidates = [...many(items, 'weight'), ...many(items, 'block')];
  // Hanging load: prefer vertically aligned under the scale.
  const hung = candidates
    .filter((L) => Math.abs(L.x - scale.x) < 40 && L.y > scale.y)
    .sort((a, b) => a.y - b.y)[0];
  const load = hung || one(items, 'weight') || one(items, 'block');
  const hanging = !!(load && Math.abs(load.x - scale.x) < 40 && load.y > scale.y);
  // Beaker + unhung block belong to float / buoyancy-weigh, not Hooke's law.
  if (!hanging && one(items, 'beaker') && one(items, 'block')) return null;
  // Map hang gap to extension: slack ~36 px, then ~400 px → 0.12 m full scale.
  const gap = load && hanging ? Math.abs(load.y - scale.y) : 0;
  const x = hanging ? Math.max(0, Math.min(0.18, (gap - 36) / 400)) : 0.04;
  const out = hooke({ k: 200, x, xMax: 0.12 });
  return {
    kind: 'spring-scale',
    simId: 'spring-scale',
    title: { zh: '弹簧测力计', en: 'Spring scale' },
    score: 3,
    placementOk: !load || hanging,
    readout: [
      ro('x', '形变量 x', `${(x * 100).toFixed(1)} cm`),
      ro('F', '弹力 F=kx', out.F == null ? L(lang, '超出量程', 'off scale') : `${out.F.toFixed(2)} N`),
      ...(load ? [ro('Hang', '悬挂', hanging
        ? L(lang, '已竖直悬挂', 'hung vertically')
        : L(lang, '未对准挂钩', 'not under hook'))] : []),
      ...(hanging && out.F != null ? [ro('Law', '定律', 'F = kx')] : []),
    ],
    draw(ctx, live) {
      if (load && hanging) {
        dashLine(ctx, scale.x, scale.y + 28, load.x, load.y - 14, SEC, 1.6);
        const fLen = out.F == null ? 50 : Math.min(70, 12 + out.F * 4);
        arrow(ctx, load.x - 24, load.y, load.x - 24, load.y - fLen, RAY, 2);
        if (live) {
          label(ctx, out.F == null ? '—' : `F=${out.F.toFixed(1)} N`, load.x - 28, load.y - fLen - 10, RAY, 11, 'center');
          label(ctx, `x=${(x * 100).toFixed(1)} cm`, (scale.x + load.x) / 2 + 18, (scale.y + load.y) / 2, MUTED, 10);
        }
      } else if (load && live) {
        dashLine(ctx, scale.x, scale.y + 28, load.x, load.y - 14, MUTED, 1);
        label(ctx, L(lang, '拖到正下方', 'drag under hook'), scale.x, scale.y + 44, MUTED, 10, 'center');
      }
    },
  };
}

function sceneFriction(items, lang) {
  const block = one(items, 'block');
  const scale = one(items, 'springScale');
  if (!block || !scale) return null;
  // With a surface pad, this is clearly friction; without it, prefer spring-scale
  // unless the pad is absent but the block sits near the scale horizontally.
  const pad = one(items, 'surface');
  if (!pad && Math.abs(block.y - scale.y) > 40) return null;
  const onPad = !pad || (Math.abs(block.y - pad.y) < 36 && Math.abs(block.x - pad.x) < 80);
  const mu = pad ? 0.4 : 0.25;
  // Pull F from how far the scale is dragged from the block (classroom demo).
  const pull = Math.max(0.5, Math.min(8, Math.abs(scale.x - block.x) / 20));
  const out = frictionLaw({ muS: mu, muK: mu * 0.8, m: 1, F: pull, g: 10 }, 0);
  const dir = scale.x >= block.x ? 1 : -1;
  return {
    kind: 'friction',
    simId: 'friction',
    title: { zh: '摩擦力', en: 'Friction' },
    score: pad ? 5 : 4,
    placementOk: onPad,
    readout: [
      ro('μₛ / μₖ', '静/动摩擦因数', `${mu} / ${(mu * 0.8).toFixed(2)}`),
      ro('F', '拉力 F', `${pull.toFixed(2)} N`),
      ro('f', '摩擦力', `${Math.abs(out.friction).toFixed(2)} N`),
      ro('Regime', '状态', out.regime === 'static' ? L(lang, '静止', 'static') : L(lang, '滑动', 'kinetic')),
      ...(onPad ? [] : [ro('Align', '对齐', L(lang, '把木块放在表面垫上', 'set the block on the surface'))]),
    ],
    draw(ctx, live) {
      const y = block.y;
      arrow(ctx, block.x, y - 28, block.x + dir * 48, y - 28, RAY, 2.2);
      arrow(ctx, block.x, y + 22, block.x - dir * 42, y + 22, RAY2, 2.2);
      if (live) {
        label(ctx, 'F', block.x + dir * 54, y - 28, RAY, 11, 'center');
        label(ctx, 'f', block.x - dir * 50, y + 22, RAY2, 11, 'center');
        label(ctx, out.regime === 'static' ? L(lang, '静止', 'static') : L(lang, '滑动', 'kinetic'), block.x, y - 44, SEC, 11, 'center');
      }
    },
  };
}

function sceneDensity(items, lang) {
  const cyl = one(items, 'cylinder');
  const sample = one(items, 'block');
  if (!cyl || !sample) return null;
  // Immersion: block near the cylinder raises the water line (V₂ − V₁ = V).
  const nearCyl = Math.hypot(sample.x - cyl.x, sample.y - cyl.y) < 70;
  const V1 = 40; // cm³ initial mark
  const V = nearCyl
    ? Math.max(5, Math.min(40, 8 + Math.max(0, (sample.y - (cyl.y - 20)) / 2)))
    : 20;
  const out = densityLab({ rho: 2700, V, V1 }); // aluminium demo sample
  const placementOk = nearCyl;
  return {
    kind: 'density-lab',
    simId: 'density-lab',
    title: { zh: '测密度', en: 'Density lab' },
    score: 4,
    placementOk,
    readout: [
      ro('m', '质量 m', `${out.m.toFixed(1)} g`),
      ro('V₁', '初体积', `${out.V1.toFixed(1)} cm³`),
      ro('V₂', '末体积', `${out.V2.toFixed(1)} cm³`),
      ro('V', '物体体积 V₂−V₁', `${out.V.toFixed(1)} cm³`),
      ro('ρ', '密度 ρ=m/V', `${out.rhoMeas.toFixed(0)} kg/m³`),
      ...(placementOk ? [ro('Law', '定律', 'ρ = m / V')] : [ro('Align', '对齐', L(lang, '把木块浸入量筒', 'immerse the block in the cylinder'))]),
    ],
    draw(ctx, live) {
      const y1 = cyl.y + 10;
      const y2 = cyl.y + 10 - (out.V / 40) * 28;
      dashLine(ctx, cyl.x - 18, y1, cyl.x + 18, y1, RAY2, 1.4);
      dashLine(ctx, cyl.x - 18, y2, cyl.x + 18, y2, RAY, 1.4);
      if (live) {
        label(ctx, 'V₁', cyl.x + 22, y1, RAY2, 10);
        label(ctx, 'V₂', cyl.x + 22, y2, RAY, 10);
        label(ctx, `ρ=${out.rhoMeas.toFixed(0)}`, sample.x, sample.y - 28, SEC, 11, 'center');
      }
    },
  };
}

function sceneArchimedes(items, lang) {
  const can = one(items, 'overflowCan');
  const block = one(items, 'block');
  if (!can || !block) return null;
  const catchCyl = one(items, 'cylinder');
  // Immersion fraction from how deep the block sits in the can.
  const frac = Math.max(0, Math.min(1, (block.y - (can.y - 24)) / 48));
  const immersed = Math.abs(block.x - can.x) < 40 && frac > 0.05;
  const out = archimedes({ V: 4e-5, rho: 1000, g: 9.8, frac: immersed ? Math.max(0.15, frac) : 0 });
  return {
    kind: 'archimedes',
    simId: 'archimedes',
    title: { zh: '阿基米德原理', en: 'Archimedes' },
    score: 4,
    placementOk: immersed,
    readout: [
      ro('V_displaced', '排开液体体积', `${(out.Vdisp * 1e6).toFixed(1)} cm³`),
      ro('F_buoyant', '浮力', `${out.Fb.toFixed(3)} N`),
      ro('Catch', '接杯', catchCyl ? L(lang, '已放置', 'placed') : L(lang, '未放置', 'missing')),
      ...(immersed ? [] : [ro('Align', '对齐', L(lang, '把木块浸入溢水杯', 'immerse the block in the overflow can'))]),
    ],
    draw(ctx, live) {
      arrow(ctx, block.x, block.y + 18, block.x, block.y + 18 - Math.min(56, out.Fb * 80), RAY2, 2.2);
      if (catchCyl) dashLine(ctx, can.x + 20, can.y - 10, catchCyl.x, catchCyl.y - 20, SEC, 1.4);
      if (live) label(ctx, `Fᵦ=${out.Fb.toFixed(3)} N`, block.x + 8, block.y - 10, RAY2, 11);
    },
  };
}

function sceneFloat(items, lang) {
  const beaker = one(items, 'beaker');
  const block = one(items, 'block');
  if (!beaker || !block) return null;
  // Deeper in the beaker → denser sample (sinks); near the waterline → wood (floats).
  // (Previously inverted: deep placement wrongly used ρ = 800.)
  const waterY = beaker.y - 6;
  const rhoO = block.y >= waterY + 8 ? 1200 : 800;
  const out = floatState({ mode: 'solid', V: 0.001, rhoO, rhoL: 1000, g: 9.8 });
  const zhState = { floating: '漂浮', suspended: '悬浮', sunk: '下沉' };
  const placementOk = Math.abs(block.x - beaker.x) < 36;
  return {
    kind: 'float-sink',
    simId: 'float-sink',
    title: { zh: '漂浮与下沉', en: 'Float and sink' },
    score: 4,
    placementOk,
    readout: [
      ro('State', '状态', L(lang, zhState[out.state] || out.state, out.state)),
      ro('ρ_obj / ρ_fluid', '密度比', (rhoO / 1000).toFixed(2)),
      ro('Fraction in', '浸入比例', out.fraction.toFixed(2)),
      ...(placementOk ? [] : [ro('Align', '对齐', L(lang, '把木块放到烧杯上方', 'set the block over the beaker'))]),
    ],
    draw(ctx, live) {
      const waterY = beaker.y - 6;
      dashLine(ctx, beaker.x - 22, waterY, beaker.x + 22, waterY, RAY2, 1.5);
      const up = 18 + out.fraction * 28;
      const down = 18 + (1 - Math.min(1, out.fraction)) * 10;
      arrow(ctx, block.x - 16, block.y + 10, block.x - 16, block.y + 10 - up, RAY2, 2);
      arrow(ctx, block.x + 16, block.y - 10, block.x + 16, block.y - 10 + down, RAY, 2);
      if (live) {
        label(ctx, 'Fᵦ', block.x - 28, block.y - 8, RAY2, 10, 'center');
        label(ctx, 'G', block.x + 28, block.y + 8, RAY, 10, 'center');
        label(ctx, L(lang, zhState[out.state] || out.state, out.state), beaker.x, beaker.y + 40, SEC, 11, 'center');
      }
    },
  };
}

function sceneBuoyWeigh(items, lang) {
  const scale = one(items, 'springScale');
  const beaker = one(items, 'beaker');
  const block = one(items, 'block');
  if (!scale || !beaker || !block) return null;
  const hanging = Math.abs(block.x - scale.x) < 40 && block.y > scale.y;
  const inLiquid = Math.abs(block.x - beaker.x) < 36 && block.y > beaker.y - 28;
  // Don't steal float-sink when the block is not hung under the scale.
  if (!hanging) return null;
  const placementOk = hanging && inLiquid;
  // Fully submerged demo sample denser than water → T = G − Fb.
  const out = weighingBuoyancy({
    V: 5e-5,
    rhoL: 1000,
    rhoO: 2000,
    g: 9.8,
  });
  const Tshow = placementOk ? out.T : out.G; // out of liquid: spring reads weight
  const FbShow = placementOk ? out.Fb : 0;
  return {
    kind: 'buoyancy-weigh',
    simId: 'buoyancy-weigh',
    title: { zh: '浸没称重', en: 'Weigh under liquid' },
    score: 5,
    placementOk,
    readout: [
      ro('G', '重力 G', `${out.G.toFixed(2)} N`),
      ro('F_b', '浮力', `${FbShow.toFixed(2)} N`),
      ro('Reading', '示数 T', `${Tshow.toFixed(2)} N`),
      ro('Law', '定律', placementOk ? 'T = G − Fᵦ' : L(lang, '先悬挂再浸入液体', 'hang, then immerse')),
      ...(placementOk ? [] : [ro('Align', '对齐', L(lang, '把木块浸入烧杯', 'immerse the block in the beaker'))]),
    ],
    draw(ctx, live) {
      dashLine(ctx, scale.x, scale.y + 28, block.x, block.y - 14, SEC, 1.5);
      arrow(ctx, block.x - 18, block.y, block.x - 18, block.y + 36, RAY, 2);
      if (placementOk) arrow(ctx, block.x + 18, block.y + 10, block.x + 18, block.y - 28, RAY2, 2);
      if (live) {
        label(ctx, `T=${Tshow.toFixed(2)} N`, scale.x + 28, scale.y, SEC, 11);
        label(ctx, 'G', block.x - 28, block.y + 24, RAY, 10, 'center');
        if (placementOk) label(ctx, 'Fᵦ', block.x + 30, block.y - 16, RAY2, 10, 'center');
      }
    },
  };
}

function sceneSolidPressure(items, lang) {
  const block = one(items, 'block');
  const pad = one(items, 'surface');
  if (!block || !pad) return null;
  const onPad = Math.abs(block.y - pad.y) < 36 && Math.abs(block.x - pad.x) < 80;
  // Flat face vs edge: higher seat → smaller contact area (classroom demo).
  const edgeOn = onPad && block.y < pad.y - 8;
  const A = edgeOn ? 0.0005 : 0.002; // m²
  const F = 20;
  const out = solidPressure({ F, A });
  return {
    kind: 'solid-pressure',
    simId: 'solid-pressure',
    title: { zh: '固体压强', en: 'Solid pressure' },
    score: 3,
    placementOk: onPad,
    readout: [
      ro('F', '压力 F', `${F} N`),
      ro('A', '受力面积 A', `${A} m²`),
      ro('Face', '接触面', edgeOn
        ? L(lang, '较小（立放）', 'smaller (on edge)')
        : L(lang, '较大（平放）', 'larger (flat)')),
      ro('p=F/A', '压强 p', `${(out.p ?? 0).toFixed?.(0) ?? '—'} Pa`),
      ...(onPad ? [ro('Law', '定律', 'p = F / A')] : [ro('Align', '对齐', L(lang, '把木块放到表面上', 'set the block on the surface'))]),
    ],
    draw(ctx, live) {
      arrow(ctx, block.x, block.y - 24, block.x, block.y + 8, RAY, 2.4);
      ctx.save();
      ctx.strokeStyle = RAY2;
      ctx.setLineDash([3, 3]);
      const aw = edgeOn ? 16 : 40;
      ctx.strokeRect(block.x - aw / 2, pad.y - 6, aw, 10);
      ctx.restore();
      if (live) {
        label(ctx, 'F', block.x + 14, block.y - 18, RAY, 11);
        label(ctx, 'A', block.x, pad.y + 16, RAY2, 11, 'center');
        label(ctx, `p=${(out.p ?? 0).toFixed?.(0) ?? '—'} Pa`, block.x, block.y - 40, SEC, 11, 'center');
      }
    },
  };
}

function sceneLiquidPressure(items, lang) {
  const beaker = one(items, 'beaker');
  if (!beaker) return null;
  // Thermometer in the beaker → melting/boiling teaching scene instead.
  if (one(items, 'thermometer')) return null;
  if (one(items, 'block') || one(items, 'cylinder') || one(items, 'overflowCan')) return null;
  // Depth from waterline to beaker floor (~0.05–0.30 m classroom scale).
  const h = Math.max(0.05, Math.min(0.30, 0.12 + (beaker.y - 180) / 800));
  const out = hydrostatics({ rho: 1000, g: 9.8, h, p0: 1e5, A1: 0.01, A2: 0.01, h1: h, rho2: 1000 });
  return {
    kind: 'liquid-pressure',
    simId: 'liquid-pressure',
    title: { zh: '液体压强', en: 'Liquid pressure' },
    score: 2,
    placementOk: true,
    readout: [
      ro('h', '深度 h', `${h.toFixed(2)} m`),
      ro('p', '压强 p=ρgh', `${out.pGauge.toFixed(0)} Pa`),
      ro('Law', '定律', 'p = ρ g h'),
    ],
    draw(ctx, live) {
      const top = beaker.y - 22;
      const depth = top + h * 120; // px sketch of depth
      dashLine(ctx, beaker.x - 20, top, beaker.x + 20, top, MUTED, 1.2);
      arrow(ctx, beaker.x + 26, top, beaker.x + 26, depth, RAY, 2);
      if (live) {
        label(ctx, 'h', beaker.x + 36, (top + depth) / 2, RAY, 11);
        label(ctx, `p=${out.pGauge.toFixed(0)} Pa`, beaker.x, beaker.y + 42, SEC, 11, 'center');
      }
    },
  };
}

function sceneAtmosphere(items, lang) {
  if (!one(items, 'beaker') || !one(items, 'cylinder')) return null;
  const out = torricelli({ P: 1.013e5, g: 9.8, r: 0.005 });
  const hCm = out.h * 100;
  return {
    kind: 'atmosphere',
    simId: 'atmosphere',
    title: { zh: '大气压', en: 'Atmosphere' },
    score: 3,
    placementOk: true,
    readout: [
      ro('p₀', '大气压', '1.013×10⁵ Pa'),
      ro('h', '水银柱高度', `${hCm.toFixed(1)} cm`),
      ro('Torricelli', '托里拆利', 'P = ρ_Hg g h'),
    ],
    draw(ctx, live) {
      const cyl = one(items, 'cylinder');
      const beaker = one(items, 'beaker');
      if (!cyl || !beaker) return;
      const topY = cyl.y - Math.min(70, 20 + hCm * 0.5);
      dashLine(ctx, cyl.x, beaker.y - 8, cyl.x, topY, RAY, 1.5);
      dashLine(ctx, beaker.x - 16, beaker.y - 8, beaker.x + 16, beaker.y - 8, MUTED, 1.2);
      if (live) label(ctx, `${hCm.toFixed(0)} cm Hg`, cyl.x + 18, (cyl.y + topY) / 2, SEC, 11);
    },
  };
}

function sceneBalance(items, lang) {
  const bal = one(items, 'balance');
  if (!bal) return null;
  const sample = one(items, 'block');
  const wt = one(items, 'weight');
  const object = 50;
  const weights = wt ? 48 : 0;
  const rider = wt ? 2 : 0;
  const out = balanceReading({ object: sample ? object : 0, weights, rider });
  return {
    kind: 'balance',
    simId: 'balance',
    title: { zh: '天平', en: 'Balance' },
    score: 3,
    readout: [
      ro('Object', '物体', `${out.object.toFixed(1)} g`),
      ro('Reading', '砝码+游码', `${out.reading.toFixed(1)} g`),
      ro('Balance', '平衡', out.balanced ? L(lang, '平衡', 'balanced') : L(lang, '不平衡', 'unbalanced')),
    ],
    draw(ctx, live) {
      const tilt = out.balanced ? 0 : Math.sign(out.delta || 1) * 8;
      ctx.save();
      ctx.strokeStyle = SEC;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bal.x - 40, bal.y - 6 + tilt);
      ctx.lineTo(bal.x + 40, bal.y - 6 - tilt);
      ctx.stroke();
      ctx.restore();
      if (live) {
        label(ctx, out.balanced ? L(lang, '平衡', 'balanced') : L(lang, '不平衡', 'unbalanced'), bal.x, bal.y + 36, out.balanced ? '#1e6b3a' : '#a33', 11, 'center');
      }
    },
  };
}

function sceneRuler(items, lang) {
  const ruler = one(items, 'ruler');
  if (!ruler) return null;
  const obj = one(items, 'block');
  // Object length = block width; require block near the ruler for a live reading.
  const blockW = (EQUIPMENT.block?.w || 48);
  const nearRuler = !obj || (Math.abs(obj.y - ruler.y) < 40 && Math.abs(obj.x - ruler.x) < 120);
  const trueCm = obj && nearRuler ? blockW / PX_PER_CM : (obj ? blockW / PX_PER_CM : 5.42);
  const out = rulerReading({ trueCm, division: 0.1 });
  return {
    kind: 'ruler',
    simId: 'ruler',
    title: { zh: '刻度尺', en: 'Ruler' },
    score: 2,
    placementOk: !obj || nearRuler,
    readout: [
      ro('True', '真实长度', `${out.trueCm.toFixed(2)} cm`),
      ro('Reading', '读数', `${out.reading.toFixed(2)} cm`),
      ...(obj && !nearRuler
        ? [ro('Align', '对齐', L(lang, '把木块靠到刻度尺旁', 'set the block beside the ruler'))]
        : [ro('Law', '定律', L(lang, '估读到分度值下一位', 'estimate one digit past the division'))]),
    ],
    draw(ctx, live) {
      if (!obj) {
        if (live) label(ctx, `${out.reading.toFixed(2)} cm`, ruler.x, ruler.y - 28, SEC, 11, 'center');
        return;
      }
      const x0 = obj.x - blockW / 2;
      const x1 = obj.x + blockW / 2;
      dashLine(ctx, x0, ruler.y - 18, x1, ruler.y - 18, nearRuler ? RAY : MUTED, 1.5);
      label(ctx, `${out.reading.toFixed(2)} cm`, (x0 + x1) / 2, ruler.y - 30, SEC, 11, 'center');
      if (live && nearRuler) label(ctx, L(lang, '估读到分度值下一位', 'estimate one digit past division'), (x0 + x1) / 2, ruler.y - 44, MUTED, 10, 'center');
    },
  };
}

function sceneStopwatch(items, lang) {
  const watch = one(items, 'stopwatch');
  if (!watch) return null;
  const t = Math.max(0, Number(watch.props?.t) || 0);
  const out = stopwatchReading({ t });
  return {
    kind: 'stopwatch',
    simId: 'stopwatch',
    title: { zh: '秒表', en: 'Stopwatch' },
    score: 2,
    readout: [
      ro('t', '时间', `${out.t.toFixed(2)} s`),
      ro('Reading', '读数', `${out.reading.toFixed(2)} s`),
      ro('Hint', '操作', L(lang, '单击秒表 +1 s', 'click watch +1 s')),
    ],
    draw(ctx, live) {
      label(ctx, `${out.reading.toFixed(2)} s`, watch.x, watch.y + 28, SEC, 12, 'center');
      if (live) label(ctx, L(lang, '单击计时', 'click to count'), watch.x, watch.y - 28, MUTED, 10, 'center');
    },
  };
}

function tipInBeaker(th, beaker) {
  return !!beaker && Math.abs(th.x - beaker.x) < 28 && th.y > beaker.y - 30 && th.y < beaker.y + 28;
}

function beakerHeated(beaker, items) {
  // Heat source is a candle under/near the beaker — never invent heat from canvas y.
  const candle = one(items, 'candle');
  return !!(beaker && candle && Math.hypot(candle.x - beaker.x, candle.y - beaker.y) < 100);
}

/** Shared probe temperature so draw + melting/boiling/thermometer agree. */
function probeTemperature(th, items) {
  if (th.props?.T != null && Number.isFinite(th.props.T)) return th.props.T;
  const candle = one(items, 'candle');
  const beaker = one(items, 'beaker');
  const inBeaker = tipInBeaker(th, beaker);
  if (inBeaker) return beakerHeated(beaker, items) ? 100 : 0; // boiling vs ice-melt plateau
  if (candle && Math.hypot(candle.x - th.x, candle.y - th.y) < 90) return 48;
  return 20;
}

function sceneThermometer(items, lang) {
  const th = one(items, 'thermometer');
  if (!th) return null;
  const candle = one(items, 'candle');
  const beaker = one(items, 'beaker');
  const inBeaker = tipInBeaker(th, beaker);
  const T = probeTemperature(th, items);
  const out = thermometerReading({ T, Tmin: -20, Tmax: 100 });
  return {
    kind: 'thermometer',
    simId: 'thermometer',
    title: { zh: '温度计', en: 'Thermometer' },
    score: 2,
    placementOk: true,
    readout: [
      ro('T', '温度', `${out.T.toFixed(1)} °C`),
      ro('Reading', '读数', `${out.reading.toFixed(1)} °C`),
      ro('Probe', '探头', inBeaker
        ? (beakerHeated(beaker, items)
          ? L(lang, '烧杯内（加热）', 'in beaker (heated)')
          : L(lang, '烧杯内（熔化平台）', 'in beaker (melt plateau)'))
        : candle && Math.hypot(candle.x - th.x, candle.y - th.y) < 90
          ? L(lang, '近蜡烛', 'near candle')
          : L(lang, '室温', 'room')),
    ],
    draw(ctx, live) {
      label(ctx, `${out.reading.toFixed(1)} °C`, th.x + 22, th.y, RAY, 11, 'left');
      if (live && T > 25) label(ctx, L(lang, '受热升高', 'heated'), th.x, th.y + 40, MUTED, 10, 'center');
      if (live && inBeaker && T <= 0.5) label(ctx, L(lang, '熔化平台 0 °C', 'melt plateau 0 °C'), th.x, th.y + 40, MUTED, 10, 'center');
    },
  };
}

function sceneMelting(items, lang) {
  const beaker = one(items, 'beaker');
  const th = one(items, 'thermometer');
  if (!beaker || !th) return null;
  // Require tip near / in beaker so melting is placement-aware.
  if (!tipInBeaker(th, beaker) && Math.hypot(beaker.x - th.x, beaker.y - th.y) > 70) return null;
  // Candle heat belongs to boiling, not the ice-melt plateau.
  if (beakerHeated(beaker, items)) return null;
  // Demo clock mid-plateau so readout matches melting() (crystal, Tm = 0 °C).
  const out = meltingLaw({
    m: 0.1, P: 200, cS: 2100, cL: 4200, Lf: 3.34e5, T0: -20, Tm: 0, crystal: true,
  }, 100);
  const T = tipInBeaker(th, beaker) ? out.T : probeTemperature(th, items);
  return {
    kind: 'melting',
    simId: 'melting',
    title: { zh: '熔化', en: 'Melting' },
    score: 3,
    placementOk: tipInBeaker(th, beaker),
    readout: [
      ro('Phase', '物态', out.phase === 'melting'
        ? L(lang, '熔化（固液共存）', 'melting (solid+liquid)')
        : out.phase),
      ro('T', '温度', `${T.toFixed(0)} °C`),
      ro('Fraction', '已熔比例', out.fraction == null ? '—' : out.fraction.toFixed(2)),
      ro('Law', '定律', L(lang, '晶体熔化时 T 不变（吸热）', 'crystal: T steady while melting')),
      ro('Probe', '探头', tipInBeaker(th, beaker)
        ? L(lang, '探头在烧杯内', 'tip in beaker')
        : L(lang, '近烧杯', 'near beaker')),
    ],
    draw(ctx, live) {
      const beaker = one(items, 'beaker');
      if (!beaker) return;
      // Mini T–t from melting(): rise → plateau → rise.
      const ox = beaker.x + 48;
      const oy = beaker.y + 10;
      ctx.save();
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - 46);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 70, oy);
      ctx.stroke();
      ctx.strokeStyle = RAY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox + 4, oy - 8);
      ctx.lineTo(ox + 22, oy - 28);
      ctx.lineTo(ox + 48, oy - 28);
      ctx.lineTo(ox + 64, oy - 40);
      ctx.stroke();
      ctx.restore();
      if (live) label(ctx, L(lang, '熔化平台', 'plateau'), ox + 35, oy - 38, RAY, 10, 'center');
    },
  };
}

function sceneBoiling(items, lang) {
  const beaker = one(items, 'beaker');
  const th = one(items, 'thermometer');
  if (!beaker || !th) return null;
  if (!beakerHeated(beaker, items)) return null;
  if (!tipInBeaker(th, beaker) && Math.hypot(beaker.x - th.x, beaker.y - th.y) > 70) return null;
  const out = boilingLaw({
    m: 0.1, P: 400, cL: 4200, cV: 2000, Lv: 2.26e6, T0: 20, Tb: 100,
  }, 100);
  const T = tipInBeaker(th, beaker) ? out.T : probeTemperature(th, items);
  return {
    kind: 'boiling',
    simId: 'boiling',
    title: { zh: '沸腾', en: 'Boiling' },
    score: 4,
    placementOk: tipInBeaker(th, beaker),
    readout: [
      ro('Phase', '物态', out.phase === 'boiling'
        ? L(lang, '沸腾（汽液共存）', 'boiling (liquid+vapour)')
        : out.phase),
      ro('T', '温度', `${T.toFixed(0)} °C`),
      ro('Fraction', '已汽化比例', out.fraction == null ? '—' : out.fraction.toFixed(2)),
      ro('Law', '定律', L(lang, '沸腾时 T 不变（吸热）', 'T steady while boiling')),
    ],
    draw(ctx, live) {
      const beaker = one(items, 'beaker');
      if (!beaker) return;
      const ox = beaker.x + 48;
      const oy = beaker.y + 10;
      ctx.save();
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - 46);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 70, oy);
      ctx.stroke();
      ctx.strokeStyle = RAY2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox + 4, oy - 6);
      ctx.lineTo(ox + 28, oy - 36);
      ctx.lineTo(ox + 64, oy - 36);
      ctx.stroke();
      ctx.restore();
      if (live) label(ctx, L(lang, '沸点平台', 'boiling plateau'), ox + 36, oy - 46, RAY2, 10, 'center');
    },
  };
}

function sceneMagnet(items, lang) {
  const mag = one(items, 'barMagnet');
  if (!mag) return null;
  const flip = !!mag.props?.flip;
  const out = barMagnet({ strength: 1, flip });
  const leftN = out.north === 'left';
  return {
    kind: 'bar-magnet',
    simId: 'bar-magnet',
    title: { zh: '条形磁铁', en: 'Bar magnet' },
    score: 2,
    placementOk: true,
    readout: [
      ro('Poles', '磁极', `N=${out.north} · S=${out.south}`),
      ro('Field', '磁场', L(lang, '外部从 N 到 S', 'outside N→S')),
      ro('Lines', '磁感线条数', String(out.lineCount)),
      ro('Hint', '操作', L(lang, '单击磁铁翻转磁极', 'click magnet to flip poles')),
    ],
    draw(ctx, live) {
      const nX = leftN ? mag.x - 28 : mag.x + 28;
      const sX = leftN ? mag.x + 28 : mag.x - 28;
      label(ctx, 'N', nX, mag.y - 26, RAY, 12, 'center');
      label(ctx, 'S', sX, mag.y - 26, RAY2, 12, 'center');
      for (let i = 0; i < out.lineCount; i += 1) {
        const u = (i + 0.5) / out.lineCount - 0.5;
        const y0 = mag.y + u * 22;
        const bulge = 36 + (0.55 - Math.abs(u)) * 28;
        const sign = nX < sX ? 1 : -1;
        ctx.save();
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(nX, y0);
        ctx.bezierCurveTo(nX + sign * bulge, y0 - bulge * 0.15, sX - sign * bulge, y0 - bulge * 0.15, sX, y0);
        ctx.stroke();
        ctx.restore();
        // Arrow tip at S: outside field lines run N → S.
        arrow(ctx, sX - sign * 14, y0 - 3, sX - sign * 2, y0, RAY, 1.4);
      }
      if (live) label(ctx, L(lang, '磁体外：N → S', 'outside: N → S'), mag.x, mag.y + 40, SEC, 11, 'center');
    },
  };
}

function sceneCircuit(items, lang) {
  const cell = one(items, 'cell');
  const lamp = one(items, 'lamp');
  if (!cell || !lamp) return null;
  const sw = one(items, 'switch');
  const midX = (cell.x + lamp.x) / 2;
  const midY = (cell.y + lamp.y) / 2;
  // Switch: props.closed toggles by click; far from branch still counts as open.
  const far = sw ? Math.hypot(sw.x - midX, sw.y - midY) > 110 : false;
  const closed = sw ? (sw.props?.closed !== false && !far) : true;
  const open = !closed;
  const R = one(items, 'resistor') || one(items, 'rheostat');
  const ammeter = one(items, 'ammeter');
  const voltmeter = one(items, 'voltmeter');
  const wires = many(items, 'wire');
  const Vnear = voltmeter && Math.hypot(voltmeter.x - lamp.x, voltmeter.y - lamp.y) < 90;
  const seriesCheck = [cell, sw, R, ammeter, lamp].filter(Boolean);
  let maxGap = 0;
  for (let i = 0; i < seriesCheck.length; i += 1) {
    for (let j = i + 1; j < seriesCheck.length; j += 1) {
      maxGap = Math.max(
        maxGap,
        Math.hypot(seriesCheck[i].x - seriesCheck[j].x, seriesCheck[i].y - seriesCheck[j].y),
      );
    }
  }
  const ySpan = Math.max(...seriesCheck.map((n) => n.y)) - Math.min(...seriesCheck.map((n) => n.y));
  const branchCoherent = maxGap < 300 && ySpan < 100;
  const placementOk = branchCoherent && !far;
  // Ohm teaching: E ≈ 3 V; lamp ~5 Ω; rheostat R from position along the branch.
  const Elamp = 5;
  let Rextra = 0;
  if (R?.equip === 'resistor') Rextra = 10;
  if (R?.equip === 'rheostat') {
    Rextra = Math.max(2, Math.min(25, 2 + Math.abs(R.x - cell.x) / 12));
  }
  const Rtot = Elamp + Rextra + 0.5;
  const E = 3;
  const I = open ? 0 : E / Rtot;
  const Vlamp = I * Elamp;
  const VR = I * Rextra;
  return {
    kind: 'circuit',
    simId: 'circuit',
    title: { zh: '电路', en: 'Circuit' },
    score: 8,
    placementOk,
    lampOn: !open && placementOk,
    switchClosed: !open,
    readout: [
      ro('Path', '通路', !placementOk
        ? L(lang, '元件未靠拢', 'parts not near branch')
        : open ? L(lang, '断路', 'open') : L(lang, '通路', 'closed')),
      ro('Lamp', '灯', (!placementOk || open) ? L(lang, '灭', 'off') : L(lang, '亮', 'on')),
      ...(placementOk ? [
        ro('I', '电流 I', `${I.toFixed(2)} A`),
        ro('V_lamp', '灯两端电压', `${Vlamp.toFixed(2)} V`),
        ro('Law', '定律', 'I = U / R'),
      ] : [ro('Align', '对齐', L(lang, '把电源、开关、灯靠成一条支路', 'cluster cell, switch, lamp on one branch'))]),
      ...(placementOk && R ? [ro('R', '外电阻 R', `${Rextra.toFixed(1)} Ω`), ro('V_R', '电阻电压', `${VR.toFixed(2)} V`)] : []),
      ...(placementOk && ammeter ? [ro('Ammeter', '电流表', `${I.toFixed(2)} A`)] : []),
      ...(placementOk && voltmeter ? [ro('Voltmeter', '电压表（灯）', Vnear
        ? `${Vlamp.toFixed(2)} V`
        : L(lang, '未并联到灯', 'not across lamp'))] : []),
      ...(sw && far ? [ro('Switch', '开关', L(lang, '离支路过远', 'too far from branch'))] : []),
    ],
    draw(ctx, live) {
      // Order series nodes around the cell–lamp centroid for a cleaner loop.
      const series = [cell, sw, R, ammeter, lamp].filter(Boolean);
      const cx = series.reduce((s, n) => s + n.x, 0) / series.length;
      const cy = series.reduce((s, n) => s + n.y, 0) / series.length;
      series.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
      const start = series.findIndex((n) => n === cell);
      const nodes = start > 0
        ? [...series.slice(start), ...series.slice(0, start)]
        : series;
      for (const w of wires.slice(0, 3)) {
        if (!nodes.includes(w)) nodes.push(w);
      }
      ctx.save();
      ctx.strokeStyle = (!placementOk || open) ? MUTED : '#1e6b3a';
      ctx.lineWidth = (!placementOk || open) ? 1.6 : 2.4;
      ctx.setLineDash((!placementOk || open) ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i += 1) ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.lineTo(cell.x, cell.y + 30);
      ctx.lineTo(cell.x, cell.y);
      ctx.stroke();
      ctx.restore();
      if (!placementOk) {
        label(ctx, L(lang, '靠近摆成支路', 'cluster into a branch'), (cell.x + lamp.x) / 2, Math.min(cell.y, lamp.y) - 24, MUTED, 11, 'center');
        return;
      }
      if (!open) arrow(ctx, cell.x + 8, cell.y - 16, cell.x + 40, cell.y - 16, RAY, 1.6);
      if (ammeter) label(ctx, `${I.toFixed(2)} A`, ammeter.x, ammeter.y - 22, SEC, 11, 'center');
      if (voltmeter) {
        dashLine(ctx, voltmeter.x, voltmeter.y, lamp.x, lamp.y, Vnear ? SEC : MUTED, 1.2);
        label(ctx, Vnear ? `${Vlamp.toFixed(2)} V` : L(lang, '未并联', 'not parallel'), voltmeter.x, voltmeter.y - 22, Vnear ? RAY2 : MUTED, 11, 'center');
      }
      if (sw && far) {
        dashLine(ctx, sw.x, sw.y, midX, midY, MUTED, 1);
        label(ctx, L(lang, '靠近支路', 'near branch'), sw.x, sw.y - 18, MUTED, 10, 'center');
      }
      if (live) {
        label(ctx, open ? L(lang, '断路', 'open') : `I=${I.toFixed(2)} A · V=${Vlamp.toFixed(2)} V`, (cell.x + lamp.x) / 2, Math.min(cell.y, lamp.y) - 28, open ? MUTED : '#1e6b3a', 11, 'center');
        if (!open) label(ctx, 'I = U / R', (cell.x + lamp.x) / 2, Math.min(cell.y, lamp.y) - 44, SEC, 11, 'center');
      }
    },
  };
}

function sceneSound() {
  // No junior gear models a tuning fork; a lone wood block is not a sound source.
  return null;
}

/** Collect item ids claimed by a scene so leftover gear can form other scenes. */
function claimIds(kind, items) {
  const ids = (...parts) => [...new Set(parts.filter((p) => p?.id).map((p) => p.id))];
  const near = (anchor, list, r = 160) => {
    if (!anchor) return [];
    return list
      .filter((it) => Math.hypot(it.x - anchor.x, it.y - anchor.y) <= r)
      .sort((a, b) => Math.hypot(a.x - anchor.x, a.y - anchor.y) - Math.hypot(b.x - anchor.x, b.y - anchor.y));
  };
  switch (kind) {
    case 'plane-mirror': {
      const m = one(items, 'planeMirror') || one(items, 'glassPlate');
      const candles = near(m, many(items, 'candle'), 220);
      const rail = near(m, many(items, 'opticalRail'), 120)[0];
      if (m?.equip === 'glassPlate') return ids(m, ...candles.slice(0, 2), rail);
      return ids(m, candles[0] || one(items, 'candle'), rail);
    }
    case 'reflection': {
      const m = one(items, 'planeMirror');
      const src = pickLightSource(near(m, items, 260).length ? near(m, items, 260) : items);
      return ids(m, src?.item);
    }
    case 'refraction': {
      const g = one(items, 'glassPlate');
      const src = pickLightSource(near(g, items, 260).length ? near(g, items, 260) : items);
      return ids(g, src?.item);
    }
    case 'convex-lens': {
      const lens = one(items, 'convexLens');
      const obj = near(lens, many(items, 'candle'), 220)[0]
        || near(lens, many(items, 'pointSource'), 220)[0]
        || near(lens, many(items, 'parallelSource'), 220)[0];
      return ids(
        lens,
        obj,
        near(lens, many(items, 'screen'), 220)[0],
        near(lens, many(items, 'opticalRail'), 120)[0],
      );
    }
    case 'pinhole': {
      const hole = one(items, 'pinholeCard');
      return ids(
        hole,
        near(hole, many(items, 'candle'), 220)[0],
        near(hole, many(items, 'screen'), 220)[0],
        near(hole, many(items, 'opticalRail'), 120)[0],
      );
    }
    case 'vision': {
      const lens = one(items, 'concaveLens');
      const src = near(lens, many(items, 'candle'), 220)[0]
        || near(lens, many(items, 'pointSource'), 220)[0]
        || near(lens, many(items, 'parallelSource'), 220)[0]
        || near(lens, many(items, 'laserPen'), 220)[0];
      return ids(lens, src, near(lens, many(items, 'opticalRail'), 120)[0]);
    }
    case 'circuit': {
      const cell = one(items, 'cell');
      return ids(
        cell,
        near(cell, many(items, 'lamp'), 280)[0] || one(items, 'lamp'),
        near(cell, many(items, 'switch'), 280)[0],
        near(cell, many(items, 'resistor'), 280)[0],
        near(cell, many(items, 'rheostat'), 280)[0],
        near(cell, many(items, 'ammeter'), 280)[0],
        near(cell, many(items, 'voltmeter'), 280)[0],
        ...near(cell, many(items, 'wire'), 300).slice(0, 3),
      );
    }
    case 'lever': {
      const beam = one(items, 'lever');
      const loads = near(beam, [...many(items, 'weight'), ...many(items, 'block')], 180);
      return ids(beam, ...(loads.length ? loads.slice(0, 4) : []));
    }
    case 'pulley': {
      const pulleys = many(items, 'pulley');
      const load = near(pulleys[0], many(items, 'weight'), 200)[0] || one(items, 'weight');
      return ids(...pulleys, load);
    }
    case 'buoyancy-weigh': {
      const scale = one(items, 'springScale');
      return ids(
        scale,
        near(scale, many(items, 'beaker'), 200)[0] || one(items, 'beaker'),
        near(scale, many(items, 'block'), 200)[0] || one(items, 'block'),
      );
    }
    case 'friction': {
      const block = one(items, 'block');
      return ids(
        block,
        near(block, many(items, 'springScale'), 180)[0] || one(items, 'springScale'),
        near(block, many(items, 'surface'), 180)[0],
      );
    }
    case 'spring-scale': {
      const scale = one(items, 'springScale');
      const load = near(scale, [...many(items, 'weight'), ...many(items, 'block')], 180)[0];
      return ids(scale, load);
    }
    case 'density-lab': {
      const cyl = one(items, 'cylinder');
      return ids(cyl, near(cyl, many(items, 'block'), 180)[0] || one(items, 'block'));
    }
    case 'archimedes': {
      const can = one(items, 'overflowCan');
      return ids(
        can,
        near(can, many(items, 'block'), 180)[0] || one(items, 'block'),
        near(can, many(items, 'cylinder'), 200)[0],
      );
    }
    case 'float-sink': {
      const beaker = one(items, 'beaker');
      return ids(beaker, near(beaker, many(items, 'block'), 120)[0] || one(items, 'block'));
    }
    case 'solid-pressure': {
      const pad = one(items, 'surface');
      return ids(near(pad, many(items, 'block'), 120)[0] || one(items, 'block'), pad);
    }
    case 'atmosphere':
      return ids(one(items, 'beaker'), one(items, 'cylinder'));
    case 'melting':
      return ids(one(items, 'beaker'), one(items, 'thermometer'));
    case 'boiling':
      return ids(one(items, 'beaker'), one(items, 'thermometer'), one(items, 'candle'));
    case 'liquid-pressure':
      return ids(one(items, 'beaker'));
    case 'balance': {
      const bal = one(items, 'balance');
      return ids(bal, near(bal, many(items, 'block'), 140)[0], near(bal, many(items, 'weight'), 140)[0]);
    }
    case 'ruler': {
      const ruler = one(items, 'ruler');
      return ids(ruler, near(ruler, many(items, 'block'), 160)[0]);
    }
    case 'stopwatch':
      return ids(one(items, 'stopwatch'));
    case 'thermometer': {
      const th = one(items, 'thermometer');
      // Don't steal a candle/beaker that belong to denser scenes — only claim the thermometer.
      return ids(th);
    }
    case 'bar-magnet':
      return ids(one(items, 'barMagnet'));
    case 'sound-wave':
      return ids(one(items, 'block'));
    default:
      return [];
  }
}

/**
 * Pick a single scene from a gear pool (does not recurse into leftovers).
 */
function inferOneScene(items, lang, probes) {
  if (!items.length) return null;
  const candles = many(items, 'candle');
  const plane = one(items, 'planeMirror');
  const glass = one(items, 'glassPlate');

  // --- Optics priority ---
  const light = pickLightSource(items);
  const hasRay = !!(light && isRaySource(light.kind));
  if (glass && candles.length >= 2) {
    return scenePlaneMirror(items, lang);
  }
  if (plane && candles.length >= 1) {
    const imaging = scenePlaneMirror(items, lang);
    const refl = sceneReflection(items, lang, probes);
    if (imaging && refl) {
      return {
        ...imaging,
        kind: 'plane-mirror',
        reflection: refl,
        placementOk: !!(imaging.placementOk ?? true) && !!refl.placementOk,
        score: Math.max(imaging.score || 0, refl.score || 0, 6),
        draw(ctx, live) {
          imaging.draw?.(ctx, live);
          refl.draw?.(ctx, live);
        },
        readout: [...imaging.readout, ...refl.readout],
      };
    }
    return imaging || refl;
  }
  if (plane && hasRay) return sceneReflection(items, lang, probes);
  if (glass && (candles.length === 1 || hasRay)) return sceneRefraction(items, lang, probes);
  if (plane && candles.length === 0 && !hasRay) return sceneReflection(items, lang, probes);
  if (glass && candles.length === 0 && !hasRay) return sceneRefraction(items, lang, probes);

  if (one(items, 'convexLens') && one(items, 'parallelSource') && !candles.length && !one(items, 'pointSource')) {
    return sceneParallelFocus(items, lang);
  }
  if (one(items, 'concaveLens') && one(items, 'parallelSource') && !candles.length && !one(items, 'pointSource')) {
    return sceneParallelDiverge(items, lang);
  }
  if (one(items, 'convexLens') && one(items, 'pointSource') && !candles.length) {
    return scenePointLens(items, lang, 12);
  }
  if (one(items, 'concaveLens') && one(items, 'pointSource') && !candles.length) {
    return scenePointLens(items, lang, -12);
  }
  if (one(items, 'convexLens') && candles.length) {
    return sceneConvexLens(items, lang);
  }
  if (one(items, 'concaveLens') && candles.length) {
    return sceneConcaveLens(items, lang);
  }
  if (one(items, 'concaveLens') && one(items, 'laserPen')) {
    return sceneLaserLens(items, lang, 'concave');
  }
  if (one(items, 'convexLens') && one(items, 'laserPen')) {
    return sceneLaserLens(items, lang, 'convex');
  }
  if (one(items, 'pinholeCard') && candles.length) return scenePinhole(items, lang);

  const chain = [
    sceneCircuit,
    sceneLever,
    scenePulley,
    sceneBuoyWeigh,
    sceneFriction,
    sceneSpring,
    sceneDensity,
    sceneArchimedes,
    sceneFloat,
    sceneSolidPressure,
    sceneAtmosphere,
    sceneMelting,
    sceneBoiling,
    sceneLiquidPressure,
    sceneBalance,
    sceneThermometer,
    sceneRuler,
    sceneStopwatch,
    sceneMagnet,
    sceneSound,
  ];
  for (const fn of chain) {
    const s = fn(items, lang);
    if (s) return s;
  }
  return null;
}

function composeScenes(scenes, lang) {
  if (scenes.length === 1) return scenes[0];
  const primary = scenes[0];
  const n = scenes.length;
  return {
    kind: 'mixed',
    simId: primary.simId,
    placementOk: scenes.some((s) => !!s.placementOk),
    title: {
      zh: `${primary.title.zh} 等 ${n} 组`,
      en: `${primary.title.en} + ${n - 1} more`,
    },
    score: scenes.reduce((a, s) => a + (s.score || 0), 0),
    scenes,
    lampOn: scenes.some((s) => s.lampOn),
    switchClosed: scenes.some((s) => s.switchClosed),
    probes: scenes.find((s) => s.probes?.aim)?.probes || null,
    reflection: scenes.find((s) => s.reflection)?.reflection || null,
    used: scenes.flatMap((s) => s.used || []),
    focusIdx: 0,
    readout: scenes.flatMap((s, i) => [
      ro('Group', `组 ${i + 1}`, lang === 'en' ? s.title.en : s.title.zh),
      ...(s.readout || []),
    ]),
    draw(ctx, live) {
      const focus = Number.isInteger(this.focusIdx) ? this.focusIdx : 0;
      scenes.forEach((s, i) => {
        ctx.save();
        if (i !== focus) ctx.globalAlpha = 0.38;
        if (s.ghost) drawGhost(ctx, s.ghost, lang);
        s.draw?.(ctx, live && i === focus, lang);
        ctx.restore();
      });
    },
  };
}

/**
 * Infer on-canvas scene(s). Mixed gear claims into parallel groups so a
 * candle+mirror bench can still run a cell+lamp circuit beside it.
 */
export function inferScene(items, lang = 'zh', probes = null) {
  let pool = items.slice();
  const found = [];
  const maxGroups = 8;
  while (pool.length && found.length < maxGroups) {
    const s = inferOneScene(pool, lang, probes);
    if (!s) break;
    const used = claimIds(s.kind, pool);
    if (!used.length) break;
    s.used = used;
    found.push(s);
    const drop = new Set(used);
    pool = pool.filter((it) => !drop.has(it.id));
  }
  if (!found.length) return null;
  found.sort((a, b) => (b.score || 0) - (a.score || 0));
  return composeScenes(found, lang);
}

/** All non-overlapping scene groups (same peel as inferScene). */
export function inferScenes(items, lang = 'zh', probes = null) {
  const mixed = inferScene(items, lang, probes);
  if (!mixed) return [];
  if (mixed.kind === 'mixed' && mixed.scenes) return mixed.scenes;
  return [mixed];
}

export function drawGhost(ctx, ghost, lang) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.42;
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
    ghost.virtual === false ? L(lang, '实像', 'real image') : L(lang, '虚像', 'virtual image'),
    ghost.x,
    ghost.y + hh + 14,
  );
  ctx.restore();
}

export function drawSceneOverlay(ctx, scene, live, lang, focusIdx = null) {
  if (!scene) return;
  if (scene.kind === 'mixed') {
    if (focusIdx != null) scene.focusIdx = focusIdx;
    scene.draw?.(ctx, live, lang);
    return;
  }
  if (scene.ghost) drawGhost(ctx, scene.ghost, lang);
  scene.draw?.(ctx, live, lang);
}

/** Which mixed-scene group owns this item id (or -1). */
export function sceneIndexForItem(scene, itemId) {
  if (!scene || !itemId) return -1;
  if (scene.kind === 'mixed' && Array.isArray(scene.scenes)) {
    return scene.scenes.findIndex((s) => (s.used || []).includes(itemId));
  }
  if ((scene.used || []).includes(itemId)) return 0;
  return -1;
}

/** Readouts for the focused group (or all if unfocused single scene). */
export function focusedReadout(scene, focusIdx = 0) {
  if (!scene) return [];
  if (scene.kind === 'mixed' && Array.isArray(scene.scenes)) {
    const i = Math.max(0, Math.min(scene.scenes.length - 1, focusIdx || 0));
    const s = scene.scenes[i];
    return s?.readout || [];
  }
  return scene.readout || [];
}

/** Hit-test synthetic aim probe for reflection/refraction. */
export function hitAimProbe(scene, x, y) {
  if (scene?.kind === 'mixed' && Array.isArray(scene.scenes)) {
    for (const s of scene.scenes) {
      const hit = hitAimProbe(s, x, y);
      if (hit) return hit;
    }
    return null;
  }
  const aim = scene?.probes?.aim || (scene?.src?.synthetic ? scene.src : null);
  if (!aim) return null;
  if (Math.hypot(x - aim.x, y - aim.y) <= 14) return aim;
  return null;
}
