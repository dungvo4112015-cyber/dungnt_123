import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { STAGES } from '../game/levels';
import { isValidEducationLevelId } from '../game/questions';
import { EducationLevelId, EndOfRunSnapshot } from '../game/types';

export interface CloudPlayerProgress {
  ownerId: string;
  displayName: string;
  educationLevelId: EducationLevelId;
  highestUnlockedStage: number;
  bestScore: number;
  totalVictories: number;
  totalCorrectAnswers: number;
}

export interface CloudVoyageRecord {
  id: string;
  ownerId: string;
  playerName: string;
  stageId: number;
  levelId: EducationLevelId;
  score: number;
  elapsedSeconds: number;
  correctAnswers: number;
  totalWrongAnswers: number;
  teleportCount: number;
  createdAtMs: number;
}

export function sanitizeDisplayName(rawName: string | null | undefined): string {
  const cleaned = (rawName ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Thuyền trưởng';
  return cleaned.slice(0, 60);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function createSafeRecordId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `rec_${Date.now()}_${rand}`;
}

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return Date.now();
}

export function subscribePlayerProgress(
  uid: string,
  onData: (progress: CloudPlayerProgress | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const path = `playerProgress/${uid}`;
  const ref = doc(db, 'playerProgress', uid);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      const rawLevel = typeof d.educationLevelId === 'string' ? d.educationLevelId : 'lop-1';
      onData({
        ownerId: typeof d.ownerId === 'string' ? d.ownerId : uid,
        displayName: sanitizeDisplayName(typeof d.displayName === 'string' ? d.displayName : undefined),
        educationLevelId: isValidEducationLevelId(rawLevel) ? rawLevel : 'lop-1',
        highestUnlockedStage: clampInt(Number(d.highestUnlockedStage ?? 0), 0, STAGES.length - 1),
        bestScore: clampInt(Number(d.bestScore ?? 0), 0, 1000000),
        totalVictories: clampInt(Number(d.totalVictories ?? 0), 0, 100000),
        totalCorrectAnswers: clampInt(Number(d.totalCorrectAnswers ?? 0), 0, 1000000),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (formatted) {
        onError(formatted instanceof Error ? formatted.message : String(formatted));
      }
    }
  );
}

export function subscribeVoyageRecords(
  uid: string,
  onData: (records: CloudVoyageRecord[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const path = 'voyageRecords';
  const q = query(collection(db, 'voyageRecords'), where('ownerId', '==', uid), limit(25));

  return onSnapshot(
    q,
    (snap) => {
      const items: CloudVoyageRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawLevel = typeof d.levelId === 'string' ? d.levelId : 'lop-1';
        return {
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : uid,
          playerName: sanitizeDisplayName(typeof d.playerName === 'string' ? d.playerName : undefined),
          stageId: clampInt(Number(d.stageId ?? 0), 0, STAGES.length - 1),
          levelId: isValidEducationLevelId(rawLevel) ? rawLevel : 'lop-1',
          score: clampInt(Number(d.score ?? 0), 0, 1000000),
          elapsedSeconds: clampInt(Number(d.elapsedSeconds ?? 0), 0, 86400),
          correctAnswers: clampInt(Number(d.correctAnswers ?? 0), 0, 500),
          totalWrongAnswers: clampInt(Number(d.totalWrongAnswers ?? 0), 0, 500),
          teleportCount: clampInt(Number(d.teleportCount ?? 0), 0, 100),
          createdAtMs: timestampToMs(d.createdAt),
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items.slice(0, 10));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (formatted) {
        onError(formatted instanceof Error ? formatted.message : String(formatted));
      }
    }
  );
}

export async function savePreferredLevelToCloud(
  user: User,
  levelId: EducationLevelId,
  localUnlockedStage: number,
  localBestScore: number
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `playerProgress/${user.uid}`;
  const ref = doc(db, 'playerProgress', user.uid);
  const displayName = sanitizeDisplayName(user.displayName);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName,
        educationLevelId: levelId,
        highestUnlockedStage: clampInt(localUnlockedStage, 0, STAGES.length - 1),
        bestScore: clampInt(localBestScore, 0, 1000000),
        totalVictories: 0,
        totalCorrectAnswers: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        educationLevelId: levelId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveVictoryToCloud(
  user: User,
  snapshot: EndOfRunSnapshot,
  localUnlockedStage: number,
  localBestScore: number
): Promise<void> {
  if (!user.emailVerified) return;
  const displayName = sanitizeDisplayName(user.displayName);
  const recordId = createSafeRecordId();
  const recordPath = `voyageRecords/${recordId}`;

  try {
    await setDoc(doc(db, 'voyageRecords', recordId), {
      ownerId: user.uid,
      playerName: displayName,
      stageId: clampInt(snapshot.stageId, 0, STAGES.length - 1),
      levelId: snapshot.levelId,
      score: clampInt(snapshot.score, 0, 1000000),
      elapsedSeconds: clampInt(snapshot.elapsedSeconds, 0, 86400),
      correctAnswers: clampInt(snapshot.correctAnswers, 0, 500),
      totalWrongAnswers: clampInt(snapshot.totalWrongAnswers, 0, 500),
      teleportCount: clampInt(snapshot.teleportCount, 0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, recordPath);
  }

  const progressPath = `playerProgress/${user.uid}`;
  const progressRef = doc(db, 'playerProgress', user.uid);

  try {
    const existing = await getDoc(progressRef);
    const unlockedStage = clampInt(localUnlockedStage, 0, STAGES.length - 1);
    const nextBest = clampInt(Math.max(localBestScore, snapshot.score), 0, 1000000);
    const earnedCorrect = clampInt(snapshot.correctAnswers, 0, 500);

    if (!existing.exists()) {
      await setDoc(progressRef, {
        ownerId: user.uid,
        displayName,
        educationLevelId: snapshot.levelId,
        highestUnlockedStage: unlockedStage,
        bestScore: nextBest,
        totalVictories: 1,
        totalCorrectAnswers: earnedCorrect,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existing.data();
      const prevUnlocked = clampInt(Number(prev.highestUnlockedStage ?? 0), 0, STAGES.length - 1);
      const prevBest = clampInt(Number(prev.bestScore ?? 0), 0, 1000000);
      const prevVictories = clampInt(Number(prev.totalVictories ?? 0), 0, 100000);
      const prevCorrect = clampInt(Number(prev.totalCorrectAnswers ?? 0), 0, 1000000);

      await updateDoc(progressRef, {
        displayName,
        educationLevelId: snapshot.levelId,
        highestUnlockedStage: Math.max(prevUnlocked, unlockedStage),
        bestScore: Math.max(prevBest, nextBest),
        totalVictories: clampInt(prevVictories + 1, 0, 100000),
        totalCorrectAnswers: clampInt(prevCorrect + earnedCorrect, 0, 1000000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, progressPath);
  }
}

export async function deleteVoyageRecordFromCloud(user: User, recordId: string): Promise<void> {
  if (!user.emailVerified) return;
  const path = `voyageRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'voyageRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
