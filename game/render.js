// render.js — everything the player sees: grass, asphalt, kerbs, cars, HUD.
// The camera follows the player car; the world is drawn in world space and
// the HUD in screen space, so the interface never covers the road.
import { POINTS, POINT_COUNT, START_INDEX, TRACK_WIDTH, TRACK_HALF, BOUNDS, cornerAhead } from './track.js';
import { CAR_LENGTH, CAR_WIDTH, speedKmh } from './car.js';
import { TOTAL_LAPS, playerPosition, countdownNumber, formatTime } from './race.js';

// Fixed scenery, seeded once so the trees and grandstands never jump around.
const SCENERY = (() => {
  let seed = 20261202;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = BOUNDS.minX + rnd() * (BOUNDS.maxX - BOUNDS.minX);
    const y = BOUNDS.minY + rnd() * (BOUNDS.maxY - BOUNDS.minY);
    trees.push({ x, y, r: 12 + rnd() * 14, shade: rnd() });
  }
  return { trees };
})();

export function drawWorld(ctx, race, view, time) {
  const player = race.cars[0];
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.cx, -view.cy);

  drawGrass(ctx);
  drawTrack(ctx);
  drawStartLine(ctx);
  drawScenery(ctx);
  for (const pt of race.particles) drawSmoke(ctx, pt);
  // Draw the back markers first so the leader paints on top.
  for (let i = race.standings.length - 1; i >= 0; i--) drawCar(ctx, race.standings[i], time);
  ctx.restore();
}

function drawGrass(ctx) {
  ctx.fillStyle = '#3f8f3a';
  ctx.fillRect(BOUNDS.minX - 2000, BOUNDS.minY - 2000, BOUNDS.maxX - BOUNDS.minX + 4000, BOUNDS.maxY - BOUNDS.minY + 4000);
  ctx.fillStyle = '#479a41';
  for (let i = 0; i < 60; i++) {
    const x = BOUNDS.minX + ((i * 379) % (BOUNDS.maxX - BOUNDS.minX));
    const y = BOUNDS.minY + ((i * 211) % (BOUNDS.maxY - BOUNDS.minY));
    ctx.beginPath(); ctx.ellipse(x, y, 90, 46, i, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrack(ctx) {
  // Runoff apron, then asphalt, then centre dashes, then kerbs on corners.
  strokeCentreline(ctx, TRACK_HALF + 16, '#c9b18a');
  strokeCentreline(ctx, TRACK_HALF + 2, '#3a3a40');
  ctx.strokeStyle = '#f4f4f4';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  strokeCentreline(ctx, 0, '#f4f4f4');
  ctx.setLineDash([]);
  drawKerbs(ctx);
}

function strokeCentreline(ctx, halfWidth, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = halfWidth * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(POINTS[0].x, POINTS[0].y);
  for (let i = 1; i <= POINT_COUNT; i++) {
    const p = POINTS[i % POINT_COUNT];
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawKerbs(ctx) {
  for (let i = 0; i < POINT_COUNT; i += 2) {
    if (cornerAhead(i, 6) < 0.045) continue;
    const p = POINTS[i];
    const turn = Math.sign(POINTS[i].curve || 1) || 1;
    const nx = -Math.sin(p.angle) * turn, ny = Math.cos(p.angle) * turn;
    ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#d23b2e' : '#f4f4f4';
    ctx.fillRect(p.x + nx * (TRACK_HALF - 2) - 5, p.y + ny * (TRACK_HALF - 2) - 5, 10, 10);
  }
}

function drawStartLine(ctx) {
  const p = POINTS[START_INDEX];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(p.x + nx * (r * 12) + dx * (c * 12 - 48), p.y + ny * (r * 12) + dy * (c * 12 - 48), 12, 12);
    }
  }
}

function drawScenery(ctx) {
  for (const t of SCENERY.trees) {
    // Keep trees off the asphalt: skip any that landed on the road.
    let onRoad = false;
    for (let i = 0; i < POINT_COUNT; i += 12) {
      const dx = POINTS[i].x - t.x, dy = POINTS[i].y - t.y;
      if (dx * dx + dy * dy < (TRACK_HALF + 34) * (TRACK_HALF + 34)) { onRoad = true; break; }
    }
    if (onRoad) continue;
    ctx.fillStyle = t.shade > 0.5 ? '#2c6b2a' : '#357a33';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e4d1d';
    ctx.beginPath(); ctx.arc(t.x - 4, t.y - 4, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  // Grandstand beside the start straight, facing the finish line: set back
  // from the road on the infield normal so it never sits on the asphalt.
  const p = POINTS[(START_INDEX + 12) % POINT_COUNT];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  ctx.save();
  ctx.translate(p.x + nx * 175, p.y + ny * 175);
  ctx.rotate(p.angle);
  ctx.fillStyle = '#274b73';
  ctx.fillRect(-90, -34, 180, 68);
  ctx.fillStyle = '#e8e2d2';
  for (let r = 0; r < 3; r++) ctx.fillRect(-84, -28 + r * 20, 168, 10);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER COAST', 0, 46);
  ctx.restore();
}

function drawSmoke(ctx, pt) {
  ctx.globalAlpha = Math.max(0, pt.life) * 0.45;
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1.6 - pt.life), 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (car.scrape > 0.05) {
    ctx.fillStyle = `rgba(255, 220, 80, ${car.scrape * 0.8})`;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    car.scrape = Math.max(0, car.scrape - 0.03);
  }
  // Shadow, body, nose, cockpit, wing, number — a silhouette per driver.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH);
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(CAR_LENGTH / 2 - 12, -CAR_WIDTH / 2 + 2, 10, CAR_WIDTH - 4);
  ctx.fillStyle = '#20242c';
  roundRect(ctx, -6, -7, 14, 14, 4);
  ctx.fill();
  ctx.fillStyle = car.color;
  ctx.fillRect(-CAR_LENGTH / 2 - 4, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.isPlayer ? '1' : String(car.skill.toFixed(2)).slice(2), -14, 0);
  // Drift reads as a yawed body: rotate the nose a touch against travel.
  ctx.restore();
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(car.x, car.y, 26 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- HUD ------------------------------------------------------------------
export function drawHud(ctx, race, view) {
  const player = race.cars[0];
  const pos = playerPosition(race);
  ctx.save();
  // Top bar: lap, speed, position, time — big enough to read at a glance.
  ctx.fillStyle = 'rgba(12,16,22,0.82)';
  roundRect(ctx, 16, 14, view.w - 32, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('LAP', 34, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 34, 58);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('SPEED', 210, 34);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${speedKmh(player)}`, 210, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('km/h', 290, 60);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('POSITION', 420, 34);
  ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${pos} / ${race.cars.length}`, 420, 58);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('TIME', 570, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(formatTime(race.raceTime), 570, 58);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('EMBER COAST GP  •  3 LAPS', view.w - 34, 46);
  ctx.textAlign = 'left';

  if (player.offTrack && race.phase === 'racing') {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING DOWN', view.w / 2, 108);
    ctx.textAlign = 'left';
  }
  drawMinimap(ctx, race, view);
  drawStandingsPanel(ctx, race, view);
  if (race.phase === 'countdown') {
    const n = countdownNumber(race);
    ctx.fillStyle = 'rgba(12,16,22,0.32)';
    ctx.fillRect(0, 0, view.w, view.h);
    // The number sits high so it never hides the grid of cars below it.
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 150px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(n), view.w / 2, view.h * 0.30 + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('EMBER COAST GRAND PRIX', view.w / 2, view.h * 0.30 - 130);
    ctx.font = '20px sans-serif';
    ctx.fillText('Hold UP to accelerate  •  LEFT / RIGHT to steer  •  DOWN to brake', view.w / 2, view.h * 0.82);
    ctx.textAlign = 'left';
  }
  if (race.phase === 'racing' && race.message === 'GO!') {
    ctx.fillStyle = '#7dff6a';
    ctx.font = 'bold 90px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', view.w / 2, view.h / 2 - 60);
    ctx.textAlign = 'left';
  }
  if (race.phase === 'finished') {
    ctx.fillStyle = 'rgba(12,16,22,0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏁  ' + race.message, view.w / 2, view.h / 2 - 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Your time: ${formatTime(player.finishTime ?? race.raceTime)}   •   Press R to race again`, view.w / 2, view.h / 2 + 30);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawMinimap(ctx, race, view) {
  const size = 190, pad = 16;
  const x0 = view.w - size - pad, y0 = view.h - size - pad;
  const sx = size / (BOUNDS.maxX - BOUNDS.minX), sy = size / (BOUNDS.maxY - BOUNDS.minY);
  const s = Math.min(sx, sy);
  ctx.fillStyle = 'rgba(12,16,22,0.75)';
  roundRect(ctx, x0 - 8, y0 - 8, size + 16, size + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  POINTS.forEach((p, i) => {
    const x = x0 + (p.x - BOUNDS.minX) * s, y = y0 + (p.y - BOUNDS.minY) * s;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x0 + (car.x - BOUNDS.minX) * s, y0 + (car.y - BOUNDS.minY) * s, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawStandingsPanel(ctx, race, view) {
  const x = 16, y = 96, w = 172;
  ctx.fillStyle = 'rgba(12,16,22,0.72)';
  roundRect(ctx, x, y, w, 30 + race.standings.length * 24, 10);
  ctx.fill();
  ctx.fillStyle = '#9fb4c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('STANDINGS', x + 12, y + 20);
  race.standings.forEach((car, i) => {
    const rowY = y + 30 + i * 24;
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 12, rowY - 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.fillText(`${i + 1}. ${car.name}`, x + 30, rowY + 4);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `Lap ${car.lap}`, x + w - 12, rowY + 4);
    ctx.textAlign = 'left';
  });
}
