// input.js — keyboard and mouse input, one small object for the loop.
// Arrow keys and WASD both drive; R restarts; click starts from the title.
export function createInput() {
  const input = {
    up: false, down: false, left: false, right: false,
    demo: false, autoDrive: false, restart: false, clicked: false,
  };
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };
  window.addEventListener('keydown', (e) => {
    const name = keyMap[e.code];
    if (name) { input[name] = true; e.preventDefault(); }
    if (e.code === 'KeyR') input.restart = true;
    if (e.code === 'KeyD' && e.shiftKey) input.demo = !input.demo;
  });
  window.addEventListener('keyup', (e) => {
    const name = keyMap[e.code];
    if (name) input[name] = false;
  });
  window.addEventListener('mousedown', () => { input.clicked = true; });
  // Losing the window mid-corner must never leave the throttle stuck on.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
  return input;
}
