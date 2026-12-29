import { CONFIG } from './config.js';
import { Entity } from './Entity.js';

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
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.targetAngle = 0;
    this.beamWidth = 24;
    this.isDragging = false;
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
  }

  update(dt, input, bounds) {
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
    }

    // Smooth angular interpolation
    let diff = this.targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += diff * Math.min(1, dt * 16);

    if (bounds) {
      this.setPosition(this.x, this.y, bounds);
    }
  }

  /**
   * Compute beam length clipped to the playfield bounds.
   */
  _getClippedBeamLength(bounds) {
    if (!bounds) return this.beamLength;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    let maxT = this.beamLength;

    if (cos > 0.0001) {
      maxT = Math.min(maxT, (bounds.x + bounds.width - this.x) / cos);
    } else if (cos < -0.0001) {
      maxT = Math.min(maxT, (bounds.x - this.x) / cos);
    }
    if (sin > 0.0001) {
      maxT = Math.min(maxT, (bounds.y + bounds.height - this.y) / sin);
    } else if (sin < -0.0001) {
      maxT = Math.min(maxT, (bounds.y - this.y) / sin);
    }

    return Math.max(0, maxT);
  }

  render(ctx, bounds) {
    ctx.save();
    this._drawBeam(ctx, bounds);
    this._drawEmitter(ctx);
    this._drawReadout(ctx);
    ctx.restore();
  }

  _drawBeam(ctx, bounds) {
    const startOffset = this.radius + 6;
    const length = Math.max(0, this._getClippedBeamLength(bounds) - startOffset);
    if (length <= 0) return;

    const pulse = 0.85 + Math.sin(this.time * 8) * 0.12;
    const hw = this.beamWidth * 0.5;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Outer plasma glow halo
    const haloGrad = ctx.createLinearGradient(0, -hw * 1.6, 0, hw * 1.6);
    haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    haloGrad.addColorStop(0.5, `rgba(56, 189, 248, ${(0.28 * pulse).toFixed(2)})`);
    haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(startOffset, -hw * 1.6, length, this.beamWidth * 1.6);

    // Main collimated plasma body
    const bodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
    bodyGrad.addColorStop(0, 'rgba(14, 165, 233, 0.18)');
    bodyGrad.addColorStop(0.5, `rgba(186, 230, 253, ${(0.88 * pulse).toFixed(2)})`);
    bodyGrad.addColorStop(1, 'rgba(14, 165, 233, 0.18)');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(startOffset, -hw, length, this.beamWidth);

    // Flowing energy centerline
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = Math.max(1.5, this.beamWidth * 0.12);
    ctx.setLineDash([22, 18]);
    ctx.lineDashOffset = -(this.time * 160);
    ctx.beginPath();
    ctx.moveTo(startOffset, 0);
    ctx.lineTo(startOffset + length, 0);
    ctx.stroke();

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
