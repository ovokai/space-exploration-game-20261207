/* Starfall Survey — the game itself: state, input, the main loop and the camera.
   One job: wire the world, the ship, the scanner and the renderer together. */
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/* Fresh run state. Seed 20261204 makes every run chart the same sector. */
function createGameState() {
  const sector = buildSector(20261204);
  return {
    sector: sector,
    ship: createShip(sector.home),
    log: createSurveyLog(),
    data: 0,
    beaconsCharted: 0,
    elapsed: 0,
    phase: 'title',            /* title -> playing -> won | lost */
    scanProgress: 0,
    scanTarget: null,
    camera: { x: 0, y: 0 },
    lowFuelWarned: false,
    impactCooldown: 0,
    thrustHumTimer: 0,
    scanTickTimer: 0,
  };
}

let state = createGameState();

/* Keyboard state, read every frame by the ship update. */
const keys = { up: false, down: false, left: false, right: false, brake: false, scan: false };

function keyToInput(code) {
  if (code === 'KeyW' || code === 'ArrowUp') return 'up';
  if (code === 'KeyS' || code === 'ArrowDown') return 'down';
  if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
  if (code === 'KeyD' || code === 'ArrowRight') return 'right';
  if (code === 'Space') return 'brake';
  if (code === 'KeyE') return 'scan';
  return null;
}

window.addEventListener('keydown', function (event) {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === 'KeyM') {
    toggleMute();
    return;
  }
  if (event.code === 'KeyR') {
    state = createGameState();
    applyDemoStaging();
    return;
  }
  const input = keyToInput(event.code);
  if (input) keys[input] = true;
  if (state.phase === 'title') startMission();
});

window.addEventListener('keyup', function (event) {
  const input = keyToInput(event.code);
  if (input) keys[input] = false;
});

/* Click the starfield to set a waypoint; click a planet to fly to it and scan. */
canvas.addEventListener('click', function (event) {
  ensureAudioContext();
  if (state.phase === 'title') { startMission(); return; }
  if (state.phase !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const viewX = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const viewY = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const worldX = viewX + state.camera.x;
  const worldY = viewY + state.camera.y;
  /* Snap to a planet when the click lands near one. */
  for (const planet of state.sector.planets) {
    if (distanceBetween(worldX, worldY, planet.x, planet.y) < planet.radius + 30) {
      state.ship.waypoint = { x: planet.x, y: planet.y };
      addLogEntry(state.log, 'Waypoint set: ' + planet.name + '. Fly in and hold E to scan.', 'info');
      return;
    }
  }
  state.ship.waypoint = { x: worldX, y: worldY };
});

function startMission() {
  if (state.phase !== 'title') return;
  state.phase = 'playing';
  addLogEntry(state.log, 'Launched from Home Station. The Kestrel Sector awaits.', 'info');
  addLogEntry(state.log, 'Nearest beacon marked with a gold arrow. Fuel burns only while thrusting.', 'info');
}

/* The camera follows the ship, clamped to the sector. */
function updateCamera() {
  const targetX = clampValue(state.ship.x - VIEW_W / 2, 0, SECTOR_WIDTH - VIEW_W);
  const targetY = clampValue(state.ship.y - VIEW_H / 2, 0, SECTOR_HEIGHT - VIEW_H);
  state.camera.x = lerpValue(state.camera.x, targetX, 0.12);
  state.camera.y = lerpValue(state.camera.y, targetY, 0.12);
}

/* One simulation step. */
function updateGame(dt) {
  if (state.phase !== 'playing') return;

  state.elapsed += dt;
  state.impactCooldown = Math.max(0, state.impactCooldown - dt);

  updateShip(state.ship, keys, dt);

  /* Low-fuel warning once per run. */
  if (state.ship.fuel < 20 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    playLowFuelWarning();
    addLogEntry(state.log, 'WARNING: fuel below 20. Salvage a cache or dock at Home Station.', 'info');
  }

  /* Thrust hum, throttled so it does not stack every frame. */
  if (state.ship.thrusting) {
    state.thrustHumTimer -= dt;
    if (state.thrustHumTimer <= 0) {
      state.thrustHumTimer = 0.22;
      playThrustHum();
    }
  }

  /* Scanning: hold E inside range; ticks rise with progress. */
  if (keys.scan) {
    const before = state.scanProgress;
    const discovery = advanceScan(state, dt);
    if (state.scanTarget) {
      state.scanTickTimer -= dt;
      if (state.scanTickTimer <= 0) {
        state.scanTickTimer = 0.28;
        playScanTick(state.scanProgress);
      }
    }
    if (discovery) {
      playDiscoveryChime();
      if (discovery.far) state.phase = 'won';
    }
  } else if (!state.demoScanHold) {
    state.scanProgress = 0;
    state.scanTarget = null;
  }
  if (state.demoScanHold && state.scanTarget) {
    /* Screenshot staging: hold the scan ring and progress bar in place. */
    state.scanProgress = 0.62;
  }

  /* Asteroid impacts cost hull; hull 0 ends the run. */
  if (state.impactCooldown <= 0 && checkAsteroidImpact(state.ship, state.sector.asteroids)) {
    state.impactCooldown = 1.0;
    playImpactThud();
    addLogEntry(state.log, 'Hull struck an asteroid! Hull ' + Math.round(state.ship.hull) + '. Steer clear of the rocks.', 'info');
    if (state.ship.hull <= 0) {
      state.phase = 'lost';
      addLogEntry(state.log, 'Hull breached. The Kestrel claims another surveyor.', 'info');
    }
  }

  /* Docking at home slowly refuels. */
  if (dockedAtHome(state.ship, state.sector) && state.ship.fuel < 100) {
    state.ship.fuel = clampValue(state.ship.fuel + 9 * dt, 0, 100);
  }

  /* Out of fuel with no way home: adrift, run over. Out of time: run over. */
  if (state.ship.fuel <= 0 && !dockedAtHome(state.ship, state.sector)) {
    state.phase = 'lost';
    addLogEntry(state.log, 'Fuel exhausted, adrift among the stars.', 'info');
  }
  if (missionTimeLeft(state) <= 0) {
    state.phase = 'lost';
    addLogEntry(state.log, 'Mission clock expired. The survey window has closed.', 'info');
  }

  updateCamera();
}

/* ------------------------------------------------------------------ */
/* Demo staging (?demo=N in the URL): set up a lively mid-game frame  */
/* for screenshots. Same code path as real play — it just pre-plays   */
/* a few minutes of a real surveyor's route.                          */
/* ------------------------------------------------------------------ */
function applyDemoStaging() {
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo');
  if (!demo) return;
  state.phase = 'playing';
  const sector = state.sector;

  if (demo === '1') {
    /* Cover: mid-flight between worlds, two beacons already charted. */
    chartPlanetForDemo(sector, 'planet-ember');
    chartPlanetForDemo(sector, 'planet-verdant');
    state.data = 260;
    state.beaconsCharted = 2;
    state.ship.fuel = 72;
    state.ship.x = 1500;
    state.ship.y = 1150;
    state.ship.vx = 120;
    state.ship.vy = -40;
    state.ship.angle = -0.3;
    state.elapsed = 96;
    addLogEntry(state.log, 'Verdant Prime charted — a green world, rain forests under two moons. +140 data.', 'good');
    addLogEntry(state.log, 'Ember Prime charted — volcanic ridges, rivers of cooling basalt. +120 data.', 'good');
    addLogEntry(state.log, 'Supply Cache salvaged: +34 fuel. Tanks topped up.', 'good');
    addLogEntry(state.log, 'Waypoint set: Frost Major. Fly in and hold E to scan.', 'info');
    state.ship.waypoint = { x: sector.planets[2].x, y: sector.planets[2].y };
  } else if (demo === '2') {
    /* Scanning a storm giant up close, scan ring half complete. */
    const storm = sector.planets.find(function (p) { return p.kind === 'storm'; });
    chartPlanetForDemo(sector, 'planet-ember');
    chartPlanetForDemo(sector, 'planet-frost');
    state.data = 230;
    state.beaconsCharted = 2;
    state.ship.fuel = 54;
    state.ship.x = storm.x + storm.radius + 150;
    state.ship.y = storm.y + 20;
    state.ship.angle = Math.PI;
    state.elapsed = 178;
    state.scanTarget = { type: 'planet', target: storm };
    state.scanProgress = 0.62;
    state.demoScanHold = true;
    addLogEntry(state.log, 'Frost Major charted — glacier plains over a black ocean. +110 data.', 'good');
    addLogEntry(state.log, 'Ember Prime charted — volcanic ridges, rivers of cooling basalt. +120 data.', 'good');
    addLogEntry(state.log, 'Ghost Signal decoded: +120 data. The charts grow richer.', 'good');
    addLogEntry(state.log, 'Storm Major in range — hold E to scan the lightning giant.', 'info');
  } else if (demo === '3') {
    /* Endgame: the Far Beacon ahead, one beacon left, fuel tight — the routing decision. */
    for (const planet of sector.planets) {
      if (planet.id !== 'far-beacon') chartPlanetForDemo(sector, planet.id);
    }
    state.data = 940;
    state.beaconsCharted = 6;
    state.ship.fuel = 23;
    state.ship.x = 2900;
    state.ship.y = 1000;
    state.ship.vx = 180;
    state.ship.vy = -20;
    state.ship.angle = 0;
    state.elapsed = 241;
    const far = sector.planets.find(function (p) { return p.id === 'far-beacon'; });
    state.ship.waypoint = { x: far.x, y: far.y };
    addLogEntry(state.log, 'Ruin Major charted — dead cities of the First Cartographers. +200 data.', 'good');
    addLogEntry(state.log, 'Dune Minor charted — endless dunes, buried riverbeds. +100 data.', 'good');
    addLogEntry(state.log, 'WARNING: fuel below 20. Salvage a cache or dock at Home Station.', 'info');
    addLogEntry(state.log, 'One beacon left: the Far Beacon. 23 fuel — the long burn home is the gamble.', 'gold');
  }
  updateCamera();
  state.camera.x = clampValue(state.ship.x - VIEW_W / 2, 0, SECTOR_WIDTH - VIEW_W);
  state.camera.y = clampValue(state.ship.y - VIEW_H / 2, 0, SECTOR_HEIGHT - VIEW_H);
}

function chartPlanetForDemo(sector, id) {
  const planet = sector.planets.find(function (p) { return p.id === id; });
  if (planet) planet.scanned = true;
}

/* ------------------------------------------------------------------ */

let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateGame(dt);
  renderGame(ctx, state, now / 1000);
  requestAnimationFrame(gameLoop);
}

applyDemoStaging();
requestAnimationFrame(gameLoop);
