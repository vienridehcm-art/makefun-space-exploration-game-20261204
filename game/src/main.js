// STARFARER: The Long Dark — game loop and rules.
// Owns the state machine (title / playing / chart / trade / paused /
// game over / win), the ship's physics, scanning and mining, pirates,
// solar storms, warping, rescue, and the discovery log.

import { CFG, CHART_KEY, MUTE_KEY } from './config.js';
import { RNG, hashSeed } from './random.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { generateGalaxy, planetPosition, makeStarfield } from './world.js';
import {
  drawStarfield, drawSystem, drawHUD, drawTitle, drawChart, drawTrade,
  drawPaused, drawGameOver, drawWin,
} from './render.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.audio = new AudioEngine();
    this.input.onFirstGesture = () => this.audio.ensure();
    this.state = 'title';
    this.time = 0;
    this.w = 1280;
    this.h = 720;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    this.setupRun(1);
    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
  }

  // A fresh expedition: new galaxy, fresh ship, empty log.
  setupRun(seed) {
    this.seed = seed;
    this.galaxy = generateGalaxy(seed);
    this.starfield = makeStarfield(seed);
    this.system = this.galaxy.systems[0];
    this.system.charted = true;
    this.chartedCount = 1;
    this.scannedCount = 0;
    this.creditsEarned = 0;
    this.ship = { x: 320, y: 240, vx: 0, vy: 0, angle: -Math.PI / 2 };
    this.camera = { x: this.ship.x, y: this.ship.y };
    this.fuel = CFG.fuelMax;
    this.fuelMax = CFG.fuelMax;
    this.hull = CFG.hullMax;
    this.credits = 50;
    this.cargoOre = 0;
    this.relic = false;
    this.upgrades = { tank: false, scanner: false, shield: false, engine: false };
    this.log = [];
    this.bullets = [];
    this.particles = [];
    this.pirates = [];
    this.spawnPirates();
    this.scanTarget = null;
    this.scanTargetPos = null;
    this.scanProgress = 0;
    this.scanTotal = CFG.scanTime;
    this.mining = false;
    this.mineProgress = 0;
    this.thrusting = false;
    this.prompt = '';
    this.stormTimer = 30;
    this.stormActive = false;
    this.stormLeft = 0;
    this.warpFade = 0;
    this.deathCause = '';
    this.tradeButtons = [];
    this.rescueCooldown = 0;
    this.logLine('Expedition launched from Vireo Station.');
    this.logLine('Chart all 7 systems. Find Aurora\'s Heart at the core.');
  }

  logLine(text) {
    this.log.push(text);
    if (this.log.length > 40) this.log.shift();
    const status = document.getElementById('status');
    if (status) status.textContent = text;
  }

  spawnPirates() {
    const rng = new RNG(hashSeed('pirates-' + this.seed + '-' + this.system.id));
    this.pirates = [];
    for (let i = 0; i < this.system.pirates; i++) {
      const a = rng.angle();
      const d = rng.range(500, 900);
      this.pirates.push({
        x: this.ship.x + Math.cos(a) * d,
        y: this.ship.y + Math.sin(a) * d,
        vx: 0, vy: 0,
        angle: a,
        hull: CFG.pirateHull,
        fireCooldown: rng.range(1, 2),
        hitCooldown: 0,
      });
    }
  }

  // ---- state changes -------------------------------------------------------

  startGame() {
    this.state = 'playing';
    this.audio.ensure();
    this.audio.click();
  }

  enterSystem(id) {
    this.system = this.galaxy.systems[id];
    this.ship.x = this.system.gate.x + 120;
    this.ship.y = this.system.gate.y + 120;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.bullets = [];
    this.pirates = [];
    this.spawnPirates();
    this.scanTarget = null;
    this.mining = false;
    this.stormTimer = 25 + Math.random() * 20;
    this.stormActive = false;
    if (!this.system.charted) {
      this.system.charted = true;
      this.chartedCount++;
      this.logLine('Charted: ' + this.system.name + ' (' + this.chartedCount + '/' + CFG.systemCount + ').');
      this.audio.scanDone();
    } else {
      this.logLine('Warped into ' + this.system.name + '.');
    }
    this.checkWin();
  }

  warp() {
    if (this.fuel < CFG.fuelWarp) {
      this.logLine('Not enough fuel to warp — need ' + CFG.fuelWarp + '.');
      this.audio.warn();
      return;
    }
    this.fuel -= CFG.fuelWarp;
    this.warpFade = 1;
    this.audio.warp();
    const target = this.system.gate.target;
    this.logLine('Warping to ' + this.galaxy.systems[target].name + '… (−' + CFG.fuelWarp + ' fuel)');
    setTimeout(() => this.enterSystem(target), 350);
  }

  rescue() {
    if (this.rescueCooldown > 0) return;
    this.rescueCooldown = 5;
    const cost = Math.min(this.credits, CFG.rescueCost);
    this.credits -= cost;
    this.fuel = CFG.rescueFuel;
    // A rescue tug tows the ship to the nearest station, or home gate.
    let best = null, bestD = Infinity;
    for (const s of this.galaxy.systems) {
      if (!s.station) continue;
      const d = Math.hypot(s.station.x - this.ship.x, s.station.y - this.ship.y) +
        (s.id === this.system.id ? 0 : 100000);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best && best.id === this.system.id) {
      this.ship.x = best.station.x + 90;
      this.ship.y = best.station.y;
    } else {
      this.ship.x = this.system.gate.x + 120;
      this.ship.y = this.system.gate.y + 120;
    }
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.logLine('Rescue tug arrived (−' + cost + ' credits). +30 fuel. Fly to a station.');
    this.audio.scanDone();
  }

  gameOver(cause) {
    this.state = 'gameover';
    this.deathCause = cause;
    this.audio.explosion();
    this.burst(this.ship.x, this.ship.y, '#ff9d3c', 40);
  }

  checkWin() {
    if (this.relic && this.chartedCount >= CFG.systemCount && this.state === 'playing') {
      this.state = 'win';
      this.audio.relic();
      this.logLine('Aurora\'s Heart secured. The expedition is complete.');
    }
  }

  // ---- scanning, mining, trade ----------------------------------------------

  nearestPlanet(maxDist) {
    let best = null, bestD = maxDist;
    for (const p of this.system.planets) {
      const pos = planetPosition(p, this.time);
      const d = Math.hypot(pos.x - this.ship.x, pos.y - this.ship.y) - p.radius;
      if (d < bestD) { bestD = d; best = { planet: p, pos, dist: d }; }
    }
    return best;
  }

  nearestAsteroid(maxDist) {
    let best = null, bestD = maxDist;
    for (const a of this.system.asteroids) {
      const d = Math.hypot(a.x - this.ship.x, a.y - this.ship.y) - a.radius;
      if (d < bestD) { bestD = d; best = { asteroid: a, dist: d }; }
    }
    return best;
  }

  nearestStation(maxDist) {
    if (!this.system.station) return null;
    const d = Math.hypot(this.system.station.x - this.ship.x, this.system.station.y - this.ship.y);
    return d < maxDist ? { station: this.system.station, dist: d } : null;
  }

  tryScan() {
    if (this.scanTarget) return;
    // The relic / signal anomaly scans first if it is nearer than planets.
    if (this.system.anomaly && !this.system.anomaly.scanned) {
      const d = Math.hypot(this.system.anomaly.x - this.ship.x, this.system.anomaly.y - this.ship.y);
      if (d < this.scanRange()) {
        this.beginScan('anomaly', { x: this.system.anomaly.x, y: this.system.anomaly.y });
        return;
      }
    }
    const near = this.nearestPlanet(this.scanRange());
    if (!near) {
      this.logLine('Nothing in scan range. Fly closer to a planet.');
      this.audio.warn();
      return;
    }
    if (near.planet.scanned) {
      this.logLine(near.planet.name + ' is already charted. Mine it (F) or move on.');
      return;
    }
    this.beginScan('planet', near.pos, near.planet);
  }

  scanRange() {
    return this.upgrades.scanner ? CFG.scanRange * 1.8 : CFG.scanRange;
  }

  beginScan(kind, pos, planet) {
    if (this.fuel < CFG.fuelScan) {
      this.logLine('Not enough fuel to run the scanner.');
      this.audio.warn();
      return;
    }
    this.fuel -= CFG.fuelScan;
    this.scanTarget = { kind, planet };
    this.scanTargetPos = pos;
    this.scanTotal = this.upgrades.scanner ? CFG.scanTime * 0.6 : CFG.scanTime;
    this.scanProgress = 0;
    this.audio.scanPing();
    this.logLine('Scanning… (−' + CFG.fuelScan + ' fuel)');
  }

  finishScan() {
    const t = this.scanTarget;
    if (!t) return;
    if (t.kind === 'anomaly') {
      const a = this.system.anomaly;
      a.scanned = true;
      if (a.kind === 'relic') {
        this.relic = true;
        this.logLine('◆ AURORA\'S HEART recovered from the core!');
        this.audio.relic();
        if (this.chartedCount >= CFG.systemCount) this.checkWin();
        else this.logLine('Now chart the remaining ' + (CFG.systemCount - this.chartedCount) + ' system(s) to finish.');
      } else {
        this.credits += 25;
        this.creditsEarned += 25;
        this.logLine('Signal decoded: an old survey cache. +25 credits.');
        this.audio.coin();
      }
    } else if (t.planet) {
      const p = t.planet;
      p.scanned = true;
      this.scannedCount++;
      this.credits += CFG.scanReward;
      this.creditsEarned += CFG.scanReward;
      let detail = p.label + ' — ore ' + p.ore + ', fuel ' + p.fuel;
      if (p.artifact) detail += ', ◆ artifact signal!';
      this.logLine('Scanned ' + p.name + ': ' + detail + '  (+' + CFG.scanReward + ' credits)');
      this.audio.scanDone();
    }
    this.scanTarget = null;
  }

  mineTick(dt) {
    // Mining targets a planet's ore first, then a nearby asteroid.
    let target = null;
    const nearP = this.nearestPlanet(CFG.mineRange);
    if (nearP && nearP.planet.ore > 0) target = { kind: 'planet', ref: nearP.planet, pos: nearP.pos };
    else {
      const nearA = this.nearestAsteroid(CFG.mineRange);
      if (nearA && nearA.asteroid.ore > 0) target = { kind: 'asteroid', ref: nearA.asteroid, pos: nearA.asteroid };
    }
    if (!target) { this.mining = false; this.mineProgress = 0; return; }
    if (this.cargoOre >= CFG.cargoMax) {
      if (this.mineProgress === 0) this.logLine('Cargo hold full — sell ore at a station.');
      this.mining = false;
      return;
    }
    this.mining = true;
    this.scanTargetPos = target.pos;
    this.fuel = Math.max(0, this.fuel - CFG.fuelMinePerSec * dt);
    this.mineProgress += dt;
    if (Math.random() < dt * 8) this.burst(target.pos.x, target.pos.y, '#c9a06a', 1);
    if (this.mineProgress >= CFG.mineTime) {
      this.mineProgress = 0;
      target.ref.ore--;
      this.cargoOre++;
      this.audio.pickup();
      if (target.kind === 'planet' && target.ref.artifact && !target.ref.artifactTaken) {
        target.ref.artifactTaken = true;
        this.credits += 60;
        this.creditsEarned += 60;
        this.logLine('◆ ARTIFACT recovered from ' + target.ref.name + '! +60 credits. Ore +1.');
      } else {
        this.logLine('Mined 1 ore (' + this.cargoOre + '/' + CFG.cargoMax + ').');
      }
    }
  }

  trade(act) {
    switch (act) {
      case 'fuel': {
        const cost = CFG.fuelPrice * CFG.fuelBuyChunk;
        if (this.credits < cost || this.fuel >= this.fuelMax) return;
        this.credits -= cost;
        this.fuel = Math.min(this.fuelMax, this.fuel + CFG.fuelBuyChunk);
        this.logLine('Bought 10 fuel (−' + cost + ' credits).');
        this.audio.coin();
        break;
      }
      case 'sell': {
        if (this.cargoOre <= 0) return;
        const gain = this.cargoOre * CFG.orePrice;
        this.credits += gain;
        this.creditsEarned += gain;
        this.logLine('Sold ' + this.cargoOre + ' ore (+' + gain + ' credits).');
        this.cargoOre = 0;
        this.audio.coin();
        break;
      }
      case 'tank':
        if (this.upgrades.tank || this.credits < CFG.upgradeTankCost) return;
        this.credits -= CFG.upgradeTankCost;
        this.upgrades.tank = true;
        this.fuelMax += CFG.upgradeTankBonus;
        this.fuel += CFG.upgradeTankBonus;
        this.logLine('Fuel tank upgraded to ' + this.fuelMax + '.');
        this.audio.scanDone();
        break;
      case 'scanner':
        if (this.upgrades.scanner || this.credits < CFG.upgradeScannerCost) return;
        this.credits -= CFG.upgradeScannerCost;
        this.upgrades.scanner = true;
        this.logLine('Long-range scanner fitted. Scan range +80%, scan time −40%.');
        this.audio.scanDone();
        break;
      case 'shield':
        if (this.upgrades.shield || this.credits < CFG.upgradeShieldCost) return;
        this.credits -= CFG.upgradeShieldCost;
        this.upgrades.shield = true;
        this.logLine('Shield plating fitted. Damage halved.');
        this.audio.scanDone();
        break;
      case 'engine':
        if (this.upgrades.engine || this.credits < CFG.upgradeEngineCost) return;
        this.credits -= CFG.upgradeEngineCost;
        this.upgrades.engine = true;
        this.logLine('Engine tuned. Thrust +45%.');
        this.audio.scanDone();
        break;
      case 'undock':
        this.state = 'playing';
        this.logLine('Undocked from ' + this.system.station.name + '.');
        break;
    }
  }

  // ---- combat & hazards -------------------------------------------------------

  damage(amount, cause) {
    if (this.upgrades.shield) amount *= 0.5;
    this.hull -= amount;
    this.audio.hit();
    if (this.hull <= 0) {
      this.hull = 0;
      this.gameOver(cause || 'Hull breached. The ship broke apart in the dark.');
    }
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.5, maxLife: 1,
        size: 1.5 + Math.random() * 2.5, color,
      });
    }
  }

  fireBullet() {
    if (this.bulletCooldown > 0) return;
    this.bulletCooldown = CFG.bulletCooldown;
    this.bullets.push({
      x: this.ship.x + Math.cos(this.ship.angle) * 20,
      y: this.ship.y + Math.sin(this.ship.angle) * 20,
      vx: Math.cos(this.ship.angle) * CFG.bulletSpeed + this.ship.vx,
      vy: Math.sin(this.ship.angle) * CFG.bulletSpeed + this.ship.vy,
      friendly: true, life: 1.2,
    });
    this.audio.laser();
  }

  updatePirates(dt) {
    const ship = this.ship;
    for (const p of this.pirates) {
      p.hitCooldown = Math.max(0, p.hitCooldown - dt);
      const dx = ship.x - p.x, dy = ship.y - p.y;
      const d = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      let da = want - p.angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      p.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, da));
      if (d < CFG.pirateAggro) {
        p.vx += Math.cos(p.angle) * CFG.pirateSpeed * dt * 1.6;
        p.vy += Math.sin(p.angle) * CFG.pirateSpeed * dt * 1.6;
      }
      p.vx *= (1 - 0.8 * dt);
      p.vy *= (1 - 0.8 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.fireCooldown -= dt;
      if (d < CFG.pirateFireRange && p.fireCooldown <= 0) {
        p.fireCooldown = CFG.pirateFireCooldown;
        this.bullets.push({
          x: p.x + Math.cos(p.angle) * 16, y: p.y + Math.sin(p.angle) * 16,
          vx: Math.cos(p.angle) * 420 + p.vx, vy: Math.sin(p.angle) * 420 + p.vy,
          friendly: false, life: 2,
        });
        this.audio.pirateLaser();
      }
      if (d < 26 && p.hitCooldown <= 0) {
        p.hitCooldown = 1;
        this.damage(CFG.pirateRamDamage, 'Rammed by a pirate raider.');
        this.burst(ship.x, ship.y, '#ff6b5e', 10);
      }
    }
    // Player bullets vs pirates.
    for (const b of this.bullets) {
      if (!b.friendly) continue;
      for (const p of this.pirates) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < 18) {
          b.life = 0;
          p.hull -= 10;
          this.burst(p.x, p.y, '#ffb347', 6);
          if (p.hull <= 0) {
            this.credits += CFG.pirateBounty;
            this.creditsEarned += CFG.pirateBounty;
            this.logLine('Pirate raider destroyed! +' + CFG.pirateBounty + ' credits bounty.');
            this.audio.explosion();
            this.burst(p.x, p.y, '#ff6b5e', 24);
          }
        }
      }
    }
    this.pirates = this.pirates.filter((p) => p.hull > 0);
  }

  // ---- per-frame update -------------------------------------------------------

  loop(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.time += dt;
    this.update(dt);
    this.render();
    this.input.endFrame();
    requestAnimationFrame((nt) => this.loop(nt));
  }

  update(dt) {
    const inp = this.input;
    if (inp.wasPressed(MUTE_KEY)) {
      this.audio.setMuted(!this.audio.muted);
      this.logLine(this.audio.muted ? 'Sound muted (N to unmute).' : 'Sound on.');
    }
    if (this.state === 'title') {
      if (inp.anyPressed(['Enter', 'Space']) || inp.consumeClick()) this.startGame();
      return;
    }
    if (this.state === 'gameover' || this.state === 'win') {
      if (inp.wasPressed('KeyR') || inp.consumeClick()) {
        this.setupRun(this.seed);
        this.state = 'playing';
      }
      return;
    }
    if (this.state === 'paused') {
      if (inp.anyPressed(['KeyP', 'Escape'])) this.state = 'playing';
      return;
    }
    if (this.state === 'chart') {
      if (inp.anyPressed([CHART_KEY, 'Escape'])) this.state = 'playing';
      return;
    }
    if (this.state === 'trade') {
      const keys = { Digit1: 'fuel', Digit2: 'sell', Digit3: 'tank', Digit4: 'scanner', Digit5: 'shield', Digit6: 'engine' };
      for (const [code, act] of Object.entries(keys)) {
        if (inp.wasPressed(code)) this.trade(act);
      }
      if (inp.wasPressed('KeyU') || inp.wasPressed('Escape')) this.trade('undock');
      if (inp.consumeClick()) {
        for (const b of this.tradeButtons) {
          if (b.can && inp.mouse.x >= b.x && inp.mouse.x <= b.x + b.w &&
              inp.mouse.y >= b.y && inp.mouse.y <= b.y + b.h) {
            this.audio.click();
            this.trade(b.act);
            break;
          }
        }
      }
      return;
    }

    // --- playing ---
    if (inp.anyPressed(['KeyP', 'Escape'])) { this.state = 'paused'; this.audio.setThrust(false); return; }
    if (inp.wasPressed(CHART_KEY)) { this.state = 'chart'; this.audio.setThrust(false); return; }

    const ship = this.ship;
    this.bulletCooldown = Math.max(0, (this.bulletCooldown || 0) - dt);
    this.rescueCooldown = Math.max(0, this.rescueCooldown - dt);
    this.warpFade = Math.max(0, this.warpFade - dt / CFG.warpFade);

    // Steering and thrust.
    const turn = (inp.held('KeyA') || inp.held('ArrowLeft') ? -1 : 0) +
      (inp.held('KeyD') || inp.held('ArrowRight') ? 1 : 0);
    ship.angle += turn * CFG.shipTurn * dt;
    const wantThrust = (inp.held('KeyW') || inp.held('ArrowUp')) && this.fuel > 0;
    const wantBrake = inp.held('KeyS') || inp.held('ArrowDown');
    this.thrusting = !!wantThrust;
    const thrust = CFG.shipThrust * (this.upgrades.engine ? 1.45 : 1);
    if (wantThrust) {
      ship.vx += Math.cos(ship.angle) * thrust * dt;
      ship.vy += Math.sin(ship.angle) * thrust * dt;
      this.fuel = Math.max(0, this.fuel - CFG.fuelThrustPerSec * dt);
      if (Math.random() < dt * 30) {
        this.particles.push({
          x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
          vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
          vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
          life: 0.4, maxLife: 0.4, size: 2, color: '#ff9d3c',
        });
      }
    }
    if (wantBrake) {
      ship.vx *= (1 - 2.2 * dt);
      ship.vy *= (1 - 2.2 * dt);
    }
    this.audio.setThrust(!!wantThrust);

    // Drag and movement.
    const drag = Math.max(0, 1 - CFG.shipDrag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    const sysR = CFG.systemRadius;
    const dc = Math.hypot(ship.x, ship.y);
    if (dc > sysR) {
      ship.x *= sysR / dc;
      ship.y *= sysR / dc;
      ship.vx *= -0.3;
      ship.vy *= -0.3;
      this.logLine('Edge of the system — turn back, or take the gate.');
    }

    // Camera follows the ship.
    this.camera.x += (ship.x - this.camera.x) * Math.min(1, dt * 5);
    this.camera.y += (ship.y - this.camera.y) * Math.min(1, dt * 5);

    // Planets orbit; asteroids drift.
    for (const a of this.system.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.rotSpeed * dt;
      const da = Math.hypot(a.x, a.y);
      if (da > sysR) { a.x *= sysR / da; a.y *= sysR / da; a.vx *= -1; a.vy *= -1; }
    }

    // Collisions: planets and asteroids.
    this.hitCooldown = Math.max(0, (this.hitCooldown || 0) - dt);
    for (const p of this.system.planets) {
      const pos = planetPosition(p, this.time);
      const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
      if (d < p.radius + CFG.shipRadius) {
        const nx = (ship.x - pos.x) / d, ny = (ship.y - pos.y) / d;
        ship.x = pos.x + nx * (p.radius + CFG.shipRadius + 2);
        ship.y = pos.y + ny * (p.radius + CFG.shipRadius + 2);
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn < 0) { ship.vx -= 1.8 * vn * nx; ship.vy -= 1.8 * vn * ny; }
        if (this.hitCooldown <= 0) {
          this.hitCooldown = 1;
          this.damage(CFG.planetBumpDamage, 'Lost the ship against ' + p.name + '.');
          this.burst(ship.x, ship.y, '#ffb347', 8);
        }
      }
    }
    for (const a of this.system.asteroids) {
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      if (d < a.radius + CFG.shipRadius) {
        const nx = (ship.x - a.x) / d, ny = (ship.y - a.y) / d;
        ship.x = a.x + nx * (a.radius + CFG.shipRadius + 2);
        ship.y = a.y + ny * (a.radius + CFG.shipRadius + 2);
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn < 0) { ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny; }
        if (this.hitCooldown <= 0) {
          this.hitCooldown = 1;
          this.damage(CFG.asteroidDamage, 'Smashed into an asteroid.');
          this.burst(ship.x, ship.y, '#c9a06a', 10);
        }
      }
    }

    // Solar storm cycle.
    if (this.system.storm) {
      if (!this.stormActive) {
        this.stormTimer -= dt;
        if (this.stormTimer <= 0) {
          this.stormActive = true;
          this.stormLeft = CFG.stormDuration;
          this.logLine('⚠ SOLAR STORM — find shelter or ride it out!');
          this.audio.warn();
        }
      } else {
        this.stormLeft -= dt;
        this.damage(CFG.stormDamagePerSec * dt, 'Torn apart by a solar storm.');
        if (Math.random() < dt * 6) {
          this.burst(ship.x + (Math.random() - 0.5) * 120, ship.y + (Math.random() - 0.5) * 120, '#ffb347', 1);
        }
        if (this.stormLeft <= 0) {
          this.stormActive = false;
          this.stormTimer = CFG.stormCycle;
          this.logLine('The storm passes. Hull at ' + Math.floor(this.hull) + '.');
        }
      }
    }

    // Bullets.
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (!b.friendly && Math.hypot(b.x - ship.x, b.y - ship.y) < CFG.shipRadius) {
        b.life = 0;
        this.damage(CFG.pirateBulletDamage, 'Shot down by pirates.');
        this.burst(ship.x, ship.y, '#ff6b5e', 8);
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0 && Math.hypot(b.x, b.y) < CFG.systemRadius + 200);
    this.updatePirates(dt);

    // Particles.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    // Scanning.
    if (this.scanTarget) {
      const d = Math.hypot(this.scanTargetPos.x - ship.x, this.scanTargetPos.y - ship.y);
      if (d > this.scanRange() + 80) {
        this.scanTarget = null;
        this.logLine('Scan broken — flew out of range.');
      } else {
        this.scanProgress += dt;
        if (this.scanProgress >= this.scanTotal) this.finishScan();
      }
    } else if (inp.wasPressed('KeyE')) {
      this.tryScan();
    }

    // Mining (hold F).
    if (inp.held('KeyF') && !this.scanTarget) this.mineTick(dt);
    else { this.mining = false; this.mineProgress = 0; }

    // Fire.
    if (inp.held('Space')) this.fireBullet();

    // Dock / warp.
    const nearStation = this.nearestStation(90);
    const nearGate = Math.hypot(this.system.gate.x - ship.x, this.system.gate.y - ship.y) < 70;
    if (nearStation && inp.wasPressed('KeyD')) {
      this.state = 'trade';
      this.audio.click();
      this.logLine('Docked at ' + this.system.station.name + '.');
    } else if (nearGate && inp.wasPressed('KeyG')) {
      this.warp();
    }

    // Rescue when stranded.
    if (this.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12) {
      if (inp.wasPressed('KeyR')) this.rescue();
    }

    // Context prompt.
    this.prompt = '';
    if (nearStation) this.prompt = '[D] DOCK AT ' + this.system.station.name;
    else if (nearGate) this.prompt = '[G] WARP TO ' + this.galaxy.systems[this.system.gate.target].name + ' (−' + CFG.fuelWarp + ' FUEL)';
    else if (this.scanTarget) this.prompt = 'SCANNING… ' + Math.floor((this.scanProgress / this.scanTotal) * 100) + '%';
    else if (this.mining) this.prompt = 'MINING… ' + Math.floor((this.mineProgress / CFG.mineTime) * 100) + '%';
    else if (this.fuel <= 0) this.prompt = '[R] CALL RESCUE TUG (−' + Math.min(this.credits, CFG.rescueCost) + ' CREDITS)';
    else {
      const near = this.nearestPlanet(this.scanRange());
      if (near && !near.planet.scanned) this.prompt = '[E] SCAN ' + near.planet.name;
      else if (near) this.prompt = '[F] MINE ' + near.planet.name + ' (ORE ' + near.planet.ore + ')';
      else if (this.system.anomaly && !this.system.anomaly.scanned &&
        Math.hypot(this.system.anomaly.x - ship.x, this.system.anomaly.y - ship.y) < this.scanRange()) {
        this.prompt = '[E] SCAN ' + this.system.anomaly.name.toUpperCase();
      }
    }
  }

  render() {
    const ctx = this.ctx;
    if (this.state === 'title') {
      drawTitle(ctx, this);
      return;
    }
    drawStarfield(ctx, this.w, this.h, this.camera, this.starfield, this.time);
    drawSystem(ctx, this);
    drawHUD(ctx, this);
    if (this.state === 'chart') drawChart(ctx, this);
    else if (this.state === 'trade') drawTrade(ctx, this);
    else if (this.state === 'paused') drawPaused(ctx, this);
    else if (this.state === 'gameover') drawGameOver(ctx, this);
    else if (this.state === 'win') drawWin(ctx, this);
  }
}
