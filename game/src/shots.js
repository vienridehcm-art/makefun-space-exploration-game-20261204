// STARFARER: The Long Dark — boot and deterministic screenshot scenes.
// Reads ?shot=start|play|scan|chart&seed=N from the URL and sets the game
// up in the matching scene, so screenshots are real renders of this code.
// Also exposes a small read-only handle for automated play-testing.

import { Game } from './main.js';
import { planetPosition } from './world.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);

// Test handle: the play-test driver reads state through this, never writes
// game code through it.
window.__starfarer = {
  game,
  state: () => game.state,
  snapshot: () => ({
    state: game.state,
    system: game.system.name,
    systemId: game.system.id,
    fuel: Math.round(game.fuel * 10) / 10,
    hull: Math.round(game.hull),
    credits: game.credits,
    cargoOre: game.cargoOre,
    charted: game.chartedCount,
    scanned: game.scannedCount,
    log: game.log.slice(),
    relic: game.relic,
    ship: { x: Math.round(game.ship.x), y: Math.round(game.ship.y) },
    pirates: game.pirates.length,
  }),
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

if (shot) {
  game.setupRun(seed);
  if (shot === 'start') {
    game.state = 'title';
  } else if (shot === 'play') {
    setupPlayScene(game);
  } else if (shot === 'scan') {
    setupScanScene(game);
  } else if (shot === 'chart') {
    game.state = 'playing';
    // Fly the ship out a little so the chart opens over a live system.
    game.state = 'chart';
  }
}

function setupPlayScene(game) {
  game.state = 'playing';
  game.audio.ensure();
  // Park the ship beside the first planet, mid-flight, with a live log.
  const p = game.system.planets[0];
  const pos = planetPosition(p, game.time);
  game.ship.x = pos.x - p.radius - 90;
  game.ship.y = pos.y - 40;
  game.ship.vx = 18;
  game.ship.vy = 6;
  game.ship.angle = 0.2;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.fuel = 78;
  game.credits = 132;
  game.cargoOre = 4;
  game.logLine('Scanned ' + game.system.planets[1].name + ': Desert world — ore 7, fuel 0, ◆ artifact signal!  (+15 credits)');
  game.system.planets[1].scanned = true;
  game.scannedCount = 1;
  game.logLine('Mined 1 ore (4/30).');
  game.logLine('Pirate raider destroyed! +40 credits bounty.');
  game.logLine('Charted: Vireo (1/7).');
}

function setupScanScene(game) {
  game.state = 'playing';
  game.audio.ensure();
  const p = game.system.planets[0];
  const pos = planetPosition(p, game.time);
  game.ship.x = pos.x - p.radius - 150;
  game.ship.y = pos.y + 30;
  game.ship.angle = 0.1;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  // A scan already part done, beam visible, so the shot shows the act.
  // scanTotal is stretched so the scan is still running when the
  // screenshot lands ~2.5 s after load.
  game.scanTarget = { kind: 'planet', planet: p };
  game.scanTargetPos = pos;
  game.scanTotal = 6.0;
  game.scanProgress = 1.5;
  game.fuel = 84;
  game.credits = 65;
  game.logLine('Scanning… (−3 fuel)');
  game.logLine('Charted: Vireo (1/7).');
}
