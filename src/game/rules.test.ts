import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorldForStage, STAGES } from './levels';
import { normalizePromptKey } from './mathGenerator';
import { EDUCATION_LEVELS, pickNextQuestion, QUESTION_BANK } from './questions';
import {
  canJumpToNextIsland,
  isWrittenAnswerCorrect,
  normalizeMathAnswer,
  startJumpToNextIsland,
  stepWorld,
  submitQuizAnswer,
  submitWrittenQuizAnswer,
} from './rules';
import { SimWorld } from './types';

function advanceSeconds(world: SimWorld, seconds: number, rngVal = 0.25): void {
  const steps = Math.ceil(seconds / (1 / 60));
  for (let i = 0; i < steps; i++) {
    stepWorld(world, 1 / 60, 0, rngVal);
  }
}

function answerActiveQuizCorrectly(world: SimWorld): void {
  const q = world.activeQuiz?.question;
  assert.ok(q, 'Expected an active quiz to answer');
  if (q.format === 'written') {
    const validAnswer = q.acceptedAnswers?.[0] ?? q.displayAnswer ?? '';
    assert.ok(validAnswer.length > 0, `Written question ${q.id} must have an accepted answer`);
    submitWrittenQuizAnswer(world, validAnswer);
  } else {
    assert.ok(typeof q.correctIndex === 'number', `MCQ question ${q.id} must have correctIndex`);
    submitQuizAnswer(world, q.correctIndex);
  }
}

function answerActiveQuizWrongly(world: SimWorld): void {
  const q = world.activeQuiz?.question;
  assert.ok(q, 'Expected an active quiz to answer wrongly');
  if (q.format === 'written') {
    submitWrittenQuizAnswer(world, '999999999');
  } else {
    assert.ok(typeof q.correctIndex === 'number', `MCQ question ${q.id} must have correctIndex`);
    submitQuizAnswer(world, (q.correctIndex + 1) % 4);
  }
}

test('all 13 education levels (Lớp 1 to Đại học) have 100% Math-only MCQ + Written questions and 3 stages × 5 islands', () => {
  assert.equal(STAGES.length, 3, 'Each grade must have 3 stages (Màn 1, Màn 2, Màn 3)');
  for (let i = 0; i < STAGES.length; i++) {
    assert.equal(STAGES[i].id, i);
    assert.equal(STAGES[i].name, `Màn ${i + 1}`);
    assert.equal(STAGES[i].islandCount, 5, `Stage ${i + 1} must have exactly 5 stepping islands`);
    assert.ok(STAGES[i].difficultyLabel.length > 0);
  }

  assert.equal(EDUCATION_LEVELS.length, 13, 'Must provide Lớp 1 through Lớp 12 plus Đại học');
  assert.equal(EDUCATION_LEVELS[0].id, 'lop-1');
  assert.equal(EDUCATION_LEVELS[12].id, 'dai-hoc');

  const seenIds = new Set<string>();
  for (const level of EDUCATION_LEVELS) {
    const levelQuestions = QUESTION_BANK.filter((q) => q.levelId === level.id);
    const mcqQuestions = levelQuestions.filter((q) => q.format === 'multiple-choice');
    const writtenQuestions = levelQuestions.filter((q) => q.format === 'written');

    assert.ok(
      mcqQuestions.length >= 10,
      `Level ${level.label} should have at least 10 multiple-choice Math questions (found ${mcqQuestions.length})`
    );
    assert.ok(
      writtenQuestions.length >= 4,
      `Level ${level.label} should have at least 4 written (Tự luận) Math questions (found ${writtenQuestions.length})`
    );

    for (const q of levelQuestions) {
      assert.ok(!seenIds.has(q.id), `Duplicate question id: ${q.id}`);
      seenIds.add(q.id);
      assert.ok(q.category.startsWith('Toán · '), `Question ${q.id} must be Math-only, got ${q.category}`);
      assert.ok(q.prompt.trim().length > 5);

      if (q.format === 'multiple-choice') {
        assert.ok(Array.isArray(q.choices) && q.choices.length === 4, `MCQ ${q.id} must have 4 choices`);
        assert.ok(
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3,
          `MCQ ${q.id} must have valid correctIndex`
        );
        for (const c of q.choices) {
          assert.ok(c.trim().length > 0);
        }
      } else {
        assert.ok(
          Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length >= 1,
          `Written question ${q.id} must define acceptedAnswers`
        );
        assert.ok(
          typeof q.displayAnswer === 'string' && q.displayAnswer.trim().length > 0,
          `Written question ${q.id} must define displayAnswer`
        );
      }
    }
  }
});

test('normalizeMathAnswer and isWrittenAnswerCorrect accept decimals, fractions, units, and variable prefixes', () => {
  assert.equal(normalizeMathAnswer('  3,5  '), '3.5');
  assert.equal(normalizeMathAnswer('x = −12'), '-12');
  assert.equal(normalizeMathAnswer('25 cm²'), '25');
  assert.equal(normalizeMathAnswer(' 1 / 2 '), '1/2');

  const decimalQ = {
    id: 'test-dec',
    levelId: 'lop-5' as const,
    format: 'written' as const,
    category: 'Toán · Thập phân',
    prompt: 'Tính 1,5 + 2',
    acceptedAnswers: ['3.5', '7/2'],
    displayAnswer: '3,5',
  };
  assert.equal(isWrittenAnswerCorrect(decimalQ, '3,5'), true);
  assert.equal(isWrittenAnswerCorrect(decimalQ, '3.50'), true);
  assert.equal(isWrittenAnswerCorrect(decimalQ, '7/2'), true);
  assert.equal(isWrittenAnswerCorrect(decimalQ, 'x = 3,5'), true);
  assert.equal(isWrittenAnswerCorrect(decimalQ, '3.6'), false);
  assert.equal(isWrittenAnswerCorrect(decimalQ, '   '), false);
});

test('island quiz draws Mathematics questions strictly from selected level and serves Tự luận on Islands 3 and 5', () => {
  for (const levelId of ['lop-1', 'lop-9', 'dai-hoc'] as const) {
    const world = buildWorldForStage(0, 'playing', levelId);
    for (let island = 1; island <= 5; island++) {
      startJumpToNextIsland(world);
      advanceSeconds(world, 0.7, island * 0.13);
      assert.ok(world.activeQuiz !== null);
      assert.equal(world.activeQuiz?.question.levelId, levelId);
      assert.ok(world.activeQuiz?.question.category.startsWith('Toán · '));

      const expectedFormat = island === 3 || island === 5 ? 'written' : 'multiple-choice';
      assert.equal(
        world.activeQuiz?.question.format,
        expectedFormat,
        `Island ${island} should be ${expectedFormat} for ${levelId}`
      );

      answerActiveQuizCorrectly(world);
      advanceSeconds(world, 0.9);
    }
  }
});

test('jumping from Main Island to Island 1 opens a Math quiz and blocks advancing until answered correctly', () => {
  const world = buildWorldForStage(0, 'playing');
  assert.equal(world.explorer.currentIslandIndex, 0);
  assert.equal(canJumpToNextIsland(world), true);

  const jumpEvents = startJumpToNextIsland(world);
  assert.ok(jumpEvents.some((e) => e.kind === 'jump'));
  advanceSeconds(world, 0.7);

  assert.equal(world.explorer.currentIslandIndex, 1);
  assert.ok(world.activeQuiz !== null, 'Landing on uncleared Island 1 must open a question');
  assert.equal(world.activeQuiz?.islandIndex, 1);
  assert.equal(canJumpToNextIsland(world), false, 'Cannot jump forward while question is unanswered');

  answerActiveQuizCorrectly(world);
  assert.equal(world.islands[1].cleared, true);
  assert.ok(world.score >= 150);

  advanceSeconds(world, 0.9);
  assert.equal(world.activeQuiz, null);
  assert.equal(canJumpToNextIsland(world), true, 'Cleared island allows jumping to Island 2');
});

test('wrong answer (including Tự luận on Island 3 or MCQ on Island 4) pushes explorer back 2 islands', () => {
  const world = buildWorldForStage(0, 'playing', 'lop-5');

  // Advance cleanly through Islands 1, 2, 3 and land on Island 4
  for (let target = 1; target <= 4; target++) {
    startJumpToNextIsland(world);
    advanceSeconds(world, 0.7, target * 0.13);
    assert.equal(world.explorer.currentIslandIndex, target);
    assert.ok(world.activeQuiz !== null);
    if (target < 4) {
      answerActiveQuizCorrectly(world);
      advanceSeconds(world, 0.9);
    }
  }

  // On Island 4, answer WRONGLY
  answerActiveQuizWrongly(world);
  assert.equal(world.wrongCount, 1);
  assert.equal(world.activeQuiz?.result, 'wrong');

  advanceSeconds(world, 2.0);
  assert.equal(world.activeQuiz, null);
  assert.equal(world.explorer.currentIslandIndex, 2, 'Wrong answer on Island 4 must push back 2 islands to Island 2');
  assert.equal(world.islands[2].cleared, true, 'Landing island remains cleared so player can jump again');
  assert.equal(world.islands[3].cleared, false, 'Island 3 ahead is reset so player must re-answer to regain progress');
});

test('failing more than 5 times (> 5 wrong answers) teleports explorer back to Main Island (index 0)', () => {
  const world = buildWorldForStage(0, 'playing', 'lop-6');

  for (let i = 1; i <= 3; i++) {
    startJumpToNextIsland(world);
    advanceSeconds(world, 0.7, i * 0.17);
    answerActiveQuizCorrectly(world);
    advanceSeconds(world, 0.9);
  }
  assert.equal(world.explorer.currentIslandIndex, 3);

  // Set wrongCount to 5, then fail on Island 4 (6th mistake -> > 5!)
  world.wrongCount = 5;
  startJumpToNextIsland(world);
  advanceSeconds(world, 0.7, 0.41);
  assert.equal(world.explorer.currentIslandIndex, 4);

  answerActiveQuizWrongly(world);
  assert.equal(world.wrongCount, 6, '6th mistake exceeds 5');
  assert.equal(world.activeQuiz?.result, 'teleport');

  advanceSeconds(world, 2.3);
  assert.equal(world.explorer.currentIslandIndex, 0, 'Exceeding 5 wrong answers must teleport explorer back to Đảo Chính (0)');
  assert.equal(world.wrongCount, 0, 'Wrong counter resets to 0 after teleporting back to Main Island');
  assert.equal(world.teleportCount, 1);
  assert.equal(world.islands[1].cleared, false);
  assert.equal(world.islands[2].cleared, false);
});

test('clearing all 5 stepping islands (3 MCQ + 2 Tự luận) and jumping to the Shore triggers victory', () => {
  const world = buildWorldForStage(0, 'playing', 'lop-10');
  const steppingCount = world.stage.islandCount;
  assert.equal(steppingCount, 5);

  for (let i = 1; i <= steppingCount; i++) {
    startJumpToNextIsland(world);
    advanceSeconds(world, 0.7, i * 0.09);
    assert.ok(world.activeQuiz !== null);
    answerActiveQuizCorrectly(world);
    advanceSeconds(world, 0.9);
  }

  // Final leap onto Bờ Đích
  assert.equal(world.explorer.currentIslandIndex, steppingCount);
  startJumpToNextIsland(world);
  advanceSeconds(world, 0.7);

  assert.equal(world.explorer.currentIslandIndex, steppingCount + 1);
  assert.equal(world.outcome, 'victory');
  assert.equal(world.phase, 'gameover');
  assert.ok(world.endSnapshot !== null);
  assert.equal(world.endSnapshot?.nextStageUnlocked, true);
});

test('pickNextQuestion NEVER repeats a prompt across 60 consecutive questions for every one of the 13 grades', () => {
  for (const level of EDUCATION_LEVELS) {
    const seen = new Set<string>();
    const usedIds: string[] = [];
    const seenLocal = new Set<string>();

    for (let i = 0; i < 60; i++) {
      const format = i % 2 === 0 ? 'multiple-choice' : 'written';
      const q = pickNextQuestion(level.id, usedIds, (i * 0.173) % 1, format, seen);
      usedIds.push(q.id);
      const norm = normalizePromptKey(q.prompt);

      assert.equal(
        seenLocal.has(norm),
        false,
        `Duplicate prompt detected at #${i} for ${level.label}: "${q.prompt}"`
      );
      seenLocal.add(norm);

      assert.equal(q.levelId, level.id);
      assert.equal(q.format, format);
      assert.ok(q.category.startsWith('Toán · '), `Non-Math category: ${q.category}`);

      if (format === 'multiple-choice') {
        assert.ok(Array.isArray(q.choices) && q.choices.length === 4);
        assert.equal(
          new Set(q.choices).size,
          4,
          `Duplicate choices in generated MCQ for ${level.label}: ${JSON.stringify(q.choices)}`
        );
        assert.ok(typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3);
      } else {
        assert.ok(Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.length >= 1);
        assert.equal(
          isWrittenAnswerCorrect(q, q.acceptedAnswers[0]),
          true,
          `Generated written question ${q.id} failed self-check for answer ${q.acceptedAnswers[0]}`
        );
      }
    }
    assert.equal(seenLocal.size, 60);
  }
});

test('playing 6 back-to-back stages/replays on the same grade yields 30 strictly unique Math questions', () => {
  const sharedSeen = new Set<string>();
  const askedPrompts: string[] = [];

  for (let run = 0; run < 6; run++) {
    const world = buildWorldForStage(run % STAGES.length, 'playing', 'lop-5', sharedSeen);
    for (let island = 1; island <= world.stage.islandCount; island++) {
      startJumpToNextIsland(world);
      advanceSeconds(world, 0.7, ((run * 7 + island) * 0.19) % 1);
      assert.ok(world.activeQuiz !== null);
      askedPrompts.push(normalizePromptKey(world.activeQuiz.question.prompt));
      answerActiveQuizCorrectly(world);
      advanceSeconds(world, 0.9);
    }
  }

  assert.equal(askedPrompts.length, 30);
  assert.equal(new Set(askedPrompts).size, 30, 'All 30 Math questions across 6 runs must be 100% distinct');
});
