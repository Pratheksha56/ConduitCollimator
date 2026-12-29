import { CONFIG } from './config.js';
import { Entity } from './Entity.js';
import { InputManager } from './InputManager.js';
import { Renderer } from './Renderer.js';

export const GameState = Object.freeze({
  READY: 'READY',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
});

/**
 * Placeholder entity to verify the game loop and rendering pipeline in Phase 1.
 */
class TestBeacon extends Entity {
  constructor(x, y) {
    super(x, y);
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
  }

  render(ctx) {
    const pulse = 1 + Math.sin(this.time * 2.5) * 0.12;
    const radius = 28 * pulse;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Outer glow ring
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.strokeStyle = CONFIG.colors.beamGlow;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Core circle
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fill();
    ctx.strokeStyle = CONFIG.colors.beam;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Center crosshair
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.strokeStyle = CONFIG.colors.text;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas, this.renderer);
    this.entities = [];
    this.state = GameState.READY;

    this._rafId = null;
    this._lastTime = 0;
    this._fpsTimer = 0;
    this._frameCount = 0;
    this._fps = 0;

    this._stateEl = document.getElementById('stat-state');
    this._fpsEl = document.getElementById('stat-fps');

    this._onResize = () => this.renderer.resize();
    this._onLoop = (timestamp) => this._loop(timestamp);
    this._onKeyDown = (code) => {
      if (code === 'Space') {
        this.togglePause();
      }
    };
  }

  init() {
    this.renderer.resize();
    window.addEventListener('resize', this._onResize);
    this.input.attach();
    this.input.on('keydown', this._onKeyDown);

    // Add a centered test beacon to confirm loop & rendering are active
    this.addEntity(new TestBeacon(CONFIG.logicalWidth / 2, CONFIG.logicalHeight / 2));

    this._setState(GameState.RUNNING);
  }

  addEntity(entity) {
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    const idx = this.entities.indexOf(entity);
    if (idx !== -1) {
      this.entities.splice(idx, 1);
    }
  }

  start() {
    if (this._rafId !== null) return;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._onLoop);
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  togglePause() {
    if (this.state === GameState.RUNNING) {
      this._setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this._setState(GameState.RUNNING);
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.input.off('keydown', this._onKeyDown);
    this.input.detach();
  }

  _setState(nextState) {
    this.state = nextState;
    if (this._stateEl) {
      this._stateEl.textContent = nextState;
    }
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this._lastTime) / 1000;
    this._lastTime = timestamp;
    const dt = Math.min(rawDt, CONFIG.maxDeltaTime);

    this._updateFps(rawDt);

    if (this.state === GameState.RUNNING) {
      this.update(dt);
    }

    this.render();
    this._rafId = requestAnimationFrame(this._onLoop);
  }

  _updateFps(rawDt) {
    this._fpsTimer += rawDt;
    this._frameCount += 1;
    if (this._fpsTimer >= 0.5) {
      this._fps = Math.round(this._frameCount / this._fpsTimer);
      this._fpsTimer = 0;
      this._frameCount = 0;
      if (this._fpsEl) {
        this._fpsEl.textContent = `${this._fps} FPS`;
      }
    }
  }

  update(dt) {
    for (const entity of this.entities) {
      entity.update(dt);
    }
  }

  render() {
    this.renderer.beginFrame();
    this.renderer.drawGrid();
    this.renderer.drawEntities(this.entities);
    this.renderer.drawDebugReticle(this.input.pointer);
    this.renderer.endFrame();
  }
}
