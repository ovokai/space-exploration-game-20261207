/* Starfall Survey — the survey ship: thrust, drift, fuel and hull.
   One job: move the ship through the sector and pay for every burn. */
'use strict';

const SHIP_THRUST = 260;      /* px/s^2 while a thruster key is held */
const SHIP_MAX_SPEED = 420;   /* px/s, the drift cap */
const SHIP_DRAG = 0.12;       /* gentle drag so drift slowly decays */
const FUEL_BURN_PER_SECOND = 3.2; /* fuel units burned while thrusting */
const BRAKE_BURN_PER_SECOND = 1.0;
const SHIP_RADIUS = 14;

/* A fresh ship, docked at the home station with full tanks. */
function createShip(home) {
  return {
    x: home.x + 90,
    y: home.y,
    vx: 0,
    vy: 0,
    angle: 0,               /* nose direction, radians */
    fuel: 100,
    hull: 100,
    thrusting: false,
    braking: false,
    waypoint: null,         /* {x, y} set by mouse click, or null */
    trail: [],              /* recent positions, drawn as an engine trail */
  };
}

/* Step the ship one frame. input: {up, down, left, right, brake}. Returns fuel burned. */
function updateShip(ship, input, dt) {
  let burned = 0;
  let ax = 0, ay = 0;

  if (input.up) ay -= SHIP_THRUST;
  if (input.down) ay += SHIP_THRUST;
  if (input.left) ax -= SHIP_THRUST;
  if (input.right) ax += SHIP_THRUST;

  ship.thrusting = (ax !== 0 || ay !== 0);
  if (ship.thrusting && ship.fuel > 0) {
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    burned = FUEL_BURN_PER_SECOND * dt;
    if (ax !== 0 || ay !== 0) {
      ship.angle = Math.atan2(ay, ax);
    }
  }

  ship.braking = !!input.brake;
  if (ship.braking && (ship.vx !== 0 || ship.vy !== 0)) {
    const damp = Math.pow(0.12, dt); /* strong brake: velocity decays fast */
    ship.vx *= damp;
    ship.vy *= damp;
    burned += BRAKE_BURN_PER_SECOND * dt;
  }

  /* Gentle drag, then the speed cap. */
  const drag = Math.pow(1 - SHIP_DRAG, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = ship.vx / speed * SHIP_MAX_SPEED;
    ship.vy = ship.vy / speed * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  /* Bounce softly off the sector's edge instead of leaving the map. */
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SECTOR_WIDTH - 40) { ship.x = SECTOR_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SECTOR_HEIGHT - 40) { ship.y = SECTOR_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  /* Waypoint reached? Clear it when the ship drifts within 40px. */
  if (ship.waypoint && distanceBetween(ship.x, ship.y, ship.waypoint.x, ship.waypoint.y) < 40) {
    ship.waypoint = null;
  }

  ship.fuel = clampValue(ship.fuel - burned, 0, 100);

  /* Engine trail: keep the last 26 positions for the renderer. */
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();

  return burned;
}

/* Test the ship against asteroids; returns true when a fresh impact happened. */
function checkAsteroidImpact(ship, asteroids) {
  for (const rock of asteroids) {
    if (distanceBetween(ship.x, ship.y, rock.x, rock.y) < SHIP_RADIUS + rock.radius) {
      /* Shove the ship away and dent the hull. */
      const dx = ship.x - rock.x, dy = ship.y - rock.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      ship.x = rock.x + dx / d * (SHIP_RADIUS + rock.radius + 2);
      ship.y = rock.y + dy / d * (SHIP_RADIUS + rock.radius + 2);
      ship.vx = dx / d * 160;
      ship.vy = dy / d * 160;
      ship.hull = clampValue(ship.hull - 9, 0, 100);
      return true;
    }
  }
  return false;
}

/* Refuel slowly while docked at the home station. */
function dockedAtHome(ship, sector) {
  return distanceBetween(ship.x, ship.y, sector.home.x, sector.home.y) < sector.home.radius + 30;
}
