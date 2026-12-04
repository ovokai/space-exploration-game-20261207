/* Starfall Survey — the Kestrel Sector: planets, beacons, anomalies and hazards.
   One job: build the map the ship explores and remember what was found there. */
'use strict';

/* The sector is bigger than one screen; the camera follows the ship. */
const SECTOR_WIDTH = 3600;
const SECTOR_HEIGHT = 2400;

/* Planet kinds, each with its own look and survey payout. */
const PLANET_KINDS = [
  { kind: 'ember',   name: 'Ember',   color: '#e07840', dark: '#7a3416', data: 120, blurb: 'volcanic ridges, rivers of cooling basalt' },
  { kind: 'verdant', name: 'Verdant', color: '#58c96b', dark: '#1d5c2a', data: 140, blurb: 'a green world, rain forests under two moons' },
  { kind: 'frost',   name: 'Frost',   color: '#9fd8ef', dark: '#3d6f8a', data: 110, blurb: 'glacier plains over a black ocean' },
  { kind: 'dune',    name: 'Dune',    color: '#e8c96a', dark: '#8a6a24', data: 100, blurb: 'endless dunes, buried riverbeds' },
  { kind: 'storm',   name: 'Storm',   color: '#b48ae0', dark: '#5a3585', data: 160, blurb: 'a gas giant, lightning storms the size of moons' },
  { kind: 'ruin',    name: 'Ruin',    color: '#d8d8e8', dark: '#5c5c70', data: 200, blurb: 'dead cities of the First Cartographers' },
];

/* Build a fresh sector from a seed. Planets are spread so the far ones reward going further. */
function buildSector(seed) {
  const rand = createSeededRandom(seed);

  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: rand() * SECTOR_WIDTH,
      y: rand() * SECTOR_HEIGHT,
      size: 0.6 + rand() * 1.8,
      twinkle: rand() * Math.PI * 2,
    });
  }

  const planets = PLANET_KINDS.map(function (kind, index) {
    // Ring 1..3: near worlds are cheap to reach, far worlds pay more.
    const ring = 1 + Math.floor(index / 2);
    const angle = (index / PLANET_KINDS.length) * Math.PI * 2 + rand() * 0.7;
    const homeX = 300, homeY = SECTOR_HEIGHT / 2;
    const radius = 420 + ring * 620 + rand() * 160;
    const x = clampValue(homeX + Math.cos(angle) * radius, 220, SECTOR_WIDTH - 220);
    const y = clampValue(homeY + Math.sin(angle) * radius * 0.72, 220, SECTOR_HEIGHT - 220);
    return {
      id: 'planet-' + kind.kind,
      name: kind.name + ' ' + ['Prime', 'Minor', 'Major'][index % 3],
      kind: kind.kind,
      color: kind.color,
      dark: kind.dark,
      x: x,
      y: y,
      radius: 46 + rand() * 34,
      dataValue: kind.data + randomInt(rand, 0, 40),
      blurb: kind.blurb,
      beacon: true,
      scanned: false,
      ring: ring,
    };
  });

  // The Far Beacon sits at the sector's far edge: the journey's goal.
  const farBeacon = {
    id: 'far-beacon',
    name: 'Far Beacon',
    kind: 'beacon',
    color: '#ffd76a',
    dark: '#8a6a24',
    x: SECTOR_WIDTH - 260,
    y: 300 + rand() * (SECTOR_HEIGHT - 600),
    radius: 34,
    dataValue: 300,
    blurb: 'the last relay of the old survey fleet — chart it and the sector is yours',
    beacon: true,
    scanned: false,
    ring: 4,
  };
  planets.push(farBeacon);

  // Anomalies: drifting finds that grant fuel or bonus data when scanned.
  const anomalies = [];
  const anomalyKinds = [
    { kind: 'derelict', label: 'Derelict Freighter', bonus: 'fuel', amount: 26 },
    { kind: 'comet', label: 'Comet Tail', bonus: 'data', amount: 90 },
    { kind: 'signal', label: 'Ghost Signal', bonus: 'data', amount: 120 },
    { kind: 'cache', label: 'Supply Cache', bonus: 'fuel', amount: 34 },
  ];
  for (let i = 0; i < anomalyKinds.length; i++) {
    anomalies.push({
      id: 'anomaly-' + anomalyKinds[i].kind,
      label: anomalyKinds[i].label,
      kind: anomalyKinds[i].kind,
      bonus: anomalyKinds[i].bonus,
      amount: anomalyKinds[i].amount,
      x: 500 + rand() * (SECTOR_WIDTH - 1000),
      y: 300 + rand() * (SECTOR_HEIGHT - 600),
      radius: 16,
      scanned: false,
      pulse: rand() * Math.PI * 2,
    });
  }

  // Asteroid fields: drifting rocks that cost hull on impact.
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    asteroids.push({
      x: 700 + rand() * (SECTOR_WIDTH - 1400),
      y: 200 + rand() * (SECTOR_HEIGHT - 400),
      radius: 8 + rand() * 14,
      spin: rand() * Math.PI * 2,
      spinSpeed: (rand() - 0.5) * 0.6,
    });
  }

  return {
    seed: seed,
    stars: stars,
    planets: planets,
    anomalies: anomalies,
    asteroids: asteroids,
    home: { x: 300, y: SECTOR_HEIGHT / 2, radius: 40 },
  };
}

/* How many beacons (planets + far beacon) the survey still owes. */
function countUnscannedBeacons(sector) {
  return sector.planets.filter(function (p) { return p.beacon && !p.scanned; }).length;
}

/* The nearest unscanned beacon, used to point the compass arrow. */
function nearestUnscannedBeacon(sector, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of sector.planets) {
    if (planet.scanned) continue;
    const d = distanceBetween(x, y, planet.x, planet.y);
    if (d < bestDist) { bestDist = d; best = planet; }
  }
  return best;
}
