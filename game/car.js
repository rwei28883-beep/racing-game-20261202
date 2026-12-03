// car.js — car physics and the AI drivers.
// One model for every car: arcade handling with weight transfer, a drift
// state when the wheel is hard over at speed, and grip loss off the road.
import { POINTS, POINT_COUNT, nearestPointIndex, lateralOffset, isOnTrack, cornerAhead } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;
export const CAR_RADIUS = 17;

// Top speed in world units per second; the HUD converts to km/h.
const TOP_SPEED = 430;
const ACCEL = 300;
const BRAKE = 520;
const DRAG = 0.24;

export function makeCar(spec) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    isPlayer: !!spec.isPlayer,
    skill: spec.skill ?? 1,
    x: spec.x, y: spec.y, angle: spec.angle,
    speed: 0, steer: 0, drift: 0, offTrack: false,
    pointIndex: nearestPointIndex(spec.x, spec.y),
    totalProgress: 0, lap: 1, gates: 0, finished: false,
    finishTime: null, bestLap: null, lapStart: 0,
    smoke: 0, scrape: 0,
  };
}

// Steering input in [-1, 1], throttle 0..1, brake 0..1. dt in seconds.
export function driveCar(car, steerInput, throttle, brake, dt) {
  const grip = car.offTrack ? 0.45 : 1;
  const targetSteer = steerInput * 0.62;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 9);
  const speedFactor = Math.min(1, Math.abs(car.speed) / 130);
  // At parking speed the wheel barely turns the car; at race speed a small
  // input is enough, so the car stays controllable on the long straight.
  const turnRate = car.steer * (2.6 * speedFactor + 0.25) * Math.sign(car.speed || 1);
  car.angle += turnRate * dt * grip;

  // Drifting: hard steering at speed bleeds speed but holds the slide.
  const wantDrift = Math.abs(steerInput) > 0.82 && Math.abs(car.speed) > 240 && car.speed > 0;
  car.drift += ((wantDrift ? 1 : 0) - car.drift) * Math.min(1, dt * 6);
  if (car.drift > 0.4) car.smoke = Math.min(1, car.smoke + dt * 3);
  else car.smoke = Math.max(0, car.smoke - dt * 4);

  if (throttle > 0) car.speed += ACCEL * throttle * dt * (car.drift > 0.5 ? 0.82 : 1);
  if (brake > 0) car.speed -= BRAKE * brake * dt;
  car.speed -= car.speed * DRAG * dt * (car.drift > 0.5 ? 1.5 : 1);
  if (car.offTrack) car.speed -= car.speed * 1.15 * dt;
  if (car.speed > TOP_SPEED * car.skill) car.speed = TOP_SPEED * car.skill;
  if (car.speed < -70) car.speed = -70;

  const slide = car.drift * 0.55;
  const moveAngle = car.angle + car.steer * slide * 0.5;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;
  car.pointIndex = nearestPointIndex(car.x, car.y);
  car.offTrack = !isOnTrack(car.x, car.y, car.pointIndex);
}

// --- AI -------------------------------------------------------------------
// Each rival chases a lookahead point on the centreline and brakes for the
// corner ahead. Skill sets top speed; a small per-driver wobble keeps the
// field from driving in lockstep, and a gentle rubber band keeps the race
// close for the whole three laps instead of spreading out.
export function aiDrive(car, raceTime, playerProgress, dt) {
  const look = 10 + Math.floor(Math.abs(car.speed) / 32);
  const target = POINTS[(car.pointIndex + look) % POINT_COUNT];
  const wobble = Math.sin(raceTime * 0.9 + car.skill * 7.3) * 14;
  const tx = target.x + -Math.sin(target.angle) * wobble;
  const ty = target.y + Math.cos(target.angle) * wobble;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const severity = cornerAhead(car.pointIndex, 30);
  let cornerSpeed = 430;
  if (severity > 0.10) cornerSpeed = 165;
  else if (severity > 0.06) cornerSpeed = 235;
  else if (severity > 0.035) cornerSpeed = 310;

  // Rubber band: a rival a long way behind the player finds a little pace.
  const gap = playerProgress - car.totalProgress;
  if (gap > 900) cornerSpeed *= 1.07;
  if (gap < -900) cornerSpeed *= 0.96;

  const throttle = Math.abs(car.speed) < cornerSpeed * car.skill ? 1 : 0;
  const brake = Math.abs(car.speed) > cornerSpeed * car.skill + 25 ? 1 : 0;
  driveCar(car, steer, throttle, brake, dt);
}

// Push two overlapping cars apart and trade a little speed: the scrape
// that reads on screen without any sound.
export function collideCars(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2 - 2;
  if (dist >= min || dist === 0) return;
  const push = (min - dist) / 2;
  const nx = dx / dist, ny = dy / dist;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.92; b.speed = avg * 0.92;
  a.scrape = 1; b.scrape = 1;
}

export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}

export { lateralOffset };
