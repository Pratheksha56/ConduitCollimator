import { CONFIG } from './config.js';
import { Entity } from './Entity.js';
import { PlasmaBeam } from './PlasmaBeam.js';

export class Collimator extends Entity {
  /**
   * @param {number} x - Center X position.
   * @param {number} y - Center Y position.
   */
  constructor(x, y) {
    super(x, y);
    this.radius = 26;
    this.angle = 0; // Radians (0 = right)
    this.targetAngle = 0;

    this.beamWidth = 24;
    this.minBeamWidth = 8;
    this.maxBeamWidth = 64;
    this.beamLength = 900;

    this.isDragging = false;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.time = 0;
    this.beam = new PlasmaBeam({ rayCount: 7, maxLength: this.beamLength });
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.targetAngle = 0;
    this.beamWidth = 24;
    this.isDragging = false;
    this.beam.release();
  }

  setPosition(x, y, bounds) {
    if (bounds) {
      const margin = this.radius + 8;
      this.x = Math.max(bounds.x + margin, Math.min(bounds.x + bounds.width - margin, x));
      this.y = Math.max(bounds.y + margin, Math.min(bounds.y + bounds.height - margin, y));
    } else {
      this.x = x;
      this.y = y;
    }
  }

  adjustBeamWidth(delta) {
    this.beamWidth = Math.max(
      this.minBeamWidth,
      Math.min(this.maxBeamWidth, Math.round(this.beamWidth + delta))
    );
  }

  aimAt(targetX, targetY) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    if (Math.hypot(dx, dy) > 8) {
      this.targetAngle = Math.atan2(dy, dx);
    }
  }

  containsPoint(px, py) {
    return Math.hypot(px - this.x, py - this.y) <= this.radius + 8;
  }

  handlePointerDown(pointer) {
    if (this.containsPoint(pointer.x, pointer.y)) {
      this.isDragging = true;
      this.dragOffsetX = this.x - pointer.x;
      this.dragOffsetY = this.y - pointer.y;
      return true;
    }
    this.aimAt(pointer.x, pointer.y);
    this.beam.activate();
    return false;
  }

  handlePointerMove(pointer, bounds) {
    if (this.isDragging) {
      this.setPosition(pointer.x + this.dragOffsetX, pointer.y + this.dragOffsetY, bounds);
      return;
    }
    if (pointer.inside) {
      this.aimAt(pointer.x, pointer.y);
    }
  }

  handlePointerUp() {
    this.isDragging = false;
    this.beam.release();
  }

  update(dt, input, bounds, obstacles = []) {
    if (!this.active) return;
    this.time += dt;

    if (input) {
      // Fine rotation with Q / E
      const rotSpeed = 2.0;
      if (input.isKeyDown('KeyQ')) this.targetAngle -= rotSpeed * dt;
      if (input.isKeyDown('KeyE')) this.targetAngle += rotSpeed * dt;

      // Beam width adjustment with [ / ]
      const widthSpeed = 48;
      if (input.isKeyDown('BracketLeft')) this.adjustBeamWidth(-widthSpeed * dt);
      if (input.isKeyDown('BracketRight')) this.adjustBeamWidth(widthSpeed * dt);

      // Keyboard beam activation with F key (in addition to holding mouse button)
      if (input.isKeyDown('KeyF')) {
        this.beam.activate();
      } else if (!input.pointer.down || this.isDragging) {
        this.beam.release();
      }
    }

    // Smooth angular interpolation
    let diff = this.targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += diff * Math.min(1, dt * 16);

    if (bounds) {
      this.setPosition(this.x, this.y, bounds);
    }

    // Sync plasma beam alignment & update particle rays
    this.beam.sync(this.x, this.y, this.angle, this.beamWidth, this.radius + 6, bounds, obstacles);
    this.beam.update(dt);
  }

  render(ctx, bounds, obstacles = []) {
    ctx.save();
    this.beam.sync(this.x, this.y, this.angle, this.beamWidth, this.radius + 6, bounds, obstacles);
    this.beam.render(ctx);
    this._drawEmitter(ctx);
    this._drawReadout(ctx);
    ctx.restore();
  }

  _drawEmitter(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Fixed outer calibration ring
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 7, 0, Math.PI * 2);
    ctx.strokeStyle = this.isDragging ? '#fbbf24' : 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rotate turret assembly
    ctx.rotate(this.angle);

    // Twin collimator focusing rails
    const railSpread = Math.min(this.radius - 2, Math.max(8, this.beamWidth * 0.5 + 3));
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = CONFIG.colors.beam;
    ctx.lineWidth = 1.5;
    ctx.fillRect(4, -railSpread - 5, this.radius + 4, 6);
    ctx.strokeRect(4, -railSpread - 5, this.radius + 4, 6);
    ctx.fillRect(4, railSpread - 1, this.radius + 4, 6);
    ctx.strokeRect(4, railSpread - 1, this.radius + 4, 6);

    // Central emitter housing
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 3, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = this.isDragging ? '#fbbf24' : CONFIG.colors.beam;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glowing plasma core
    const coreRadius = 8 + Math.sin(this.time * 5) * 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();

    ctx.restore();
  }

  _drawReadout(ctx) {
    const deg = (((this.angle * 180) / Math.PI) % 360 + 360) % 360;
    const label = `${Math.round(deg)}° · ${Math.round(this.beamWidth)}px`;

    ctx.save();
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(226, 238, 252, 0.8)';
    ctx.fillText(label, this.x, this.y + this.radius + 13);
    ctx.restore();
  }
}
