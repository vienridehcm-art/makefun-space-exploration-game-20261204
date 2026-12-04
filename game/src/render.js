// STARFARER: The Long Dark — all canvas drawing.
// One file draws the world (starfield, star, planets, station, gate,
// asteroids, ship, pirates, bullets, particles) and every screen
// (title, HUD, log, star chart, trade, pause, game over, win).

import { CFG } from './config.js';
import { planetPosition } from './world.js';

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function rgb(hue) { return `rgb(${hue[0]},${hue[1]},${hue[2]})`; }

export function drawStarfield(ctx, w, h, cam, layers, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);
  for (const layer of layers) {
    const ox = ((-cam.x * layer.depth) % 2400 + 2400) % 2400;
    const oy = ((-cam.y * layer.depth) % 1600 + 1600) % 1600;
    for (const s of layer.stars) {
      let sx = s.x - ox;
      let sy = s.y - oy;
      if (sx < -10) sx += 2400;
      if (sx > w + 10) sx -= 2400;
      if (sy < -10) sy += 1600;
      if (sy > h + 10) sy -= 1600;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.5 + s.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawSystem(ctx, game) {
  const sys = game.system;
  const cam = game.camera;
  const toScreen = (x, y) => ({ x: x - cam.x + game.w / 2, y: y - cam.y + game.h / 2 });

  // The star, with a soft glow.
  const star = toScreen(0, 0);
  const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, sys.starRadius * 3.2);
  glow.addColorStop(0, sys.starColor);
  glow.addColorStop(0.35, shade(sys.starColor, 0.55));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, sys.starRadius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sys.starColor;
  ctx.beginPath();
  ctx.arc(star.x, star.y, sys.starRadius, 0, Math.PI * 2);
  ctx.fill();

  // Jump gate: a ring with a swirling core.
  const g = toScreen(sys.gate.x, sys.gate.y);
  ctx.strokeStyle = '#7fe0ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(g.x, g.y, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,224,255,0.35)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(g.x, g.y, 46, game.time * 0.8, game.time * 0.8 + Math.PI * 1.2);
  ctx.stroke();
  ctx.fillStyle = '#12303f';
  ctx.beginPath();
  ctx.arc(g.x, g.y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GATE → ' + game.galaxy.systems[sys.gate.target].name.toUpperCase(), g.x, g.y + 64);

  // Planets on their orbits, with a shaded face and craters.
  for (const p of sys.planets) {
    const pos = planetPosition(p, game.time);
    const s = toScreen(pos.x, pos.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(star.x, star.y, p.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    const grad = ctx.createRadialGradient(s.x - p.radius * 0.4, s.y - p.radius * 0.4, p.radius * 0.1, s.x, s.y, p.radius);
    grad.addColorStop(0, shade(rgb(p.hue), 1.25));
    grad.addColorStop(0.6, rgb(p.hue));
    grad.addColorStop(1, shade(rgb(p.hue), 0.35));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    if (p.type === 'gas') {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, p.radius * 1.5, p.radius * 0.35, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Deterministic craters from the planet's own seed.
      let seed = p.seed;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 5; i++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * p.radius * 0.55;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, p.radius * (0.12 + rnd() * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = p.scanned ? '#9fe8ff' : '#e8e2d0';
    ctx.font = '12px monospace';
    ctx.fillText(p.name + (p.scanned ? ' ✓' : ''), s.x, s.y - p.radius - 8);
    if (p.artifact && !p.artifactTaken) {
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.arc(s.x + p.radius * 0.7, s.y - p.radius * 0.7, 4 + Math.sin(game.time * 3) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Station: a ring habitat with docking arms.
  if (sys.station) {
    const st = toScreen(sys.station.x, sys.station.y);
    ctx.strokeStyle = '#c9d4e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(st.x, st.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8fa3c0';
    ctx.fillRect(st.x - 4, st.y - 4, 8, 8);
    ctx.strokeStyle = '#8fa3c0';
    ctx.beginPath();
    ctx.moveTo(st.x - 30, st.y);
    ctx.lineTo(st.x - 52, st.y);
    ctx.moveTo(st.x + 30, st.y);
    ctx.lineTo(st.x + 52, st.y);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d0';
    ctx.font = '12px monospace';
    ctx.fillText(sys.station.name, st.x, st.y - 44);
    ctx.fillStyle = '#7fe0ff';
    ctx.fillText('[D] DOCK', st.x, st.y + 52);
  }

  // Anomaly: the relic glows gold, an uncharted signal pulses blue.
  if (sys.anomaly && !sys.anomaly.scanned) {
    const a = toScreen(sys.anomaly.x, sys.anomaly.y);
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.5);
    ctx.strokeStyle = sys.anomaly.kind === 'relic' ? `rgba(255,215,107,${0.5 + pulse * 0.5})` : `rgba(150,180,255,${0.5 + pulse * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 26 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = sys.anomaly.kind === 'relic' ? '#ffd76b' : '#96b4ff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(sys.anomaly.name, a.x, a.y - 36);
  }

  // Asteroids: rough grey polygons, slowly tumbling.
  for (const a of sys.asteroids) {
    const s = toScreen(a.x, a.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6d6a63';
    ctx.strokeStyle = '#8d897e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let seed = a.seed;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const r = a.radius * (0.75 + rnd() * 0.4);
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx, game);
  drawBullets(ctx, game);
  drawPirates(ctx, game);
  drawShip(ctx, game);
}

function drawShip(ctx, game) {
  const ship = game.ship;
  const s = { x: ship.x - game.camera.x + game.w / 2, y: ship.y - game.camera.y + game.h / 2 };
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  if (game.thrusting) {
    const fl = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-12 - fl, 0);
    ctx.lineTo(-12, -6);
    ctx.closePath();
    ctx.fill();
  }
  // The Starfarer hull: a dart with swept wings, pale blue-grey.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#7fa3c8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, 11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fe0ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Scan / mine beam to the current target.
  if (game.scanTarget) {
    const t = game.scanTargetPos;
    const ts = { x: t.x - game.camera.x + game.w / 2, y: t.y - game.camera.y + game.h / 2 };
    ctx.strokeStyle = 'rgba(127,224,255,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(ts.x, ts.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const frac = game.scanProgress / game.scanTotal;
    ctx.strokeStyle = '#7fe0ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ts.x, ts.y, 52, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
  // Shield ring when the shield upgrade is owned.
  if (game.upgrades.shield) {
    ctx.strokeStyle = 'rgba(127,224,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPirates(ctx, game) {
  for (const p of game.pirates) {
    const s = { x: p.x - game.camera.x + game.w / 2, y: p.y - game.camera.y + game.h / 2 };
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Pirate hull bar.
    ctx.fillStyle = '#300';
    ctx.fillRect(s.x - 14, s.y - 22, 28, 4);
    ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(s.x - 14, s.y - 22, 28 * (p.hull / CFG.pirateHull), 4);
  }
}

function drawBullets(ctx, game) {
  for (const b of game.bullets) {
    const s = { x: b.x - game.camera.x + game.w / 2, y: b.y - game.camera.y + game.h / 2 };
    ctx.fillStyle = b.friendly ? '#ffe9a0' : '#ff5e4d';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const s = { x: p.x - game.camera.x + game.w / 2, y: p.y - game.camera.y + game.h / 2 };
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD -----------------------------------------------------------------

export function drawHUD(ctx, game) {
  const w = game.w;
  ctx.textAlign = 'left';
  // Top-left resource panel.
  ctx.fillStyle = 'rgba(4,10,20,0.72)';
  ctx.fillRect(12, 12, 300, 132);
  ctx.strokeStyle = 'rgba(127,224,255,0.4)';
  ctx.strokeRect(12, 12, 300, 132);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('STARFARER — ' + game.system.name.toUpperCase(), 22, 34);
  ctx.font = '13px monospace';
  bar(ctx, 22, 46, 220, 12, game.fuel / game.fuelMax, '#ffb347', 'FUEL ' + Math.floor(game.fuel) + '/' + game.fuelMax);
  bar(ctx, 22, 68, 220, 12, game.hull / CFG.hullMax, '#7fd67f', 'HULL ' + Math.floor(game.hull) + '/' + CFG.hullMax);
  ctx.fillStyle = '#ffd76b';
  ctx.fillText('CREDITS  ⬡ ' + game.credits, 22, 104);
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText('CARGO  ore ' + game.cargoOre + '/' + CFG.cargoMax + (game.relic ? '   ◆ AURORA\'S HEART' : ''), 22, 124);
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText('CHARTED ' + game.chartedCount + '/' + CFG.systemCount + ' SYSTEMS', 22, 142 - 0);
  ctx.fillStyle = 'rgba(232,242,255,0.75)';
  ctx.font = '12px monospace';
  ctx.fillText('WASD thrust · E scan · F mine · G warp · D dock · M chart · P pause · N mute', 22, 164);

  // Discovery log, top-right.
  const logW = 340;
  ctx.fillStyle = 'rgba(4,10,20,0.72)';
  ctx.fillRect(w - logW - 12, 12, logW, 196);
  ctx.strokeStyle = 'rgba(127,224,255,0.4)';
  ctx.strokeRect(w - logW - 12, 12, logW, 196);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('— DISCOVERY LOG —', w - logW + 8, 32);
  ctx.font = '12px monospace';
  const entries = game.log.slice(-7);
  entries.forEach((line, i) => {
    ctx.fillStyle = i === entries.length - 1 ? '#ffffff' : 'rgba(232,242,255,0.7)';
    ctx.fillText(wrapLine(line, 44), w - logW + 8, 52 + i * 19);
  });

  // Context prompt, bottom centre.
  if (game.prompt) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = 'rgba(4,10,20,0.72)';
    const pw = ctx.measureText(game.prompt).width + 24;
    ctx.fillRect(w / 2 - pw / 2, game.h - 52, pw, 28);
    ctx.fillStyle = '#ffe9a0';
    ctx.fillText(game.prompt, w / 2, game.h - 33);
    ctx.textAlign = 'left';
  }

  // Storm warning banner.
  if (game.stormActive) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('⚠ SOLAR STORM — HULL TAKING DAMAGE ⚠', w / 2, 200);
    ctx.textAlign = 'left';
  }

  // Warp fade.
  if (game.warpFade > 0) {
    ctx.fillStyle = `rgba(200,235,255,${game.warpFade})`;
    ctx.fillRect(0, 0, w, game.h);
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = '#1a2436';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#0a1220';
  ctx.font = '10px monospace';
  ctx.fillText(label, x + 4, y + h - 2);
}

function wrapLine(line, maxChars) {
  if (line.length <= maxChars) return line;
  return line.slice(0, maxChars - 1) + '…';
}

// ---- Screens ---------------------------------------------------------------

function panel(ctx, w, h, pw, ph) {
  ctx.fillStyle = 'rgba(4,10,20,0.88)';
  ctx.fillRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph);
  ctx.strokeStyle = 'rgba(127,224,255,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph);
}

export function drawTitle(ctx, game) {
  const w = game.w, h = game.h;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);
  // A painted backdrop: the core glowing on the horizon.
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.3, 10, w * 0.72, h * 0.3, 320);
  glow.addColorStop(0, 'rgba(255,217,160,0.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('STARFARER', w / 2, h * 0.3);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '28px monospace';
  ctx.fillText('— THE LONG DARK —', w / 2, h * 0.3 + 44);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '16px monospace';
  ctx.fillText('Chart all seven systems. Recover Aurora\'s Heart at the galactic core.', w / 2, h * 0.3 + 92);
  ctx.fillText('Fuel is life. Every burn, every warp, every scan spends it.', w / 2, h * 0.3 + 118);
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 20px monospace';
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', w / 2, h * 0.62);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(232,242,255,0.8)';
  ctx.font = '14px monospace';
  ctx.fillText('WASD / arrows — fly      E — scan      F — mine      G — warp gate', w / 2, h * 0.72);
  ctx.fillText('D — dock at station      M — star chart      P — pause      N — mute', w / 2, h * 0.72 + 22);
  ctx.fillText('Space — fire      R — call rescue when stranded', w / 2, h * 0.72 + 44);
  ctx.textAlign = 'left';
}

export function drawChart(ctx, game) {
  const w = game.w, h = game.h;
  ctx.fillStyle = 'rgba(2,5,12,0.92)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('STAR CHART — THE SEVEN SYSTEMS', w / 2, 56);
  const mapW = 760, mapH = 440;
  const mx = w / 2 - mapW / 2, my = 96;
  ctx.strokeStyle = 'rgba(127,224,255,0.35)';
  ctx.strokeRect(mx, my, mapW, mapH);
  // Gate links.
  ctx.strokeStyle = 'rgba(127,224,255,0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < game.galaxy.systems.length; i++) {
    const a = game.galaxy.systems[i];
    const b = game.galaxy.systems[a.gate.target];
    ctx.beginPath();
    ctx.moveTo(mx + a.mapX * mapW, my + a.mapY * mapH);
    ctx.lineTo(mx + b.mapX * mapW, my + b.mapY * mapH);
    ctx.stroke();
  }
  for (const s of game.galaxy.systems) {
    const x = mx + s.mapX * mapW, y = my + s.mapY * mapH;
    ctx.fillStyle = s.isCore ? '#ffd76b' : s.starColor;
    ctx.beginPath();
    ctx.arc(x, y, s.isCore ? 12 : 8, 0, Math.PI * 2);
    ctx.fill();
    if (s.id === game.system.id) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = s.charted ? '#e8f2ff' : 'rgba(232,242,255,0.55)';
    ctx.font = '13px monospace';
    ctx.fillText(s.name + (s.charted ? ' ✓' : ''), x, y - 18);
  }
  // Current system detail.
  const sys = game.system;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '15px monospace';
  const lines = [
    sys.name + (sys.isCore ? ' — THE CORE' : ''),
    'Planets: ' + sys.planets.map((p) => p.name + (p.scanned ? ' ✓' : '')).join(', '),
    sys.station ? 'Station: ' + sys.station.name + ' (dock with D)' : 'No station in this system.',
    sys.storm ? 'Solar storms sweep this system.' : 'Calm space.',
    'Pirates: ' + (sys.pirates ? sys.pirates + ' patrol(s)' : 'none reported'),
    'Gate leads to ' + game.galaxy.systems[sys.gate.target].name + ' — warp costs ' + CFG.fuelWarp + ' fuel.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, mx, my + mapH + 28 + i * 20));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b';
  ctx.font = '14px monospace';
  ctx.fillText('M or ESC — close chart', w / 2, h - 24);
  ctx.textAlign = 'left';
}

export function drawTrade(ctx, game) {
  const w = game.w, h = game.h;
  ctx.fillStyle = 'rgba(2,5,12,0.8)';
  ctx.fillRect(0, 0, w, h);
  const pw = 560, ph = 470;
  panel(ctx, w, h, pw, ph);
  const x0 = w / 2 - pw / 2 + 30;
  let y = h / 2 - ph / 2 + 44;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(game.system.station.name.toUpperCase(), x0, y);
  y += 30;
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '15px monospace';
  ctx.fillText('Credits ⬡ ' + game.credits + '    Fuel ' + Math.floor(game.fuel) + '/' + game.fuelMax +
    '    Ore ' + game.cargoOre + '/' + CFG.cargoMax, x0, y);
  y += 44;
  game.tradeButtons = [];
  const rows = [
    { key: '1', label: 'Buy fuel — 10 units for ' + (CFG.fuelPrice * CFG.fuelBuyChunk) + ' credits', can: game.credits >= CFG.fuelPrice * CFG.fuelBuyChunk && game.fuel < game.fuelMax, act: 'fuel' },
    { key: '2', label: 'Sell all ore — ' + game.cargoOre + ' units for ' + (game.cargoOre * CFG.orePrice) + ' credits', can: game.cargoOre > 0, act: 'sell' },
    { key: '3', label: 'Bigger fuel tank (+' + CFG.upgradeTankBonus + ') — ' + CFG.upgradeTankCost + ' credits' + (game.upgrades.tank ? '  [OWNED]' : ''), can: !game.upgrades.tank && game.credits >= CFG.upgradeTankCost, act: 'tank' },
    { key: '4', label: 'Long-range scanner — ' + CFG.upgradeScannerCost + ' credits' + (game.upgrades.scanner ? '  [OWNED]' : ''), can: !game.upgrades.scanner && game.credits >= CFG.upgradeScannerCost, act: 'scanner' },
    { key: '5', label: 'Shield plating — ' + CFG.upgradeShieldCost + ' credits' + (game.upgrades.shield ? '  [OWNED]' : ''), can: !game.upgrades.shield && game.credits >= CFG.upgradeShieldCost, act: 'shield' },
    { key: '6', label: 'Tuned engine (+thrust) — ' + CFG.upgradeEngineCost + ' credits' + (game.upgrades.engine ? '  [OWNED]' : ''), can: !game.upgrades.engine && game.credits >= CFG.upgradeEngineCost, act: 'engine' },
  ];
  for (const row of rows) {
    const by = y;
    ctx.fillStyle = row.can ? 'rgba(127,224,255,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x0, by - 18, pw - 60, 30);
    ctx.strokeStyle = row.can ? 'rgba(127,224,255,0.5)' : 'rgba(255,255,255,0.15)';
    ctx.strokeRect(x0, by - 18, pw - 60, 30);
    ctx.fillStyle = row.can ? '#ffffff' : 'rgba(232,242,255,0.45)';
    ctx.font = '15px monospace';
    ctx.fillText('[' + row.key + ']  ' + row.label, x0 + 10, by + 3);
    game.tradeButtons.push({ x: x0, y: by - 18, w: pw - 60, h: 30, act: row.act, can: row.can });
    y += 42;
  }
  y += 6;
  ctx.fillStyle = '#ffd76b';
  ctx.font = '15px monospace';
  ctx.fillText('[U] Undock and fly on', x0, y);
  game.tradeButtons.push({ x: x0, y: y - 18, w: 220, h: 30, act: 'undock', can: true });
}

export function drawPaused(ctx, game) {
  ctx.fillStyle = 'rgba(2,5,12,0.75)';
  ctx.fillRect(0, 0, game.w, game.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 36px monospace';
  ctx.fillText('PAUSED', game.w / 2, game.h / 2 - 10);
  ctx.font = '16px monospace';
  ctx.fillText('P or ESC to resume — N to mute', game.w / 2, game.h / 2 + 30);
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10,2,4,0.88)';
  ctx.fillRect(0, 0, game.w, game.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('THE LONG DARK CLAIMS ANOTHER', game.w / 2, game.h * 0.36);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '17px monospace';
  ctx.fillText(game.deathCause, game.w / 2, game.h * 0.36 + 40);
  ctx.fillText('Systems charted: ' + game.chartedCount + ' / ' + CFG.systemCount +
    '    Planets scanned: ' + game.scannedCount + '    Credits earned: ' + game.creditsEarned, game.w / 2, game.h * 0.36 + 76);
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', game.w / 2, game.h * 0.62);
  ctx.textAlign = 'left';
}

export function drawWin(ctx, game) {
  ctx.fillStyle = 'rgba(4,10,20,0.9)';
  ctx.fillRect(0, 0, game.w, game.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 44px monospace';
  ctx.fillText("AURORA'S HEART RECOVERED", game.w / 2, game.h * 0.34);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '17px monospace';
  ctx.fillText('All seven systems charted. The lost relic burns bright in your hold.', game.w / 2, game.h * 0.34 + 40);
  ctx.fillText('The Long Dark is mapped — and it is yours.', game.w / 2, game.h * 0.34 + 68);
  ctx.fillText('Systems charted: ' + game.chartedCount + ' / ' + CFG.systemCount +
    '    Planets scanned: ' + game.scannedCount + '    Credits earned: ' + game.creditsEarned, game.w / 2, game.h * 0.34 + 104);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS R TO EXPLORE AGAIN', game.w / 2, game.h * 0.6);
  ctx.textAlign = 'left';
}
