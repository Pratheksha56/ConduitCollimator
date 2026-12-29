import { CONFIG } from './config.js';

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.logicalWidth = CONFIG.logicalWidth;
    this.logicalHeight = CONFIG.logicalHeight;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.max(1, window.devicePixelRatio || 1);

    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));

    const scaleX = rect.width / this.logicalWidth;
    const scaleY = rect.height / this.logicalHeight;
    this.scale = Math.min(scaleX, scaleY);

    this.offsetX = (rect.width - this.logicalWidth * this.scale) * 0.5;
    this.offsetY = (rect.height - this.logicalHeight * this.scale) * 0.5;
  }

  clientToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this.offsetX) / this.scale;
    const y = (clientY - rect.top - this.offsetY) / this.scale;
    return { x, y };
  }

  beginFrame() {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = CONFIG.colors.background;
    ctx.fillRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Clip to logical playfield
    ctx.beginPath();
    ctx.rect(0, 0, this.logicalWidth, this.logicalHeight);
    ctx.clip();
  }

  endFrame() {
    this.ctx.restore();
  }

  drawGrid() {
    const { ctx, logicalWidth, logicalHeight } = this;
    const step = CONFIG.gridSize;
    const majorEvery = 4;

    ctx.lineWidth = 1;

    for (let x = 0, i = 0; x <= logicalWidth; x += step, i += 1) {
      ctx.strokeStyle = i % majorEvery === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, logicalHeight);
      ctx.stroke();
    }

    for (let y = 0, j = 0; y <= logicalHeight; y += step, j += 1) {
      ctx.strokeStyle = j % majorEvery === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(logicalWidth, y + 0.5);
      ctx.stroke();
    }

    ctx.strokeStyle = CONFIG.colors.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, logicalWidth - 2, logicalHeight - 2);
  }

  drawEnvironment(environment) {
    environment.render(this.ctx);
  }

  drawEntities(entities) {
    for (const entity of entities) {
      if (entity.visible) {
        entity.render(this.ctx);
      }
    }
  }

  drawDebugReticle(pointer) {
    if (!CONFIG.debug || !pointer.inside) return;
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = CONFIG.colors.beam;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
