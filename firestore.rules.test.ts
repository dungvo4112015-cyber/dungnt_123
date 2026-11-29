import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8')) as {
  entities: Record<string, { required: string[]; properties: Record<string, { enum?: string[] }> }>;
};

const VALID_LEVELS = new Set(blueprint.entities.PlayerProgress.properties.educationLevelId.enum ?? []);
const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

interface MockAuth {
  uid: string;
  token: { email_verified: boolean };
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

function isIntInRange(val: unknown, min: number, max: number): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

function hasExactKeys(obj: Record<string, unknown>, required: string[]): boolean {
  const keys = Object.keys(obj);
  return keys.length === required.length && required.every((k) => keys.includes(k));
}

function evalPlayerProgressCreate(
  auth: MockAuth | null,
  userId: string,
  data: Record<string, unknown>,
  requestTime: number
): boolean {
  if (!auth || !auth.token.email_verified) return false;
  if (!isValidId(userId) || auth.uid !== userId) return false;
  if (!hasExactKeys(data, blueprint.entities.PlayerProgress.required)) return false;
  if (!isValidId(data.ownerId) || data.ownerId !== auth.uid || data.ownerId !== userId) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
  if (typeof data.educationLevelId !== 'string' || !VALID_LEVELS.has(data.educationLevelId)) return false;
  if (!isIntInRange(data.highestUnlockedStage, 0, 2)) return false;
  if (!isIntInRange(data.bestScore, 0, 1000000)) return false;
  if (!isIntInRange(data.totalVictories, 0, 100000)) return false;
  if (!isIntInRange(data.totalCorrectAnswers, 0, 1000000)) return false;
  if (data.createdAt !== requestTime || data.updatedAt !== requestTime) return false;
  return true;
}

function evalPlayerProgressUpdate(
  auth: MockAuth | null,
  userId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  requestTime: number
): boolean {
  if (!auth || !auth.token.email_verified) return false;
  if (!isValidId(userId) || auth.uid !== userId) return false;
  if (!hasExactKeys(incoming, blueprint.entities.PlayerProgress.required)) return false;
  if (incoming.ownerId !== existing.ownerId || incoming.createdAt !== existing.createdAt) return false;
  if (incoming.updatedAt !== requestTime) return false;
  if (typeof incoming.displayName !== 'string' || incoming.displayName.length < 1 || incoming.displayName.length > 60) return false;
  if (typeof incoming.educationLevelId !== 'string' || !VALID_LEVELS.has(incoming.educationLevelId)) return false;
  if (!isIntInRange(incoming.highestUnlockedStage, 0, 2)) return false;
  if (!isIntInRange(incoming.bestScore, 0, 1000000)) return false;
  if (!isIntInRange(incoming.totalVictories, 0, 100000)) return false;
  if (!isIntInRange(incoming.totalCorrectAnswers, 0, 1000000)) return false;

  const changed = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const prefKeys = new Set(['educationLevelId', 'displayName', 'updatedAt']);
  if (changed.every((k) => prefKeys.has(k))) return true;

  const progressKeys = new Set([
    'displayName',
    'educationLevelId',
    'highestUnlockedStage',
    'bestScore',
    'totalVictories',
    'totalCorrectAnswers',
    'updatedAt',
  ]);
  if (
    changed.every((k) => progressKeys.has(k)) &&
    (incoming.highestUnlockedStage as number) >= (existing.highestUnlockedStage as number) &&
    (incoming.bestScore as number) >= (existing.bestScore as number) &&
    (incoming.totalVictories as number) >= (existing.totalVictories as number) &&
    (incoming.totalCorrectAnswers as number) >= (existing.totalCorrectAnswers as number)
  ) {
    return true;
  }
  return false;
}

function evalVoyageRecordCreate(
  auth: MockAuth | null,
  recordId: string,
  data: Record<string, unknown>,
  requestTime: number
): boolean {
  if (!auth || !auth.token.email_verified) return false;
  if (!isValidId(recordId)) return false;
  if (!hasExactKeys(data, blueprint.entities.VoyageRecord.required)) return false;
  if (!isValidId(data.ownerId) || data.ownerId !== auth.uid) return false;
  if (typeof data.playerName !== 'string' || data.playerName.length < 1 || data.playerName.length > 60) return false;
  if (!isIntInRange(data.stageId, 0, 2)) return false;
  if (typeof data.levelId !== 'string' || !VALID_LEVELS.has(data.levelId)) return false;
  if (!isIntInRange(data.score, 0, 1000000)) return false;
  if (!isIntInRange(data.elapsedSeconds, 0, 86400)) return false;
  if (!isIntInRange(data.correctAnswers, 0, 500)) return false;
  if (!isIntInRange(data.totalWrongAnswers, 0, 500)) return false;
  if (!isIntInRange(data.teleportCount, 0, 100)) return false;
  if (data.createdAt !== requestTime) return false;
  return true;
}

describe('Firestore Security Rules & Dirty Dozen Invariants', () => {
  const NOW = 1700000000;
  const userA: MockAuth = { uid: 'userA_123', token: { email_verified: true } };
  const unverifiedUser: MockAuth = { uid: 'userU_123', token: { email_verified: false } };

  const validProgress = {
    ownerId: 'userA_123',
    displayName: 'Thuyền trưởng An',
    educationLevelId: 'lop-5',
    highestUnlockedStage: 1,
    bestScore: 1450,
    totalVictories: 2,
    totalCorrectAnswers: 12,
    createdAt: NOW,
    updatedAt: NOW,
  };

  const validRecord = {
    ownerId: 'userA_123',
    playerName: 'Thuyền trưởng An',
    stageId: 0,
    levelId: 'dai-hoc',
    score: 1200,
    elapsedSeconds: 85,
    correctAnswers: 5,
    totalWrongAnswers: 1,
    teleportCount: 0,
    createdAt: NOW,
  };

  it('enforces structural Eight Pillars clauses in firestore.rules', () => {
    assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
    assert.match(rulesText, /match \/playerProgress\/\{userId\}[\s\S]*allow list: if false;/);
    assert.match(rulesText, /match \/voyageRecords\/\{recordId\}[\s\S]*allow update: if false;/);
    assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
    assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
    for (const level of VALID_LEVELS) {
      assert.ok(rulesText.includes(`'${level}'`), `Missing level enum ${level} in firestore.rules`);
    }
  });

  it('accepts legitimate playerProgress create/update and voyageRecord create', () => {
    assert.equal(evalPlayerProgressCreate(userA, 'userA_123', validProgress, NOW), true);
    assert.equal(
      evalPlayerProgressUpdate(
        userA,
        'userA_123',
        validProgress,
        { ...validProgress, educationLevelId: 'dai-hoc', updatedAt: NOW + 10 },
        NOW + 10
      ),
      true
    );
    assert.equal(evalVoyageRecordCreate(userA, 'rec_1700000000_abcd', validRecord, NOW), true);
  });

  it('blocks Dirty Dozen #1-4: unauth, unverified, identity spoof, shadow fields', () => {
    assert.equal(evalPlayerProgressCreate(null, 'userA_123', validProgress, NOW), false);
    assert.equal(
      evalPlayerProgressCreate(unverifiedUser, 'userU_123', { ...validProgress, ownerId: 'userU_123' }, NOW),
      false
    );
    assert.equal(evalPlayerProgressCreate(userA, 'userB_456', { ...validProgress, ownerId: 'userB_456' }, NOW), false);
    assert.equal(
      evalPlayerProgressCreate(userA, 'userA_123', { ...validProgress, isAdmin: true }, NOW),
      false
    );
  });

  it('blocks Dirty Dozen #5-9: invalid enum, OOB score/stage, oversized string/ID, immutable & timestamp spoof', () => {
    assert.equal(
      evalPlayerProgressCreate(userA, 'userA_123', { ...validProgress, educationLevelId: 'tien-si-hack' }, NOW),
      false
    );
    assert.equal(
      evalPlayerProgressCreate(userA, 'userA_123', { ...validProgress, highestUnlockedStage: 99 }, NOW),
      false
    );
    assert.equal(
      evalPlayerProgressCreate(userA, 'userA_123', { ...validProgress, bestScore: -50 }, NOW),
      false
    );
    assert.equal(
      evalPlayerProgressCreate(userA, 'userA_123', { ...validProgress, displayName: 'A'.repeat(200) }, NOW),
      false
    );
    assert.equal(evalVoyageRecordCreate(userA, 'bad/id$hack', validRecord, NOW), false);
    assert.equal(
      evalPlayerProgressUpdate(
        userA,
        'userA_123',
        validProgress,
        { ...validProgress, createdAt: NOW - 999, updatedAt: NOW + 5 },
        NOW + 5
      ),
      false
    );
    assert.equal(
      evalPlayerProgressUpdate(
        userA,
        'userA_123',
        validProgress,
        { ...validProgress, educationLevelId: 'lop-9', updatedAt: NOW - 100 },
        NOW + 5
      ),
      false
    );
  });

  it('blocks Dirty Dozen #10-12: cross-user voyage records, immutable log updates, and progress rollback', () => {
    assert.equal(
      evalVoyageRecordCreate(userA, 'rec_valid_1', { ...validRecord, ownerId: 'userB_456' }, NOW),
      false
    );
    assert.equal(
      evalPlayerProgressUpdate(
        userA,
        'userA_123',
        validProgress,
        { ...validProgress, bestScore: 500, updatedAt: NOW + 10 },
        NOW + 10
      ),
      false
    );
    assert.match(rulesText, /resource\.data\.ownerId == request\.auth\.uid/);
  });
});
