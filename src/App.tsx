import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { QuizModal } from './components/QuizModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { auth, googleProvider } from './firebase';
import { IslandQuizEngine } from './game/engine';
import { MAX_WRONG_BEFORE_TELEPORT, STAGES } from './game/levels';
import { EducationLevelId, EndOfRunSnapshot, HudState } from './game/types';
import {
  CloudPlayerProgress,
  CloudVoyageRecord,
  deleteVoyageRecordFromCloud,
  sanitizeDisplayName,
  savePreferredLevelToCloud,
  saveVictoryToCloud,
  subscribePlayerProgress,
  subscribeVoyageRecords,
} from './services/cloudSync';

const INITIAL_HUD: HudState = {
  phase: 'title',
  outcome: 'none',
  stageId: 0,
  stageName: STAGES[0].name,
  educationLevelId: 'lop-1',
  educationLevelLabel: 'Lớp 1',
  currentIslandIndex: 0,
  totalNodes: STAGES[0].islandCount + 2,
  steppingIslandCount: STAGES[0].islandCount,
  nextIslandLabel: 'Đảo 1',
  canJumpNext: true,
  wrongCount: 0,
  maxWrongBeforeTeleport: MAX_WRONG_BEFORE_TELEPORT,
  teleportCount: 0,
  score: 0,
  bestScore: 0,
  streak: 0,
  muted: false,
  highestUnlockedStage: 0,
  activeQuiz: null,
  toast: null,
  endSnapshot: null,
};

function GameShell() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IslandQuizEngine | null>(null);
  const userRef = useRef<User | null>(null);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudProgress, setCloudProgress] = useState<CloudPlayerProgress | null>(null);
  const [voyageRecords, setVoyageRecords] = useState<CloudVoyageRecord[]>([]);
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudProgress(null);
        setVoyageRecords([]);
      }
    });
    return () => unsub();
  }, []);

  // Attach owner-scoped Firestore listeners strictly after Auth resolves and user is signed in
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubProgress = subscribePlayerProgress(
      user.uid,
      (progress) => {
        setCloudProgress(progress);
        if (progress && engineRef.current) {
          engineRef.current.hydrateFromCloud({
            educationLevelId: progress.educationLevelId,
            highestUnlockedStage: progress.highestUnlockedStage,
            bestScore: progress.bestScore,
          });
        }
      },
      () => {
        setAuthError('Không thể đọc tiến độ từ Firebase.');
      }
    );

    const unsubRecords = subscribeVoyageRecords(
      user.uid,
      (records) => {
        setVoyageRecords(records);
      },
      () => {
        setAuthError('Không thể tải nhật ký hành trình từ Firebase.');
      }
    );

    return () => {
      unsubProgress();
      unsubRecords();
    };
  }, [authReady, user]);

  const handleVictorySync = useCallback(
    (snapshot: EndOfRunSnapshot, unlockedStage: number, bestScore: number) => {
      const currentUser = userRef.current;
      if (!currentUser || !currentUser.emailVerified) {
        setCloudSaveStatus('idle');
        return;
      }
      setCloudSaveStatus('saving');
      void saveVictoryToCloud(currentUser, snapshot, unlockedStage, bestScore)
        .then(() => {
          setCloudSaveStatus('saved');
        })
        .catch(() => {
          setCloudSaveStatus('error');
        });
    },
    []
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new IslandQuizEngine(
      container,
      (nextHud) => {
        setHud(nextHud);
      },
      autostart,
      handleVictorySync
    );
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleVictorySync]);

  const handleSelectStage = useCallback((stageId: number) => {
    engineRef.current?.selectStage(stageId);
  }, []);

  const handleSelectLevel = useCallback((levelId: EducationLevelId) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.selectEducationLevel(levelId);
    const currentUser = userRef.current;
    if (currentUser && currentUser.emailVerified) {
      const summary = engine.getPersistenceSummary();
      void savePreferredLevelToCloud(
        currentUser,
        levelId,
        summary.highestUnlockedStage,
        summary.bestScore
      ).catch(() => {
        // Already logged via handleFirestoreError; local preference remains saved
      });
    }
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user && result.user.emailVerified && engineRef.current) {
        const summary = engineRef.current.getPersistenceSummary();
        void savePreferredLevelToCloud(
          result.user,
          summary.educationLevelId,
          summary.highestUnlockedStage,
          summary.bestScore
        ).catch(() => {
          // Handled safely without interrupting sign-in
        });
      }
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('Đăng nhập Google không thành công. Vui lòng thử lại.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('Không thể đăng xuất lúc này.');
    }
  }, []);

  const handleDeleteRecord = useCallback((recordId: string) => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    void deleteVoyageRecordFromCloud(currentUser, recordId).catch(() => {
      setAuthError('Không thể xóa bản ghi lúc này.');
    });
  }, []);

  const handleStart = useCallback(() => {
    setCloudSaveStatus('idle');
    engineRef.current?.startVoyage();
  }, []);

  const handleRestart = useCallback(() => {
    setCloudSaveStatus('idle');
    engineRef.current?.startVoyage();
  }, []);

  const handleNextStage = useCallback((nextStageId: number) => {
    setCloudSaveStatus('idle');
    engineRef.current?.startVoyage(nextStageId);
  }, []);

  const handleJumpNext = useCallback(() => {
    engineRef.current?.jumpNext();
  }, []);

  const handleAnswerQuiz = useCallback((choiceIndex: number) => {
    engineRef.current?.answerQuiz(choiceIndex);
  }, []);

  const handleAnswerWritten = useCallback((rawAnswer: string) => {
    engineRef.current?.answerWrittenQuiz(rawAnswer);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeVoyage();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setCloudSaveStatus('idle');
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const userDisplayName = user ? sanitizeDisplayName(user.displayName) : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#082436]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {hud.phase === 'title' && (
        <TitleScreen
          selectedStage={hud.stageId}
          selectedLevel={hud.educationLevelId}
          highestUnlockedStage={hud.highestUnlockedStage}
          bestScore={hud.bestScore}
          userDisplayName={userDisplayName}
          authReady={authReady}
          authBusy={authBusy}
          authError={authError}
          cloudProgress={cloudProgress}
          voyageRecords={voyageRecords}
          onSelectStage={handleSelectStage}
          onSelectLevel={handleSelectLevel}
          onStart={handleStart}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onDeleteRecord={handleDeleteRecord}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onJumpNext={handleJumpNext}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleRestart}
        />
      )}

      {hud.phase === 'playing' && hud.activeQuiz && (
        <QuizModal
          quiz={hud.activeQuiz}
          wrongCount={hud.wrongCount}
          maxWrongBeforeTeleport={hud.maxWrongBeforeTeleport}
          onAnswer={handleAnswerQuiz}
          onAnswerWritten={handleAnswerWritten}
        />
      )}

      <StatusModal
        phase={hud.phase}
        stageId={hud.stageId}
        stageName={hud.stageName}
        educationLevelId={hud.educationLevelId}
        educationLevelLabel={hud.educationLevelLabel}
        snapshot={hud.endSnapshot}
        isSignedIn={Boolean(user)}
        cloudSaveStatus={cloudSaveStatus}
        onSelectLevel={handleSelectLevel}
        onSignIn={handleSignIn}
        onResume={handleResume}
        onRestart={handleRestart}
        onNextStage={handleNextStage}
        onReturnTitle={handleReturnTitle}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell />
    </ErrorBoundary>
  );
}
