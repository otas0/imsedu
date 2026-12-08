import { readFileSync } from 'node:fs';
import { BOOKS, flatten, getBook } from '../js/curricula/index.js';
import { SIMS, loadAllSims } from '../js/sims/registry.js';
import {
  thinLens, thinLensRay, lensScreen, snell, pinholeImage, reflectionLaw, spectacle,
  hooke, twoForce, friction, inertiaCart, weight,
  solidPressure, hydrostatics, torricelli, bernoulliPipe,
  buoyancyOrigin, densityLab, floatState, archimedes, weighingBuoyancy,
  lever, pulley, workPower, circuit, electricalEnergy, CIRCUIT_LINKS,
  frames, segmentMotion, vtArea, projectile, energyTrack, melting,
  oscillator, rigidDisk, pendulumPair, centralOrbit, normalModes,
  specificHeat, ottoCycle, rulerReading, stopwatchReading, balanceReading, tuningFork, emWave,
  barMagnet, solenoidField, ampereForce, inductionRod, circularMotion, collide1d,
  twoCharges, currentFromCharge, thermometerReading,
  boiling, sublimation, soundAbsorb, echoRange,
  bohrLevels, internalEnergy, energyShare, efficiency, scaleLength,
  massEnergy, halfLife, photoelectric, capacitance, resistivity,
  lorentzForce, cyclotronRadius, pointField, fieldPotential,
  vacuumPlaneWave, idealGas, carnotEta, kineticGas, infiniteWell, finiteWell,
  doubleSlit, malus, telescope, acPeakRms, transformer, doppler, beats, dispersion, timeDilation,
  isingMetropolis, barrierTunnel, barrierScan, hydrogenRadial, gaussianPacket,
  maxwellHistogram, fourierSquare, membraneMode, bellSinglet, sternGerlach,
  lengthContraction, laserCavity, thinFilm, doubleSlitIntensity, simultaneity, coupledPendula,
} from '../js/physics/index.js';

await loadAllSims();

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  }
}
function near(a, b, eps, msg) {
  assert(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);
}

const lens = thinLens({ u: 30, f: 10, h: 6 });
near(lens.v, 15, 1e-9, 'lens v');
near(lens.m, -0.5, 1e-9, 'lens m');
assert(lens.kind === 'real' && lens.orient === 'inverted' && lens.size === 'diminished', 'lens nature');
const screen = lensScreen({ aperture: 2, screen: 15 }, lens);
assert(screen.aligned && screen.catchesImage, 'screen on v is sharp');
const inside = thinLens({ u: 8, f: 10, h: 4 });
assert(inside.kind === 'virtual' && inside.orient === 'erect' && inside.v < 0, 'inside focus');
assert(lensScreen({ aperture: 2, screen: 20 }, inside).catchesImage === false, 'no real image inside f');
const diverge = thinLens({ u: 24, f: -12, h: 6 });
near(diverge.v, -8, 1e-9, 'diverging lens v');
assert(diverge.kind === 'virtual' && diverge.orient === 'erect' && diverge.size === 'diminished', 'diverging image nature');
assert(diverge.m > 0 && diverge.m < 1, 'diverging m erect diminished');
near(thinLensRay({ h: 2, alpha: 0, f: 12, prop: 1 }).alphaOut, -2 / 12, 1e-9, 'convex bends toward axis (+x)');
near(thinLensRay({ h: 2, alpha: 0, f: -12, prop: 1 }).alphaOut, 2 / 12, 1e-9, 'concave bends away from axis (+x)');
near(thinLensRay({ h: 2, alpha: 0, f: -12, prop: -1 }).alphaOut, -2 / 12, 1e-9, 'concave from the right uses prop sign');
near(thinLensRay({ h: 2, alpha: 0, f: 12, prop: -1 }).alphaOut, 2 / 12, 1e-9, 'convex from the right uses prop sign');

const ray = snell({ theta: 30, n1: 1, n2: 1.5 });
near(ray.theta2, (Math.asin(0.5 / 1.5) * 180) / Math.PI, 1e-9, 'snell');
assert(snell({ theta: 50, n1: 1.5, n2: 1 }).tir === true, 'TIR');
const pin = pinholeImage({ H: 8, u: 20, v: 10, d: 0.2 });
near(pin.hImg, 4, 1e-9, 'pinhole height');
near(pin.spot, 0.2 * 30 / 20, 1e-9, 'pinhole spot');
assert(reflectionLaw({ theta: 35 }).thetaR === 35, 'reflection');

const eye = spectacle({ mode: 'myopia', farCm: 50, objectCm: 800, readingCm: 25, nearCm: 100 });
near(eye.power, -2, 1e-9, 'myopia -2 D');
const far = spectacle({ mode: 'hyperopia', farCm: 50, objectCm: 800, readingCm: 25, nearCm: 100 });
near(far.power, 3, 1e-6, 'hyperopia +3 D');

assert(hooke({ k: 200, x: 0.04, xMax: 0.1 }).F === 8, 'hooke');
assert(hooke({ k: 200, x: 0.12, xMax: 0.1 }).F === null, 'hooke limit');
const bal = twoForce({ F1: 6, F2: -6, m: 2, sameBody: true, collinear: true }, 1);
assert(bal.balanced && bal.a === 0, 'equilibrium');
const pair = twoForce({ F1: 6, F2: -6, m: 2, sameBody: false, collinear: true }, 1);
assert(!pair.balanced && pair.reason === 'two-bodies', 'third law is not equilibrium');
near(weight({ m: 2, g: 9.8 }).G, 19.6, 1e-9, 'weight');

const still = friction({ F: 4, m: 2, g: 9.8, muS: 0.4, muK: 0.3, area: 0.01 }, 1);
const wide = friction({ F: 4, m: 2, g: 9.8, muS: 0.4, muK: 0.3, area: 0.1 }, 1);
assert(still.regime === 'static' && still.friction === wide.friction, 'area does not enter friction');
const slide = friction({ F: 12, m: 2, g: 9.8, muS: 0.4, muK: 0.3 }, 0);
assert(slide.regime === 'kinetic', 'kinetic when F exceeds μs N');
const coast = inertiaCart({ v0: 1.2, mu: 0, g: 9.8, xStop: 1 }, 2);
near(coast.vBlock, 1.2, 1e-9, 'μ = 0 keeps v0');
assert(coast.xBlock > coast.xCart, 'block continues');

near(solidPressure({ F: 20, A: 0.01 }).p, 2000, 1e-9, 'pressure');
const hydro = hydrostatics({ rho: 1000, g: 9.8, h: 0.2, A1: 0.02, A2: 0.008, h1: 0.12, rho2: 800 });
near(hydro.pGauge, 1960, 1e-9, 'ρgh');
near(hydro.h2, 0.15, 1e-9, 'u-tube');
assert(hydro.Fwide > hydro.Fnarrow && hydro.pGauge === hydro.Fwide / hydro.A1, 'same p, different F');
near(torricelli({ P: 1.013e5, g: 9.8, r: 0.1 }).h, 0.76, 0.002, 'torricelli');
const pipe = bernoulliPipe({ A1: 0.02, A2: 0.01, v1: 2, rho: 1000, P1: 120000 });
near(pipe.v2, 4, 1e-9, 'continuity');
assert(pipe.P2 < pipe.P1, 'faster means lower pressure');

const cube = buoyancyOrigin({ a: 0.1, rho: 1000, g: 9.8, hTop: 0.05 });
near(cube.Fb, cube.rho * cube.g * cube.Vsub, 1e-9, 'pressure difference is Archimedes');
near(cube.Fb, 9.8, 1e-9, 'fully submerged cube');
const lab = densityLab({ rho: 2700, V: 20, V1: 40 });
near(lab.m, 54, 1e-9, 'lab mass');
near(lab.rhoMeas, 2700, 1e-6, 'lab recovers ρ');
assert(lab.rhoIfForgot !== lab.rhoMeas, 'forgetting V1 changes ρ');
const wood = floatState({ mode: 'solid', rhoO: 600, rhoL: 1000, V: 0.002, g: 9.8, mass: 0, ballast: 0 });
assert(wood.state === 'floating' && Math.abs(wood.fraction - 0.6) < 1e-9, 'wood floats');
const ship = floatState({ mode: 'ship', rhoL: 1000, V: 1.2, g: 9.8, mass: 800, ballast: 0, rhoO: 0 });
assert(ship.state === 'floating', 'ship floats');
const sub = floatState({ mode: 'submarine', rhoL: 1000, V: 1.2, g: 9.8, mass: 900, ballast: 500, rhoO: 0 });
assert(sub.state === 'sunk', 'ballast sinks the submarine');
near(archimedes({ V: 0.0003, frac: 0.5, rho: 1000, g: 9.8 }).Fb, 1000 * 9.8 * 0.00015, 1e-9, 'archimedes');
const hang = weighingBuoyancy({ V: 0.0002, g: 9.8, rhoL: 1000, rhoO: 2700 });
near(hang.T, hang.G - hang.Fb, 1e-9, 'weighing');

const balancedLever = lever({ F1: 4, L1: 0.3, F2: 6, L2: 0.2 });
assert(balancedLever.balanced && Math.abs(balancedLever.tau) < 1e-9, 'lever balances');
const block = pulley({ n: 3, G: 12, Gp: 3, s: 0.6 });
near(block.F, 5, 1e-9, 'pulley force');
near(block.h, 0.2, 1e-9, 'pulley height');
near(block.eta, 0.8, 1e-9, 'pulley efficiency');
near(workPower({ F: 10, s: 2, theta: 60, t: 4 }).W, 10, 1e-9, 'work at 60°');

const series = circuit({ layout: 'series', links: CIRCUIT_LINKS.series, closed: true, E: 3, r: 0.5, R1: 4, R2: 6, Rs: 10 });
near(series.I, 3 / 10.5, 1e-9, 'series current');
near(series.I1, series.I2, 1e-9, 'series currents match');
const opened = circuit({ ...series, links: CIRCUIT_LINKS.series, closed: false, E: 3, r: 0.5, R1: 4, R2: 6, Rs: 10 });
assert(opened.fault === 'open' && Math.abs(opened.I) < 1e-8, 'open switch');
const dead = circuit({ layout: 'series', links: 'bp-bn', closed: true, E: 3, r: 0.5, R1: 4, R2: 6, Rs: 10 });
assert(dead.fault === 'short', 'short across the battery');
near(dead.I, 6, 1e-9, 'short current E/r');
const ohm = circuit({ layout: 'ohm', links: CIRCUIT_LINKS.ohm, closed: true, E: 6, r: 1, R1: 10, R2: 10, Rs: 10 });
near(ohm.U1, ohm.I1 * 10, 1e-9, 'ohm U = IR');
const joule = electricalEnergy({
  layout: 'series', links: CIRCUIT_LINKS.series, closed: true, E: 6, r: 0.5, R1: 6, R2: 0, Rs: 0, t: 10,
});
near(joule.I1, 6 / 6.5, 1e-9, 'joule load current');
near(joule.P, Math.abs(joule.U1 * joule.I1), 1e-9, 'P = UI');
near(joule.W, joule.P * 10, 1e-9, 'W = Pt');
near(joule.Q, joule.I1 * joule.I1 * 6 * 10, 1e-9, 'Q = I²Rt');
near(joule.Q, joule.W, 1e-9, 'pure resistor Q = W');
const house = electricalEnergy({
  layout: 'household', links: CIRCUIT_LINKS.household, closed: true, E: 220, r: 2, R1: 484, R2: 0, Rs: 0, t: 1,
});
near(house.I, 220 / 486, 1e-9, 'household load current');
assert(house.fault === 'ok' && !house.batteryShort, 'unused R2=Rs=0 is not a household short');
const houseShort = circuit({ layout: 'household', links: 'bp-bn', closed: true, E: 220, r: 2, R1: 484, R2: 0, Rs: 0 });
assert(houseShort.fault === 'short' && houseShort.batteryShort, 'household short is bp–bn');
near(houseShort.I, 110, 1e-9, 'household short is E/r');
const bypassLoad = circuit({
  layout: 'series', links: 'bp-s1,s2-a1,a2-b1,b2-bn,a1-a2', closed: true, E: 3, r: 0.5, R1: 4, R2: 6, Rs: 10,
});
assert(bypassLoad.fault === 'short' && bypassLoad.bypassed.includes('R1') && !bypassLoad.batteryShort, 'wire across R1 is a load bypass, not bp–bn');

const seen = frames({ frame: 'cart', vCart: 2, vPerson: 0.5, xCart0: 0, xPerson0: 0 }, 2);
near(seen.vPersonView, -1.5, 1e-9, 'person relative to the cart');
near(seen.xPersonView, -3, 1e-9, 'person position in the cart frame');
const piece = segmentMotion({ v1: 0.4, v2: 1.2, split: 3 }, 4);
near(piece.x, 0.4 * 3 + 1.2, 1e-9, 'two-piece position');
const area = vtArea({ v0: 2, a: 1, t1: 1, t2: 3 });
near(area.area, 8, 1e-9, 'v–t area');
near(area.area, area.displacement, 1e-9, 'area equals displacement');
const shot = projectile({ v0: 4, H: 5, g: 10 }, 0.5);
near(shot.x, 2, 1e-9, 'projectile x');
near(shot.y, 3.75, 1e-9, 'projectile y');
const coasting = energyTrack({ m: 1, g: 10, H: 2, alpha: 30, mu: 0 }, 0);
near(coasting.E, coasting.E0, 1e-9, 'energy starts at mgH');
const bottom = energyTrack({ m: 1, g: 10, H: 2, alpha: 30, mu: 0 }, 10);
near(bottom.KE, bottom.E0, 1e-6, 'bottom kinetic energy');
near(bottom.PE, 0, 1e-6, 'floor potential');
const ice = melting({ m: 0.1, P: 200, cS: 2100, cL: 4200, Lf: 3.34e5, T0: -20, Tm: 0, crystal: true }, 100);
assert(ice.phase === 'melting' && ice.T === 0, 'crystal plateau');
const glass = melting({ ...ice, crystal: false, m: 0.1, P: 200, cS: 2100, cL: 4200, Lf: 3.34e5, T0: -20, Tm: 0 }, 100);
assert(glass.phase === 'warming' && glass.T !== 0, 'no plateau without a crystal');

const spring = oscillator({ m: 0.5, k: 8, A: 0.12 }, 0.3);
near(spring.H, spring.H0, 1e-9, 'Hamiltonian conserved');
near(spring.residual, 0, 1e-9, 'Euler–Lagrange residual');
const disk = rigidDisk({ M: 2, R: 0.2, F: 4, phi: 90 }, 1);
near(disk.I, 0.04, 1e-12, 'disk inertia');
near(disk.alpha, 20, 1e-9, 'disk angular acceleration');
const swing = pendulumPair({ g: 9.8, L: 1, theta0: 0.4, delta: 0.01 }, 1);
assert(Math.abs(swing.E - swing.E0) < 1e-3, 'pendulum energy stays put');
const circle = centralOrbit({ GM: 1, r: 1, v: 1 }, Math.PI / 2);
assert(circle.kind === 'circle', 'circular orbit');
near(circle.x, 0, 0.02, 'quarter orbit x');
near(circle.y, 1, 0.02, 'quarter orbit y');
const modes = normalModes({ m: 1, k: 4, A1: 0.4, A2: 0 }, 0);
near(modes.w2, Math.sqrt(12), 1e-9, 'antisymmetric frequency');
near(modes.x1, modes.x2, 1e-9, 'symmetric mode');

const heat = specificHeat({ m1: 0.2, c1: 4200, m2: 0.2, c2: 900, P: 420, T0: 20 }, 10);
near(heat.Q, 4200, 1e-9, 'shared heat');
near(heat.dT1, 5, 1e-9, 'water rise Q/(c m)');
near(heat.dT2, 4200 / 180, 1e-9, 'sand rise');
assert(heat.dT2 > heat.dT1, 'smaller c rises more');

const otto = ottoCycle({ r: 8, Qin: 1000, Vmin: 0.0002 }, 0.5);
near(otto.eta, 1 - 1 / 8 ** 0.4, 1e-9, 'Otto η');
near(otto.W, otto.eta * 1000, 1e-9, 'W = η Qin');
near(otto.area, otto.W, 1e-6, 'p–V area equals W');
assert(otto.stroke.id === 'intake', 'first stroke is intake');
const power = ottoCycle({ r: 8, Qin: 1000, Vmin: 0.0002 }, 2.2);
assert(power.stroke.id === 'power', 'third stroke is power');
assert(flatten(getBook('sh-junior')).some((row) => row.lesson.sim === 'heat-engine'), 'heat-engine mounted');

const magnet = barMagnet({ strength: 0.7, flip: false });
assert(magnet.north === 'right' && magnet.south === 'left', 'bar magnet poles');
const sole = solenoidField({ n: 1000, I: 2, turns: 8 });
near(sole.B, 4e-7 * Math.PI * 1000 * 2, 1e-12, 'solenoid B = μ0 n I');
assert(sole.north === 'right', 'solenoid north with +I');
const amp = ampereForce({ B: 0.4, I: 3, L: 0.2 });
near(amp.F, 0.24, 1e-9, 'F = BIL');
const rod = inductionRod({ B: 0.5, ell: 0.2, x: 0.25, v: 1.5, R: 2 });
near(rod.flux, 0.025, 1e-9, 'Φ = Bℓx');
near(rod.emf, 0.15, 1e-9, 'ε = Bℓv');
near(rod.I, 0.075, 1e-9, 'I = ε/R');

const ruler = rulerReading({ trueCm: 3.64, division: 0.1 });
near(ruler.main, 3.6, 1e-9, 'ruler main mark');
assert(ruler.estimate === 4, 'ruler estimate digit');
near(ruler.reading, 3.64, 1e-9, 'ruler reading');
const watch = stopwatchReading({ t: 15 });
near(watch.reading, 15, 1e-9, 'stopwatch from angle');
near(watch.angle, Math.PI / 2, 1e-9, 'quarter turn is 15 s');
const scale = balanceReading({ object: 52.4, weights: 50, rider: 2.4 });
assert(scale.balanced, 'balance when weights + rider match');
near(scale.reading, 52.4, 1e-9, 'balance reading');
const fork = tuningFork({ f: 10, A: 2 }, 0.025);
near(fork.y, 2, 1e-9, 'fork at quarter period of 10 Hz');
const wave = emWave({ f: 1e8, A: 1 }, 0);
near(wave.lambda, 2.99792458, 1e-6, 'λ = c/f at 100 MHz');
near(wave.E, 0, 1e-9, 'E starts at 0');
const circ = circularMotion({ m: 0.5, r: 0.4, omega: 4 }, 0);
near(circ.v, 1.6, 1e-9, 'v = ωr');
near(circ.a, 6.4, 1e-9, 'a = ω²r');
near(circ.F, 3.2, 1e-9, 'F = ma');
const hit = collide1d({ m1: 2, m2: 1, u1: 3, u2: 0, kind: 'elastic' });
near(hit.p1, hit.p0, 1e-9, 'elastic momentum');
near(hit.ke1, hit.ke0, 1e-9, 'elastic KE');
const sticky = collide1d({ m1: 2, m2: 2, u1: 4, u2: -1, kind: 'inelastic' });
near(sticky.v1, sticky.v2, 1e-9, 'inelastic common speed');
near(sticky.p1, sticky.p0, 1e-9, 'inelastic momentum');
assert(sticky.ke1 < sticky.ke0 - 1e-9, 'inelastic loses KE');
const coulomb = twoCharges({ q1: 2e-6, q2: -3e-6, r: 0.2 });
assert(coulomb.sense === 'attract', 'unlike charges attract');
near(coulomb.F, (9e9 * 6e-12) / (0.2 * 0.2), 1e-6, 'Coulomb F');
const amps = currentFromCharge({ Q: 12, t: 4 });
near(amps.I, 3, 1e-9, 'I = Q/t');
const thermo = thermometerReading({ T: 40, Tmin: -20, Tmax: 100 });
near(thermo.frac, 0.5, 1e-9, 'thermometer mid-scale');

const boil = boiling({ m: 0.1, P: 400, cL: 4200, cV: 2000, Lv: 2.26e6, T0: 20, Tb: 100 }, 100);
assert(boil.phase === 'boiling' && boil.T === 100, 'boiling plateau');
const subl = sublimation({ m: 0.05, P: 200, cS: 1500, cG: 1000, Ls: 5.9e5, T0: -40, Ts: -20 }, 10);
assert(subl.phase === 'sublimating' && subl.T === -20, 'sublimation plateau');
const absorb = soundAbsorb({ I0: 1, R: 0.3, alpha: 2, d: 0.4 });
near(absorb.I, 0.7 * Math.exp(-0.8), 1e-9, 'sound absorb');
near(echoRange({ t: 0.02, v: 340 }).s, 3.4, 1e-9, 'echo range');
near(bohrLevels({ n: 2, n2: 1 }).E, -3.4, 1e-9, 'Bohr n=2');
near(internalEnergy({ W: 40, Q: -15 }).dU, 25, 1e-9, 'ΔU = W+Q');
near(energyShare({ E0: 100, f: 0.4 }).total, 100, 1e-9, 'energy share conserved');
near(efficiency({ Ein: 100, Eu: 35 }).eta, 0.35, 1e-9, 'efficiency');
assert(scaleLength({ L: 1e-10 }).nearest.id === 'atom', 'scale nearest atom');
near(massEnergy({ m: 1e-9 }).E, 1e-9 * 2.99792458e8 ** 2, 1e3, 'E=mc²');
near(halfLife({ N0: 1000, T: 10, t: 10 }).N, 500, 1e-6, 'one half-life');
assert(photoelectric({ W: 2.3, f: 1e14 }).emits === false, 'below cutoff');
near(capacitance({ Q: 2e-6, U: 5 }).C, 4e-7, 1e-15, 'C=Q/U');
near(resistivity({ rho: 1.7e-8, L: 2, A: 1e-6 }).R, 0.034, 1e-12, 'R=ρL/A');
near(lorentzForce({ q: 1.6e-19, v: 2e6, B: 0.05 }).F, 1.6e-19 * 2e6 * 0.05, 1e-30, 'F=qvB');
near(cyclotronRadius({ m: 9.1e-31, q: -1.6e-19, v: 2e6, B: 0.05 }).r, (9.1e-31 * 2e6) / (1.6e-19 * 0.05), 1e-12, 'cyclotron r');
near(pointField({ q: 2e-6, r: 0.2 }).E, (9e9 * 2e-6) / 0.04, 1e-6, 'point field');
near(fieldPotential({ E: 200, d: 0.05, q: 2e-6 }).U, 10, 1e-9, 'U=Ed');

const maxwell = vacuumPlaneWave({ f: 1e8, E0: 1 }, 0);
near(maxwell.lambda, 2.99792458, 1e-6, 'maxwell λ');
near(maxwell.Jd, maxwell.eps0 * maxwell.dEdt, 1e-12, 'Jd=ε0 dE/dt');
near(idealGas({ n: 1, T: 300, V: 0.024 }).pV, 1 * 8.314462618 * 300, 1e-6, 'pV=nRT');
near(carnotEta({ Th: 600, Tc: 300 }).eta, 0.5, 1e-9, 'Carnot η');
near(kineticGas({ rho: 1.2, vrms: 500 }).p, 1e5, 1e-6, 'kinetic p');
assert(infiniteWell({ n: 1, m: 9.1e-31, L: 1e-9 }).En > 0, 'well energy');
const fw = finiteWell({ m: 9.1e-31, L: 1e-9, V0: 1.6e-18, E: 2e-18 });
assert(fw.bound.length >= 1 && fw.bound[0].samples?.length > 10, 'finite-well ψ samples');
assert(fw.bound[0].parity === 'even' || fw.bound[0].parity === 'odd', 'finite-well parity');
near(fw.bound[0].integ, 1, 0.05, 'finite-well ∫|ψ₁|² ≈ 1');
near(doubleSlit({ lambda: 6e-7, D: 1.2, d: 2e-4 }).dy, (6e-7 * 1.2) / 2e-4, 1e-15, 'Δy');
near(malus({ I0: 1, theta: 60 }).I, 0.25, 1e-9, 'Malus');
near(telescope({ fObj: 50, fEye: 5 }).M, -10, 1e-9, 'telescope M');
near(acPeakRms({ Im: 2, Vm: 10, f: 50 }, 0).Irms, 2 / Math.SQRT2, 1e-9, 'Irms');
near(transformer({ n1: 100, n2: 20, U1: 220, I2: 5 }).U2, 44, 1e-9, 'transformer U2');
near(doppler({ f: 440, v: 340, vo: 0, vs: 20, observerToward: true, sourceToward: true }).fp, 440 * 340 / 320, 1e-9, 'doppler');
near(beats({ f1: 256, f2: 260, A: 1 }, 0).df, 4, 1e-9, 'beats');
near(dispersion({ omega0: 0, c: 2, k: 1 }).vg, 2, 1e-9, 'vg=c when ω0=0');
assert(timeDilation({ v: 0, dtau: 1 }).dt === 1, 'no dilation at rest');
assert(timeDilation({ v: 1.5e8, dtau: 1 }).gamma > 1, 'gamma>1');

const ising = isingMetropolis({ N: 8, T: 0.5, sweeps: 30, seed: 2 });
assert(ising.spins.length === 64 && ising.absM >= 0, 'ising lattice');
near(ising.Tc, 2 / Math.log(1 + Math.SQRT2), 1e-12, 'Onsager Tc');
const tun = barrierTunnel({ m: 9.1e-31, a: 1e-10, V0: 1.6e-18, E: 8e-19 });
assert(tun.regime === 'tunnel' && tun.T > 0 && tun.T < 1, 'tunnel T');
const scan = barrierScan({ m: 9.1e-31, a: 1e-10, V0: 1.6e-18, E: 2.4e-18, samples: 80 });
assert(scan.curve.length > 40 && Array.isArray(scan.peaks), 'barrier scan');
assert(scan.resonances.length >= 1 && scan.resonances[0].E > scan.V0, 'barrier k2a=nπ');
assert(scan.Emax >= scan.resonances[0].E * 1.04, 'barrier scan past first En');
const rad = hydrogenRadial({ n: 1, l: 0, r: 5.29177210903e-11 });
assert(rad.dens > 0 && rad.R !== 0, 'hydrogen R10 dens');
const a0 = 5.29177210903e-11;
const rho4 = 4;
const Rtab = (n, l, rh) => {
  const a = a0;
  if (n === 3 && l === 0) {
    return (2 / (3 * Math.sqrt(3))) * a ** -1.5 * (1 - (2 * rh) / 3 + (2 * rh * rh) / 27) * Math.exp(-rh / 3);
  }
  if (n === 3 && l === 1) {
    return (8 / (27 * Math.sqrt(6))) * a ** -1.5 * rh * (1 - rh / 6) * Math.exp(-rh / 3);
  }
  if (n === 3 && l === 2) {
    return (4 / (81 * Math.sqrt(30))) * a ** -1.5 * (rh * rh) * Math.exp(-rh / 3);
  }
  if (n === 4 && l === 0) {
    return (1 / 4) * a ** -1.5 * (1 - (3 * rh) / 4 + (rh * rh) / 8 - (rh ** 3) / 192) * Math.exp(-rh / 4);
  }
  if (n === 4 && l === 1) {
    return (Math.sqrt(5) / (16 * Math.sqrt(3))) * a ** -1.5 * rh * (1 - rh / 4 + (rh * rh) / 80) * Math.exp(-rh / 4);
  }
  if (n === 4 && l === 2) {
    return (1 / 64) * Math.sqrt(1 / 5) * a ** -1.5 * (rh * rh) * (1 - rh / 12) * Math.exp(-rh / 4);
  }
  if (n === 4 && l === 3) {
    return (1 / 768) * Math.sqrt(1 / 35) * a ** -1.5 * (rh ** 3) * Math.exp(-rh / 4);
  }
  return NaN;
};
const rho3 = 3;
for (const l of [0, 1, 2]) {
  const rad3 = hydrogenRadial({ n: 3, l, r: rho3 * a0 });
  near(rad3.integ, 1, 0.05, `R3${l} ∫P ≈ 1`);
  const tab3 = Rtab(3, l, rho3);
  near(rad3.R, tab3, 1e-6 * Math.max(Math.abs(tab3), 1e-30), `R3${l} table at ρ=3`);
}
for (const l of [0, 1, 2, 3]) {
  const rad = hydrogenRadial({ n: 4, l, r: rho4 * a0 });
  near(rad.integ, 1, 0.05, `R4${l} ∫P ≈ 1`);
  const tab = Rtab(4, l, rho4);
  near(rad.R, tab, 1e-6 * Math.max(Math.abs(tab), 1e-30), `R4${l} table at ρ=4`);
}
const pkt = gaussianPacket({ m: 9.1e-31, sigma0: 2e-10, k0: 0, x0: 0 }, 1e-14);
assert(pkt.sigma > pkt.sigma0, 'packet spreads');
const hist = maxwellHistogram({ m: 4.65e-26, T: 300, bins: 12, vmax: 1500 });
assert(hist.vmp < hist.vavg && hist.vavg < hist.vrms, 'maxwell speed order');
near(fourierSquare({ nTerms: 1, f0: 1, A: 1 }, 0.25).y, 4 / Math.PI, 1e-9, 'fourier first peak');
near(membraneMode({ m: 1, n: 1, a: 1, b: 1, c: 1 }, 0).omega, Math.PI * Math.SQRT2, 1e-9, 'membrane ω11');
near(bellSinglet({ alpha: 0, beta: 0 }).corr, -1, 1e-9, 'bell parallel');
near(sternGerlach({ theta: 0 }).pUp, 1, 1e-9, 'SG aligned');
near(lengthContraction({ L0: 2, v: 0 }).L, 2, 1e-9, 'no contraction at rest');
near(laserCavity({ L: 0.5 }).dnu, 2.99792458e8, 1e-3, 'cavity Δν');
near(thinFilm({ n: 1.33, t: 1e-7, lambda: 5.32e-7, m: 0 }).lhs, 2.66e-7, 1e-15, '2nt');
assert(thinFilm({ n: 1.33, t: 1e-7, lambda: 5.32e-7, m: 0, mode: 'reflect' }).half === true, 'film reflect half');
assert(thinFilm({ n: 1.33, t: 1e-7, lambda: 5.32e-7, m: 1, mode: 'transmit' }).half === false, 'film transmit');
near(doubleSlitIntensity({ lambda: 6e-7, D: 1.2, d: 2e-4, y: 0 }).I, 1, 1e-9, 'double-slit I at centre');
near(doubleSlitIntensity({ lambda: 6e-7, D: 1.2, d: 2e-4, a: 4e-5, y: 0, envelope: true }).I, 1, 1e-9, 'double-slit I centre with env');
assert(simultaneity({ L0: 3e8, v: 0 }).dt === 0, 'simultaneity at rest');
assert(simultaneity({ L0: 3e8, v: 1.5e8 }).dt > 0, 'simultaneity moving');
const coup = coupledPendula({ g: 9.8, L: 1, kappa: 2, A1: 0.3, A2: 0 }, 0);
near(coup.E2, 0, 1e-9, 'coupled E2 at t=0');
assert(coup.E1 > 0, 'coupled E1 at t=0');
const coupMid = coupledPendula({ g: 9.8, L: 1, kappa: 2, A1: 0.3, A2: 0 }, 0.4);
assert(Number.isFinite(coupMid.Pflow), 'coupled Pflow');
const radClamp = hydrogenRadial({ n: 1, l: 2, r: 1e-10 });
assert(radClamp.l === 0, 'hydrogen l clamped to n-1');
if (scan.nearest) {
  assert(scan.nearest.n >= 1 && scan.nearest.dE >= 0, 'barrier nearest ΔE');
}

const junior = getBook('sh-junior');
for (const id of ['shj-4', 'shj-5', 'shj-6', 'shj-7']) {
  const ch = junior.chapters.find((c) => c.id === id);
  assert(ch, `chapter ${id}`);
  for (const sec of ch.sections) {
    assert(sec.lessons.some((ls) => ls.status === 'ready' && SIMS[ls.sim]), `${sec.id} has a ready sim`);
  }
}

const ids = new Set();
for (const book of BOOKS) {
  for (const ch of book.chapters) {
    assert(book.volumes.some((v) => v.id === ch.volume), `${ch.id} volume`);
  }
  for (const row of flatten(book)) {
    assert(!ids.has(row.lesson.id), `duplicate ${row.lesson.id}`);
    ids.add(row.lesson.id);
    if (row.lesson.status === 'ready') {
      const sim = SIMS[row.lesson.sim];
      assert(sim, `missing sim ${row.lesson.sim}`);
      const preset = { ...sim.params, ...row.lesson.preset };
      for (const key of Object.keys(row.lesson.preset || {})) {
        assert(key in sim.params, `${row.lesson.id} preset ${key}`);
      }
      const d = sim.compute(preset, 0.4);
      const questions = sim.checks(d, preset);
      assert(questions.length >= 1, `${row.lesson.id} checks`);
      for (const question of questions) {
        assert(question.answer >= 0 && question.answer < question.options.length, `${row.lesson.id} answer`);
        assert(question.en && question.zh, `${row.lesson.id} prompt`);
      }
      assert(sim.readouts(d, preset).length >= 1, `${row.lesson.id} readouts`);
      assert(sim.authority && sim.debug?.en && sim.debug?.zh, `${row.lesson.id} authority`);
    } else {
      assert(row.lesson.sim == null, `${row.lesson.id} queued has no sim`);
      assert(row.lesson.intent?.en && row.lesson.intent?.zh, `${row.lesson.id} intent`);
    }
  }
}
const mounted = new Set();
for (const book of BOOKS) {
  for (const row of flatten(book)) {
    if (row.lesson.sim) mounted.add(row.lesson.sim);
  }
}
for (const id of Object.keys(SIMS)) {
  assert(mounted.has(id), `sim ${id} is mounted`);
}
const senior = getBook('sh-senior');
assert(senior.title.zh === '沪科高中物理', 'senior title matches junior naming');
assert(getBook('sh-junior').title.zh === '沪科初中物理', 'junior title 沪科初中物理');
assert(senior.tocConfidence === 'compulsory-1-3-and-elective-2-2021', 'senior contents note');
assert(flatten(senior).some((row) => row.lesson.sim === 'vt-area'), 'v–t lesson');
assert(flatten(senior).some((row) => row.lesson.id === 'shs-2-2a' && row.lesson.sim === 'vt-area'), 'free-fall on v–t');
assert(flatten(senior).some((row) => row.lesson.preset?.v0 === 0 && row.lesson.preset?.a === 10), 'free-fall preset');
assert(flatten(senior).some((row) => row.lesson.sim === 'projectile'), 'projectile lesson');
assert(flatten(senior).some((row) => row.section.title.zh === '平抛运动'), 'published projectile section');
const freeFall = vtArea({ v0: 0, a: 10, t1: 0, t2: 1.5 });
near(freeFall.area, 0.5 * 10 * 1.5 * 1.5, 1e-9, 'free-fall triangle area');
const pep = getBook('pep-junior');
assert(pep.tocConfidence === 'grade8-2024', 'pep 2024 tree');
assert(!pep.edition.zh.includes('2011'), 'pep edition no longer says 2011');
assert(flatten(pep).some((row) => row.section.title.zh.includes('机械效率')), 'pep efficiency section');
assert(flatten(pep).some((row) => row.section.title.zh.includes('同一直线上二力的合成')), 'pep collinear section');
const pepWatch = flatten(pep).find((row) => row.lesson.id === 'pep-1-1b');
assert(pepWatch?.lesson.sim === 'stopwatch' && pepWatch.lesson.preset?.t === 12.5, 'pep stopwatch beside ruler');
assert(!flatten(pep).some((row) => row.section.id === 'pep-1-1' && (row.lesson.sim === 'balance' || row.lesson.sim === 'thermometer')), 'pep-1-1 stays length/time only');
assert(flatten(junior).some((row) => row.lesson.preset?.blockHousehold === true && (row.lesson.preset?.layout === 'series' || row.lesson.preset?.layout === 'parallel')), 'series/parallel half-lock blockHousehold');
const uniBook = getBook('university');
assert(uniBook.volumes.length >= 7 && uniBook.volumes.every((v) => v.id.startsWith('uni-')), 'university subject volumes');
assert(uniBook.chapters.every((ch) => uniBook.volumes.some((v) => v.id === ch.volume)), 'each uni chapter maps a subject volume');
assert(new Set(uniBook.chapters.map((ch) => ch.volume)).size >= 7, 'uni chapters span subject volumes (not one uni blob)');
const uni = flatten(uniBook).filter((row) => row.chapter.id === 'uni-cm');
assert(uni.length >= 5 && uni.every((row) => row.lesson.status === 'ready'), 'classical mechanics entrance');
assert(uni.every((row) => row.chapter.volume === 'uni-cm'), 'uni-cm lessons stay in mechanics volume');

const pepLens = flatten(getBook('pep-junior')).find((r) => r.lesson.sim === 'convex-lens');
const shLens = flatten(junior).find((r) => r.lesson.sim === 'convex-lens');
assert(pepLens && shLens && pepLens.lesson.sim === shLens.lesson.sim, 'one lens engine, two books');
const pepLab = flatten(getBook('pep-junior')).find((r) => r.lesson.id === 'pep-5-3a');
const shLab = flatten(junior).find((r) => r.lesson.id === 'shj-4-4a');
function assertStructuredLab(lesson, label) {
  const p = lesson?.procedure;
  assert(p?.prepare?.zh?.length >= 2 && p.prepare.en?.length >= 2, `${label} lab prepare`);
  assert(p?.steps?.zh?.length >= 4 && p.steps.en?.length >= 4, `${label} lab steps`);
  assert(p?.conclude?.zh?.length >= 1 && p.conclude.en?.length >= 1, `${label} lab conclude`);
}
assertStructuredLab(pepLab?.lesson, 'pep-5-3a');
assertStructuredLab(shLab?.lesson, 'shj-4-4a');
assert(pepLab.lesson.procedure.prepare.zh.some((s) => s.includes('光具座')), 'lens prepare mentions optical bench');
assert(pepLab.lesson.procedure.steps.zh.some((s) => s.includes('1/u + 1/v = 1/f')), 'lens steps cite thin-lens equation');
{
  const { LAB_BY_SIM } = await import('../js/curricula/lab-procedures.js');
  const readyRows = BOOKS.flatMap((b) => flatten(b)).filter((r) => r.lesson.status === 'ready');
  // Every ready lesson must carry a structured lab (from LAB_BY_SIM or override).
  const missingProc = readyRows.filter((r) => {
    const p = r.lesson.procedure;
    return !(p?.prepare?.zh?.length && p?.steps?.zh?.length && p?.conclude?.zh?.length);
  });
  assert(missingProc.length === 0, `ready lessons missing structured lab: ${missingProc.slice(0, 8).map((r) => r.lesson.id).join(',')}`);
  const sims = [...new Set(readyRows.map((r) => r.lesson.sim))];
  const missingSim = sims.filter((id) => !LAB_BY_SIM[id]);
  assert(missingSim.length === 0, `LAB_BY_SIM missing sims: ${missingSim.join(',')}`);
}

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert(!indexHtml.includes('id="edition"'), 'index has no edition strip');
assert(indexHtml.includes("sessionStorage.getItem(KEY) === BUILD") || indexHtml.includes('known === BUILD'), 'hard-boot keyed by stamped BUILD');
assert(indexHtml.includes("var BUILD = '__BUILD__'"), 'hard-boot BUILD token stamped');
assert(!/sessionStorage\.getItem\(KEY\) === '1'/.test(indexHtml), 'hard-boot no longer once-per-tab literal 1');
assert(indexHtml.includes("searchParams.set('boot'") && indexHtml.includes('location.replace'), 'hard-boot sync ?boot= redirect');
const registryJs = readFileSync(new URL('../js/sims/registry.js', import.meta.url), 'utf8');
assert(registryJs.includes("phase: './phase.js'"), 'phase sims live in phase.js group');
assert(registryJs.includes("rel: './rel.js'"), 'relativity length-contraction lives in rel.js group');
assert(registryJs.includes("melting: ['phase'"), 'melting maps to phase group');
assert(registryJs.includes("'length-contraction': ['rel'"), 'length-contraction maps to rel group');
const motionSimSrc = readFileSync(new URL('../js/sims/motion.js', import.meta.url), 'utf8');
assert(!motionSimSrc.includes('meltSim'), 'motion.js no longer exports phase sims');
const statSimSrc = readFileSync(new URL('../js/sims/stat.js', import.meta.url), 'utf8');
assert(!statSimSrc.includes('lengthSim'), 'stat.js no longer exports length-contraction');
const appJs = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
assert(!appJs.includes('readyCount'), 'app has no readyCount');
assert(!/t\(lang,\s*['"]exam['"]\)/.test(appJs), 'app has no exam chip');
assert(!/t\(lang,\s*['"]ready['"]\)/.test(appJs), 'app has no Ready label');
assert(appJs.includes('sourcesBlock'), 'teach column mounts About/sources');
assert(appJs.includes("wrap.className = 'sources'"), 'sourcesBlock builds footer.sources');
assert(appJs.includes("TRACKS = ['theory', 'experiment']") || appJs.includes('TRACKS = ["theory", "experiment"]') || /TRACKS\s*=\s*\[\s*'theory'\s*,\s*'experiment'\s*\]/.test(appJs), 'theory/experiment tracks');
assert(appJs.includes("className = 'tracks'"), 'teach mounts theory/experiment track toggle');
assert(appJs.includes('procedureBlock'), 'experiment track mounts procedureBlock');
assert(appJs.includes("wrap.className = 'procedure'"), 'procedureBlock builds .procedure');
assert(appJs.includes("procedureSection('procedurePrepare'") && appJs.includes("procedureSection('procedureSteps'") && appJs.includes("procedureSection('procedureConclude'"), 'procedureBlock mounts prepare/steps/conclude');
assert(!/if \(phase === 'introduce'\)[\s\S]{0,200}procedureBlock/.test(appJs), 'introduce no longer embeds lab steps');
assert(appJs.includes("track === 'experiment'"), 'experiment track renders lab separately from theory');
assert(appJs.includes('labFigureSvg'), 'experiment steps can mount labFigureSvg schematics');
assert(appJs.includes("className = 'procedure-fig'"), 'procedure figures use .procedure-fig');
assert(appJs.includes("className = 'experiment-expand'"), 'experiment track mounts expand control');
assert(appJs.includes('syncExperimentExpand') && appJs.includes('experimentExpand'), 'experiment expand syncs html dataset');
assert(appJs.includes("t(lang, experimentExpand ? 'experimentCollapse' : 'experimentExpand')"), 'expand control uses i18n labels');
{
  const { labFigureSvg, LAB_FIGURE_SIMS } = await import('../js/curricula/lab-figures.js');
  assert(labFigureSvg('convex-lens', 'steps', 0, 'zh')?.includes('<svg'), 'convex-lens step figure');
  assert(labFigureSvg('convex-lens', 'steps', 4, 'zh')?.includes('<svg'), 'convex-lens u<f figure');
  assert(labFigureSvg('circuit', 'steps', 0, 'en')?.includes('<svg'), 'circuit step figure');
  const readySims = [...new Set(BOOKS.flatMap((b) => flatten(b)).filter((r) => r.lesson.status === 'ready').map((r) => r.lesson.sim))];
  const noFig = readySims.filter((id) => !labFigureSvg(id, 'steps', 0, 'zh')?.includes('<svg'));
  assert(noFig.length === 0, `every ready sim needs a steps[0] schematic: ${noFig.slice(0, 8).join(',')}`);
  assert(LAB_FIGURE_SIMS.length >= 20, 'LAB_FIGURE_SIMS lists mapped sims');
}
{
  const { EQUIPMENT, EQUIPMENT_IDS, EQUIPMENT_GROUPS } = await import('../js/lab/equipment.js');
  const { GUIDED_LAYOUTS, guidedLayoutFor, guidedSimIds } = await import('../js/lab/guided-layouts.js');
  const { createGuidedState, guidedIsComplete, guidedPointer } = await import('../js/lab/guided-bench.js');
  const { createFreeLabState, detectAssembly, freeLabPointer, inferScene, deleteSelected } = await import('../js/lab/free-lab.js');
  assert(EQUIPMENT_IDS.length >= 20 && EQUIPMENT_IDS.length <= 40, `junior equipment count ${EQUIPMENT_IDS.length}`);
  assert(EQUIPMENT_GROUPS.every((g) => g.id !== 'university'), 'no university equipment group');
  for (const id of guidedSimIds()) {
    assert(!id.startsWith('uni-'), `guided layout stays junior: ${id}`);
    const layout = GUIDED_LAYOUTS[id];
    for (const equip of layout.tray) assert(EQUIPMENT[equip], `tray gear ${equip} in ${id}`);
    for (const slot of layout.slots) assert(EQUIPMENT[slot.equip], `slot gear ${slot.equip} in ${id}`);
  }
  assert(guidedLayoutFor('plane-mirror'), 'plane-mirror guided layout');
  assert(!guidedLayoutFor('ising'), 'no guided layout for university/abstract sims');
  const g = createGuidedState('plane-mirror');
  assert(g && !guidedIsComplete(g), 'guided starts incomplete');
  g.placed.obj = 'candle';
  g.placed.glass = 'glassPlate';
  g.placed.match = 'candle';
  assert(guidedIsComplete(g), 'guided completes when slots match');
  const drop = createGuidedState('reflection');
  const hit = guidedPointer({ type: 'down', x: 44, y: 368 }, drop, 400, 400);
  assert(hit.consumed, 'guided tray pointer hits');
  const free = createFreeLabState();
  free.items = [
    { id: 'a', equip: 'candle', x: 200, y: 180 },
    { id: 'm', equip: 'planeMirror', x: 320, y: 180 },
  ];
  const match = detectAssembly(free.items);
  assert(match?.simId === 'plane-mirror', 'canvas detects candle + plane mirror');
  const scene = inferScene(free.items, 'zh');
  assert(scene?.kind === 'plane-mirror' && scene.ghost, 'candle + mirror draws virtual-image scene');
  assert(Math.abs(scene.ghost.x - (2 * 320 - 200)) < 1, 'virtual image mirrors across plane');
  assert(scene.reflection?.kind === 'reflection', 'candle + mirror also builds reflection rays');
  free.selectedId = 'a';
  assert(deleteSelected(free) && free.items.length === 1, 'canvas can delete selected gear');
  assert(free.group === 'optics', 'free-lab starts with optics open');
  free.items = [{ id: 'm', equip: 'planeMirror', x: 320, y: 200 }];
  const refl = inferScene(free.items, 'zh');
  assert(refl?.kind === 'reflection' && refl.probes?.aim, 'lone mirror → reflection with aim probe');
  assert(refl.readout?.some((r) => /θᵢ|入射角/.test(r.zh) || /θi|incident/i.test(r.en)), 'reflection readout has θᵢ');
  free.items = [{ id: 'c', equip: 'candle', x: 200, y: 160 }, { id: 'g', equip: 'glassPlate', x: 300, y: 180 }];
  const refr = inferScene(free.items, 'zh');
  assert(refr?.kind === 'refraction' && !refr.tir, 'candle + glass plate → refraction (not imaging)');
  assert(refr.readout?.some((r) => /斯涅尔|Snell/i.test(r.value) || /θ₂|折射/.test(r.zh)), 'refraction readout cites Snell');
  free.items = [
    { id: 'c1', equip: 'candle', x: 180, y: 160 },
    { id: 'c2', equip: 'candle', x: 420, y: 160 },
    { id: 'g', equip: 'glassPlate', x: 300, y: 180 },
  ];
  assert(inferScene(free.items, 'zh')?.kind === 'plane-mirror', 'dual candle + glass → imaging');
  free.items = [{ id: 'c', equip: 'candle', x: 160, y: 180 }, { id: 'l', equip: 'convexLens', x: 300, y: 180 }];
  assert(inferScene(free.items, 'zh')?.kind === 'convex-lens', 'candle + convex lens scene');
  free.items = [{ id: 'cell', equip: 'cell', x: 200, y: 200 }, { id: 'lamp', equip: 'lamp', x: 320, y: 200 }];
  assert(inferScene(free.items, 'zh')?.kind === 'circuit', 'cell + lamp → circuit');
  free.items = [{ id: 'b', equip: 'block', x: 220, y: 200 }, { id: 'lev', equip: 'lever', x: 300, y: 220 }];
  assert(inferScene(free.items, 'zh')?.kind === 'lever', 'block + lever → lever');
  free.items = [{ id: 'bk', equip: 'beaker', x: 280, y: 220 }, { id: 'th', equip: 'thermometer', x: 300, y: 200 }];
  assert(inferScene(free.items, 'zh')?.kind === 'melting', 'beaker + thermometer → melting');
  free.items = [
    { id: 'bk', equip: 'beaker', x: 280, y: 220 },
    { id: 'th', equip: 'thermometer', x: 300, y: 200 },
    { id: 'heat', equip: 'candle', x: 280, y: 280 },
  ];
  assert(inferScene(free.items, 'zh')?.kind === 'boiling', 'beaker + thermometer + candle → boiling');
  free.items = [{ id: 'bk', equip: 'beaker', x: 300, y: 220 }, { id: 'b', equip: 'block', x: 300, y: 240 }];
  const sink = inferScene(free.items, 'zh');
  assert(sink?.kind === 'float-sink' && /1\.20|下沉|sunk/.test(sink.readout.map((r) => `${r.value}`).join(' ')), 'deep block denser → sinks');
  free.items = [{ id: 'bk', equip: 'beaker', x: 300, y: 220 }, { id: 'b', equip: 'block', x: 300, y: 200 }];
  const floatSc = inferScene(free.items, 'zh');
  assert(floatSc?.kind === 'float-sink' && /0\.80|漂浮|floating/.test(floatSc.readout.map((r) => `${r.value}`).join(' ')), 'shallow block lighter → floats');
  free.items = [{ id: 'b', equip: 'block', x: 220, y: 200 }];
  assert(inferScene(free.items, 'zh') == null, 'lone block is not a sound/tuning-fork scene');
  free.items = [{ id: 'm', equip: 'planeMirror', x: 320, y: 200 }];
  const tab = freeLabPointer({ type: 'down', x: 20, y: 20 }, free, 640, 400);
  assert(tab.consumed && free.group === null, 'free-lab accordion collapses open section');
  const reopen = freeLabPointer({ type: 'down', x: 20, y: 20 }, free, 640, 400);
  assert(reopen.changed && free.group === 'optics', 'free-lab accordion reopens section');
  const { toolbarLayout, hitAimProbe } = await import('../js/lab/free-lab.js');
  const lay = toolbarLayout(free, 400, 'zh');
  assert(lay.rows.length >= 6, 'open optics lists spaced rows');
  const ys = lay.rows.map((r) => r.y);
  for (let i = 1; i < ys.length; i++) {
    assert(ys[i] - ys[i - 1] >= 50, `toolbar row spacing ${ys[i] - ys[i - 1]}`);
  }
  free.items = [{ id: 'm', equip: 'planeMirror', x: 320, y: 200 }];
  free.probes = null;
  free.scene = inferScene(free.items, 'zh', free.probes);
  if (free.scene?.probes?.aim) free.probes = { aim: { ...free.scene.probes.aim } };
  free.scene = inferScene(free.items, 'zh', free.probes);
  const aim = free.scene.probes.aim;
  assert(hitAimProbe(free.scene, aim.x, aim.y), 'aim probe is hittable');
  const aimDrag = freeLabPointer({ type: 'down', x: aim.x, y: aim.y }, free, 640, 400);
  assert(aimDrag.consumed && free.drag?.aim, 'canvas can drag reflection aim');
  freeLabPointer({ type: 'move', x: aim.x - 20, y: aim.y + 10 }, free, 640, 400);
  freeLabPointer({ type: 'up', x: aim.x - 20, y: aim.y + 10 }, free, 640, 400);
  assert(free.probes?.aim?.x === aim.x - 20, 'aim probe position persists after drag');
  free.scene = scene;
  free.live = false;
  free.runBtn = { x: 500, y: 360, w: 100, h: 26 };
  const runHit = freeLabPointer({ type: 'down', x: 520, y: 370 }, free, 640, 400);
  assert(runHit.action === 'run', 'canvas run toggles rays on the bench');
  const scenesMod = readFileSync(new URL('../js/lab/canvas-scenes.js', import.meta.url), 'utf8');
  assert(scenesMod.includes('sceneReflection') && scenesMod.includes('sceneRefraction'), 'canvas-scenes owns reflection/refraction');
  assert(scenesMod.includes('snell(') && scenesMod.includes('reflectionLaw('), 'optics scenes call physics APIs');
  free.items = [{ id: 'cell', equip: 'cell', x: 200, y: 200 }, { id: 'lamp', equip: 'lamp', x: 320, y: 200 }];
  const circ = inferScene(free.items, 'zh');
  assert(circ?.kind === 'circuit' && circ.lampOn && typeof circ.draw === 'function', 'circuit lights lamp and draws path');
  free.items = [{ id: 'b', equip: 'block', x: 220, y: 200 }, { id: 'lev', equip: 'lever', x: 300, y: 220 }];
  assert(typeof inferScene(free.items, 'zh')?.draw === 'function', 'lever scene draws force overlay');
  free.drag = null;
  free.items = [
    { id: 'a', equip: 'candle', x: 200, y: 180 },
    { id: 'm', equip: 'planeMirror', x: 320, y: 180 },
  ];
  freeLabPointer({ type: 'down', x: 200, y: 180 }, free, 640, 400);
  freeLabPointer({ type: 'move', x: 210, y: 186 }, free, 640, 400);
  freeLabPointer({ type: 'up', x: 210, y: 186 }, free, 640, 400);
  const candle = free.items.find((e) => e.equip === 'candle');
  assert(candle && Math.abs(candle.y - 180) <= 1, 'canvas snaps gear to peer height while dragging');
  free.items = [
    { id: 'c', equip: 'candle', x: 180, y: 160 },
    { id: 'm', equip: 'planeMirror', x: 280, y: 160 },
    { id: 'cell', equip: 'cell', x: 420, y: 260 },
    { id: 'lamp', equip: 'lamp', x: 520, y: 260 },
    { id: 'mag', equip: 'barMagnet', x: 200, y: 320 },
  ];
  const mixed = inferScene(free.items, 'zh');
  assert(mixed?.kind === 'mixed' && mixed.scenes?.length >= 2, 'mixed gear yields parallel scene groups');
  const kinds = new Set(mixed.scenes.map((s) => s.kind));
  assert(kinds.has('plane-mirror') && kinds.has('circuit'), 'optics + circuit run together on one bench');
  assert(kinds.has('bar-magnet'), 'magnet stays active beside other assemblies');
  assert(mixed.lampOn, 'mixed scene preserves circuit lamp-on');
  assert(typeof mixed.draw === 'function', 'mixed scene draws every group overlay');
  free.items = [
    { id: 'cell', equip: 'cell', x: 200, y: 200 },
    { id: 'lamp', equip: 'lamp', x: 320, y: 200 },
    { id: 'A', equip: 'ammeter', x: 260, y: 200 },
    { id: 'R', equip: 'rheostat', x: 280, y: 240 },
  ];
  const metered = inferScene(free.items, 'zh');
  assert(metered?.kind === 'circuit' && metered.readout.some((r) => /电流表|Ammeter/.test(r.zh) || /Ammeter/i.test(r.en)), 'circuit claims ammeter readout');
  const { undoFreeLab, duplicateSelected, freeLabKey, focusedReadout, setSelection: setSelEarly } = await import('../js/lab/free-lab.js');
  free.items = [{ id: 'a', equip: 'candle', x: 200, y: 180 }];
  setSelEarly(free, ['a']);
  free.history = [];
  assert(duplicateSelected(free) && free.items.length === 2, 'canvas can duplicate selected gear');
  assert(undoFreeLab(free) && free.items.length === 1, 'canvas undo restores prior bench');
  setSelEarly(free, ['a']);
  const nudged = freeLabKey({ key: 'ArrowRight', shiftKey: false, metaKey: false, ctrlKey: false }, free);
  assert(nudged.changed && free.items[0].x > 200, 'arrow key nudges selected gear');
  assert(focusedReadout(mixed, 0).length >= 1, 'focused readout returns active group rows');
  assert(appJs.includes('freeLabKey') && appJs.includes('focusedReadout'), 'app wires canvas focus/undo keys');
  const { redoFreeLab, placeEquipAt, cycleFocus, persistFreeLab, restoreFreeLab } = await import('../js/lab/free-lab.js');
  free.items = [{ id: 'sw', equip: 'stopwatch', x: 300, y: 200, props: { t: 0 } }];
  free.selectedId = 'sw';
  free.drag = null;
  freeLabPointer({ type: 'down', x: 300, y: 200 }, free, 640, 400);
  freeLabPointer({ type: 'up', x: 300, y: 200 }, free, 640, 400);
  assert(free.items[0].props?.t === 1, 'click stopwatch advances one second');
  free.items = [
    { id: 'cell', equip: 'cell', x: 200, y: 200 },
    { id: 'lamp', equip: 'lamp', x: 320, y: 200 },
    { id: 'sw', equip: 'switch', x: 260, y: 200, props: { closed: true } },
  ];
  assert(inferScene(free.items, 'zh')?.lampOn, 'closed switch keeps lamp on');
  free.items[2].props.closed = false;
  assert(!inferScene(free.items, 'zh')?.lampOn, 'open switch turns lamp off');
  free.history = [];
  free.redo = [];
  free.items = [{ id: 'a', equip: 'candle', x: 200, y: 180 }];
  setSelEarly(free, ['a']);
  duplicateSelected(free);
  undoFreeLab(free);
  assert(redoFreeLab(free) && free.items.length === 2, 'canvas redo restores undone duplicate');
  free.focusIdx = 0;
  free.scene = mixed;
  assert(cycleFocus(free, 1) && free.focusIdx === 1, 'Tab cycles mixed-scene focus');
  const stash = createFreeLabState();
  stash.items = [{ id: 'r', equip: 'ruler', x: 220, y: 180 }];
  persistFreeLab(stash);
  const loaded = createFreeLabState();
  assert(restoreFreeLab(loaded) && loaded.items[0]?.equip === 'ruler', 'canvas bench persists to localStorage');
  assert(appJs.includes('persistFreeLab') && appJs.includes('restoreFreeLab'), 'app persists canvas bench');
  assert(appJs.includes('canvasRedo') || i18nJs.includes('canvasRedo'), 'redo i18n present');
  const { smartSpawnPoint } = await import('../js/lab/free-lab.js');
  const { hitEquipment, equipHalfExtents } = await import('../js/lab/equipment.js');
  const empty = createFreeLabState();
  const seatRail = smartSpawnPoint(empty, 'opticalRail', 640, 400);
  const seatCandle = smartSpawnPoint(empty, 'candle', 640, 400);
  assert(Math.abs(seatRail.y - seatCandle.y) > 20, 'smart spawn puts rail below optics axis');
  placeEquipAt(empty, 'opticalRail', seatRail.x, seatRail.y, { w: 640, h: 400 });
  placeEquipAt(empty, 'candle', seatCandle.x, seatCandle.y, { w: 640, h: 400 });
  assert(empty.items.length === 2, 'smart double-place fills bench without collapsing');
  assert(empty.items.every((it) => it.x > 156 && it.y > 40), 'placed gear stays on stage');
  // Rail Y snap for optics near the bench.
  free.items = [
    { id: 'rail', equip: 'opticalRail', x: 360, y: 240 },
    { id: 'lens', equip: 'convexLens', x: 368, y: 248 },
  ];
  free.stageW = 640;
  free.stageH = 400;
  free.selectedId = 'lens';
  free.history = [];
  freeLabKey({ key: 'ArrowUp', shiftKey: false, metaKey: false, ctrlKey: false }, free);
  const lens = free.items.find((e) => e.equip === 'convexLens');
  assert(lens && Math.abs(lens.y - 240) <= 1, 'optics snap to optical-rail height');
  assert(hitEquipment('opticalRail', 360, 240, 420, 240), 'elongated rail uses AABB hit at the end');
  assert(!hitEquipment('opticalRail', 360, 240, 420, 280), 'rail AABB rejects far vertical miss');
  assert(equipHalfExtents('opticalRail').hw >= 70, 'rail half-extents cover bench length');
  free.items = [
    { id: 'rail', equip: 'opticalRail', x: 360, y: 260 },
    { id: 'c', equip: 'candle', x: 260, y: 180 },
    { id: 'l', equip: 'convexLens', x: 360, y: 180 },
  ];
  const offAxis = inferScene(free.items, 'zh');
  assert(offAxis?.kind === 'convex-lens' && offAxis.readout.some((r) => /离轴|off-axis/i.test(`${r.zh}${r.en}${r.value}`)), 'convex lens reports off-axis when not on rail');
  assert(offAxis.placementOk === false, 'off-axis convex lens is not placement-ready');
  free.items = [
    { id: 'rail', equip: 'opticalRail', x: 360, y: 240 },
    { id: 'c', equip: 'candle', x: 288, y: 240 },
    { id: 'l', equip: 'convexLens', x: 360, y: 240 },
  ];
  const onAxis = inferScene(free.items, 'zh');
  assert(onAxis?.placementOk === true, 'co-axial candle + lens on rail is placement-ready');
  // Lever theory waits until loads sit on the beam.
  free.items = [
    { id: 'b', equip: 'block', x: 180, y: 120 },
    { id: 'lev', equip: 'lever', x: 300, y: 220 },
  ];
  const leverPlace = inferScene(free.items, 'zh');
  assert(leverPlace?.kind === 'lever' && leverPlace.placementOk === false, 'lever off-beam asks for placement');
  free.items = [
    { id: 'b', equip: 'block', x: 250, y: 210 },
    { id: 'w', equip: 'weight', x: 350, y: 210 },
    { id: 'lev', equip: 'lever', x: 300, y: 220 },
  ];
  const leverOk = inferScene(free.items, 'zh');
  assert(leverOk?.placementOk === true && leverOk.readout.some((r) => /F₁L₁|动力矩/.test(`${r.en}${r.zh}`)), 'loads on beam unlock lever moments');
  // Toolbar drag previews snap guides before drop.
  free.drag = { fromToolbar: 'convexLens', equip: 'convexLens', px: 360, py: 248 };
  free.items = [{ id: 'rail', equip: 'opticalRail', x: 360, y: 240 }];
  freeLabPointer({ type: 'move', x: 360, y: 248 }, free, 640, 400);
  assert(free.guides?.some((g) => g.kind === 'h' && Math.abs(g.y - 240) < 1), 'toolbar drag previews rail snap guides');
  freeLabPointer({ type: 'up', x: 360, y: 248 }, free, 640, 400);
  assert(free.items.some((it) => it.equip === 'convexLens' && Math.abs(it.y - 240) <= 1), 'toolbar drop uses preview-snapped seat');
  const { placementSeatHints, scenePlacementOk } = await import('../js/lab/free-lab.js');
  const { equipTerminals } = await import('../js/lab/equipment.js');
  const seats = placementSeatHints([{ id: 'c', equip: 'candle', x: 200, y: 180 }], { x0: 164, y0: 52, sw: 460, sh: 292 });
  assert(seats?.missing?.some((s) => s.equip === 'convexLens' || s.equip === 'planeMirror' || s.equip === 'glassPlate'), 'partial recipe paints missing seat hints');
  assert(equipTerminals('cell', 0, 0).length >= 2, 'cell exposes terminals for snap');
  free.items = [{ id: 'cell', equip: 'cell', x: 200, y: 200 }, { id: 'lamp', equip: 'lamp', x: 320, y: 200 }];
  free.scene = inferScene(free.items, 'zh');
  assert(scenePlacementOk(free.scene) && free.scene.lampOn, 'simple circuit is placement-ready and lights');
  const {
    setSelection, selectionOf, selectAllFreeLab, copySelection, pasteClipboard, alignSelection,
  } = await import('../js/lab/free-lab.js');
  free.items = [
    { id: 'a', equip: 'candle', x: 200, y: 180 },
    { id: 'b', equip: 'candle', x: 280, y: 200 },
    { id: 'c', equip: 'planeMirror', x: 360, y: 180 },
  ];
  setSelection(free, ['a', 'b']);
  assert(selectionOf(free).length === 2, 'multi-select holds two ids');
  assert(selectAllFreeLab(free) && selectionOf(free).length === 3, '⌘A selects all gear');
  setSelection(free, ['a', 'b']);
  assert(copySelection(free) && free.clipboard?.length === 2, '⌘C copies selection to clipboard');
  const before = free.items.length;
  assert(pasteClipboard(free) && free.items.length === before + 2, '⌘V pastes clipboard copies');
  setSelection(free, free.items.slice(0, 3).map((it) => it.id));
  const xsBefore = selectionOf(free).map((id) => free.items.find((e) => e.id === id).x);
  assert(alignSelection(free, 'left'), 'align left moves multi-selection');
  const xsAfter = selectionOf(free).map((id) => free.items.find((e) => e.id === id).x);
  assert(xsAfter.every((x) => Math.abs(x - Math.min(...xsBefore)) < 0.5), 'align left shares min x');
  // Marquee select
  free.items = [
    { id: 'a', equip: 'candle', x: 220, y: 180 },
    { id: 'b', equip: 'candle', x: 260, y: 190 },
    { id: 'c', equip: 'planeMirror', x: 500, y: 300 },
  ];
  setSelection(free, []);
  freeLabPointer({ type: 'down', x: 200, y: 160, shiftKey: false }, free, 640, 400);
  freeLabPointer({ type: 'move', x: 300, y: 220, shiftKey: false }, free, 640, 400);
  freeLabPointer({ type: 'up', x: 300, y: 220, shiftKey: false }, free, 640, 400);
  assert(selectionOf(free).includes('a') && selectionOf(free).includes('b') && !selectionOf(free).includes('c'), 'marquee selects gear inside the box');
  assert(appJs.includes('alignSelection') && appJs.includes('pasteClipboard'), 'app wires align + clipboard');
  assert(appJs.includes('contextmenu'), 'app mounts canvas context menu');
  // Placeable ray sources: laser / parallel / point.
  const { isRaySource, RAY_SOURCE_IDS } = await import('../js/lab/equipment.js');
  assert(RAY_SOURCE_IDS.length === 3 && RAY_SOURCE_IDS.every(isRaySource), 'three placeable ray sources');
  assert(EQUIPMENT.laserPen && EQUIPMENT.parallelSource && EQUIPMENT.pointSource, 'ray gear registered');
  free.items = [
    { id: 'las', equip: 'laserPen', x: 220, y: 180, props: { angle: -20 } },
    { id: 'm', equip: 'planeMirror', x: 360, y: 180 },
  ];
  const laserRefl = inferScene(free.items, 'zh');
  assert(laserRefl?.kind === 'reflection' && laserRefl.placementOk, 'laser + mirror → reflection');
  assert(laserRefl.readout?.some((r) => /激光|Laser/i.test(`${r.zh}${r.en}${r.value}`)), 'reflection names laser source');
  free.items = [
    { id: 'par', equip: 'parallelSource', x: 200, y: 200, props: { angle: 0 } },
    { id: 'lens', equip: 'convexLens', x: 340, y: 200 },
  ];
  const parFocus = inferScene(free.items, 'zh');
  assert(parFocus?.kind === 'convex-lens' && /平行|Parallel|focus/i.test(`${parFocus.title?.zh}${parFocus.title?.en}`), 'parallel + lens → focus scene');
  assert(parFocus.placementOk, 'co-axial parallel bundle is placement-ready');
  free.items = [
    { id: 'pt', equip: 'pointSource', x: 200, y: 180, props: { angle: 0 } },
    { id: 'm2', equip: 'planeMirror', x: 360, y: 180 },
  ];
  assert(inferScene(free.items, 'zh')?.kind === 'reflection', 'point source + mirror → reflection fan');
  const { rotateSelected, setSelectedAngle, placeEquipAt: placeRay } = await import('../js/lab/free-lab.js');
  const rayBench = createFreeLabState();
  placeRay(rayBench, 'laserPen', 240, 180, { w: 640, h: 400 });
  assert(rayBench.items[0].props?.angle === 0, 'laser places with angle 0');
  setSelection(rayBench, [rayBench.items[0].id]);
  assert(rotateSelected(rayBench, 15) && Math.abs(rayBench.items[0].props.angle - 15) < 0.01, 'rotateSelected turns laser');
  assert(setSelectedAngle(rayBench, -30) && rayBench.items[0].props.angle === -30, 'inspector sets ray angle');
  assert(appJs.includes('setSelectedAngle') && appJs.includes('rotateSelected'), 'app wires ray angle controls');
  const i18nRay = readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');
  assert(i18nRay.includes('canvasAngle') && i18nRay.includes("canvasAngle: '角度 °'"), 'ray angle i18n');
  // Concave + electric / ray sources (must not stay blank or use converging math).
  free.items = [
    { id: 'par', equip: 'parallelSource', x: 200, y: 200, props: { angle: 0 } },
    { id: 'cc', equip: 'concaveLens', x: 340, y: 200 },
  ];
  const parDiv = inferScene(free.items, 'zh');
  assert(parDiv?.kind === 'vision' && /发散|diverge/i.test(`${parDiv.title?.zh}${parDiv.title?.en}`), 'parallel + concave → diverge scene');
  assert(parDiv.placementOk && parDiv.readout.some((r) => /−12|-12/.test(String(r.value))), 'concave parallel uses f < 0');
  free.items = [
    { id: 'pt', equip: 'pointSource', x: 200, y: 200, props: { angle: 0 } },
    { id: 'cc2', equip: 'concaveLens', x: 340, y: 200 },
  ];
  const ptConc = inferScene(free.items, 'zh');
  assert(ptConc?.kind === 'vision' && ptConc.ghost?.virtual && ptConc.ghost?.equip === 'pointSource', 'point + concave → virtual point image');
  assert(ptConc.readout.some((r) => Number(String(r.value).replace(' cm', '')) < 0 && /v|像距/.test(`${r.en}${r.zh}`)), 'concave image distance is negative');
  free.items = [
    { id: 'pt2', equip: 'pointSource', x: 200, y: 200, props: { angle: 0 } },
    { id: 'cv', equip: 'convexLens', x: 340, y: 200 },
  ];
  const ptConv = inferScene(free.items, 'zh');
  assert(ptConv?.kind === 'convex-lens' && /点光源|Point/.test(`${ptConv.title?.zh}${ptConv.title?.en}`), 'point + convex → point-image scene (not candle tip)');
  free.items = [
    { id: 'las', equip: 'laserPen', x: 200, y: 190, props: { angle: 5 } },
    { id: 'cc3', equip: 'concaveLens', x: 340, y: 200 },
  ];
  const lasConc = inferScene(free.items, 'zh');
  assert(lasConc?.kind === 'vision' && /prop|α′|alpha/i.test(JSON.stringify(lasConc.readout)), 'laser + concave uses α′ with prop');
  // Laser from the right must still bend away for concave (prop = −1).
  free.items = [
    { id: 'lasR', equip: 'laserPen', x: 480, y: 190, props: { angle: 180 } },
    { id: 'ccR', equip: 'concaveLens', x: 340, y: 200 },
  ];
  const lasRight = inferScene(free.items, 'zh');
  assert(lasRight?.kind === 'vision' && lasRight.placementOk, 'laser from the right through concave still builds a scene');
  free.items = [
    { id: 'c', equip: 'candle', x: 200, y: 200 },
    { id: 'cc4', equip: 'concaveLens', x: 340, y: 200 },
  ];
  const candleConc = inferScene(free.items, 'zh');
  assert(candleConc?.placementOk && candleConc.ghost && candleConc.ghost.x < 340 && candleConc.ghost.x > 200, 'candle + concave virtual image between object and lens');
  // Concave tip image uses m·h, not a hard-coded 20 px tip.
  {
    const tipY = 200 - 20;
    const axisY = 200;
    const u = Math.abs(340 - 200) / 6;
    const img = thinLens({ u, f: -12, h: Math.abs(tipY - axisY) / 6 || 6 });
    const tipImgY = axisY + img.m * (tipY - axisY);
    near(candleConc.ghost.y, tipImgY + 20, 1.5, 'concave ghost seat follows tip × m');
  }
  // Screen on the object side must not read as sharp (signed screen distance).
  free.items = [
    { id: 'c', equip: 'candle', x: 200, y: 200 },
    { id: 'l', equip: 'convexLens', x: 340, y: 200 },
    { id: 'rail', equip: 'opticalRail', x: 340, y: 200 },
    { id: 'scr', equip: 'screen', x: 260, y: 200 },
  ];
  const wrongSide = inferScene(free.items, 'zh');
  assert(wrongSide?.kind === 'convex-lens', 'candle + lens + object-side screen still convex scene');
  assert(wrongSide.readout.some((r) => /失焦|defocus/i.test(`${r.value}${r.zh}${r.en}`)), 'object-side screen is not sharp');
  // Pinhole similar triangles: inverted tip on screen from h = H v / u.
  free.items = [
    { id: 'c', equip: 'candle', x: 180, y: 200 },
    { id: 'h', equip: 'pinholeCard', x: 300, y: 200 },
    { id: 'scr', equip: 'screen', x: 420, y: 200 },
  ];
  const pinSc = inferScene(free.items, 'zh');
  assert(pinSc?.kind === 'pinhole' && pinSc.ghost?.inverted, 'pinhole builds inverted ghost');
  {
    const tipY = 200 - 20;
    const u = Math.abs(300 - 180) / 6;
    const v = Math.abs(420 - 300) / 6;
    const tipOff = tipY - 200;
    const screenTipY = 200 - tipOff * (v / u);
    near(pinSc.ghost.y, screenTipY + 20, 1.5, 'pinhole ghost seat from similar triangles');
  }
  // Principal ray (3) must not be gated by a tight |hitY−axis| band.
  const scenesSrc = readFileSync(new URL('../js/lab/canvas-scenes.js', import.meta.url), 'utf8');
  assert(!/hitY - axisY\) <= 36/.test(scenesSrc) && !/Math\.abs\(hitY - axisY\) <= 36/.test(scenesSrc), 'lens triad ray (3) not dropped by 36px gate');
  assert(scenesSrc.includes('LASER_APERTURE_PX'), 'laser aperture matches equipment nose');
  // Candle reflection uses flame tip, not seat.
  free.items = [
    { id: 'c', equip: 'candle', x: 220, y: 200 },
    { id: 'm', equip: 'planeMirror', x: 360, y: 200 },
  ];
  const tipRefl = inferScene(free.items, 'zh');
  assert(tipRefl?.kind === 'plane-mirror' || tipRefl?.kind === 'reflection' || tipRefl?.reflection, 'candle + mirror builds optics');
  free.items = [
    { id: 'c', equip: 'candle', x: 220, y: 200 },
    { id: 'm', equip: 'planeMirror', x: 360, y: 200 },
  ];
  // Prefer pure reflection when probes aim — tip y for candle-only reflection path via glass-free setup.
  free.items = [
    { id: 'c', equip: 'candle', x: 200, y: 220 },
    { id: 'g', equip: 'glassPlate', x: 340, y: 200 },
  ];
  {
    const refr = inferScene(free.items, 'zh');
    assert(refr?.kind === 'refraction' && refr.src?.y === 200, 'candle refraction leaves from tip (seat−20)');
  }
  // Mis-aimed laser at glass: miss, not a false chord.
  free.items = [
    { id: 'las', equip: 'laserPen', x: 200, y: 120, props: { angle: -35 } },
    { id: 'g', equip: 'glassPlate', x: 360, y: 220 },
  ];
  const missRefr = inferScene(free.items, 'zh');
  assert(missRefr?.kind === 'refraction' && missRefr.placementOk === false, 'laser miss at glass is not placement-ready');
  // Spring scale present but block not hung → float-sink still forms (not buoyancy-weigh).
  free.items = [
    { id: 's', equip: 'springScale', x: 160, y: 120 },
    { id: 'bk', equip: 'beaker', x: 300, y: 220 },
    { id: 'b', equip: 'block', x: 300, y: 240 },
  ];
  {
    const sc = inferScene(free.items, 'zh');
    const kinds = sc?.kind === 'mixed'
      ? (sc.scenes || []).map((s) => s.kind)
      : [sc?.kind];
    assert(kinds.includes('float-sink') && !kinds.includes('buoyancy-weigh'), 'unhung scale does not steal float-sink');
  }
  assert(appJs.includes('canvasExpand') && appJs.includes('syncCanvasExpand'), 'app wires canvas fullscreen');
  assert(appJs.includes("canvasExpand: !canvasExpand") || appJs.includes('canvasExpand = !canvasExpand'), 'canvas expand toggles');
  assert(i18nRay.includes("canvasExpand: '画布全屏'") && i18nRay.includes("canvasExpand: 'Fullscreen canvas'"), 'canvas fullscreen i18n');
  const eduCssRay = readFileSync(new URL('../css/edu.css', import.meta.url), 'utf8');
  assert(eduCssRay.includes('data-canvas-expand') && eduCssRay.includes('.stage-wrap'), 'CSS has canvas fullscreen stage fill');
}
assert(appJs.includes("parts[0] === 'lab'") && appJs.includes('enterFreeLab'), 'app wires #/lab free canvas');
assert(!appJs.includes('enterPlacement') && !appJs.includes('inPlacementMode') && !appJs.includes('drawGuidedBench'), 'placement mode removed from app');
assert(appJs.includes("parts[2] === 'setup'") && appJs.includes('enterFreeLab'), 'legacy #/…/setup opens free canvas');
assert(appJs.includes('ensureLabChromeButtons') && !appJs.includes("id = 'placement'"), 'no placement chrome button');
assert(appJs.includes('freeLabScroll'), 'app wires free-lab toolbar wheel scroll');
assert(appJs.includes('inferScene') && appJs.includes('canvasDelete'), 'canvas in-place scene + delete');
assert(!appJs.includes('getSim(match'), 'canvas run does not load a lesson sim module');
assert(!indexHtml.includes('immspfee-education-logo'), 'index has no education logo asset');
assert(!/class="brand"/.test(indexHtml), 'header has no brand cell');
assert(!indexHtml.includes('IMMSPFEE Education</a>'), 'header has no text wordmark');
assert(!/<title>\s*IMMSPFEE Education\s*<\/title>/.test(indexHtml), 'document title has no IMMSPFEE Education wordmark');
assert(!/rel=["'](?:shortcut )?icon["']/.test(indexHtml), 'index declares no favicon link');
assert(!/rel=["']apple-touch-icon["']/.test(indexHtml), 'index declares no apple-touch-icon');
const posterCopy = readFileSync(new URL('../docs/promo/poster-copy.js', import.meta.url), 'utf8');
assert(posterCopy.includes("LIVE = 'https://otas0.github.io/imsedu/'"), 'poster LIVE URL is imsedu');
assert(!posterCopy.includes('immspfee-edu'), 'poster copy drops old Pages path');
assert(appJs.includes('otas0.github.io/immspfee/'), 'About links to the separate lab site');
assert(appJs.includes("t(lang, 'labRepo')"), 'About shows lab repo plain text');
assert(!appJs.includes('otas0/immspfee.git'), 'About does not point git at the lab remote');
assert(appJs.includes('loadingSim') && appJs.includes("t(lang, 'simLoading')"), 'loadLesson paints loading not false fail');
const i18nJs = readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');
assert(i18nJs.includes("experimentExpand: 'Expand'") && i18nJs.includes("experimentExpand: '铺满'"), 'experimentExpand EN/ZH');
assert(i18nJs.includes("experimentCollapse: 'Collapse'") && i18nJs.includes("experimentCollapse: '收起'"), 'experimentCollapse EN/ZH');
const eduCss = readFileSync(new URL('../css/edu.css', import.meta.url), 'utf8');
assert(eduCss.includes('html[data-experiment-expand="1"] .teach') && eduCss.includes('var(--edu-top-h') && eduCss.includes('html[data-experiment-expand="1"] .layout main'), 'experiment expand fills below site top bar and hides stage');
assert(appJs.includes('syncTopBarHeight') && appJs.includes('--edu-top-h'), 'expand measures .top into --edu-top-h');
assert(i18nJs.includes('labLink'), 'i18n has labLink');
assert(i18nJs.includes('labRepo'), 'i18n has labRepo');
assert(i18nJs.includes("queuedTitle: 'Mapped, not simulated yet'"), 'empty-state Mapped title kept');
assert(!/ready:\s*'Ready'/.test(i18nJs), 'i18n has no Ready chip string');
assert(!/exam:\s*'Exam'/.test(i18nJs), 'i18n has no Exam chip string');
assert(i18nJs.includes('simLoading') && i18nJs.includes('simLoadFail'), 'i18n loading / fail strings');
assert(i18nJs.includes("freeLab: 'Canvas'") && i18nJs.includes("freeLab: '画布'"), 'canvas chrome EN/ZH');
assert(i18nJs.includes('canvasRun') && i18nJs.includes('canvasDelete'), 'canvas run/delete i18n');
assert(appJs.includes('startCanvasExperiment') && appJs.includes('inferScene'), 'canvas runs in-place scene physics');
assert(!i18nJs.includes("placement: '摆放'") && !i18nJs.includes('guidedSetup'), 'placement / guided-setup i18n removed');
assert(!i18nJs.includes('摆放'), 'i18n has no 摆放 copy');
const curriculaIndex = readFileSync(new URL('../js/curricula/index.js', import.meta.url), 'utf8');
assert(curriculaIndex.includes('?v=__BUILD__'), 'curricula entry imports use stamped bust');
const swJs = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
assert(swJs.includes('./js/curricula/index.js'), 'SW precache includes curricula entry');
assert(swJs.includes('./js/sims/registry.js'), 'SW precache includes registry');
assert(swJs.includes("/imsedu'"), 'SW treats /imsedu as code path');
assert(!swJs.includes('/immspfee-edu'), 'SW drops old Pages path');
assert(!swJs.includes('./favicon.ico'), 'SW precache drops favicon.ico');
assert(!swJs.includes('blank-tab'), 'SW precache drops blank-tab icons');
const stamp = readFileSync(new URL('../scripts/stamp-build.mjs', import.meta.url), 'utf8');
assert(stamp.includes('js/curricula/index.js'), 'stamp required list includes curricula');
assert(stamp.includes('opt-in'), 'stamp policy documents opt-in tokens');
assert(stamp.includes("startsWith('scripts/')"), 'stamp never rewrites scripts/ (protects test asserts)');
const opticsSim = readFileSync(new URL('../js/sims/optics.js', import.meta.url), 'utf8');
assert(opticsSim.includes("from './kit.js?v=__BUILD__'"), 'optics imports kit with bust');
assert(opticsSim.includes("from '../physics/optics.js?v=__BUILD__'"), 'optics imports physics with bust');
assert(i18nJs.includes('project’s remote') || i18nJs.includes("project's remote"), 'labRepo uses a proper apostrophe');

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log(`ok ${ids.size} lessons, ${Object.keys(SIMS).length} simulations`);
