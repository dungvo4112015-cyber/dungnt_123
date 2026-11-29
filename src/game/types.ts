export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameOutcome = 'none' | 'victory';

export type ExplorerMotion = 'idle' | 'jumping' | 'knockback' | 'teleporting';

export type EducationLevelId =
  | 'lop-1'
  | 'lop-2'
  | 'lop-3'
  | 'lop-4'
  | 'lop-5'
  | 'lop-6'
  | 'lop-7'
  | 'lop-8'
  | 'lop-9'
  | 'lop-10'
  | 'lop-11'
  | 'lop-12'
  | 'dai-hoc';

export interface EducationLevelConfig {
  id: EducationLevelId;
  label: string;
  shortLabel: string;
  group: 'Tiểu học' | 'THCS' | 'THPT' | 'Đại học';
  order: number;
}

export type QuestionFormat = 'multiple-choice' | 'written';

export interface QuizQuestion {
  id: string;
  levelId: EducationLevelId;
  format: QuestionFormat;
  category: string;
  prompt: string;
  choices?: [string, string, string, string];
  correctIndex?: 0 | 1 | 2 | 3;
  acceptedAnswers?: string[];
  displayAnswer?: string;
  hint?: string;
}

export interface StageConfig {
  id: number;
  name: string;
  difficultyLabel: string;
  subtitle: string;
  islandCount: number;
  seed: number;
  seaDeepColor: string;
  seaMidColor: string;
  seaShallowColor: string;
  isStormy: boolean;
}

export type IslandRole = 'main' | 'stepping' | 'shore';

export interface IslandNode {
  index: number;
  role: IslandRole;
  label: string;
  x: number;
  y: number;
  radius: number;
  cleared: boolean;
  palms: Array<{ dx: number; dy: number; scale: number; swayOffset: number }>;
  rocks: Array<{ dx: number; dy: number; r: number }>;
  pulsePhase: number;
}

export interface ExplorerState {
  currentIslandIndex: number;
  targetIslandIndex: number;
  x: number;
  y: number;
  z: number;
  facing: number;
  motion: ExplorerMotion;
  motionProgress: number;
  motionDuration: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  scaleX: number;
  scaleY: number;
  hitFlashTimer: number;
  teleportPhase: number;
}

export interface GullEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wingPhase: number;
  scale: number;
}

export interface ActiveQuizState {
  islandIndex: number;
  question: QuizQuestion;
  selectedChoice: number | null;
  submittedText: string | null;
  result: 'pending' | 'correct' | 'wrong' | 'teleport';
  feedbackText: string;
  resolveTimer: number;
}

export interface ToastNotice {
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  timer: number;
}

export type SimEventKind =
  | 'jump'
  | 'land'
  | 'quiz_open'
  | 'answer_correct'
  | 'answer_wrong'
  | 'knockback_start'
  | 'teleport_home'
  | 'victory';

export interface SimEvent {
  kind: SimEventKind;
  x: number;
  y: number;
  intensity?: number;
}

export interface EndOfRunSnapshot {
  outcome: GameOutcome;
  stageId: number;
  stageName: string;
  levelId: EducationLevelId;
  levelLabel: string;
  score: number;
  bestScore: number;
  elapsedSeconds: number;
  correctAnswers: number;
  totalWrongAnswers: number;
  teleportCount: number;
  islandsCleared: number;
  nextStageUnlocked: boolean;
}

export interface SimWorld {
  stage: StageConfig;
  educationLevelId: EducationLevelId;
  phase: GamePhase;
  outcome: GameOutcome;
  time: number;
  elapsedPlayTime: number;
  worldWidth: number;
  worldHeight: number;
  trauma: number;
  islands: IslandNode[];
  explorer: ExplorerState;
  gulls: GullEntity[];
  activeQuiz: ActiveQuizState | null;
  usedQuestionIds: string[];
  seenQuestionPrompts: Set<string>;
  wrongCount: number;
  maxWrongBeforeTeleport: number;
  totalWrongAnswers: number;
  correctAnswers: number;
  streak: number;
  teleportCount: number;
  score: number;
  cameraX: number;
  cameraY: number;
  titleTourPhase: number;
  toast: ToastNotice | null;
  endSnapshot: EndOfRunSnapshot | null;
}

export interface HudState {
  phase: GamePhase;
  outcome: GameOutcome;
  stageId: number;
  stageName: string;
  educationLevelId: EducationLevelId;
  educationLevelLabel: string;
  currentIslandIndex: number;
  totalNodes: number;
  steppingIslandCount: number;
  nextIslandLabel: string | null;
  canJumpNext: boolean;
  wrongCount: number;
  maxWrongBeforeTeleport: number;
  teleportCount: number;
  score: number;
  bestScore: number;
  streak: number;
  muted: boolean;
  highestUnlockedStage: number;
  activeQuiz: ActiveQuizState | null;
  toast: ToastNotice | null;
  endSnapshot: EndOfRunSnapshot | null;
}
