import { CONFIG } from './config.js';
import { Entity } from './Entity.js';

export class PlayerVehicle extends Entity {
  /**
   * @param {number} x - Starting center X position.
   * @param {number} y - Starting center Y position.
   */
  constructor(x, y) {
    super(x, y);
    this.width = 44;
    this.height = 36;
    this.speed = 320;
    this.acceleration = 2200;
    this.friction = 14;
    this.angle = 0; // Facing angle in radians (0 = right)
    this.hitFlash = 0;
    this.thrusterPhase = 0;
    this.bounds = {
      x: 72,
      y: 56,
      width: CONFIG.logicalWidth - 144,
      height: CONFIG.logicalHeight - 112,
    };
  }

  /**
   * Reset vehicle position and velocity.
   */
  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.hitFlash = 0;
  }

  /**
   * Return the axis-aligned bounding box for collision checks.
   */
  getAABB() {
    const hw = this.width * 0.5;
    const hh = this.height * 0.5;
    return {
      left: this.x - hw,
      right: this.x + hw,
      top: this.y - hh,
      bottom: this.y + hh,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Check AABB overlap against another rectangle { x, y, w, h }.
   */
  collidesWithRect(rect) {
    const a = this.getAABB();
    return (
      a.left < rect.x + rect.w &&
      a.right > rect.x &&
      a.top < rect.y + rect.h &&
      a.bottom > rect.y
    );
  }

  /**
   * Update movement, keyboard input, and collision detection.
   * @param {number} dt
   * @param {import('./InputManager.js').InputManager} [input]
   * @param {{ x: number, y: number, width: number, height: number }} [bounds]
   * @param {Array<{ x: number, y: number, w: number, h: number }>} [obstacles]
   */
  update(dt, input, bounds = this.bounds, obstacles = []) {
    if (!this.active) return;

    this.thrusterPhase += dt * 18;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
    }

    let dirX = 0;
    let dirY = 0;

    if (input) {
      if (input.isKeyDown('ArrowLeft') || input.isKeyDown('KeyA')) dirX -= 1;
      if (input.isKeyDown('ArrowRight') || input.isKeyDown('KeyD')) dirX += 1;
      if (input.isKeyDown('ArrowUp') || input.isKeyDown('KeyW')) dirY -= 1;
      if (input.isKeyDown('ArrowDown') || input.isKeyDown('KeyS')) dirY += 1;
    }

    // Normalize diagonal movement so speed stays consistent
    if (dirX !== 0 || dirY !== 0) {
      const len = Math.hypot(dirX, dirY);
      dirX /= len;
      dirY /= len;

      this.vx += dirX * this.acceleration * dt;
      this.vy += dirY * this.acceleration * dt;

      const currentSpeed = Math.hypot(this.vx, this.vy);
      if (currentSpeed > this.speed) {
        const scale = this.speed / currentSpeed;
        this.vx *= scale;
        this.vy *= scale;
      }

      // Smoothly rotate vehicle nose toward movement direction
      const targetAngle = Math.atan2(dirY, dirX);
      let diff = targetAngle - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 14);
    } else {
      // Apply damping when no movement keys are pressed
      const damp = Math.exp(-this.friction * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.abs(this.vx) < 1) this.vx = 0;
      if (Math.abs(this.vy) < 1) this.vy = 0;
    }

    // Move and resolve X-axis collisions
    this.x += this.vx * dt;
    this._resolveAxisCollisions(obstacles, 'x');

    // Move and resolve Y-axis collisions
    this.y += this.vy * dt;
    this._resolveAxisCollisions(obstacles, 'y');

    // Clamp to substation gameplay field boundaries
    this._resolveBoundaryCollision(bounds);
  }

  _resolveAxisCollisions(obstacles, axis) {
    if (!obstacles.length) return;
    const hw = this.width * 0.5;
    const hh = this.height * 0.5;

    for (const obs of obstacles) {
      if (!this.collidesWithRect(obs)) continue;
      if (axis === 'x') {
        if (this.vx > 0) this.x = obs.x - hw;
        else if (this.vx < 0) this.x = obs.x + obs.w + hw;
        this.vx = 0;
      } else {
        if (this.vy > 0) this.y = obs.y - hh;
        else if (this.vy < 0) this.y = obs.y + obs.h + hh;
        this.vy = 0;
      }
      this.hitFlash = 0.7;
    }
  }

  _resolveBoundaryCollision(bounds) {
    const hw = this.width * 0.5;
    const hh = this.height * 0.5;
    const minX = bounds.x + hw;
    const maxX = bounds.x + bounds.width - hw;
    const minY = bounds.y + hh;
    const maxY = bounds.y + bounds.height - hh;

    let hit = false;
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
      hit = true;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
      hit = true;
    }

    if (this.y < minY) {
      this.y = minY;
      this.vy = 0;
      hit = true;
    } else if (this.y > maxY) {
      this.y = maxY;
      this.vy = 0;
      hit = true;
    }

    if (hit) {
      this.hitFlash = 0.5;
    }
  }

  /**
   * Render the futuristic collimator vehicle.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / this.speed);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Subtle ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(-2, 4, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear thruster glow when moving
    if (speedRatio > 0.08) {
      const flameLen = (8 + Math.sin(this.thrusterPhase) * 4) * speedRatio;
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.45 + speedRatio * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-19, -7);
      ctx.lineTo(-19 - flameLen, -4);
      ctx.lineTo(-19, -1);
      ctx.moveTo(-19, 1);
      ctx.lineTo(-19 - flameLen, 4);
      ctx.lineTo(-19, 7);
      ctx.fill();
    }

    // Side tread / stabilizer pods
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-17, -15, 28, 6);
    ctx.strokeRect(-17, -15, 28, 6);
    ctx.fillRect(-17, 9, 28, 6);
    ctx.strokeRect(-17, 9, 28, 6);

    // Main armored chassis
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(10, -11);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-21, -6);
    ctx.lineTo(-21, 6);
    ctx.lineTo(-18, 11);
    ctx.lineTo(10, 11);
    ctx.closePath();
    ctx.fillStyle = '#16253b';
    ctx.fill();
    ctx.strokeStyle = this.hitFlash > 0 ? '#fbbf24' : CONFIG.colors.beam;
    ctx.lineWidth = this.hitFlash > 0 ? 2.4 : 1.8;
    ctx.stroke();

    // Central collimator core canopy
    ctx.beginPath();
    ctx.ellipse(2, 0, 8, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Forward emitter nose tip
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(17, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
