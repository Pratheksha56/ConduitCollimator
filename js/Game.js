import { AudioManager } from './AudioManager.js';
import { Collimator } from './Collimator.js';
import { CONFIG } from './config.js';
import { EnergyToken, TokenType } from './EnergyToken.js';
import { Environment } from './Environment.js';
import { HazardSystem } from './HazardSystem.js';
import { InputManager } from './InputManager.js';
import { LEVELS } from './levels.js';
import { Obstacle } from './Obstacle.js';
import { PlayerVehicle } from './PlayerVehicle.js';
import { Renderer } from './Renderer.js';
import { TargetAperture } from './TargetAperture.js';
import { ScreenId, UIManager } from './UIManager.js';

export const GameState = Object.freeze({
  MENU: 'MENU',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  COMPLETE: 'COMPLETE',
  GAMEOVER: 'GAMEOVER',
});

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.environment = new Environment();
    this.input = new InputManager(canvas, this.renderer);
    this.entities = [];
    this.state = GameState.MENU;
    this.currentLevel = LEVELS[0];

    this.ui = new UIManager({
      onStartGame: (levelId) => this.startLevel(levelId),
      onSelectLevel: (levelId) => this.startLevel(levelId),
      onResume: () => this.resume(),
      onRestart: () => this.startLevel(this.currentLevel.id),
      onNextLevel: () => this.startNextLevel(),
      onResetProgress: () => this.resetProgress(),
      onReturnToMenu: () => this.returnToMenu(),
      onPause: () => this.pause(),
    });

    this._rafId = null;
    this._lastTime = 0;
    this._fpsTimer = 0;
    this._frameCount = 0;
    this._fps = 0;

    this._stateEl = document.getElementById('stat-state');
    this._timeEl = document.getElementById('stat-time');
    this._targetsEl = document.getElementById('stat-targets');
    this._tokensEl = document.getElementById('stat-tokens');
    this._scoreEl = document.getElementById('stat-score');
    this._beamEl = document.getElementById('stat-beam');
    this._hazardsEl = document.getElementById('stat-hazards');
    this._energyEl = document.getElementById('stat-energy');
    this._fpsEl = document.getElementById('stat-fps');
    this.targets = [];
    this.obstacles = [];
    this.tokens = [];
    this.hazards = new HazardSystem();
    this.audio = new AudioManager();
    this.score = 0;
    this.energy = 100;
    this.levelTime = 0;
    this.progress = this._loadProgress();

    this._onResize = () => this.renderer.resize();
    this._onLoop = (timestamp) => this._loop(timestamp);
    this._onKeyDown = (code) => {
      if (code === 'Space' || code === 'Escape') {
        if (this.state === GameState.RUNNING) {
          this.pause();
        } else if (this.state === GameState.PAUSED) {
          this.resume();
        }
      } else if (this.state === GameState.RUNNING) {
        if (code === 'Tab' || code === 'KeyC') {
          this.switchCollimator();
        } else if (code === 'Digit1') {
          this.setActiveCollimator(0);
        } else if (code === 'Digit2') {
          this.setActiveCollimator(1);
        } else if (code === 'Digit3') {
          this.setActiveCollimator(2);
        }
      }
    };
  }

  init() {
    this.renderer.resize();
    window.addEventListener('resize', this._onResize);
    this.input.attach();
    this.input.on('keydown', this._onKeyDown);

    const audioBtn = document.getElementById('btn-hud-audio');
    audioBtn?.addEventListener('click', () => {
      this.audio.startBackground();
      const muted = this.audio.toggleMute();
      audioBtn.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
    });
    this.input.on('pointerdown', (pointer) => {
      if (this.state !== GameState.RUNNING) return;
      // Allow clicking directly on any collimator to switch to it and drag
      for (let i = 0; i < this.collimators.length; i += 1) {
        if (this.collimators[i].containsPoint(pointer.x, pointer.y)) {
          this.setActiveCollimator(i);
          break;
        }
      }
      this.collimator?.handlePointerDown(pointer);
    });
    this.input.on('pointermove', (pointer) => {
      if (this.state === GameState.RUNNING) {
        this.collimator?.handlePointerMove(pointer, this.environment.bounds);
      }
    });
    this.input.on('pointerup', () => {
      this.collimator?.handlePointerUp();
    });
    this.input.on('wheel', ({ deltaY }) => {
      if (this.state === GameState.RUNNING) {
        const step = deltaY < 0 ? 4 : -4;
        this.collimator?.adjustBeamWidth(step);
      }
    });

    this.collimators = [];
    this.activeCollimatorIndex = 0;
    this.collimator = null;
    this._spawnCollimatorsForLevel(this.currentLevel.id);
    this.player = new PlayerVehicle(178, CONFIG.logicalHeight / 2);
    this.addEntity(this.player);
    this._spawnTargetsForLevel(this.currentLevel.id);
    this._spawnObstaclesForLevel(this.currentLevel.id);
    this._spawnTokensForLevel(this.currentLevel.id);
    this.hazards.configureForLevel(this.currentLevel.id);
    this.ui.setProgress(this.progress);
    this.returnToMenu();
  }

  _loadProgress() {
    try {
      const raw = localStorage.getItem('conduit_collimator_progress');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
          unlockedMaxLevel: Number(parsed.unlockedMaxLevel) || 1,
          bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { completedLevels: [], unlockedMaxLevel: 1, bestScores: {} };
  }

  _saveProgress() {
    try {
      localStorage.setItem('conduit_collimator_progress', JSON.stringify(this.progress));
    } catch {
      // Ignore storage errors
    }
  }

  resetProgress() {
    this.progress = { completedLevels: [], unlockedMaxLevel: 1, bestScores: {} };
    this._saveProgress();
    this.ui.setProgress(this.progress);
  }

  _spawnCollimatorsForLevel(levelId) {
    this.collimators = [];
    this.activeCollimatorIndex = 0;

    if (levelId >= 5) {
      // Three independent plasma collimators for the ultimate substation finale
      this.collimators.push(
        new Collimator(480, 200),
        new Collimator(480, 360),
        new Collimator(480, 520)
      );
    } else if (levelId >= 4) {
      // Dual plasma collimators for Level 4
      this.collimators.push(
        new Collimator(540, 260),
        new Collimator(540, 460)
      );
    } else {
      this.collimators.push(new Collimator(CONFIG.logicalWidth / 2, CONFIG.logicalHeight / 2));
    }

    this.collimator = this.collimators[0];
  }

  switchCollimator() {
    if (this.collimators.length < 2) return;
    this.setActiveCollimator((this.activeCollimatorIndex + 1) % this.collimators.length);
  }

  setActiveCollimator(index) {
    if (index < 0 || index >= this.collimators.length) return;
    this.activeCollimatorIndex = index;
    this.collimator = this.collimators[index];
  }

  _updateTimeHud() {
    if (!this._timeEl) return;
    if (this.state === GameState.MENU) {
      this._timeEl.textContent = '';
      return;
    }
    const mins = Math.floor(this.levelTime / 60);
    const secs = Math.floor(this.levelTime % 60);
    this._timeEl.textContent = `TIME ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  _updateBeamAndHazardHud() {
    if (this._beamEl) {
      if (this.state === GameState.MENU || !this.collimator) {
        this._beamEl.textContent = '';
      } else {
        const deg = Math.round((((this.collimator.angle * 180) / Math.PI) % 360 + 360) % 360);
        const status = this.collimator.beam.isActive ? 'ON' : 'OFF';
        const colTag = this.collimators.length > 1 ? `C${this.activeCollimatorIndex + 1} ` : '';
        this._beamEl.textContent = `BEAM ${colTag}${deg}° ${Math.round(this.collimator.beamWidth)}px [${status}]`;
      }
    }

    if (this._hazardsEl) {
      if (this.state === GameState.MENU) {
        this._hazardsEl.textContent = '';
        return;
      }
      const tags = [];
      const anySurgeActive = this.hazards.surges.some((s) => s.state === 'active');
      const anySurgeWarn = this.hazards.surges.some((s) => s.state === 'warning');
      if (anySurgeActive) tags.push('SURGE!');
      else if (anySurgeWarn) tags.push('SURGE WARN');

      if (this.hazards.wind.active) tags.push('WIND!');
      else if (this.hazards.wind.warning) tags.push('WIND WARN');

      this._hazardsEl.textContent = tags.join(' · ');
      this._hazardsEl.style.color =
        anySurgeActive || this.hazards.wind.active ? '#f87171' : '#fbbf24';
    }
  }

  _updateEnergyHud() {
    if (!this._energyEl) return;
    if (this.state === GameState.MENU) {
      this._energyEl.textContent = '';
      return;
    }
    this._energyEl.textContent = `ENERGY ${Math.max(0, Math.round(this.energy))}%`;
    this._energyEl.style.color = this.energy <= 30 ? '#f87171' : '#34d399';
  }

  _spawnTokensForLevel(levelId) {
    if (levelId === 1) {
      // Level 1: Standard energy tokens placed along the basic calibration path
      this.tokens = [
        new EnergyToken(310, 360, TokenType.STANDARD),
        new EnergyToken(480, 260, TokenType.STANDARD),
        new EnergyToken(480, 460, TokenType.STANDARD),
      ];
      this._updateTokensHud();
      return;
    }

    this.tokens = [
      new EnergyToken(300, 140, TokenType.LIGHTWEIGHT),
      new EnergyToken(300, 580, TokenType.LIGHTWEIGHT),
      new EnergyToken(500, 200, TokenType.STANDARD),
      new EnergyToken(500, 520, TokenType.STANDARD),
      new EnergyToken(980, 360, TokenType.CRITICAL),
    ];

    if (levelId >= 3) {
      this.tokens.push(new EnergyToken(720, 180, TokenType.CRITICAL));
    }
    this._updateTokensHud();
  }

  _updateTokensHud() {
    if (this._tokensEl) {
      if (this.state === GameState.MENU) {
        this._tokensEl.textContent = '';
      } else {
        const collected = this.tokens.filter((t) => t.collected).length;
        this._tokensEl.textContent = `TOKENS ${collected}/${this.tokens.length}`;
      }
    }
    if (this._scoreEl) {
      this._scoreEl.textContent = this.state === GameState.MENU ? '' : `SCORE ${this.score}`;
    }
  }

  _spawnObstaclesForLevel(levelId) {
    this.obstacles = [];

    // Conduit dividers with a clear narrow central opening at y = 310..410
    const dividerWall = [
      new Obstacle(880, 96, 26, 210, { kind: 'divider' }),
      new Obstacle(880, 414, 26, 210, { kind: 'divider' }),
    ];

    if (levelId >= 1) {
      this.obstacles.push(...dividerWall);
    }

    // Moving shutter gate oscillating across the conduit lane on level 2+
    if (levelId >= 2) {
      this.obstacles.push(
        new Obstacle(770, 315, 22, 90, {
          kind: 'moving',
          axis: 'y',
          range: 120,
          speed: 1.3 + levelId * 0.15,
        })
      );
    }

    // Additional side barrier on level 4+
    if (levelId >= 4) {
      this.obstacles.push(new Obstacle(410, 220, 24, 140, { kind: 'barrier' }));
    }

    // Complex conduit dividers & second moving patrol obstacle on level 5+
    if (levelId >= 5) {
      this.obstacles.push(
        new Obstacle(650, 120, 22, 130, { kind: 'divider' }),
        new Obstacle(650, 470, 22, 130, { kind: 'divider' }),
        new Obstacle(610, 310, 22, 95, {
          kind: 'moving',
          axis: 'x',
          range: 85,
          speed: 1.7,
          phase: 1.2,
        })
      );
    }
  }

  _spawnTargetsForLevel(levelId) {
    this.targets = [];
    const baseLayouts = {
      1: [{ x: 1102, y: 360, label: 'AP-1' }],
      2: [
        { x: 1102, y: 295, label: 'AP-1' },
        { x: 1102, y: 425, label: 'AP-2' },
      ],
      3: [
        { x: 640, y: 123, label: 'AP-1' },
        { x: 1102, y: 360, label: 'AP-2' },
      ],
      4: [
        { x: 640, y: 123, label: 'AP-1' },
        { x: 640, y: 597, label: 'AP-2' },
        { x: 1102, y: 360, label: 'AP-3' },
      ],
      5: [
        { x: 1102, y: 265, label: 'AP-1' },
        { x: 1102, y: 360, label: 'AP-2' },
        { x: 1102, y: 455, label: 'AP-3' },
      ],
      6: [
        { x: 640, y: 123, label: 'AP-1' },
        { x: 640, y: 597, label: 'AP-2' },
        { x: 1102, y: 295, label: 'AP-3' },
        { x: 1102, y: 425, label: 'AP-4' },
      ],
    };

    const layout = baseLayouts[levelId] || baseLayouts[1];
    for (const def of layout) {
      this.targets.push(new TargetAperture(def.x, def.y, { label: def.label }));
    }
    this._updateTargetsHud();
  }

  _updateTargetsHud() {
    if (!this._targetsEl) return;
    if (this.state === GameState.MENU) {
      this._targetsEl.textContent = '';
      return;
    }
    const done = this.targets.filter((t) => t.completed).length;
    this._targetsEl.textContent = `TARGETS ${done}/${this.targets.length}`;
  }

  startLevel(levelId) {
    const level = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    this.currentLevel = level;
    this._spawnCollimatorsForLevel(level.id);
    this.player?.reset(178, CONFIG.logicalHeight / 2);
    this.score = 0;
    this.energy = 100;
    this.levelTime = 0;
    this.progress = this._loadProgress();
    this._spawnTargetsForLevel(level.id);
    this._spawnObstaclesForLevel(level.id);
    this._spawnTokensForLevel(level.id);
    this.hazards.configureForLevel(level.id);
    this.ui.setActiveLevel(level);
    this.ui.showScreen(ScreenId.PLAYING);
    this._setState(GameState.RUNNING);
    this.audio.startBackground();
    this._updateTargetsHud();
    this._updateTokensHud();
    this._updateEnergyHud();
    this._updateTimeHud();
  }

  pause() {
    if (this.state !== GameState.RUNNING) return;
    this._setState(GameState.PAUSED);
    this.ui.showScreen(ScreenId.PAUSED);
  }

  resume() {
    if (this.state !== GameState.PAUSED) return;
    this.ui.showScreen(ScreenId.PLAYING);
    this._setState(GameState.RUNNING);
  }

  startNextLevel() {
    const nextId = this.currentLevel.id + 1;
    const exists = LEVELS.some((l) => l.id === nextId);
    if (exists) {
      this.startLevel(nextId);
    } else {
      this.returnToMenu();
    }
  }

  completeLevel() {
    this._setState(GameState.COMPLETE);
    this.collimator?.beam.release();
    this.audio.playLevelComplete();

    // Calculate time-based & energy-based performance bonuses
    const parTime = 45 + this.currentLevel.id * 15;
    const timeBonus = Math.max(0, Math.round((parTime - this.levelTime) * 10));
    const energyBonus = Math.round(this.energy * 5);
    this.score += timeBonus + energyBonus;

    const tokensCollected = this.tokens.filter((t) => t.collected).length;
    const tokenRatio = this.tokens.length ? tokensCollected / this.tokens.length : 1;
    const grade =
      this.energy >= 80 && tokenRatio >= 0.8 && this.levelTime <= parTime
        ? 'S'
        : this.energy >= 60 && tokenRatio >= 0.5
          ? 'A'
          : this.energy >= 40
            ? 'B'
            : 'C';

    // Record completion & unlock next level (up to 5 playable levels)
    const id = this.currentLevel.id;
    if (!this.progress.completedLevels.includes(id)) {
      this.progress.completedLevels.push(id);
    }
    const prevBest = this.progress.bestScores[id] || 0;
    if (this.score > prevBest) {
      this.progress.bestScores[id] = this.score;
    }
    if (id < LEVELS.length) {
      this.progress.unlockedMaxLevel = Math.max(this.progress.unlockedMaxLevel, id + 1);
    }
    this._saveProgress();
    this.ui.setProgress(this.progress);
    this._updateTokensHud();

    const hasNextLevel = LEVELS.some((l) => l.id === this.currentLevel.id + 1);
    this.ui.showLevelComplete({
      level: this.currentLevel,
      score: this.score,
      timeBonus,
      energyBonus,
      elapsedSeconds: this.levelTime,
      grade,
      tokensCollected,
      tokensTotal: this.tokens.length,
      energy: this.energy,
      hasNextLevel,
    });
  }

  gameOver() {
    this._setState(GameState.GAMEOVER);
    this.collimator?.beam.release();
    this.ui.showGameOver({
      level: this.currentLevel,
      score: this.score,
    });
  }

  returnToMenu() {
    this._setState(GameState.MENU);
    this.ui.showScreen(ScreenId.MENU);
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

    // Keep the ambient background beacon animating on the menu, pause updates only when PAUSED
    if (this.state === GameState.RUNNING || this.state === GameState.MENU) {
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
    this.environment.update(dt);

    if (this.state === GameState.RUNNING) {
      this.levelTime += dt;
      this._updateTimeHud();
      this._updateBeamAndHazardHud();
      for (const obs of this.obstacles) {
        obs.update(dt);
      }
    }

    const obstacleRects = this.obstacles.map((o) => o.getRect());

    for (const col of this.collimators) {
      col.update(
        dt,
        this.state === GameState.RUNNING && col === this.collimator ? this.input : null,
        this.environment.bounds,
        this.obstacles
      );
    }

    for (const entity of this.entities) {
      if (entity === this.player) {
        if (this.state === GameState.RUNNING) {
          entity.update(dt, this.input, this.environment.bounds, obstacleRects);
        }
      } else {
        entity.update(dt);
      }
    }

    if (this.state === GameState.RUNNING) {
      const beams = this.collimators.map((c) => c.beam);
      let anyCompleted = false;
      for (const target of this.targets) {
        if (target.update(dt, beams)) {
          anyCompleted = true;
        }
      }
      if (anyCompleted) {
        this.score += 500;
        this.audio.playTargetLock();
        this._updateTargetsHud();
        this._updateTokensHud();
        if (this.targets.length > 0 && this.targets.every((t) => t.completed)) {
          this.completeLevel();
        }
      }

      let anyCollected = false;
      const wind = this.hazards.wind;
      for (const token of this.tokens) {
        token.update(dt);
        if (wind.active) {
          token.applyWind(wind.dirX, wind.dirY, wind.force, dt, this.environment.bounds);
        }
        if (token.checkCollect(this.player)) {
          this.score += token.value;
          this.audio.playTokenCollect(token.type);
          anyCollected = true;
        }
      }
      if (anyCollected) {
        this._updateTokensHud();
      }

      const lost = this.hazards.update(dt, this.player);
      if (lost > 0) {
        this.audio.playSurgeHit();
        this.energy = Math.max(0, this.energy - lost);
        this._updateEnergyHud();
        if (this.energy <= 0) {
          this.gameOver();
        }
      }
    }
  }

  render() {
    this.renderer.beginFrame();
    this.renderer.drawEnvironment(this.environment);
    this.hazards.render(this.renderer.ctx);
    this.renderer.drawEntities(this.obstacles);
    this.renderer.drawEntities(this.tokens);
    this.renderer.drawEntities(this.targets);
    for (const col of this.collimators) {
      col.render(this.renderer.ctx, this.environment.bounds, this.obstacles);
    }
    if (this.player?.visible) {
      this.player.render(this.renderer.ctx);
    }
    if (this.state === GameState.RUNNING) {
      this.renderer.drawDebugReticle(this.input.pointer);
    }
    this.renderer.endFrame();
  }
}
