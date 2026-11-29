import { SeaAudio } from './audio';
import { buildWorldForStage, STAGES } from './levels';
import { ParticlePool } from './particles';
import { getEducationLevelConfig, isValidEducationLevelId } from './questions';
import { computeCameraOffset, renderWorld } from './renderer';
import {
  canJumpToNextIsland,
  getNextIslandIndex,
  startJumpToNextIsland,
  stepWorld,
  submitQuizAnswer,
  submitWrittenQuizAnswer,
} from './rules';
import { EducationLevelId, EndOfRunSnapshot, GamePhase, HudState, SimEvent, SimWorld } from './types';

const STORAGE_UNLOCK_KEY = 'nhay_dao_unlocked_stage_v1';
const STORAGE_BEST_KEY = 'nhay_dao_best_score_v1';
const STORAGE_LEVEL_KEY = 'nhay_dao_education_level_v1';
const STORAGE_SEEN_PROMPTS_KEY = 'nhay_dao_seen_math_prompts_v1';
const MAX_STORED_SEEN_PROMPTS = 2500;

export type VictoryCallback = (
  snapshot: EndOfRunSnapshot,
  highestUnlockedStage: number,
  bestScore: number
) => void;

export class IslandQuizEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTimestamp = 0;

  private world: SimWorld;
  private particles = new ParticlePool();
  private audio = new SeaAudio();

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private highestUnlockedStage = 0;
  private bestScore = 0;
  private educationLevelId: EducationLevelId = 'lop-1';
  private seenQuestionPrompts = new Set<string>();
  private lastDiscreteKey = '';
  private onHudChange: (state: HudState) => void;
  private onVictory?: VictoryCallback;

  constructor(
    container: HTMLElement,
    onHudChange: (state: HudState) => void,
    autostart: boolean,
    onVictory?: VictoryCallback
  ) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.onVictory = onVictory;
    this.loadPersistence();

    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('data-testid', 'game-canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.cursor = 'pointer';
    this.canvas.tabIndex = 0;
    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context');
    this.ctx = ctx;

    this.world = buildWorldForStage(
      0,
      autostart ? 'playing' : 'title',
      this.educationLevelId,
      this.seenQuestionPrompts
    );
    this.syncBodyState(this.world.phase);

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    this.canvas.addEventListener('pointerdown', this.handleCanvasPointerDown);

    this.emitHud(true);
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  selectEducationLevel(levelId: EducationLevelId): void {
    if (!isValidEducationLevelId(levelId)) return;
    this.educationLevelId = levelId;
    this.world.educationLevelId = levelId;
    this.world.usedQuestionIds = [];
    this.savePersistence();
    this.emitHud(true);
  }

  hydrateFromCloud(progress: {
    educationLevelId: EducationLevelId;
    highestUnlockedStage: number;
    bestScore: number;
  }): void {
    let changed = false;
    const clampedStage = Math.max(0, Math.min(STAGES.length - 1, Math.round(progress.highestUnlockedStage)));
    if (clampedStage > this.highestUnlockedStage) {
      this.highestUnlockedStage = clampedStage;
      changed = true;
    }
    if (progress.bestScore > this.bestScore) {
      this.bestScore = Math.round(progress.bestScore);
      changed = true;
    }
    if (
      this.world.phase === 'title' &&
      isValidEducationLevelId(progress.educationLevelId) &&
      progress.educationLevelId !== this.educationLevelId
    ) {
      this.educationLevelId = progress.educationLevelId;
      this.world.educationLevelId = progress.educationLevelId;
      this.world.usedQuestionIds = [];
      changed = true;
    }
    if (changed) {
      this.savePersistence();
      this.emitHud(true);
    }
  }

  getPersistenceSummary(): {
    highestUnlockedStage: number;
    bestScore: number;
    educationLevelId: EducationLevelId;
  } {
    return {
      highestUnlockedStage: this.highestUnlockedStage,
      bestScore: this.bestScore,
      educationLevelId: this.educationLevelId,
    };
  }

  selectStage(stageId: number): void {
    const clamped = Math.max(0, Math.min(STAGES.length - 1, stageId));
    if (this.world.stage.id === clamped && this.world.phase === 'title') return;
    this.particles.clear();
    this.world = buildWorldForStage(clamped, 'title', this.educationLevelId, this.seenQuestionPrompts);
    this.syncBodyState('title');
    this.emitHud(true);
  }

  startVoyage(stageId?: number): void {
    this.audio.unlock();
    const targetStage =
      stageId !== undefined
        ? Math.max(0, Math.min(STAGES.length - 1, stageId))
        : this.world.stage.id;
    this.particles.clear();
    this.world = buildWorldForStage(targetStage, 'playing', this.educationLevelId, this.seenQuestionPrompts);
    this.syncBodyState('playing');
    this.audio.resumeAmbience();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus({ preventScroll: true });
    this.emitHud(true);
  }

  jumpNext(): void {
    this.audio.unlock();
    const events = startJumpToNextIsland(this.world);
    this.handleSimEvents(events);
    this.emitHud(true);
  }

  answerQuiz(choiceIndex: number): void {
    this.audio.unlock();
    const events = submitQuizAnswer(this.world, choiceIndex);
    this.handleSimEvents(events);
    this.emitHud(true);
  }

  answerWrittenQuiz(rawAnswer: string): void {
    this.audio.unlock();
    const events = submitWrittenQuizAnswer(this.world, rawAnswer);
    this.handleSimEvents(events);
    this.emitHud(true);
  }

  togglePause(): void {
    if (this.world.phase === 'playing') {
      this.world.phase = 'paused';
      this.syncBodyState('paused');
      this.audio.pauseAmbience();
      this.emitHud(true);
    } else if (this.world.phase === 'paused') {
      this.resumeVoyage();
    }
  }

  resumeVoyage(): void {
    if (this.world.phase !== 'paused') return;
    this.audio.unlock();
    this.world.phase = 'playing';
    this.syncBodyState('playing');
    this.audio.resumeAmbience();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus({ preventScroll: true });
    this.emitHud(true);
  }

  returnToTitle(): void {
    this.particles.clear();
    this.world = buildWorldForStage(this.world.stage.id, 'title', this.educationLevelId, this.seenQuestionPrompts);
    this.syncBodyState('title');
    this.audio.pauseAmbience();
    this.emitHud(true);
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.audio.pauseAmbience();
  }

  private loadPersistence(): void {
    try {
      const unlocked = Number(localStorage.getItem(STORAGE_UNLOCK_KEY) ?? '0');
      if (Number.isFinite(unlocked) && unlocked >= 0 && unlocked < STAGES.length) {
        this.highestUnlockedStage = unlocked;
      }
      const best = Number(localStorage.getItem(STORAGE_BEST_KEY) ?? '0');
      if (Number.isFinite(best) && best >= 0) {
        this.bestScore = best;
      }
      const storedLevel = localStorage.getItem(STORAGE_LEVEL_KEY);
      if (storedLevel && isValidEducationLevelId(storedLevel)) {
        this.educationLevelId = storedLevel;
      }
      const rawSeen = localStorage.getItem(STORAGE_SEEN_PROMPTS_KEY);
      if (rawSeen) {
        const parsed = JSON.parse(rawSeen) as unknown;
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (typeof entry === 'string' && entry.length > 0) {
              this.seenQuestionPrompts.add(entry);
            }
          }
        }
      }
    } catch {
      // Safe fallback
    }
  }

  private saveSeenPrompts(): void {
    try {
      const items = Array.from(this.seenQuestionPrompts);
      const trimmed =
        items.length > MAX_STORED_SEEN_PROMPTS
          ? items.slice(items.length - MAX_STORED_SEEN_PROMPTS)
          : items;
      localStorage.setItem(STORAGE_SEEN_PROMPTS_KEY, JSON.stringify(trimmed));
    } catch {
      // Safe fallback
    }
  }

  private savePersistence(): void {
    try {
      localStorage.setItem(STORAGE_UNLOCK_KEY, String(this.highestUnlockedStage));
      localStorage.setItem(STORAGE_BEST_KEY, String(this.bestScore));
      localStorage.setItem(STORAGE_LEVEL_KEY, this.educationLevelId);
      this.saveSeenPrompts();
    } catch {
      // Safe fallback
    }
  }

  private syncBodyState(phase: GamePhase): void {
    document.body.dataset.state = phase;
    document.body.dataset.outcome = this.world.outcome;
    document.body.dataset.stage = String(this.world.stage.id);
    document.body.dataset.level = this.world.educationLevelId;
    document.body.dataset.island = String(this.world.explorer.currentIslandIndex);
    document.body.dataset.quiz = this.world.activeQuiz ? 'open' : 'closed';
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect();
    this.viewW = Math.max(320, Math.round(rect.width));
    this.viewH = Math.max(240, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const { offsetX, offsetY } = computeCameraOffset(this.world, this.viewW, this.viewH);
    return { x: localX + offsetX, y: localY + offsetY };
  }

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    if (this.world.phase !== 'playing' || !canJumpToNextIsland(this.world)) return;
    const nextIdx = getNextIslandIndex(this.world);
    if (nextIdx === null) return;
    const nextNode = this.world.islands[nextIdx];
    const pt = this.screenToWorld(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - nextNode.x, pt.y - nextNode.y);
    if (dist <= nextNode.radius + 52) {
      this.jumpNext();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target;
    if (
      target instanceof HTMLSelectElement ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (document.body.dataset.modal === 'open') {
      return;
    }

    const code = e.code;
    if (code === 'Space' || code === 'ArrowRight' || code === 'ArrowLeft' || code === 'ArrowUp' || code === 'ArrowDown') {
      e.preventDefault();
    }

    if (this.world.phase === 'title') {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        this.startVoyage();
      }
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
      if (this.world.phase === 'playing' || this.world.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && !e.repeat) {
      if (this.world.phase === 'playing' || this.world.phase === 'paused' || this.world.phase === 'gameover') {
        this.startVoyage();
      }
      return;
    }

    if (this.world.phase === 'gameover' && (code === 'Enter' || code === 'Space') && !e.repeat) {
      const nextId =
        this.world.outcome === 'victory' && this.world.stage.id < STAGES.length - 1
          ? this.world.stage.id + 1
          : this.world.stage.id;
      this.startVoyage(nextId);
      return;
    }

    if (this.world.phase === 'playing' && !e.repeat) {
      if (this.world.activeQuiz && this.world.activeQuiz.result === 'pending') {
        if (this.world.activeQuiz.question.format === 'multiple-choice') {
          if (code === 'Digit1' || code === 'KeyA') this.answerQuiz(0);
          else if (code === 'Digit2' || code === 'KeyB') this.answerQuiz(1);
          else if (code === 'Digit3' || code === 'KeyC') this.answerQuiz(2);
          else if (code === 'Digit4' || code === 'KeyD') this.answerQuiz(3);
        }
        return;
      }

      if (code === 'Space' || code === 'Enter' || code === 'ArrowRight' || code === 'KeyD') {
        this.jumpNext();
      }
    }
  };

  private handleSimEvents(events: SimEvent[]): void {
    for (const ev of events) {
      this.audio.playEvent(ev);
      switch (ev.kind) {
        case 'jump':
          this.particles.spawnBurst('splash', ev.x, ev.y, 10, 40, 120, 3, 5.5, 0.28, 0.5, '#e8fbff');
          this.particles.spawn('ring', ev.x, ev.y, 0, 0, 14, 0.35, 'rgba(232, 250, 255, 0.72)', 70);
          break;
        case 'land':
          this.particles.spawnBurst('foam', ev.x, ev.y + 8, 12, 45, 135, 3, 6, 0.3, 0.55, '#f6e7c4');
          this.particles.spawn('ring', ev.x, ev.y + 8, 0, 0, 16, 0.36, 'rgba(255, 232, 165, 0.75)', 78);
          break;
        case 'quiz_open':
          this.saveSeenPrompts();
          break;
        case 'answer_correct':
          this.particles.spawnBurst('sparkle', ev.x, ev.y - 10, 18, 55, 175, 3, 6, 0.4, 0.75, '#7cf2b6');
          this.particles.spawn('ring', ev.x, ev.y, 0, 0, 22, 0.45, 'rgba(124, 242, 182, 0.9)', 110);
          break;
        case 'answer_wrong':
          this.particles.spawnBurst('splinter', ev.x, ev.y - 10, 14, 65, 180, 3.5, 6.5, 0.35, 0.65, '#f2785c');
          break;
        case 'knockback_start':
          this.particles.spawnBurst('splash', ev.x, ev.y, 16, 60, 190, 3, 6, 0.32, 0.58, '#ffb090');
          break;
        case 'teleport_home':
          this.particles.spawnBurst('sparkle', ev.x, ev.y, 26, 70, 220, 3.5, 7, 0.45, 0.85, '#7af0f8');
          this.particles.spawn('ring', ev.x, ev.y, 0, 0, 24, 0.55, 'rgba(122, 240, 248, 0.95)', 140);
          break;
        case 'victory':
          this.particles.spawnBurst('sparkle', ev.x, ev.y, 32, 70, 230, 3.5, 7.5, 0.55, 1.1, '#ffe47a');
          if (this.world.score > this.bestScore) {
            this.bestScore = this.world.score;
          }
          if (this.world.stage.id + 1 > this.highestUnlockedStage && this.world.stage.id + 1 < STAGES.length) {
            this.highestUnlockedStage = this.world.stage.id + 1;
          }
          this.savePersistence();
          this.syncBodyState('gameover');
          if (this.world.endSnapshot && this.onVictory) {
            this.onVictory(this.world.endSnapshot, this.highestUnlockedStage, this.bestScore);
          }
          break;
      }
    }
  }

  private emitHud(force = false): void {
    const nextIdx = getNextIslandIndex(this.world);
    const nextLabel = nextIdx !== null ? this.world.islands[nextIdx].label : null;
    const quizKey = this.world.activeQuiz
      ? `${this.world.activeQuiz.question.id}:${this.world.activeQuiz.selectedChoice}:${this.world.activeQuiz.submittedText ?? ''}:${this.world.activeQuiz.result}`
      : 'none';
    const toastKey = this.world.toast ? `${this.world.toast.text}:${this.world.toast.tone}` : 'none';
    const levelCfg = getEducationLevelConfig(this.world.educationLevelId);

    const key = [
      this.world.phase,
      this.world.outcome,
      this.world.stage.id,
      this.world.educationLevelId,
      this.world.explorer.currentIslandIndex,
      this.world.explorer.motion,
      nextLabel ?? 'none',
      this.world.wrongCount,
      this.world.teleportCount,
      this.world.score,
      this.world.streak,
      this.audio.isMuted() ? 1 : 0,
      this.highestUnlockedStage,
      quizKey,
      toastKey,
    ].join('|');

    if (!force && key === this.lastDiscreteKey) return;
    this.lastDiscreteKey = key;
    this.syncBodyState(this.world.phase);

    this.onHudChange({
      phase: this.world.phase,
      outcome: this.world.outcome,
      stageId: this.world.stage.id,
      stageName: this.world.stage.name,
      educationLevelId: this.world.educationLevelId,
      educationLevelLabel: levelCfg.label,
      currentIslandIndex: this.world.explorer.currentIslandIndex,
      totalNodes: this.world.islands.length,
      steppingIslandCount: this.world.stage.islandCount,
      nextIslandLabel: nextLabel,
      canJumpNext: nextIdx !== null,
      wrongCount: this.world.wrongCount,
      maxWrongBeforeTeleport: this.world.maxWrongBeforeTeleport,
      teleportCount: this.world.teleportCount,
      score: this.world.score,
      bestScore: Math.max(this.bestScore, this.world.score),
      streak: this.world.streak,
      muted: this.audio.isMuted(),
      highestUnlockedStage: this.highestUnlockedStage,
      activeQuiz: this.world.activeQuiz ? { ...this.world.activeQuiz } : null,
      toast: this.world.toast ? { ...this.world.toast } : null,
      endSnapshot: this.world.endSnapshot,
    });
  }

  private loop = (now: number): void => {
    const frameStart = performance.now();
    const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);

    const prevPhase = this.world.phase;
    const events = stepWorld(this.world, dt, this.bestScore);
    this.handleSimEvents(events);

    if (prevPhase !== this.world.phase) {
      this.syncBodyState(this.world.phase);
      if (this.world.phase === 'gameover') {
        this.audio.pauseAmbience();
      }
    }

    if (this.world.phase !== 'paused') {
      this.particles.update(dt);
    }

    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    renderWorld(this.ctx, this.world, this.particles, this.viewW, this.viewH);
    this.ctx.restore();

    this.emitHud(false);

    const frameCost = performance.now() - frameStart;
    if (frameCost > 6 || rawDt > 0.022) {
      this.rafId = null;
      this.timeoutId = window.setTimeout(() => {
        this.timeoutId = null;
        this.rafId = requestAnimationFrame(this.loop);
      }, 36);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };
}
