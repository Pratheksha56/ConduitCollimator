import { Entity } from './Entity.js';

export const TokenType = Object.freeze({
  STANDARD: 'standard',
  LIGHTWEIGHT: 'lightweight',
  CRITICAL: 'critical',
});

const TOKEN_CONFIG = Object.freeze({
  [TokenType.STANDARD]: {
    radius: 13,
    value: 100,
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.35)',
    label: 'STD',
  },
  [TokenType.LIGHTWEIGHT]: {
    radius: 10,
    value: 50,
    color: '#34d399',
    glow: 'rgba(52, 211, 153, 0.35)',
    label: 'LGT',
  },
  [TokenType.CRITICAL]: {
    radius: 16,
    value: 250,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.42)',
    label: 'CRT',
  },
});

export class EnergyToken extends Entity {
  /**
   * @param {number} x
   * @param {number} y
   * @param {'standard' | 'lightweight' | 'critical'} [type='standard']
   */
  constructor(x, y, type = TokenType.STANDARD) {
    super(x, y);
    this.type = TOKEN_CONFIG[type] ? type : TokenType.STANDARD;
    const cfg = TOKEN_CONFIG[this.type];
    this.radius = cfg.radius;
    this.value = cfg.value;
    this.color = cfg.color;
    this.glow = cfg.glow;
    this.label = cfg.label;

    this.collected = false;
    this.lost = false;
    this.collectAnim = 0; // 0..1 pop fade after collection
    this.time = Math.random() * Math.PI * 2;
  }

  /**
   * Drift token when wind gusts are active (lightweight and critical tokens move more).
   * Returns true if the token fell off an unguarded ledge.
   */
  applyWind(dirX, dirY, force, dt, bounds) {
    if (this.collected || this.lost) return false;
    const mobility =
      this.type === TokenType.LIGHTWEIGHT
        ? 0.55
        : this.type === TokenType.CRITICAL
          ? 0.4
          : 0.15;
    this.x += dirX * force * mobility * dt;
    this.y += dirY * force * mobility * dt;

    if (bounds && this.y > bounds.y + bounds.height + this.radius) {
      this.lost = true;
      this.visible = false;
      return true;
    }
    return false;
  }

  /**
   * Check overlap with the player vehicle.
   * @param {import('./PlayerVehicle.js').PlayerVehicle} player
   * @returns {boolean} True on the frame the token is collected.
   */
  checkCollect(player) {
    if (this.collected || this.lost || !player) return false;
    const dist = Math.hypot(player.x - this.x, player.y - this.y);
    const pickupRadius = this.radius + Math.max(player.width, player.height) * 0.42;
    if (dist <= pickupRadius) {
      this.collected = true;
      this.collectAnim = 1;
      return true;
    }
    return false;
  }

  update(dt) {
    this.time += dt;
    if (this.collected && this.collectAnim > 0) {
      this.collectAnim = Math.max(0, this.collectAnim - dt * 3.2);
      if (this.collectAnim === 0) {
        this.visible = false;
      }
    }
  }

  render(ctx) {
    if (!this.visible) return;

    const bob = Math.sin(this.time * 3.2) * 3;
    const scale = this.collected ? 1 + (1 - this.collectAnim) * 0.9 : 1;
    const alpha = this.collected ? this.collectAnim : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y + bob);
    ctx.scale(scale, scale);

    // Outer ambient glow
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 7, 0, Math.PI * 2);
    ctx.fillStyle = this.glow;
    ctx.fill();

    if (this.type === TokenType.CRITICAL) {
      // Rotating outer brackets for critical tokens
      ctx.save();
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 2, -0.5, 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 2, Math.PI - 0.5, Math.PI + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Diamond / hexagonal core
    ctx.beginPath();
    ctx.moveTo(0, -this.radius);
    ctx.lineTo(this.radius, 0);
    ctx.lineTo(0, this.radius);
    ctx.lineTo(-this.radius, 0);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner glowing pip
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // Score value floating up during collection
    if (this.collected) {
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.color;
      ctx.fillText(`+${this.value}`, 0, -this.radius - 10 - (1 - this.collectAnim) * 18);
    }

    ctx.restore();
  }
}
