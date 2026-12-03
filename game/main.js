// main.js — game loop, camera, and screenshot scenes.
// Scenes are chosen with URL parameters so a screenshot is always a real
// render of the game itself: ?scene=countdown (the grid at the lights),
// ?scene=race&lap=2 (mid-race, lap 2, the field bunched at the hairpin),
// ?scene=finish (the player crossing the line on lap 3). Add &demo=1 and
// the player car drives itself, so a still frame still shows a live race.
import { newRace, presetRace, presetFinish, updateRace, TOTAL_LAPS } from './race.js';
import { drawWorld, drawHud } from './render.js';
import { createInput } from './input.js';
import { BOUNDS } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
const params = new URLSearchParams(location.search);

let race = newRace();
let view = { w: canvas.width, h: canvas.height, zoom: 0.85, cx: 0, cy: 0 };

function applyScene() {
  const scene = params.get('scene') || 'countdown';
  if (params.get('demo') === '1') input.demo = true;
  if (scene === 'race') {
    const lap = Math.max(1, Math.min(TOTAL_LAPS, Number(params.get('lap') || 2)));
    presetRace(race, lap, 30);
  } else if (scene === 'finish') {
    presetFinish(race);
  }
}

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1);
  canvas.style.width = `${1280 * scale}px`;
  canvas.style.height = `${800 * scale}px`;
}

function updateCamera(dt) {
  const player = race.cars[0];
  // Zoom out a little at speed so the next corner stays visible; base zoom
  // keeps the cars big enough to read at a glance in a screenshot.
  const targetZoom = 0.85 - Math.min(0.13, Math.abs(player.speed) / 430 * 0.13);
  view.zoom += (targetZoom - view.zoom) * Math.min(1, dt * 2);
  view.cx += (player.x - view.cx) * Math.min(1, dt * 5);
  view.cy += (player.y - view.cy) * Math.min(1, dt * 5);
  view.cx = Math.max(BOUNDS.minX - 200, Math.min(BOUNDS.maxX + 200, view.cx));
  view.cy = Math.max(BOUNDS.minY - 200, Math.min(BOUNDS.maxY + 200, view.cy));
}

let last = performance.now();
let elapsed = 0;
// The loop caps dt so a tab that was hidden for a while never teleports
// the cars a whole straight in one step.
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (input.restart) {
    race = newRace();
    applyScene();
    input.restart = false;
  }
  // ?still=1 freezes the simulation at the preset pose, so a screenshot
  // shows the field exactly where the scene put it instead of five seconds
  // of driving later. Interactive play never sets it.
  if (params.get('still') !== '1') updateRace(race, input, dt);
  updateCamera(dt);
  drawWorld(ctx, race, view, elapsed);
  drawHud(ctx, race, view);
  requestAnimationFrame(frame);
}

applyScene();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
view.cx = race.cars[0].x;
view.cy = race.cars[0].y;
requestAnimationFrame(frame);
