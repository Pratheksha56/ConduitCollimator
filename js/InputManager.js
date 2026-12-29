export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./Renderer.js').Renderer} renderer
   */
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false, inside: false };
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onWheel = this._handleWheel.bind(this);
    this._listeners = new Map();
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.canvas.removeEventListener('wheel', this._onWheel);
  }

  on(event, handler) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(handler);
  }

  off(event, handler) {
    this._listeners.get(event)?.delete(handler);
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  _emit(event, payload) {
    this._listeners.get(event)?.forEach((handler) => handler(payload));
  }

  _handleKeyDown(e) {
    const firstPress = !this.keys.has(e.code);
    this.keys.add(e.code);
    if (firstPress) {
      this._emit('keydown', e.code);
    }
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
    this._emit('keyup', e.code);
  }

  _updatePointer(e) {
    const pos = this.renderer.clientToLogical(e.clientX, e.clientY);
    this.pointer.x = pos.x;
    this.pointer.y = pos.y;
  }

  _handlePointerMove(e) {
    this.pointer.inside = true;
    this._updatePointer(e);
    this._emit('pointermove', { ...this.pointer });
  }

  _handlePointerDown(e) {
    this.pointer.inside = true;
    this.pointer.down = true;
    this._updatePointer(e);
    this._emit('pointerdown', { ...this.pointer });
  }

  _handlePointerUp(e) {
    this.pointer.down = false;
    this._updatePointer(e);
    this._emit('pointerup', { ...this.pointer });
  }

  _handlePointerLeave() {
    this.pointer.inside = false;
  }

  _handleWheel(e) {
    e.preventDefault();
    this._emit('wheel', { deltaY: e.deltaY, deltaX: e.deltaX });
  }
}
