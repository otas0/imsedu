/**
 * Marked-slot layouts for junior Experiment track.
 * Place the listed equipment into matching slots to unlock the live sim.
 */

/** @typedef {{ id: string, x: number, y: string, equip: string, label?: { zh: string, en: string } }} Slot */
/** @typedef {{ simId: string, title: { zh: string, en: string }, slots: Slot[], tray: string[] }} GuidedLayout */

/** Fraction helpers: x in [0,1] of stage width; y is 'bench' mid-band. */
export const GUIDED_LAYOUTS = {
  'plane-mirror': {
    simId: 'plane-mirror',
    title: { zh: '平面镜成像', en: 'Plane-mirror imaging' },
    tray: ['candle', 'candle', 'glassPlate'],
    slots: [
      { id: 'obj', x: 0.28, y: 0.55, equip: 'candle', label: { zh: '物 A', en: 'Object A' } },
      { id: 'glass', x: 0.50, y: 0.55, equip: 'glassPlate', label: { zh: '玻璃板', en: 'Glass' } },
      { id: 'match', x: 0.72, y: 0.55, equip: 'candle', label: { zh: '像侧 B', en: 'Match B' } },
    ],
  },
  'convex-lens': {
    simId: 'convex-lens',
    title: { zh: '凸透镜成像', en: 'Convex-lens imaging' },
    tray: ['candle', 'convexLens', 'screen', 'opticalRail'],
    slots: [
      { id: 'rail', x: 0.50, y: 0.72, equip: 'opticalRail', label: { zh: '光具座', en: 'Bench' } },
      { id: 'obj', x: 0.26, y: 0.50, equip: 'candle', label: { zh: '物', en: 'Object' } },
      { id: 'lens', x: 0.50, y: 0.50, equip: 'convexLens', label: { zh: '透镜', en: 'Lens' } },
      { id: 'scr', x: 0.74, y: 0.50, equip: 'screen', label: { zh: '光屏', en: 'Screen' } },
    ],
  },
  pinhole: {
    simId: 'pinhole',
    title: { zh: '小孔成像', en: 'Pinhole imaging' },
    tray: ['candle', 'pinholeCard', 'screen'],
    slots: [
      { id: 'obj', x: 0.26, y: 0.52, equip: 'candle', label: { zh: '物', en: 'Object' } },
      { id: 'hole', x: 0.50, y: 0.52, equip: 'pinholeCard', label: { zh: '小孔', en: 'Pinhole' } },
      { id: 'scr', x: 0.74, y: 0.52, equip: 'screen', label: { zh: '光屏', en: 'Screen' } },
    ],
  },
  reflection: {
    simId: 'reflection',
    title: { zh: '光的反射', en: 'Reflection' },
    tray: ['planeMirror'],
    slots: [
      { id: 'mirror', x: 0.55, y: 0.55, equip: 'planeMirror', label: { zh: '镜面', en: 'Mirror' } },
    ],
  },
  refraction: {
    simId: 'refraction',
    title: { zh: '光的折射', en: 'Refraction' },
    tray: ['glassPlate'],
    slots: [
      { id: 'glass', x: 0.52, y: 0.55, equip: 'glassPlate', label: { zh: '玻璃砖', en: 'Glass block' } },
    ],
  },
  vision: {
    simId: 'vision',
    title: { zh: '近视与远视', en: 'Vision' },
    tray: ['concaveLens', 'convexLens'],
    slots: [
      { id: 'lens', x: 0.42, y: 0.52, equip: 'concaveLens', label: { zh: '眼镜片', en: 'Spectacle' } },
    ],
  },
  circuit: {
    simId: 'circuit',
    title: { zh: '电路', en: 'Circuit' },
    tray: ['cell', 'switch', 'lamp', 'ammeter', 'wire', 'wire'],
    slots: [
      { id: 'cell', x: 0.22, y: 0.45, equip: 'cell', label: { zh: '电源', en: 'Cell' } },
      { id: 'sw', x: 0.40, y: 0.45, equip: 'switch', label: { zh: '开关', en: 'Switch' } },
      { id: 'lamp', x: 0.58, y: 0.45, equip: 'lamp', label: { zh: '灯', en: 'Lamp' } },
      { id: 'A', x: 0.76, y: 0.45, equip: 'ammeter', label: { zh: '电流表', en: 'Ammeter' } },
    ],
  },
  'density-lab': {
    simId: 'density-lab',
    title: { zh: '测密度', en: 'Density lab' },
    tray: ['cylinder', 'block', 'balance'],
    slots: [
      { id: 'cyl', x: 0.34, y: 0.52, equip: 'cylinder', label: { zh: '量筒', en: 'Cylinder' } },
      { id: 'sample', x: 0.55, y: 0.58, equip: 'block', label: { zh: '样品', en: 'Sample' } },
      { id: 'bal', x: 0.76, y: 0.52, equip: 'balance', label: { zh: '天平', en: 'Balance' } },
    ],
  },
  archimedes: {
    simId: 'archimedes',
    title: { zh: '阿基米德原理', en: 'Archimedes' },
    tray: ['overflowCan', 'cylinder', 'block'],
    slots: [
      { id: 'can', x: 0.34, y: 0.52, equip: 'overflowCan', label: { zh: '溢水杯', en: 'Overflow can' } },
      { id: 'catch', x: 0.62, y: 0.55, equip: 'cylinder', label: { zh: '接杯', en: 'Catch cylinder' } },
      { id: 'obj', x: 0.48, y: 0.42, equip: 'block', label: { zh: '物体', en: 'Object' } },
    ],
  },
  'float-sink': {
    simId: 'float-sink',
    title: { zh: '漂浮与下沉', en: 'Float and sink' },
    tray: ['beaker', 'block'],
    slots: [
      { id: 'beaker', x: 0.48, y: 0.52, equip: 'beaker', label: { zh: '容器', en: 'Vessel' } },
      { id: 'obj', x: 0.48, y: 0.40, equip: 'block', label: { zh: '物体', en: 'Object' } },
    ],
  },
  lever: {
    simId: 'lever',
    title: { zh: '杠杆', en: 'Lever' },
    tray: ['lever', 'weight', 'weight'],
    slots: [
      { id: 'beam', x: 0.50, y: 0.50, equip: 'lever', label: { zh: '杠杆', en: 'Lever' } },
      { id: 'w1', x: 0.32, y: 0.42, equip: 'weight', label: { zh: '动力', en: 'Effort' } },
      { id: 'w2', x: 0.68, y: 0.42, equip: 'weight', label: { zh: '阻力', en: 'Load' } },
    ],
  },
  pulley: {
    simId: 'pulley',
    title: { zh: '滑轮组', en: 'Pulley' },
    tray: ['pulley', 'pulley', 'weight'],
    slots: [
      { id: 'fixed', x: 0.48, y: 0.36, equip: 'pulley', label: { zh: '定滑轮', en: 'Fixed' } },
      { id: 'move', x: 0.48, y: 0.58, equip: 'pulley', label: { zh: '动滑轮', en: 'Movable' } },
      { id: 'load', x: 0.48, y: 0.72, equip: 'weight', label: { zh: '物重', en: 'Load' } },
    ],
  },
  'spring-scale': {
    simId: 'spring-scale',
    title: { zh: '弹簧测力计', en: 'Spring scale' },
    tray: ['springScale', 'weight'],
    slots: [
      { id: 'scale', x: 0.48, y: 0.42, equip: 'springScale', label: { zh: '测力计', en: 'Scale' } },
      { id: 'load', x: 0.48, y: 0.72, equip: 'weight', label: { zh: '挂钩砝码', en: 'Hook mass' } },
    ],
  },
  friction: {
    simId: 'friction',
    title: { zh: '摩擦力', en: 'Friction' },
    tray: ['surface', 'block', 'springScale'],
    slots: [
      { id: 'ground', x: 0.50, y: 0.68, equip: 'surface', label: { zh: '接触面', en: 'Surface' } },
      { id: 'block', x: 0.42, y: 0.52, equip: 'block', label: { zh: '木块', en: 'Block' } },
      { id: 'pull', x: 0.68, y: 0.52, equip: 'springScale', label: { zh: '拉力计', en: 'Pull scale' } },
    ],
  },
  'solid-pressure': {
    simId: 'solid-pressure',
    title: { zh: '固体压强', en: 'Solid pressure' },
    tray: ['block', 'surface'],
    slots: [
      { id: 'pad', x: 0.50, y: 0.68, equip: 'surface', label: { zh: '受力面', en: 'Area' } },
      { id: 'obj', x: 0.50, y: 0.50, equip: 'block', label: { zh: '压力块', en: 'Load' } },
    ],
  },
  'liquid-pressure': {
    simId: 'liquid-pressure',
    title: { zh: '液体压强', en: 'Liquid pressure' },
    tray: ['beaker'],
    slots: [
      { id: 'vessel', x: 0.50, y: 0.52, equip: 'beaker', label: { zh: '容器', en: 'Vessel' } },
    ],
  },
  atmosphere: {
    simId: 'atmosphere',
    title: { zh: '大气压', en: 'Atmosphere' },
    tray: ['beaker', 'cylinder'],
    slots: [
      { id: 'dish', x: 0.46, y: 0.62, equip: 'beaker', label: { zh: '水银槽', en: 'Dish' } },
      { id: 'tube', x: 0.54, y: 0.42, equip: 'cylinder', label: { zh: '玻璃管', en: 'Tube' } },
    ],
  },
  'buoyancy-weigh': {
    simId: 'buoyancy-weigh',
    title: { zh: '浸没称重', en: 'Weigh under liquid' },
    tray: ['springScale', 'beaker', 'block'],
    slots: [
      { id: 'scale', x: 0.36, y: 0.36, equip: 'springScale', label: { zh: '测力计', en: 'Scale' } },
      { id: 'beaker', x: 0.58, y: 0.58, equip: 'beaker', label: { zh: '液体', en: 'Liquid' } },
      { id: 'obj', x: 0.58, y: 0.42, equip: 'block', label: { zh: '物体', en: 'Object' } },
    ],
  },
  balance: {
    simId: 'balance',
    title: { zh: '天平', en: 'Balance' },
    tray: ['balance', 'weight', 'block'],
    slots: [
      { id: 'bal', x: 0.50, y: 0.50, equip: 'balance', label: { zh: '天平', en: 'Balance' } },
      { id: 'obj', x: 0.32, y: 0.42, equip: 'block', label: { zh: '物', en: 'Object' } },
      { id: 'wts', x: 0.68, y: 0.42, equip: 'weight', label: { zh: '砝码', en: 'Weights' } },
    ],
  },
  ruler: {
    simId: 'ruler',
    title: { zh: '刻度尺', en: 'Ruler' },
    tray: ['ruler', 'block'],
    slots: [
      { id: 'ruler', x: 0.50, y: 0.55, equip: 'ruler', label: { zh: '尺', en: 'Ruler' } },
      { id: 'obj', x: 0.42, y: 0.42, equip: 'block', label: { zh: '被测物', en: 'Object' } },
    ],
  },
  stopwatch: {
    simId: 'stopwatch',
    title: { zh: '秒表', en: 'Stopwatch' },
    tray: ['stopwatch'],
    slots: [
      { id: 'watch', x: 0.50, y: 0.50, equip: 'stopwatch', label: { zh: '秒表', en: 'Watch' } },
    ],
  },
  thermometer: {
    simId: 'thermometer',
    title: { zh: '温度计', en: 'Thermometer' },
    tray: ['thermometer', 'beaker'],
    slots: [
      { id: 'beaker', x: 0.42, y: 0.55, equip: 'beaker', label: { zh: '液体', en: 'Liquid' } },
      { id: 'th', x: 0.58, y: 0.45, equip: 'thermometer', label: { zh: '温度计', en: 'Thermometer' } },
    ],
  },
  melting: {
    simId: 'melting',
    title: { zh: '熔化', en: 'Melting' },
    tray: ['beaker', 'thermometer'],
    slots: [
      { id: 'beaker', x: 0.42, y: 0.55, equip: 'beaker', label: { zh: '晶体', en: 'Crystal' } },
      { id: 'th', x: 0.58, y: 0.45, equip: 'thermometer', label: { zh: '温度计', en: 'Thermometer' } },
    ],
  },
  boiling: {
    simId: 'boiling',
    title: { zh: '沸腾', en: 'Boiling' },
    tray: ['beaker', 'thermometer'],
    slots: [
      { id: 'beaker', x: 0.42, y: 0.55, equip: 'beaker', label: { zh: '液体', en: 'Liquid' } },
      { id: 'th', x: 0.58, y: 0.45, equip: 'thermometer', label: { zh: '温度计', en: 'Thermometer' } },
    ],
  },
  'bar-magnet': {
    simId: 'bar-magnet',
    title: { zh: '条形磁铁', en: 'Bar magnet' },
    tray: ['barMagnet'],
    slots: [
      { id: 'mag', x: 0.50, y: 0.50, equip: 'barMagnet', label: { zh: '磁铁', en: 'Magnet' } },
    ],
  },
  'sound-wave': {
    simId: 'sound-wave',
    title: { zh: '音叉', en: 'Tuning fork' },
    tray: ['block'],
    slots: [
      { id: 'fork', x: 0.40, y: 0.50, equip: 'block', label: { zh: '音叉座', en: 'Fork stand' } },
    ],
  },
};

export function guidedLayoutFor(simId) {
  return GUIDED_LAYOUTS[simId] || null;
}

export function guidedSimIds() {
  return Object.keys(GUIDED_LAYOUTS);
}
