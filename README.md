# Ember Coast Grand Prix

![Bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![Rank](https://make.fun/badge/best-racing-game-20261202-2000/rwei28883-beep/racing-game-20261202/rank.svg)
![Reward](https://make.fun/badge/best-racing-game-20261202-2000/rwei28883-beep/racing-game-20261202/reward.svg)

An original top-down 2D racing game, built for the [Make the best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

## The game

Five cars, three laps around the Ember Coast circuit — a closed loop with a
long start straight, a hairpin, fast esses and a tight right-hander where
braking early is the difference between first and fourth. Four AI rivals
(Mara, Kito, Sable and Rook) each drive their own line at their own pace,
brake for the corners ahead, and stay close for the whole race thanks to a
gentle rubber band. Off the asphalt you slow down; steer hard at speed and
the car drifts, smoking its tyres; bump a rival and you both lose speed.

- **Countdown start** — 3, 2, 1, GO! from a five-car grid on the finish straight
- **HUD** — lap counter (x / 3), speed in km/h, live position, race time,
  standings panel and a minimap
- **Finish that means something** — laps only count after clearing three
  gates around the loop, so cutting the infield never fakes a lap; the
  chequered start/finish line decides the winner. The winner's banner and
  your final time show on the results screen.
- **Controls** — ↑ / W accelerate, ← → / A D steer, ↓ / S brake, R restart;
  mouse click also starts. Fully offline, no network requests.

## Play it

Open `game/index.html` in desktop Chrome — no build step, no server needed
(serve `game/` from any static server and it works the same).

Screenshot scenes (real renders of the game, chosen by URL parameter;
`&still=1` freezes the field at the preset pose for a clean still):

- `game/index.html` — the countdown grid
- `game/index.html?scene=race&lap=2&demo=1&still=1` — mid-race, lap 2, the field
  bunched at the hairpin
- `game/index.html?scene=finish&demo=1&still=1` — the player crossing the line on lap 3

## Files

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/main.js` | Game loop, camera, screenshot scenes |
| `game/track.js` | Circuit spline, kerbs, grid slots, lap geometry |
| `game/car.js` | Car physics, drift, AI drivers, collisions |
| `game/race.js` | Countdown, laps, gates, standings, finish |
| `game/render.js` | Track, cars, scenery, HUD, minimap |
| `game/input.js` | Keyboard and mouse input |
| `main.ts` | Hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## License

MIT — see [LICENSE](LICENSE).
