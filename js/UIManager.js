import { LEVELS } from './levels.js';

export const ScreenId = Object.freeze({
  MENU: 'menu',
  INSTRUCTIONS: 'instructions',
  LEVELS: 'levels',
  PAUSED: 'paused',
  COMPLETE: 'complete',
  GAMEOVER: 'gameover',
  PLAYING: 'playing',
});

export class UIManager {
  /**
   * @param {object} callbacks
   * @param {(levelId: number) => void} callbacks.onStartGame
   * @param {(levelId: number) => void} callbacks.onSelectLevel
   * @param {() => void} callbacks.onResume
   * @param {() => void} callbacks.onRestart
   * @param {() => void} callbacks.onReturnToMenu
   * @param {() => void} callbacks.onPause
   */
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.currentScreen = ScreenId.MENU;
    this.selectedLevelId = LEVELS[0].id;
    this.completedLevels = new Set();
    this.unlockedMaxLevel = 1;

    this.screens = {
      [ScreenId.MENU]: document.getElementById('screen-menu'),
      [ScreenId.INSTRUCTIONS]: document.getElementById('screen-instructions'),
      [ScreenId.LEVELS]: document.getElementById('screen-levels'),
      [ScreenId.PAUSED]: document.getElementById('screen-paused'),
      [ScreenId.COMPLETE]: document.getElementById('screen-complete'),
      [ScreenId.GAMEOVER]: document.getElementById('screen-gameover'),
    };

    this.completeSummaryEl = document.getElementById('complete-summary');
    this.completeStatsEl = document.getElementById('complete-stats');
    this.nextLevelBtn = document.getElementById('btn-next-level');
    this.gameOverSummaryEl = document.getElementById('gameover-summary');

    this.levelGridEl = document.getElementById('level-grid');
    this.hudLevelEl = document.getElementById('stat-level');
    this.hudMenuBtn = document.getElementById('btn-hud-menu');
    this.statusHintEl = document.getElementById('status-hint');

    this._renderLevelCards();
    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.callbacks.onStartGame(this.selectedLevelId);
    });

    document.getElementById('btn-instructions')?.addEventListener('click', () => {
      this.showScreen(ScreenId.INSTRUCTIONS);
    });

    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.showScreen(ScreenId.LEVELS);
    });

    document.getElementById('btn-back-from-instructions')?.addEventListener('click', () => {
      this.showScreen(ScreenId.MENU);
    });

    document.getElementById('btn-back-from-levels')?.addEventListener('click', () => {
      this.showScreen(ScreenId.MENU);
    });

    document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
      this.callbacks.onResetProgress?.();
    });

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.callbacks.onResume();
    });

    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.callbacks.onRestart();
    });

    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      this.callbacks.onReturnToMenu();
    });

    this.nextLevelBtn?.addEventListener('click', () => {
      this.callbacks.onNextLevel?.();
    });

    document.getElementById('btn-replay-level')?.addEventListener('click', () => {
      this.callbacks.onRestart();
    });

    document.getElementById('btn-complete-menu')?.addEventListener('click', () => {
      this.callbacks.onReturnToMenu();
    });

    document.getElementById('btn-retry-level')?.addEventListener('click', () => {
      this.callbacks.onRestart();
    });

    document.getElementById('btn-gameover-menu')?.addEventListener('click', () => {
      this.callbacks.onReturnToMenu();
    });

    this.hudMenuBtn?.addEventListener('click', () => {
      if (this.currentScreen === ScreenId.PLAYING) {
        this.callbacks.onPause();
      } else if (this.currentScreen === ScreenId.PAUSED) {
        this.callbacks.onResume();
      }
    });
  }

  setProgress({ completedLevels, unlockedMaxLevel }) {
    this.completedLevels = new Set(completedLevels);
    this.unlockedMaxLevel = Math.max(1, unlockedMaxLevel);
    this._renderLevelCards();
  }

  _renderLevelCards() {
    if (!this.levelGridEl) return;
    this.levelGridEl.innerHTML = '';

    for (const level of LEVELS) {
      const isUnlocked = level.id <= this.unlockedMaxLevel;
      const isCompleted = this.completedLevels.has(level.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      if (!isUnlocked) card.classList.add('is-locked');
      if (isCompleted) card.classList.add('is-completed');
      card.dataset.levelId = String(level.id);
      card.disabled = !isUnlocked;

      const difficultyClass = `badge-${level.difficulty.toLowerCase()}`;
      const statusTag = isCompleted
        ? 'DONE'
        : isUnlocked
          ? level.difficulty
          : 'LOCKED';

      card.innerHTML = `
        <div class="level-card-header">
          <span class="level-number">LVL ${String(level.id).padStart(2, '0')}</span>
          <span class="level-badge ${difficultyClass}">${statusTag}</span>
        </div>
        <div class="level-name">${level.name}</div>
        <p class="level-desc">${isUnlocked ? level.description : 'Complete the previous level to unlock.'}</p>
      `;

      if (isUnlocked) {
        card.addEventListener('click', () => {
          this.selectedLevelId = level.id;
          this._updateActiveLevelCard();
          this.callbacks.onSelectLevel(level.id);
        });
      }

      this.levelGridEl.appendChild(card);
    }

    this._updateActiveLevelCard();
  }

  _updateActiveLevelCard() {
    if (!this.levelGridEl) return;
    const cards = this.levelGridEl.querySelectorAll('.level-card');
    for (const card of cards) {
      const isSelected = Number(card.dataset.levelId) === this.selectedLevelId;
      card.classList.toggle('is-selected', isSelected);
    }
  }

  setActiveLevel(level) {
    this.selectedLevelId = level.id;
    this._updateActiveLevelCard();
    if (this.hudLevelEl) {
      this.hudLevelEl.textContent = `LVL ${String(level.id).padStart(2, '0')} · ${level.name}`;
    }
  }

  showLevelComplete({
    level,
    score,
    timeBonus,
    energyBonus,
    elapsedSeconds,
    grade,
    tokensCollected,
    tokensTotal,
    energy,
    hasNextLevel,
  }) {
    if (this.completeSummaryEl) {
      this.completeSummaryEl.textContent = `Sector ${String(level.id).padStart(2, '0')} (${level.name}) • Grade: ${grade}`;
    }
    if (this.completeStatsEl) {
      const mins = Math.floor(elapsedSeconds / 60);
      const secs = Math.floor(elapsedSeconds % 60);
      const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      this.completeStatsEl.textContent =
        `Final Score: ${score}  •  Time: ${timeStr} (+${timeBonus})  •  ` +
        `Tokens: ${tokensCollected}/${tokensTotal}  •  Energy: ${Math.round(energy)}% (+${energyBonus})`;
    }
    if (this.nextLevelBtn) {
      this.nextLevelBtn.classList.toggle('is-hidden', !hasNextLevel);
    }
    this.showScreen(ScreenId.COMPLETE);
  }

  showGameOver({ level, score }) {
    if (this.gameOverSummaryEl) {
      this.gameOverSummaryEl.textContent = `Sector ${String(level.id).padStart(2, '0')} failed • Final Score: ${score}`;
    }
    this.showScreen(ScreenId.GAMEOVER);
  }

  showScreen(screenId) {
    this.currentScreen = screenId;

    for (const [id, el] of Object.entries(this.screens)) {
      if (!el) continue;
      const isVisible = id === screenId;
      el.classList.toggle('is-hidden', !isVisible);
      el.setAttribute('aria-hidden', String(!isVisible));
    }

    if (this.hudMenuBtn) {
      const inPlay = screenId === ScreenId.PLAYING || screenId === ScreenId.PAUSED;
      this.hudMenuBtn.classList.toggle('is-hidden', !inPlay);
      this.hudMenuBtn.textContent = screenId === ScreenId.PAUSED ? 'Resume' : 'Pause';
    }

    if (this.statusHintEl) {
      if (screenId === ScreenId.PLAYING) {
        const levelHints = {
          1: 'LVL 1: Aim with Mouse • Hold Click/F to fire through the opening into AP-1.',
          2: 'LVL 2: Watch SURGE warnings • Align beams past the moving shutter gate.',
          3: 'LVL 3: Southward wind pushes tokens! Grab lightweight tokens before they drift off.',
          4: 'LVL 4: Press 1/2 or Tab to switch between dual collimators.',
          5: 'LVL 5: Press 1/2/3 or Tab to coordinate all three collimators to the finale!',
        };
        this.statusHintEl.textContent =
          levelHints[this.selectedLevelId] ||
          'WASD: Move • Mouse: Aim/Drag • Hold Click/F: Fire • Esc: Pause';
      } else if (screenId === ScreenId.PAUSED) {
        this.statusHintEl.textContent = 'Paused • Resume or return to Main Menu';
      } else {
        this.statusHintEl.textContent = 'Conduit Collimator • Select an option to begin';
      }
    }
  }
}
