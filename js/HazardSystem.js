export class HazardSystem {
  constructor() {
    this.surges = [];
    this.wind = {
      active: false,
      warning: false,
      dirX: 0,
      dirY: 0,
      force: 185,
      timer: 0,
      cycleDuration: 12,
      warningStart: 6.5,
      activeStart: 8.0,
      activeEnd: 11.2,
      streaks: [],
    };
    this.damageCooldown = 0;
    this.time = 0;
    this._seedWindStreaks();
  }

  _seedWindStreaks() {
    this.wind.streaks = [];
    for (let i = 0; i < 18; i += 1) {
      this.wind.streaks.push({
        x: Math.random() * 1280,
        y: 80 + Math.random() * 560,
        len: 40 + Math.random() * 80,
        speed: 420 + Math.random() * 260,
      });
    }
  }

  configureForLevel(levelId) {
    this.damageCooldown = 0;
    this.wind.timer = 0;
    this.wind.active = false;
    this.wind.warning = false;
    if (levelId === 3) {
      // Level 3: Southward wind gusts pushing player and lightweight tokens down
      this.wind.dirX = 0;
      this.wind.dirY = 1;
      this.wind.force = 210;
    } else if (levelId >= 5) {
      // Level 5+: Strong alternating gusts
      this.wind.dirX = 1;
      this.wind.dirY = 0.25;
      this.wind.force = 250;
      this.wind.cycleDuration = 9.5;
      this.wind.warningStart = 4.5;
      this.wind.activeStart = 5.8;
      this.wind.activeEnd = 9.0;
    } else {
      this.wind.dirX = levelId % 2 === 0 ? -1 : 1;
      this.wind.dirY = 0;
      this.wind.force = 185;
      this.wind.cycleDuration = 12;
      this.wind.warningStart = 6.5;
      this.wind.activeStart = 8.0;
      this.wind.activeEnd = 11.2;
    }

    this.surges = [
      {
        x: 340,
        y: 170,
        w: 110,
        h: 72,
        cycle: 6.5,
        timer: 0,
        warningStart: 3.4,
        activeStart: 4.8,
        activeEnd: 6.1,
        state: 'idle',
      },
    ];

    if (levelId >= 2) {
      // Alternating surge pattern across the lower and central lanes
      this.surges.push(
        {
          x: 520,
          y: 440,
          w: 130,
          h: 76,
          cycle: 6.5,
          timer: 2.2,
          warningStart: 3.4,
          activeStart: 4.8,
          activeEnd: 6.1,
          state: 'idle',
        },
        {
          x: 520,
          y: 220,
          w: 130,
          h: 76,
          cycle: 6.5,
          timer: 4.3,
          warningStart: 3.4,
          activeStart: 4.8,
          activeEnd: 6.1,
          state: 'idle',
        }
      );
    }

    if (levelId >= 4) {
      this.surges.push({
        x: 920,
        y: 230,
        w: 100,
        h: 84,
        cycle: 5.8,
        timer: 1.2,
        warningStart: 3.0,
        activeStart: 4.2,
        activeEnd: 5.4,
        state: 'idle',
      });
    }
  }

  /**
   * Update surges, wind gusts, and apply hazard detection/effects to the player.
   * @param {number} dt
   * @param {import('./PlayerVehicle.js').PlayerVehicle} player
   * @returns {number} Energy lost this frame.
   */
  update(dt, player) {
    this.time += dt;
    if (this.damageCooldown > 0) {
      this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    }

    let energyLost = 0;

    // Update electrical voltage surges
    for (const s of this.surges) {
      s.timer = (s.timer + dt) % s.cycle;
      if (s.timer >= s.activeStart && s.timer < s.activeEnd) {
        s.state = 'active';
      } else if (s.timer >= s.warningStart && s.timer < s.activeStart) {
        s.state = 'warning';
      } else {
        s.state = 'idle';
      }

      if (s.state === 'active' && player && this.damageCooldown <= 0) {
        if (player.collidesWithRect(s)) {
          energyLost += 15;
          player.hitFlash = 1;
          this.damageCooldown = 0.6;
        }
      }
    }

    // Update wind gust cycle
    const w = this.wind;
    w.timer = (w.timer + dt) % w.cycleDuration;
    w.warning = w.timer >= w.warningStart && w.timer < w.activeStart;
    w.active = w.timer >= w.activeStart && w.timer < w.activeEnd;

    if (w.active) {
      if (player) {
        player.vx += w.dirX * w.force * dt;
        player.vy += w.dirY * w.force * dt;
      }
      for (const st of w.streaks) {
        st.x += w.dirX * st.speed * dt;
        st.y += w.dirY * st.speed * dt;
        if (w.dirX > 0 && st.x > 1280) st.x = -st.len;
        if (w.dirX < 0 && st.x + st.len < 0) st.x = 1280;
        if (w.dirY > 0 && st.y > 720) st.y = -st.len;
      }
    }

    return energyLost;
  }

  render(ctx) {
    ctx.save();
    this._drawSurges(ctx);
    this._drawWind(ctx);
    ctx.restore();
  }

  _drawSurges(ctx) {
    for (const s of this.surges) {
      if (s.state === 'idle') {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.setLineDash([]);
        continue;
      }

      if (s.state === 'warning') {
        const blink = 0.35 + Math.abs(Math.sin(this.time * 12)) * 0.45;
        ctx.fillStyle = `rgba(251, 191, 36, ${(blink * 0.24).toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = `rgba(251, 191, 36, ${blink.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(s.x, s.y, s.w, s.h);
        ctx.setLineDash([]);

        ctx.fillStyle = `rgba(251, 191, 36, ${blink.toFixed(2)})`;
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SURGE WARNING', s.x + s.w * 0.5, s.y + s.h * 0.5);
        continue;
      }

      // Active voltage surge
      ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(s.x, s.y, s.w, s.h);

      // Crackling electric arc lines
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const segs = 6;
      ctx.moveTo(s.x + 8, s.y + s.h * 0.5);
      for (let i = 1; i < segs; i += 1) {
        const px = s.x + 8 + ((s.w - 16) * i) / segs;
        const py = s.y + s.h * 0.5 + (Math.random() - 0.5) * (s.h * 0.55);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(s.x + s.w - 8, s.y + s.h * 0.5);
      ctx.stroke();

      ctx.fillStyle = '#fecaca';
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('HIGH VOLTAGE', s.x + s.w * 0.5, s.y + 6);
    }
  }

  _drawWind(ctx) {
    const w = this.wind;
    if (!w.warning && !w.active) return;

    const isSouth = w.dirY > 0;
    const arrow = isSouth ? 'VVV' : w.dirX > 0 ? '>>>' : '<<<';
    const label = isSouth ? 'SOUTHWARD WIND' : 'WIND GUST';

    if (w.warning) {
      const blink = 0.45 + Math.abs(Math.sin(this.time * 10)) * 0.45;
      ctx.fillStyle = `rgba(148, 163, 184, ${(blink * 0.14).toFixed(2)})`;
      ctx.fillRect(72, 56, 1136, 608);
      ctx.fillStyle = `rgba(251, 191, 36, ${blink.toFixed(2)})`;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${label} INCOMING ${arrow}`, 640, 82);
      return;
    }

    // Active wind streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.6;
    for (const st of w.streaks) {
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + st.len * w.dirX, st.y + st.len * w.dirY);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${label} ACTIVE ${arrow}`, 640, 82);
  }
}
