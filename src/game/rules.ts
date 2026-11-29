import { STAGES } from './levels';
import { normalizePromptKey } from './mathGenerator';
import { getEducationLevelConfig, pickNextQuestion } from './questions';
import { EndOfRunSnapshot, QuestionFormat, QuizQuestion, SimEvent, SimWorld } from './types';

export const MAX_DT = 0.05;

const UNIT_SUFFIX_REGEX =
  /\s*(cm2|cm²|cm3|cm³|dm3|dm³|cm|dm|km\/giờ|km\/h|km|m|kg|g|phút|giờ|độ|°|quả|cách|cạnh|chiếc|viên bi|viên|bút chì|bông hoa|bông|quyển vở|quyển)\s*$/i;

export function normalizeMathAnswer(raw: string): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, ' ');

  // Allow optional "x = 5" or "y = 7" prefixes
  s = s.replace(/^[a-z]\s*=\s*/, '');
  // Strip common Vietnamese trailing measurement units
  s = s.replace(UNIT_SUFFIX_REGEX, '').trim();
  // Remove spaces around operators for expressions like "- 2 / 3"
  s = s.replace(/\s*\/\s*/g, '/').replace(/^-\s+/, '-');
  return s;
}

function parseNumericValue(normalized: string): number | null {
  if (!normalized) return null;
  if (/^-?\d+(\.\d+)?$/.test(normalized)) {
    const val = Number(normalized);
    return Number.isFinite(val) ? val : null;
  }
  const fracMatch = normalized.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && Math.abs(den) > 1e-12) {
      return num / den;
    }
  }
  return null;
}

export function isWrittenAnswerCorrect(question: QuizQuestion, rawInput: string): boolean {
  if (question.format !== 'written' || !question.acceptedAnswers?.length) return false;
  const userNorm = normalizeMathAnswer(rawInput);
  if (!userNorm) return false;
  const userNum = parseNumericValue(userNorm);

  for (const accepted of question.acceptedAnswers) {
    const accNorm = normalizeMathAnswer(accepted);
    if (userNorm === accNorm) return true;
    const accNum = parseNumericValue(accNorm);
    if (userNum !== null && accNum !== null && Math.abs(userNum - accNum) < 1e-6) {
      return true;
    }
  }
  return false;
}

export function canJumpToNextIsland(world: SimWorld): boolean {
  if (world.phase !== 'playing') return false;
  if (world.activeQuiz !== null) return false;
  if (world.explorer.motion !== 'idle') return false;
  const cur = world.islands[world.explorer.currentIslandIndex];
  if (!cur || !cur.cleared) return false;
  return world.explorer.currentIslandIndex < world.islands.length - 1;
}

export function getNextIslandIndex(world: SimWorld): number | null {
  if (!canJumpToNextIsland(world)) return null;
  return world.explorer.currentIslandIndex + 1;
}

/**
 * Initiates a parabolic jump from the current cleared island to the next island ahead.
 */
export function startJumpToNextIsland(world: SimWorld): SimEvent[] {
  const events: SimEvent[] = [];
  if (!canJumpToNextIsland(world)) return events;

  const fromIdx = world.explorer.currentIslandIndex;
  const toIdx = fromIdx + 1;
  const fromNode = world.islands[fromIdx];
  const toNode = world.islands[toIdx];

  const ex = world.explorer;
  ex.motion = 'jumping';
  ex.targetIslandIndex = toIdx;
  ex.motionProgress = 0;
  ex.motionDuration = 0.56;
  ex.fromX = fromNode.x;
  ex.fromY = fromNode.y;
  ex.toX = toNode.x;
  ex.toY = toNode.y;
  ex.facing = toNode.x >= fromNode.x ? 1 : -1;
  ex.scaleX = 0.82;
  ex.scaleY = 1.24;

  events.push({ kind: 'jump', x: fromNode.x, y: fromNode.y, intensity: 0.7 });
  return events;
}

function openQuizForIsland(world: SimWorld, islandIndex: number, rngVal: number): SimEvent {
  // Each 5-island stage blends 3 Trắc nghiệm (Đảo 1, 2, 4) and 2 Tự luận (Đảo 3, 5)
  const preferredFormat: QuestionFormat =
    islandIndex === 3 || islandIndex === 5 ? 'written' : 'multiple-choice';
  const question = pickNextQuestion(
    world.educationLevelId,
    world.usedQuestionIds,
    rngVal,
    preferredFormat,
    world.seenQuestionPrompts
  );
  world.usedQuestionIds.push(question.id);
  world.seenQuestionPrompts.add(normalizePromptKey(question.prompt));
  world.activeQuiz = {
    islandIndex,
    question,
    selectedChoice: null,
    submittedText: null,
    result: 'pending',
    feedbackText: '',
    resolveTimer: 0,
  };
  const node = world.islands[islandIndex];
  return { kind: 'quiz_open', x: node.x, y: node.y, intensity: 0.5 };
}

function resolveQuizOutcome(world: SimWorld, isCorrect: boolean): SimEvent[] {
  const events: SimEvent[] = [];
  const quiz = world.activeQuiz;
  if (!quiz) return events;

  const node = world.islands[quiz.islandIndex];
  const isWritten = quiz.question.format === 'written';

  if (isCorrect) {
    quiz.result = 'correct';
    quiz.resolveTimer = 0.85;
    node.cleared = true;
    world.correctAnswers += 1;
    world.streak += 1;
    const basePts = isWritten ? 200 : 150;
    const pts = basePts + Math.min(5, world.streak - 1) * 30;
    world.score += pts;
    quiz.feedbackText = `Chính xác! +${pts} điểm — Sẵn sàng nhảy tiếp!`;
    world.toast = {
      text: `Đúng rồi! Bạn đã chinh phục ${node.label} (+${pts} điểm).`,
      tone: 'success',
      timer: 2.2,
    };
    events.push({ kind: 'answer_correct', x: node.x, y: node.y, intensity: world.streak });
  } else {
    world.wrongCount += 1;
    world.totalWrongAnswers += 1;
    world.streak = 0;
    world.trauma = Math.min(1, world.trauma + 0.55);
    world.explorer.hitFlashTimer = 0.14;

    const answerReveal =
      isWritten && quiz.question.displayAnswer ? ` Đáp án đúng: ${quiz.question.displayAnswer}.` : '';

    if (world.wrongCount > world.maxWrongBeforeTeleport) {
      quiz.result = 'teleport';
      quiz.resolveTimer = 1.3;
      quiz.feedbackText = `Đã trả lời sai quá 5 lần!${answerReveal} Dịch chuyển về lại Hòn Đảo Chính!`;
      events.push({ kind: 'answer_wrong', x: node.x, y: node.y, intensity: 1 });
    } else {
      const fallbackIdx = Math.max(0, quiz.islandIndex - 2);
      const fallbackLabel = world.islands[fallbackIdx].label;
      quiz.result = 'wrong';
      quiz.resolveTimer = 1.25;
      quiz.feedbackText = `Sai rồi!${answerReveal} Lùi 2 hòn đảo về ${fallbackLabel} (Sai ${world.wrongCount}/${world.maxWrongBeforeTeleport}).`;
      events.push({ kind: 'answer_wrong', x: node.x, y: node.y, intensity: 0.8 });
    }
  }

  return events;
}

/**
 * Processes a player's multiple-choice answer (0..3) to the currently open island quiz.
 */
export function submitQuizAnswer(world: SimWorld, choiceIndex: number): SimEvent[] {
  const quiz = world.activeQuiz;
  if (
    !quiz ||
    quiz.result !== 'pending' ||
    world.phase !== 'playing' ||
    quiz.question.format !== 'multiple-choice'
  ) {
    return [];
  }

  quiz.selectedChoice = choiceIndex;
  return resolveQuizOutcome(world, choiceIndex === quiz.question.correctIndex);
}

/**
 * Processes a player's free-response (tự luận) Math answer to the currently open island quiz.
 */
export function submitWrittenQuizAnswer(world: SimWorld, rawAnswer: string): SimEvent[] {
  const quiz = world.activeQuiz;
  if (
    !quiz ||
    quiz.result !== 'pending' ||
    world.phase !== 'playing' ||
    quiz.question.format !== 'written'
  ) {
    return [];
  }

  const trimmed = rawAnswer.trim();
  if (!trimmed) return [];

  quiz.submittedText = trimmed;
  return resolveQuizOutcome(world, isWrittenAnswerCorrect(quiz.question, trimmed));
}

function beginKnockback(world: SimWorld, targetIdx: number): SimEvent {
  const fromNode = world.islands[world.explorer.currentIslandIndex];
  const toNode = world.islands[targetIdx];

  for (let i = targetIdx + 1; i < world.islands.length; i++) {
    world.islands[i].cleared = false;
  }
  world.islands[targetIdx].cleared = true;

  const ex = world.explorer;
  ex.motion = 'knockback';
  ex.targetIslandIndex = targetIdx;
  ex.motionProgress = 0;
  ex.motionDuration = 0.72;
  ex.fromX = fromNode.x;
  ex.fromY = fromNode.y;
  ex.toX = toNode.x;
  ex.toY = toNode.y;
  ex.facing = -1;
  ex.scaleX = 0.78;
  ex.scaleY = 1.24;

  world.toast = {
    text: `Lùi 2 đảo về ${toNode.label}! (Sai ${world.wrongCount}/${world.maxWrongBeforeTeleport})`,
    tone: 'warning',
    timer: 2.8,
  };

  return { kind: 'knockback_start', x: fromNode.x, y: fromNode.y, intensity: 0.8 };
}

function beginTeleportHome(world: SimWorld): SimEvent {
  const fromNode = world.islands[world.explorer.currentIslandIndex];
  const homeNode = world.islands[0];

  for (let i = 1; i < world.islands.length; i++) {
    world.islands[i].cleared = false;
  }
  world.islands[0].cleared = true;
  world.wrongCount = 0;
  world.teleportCount += 1;

  const ex = world.explorer;
  ex.motion = 'teleporting';
  ex.targetIslandIndex = 0;
  ex.motionProgress = 0;
  ex.motionDuration = 0.95;
  ex.fromX = fromNode.x;
  ex.fromY = fromNode.y;
  ex.toX = homeNode.x;
  ex.toY = homeNode.y;
  ex.facing = 1;
  ex.teleportPhase = 0;

  world.trauma = Math.min(1, world.trauma + 0.75);
  world.toast = {
    text: 'Đã sai quá 5 lần! Dịch chuyển về lại Hòn Đảo Chính.',
    tone: 'danger',
    timer: 3.4,
  };

  return { kind: 'teleport_home', x: fromNode.x, y: fromNode.y, intensity: 1 };
}

function buildVictorySnapshot(world: SimWorld, previousBest: number): EndOfRunSnapshot {
  const timeBonus = Math.max(0, Math.round((150 - world.elapsedPlayTime) * 5));
  const cleanBonus = world.totalWrongAnswers === 0 ? 400 : 0;
  world.score += 500 + timeBonus + cleanBonus;

  const level = getEducationLevelConfig(world.educationLevelId);
  return {
    outcome: 'victory',
    stageId: world.stage.id,
    stageName: world.stage.name,
    levelId: level.id,
    levelLabel: level.label,
    score: world.score,
    bestScore: Math.max(previousBest, world.score),
    elapsedSeconds: Math.round(world.elapsedPlayTime),
    correctAnswers: world.correctAnswers,
    totalWrongAnswers: world.totalWrongAnswers,
    teleportCount: world.teleportCount,
    islandsCleared: world.stage.islandCount,
    nextStageUnlocked: world.stage.id < STAGES.length - 1,
  };
}

/**
 * Pure simulation step for the island-hopping quiz game.
 */
export function stepWorld(
  world: SimWorld,
  rawDt: number,
  previousBestScore = 0,
  rngVal = Math.random()
): SimEvent[] {
  const events: SimEvent[] = [];
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
  world.time += dt;

  if (world.phase !== 'paused') {
    for (const gull of world.gulls) {
      gull.x += gull.vx * dt;
      gull.y += gull.vy * dt + Math.sin(world.time * 1.5 + gull.wingPhase) * 8 * dt;
      gull.wingPhase += dt * 5.2;
      if (gull.x > world.worldWidth + 120) gull.x = -120;
      if (gull.y < 50) gull.y = world.worldHeight - 70;
      if (gull.y > world.worldHeight - 50) gull.y = 70;
    }
  }

  if (world.phase === 'title') {
    world.titleTourPhase += dt * 0.16;
    const tourT = 0.5 - 0.5 * Math.cos(world.titleTourPhase);
    const startCam = world.islands[Math.min(2, world.islands.length - 1)].x;
    const endCam = world.islands[Math.max(0, world.islands.length - 2)].x - 160;
    world.cameraX = startCam + (endCam - startCam) * tourT;
    world.cameraY = world.worldHeight * 0.5 + Math.sin(world.titleTourPhase * 1.3) * 35;
    return events;
  }

  if (world.phase !== 'playing') return events;

  world.elapsedPlayTime += dt;
  world.trauma = Math.max(0, world.trauma - dt * 2.1);

  if (world.toast) {
    world.toast.timer -= dt;
    if (world.toast.timer <= 0) world.toast = null;
  }

  const ex = world.explorer;
  if (ex.hitFlashTimer > 0) ex.hitFlashTimer = Math.max(0, ex.hitFlashTimer - dt);
  ex.scaleX += (1 - ex.scaleX) * Math.min(1, dt * 10);
  ex.scaleY += (1 - ex.scaleY) * Math.min(1, dt * 10);

  if (world.activeQuiz && world.activeQuiz.result !== 'pending') {
    world.activeQuiz.resolveTimer -= dt;
    if (world.activeQuiz.resolveTimer <= 0) {
      const res = world.activeQuiz.result;
      const islandIdx = world.activeQuiz.islandIndex;
      world.activeQuiz = null;

      if (res === 'wrong') {
        const backIdx = Math.max(0, islandIdx - 2);
        events.push(beginKnockback(world, backIdx));
      } else if (res === 'teleport') {
        events.push(beginTeleportHome(world));
      }
    }
  }

  if (ex.motion === 'jumping' || ex.motion === 'knockback') {
    ex.motionProgress = Math.min(1, ex.motionProgress + dt / ex.motionDuration);
    const t = ex.motionProgress;
    const smoothT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    ex.x = ex.fromX + (ex.toX - ex.fromX) * smoothT;
    ex.y = ex.fromY + (ex.toY - ex.fromY) * smoothT;
    const peakHeight = ex.motion === 'knockback' ? 140 : 95;
    ex.z = 4 * peakHeight * t * (1 - t);

    if (ex.motionProgress >= 1) {
      const wasJumping = ex.motion === 'jumping';
      ex.motion = 'idle';
      ex.currentIslandIndex = ex.targetIslandIndex;
      ex.x = ex.toX;
      ex.y = ex.toY;
      ex.z = 0;
      ex.facing = 1;
      ex.scaleX = 1.24;
      ex.scaleY = 0.78;

      const landed = world.islands[ex.currentIslandIndex];
      events.push({ kind: 'land', x: landed.x, y: landed.y, intensity: 0.7 });

      if (wasJumping) {
        if (landed.role === 'shore') {
          landed.cleared = true;
          world.outcome = 'victory';
          world.phase = 'gameover';
          world.endSnapshot = buildVictorySnapshot(world, previousBestScore);
          events.push({ kind: 'victory', x: landed.x, y: landed.y, intensity: 1 });
        } else if (landed.role === 'stepping' && !landed.cleared) {
          events.push(openQuizForIsland(world, landed.index, rngVal));
        }
      }
    }
  } else if (ex.motion === 'teleporting') {
    ex.motionProgress = Math.min(1, ex.motionProgress + dt / ex.motionDuration);
    ex.teleportPhase = ex.motionProgress;
    if (ex.motionProgress < 0.48) {
      const shrink = 1 - ex.motionProgress / 0.48;
      ex.scaleX = Math.max(0.05, shrink);
      ex.scaleY = Math.max(0.05, 1 + (1 - shrink) * 0.6);
      ex.z = (1 - shrink) * 35;
    } else {
      ex.x = ex.toX;
      ex.y = ex.toY;
      const grow = (ex.motionProgress - 0.48) / 0.52;
      ex.scaleX = Math.min(1.1, Math.max(0.05, grow));
      ex.scaleY = Math.min(1.1, Math.max(0.05, grow));
      ex.z = (1 - grow) * 35;
    }

    if (ex.motionProgress >= 1) {
      ex.motion = 'idle';
      ex.currentIslandIndex = 0;
      ex.targetIslandIndex = 0;
      ex.x = world.islands[0].x;
      ex.y = world.islands[0].y;
      ex.z = 0;
      ex.scaleX = 1.18;
      ex.scaleY = 0.84;
      ex.teleportPhase = 0;
      events.push({ kind: 'land', x: ex.x, y: ex.y, intensity: 0.9 });
    }
  }

  const lookAheadX = ex.currentIslandIndex < world.islands.length - 1 ? 150 : 0;
  const targetCamX = ex.x + lookAheadX;
  const targetCamY = ex.y;
  world.cameraX += (targetCamX - world.cameraX) * Math.min(1, dt * 5.2);
  world.cameraY += (targetCamY - world.cameraY) * Math.min(1, dt * 4.5);

  return events;
}
