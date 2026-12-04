// STARFARER: The Long Dark — keyboard and mouse input.
// Tracks held keys, edge-triggered presses, and mouse position/clicks in
// canvas coordinates. The game reads this once per frame.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.down = true;
      this.mouse.clicked = true;
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  held(code) { return this.keys.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  // True if any of the given codes was pressed this frame.
  anyPressed(codes) { return codes.some((c) => this.pressed.has(c)); }
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }
  // Called at the end of each frame: edge triggers last one frame.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
