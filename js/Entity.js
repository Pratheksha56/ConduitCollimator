export class Entity {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.active = true;
    this.visible = true;
  }

  /**
   * Update entity simulation state.
   * @param {number} dt - Delta time in seconds.
   */
  update(dt) {
    if (!this.active) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  /**
   * Draw the entity using the canvas 2D context.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(_ctx) {
    // Override in subclasses
  }
}
