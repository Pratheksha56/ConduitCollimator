import { Entity } from './Entity.js';

export class Obstacle extends Entity {
  /**
   * @param {number} x - Top-left X
   * @param {number} y - Top-left Y
   * @param {number} w - Width
   * @param {number} h - Height
   * @param {object} [options]
   * @param {'barrier' | 'divider' | 'moving'} [options.kind='barrier']
   * @param {'x' | 'y'} [options.axis='y']
   * @param {number} [options.range=0] - Travel distance in each direction from origin
   * @param {number} [options.speed=1.2] - Oscillation speed (rad/s)
   * @param {number} [options.phase=0] - Initial oscillation phase
   */
  constructor(x, y, w, h, options = {}) {
    super(x, y);
    this.originX = x;
    this.originY = y;
    this.w = w;
    this.h = h;
    this.kind = options.kind ?? 'barrier';
    this.axis = options.axis ?? 'y';
    this.range = options.range ?? 0;
    this.speed = options.speed ?? 1.2;
    this.phase = options.phase ?? 0;
    this.time = 0;
  }

  getRect() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  /**
   * Slab-method ray vs AABB intersection.
   * Returns hit distance t >= 0 if hit within [0, maxT], otherwise null.
   */
  raycast(originX, originY, cos, sin, maxT) {
    let tMin = 0;
    let tMax = maxT;

    if (Math.abs(cos) < 1e-6) {
      if (originX < this.x || originX > this.x + this.w) return null;
    } else {
      const tx1 = (this.x - originX) / cos;
      const tx2 = (this.x + this.w - originX) / cos;
      tMin = Math.max(tMin, Math.min(tx1, tx2));
      tMax = Math.min(tMax, Math.max(tx1, tx2));
    }

    if (Math.abs(sin) < 1e-6) {
      if (originY < this.y || originY > this.y + this.h) return null;
    } else {
      const ty1 = (this.y - originY) / sin;
      const ty2 = (this.y + this.h - originY) / sin;
      tMin = Math.max(tMin, Math.min(ty1, ty2));
      tMax = Math.min(tMax, Math.max(ty1, ty2));
    }

    if (tMax >= Math.max(0, tMin) && tMin <= maxT) {
      return Math.max(0, tMin);
    }
    return null;
  }

  update(dt) {
    if (!this.active) return;
    this.time += dt;

    if (this.kind === 'moving' && this.range > 0) {
      const offset = Math.sin(this.time * this.speed + this.phase) * this.range;
      if (this.axis === 'x') {
        this.x = this.originX + offset;
      } else {
        this.y = this.originY + offset;
      }
    }
  }

  render(ctx) {
    ctx.save();

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(this.x + 4, this.y + 4, this.w, this.h);

    // Main bulkhead body
    const isMoving = this.kind === 'moving';
    const grad = ctx.createLinearGradient(this.x, this.y, this.x + this.w, this.y + this.h);
    if (isMoving) {
      grad.addColorStop(0, '#332419');
      grad.addColorStop(1, '#1e1610');
    } else if (this.kind === 'divider') {
      grad.addColorStop(0, '#1e2c42');
      grad.addColorStop(1, '#111a2b');
    } else {
      grad.addColorStop(0, '#243044');
      grad.addColorStop(1, '#141c2b');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(this.x, this.y, this.w, this.h);

    // Hazard stripe accent for moving obstacles
    if (isMoving) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.x, this.y, this.w, this.h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 6;
      for (let i = -this.h; i < this.w + this.h; i += 18) {
        ctx.beginPath();
        ctx.moveTo(this.x + i, this.y);
        ctx.lineTo(this.x + i - this.h, this.y + this.h);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Outer border
    ctx.strokeStyle = isMoving
      ? 'rgba(251, 191, 36, 0.8)'
      : this.kind === 'divider'
        ? 'rgba(125, 211, 252, 0.45)'
        : 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(this.x + 0.5, this.y + 0.5, this.w - 1, this.h - 1);

    // Subtle centerline indicator for moving gates
    if (isMoving) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.beginPath();
      ctx.arc(this.x + this.w * 0.5, this.y + this.h * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
