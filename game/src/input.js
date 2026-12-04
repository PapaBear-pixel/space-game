// Starlight Cartographer — keyboard and mouse.
// One job: read the pilot. Arrow keys / WASD fly the ship, E or Space scans,
// Enter starts and restarts, P pauses, M mutes, and a mouse click sets a
// waypoint beacon on the chart. Pure state: main.js asks, this file answers.

export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    // A waypoint the pilot set by clicking the chart (world coordinates).
    waypoint: null,
  };
}

export function attachInput(input, canvas, onKey) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.keys.add(event.key.toLowerCase());
      if (onKey) onKey(event.key.toLowerCase());
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });
}

// Read the flight controls from the held keys.
export function readFlightControls(input) {
  const keys = input.keys;
  const turnLeft = keys.has('arrowleft') || keys.has('a');
  const turnRight = keys.has('arrowright') || keys.has('d');
  return {
    thrust: keys.has('arrowup') || keys.has('w'),
    brake: keys.has('arrowdown') || keys.has('s'),
    turn: (turnRight ? 1 : 0) - (turnLeft ? 1 : 0),
    scan: keys.has('e') || keys.has(' '),
  };
}

export function isKeyDown(input, key) {
  return input.keys.has(key.toLowerCase());
}

// Consume the click (a click is one event, not a held state) and return its
// canvas position in CSS pixels, or null when nothing was clicked.
export function takeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}
