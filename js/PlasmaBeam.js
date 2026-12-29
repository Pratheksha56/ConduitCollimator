export class PlasmaBeam {
  /**
   * @param {object} [options]
   * @param {number} [options.rayCount=7]
   * @param {number} [options.maxLength=1200]
   */
  constructor(options = {}) {
    this.rayCount = options.rayCount ?? 7;
    this.maxLength = options.maxLength ?? 1200;

    this.originX = 0;
    this.originY = 0;
    this.angle = 0;
    this.width = 24;
    this.length = 0;
    this.endX = 0;
    this.endY = 0;

    this.isActive = false;
    this.intensity = 0; // Smooth 0..1 activation/release envelope
    this.time = 0;

    // Parallel particle rays traveling along the beam
    this.particles = [];
    this._seedParticles(28);
  }

  _seedParticles(count) {
    this.particles = [];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        t: Math.random(), // Normalized distance along beam (0..1)
        lane: (i % this.rayCount) / Math.max(1, this.rayCount - 1) - 0.5, // -0.5..0.5
        speed: 0.75 + Math.random() * 0.65,
        size: 1.5 + Math.random() * 2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  activate() {
    this.isActive = true;
  }

  release() {
    this.isActive = false;
  }

  /**
   * Align beam geometry with the collimator and clip to playfield bounds and obstacles.
   * @param {number} x - Emitter center X
   * @param {number} y - Emitter center Y
   * @param {number} angle - Beam direction in radians
   * @param {number} width - Beam width in px
   * @param {number} startOffset - Distance from emitter center to muzzle exit
   * @param {{ x: number, y: number, width: number, height: number }} [bounds]
   * @param {Array<import('./Obstacle.js').Obstacle>} [obstacles]
   */
  sync(x, y, angle, width, startOffset, bounds, obstacles = []) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.originX = x + cos * startOffset;
    this.originY = y + sin * startOffset;
    this.angle = angle;
    this.width = width;

    let maxT = this.maxLength;
    if (bounds) {
      if (cos > 0.0001) {
        maxT = Math.min(maxT, (bounds.x + bounds.width - this.originX) / cos);
      } else if (cos < -0.0001) {
        maxT = Math.min(maxT, (bounds.x - this.originX) / cos);
      }
      if (sin > 0.0001) {
        maxT = Math.min(maxT, (bounds.y + bounds.height - this.originY) / sin);
      } else if (sin < -0.0001) {
        maxT = Math.min(maxT, (bounds.y - this.originY) / sin);
      }
    }

    // Check ray intersections with solid conduit barriers / moving obstacles
    if (obstacles && obstacles.length > 0) {
      for (const obs of obstacles) {
        const hitT = obs.raycast(this.originX, this.originY, cos, sin, maxT);
        if (hitT !== null && hitT < maxT) {
          maxT = hitT;
        }
      }
    }

    this.length = Math.max(0, maxT);
    this.endX = this.originX + cos * this.length;
    this.endY = this.originY + sin * this.length;
  }

  update(dt) {
    this.time += dt;

    // Smooth activation / release ramp
    const target = this.isActive ? 1 : 0;
    const rate = this.isActive ? 12 : 7;
    this.intensity += (target - this.intensity) * Math.min(1, dt * rate);
    if (this.intensity < 0.01 && !this.isActive) {
      this.intensity = 0;
    }

    // Advance parallel particle rays along the beam
    if (this.intensity > 0.02 && this.length > 0) {
      for (const p of this.particles) {
        p.t += p.speed * dt * (0.9 + this.intensity * 0.6);
        if (p.t >= 1) {
          p.t -= 1;
        }
      }
    }
  }

  render(ctx) {
    if (this.length <= 0) return;

    const hw = this.width * 0.5;
    const activeAlpha = this.intensity;
    const pulse = 0.88 + Math.sin(this.time * 14) * 0.12;

    ctx.save();
    ctx.translate(this.originX, this.originY);
    ctx.rotate(this.angle);

    // Subtle aiming guide line when inactive
    if (activeAlpha < 0.98) {
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.22 * (1 - activeAlpha * 0.6)).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -(this.time * 40);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(this.length, 0);
      ctx.stroke();
      ctx.restore();
    }

    if (activeAlpha > 0.01) {
      // Outer plasma glow halo
      const haloGrad = ctx.createLinearGradient(0, -hw * 1.9, 0, hw * 1.9);
      haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      haloGrad.addColorStop(0.5, `rgba(56, 189, 248, ${(0.34 * activeAlpha * pulse).toFixed(2)})`);
      haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, -hw * 1.9, this.length, this.width * 1.9);

      // Main collimated plasma body
      const bodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
      bodyGrad.addColorStop(0, `rgba(14, 165, 233, ${(0.18 * activeAlpha).toFixed(2)})`);
      bodyGrad.addColorStop(0.5, `rgba(186, 230, 253, ${(0.92 * activeAlpha * pulse).toFixed(2)})`);
      bodyGrad.addColorStop(1, `rgba(14, 165, 233, ${(0.18 * activeAlpha).toFixed(2)})`);
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, -hw, this.length, this.width);

      // Parallel particle rays spanning beam width
      const raySpread = Math.max(4, this.width - 4);
      ctx.lineWidth = Math.max(1, this.width / (this.rayCount * 2.8));
      for (let i = 0; i < this.rayCount; i += 1) {
        const lane = this.rayCount === 1 ? 0 : i / (this.rayCount - 1) - 0.5;
        const ry = lane * raySpread;
        const edgeFade = 1 - Math.abs(lane) * 0.85;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(0.65 * edgeFade * activeAlpha).toFixed(2)})`;
        ctx.setLineDash([20, 26]);
        ctx.lineDashOffset = -(this.time * (190 + (i % 3) * 35));
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(this.length, ry);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Moving plasma particles along parallel lanes
      for (const p of this.particles) {
        const px = p.t * this.length;
        const py = p.lane * raySpread + Math.sin(this.time * 10 + p.phase) * 0.8;
        ctx.fillStyle = `rgba(240, 249, 255, ${(0.85 * activeAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(px, py, p.size * 2.4, p.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Muzzle activation flare at emitter exit
      const muzzleGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(14, hw * 1.4));
      muzzleGrad.addColorStop(0, `rgba(240, 249, 255, ${(0.95 * activeAlpha).toFixed(2)})`);
      muzzleGrad.addColorStop(0.5, `rgba(56, 189, 248, ${(0.5 * activeAlpha).toFixed(2)})`);
      muzzleGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = muzzleGrad;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(14, hw * 1.4), 0, Math.PI * 2);
      ctx.fill();

      // Wall impact bloom at beam end
      const impactRadius = Math.max(12, hw * 1.3) * pulse;
      const impactGrad = ctx.createRadialGradient(
        this.length,
        0,
        2,
        this.length,
        0,
        impactRadius
      );
      impactGrad.addColorStop(0, `rgba(240, 249, 255, ${(0.9 * activeAlpha).toFixed(2)})`);
      impactGrad.addColorStop(0.45, `rgba(56, 189, 248, ${(0.55 * activeAlpha).toFixed(2)})`);
      impactGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = impactGrad;
      ctx.beginPath();
      ctx.arc(this.length, 0, impactRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
