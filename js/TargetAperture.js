import { Entity } from './Entity.js';

export class TargetAperture extends Entity {
  /**
   * @param {number} x - Center X position.
   * @param {number} y - Center Y position.
   * @param {object} [options]
   * @param {number} [options.radius=28]
   * @param {number} [options.chargeRate=0.85]
   * @param {string} [options.label='AP-1']
   */
  constructor(x, y, options = {}) {
    super(x, y);
    this.radius = options.radius ?? 28;
    this.openingHalfHeight = options.openingHalfHeight ?? 20;
    this.chargeRate = options.chargeRate ?? 0.85;
    this.decayRate = options.decayRate ?? 0.35;
    this.label = options.label ?? 'AP-1';

    this.charge = 0; // 0..1
    this.isAligned = false;
    this.completed = false;
    this.time = 0;
    this.completionPulse = 0;
  }

  reset() {
    this.charge = 0;
    this.isAligned = false;
    this.completed = false;
    this.completionPulse = 0;
  }

  /**
   * Check whether any active PlasmaBeam hits this target aperture opening.
   * @param {import('./PlasmaBeam.js').PlasmaBeam | Array<import('./PlasmaBeam.js').PlasmaBeam>} beamOrBeams
   * @returns {boolean}
   */
  checkBeamAlignment(beamOrBeams) {
    if (!beamOrBeams) return false;
    const beams = Array.isArray(beamOrBeams) ? beamOrBeams : [beamOrBeams];
    for (const beam of beams) {
      if (!beam || !beam.isActive || beam.intensity < 0.35 || beam.length <= 0) {
        continue;
      }

      const dx = this.x - beam.originX;
      const dy = this.y - beam.originY;
      const cos = Math.cos(beam.angle);
      const sin = Math.sin(beam.angle);

      const along = dx * cos + dy * sin;
      if (along < 0 || along > beam.length + this.radius) {
        continue;
      }

      const perp = Math.abs(-dx * sin + dy * cos);
      const effectiveHalfWidth = this.openingHalfHeight + beam.width * 0.35;

      if (perp <= effectiveHalfWidth) {
        return true;
      }
    }
    return false;
  }

  /**
   * @param {number} dt
   * @param {import('./PlasmaBeam.js').PlasmaBeam} [beam]
   * @returns {boolean} True on the exact frame the target completes.
   */
  update(dt, beam) {
    if (!this.active) return false;
    this.time += dt;

    if (this.completionPulse > 0) {
      this.completionPulse = Math.max(0, this.completionPulse - dt * 1.4);
    }

    if (this.completed) {
      this.isAligned = this.checkBeamAlignment(beam);
      return false;
    }

    this.isAligned = this.checkBeamAlignment(beam);

    if (this.isAligned) {
      this.charge = Math.min(1, this.charge + this.chargeRate * dt);
      if (this.charge >= 1) {
        this.completed = true;
        this.completionPulse = 1;
        return true;
      }
    } else {
      this.charge = Math.max(0, this.charge - this.decayRate * dt);
    }

    return false;
  }

  /**
   * Render the target aperture, charge arc, and completion indicators.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Expanding activation pulse ring on completion
    if (this.completionPulse > 0) {
      const expand = (1 - this.completionPulse) * 42;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 8 + expand, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${this.completionPulse.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Outer ambient glow when receiving or completed
    if (this.completed || this.isAligned) {
      const glowColor = this.completed
        ? 'rgba(52, 211, 153, 0.25)'
        : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
      ctx.fillStyle = glowColor;
      ctx.fill();
    }

    // Receptor base housing
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    const ringColor = this.completed
      ? '#34d399'
      : this.isAligned
        ? '#38bdf8'
        : 'rgba(251, 191, 36, 0.65)';

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner aperture opening slot
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = this.completed
      ? 'rgba(52, 211, 153, 0.28)'
      : this.isAligned
        ? 'rgba(56, 189, 248, 0.28)'
        : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = this.completed
      ? '#6ee7b7'
      : this.isAligned
        ? '#7dd3fc'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Charge progress arc
    if (this.charge > 0) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * this.charge;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, startAngle, endAngle);
      ctx.strokeStyle = this.completed ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Center indicator: checkmark when completed, crosshair when idle/charging
    if (this.completed) {
      ctx.beginPath();
      ctx.moveTo(-8, 1);
      ctx.lineTo(-2, 7);
      ctx.lineTo(9, -6);
      ctx.strokeStyle = '#d1fae5';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.strokeStyle = this.isAligned ? '#e0f2fe' : 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Label & status readout below aperture
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = this.completed
      ? '#6ee7b7'
      : this.isAligned
        ? '#7dd3fc'
        : 'rgba(143, 163, 194, 0.85)';

    const statusText = this.completed
      ? `${this.label} · LOCKED`
      : this.isAligned
        ? `${this.label} · ${Math.round(this.charge * 100)}%`
        : this.label;

    ctx.fillText(statusText, 0, this.radius + 11);

    ctx.restore();
  }
}
