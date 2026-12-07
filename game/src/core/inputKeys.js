// Keyboard and mouse input, gathered in one place: a key map the physics
// and the modes read as plain booleans, plus edge-triggered presses for
// one-shot actions (scan, land, chart) so a held key cannot fire twice.

export function createInput() {
  const held = {};
  const pressed = new Set();
  const codes = {
    thrust: ['KeyW', 'ArrowUp'],
    brake: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    up: ['KeyR'],
    down: ['KeyF'],
    action: ['Space'],
    scan: ['KeyE'],
    land: ['KeyF'],
    chart: ['Tab'],
    chartZoom: ['KeyZ'],
    station: ['KeyB'],
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!held[e.code]) pressed.add(e.code);
    held[e.code] = true;
  });
  window.addEventListener('keyup', (e) => {
    held[e.code] = false;
  });
  function isHeld(action) {
    return (codes[action] || []).some((c) => held[c]);
  }
  function wasPressed(action) {
    const hit = (codes[action] || []).some((c) => pressed.has(c));
    return hit;
  }
  function endFrame() {
    pressed.clear();
  }
  return { isHeld, wasPressed, endFrame, held };
}
