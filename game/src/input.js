// Keyboard input for the racer. Keys are tracked as a live set; the game
// reads intent (steer / throttle / brake / drift) from here every frame.
// Edge-triggered presses let a quick tap on Enter / R / M never fall
// between two frames and be lost.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this._canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const name = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!e.repeat) this.pressed.add(name);
      this.keys.add(name);
      if (e.key === ' ') this.keys.add('Space');
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.key === ' ') this.keys.delete('Space');
    };
    this._onBlur = () => { this.keys.clear(); };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // Consume a one-shot key press (menus, restart). Reads the
  // edge-triggered press set, so a tap between frames still counts.
  // Also accepts a key still held down, so holding Enter on the title
  // screen cannot leave the player stuck if the first tap was eaten.
  consume(...names) {
    for (const n of names) {
      if (this.pressed.has(n) || this.keys.has(n)) {
        this.pressed.delete(n);
        this.keys.delete(n);
        return true;
      }
    }
    return false;
  }

  // Called once per frame after the game has read its input: presses that
  // nobody consumed this frame are dropped, so they never fire twice.
  endFrame() {
    this.pressed.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
