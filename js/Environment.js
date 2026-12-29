import { CONFIG } from './config.js';

export class Environment {
  constructor() {
    this.width = CONFIG.logicalWidth;
    this.height = CONFIG.logicalHeight;

    // Inner gameplay field bounds inside the substation bulkhead frame
    this.bounds = {
      x: 72,
      y: 56,
      width: this.width - 144,
      height: this.height - 112,
    };

    // Recessed relay trenches carrying power across the substation floor
    this.trenches = [
      { x: 72, y: 184, w: this.width - 144, h: 28, orientation: 'h' },
      { x: 72, y: 508, w: this.width - 144, h: 28, orientation: 'h' },
      { x: 280, y: 56, w: 28, h: this.height - 112, orientation: 'v' },
      { x: 972, y: 56, w: 28, h: this.height - 112, orientation: 'v' },
    ];

    // Elevated mounting platforms for emitters, mirrors, and receptors
    this.platforms = [
      { id: 'emitter-west', x: 112, y: 276, w: 132, h: 168, label: 'EMU-W' },
      { id: 'relay-north', x: 540, y: 84, w: 200, h: 78, label: 'RLY-N' },
      { id: 'core-center', x: 472, y: 248, w: 336, h: 224, label: 'CORE-A' },
      { id: 'relay-south', x: 540, y: 558, w: 200, h: 78, label: 'RLY-S' },
      { id: 'receptor-east', x: 1036, y: 276, w: 132, h: 168, label: 'RCP-E' },
    ];

    // Structural bulkhead pillars along the boundary
    this.pillars = [
      { x: 40, y: 24, w: 32, h: 32 },
      { x: this.width - 72, y: 24, w: 32, h: 32 },
      { x: 40, y: this.height - 56, w: 32, h: 32 },
      { x: this.width - 72, y: this.height - 56, w: 32, h: 32 },
    ];

    this.time = 0;
  }

  update(dt) {
    this.time += dt;
  }

  /**
   * Draw the full substation environment layer.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    this._drawDeckBase(ctx);
    this._drawPlayfieldGrid(ctx);
    this._drawTrenches(ctx);
    this._drawPlatforms(ctx);
    this._drawBoundaries(ctx);
    ctx.restore();
  }

  _drawDeckBase(ctx) {
    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      60,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.65
    );
    grad.addColorStop(0, '#0c1524');
    grad.addColorStop(0.6, '#080e19');
    grad.addColorStop(1, '#04070d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Outer substation apron panel
    const { x, y, width, height } = this.bounds;
    ctx.fillStyle = '#0a1220';
    ctx.fillRect(x, y, width, height);
  }

  _drawPlayfieldGrid(ctx) {
    const { x, y, width, height } = this.bounds;
    const step = CONFIG.gridSize;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();

    ctx.lineWidth = 1;
    for (let gx = x; gx <= x + width; gx += step) {
      const major = (gx - x) % (step * 4) === 0;
      ctx.strokeStyle = major ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
      ctx.beginPath();
      ctx.moveTo(gx + 0.5, y);
      ctx.lineTo(gx + 0.5, y + height);
      ctx.stroke();
    }

    for (let gy = y; gy <= y + height; gy += step) {
      const major = (gy - y) % (step * 4) === 0;
      ctx.strokeStyle = major ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
      ctx.beginPath();
      ctx.moveTo(x, gy + 0.5);
      ctx.lineTo(x + width, gy + 0.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawTrenches(ctx) {
    const pulseOffset = (this.time * 48) % 64;

    for (const t of this.trenches) {
      // Recessed trench channel
      ctx.fillStyle = '#03060c';
      ctx.fillRect(t.x, t.y, t.w, t.h);

      // Inner bevel shadow
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);

      // Animated conduit pulse line down the trench center
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 46]);
      ctx.lineDashOffset = -pulseOffset;
      ctx.beginPath();
      if (t.orientation === 'h') {
        const cy = t.y + t.h * 0.5;
        ctx.moveTo(t.x, cy);
        ctx.lineTo(t.x + t.w, cy);
      } else {
        const cx = t.x + t.w * 0.5;
        ctx.moveTo(cx, t.y);
        ctx.lineTo(cx, t.y + t.h);
      }
      ctx.stroke();
      ctx.restore();

      // Cross-grate slats along trench
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      if (t.orientation === 'h') {
        for (let gx = t.x + 12; gx < t.x + t.w - 8; gx += 24) {
          ctx.fillRect(gx, t.y + 4, 4, t.h - 8);
        }
      } else {
        for (let gy = t.y + 12; gy < t.y + t.h - 8; gy += 24) {
          ctx.fillRect(t.x + 4, gy, t.w - 8, 4);
        }
      }
    }
  }

  _drawPlatforms(ctx) {
    for (const p of this.platforms) {
      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(p.x + 6, p.y + 6, p.w, p.h);

      // Elevated deck plate
      const plateGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      plateGrad.addColorStop(0, '#162235');
      plateGrad.addColorStop(1, '#0e1726');
      ctx.fillStyle = plateGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Top highlight border
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

      // Inner recessed frame
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);

      // Corner mounting bolts
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      const inset = 12;
      const corners = [
        [p.x + inset, p.y + inset],
        [p.x + p.w - inset, p.y + inset],
        [p.x + inset, p.y + p.h - inset],
        [p.x + p.w - inset, p.y + p.h - inset],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Platform stencil label
      ctx.fillStyle = 'rgba(143, 163, 194, 0.55)';
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(p.label, p.x + 18, p.y + 13);
    }
  }

  _drawBoundaries(ctx) {
    const { x, y, width, height } = this.bounds;

    // Hazard-striped perimeter rail along the top and bottom edges
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(x + 20, y - 10);
    ctx.lineTo(x + width - 20, y - 10);
    ctx.moveTo(x + 20, y + height + 10);
    ctx.lineTo(x + width - 20, y + height + 10);
    ctx.stroke();
    ctx.restore();

    // Primary boundary frame
    ctx.strokeStyle = CONFIG.colors.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);

    // Corner bulkhead pillars
    for (const pillar of this.pillars) {
      ctx.fillStyle = '#182438';
      ctx.fillRect(pillar.x, pillar.y, pillar.w, pillar.h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pillar.x + 0.5, pillar.y + 0.5, pillar.w - 1, pillar.h - 1);

      // Pulsing corner status LED
      const glow = 0.55 + Math.sin(this.time * 3) * 0.35;
      ctx.fillStyle = `rgba(56, 189, 248, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(pillar.x + pillar.w * 0.5, pillar.y + pillar.h * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Perimeter sector markers
    ctx.fillStyle = 'rgba(143, 163, 194, 0.5)';
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUBSTATION DECK 01 · NORTH BOUNDARY', this.width * 0.5, 28);
    ctx.fillText('CONDUIT PLAYFIELD · 1136 × 608', this.width * 0.5, this.height - 28);
  }
}
