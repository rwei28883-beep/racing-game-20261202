// race.js — race state: countdown, laps, positions, finish order.
// A lap only counts after the car passes the three gates at 1/4, 1/2 and
// 3/4 of the loop, so cutting across the infield can never fake a lap.
import { POINTS, POINT_COUNT, START_INDEX, gridSlot } from './track.js';
import { makeCar, aiDrive, collideCars, driveCar } from './car.js';

export const TOTAL_LAPS = 3;
export const COUNTDOWN_MS = 3000;

const RIVALS = [
  { name: 'Mara', color: '#e23b3b', accent: '#ffd23e', skill: 0.985 },
  { name: 'Kito', color: '#2f7de1', accent: '#ffffff', skill: 0.97 },
  { name: 'Sable', color: '#8a4fd0', accent: '#7dffce', skill: 0.955 },
  { name: 'Rook', color: '#e8862e', accent: '#222222', skill: 0.94 },
];

export function newRace() {
  const cars = [];
  const playerSlot = gridSlot(0);
  cars.push(makeCar({
    name: 'You', color: '#ffd23e', accent: '#1c7c4d', isPlayer: true,
    skill: 1, x: playerSlot.x, y: playerSlot.y, angle: playerSlot.angle,
  }));
  RIVALS.forEach((r, i) => {
    const slot = gridSlot(i + 1);
    cars.push(makeCar({ ...r, x: slot.x, y: slot.y, angle: slot.angle }));
  });
  return {
    cars,
    phase: 'countdown', // countdown | racing | finished
    countdownLeft: COUNTDOWN_MS,
    raceTime: 0,
    standings: [...cars],
    winner: null,
    message: '',
    particles: [],
  };
}

// Place every car at a mid-race state for a screenshot scene: which lap,
// how far around, and how bunched the field is.
export function presetRace(race, lap, spread) {
  race.phase = 'racing';
  race.countdownLeft = 0;
  race.raceTime = (lap - 1) * 95 + 23.4;
  race.cars.forEach((car, i) => {
    // Field order around the loop: two rivals ahead of the player, two
    // behind, so the shot reads as a mid-pack battle, not a procession.
    const rank = i === 0 ? 2 : (i < 3 ? i - 1 : i);
    const base = Math.floor(POINT_COUNT * 0.62) + (rank - 2) * spread;
    const idx = ((base % POINT_COUNT) + POINT_COUNT) % POINT_COUNT;
    const p = POINTS[idx];
    const lane = (rank % 2 === 0 ? -1 : 1) * 22;
    car.x = p.x + -Math.sin(p.angle) * lane;
    car.y = p.y + Math.cos(p.angle) * lane;
    car.angle = p.angle;
    car.speed = 330 + (4 - rank) * 14;
    car.pointIndex = idx;
    car.lap = lap;
    car.gates = 2;
    car.totalProgress = (lap - 1) * POINT_COUNT + idx;
  });
  updateStandings(race);
}

export function presetFinish(race) {
  presetRace(race, TOTAL_LAPS, 26);
  const player = race.cars[0];
  // The player has just crossed the line to win: a car-length past it,
  // marked finished so the standings and the HUD both read 1st.
  player.pointIndex = (START_INDEX + 2) % POINT_COUNT;
  const p = POINTS[player.pointIndex];
  player.x = p.x; player.y = p.y; player.angle = p.angle;
  player.speed = 400;
  player.finished = true;
  player.finishTime = race.raceTime;
  player.totalProgress = TOTAL_LAPS * POINT_COUNT + player.pointIndex;
  race.phase = 'racing';
  updateStandings(race);
}

function gateIndex(gate) {
  return Math.floor(POINT_COUNT * (gate + 1) / 4);
}

export function updateRace(race, input, dt) {
  if (race.phase === 'countdown') {
    race.countdownLeft -= dt * 1000;
    if (race.countdownLeft <= 0) {
      race.phase = 'racing';
      race.message = 'GO!';
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;
  const player = race.cars[0];

  if (input.demo || input.autoDrive) {
    aiDrive(player, race.raceTime, player.totalProgress, dt);
  } else {
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    driveCar(player, steer, input.up ? 1 : 0, input.down ? 1 : 0, dt);
  }
  for (let i = 1; i < race.cars.length; i++) {
    aiDrive(race.cars[i], race.raceTime, player.totalProgress, dt);
  }
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) collideCars(race.cars[i], race.cars[j]);
  }
  for (const car of race.cars) {
    trackLapProgress(car, race);
    if (car.smoke > 0.25 && Math.random() < 0.5) {
      race.particles.push({
        x: car.x - Math.cos(car.angle) * 16, y: car.y - Math.sin(car.angle) * 16,
        vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
        life: 0.7, size: 7 + Math.random() * 8,
      });
    }
  }
  race.particles = race.particles.filter((pt) => {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    return pt.life > 0;
  });
  updateStandings(race);
  if (player.finished && race.cars.every((c) => c.finished || c.lap === TOTAL_LAPS)) {
    race.phase = 'finished';
    race.winner = race.standings[0];
    race.message = race.winner.isPlayer ? 'YOU WIN THE EMBER COAST GP!' : `${race.winner.name.toUpperCase()} WINS THE EMBER COAST GP`;
  }
}

function trackLapProgress(car, race) {
  const idx = car.pointIndex;
  // Advance total progress through the loop, tolerating the wrap.
  const prev = car._prevIdx ?? idx;
  let delta = idx - prev;
  if (delta > POINT_COUNT / 2) delta -= POINT_COUNT;
  if (delta < -POINT_COUNT / 2) delta += POINT_COUNT;
  car._prevIdx = idx;
  car.totalProgress += delta;

  const nextGate = gateIndex(car.gates);
  const distToGate = ((nextGate - idx) % POINT_COUNT + POINT_COUNT) % POINT_COUNT;
  if (distToGate < 14) car.gates++;

  if (car.gates >= 3 && idx >= START_INDEX && prev < START_INDEX) {
    // Crossed the start/finish line after clearing all three gates.
    car.gates = 0;
    if (car.lap < TOTAL_LAPS) {
      car.lap++;
      car.bestLap = car.bestLap === null ? race.raceTime - car.lapStart : Math.min(car.bestLap, race.raceTime - car.lapStart);
      car.lapStart = race.raceTime;
    } else if (!car.finished) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  }
}

export function updateStandings(race) {
  race.standings = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function playerPosition(race) {
  return race.standings.indexOf(race.cars[0]) + 1;
}

export function countdownNumber(race) {
  return Math.ceil(race.countdownLeft / 1000);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = (seconds - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}
