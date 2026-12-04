/* Starfall Survey — scanning, discoveries and the survey log.
   One job: turn "being near a world" into charted data and a story. */
'use strict';

const SCAN_RANGE = 190;        /* px from a planet's centre to hold a scan */
const SCAN_TIME = 2.2;         /* seconds of holding E inside range */
const ANOMALY_SCAN_RANGE = 120;

/* The survey log: newest first, capped so the panel stays readable. */
function createSurveyLog() {
  return { entries: [] };
}

function addLogEntry(log, text, tone) {
  log.entries.unshift({ text: text, tone: tone || 'info', time: Date.now() });
  if (log.entries.length > 9) log.entries.length = 9;
}

/* Which scannable thing (planet or anomaly) is in range right now, if any. */
function findScanTarget(state) {
  for (const planet of state.sector.planets) {
    if (planet.scanned) continue;
    if (distanceBetween(state.ship.x, state.ship.y, planet.x, planet.y) < planet.radius + SCAN_RANGE) {
      return { type: 'planet', target: planet };
    }
  }
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.scanned) continue;
    if (distanceBetween(state.ship.x, state.ship.y, anomaly.x, anomaly.y) < ANOMALY_SCAN_RANGE) {
      return { type: 'anomaly', target: anomaly };
    }
  }
  return null;
}

/* Advance an in-progress scan. Returns the finished discovery, or null. */
function advanceScan(state, dt) {
  const found = findScanTarget(state);
  if (!found) {
    state.scanProgress = 0;
    state.scanTarget = null;
    return null;
  }
  state.scanTarget = found;
  state.scanProgress += dt / SCAN_TIME;
  if (state.scanProgress < 1) return null;

  state.scanProgress = 0;
  state.scanTarget = null;
  if (found.type === 'planet') return completePlanetScan(state, found.target);
  return completeAnomalyScan(state, found.target);
}

/* A planet is charted: data bank grows, the beacon counts down, the log tells the tale. */
function completePlanetScan(state, planet) {
  planet.scanned = true;
  state.data += planet.dataValue;
  state.beaconsCharted += 1;
  const far = planet.id === 'far-beacon';
  const message = far
    ? 'FAR BEACON charted! The Kestrel Sector is fully mapped. +' + planet.dataValue + ' data.'
    : planet.name + ' charted — ' + planet.blurb + '. +' + planet.dataValue + ' data.';
  addLogEntry(state.log, message, far ? 'gold' : 'good');
  if (far) {
    state.phase = 'won';
    addLogEntry(state.log, 'SURVEY COMPLETE — all beacons charted. The fleet will follow your charts.', 'gold');
  }
  return { kind: 'planet', name: planet.name, data: planet.dataValue, far: far };
}

/* An anomaly pays out fuel or bonus data and changes the next routing decision. */
function completeAnomalyScan(state, anomaly) {
  anomaly.scanned = true;
  let message;
  if (anomaly.bonus === 'fuel') {
    state.ship.fuel = clampValue(state.ship.fuel + anomaly.amount, 0, 100);
    message = anomaly.label + ' salvaged: +' + anomaly.amount + ' fuel. Tanks topped up.';
  } else {
    state.data += anomaly.amount;
    message = anomaly.label + ' decoded: +' + anomaly.amount + ' data. The charts grow richer.';
  }
  addLogEntry(state.log, message, 'good');
  return { kind: 'anomaly', name: anomaly.label, data: anomaly.amount };
}

/* The mission clock: a survey sol is 300 seconds. Out of time, the run ends. */
const MISSION_SECONDS = 300;

function missionTimeLeft(state) {
  return Math.max(0, MISSION_SECONDS - state.elapsed);
}

function formatClock(seconds) {
  const s = Math.ceil(seconds);
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
