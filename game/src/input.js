// Input: keyboard + mouse unified into press/release edges and held state.
// The game polls `held` each frame and drains `pressed` edges once per frame.

export function createInput(canvas, view) {
  const input = {
    held: new Set(),       // normalized names currently down: 'action','left','right'
    pressed: [],           // edge events since last frame: names or 'key:1' etc.
    click: null,           // {x, y} in canvas coords, consumed by the game
    counter: 0,            // -1/0/+1 fresh A/D press this frame (fight counters)
  };

  const KEYMAP = {
    Space: 'action', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (view.width / rect.width),
      y: (event.clientY - rect.top) * (view.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    const name = KEYMAP[event.code];
    if (name) {
      input.held.add(name);
      input.pressed.push(name);
      if (name === 'left') input.counter = -1;
      if (name === 'right') input.counter = 1;
    } else {
      input.pressed.push(`key:${event.code}`);
    }
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name) {
      input.held.delete(name);
      input.pressed.push(`release:${name}`);
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.held.add('action');
    input.pressed.push('action');
    input.click = toCanvas(event);
  });
  window.addEventListener('pointerup', () => {
    if (input.held.delete('action')) input.pressed.push('release:action');
  });

  input.endFrame = () => {
    input.pressed.length = 0;
    input.click = null;
    input.counter = 0;
  };
  input.wasPressed = (name) => input.pressed.includes(name);
  input.wasReleased = (name) => input.pressed.includes(`release:${name}`);
  input.keyPressed = (code) => input.pressed.includes(`key:${code}`);
  return input;
}
