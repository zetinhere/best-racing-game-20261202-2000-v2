// Sunset Coast Grand Prix — keyboard (and mouse click) input.

export function newInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
    // Edge-triggered actions, consumed by the game each frame.
    pressed: new Set(),
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ShiftLeft: 'nitro',
  ShiftRight: 'nitro',
};

export function attachInput(input, canvas) {
  const down = (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      input[action] = true;
      e.preventDefault();
    }
    if (['Enter', 'Space', 'KeyP', 'KeyR', 'KeyM'].includes(e.code)) {
      input.pressed.add(e.code);
      e.preventDefault();
    }
  };
  const up = (e) => {
    const action = KEYMAP[e.code];
    if (action) input[action] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = input.nitro = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.clicked = true;
    input.clickX = e.clientX;
    input.clickY = e.clientY;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// True once for the frame the key went down; the game clears it each tick.
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function clearPressed(input) {
  input.pressed.clear();
  input.clicked = false;
}
