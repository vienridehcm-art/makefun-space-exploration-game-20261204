// STARFARER: The Long Dark — the galaxy.
// A seeded generator builds 7 star systems around a galactic core. The
// core system holds the lost relic, Aurora's Heart. Every system has a
// star, planets on real orbits, and some mix of a station, a jump gate,
// an asteroid field, an anomaly and pirate patrols.

import { CFG, PLANET_TYPES, STAR_COLORS, SYSTEM_NAMES } from './config.js';
import { RNG, hashSeed } from './random.js';

const PLANET_TYPE_KEYS = Object.keys(PLANET_TYPES);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function generateGalaxy(seed) {
  const rng = new RNG(hashSeed('starfarer-' + seed));
  const systems = [];

  for (let i = 0; i < CFG.systemCount; i++) {
    // Systems sit on a loose spiral so the star chart reads as a journey
    // outward from home to the core.
    const spread = 0.22 + (i / CFG.systemCount) * 0.72;
    const angle = i * 2.4 + rng.range(-0.3, 0.3);
    const mapX = 0.5 + Math.cos(angle) * spread * 0.46;
    const mapY = 0.5 + Math.sin(angle) * spread * 0.46;
    const isCore = i === CFG.systemCount - 1;
    const isHome = i === 0;

    const sysRng = new RNG(hashSeed('starfarer-' + seed + '-sys-' + i));
    const starColor = isCore ? '#ffe9b0' : sysRng.pick(STAR_COLORS);
    const planetCount = isCore ? 3 : sysRng.int(2, 5);
    const planets = [];
    for (let p = 0; p < planetCount; p++) {
      const type = sysRng.pick(PLANET_TYPE_KEYS);
      const def = PLANET_TYPES[type];
      const orbitRadius = 260 + p * sysRng.range(150, 210) + sysRng.range(0, 60);
      const hasArtifact = sysRng.chance(def.artifact);
      planets.push({
        name: SYSTEM_NAMES[i] + ' ' + ROMAN[p],
        type,
        label: def.label,
        orbitRadius,
        orbitAngle: sysRng.angle(),
        orbitSpeed: sysRng.range(0.008, 0.03) * (sysRng.chance(0.5) ? 1 : -1),
        radius: type === 'gas' ? sysRng.range(52, 72) : sysRng.range(24, 44),
        hue: def.hue,
        ore: def.ore + sysRng.int(0, 3),
        fuel: def.fuel,
        artifact: hasArtifact,
        artifactTaken: false,
        scanned: false,
        // Crater / band seeds so each planet keeps one face.
        seed: sysRng.int(1, 99999),
      });
    }

    const hasStation = isHome || sysRng.chance(0.55);
    const station = hasStation
      ? { x: sysRng.range(-700, 700), y: sysRng.range(-700, 700), name: SYSTEM_NAMES[i] + ' Station' }
      : null;

    const asteroids = [];
    const fieldCount = sysRng.int(10, 18);
    const fieldAngle = sysRng.angle();
    const fieldDist = sysRng.range(700, 1100);
    for (let a = 0; a < fieldCount; a++) {
      asteroids.push({
        x: Math.cos(fieldAngle) * fieldDist + sysRng.range(-260, 260),
        y: Math.sin(fieldAngle) * fieldDist + sysRng.range(-260, 260),
        vx: sysRng.range(-12, 12),
        vy: sysRng.range(-12, 12),
        radius: sysRng.range(10, 26),
        rot: sysRng.angle(),
        rotSpeed: sysRng.range(-0.4, 0.4),
        ore: sysRng.int(1, 3),
        seed: sysRng.int(1, 99999),
      });
    }

    // Jump gates form a chain: each system links to the next, and the core
    // links back home, so a route is always a real choice about fuel.
    const next = (i + 1) % CFG.systemCount;
    const gate = {
      x: sysRng.range(-900, 900),
      y: sysRng.range(-900, 900),
      target: next,
    };
    // Keep the gate clear of the star.
    if (Math.hypot(gate.x, gate.y) < 320) { gate.x += 500; gate.y += 300; }

    const anomaly = isCore
      ? { kind: 'relic', name: "Aurora's Heart", x: 420, y: -380, scanned: false }
      : sysRng.chance(0.5)
        ? { kind: 'signal', name: 'Uncharted signal', x: sysRng.range(-900, 900), y: sysRng.range(-900, 900), scanned: false }
        : null;

    systems.push({
      id: i,
      name: SYSTEM_NAMES[i],
      mapX,
      mapY,
      isCore,
      isHome,
      starColor,
      starRadius: isCore ? 110 : sysRng.range(70, 95),
      planets,
      station,
      asteroids,
      gate,
      anomaly,
      storm: !isHome && sysRng.chance(0.45),
      pirates: isHome ? 0 : sysRng.int(1, 3),
      charted: false,
    });
  }

  return { seed, systems };
}

export function planetPosition(planet, time) {
  const a = planet.orbitAngle + planet.orbitSpeed * time;
  return { x: Math.cos(a) * planet.orbitRadius, y: Math.sin(a) * planet.orbitRadius };
}

export function systemById(galaxy, id) {
  return galaxy.systems[id];
}

// Starfield: three parallax layers of fixed stars for depth.
export function makeStarfield(seed) {
  const rng = new RNG(hashSeed('starfarer-stars-' + seed));
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(0, 2400),
        y: rng.range(0, 1600),
        r: rng.range(0.5, 1.4 + (2 - layer) * 0.5),
        tw: rng.range(0, Math.PI * 2),
      });
    }
    layers.push({ depth: 0.15 + layer * 0.25, stars });
  }
  return layers;
}
