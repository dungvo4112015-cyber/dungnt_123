import { EducationLevelId, GullEntity, IslandNode, SimWorld, StageConfig } from './types';

export const MAX_WRONG_BEFORE_TELEPORT = 5;
export const KNOCKBACK_ISLANDS = 2;

export const STAGES: StageConfig[] = [
  {
    id: 0,
    name: 'Màn 1',
    difficultyLabel: 'Khởi động',
    subtitle: '5 hòn đảo · Vịnh San Hô nắng ấm',
    islandCount: 5,
    seed: 107,
    seaDeepColor: '#093c57',
    seaMidColor: '#116d8c',
    seaShallowColor: '#21a5b0',
    isStormy: false,
  },
  {
    id: 1,
    name: 'Màn 2',
    difficultyLabel: 'Thử thách',
    subtitle: '5 hòn đảo · Quần Đảo Gió Lộng',
    islandCount: 5,
    seed: 241,
    seaDeepColor: '#08324d',
    seaMidColor: '#0f5c78',
    seaShallowColor: '#1c8c9c',
    isStormy: false,
  },
  {
    id: 2,
    name: 'Màn 3',
    difficultyLabel: 'Vượt bão',
    subtitle: '5 hòn đảo · Hải Trình Bão Tố',
    islandCount: 5,
    seed: 419,
    seaDeepColor: '#092538',
    seaMidColor: '#11415b',
    seaShallowColor: '#1e697a',
    isStormy: true,
  },
];

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorldForStage(
  stageIndex: number,
  initialPhase: SimWorld['phase'] = 'title',
  educationLevelId: EducationLevelId = 'lop-1',
  seenQuestionPrompts?: Set<string>
): SimWorld {
  const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, stageIndex))];
  const rng = createRng(stage.seed);

  const worldHeight = 900;
  const centerY = worldHeight * 0.52;
  const startX = 240;
  const spacingX = 270;

  const islands: IslandNode[] = [];

  // Index 0: Hòn Đảo Chính (Main Island - starting point & teleport destination)
  islands.push({
    index: 0,
    role: 'main',
    label: 'Đảo Chính',
    x: startX,
    y: centerY + 12,
    radius: 76,
    cleared: true,
    palms: [
      { dx: -28, dy: -24, scale: 1.05, swayOffset: 0.4 },
      { dx: 24, dy: -28, scale: 0.9, swayOffset: 1.7 },
      { dx: -18, dy: 24, scale: 0.85, swayOffset: 2.8 },
    ],
    rocks: [
      { dx: 34, dy: 18, r: 9 },
      { dx: -36, dy: 6, r: 7 },
    ],
    pulsePhase: 0,
  });

  // Indices 1..islandCount: Stepping-stone Quiz Islands
  for (let i = 1; i <= stage.islandCount; i++) {
    const waveY = Math.sin(i * 1.15 + stage.id * 0.9) * 145 + (rng() - 0.5) * 34;
    const ix = startX + i * spacingX;
    const iy = Math.max(210, Math.min(worldHeight - 210, centerY + waveY));
    const radius = 56 + rng() * 10;

    const palmCount = 2 + Math.floor(rng() * 2);
    const palms: IslandNode['palms'] = [];
    for (let p = 0; p < palmCount; p++) {
      const a = (p / palmCount) * Math.PI * 2 + rng() * 0.9;
      const d = radius * (0.28 + rng() * 0.24);
      palms.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        scale: 0.72 + rng() * 0.3,
        swayOffset: rng() * Math.PI * 2,
      });
    }

    const rocks: IslandNode['rocks'] = [];
    const rockCount = 1 + Math.floor(rng() * 2);
    for (let r = 0; r < rockCount; r++) {
      const a = rng() * Math.PI * 2;
      const d = radius * (0.45 + rng() * 0.25);
      rocks.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        r: 5 + rng() * 4,
      });
    }

    islands.push({
      index: i,
      role: 'stepping',
      label: `Đảo ${i}`,
      x: ix,
      y: iy,
      radius,
      cleared: false,
      palms,
      rocks,
      pulsePhase: i * 0.85,
    });
  }

  // Final index: Bờ Đích (Destination Shore)
  const shoreX = startX + (stage.islandCount + 1) * spacingX + 70;
  const shoreIndex = stage.islandCount + 1;
  islands.push({
    index: shoreIndex,
    role: 'shore',
    label: 'Bờ Đích',
    x: shoreX,
    y: centerY,
    radius: 95,
    cleared: false,
    palms: [
      { dx: 55, dy: -110, scale: 1.15, swayOffset: 0.5 },
      { dx: 82, dy: -45, scale: 1.0, swayOffset: 1.8 },
      { dx: 70, dy: 70, scale: 1.1, swayOffset: 3.1 },
      { dx: 110, dy: 120, scale: 0.95, swayOffset: 4.2 },
    ],
    rocks: [
      { dx: 22, dy: -72, r: 10 },
      { dx: 30, dy: 64, r: 9 },
    ],
    pulsePhase: shoreIndex * 0.85,
  });

  const worldWidth = shoreX + 460;

  const gulls: GullEntity[] = [];
  for (let i = 0; i < 10; i++) {
    gulls.push({
      x: 200 + rng() * (worldWidth - 400),
      y: 120 + rng() * (worldHeight - 240),
      vx: 26 + rng() * 32,
      vy: (rng() - 0.5) * 14,
      wingPhase: rng() * Math.PI * 2,
      scale: 0.8 + rng() * 0.45,
    });
  }

  const mainIsland = islands[0];

  return {
    stage,
    educationLevelId,
    phase: initialPhase,
    outcome: 'none',
    time: 0,
    elapsedPlayTime: 0,
    worldWidth,
    worldHeight,
    trauma: 0,
    islands,
    explorer: {
      currentIslandIndex: 0,
      targetIslandIndex: 0,
      x: mainIsland.x,
      y: mainIsland.y - 4,
      z: 0,
      facing: 1,
      motion: 'idle',
      motionProgress: 0,
      motionDuration: 0.55,
      fromX: mainIsland.x,
      fromY: mainIsland.y - 4,
      toX: mainIsland.x,
      toY: mainIsland.y - 4,
      scaleX: 1,
      scaleY: 1,
      hitFlashTimer: 0,
      teleportPhase: 0,
    },
    gulls,
    activeQuiz: null,
    usedQuestionIds: [],
    seenQuestionPrompts: seenQuestionPrompts ?? new Set<string>(),
    wrongCount: 0,
    maxWrongBeforeTeleport: MAX_WRONG_BEFORE_TELEPORT,
    totalWrongAnswers: 0,
    correctAnswers: 0,
    streak: 0,
    teleportCount: 0,
    score: 0,
    cameraX: mainIsland.x + 280,
    cameraY: centerY,
    titleTourPhase: 0,
    toast: null,
    endSnapshot: null,
  };
}
