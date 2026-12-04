/* Starfall Survey — everything the player sees: the sector, the ship and the HUD.
   One job: draw a readable frame — ship, planets, resource figures and the log. */
'use strict';

const VIEW_W = 1280;
const VIEW_H = 720;
const LOG_PANEL_X = 928;
const LOG_PANEL_W = 336;

/* Draw the whole frame for one game state. */
function renderGame(ctx, state, time) {
  drawSpaceBackground(ctx, state, time);
  drawHomeStation(ctx, state);
  drawAnomalies(ctx, state, time);
  drawPlanets(ctx, state, time);
  drawAsteroids(ctx, state, time);
  drawWaypoint(ctx, state);
  drawShip(ctx, state, time);
  drawMinimap(ctx, state);
  drawHud(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawScanPrompt(ctx, state);
  drawCompass(ctx, state);
  if (state.phase === 'won') drawEndBanner(ctx, state, true);
  if (state.phase === 'lost') drawEndBanner(ctx, state, false);
  if (state.phase === 'title') drawTitleCard(ctx, state);
}

/* Deep-space gradient and the twinkling starfield, scrolled by the camera. */
function drawSpaceBackground(ctx, state, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a1030');
  grad.addColorStop(1, '#120a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = state.camera;
  ctx.save();
  for (const star of state.sector.stars) {
    const sx = star.x - cam.x;
    const sy = star.y - cam.y;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/* The home station: a ringed dock where the run begins and fuel can be topped up. */
function drawHomeStation(ctx, state) {
  const home = state.sector.home;
  const sx = home.x - state.camera.x;
  const sy = home.y - state.camera.y;
  if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, home.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#16294d';
  ctx.beginPath();
  ctx.arc(0, 0, home.radius - 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOME STATION', 0, -home.radius - 10);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('dock here to refuel', 0, home.radius + 18);
  ctx.restore();
}

/* Planets: a shaded sphere, a ring for gas giants, name and scan state. */
function drawPlanets(ctx, state, time) {
  for (const planet of state.sector.planets) {
    const sx = planet.x - state.camera.x;
    const sy = planet.y - state.camera.y;
    if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) continue;
    ctx.save();
    ctx.translate(sx, sy);

    /* Soft glow for unscanned beacons so the map reads as "worth reaching". */
    if (!planet.scanned) {
      const glow = ctx.createRadialGradient(0, 0, planet.radius * 0.6, 0, 0, planet.radius * 1.7);
      glow.addColorStop(0, planet.color + '44');
      glow.addColorStop(1, planet.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    const shade = ctx.createRadialGradient(-planet.radius * 0.35, -planet.radius * 0.4, planet.radius * 0.1, 0, 0, planet.radius);
    shade.addColorStop(0, planet.color);
    shade.addColorStop(1, planet.dark);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
    ctx.fill();

    /* Surface bands and craters for texture. */
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(0, i * planet.radius * 0.45, planet.radius * 0.82, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    if (planet.kind === 'storm') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.45, planet.radius * 0.32, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* Scan ring while a scan is in progress on this world. */
    if (state.scanTarget && state.scanTarget.target === planet) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 12 + 4 * Math.sin(time * 6), 0, Math.PI * 2 * state.scanProgress);
      ctx.stroke();
    }

    ctx.fillStyle = planet.scanned ? '#8fe3a0' : '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.name.toUpperCase(), 0, -planet.radius - 12);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '12px sans-serif';
    const status = planet.scanned
      ? 'CHARTED ✓  +' + planet.dataValue + ' data'
      : 'UNSCANNED  ·  ' + planet.dataValue + ' data  ·  hold E in range';
    ctx.fillText(status, 0, planet.radius + 22);
    ctx.restore();
  }
}

/* Drifting anomalies: pulsing diamonds that promise fuel or data. */
function drawAnomalies(ctx, state, time) {
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.scanned) continue;
    const sx = anomaly.x - state.camera.x;
    const sy = anomaly.y - state.camera.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    const pulse = 1 + 0.18 * Math.sin(time * 3 + anomaly.pulse);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = anomaly.bonus === 'fuel' ? '#ffb347' : '#7fe0ff';
    ctx.globalAlpha = 0.9;
    const r = anomaly.radius * pulse;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
    ctx.restore();
    ctx.fillStyle = '#e8f1ff';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.label, sx, sy - 26);
  }
}

/* Grey tumbling rocks. */
function drawAsteroids(ctx, state, time) {
  ctx.fillStyle = '#8a8fa3';
  for (const rock of state.sector.asteroids) {
    const sx = rock.x - state.camera.x;
    const sy = rock.y - state.camera.y;
    if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.spin + time * rock.spinSpeed * 0.2);
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.5);
    ctx.lineTo(-rock.radius * 0.4, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.4);
    ctx.lineTo(rock.radius * 0.7, rock.radius * 0.7);
    ctx.lineTo(-rock.radius * 0.5, rock.radius);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/* The mouse waypoint: a dashed line from the ship to the clicked point. */
function drawWaypoint(ctx, state) {
  const wp = state.ship.waypoint;
  if (!wp) return;
  const shipSx = state.ship.x - state.camera.x;
  const shipSy = state.ship.y - state.camera.y;
  const wpSx = wp.x - state.camera.x;
  const wpSy = wp.y - state.camera.y;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shipSx, shipSy);
  ctx.lineTo(wpSx, wpSy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(wpSx, wpSy, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* The survey ship: a dart silhouette with a glowing engine trail and flame. */
function drawShip(ctx, state, time) {
  const ship = state.ship;
  const sx = ship.x - state.camera.x;
  const sy = ship.y - state.camera.y;

  /* Engine trail. */
  ctx.save();
  for (let i = 1; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    ctx.globalAlpha = (i / ship.trail.length) * 0.5;
    ctx.fillStyle = '#ff9d4d';
    ctx.beginPath();
    ctx.arc(p.x - state.camera.x, p.y - state.camera.y, 3.5 * (i / ship.trail.length), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting && ship.fuel > 0) {
    const flicker = 14 + 6 * Math.sin(time * 40);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1ff';
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* Ship label. */
  ctx.fillStyle = '#cfe3ff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SS KESTREL', sx, sy - 26);
}

/* The top HUD bar: fuel, hull, data, beacons and the mission clock. */
function drawHud(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 24, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.strokeStyle = '#1d2c4a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(VIEW_W, 64.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('STARFALL SURVEY', 16, 26);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '12px sans-serif';
  ctx.fillText('KESTREL SECTOR · 7 beacons to chart', 16, 46);

  drawResourceGauge(ctx, 330, 14, 150, 'FUEL', state.ship.fuel, 100, '#ffb347', state.ship.fuel < 20 ? '#ff5a5a' : '#e8f1ff');
  drawResourceGauge(ctx, 500, 14, 120, 'HULL', state.ship.hull, 100, '#7fe0ff', '#e8f1ff');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('DATA  ' + state.data, 650, 30);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '12px sans-serif';
  ctx.fillText('survey data bank', 650, 48);

  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('BEACONS  ' + state.beaconsCharted + ' / ' + state.sector.planets.length, 830, 30);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '12px sans-serif';
  ctx.fillText('worlds charted', 830, 48);

  const timeLeft = missionTimeLeft(state);
  ctx.fillStyle = timeLeft < 60 ? '#ff5a5a' : '#e8f1ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('T-' + formatClock(timeLeft), 1060, 30);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '12px sans-serif';
  ctx.fillText('mission clock', 1060, 48);
  ctx.restore();
}

/* One labelled bar gauge (fuel, hull). */
function drawResourceGauge(ctx, x, y, width, label, value, max, barColor, textColor) {
  ctx.fillStyle = '#9db4d8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.fillStyle = '#16294d';
  ctx.fillRect(x, y + 16, width, 12);
  ctx.fillStyle = barColor;
  ctx.fillRect(x, y + 16, width * (value / max), 12);
  ctx.strokeStyle = '#1d2c4a';
  ctx.strokeRect(x + 0.5, y + 16.5, width, 12);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(Math.round(value) + '', x + width + 8, y + 27);
}

/* The discovery log panel on the right: every find, newest first. */
function drawDiscoveryLog(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 24, 0.82)';
  ctx.fillRect(LOG_PANEL_X, 76, LOG_PANEL_W, 250);
  ctx.strokeStyle = '#1d2c4a';
  ctx.strokeRect(LOG_PANEL_X + 0.5, 76.5, LOG_PANEL_W, 250);

  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', LOG_PANEL_X + 12, 100);
  ctx.strokeStyle = '#1d2c4a';
  ctx.beginPath();
  ctx.moveTo(LOG_PANEL_X + 12, 108.5);
  ctx.lineTo(LOG_PANEL_X + LOG_PANEL_W - 12, 108.5);
  ctx.stroke();

  ctx.font = '12px sans-serif';
  let y = 128;
  if (state.log.entries.length === 0) {
    ctx.fillStyle = '#9db4d8';
    ctx.fillText('No discoveries yet.', LOG_PANEL_X + 12, y);
    ctx.fillText('Fly to a world and hold E to scan it.', LOG_PANEL_X + 12, y + 18);
  }
  for (const entry of state.log.entries) {
    ctx.fillStyle = entry.tone === 'gold' ? '#ffd76a' : (entry.tone === 'good' ? '#8fe3a0' : '#cfe3ff');
    wrapLogLine(ctx, entry.text, LOG_PANEL_X + 12, y, LOG_PANEL_W - 24);
    y += 30;
  }
  ctx.restore();
}

/* Word-wrap one log line into at most two rows inside the panel. */
function wrapLogLine(ctx, text, x, y, maxWidth) {
  const words = text.split(' ');
  let line = '';
  let row = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * 15);
      line = word;
      row++;
      if (row >= 2) break;
    } else {
      line = test;
    }
  }
  if (line && row < 2) ctx.fillText(line, x, y + row * 15);
}

/* Context prompt above the ship: what E does right now, and scan progress. */
function drawScanPrompt(ctx, state) {
  if (state.phase !== 'playing') return;
  const sx = state.ship.x - state.camera.x;
  const sy = state.ship.y - state.camera.y;
  ctx.save();
  ctx.textAlign = 'center';
  if (state.scanTarget) {
    const name = state.scanTarget.type === 'planet'
      ? state.scanTarget.target.name
      : state.scanTarget.target.label;
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('SCANNING ' + name.toUpperCase() + ' — hold E…', sx, sy - 58);
    ctx.fillStyle = '#16294d';
    ctx.fillRect(sx - 60, sy - 52, 120, 8);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(sx - 60, sy - 52, 120 * state.scanProgress, 8);
  } else if (state.scanTarget === null && findScanTarget(state)) {
    ctx.fillStyle = '#e8f1ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Press E to scan', sx, sy - 44);
  }
  ctx.restore();
}

/* A small compass arrow at the screen edge pointing at the nearest unscanned beacon. */
function drawCompass(ctx, state) {
  const target = nearestUnscannedBeacon(state.sector, state.ship.x, state.ship.y);
  if (!target || state.phase !== 'playing') return;
  const dx = target.x - state.ship.x;
  const dy = target.y - state.ship.y;
  const angle = Math.atan2(dy, dx);
  const cx = VIEW_W / 2 + Math.cos(angle) * 300;
  const cy = VIEW_H / 2 + Math.sin(angle) * 220;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, 8);
  ctx.lineTo(-8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT: ' + target.name.toUpperCase(), cx, cy + 26);
}

/* The sector minimap in the bottom-left corner. */
function drawMinimap(ctx, state) {
  const mw = 200, mh = 133, mx = 16, my = VIEW_H - mh - 16;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 24, 0.82)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#1d2c4a';
  ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
  const kx = mw / SECTOR_WIDTH;
  const ky = mh / SECTOR_HEIGHT;
  ctx.fillStyle = '#7fb2ff';
  ctx.fillRect(mx + state.sector.home.x * kx - 2, my + state.sector.home.y * ky - 2, 4, 4);
  for (const planet of state.sector.planets) {
    ctx.fillStyle = planet.scanned ? '#8fe3a0' : planet.color;
    ctx.beginPath();
    ctx.arc(mx + planet.x * kx, my + planet.y * ky, planet.scanned ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.scanned) continue;
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(mx + anomaly.x * kx - 2, my + anomaly.y * ky - 2, 4, 4);
  }
  /* Camera viewport rectangle. */
  ctx.strokeStyle = 'rgba(232, 241, 255, 0.6)';
  ctx.strokeRect(mx + state.camera.x * kx, my + state.camera.y * ky, VIEW_W * kx, VIEW_H * ky);
  /* The ship, white and bright. */
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + state.ship.x * kx, my + state.ship.y * ky, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9db4d8';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', mx + 4, my + 12);
  ctx.restore();
}

/* Win / lose banner across the middle of the screen. */
function drawEndBanner(ctx, state, won) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff5a5a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION FAILED', VIEW_W / 2, 300);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '20px sans-serif';
  const line = won
    ? 'Every beacon charted — ' + state.data + ' data in the bank.'
    : (state.ship.fuel <= 0 ? 'Out of fuel, adrift among the stars.' : 'The mission clock ran out.');
  ctx.fillText(line, VIEW_W / 2, 340);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '16px sans-serif';
  ctx.fillText('Beacons ' + state.beaconsCharted + ' / ' + state.sector.planets.length
    + '   ·   Data ' + state.data + '   ·   Press R to fly again', VIEW_W / 2, 378);
  ctx.restore();
}

/* Title card over the opening frame. */
function drawTitleCard(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
  ctx.fillRect(0, 170, VIEW_W, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('STARFALL SURVEY', VIEW_W / 2, 240);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Chart the unmapped Kestrel Sector — every world a beacon, every burn a choice.', VIEW_W / 2, 280);
  ctx.fillStyle = '#9db4d8';
  ctx.font = '16px sans-serif';
  ctx.fillText('WASD / arrows to thrust · Space to brake · E to scan · click to set a waypoint', VIEW_W / 2, 316);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press any key to launch', VIEW_W / 2, 348);
  ctx.restore();
}
