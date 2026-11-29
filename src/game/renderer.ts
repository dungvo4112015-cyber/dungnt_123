import { ParticlePool } from './particles';
import { getNextIslandIndex } from './rules';
import { IslandNode, SimWorld } from './types';

export interface CameraTransform {
  offsetX: number;
  offsetY: number;
}

export function computeCameraOffset(
  world: SimWorld,
  viewW: number,
  viewH: number
): CameraTransform {
  const shakeMag = world.trauma * world.trauma * 14;
  const shakeX =
    shakeMag > 0.1 ? (Math.sin(world.time * 73) * 0.7 + Math.cos(world.time * 131) * 0.3) * shakeMag : 0;
  const shakeY =
    shakeMag > 0.1 ? (Math.cos(world.time * 89) * 0.7 + Math.sin(world.time * 113) * 0.3) * shakeMag : 0;

  const halfW = viewW * 0.5;
  const halfH = viewH * 0.5;
  const maxCamX = Math.max(halfW, world.worldWidth - halfW);
  const maxCamY = Math.max(halfH, world.worldHeight - halfH);
  const clampedCamX = Math.max(halfW, Math.min(maxCamX, world.cameraX));
  const clampedCamY = Math.max(halfH, Math.min(maxCamY, world.cameraY));

  return {
    offsetX: Math.round(clampedCamX - halfW + shakeX),
    offsetY: Math.round(clampedCamY - halfH + shakeY),
  };
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: SimWorld,
  particles: ParticlePool,
  viewW: number,
  viewH: number
): void {
  const { stage, time } = world;
  const { offsetX, offsetY } = computeCameraOffset(world, viewW, viewH);

  // 1. Rich diagonal sunlit tropical ocean gradient
  ctx.save();
  const seaGrad = ctx.createLinearGradient(0, 0, viewW, viewH * 0.65);
  seaGrad.addColorStop(0, stage.seaDeepColor);
  seaGrad.addColorStop(0.52, stage.seaMidColor);
  seaGrad.addColorStop(1, stage.seaShallowColor);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Warm golden-hour atmospheric sun sheen across top-right water
  if (!stage.isStormy) {
    ctx.fillStyle = 'rgba(255, 224, 152, 0.055)';
    ctx.beginPath();
    ctx.moveTo(viewW * 0.45, 0);
    ctx.lineTo(viewW, 0);
    ctx.lineTo(viewW, viewH * 0.58);
    ctx.closePath();
    ctx.fill();
  }

  ctx.translate(-offsetX, -offsetY);

  // 2. Underwater reefs, cartographic chart lines, dual-tone waves & water glints
  drawOceanDetails(ctx, world, offsetX, offsetY, viewW, viewH);

  // 3. Stepping-stone charted jump routes with animated directional pearls
  const nextJumpIdx = getNextIslandIndex(world);
  drawJumpPaths(ctx, world, nextJumpIdx);

  // 4. Islands (Main Island -> Stepping Islands -> Destination Shore)
  for (const island of world.islands) {
    if (island.x < offsetX - 380 || island.x > offsetX + viewW + 380) {
      continue;
    }
    if (island.role === 'shore') {
      drawDestinationShore(ctx, island, world, nextJumpIdx === island.index);
    } else {
      drawIslandNode(ctx, island, world, nextJumpIdx === island.index);
    }
  }

  // 5. Particles (splashes, golden sparkles, portal rings)
  drawParticles(ctx, particles, offsetX, offsetY, viewW, viewH);

  // 6. Illustrated explorer character
  drawExplorer(ctx, world);

  // 7. Ambient seagulls & soft cloud shadows
  drawGulls(ctx, world, offsetX, offsetY, viewW, viewH);

  ctx.restore();

  // 8. Storm rain overlay in Stage 3
  if (stage.isStormy) {
    drawStormRain(ctx, time, viewW, viewH);
  }
}

function drawOceanDetails(
  ctx: CanvasRenderingContext2D,
  world: SimWorld,
  offsetX: number,
  offsetY: number,
  viewW: number,
  viewH: number
): void {
  const { time, stage } = world;

  // Soft submerged turquoise shoal patches for layered depth
  ctx.fillStyle = stage.isStormy ? 'rgba(34, 118, 138, 0.14)' : 'rgba(62, 206, 212, 0.12)';
  const shoalStep = 340;
  const sStart = Math.floor(offsetX / shoalStep) - 1;
  const sEnd = Math.ceil((offsetX + viewW) / shoalStep) + 1;
  for (let s = sStart; s <= sEnd; s++) {
    const h = Math.sin(s * 31.7 + stage.seed) * 10000;
    const f = h - Math.floor(h);
    const sx = s * shoalStep + f * 120;
    const sy = 150 + ((s * 211) % 620);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 95 + f * 65, 38 + f * 24, f * 0.8 - 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle gilded nautical latitude/longitude chart lines
  ctx.strokeStyle = 'rgba(246, 218, 152, 0.055)';
  ctx.lineWidth = 1;
  const gridStep = 220;
  const startGX = Math.floor(offsetX / gridStep) * gridStep;
  const startGY = Math.floor(offsetY / gridStep) * gridStep;
  ctx.beginPath();
  for (let gx = startGX; gx <= offsetX + viewW; gx += gridStep) {
    ctx.moveTo(gx, offsetY);
    ctx.lineTo(gx, offsetY + viewH);
  }
  for (let gy = startGY; gy <= offsetY + viewH; gy += gridStep) {
    ctx.moveTo(offsetX, gy);
    ctx.lineTo(offsetX + viewW, gy);
  }
  ctx.stroke();

  // Dual-tone animated wave crests (shadow trough + sunlit highlight crest)
  const cellW = 148;
  const cellH = 98;
  const colStart = Math.floor(offsetX / cellW) - 1;
  const colEnd = Math.ceil((offsetX + viewW) / cellW) + 1;
  const rowStart = Math.floor(offsetY / cellH) - 1;
  const rowEnd = Math.ceil((offsetY + viewH) / cellH) + 1;

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(4, 24, 38, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = colStart; c <= colEnd; c++) {
      const hash = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const wx = c * cellW + frac * 68 + Math.sin(time * 1.35 + r) * 14;
      const wy = r * cellH + (r % 2) * 34 + Math.cos(time * 1.05 + c * 0.7) * 8;
      const len = 20 + frac * 18;
      const lift = Math.sin(time * 2.1 + c + r) * 3;
      ctx.moveTo(wx - len * 0.5, wy + 3.5);
      ctx.quadraticCurveTo(wx, wy - 2 + lift, wx + len * 0.5, wy + 3.5);
    }
  }
  ctx.stroke();

  ctx.strokeStyle = stage.isStormy ? 'rgba(205, 232, 248, 0.24)' : 'rgba(238, 253, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = colStart; c <= colEnd; c++) {
      const hash = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const wx = c * cellW + frac * 68 + Math.sin(time * 1.35 + r) * 14;
      const wy = r * cellH + (r % 2) * 34 + Math.cos(time * 1.05 + c * 0.7) * 8;
      const len = 20 + frac * 18;
      const lift = Math.sin(time * 2.1 + c + r) * 3;
      ctx.moveTo(wx - len * 0.5, wy);
      ctx.quadraticCurveTo(wx, wy - 5.5 + lift, wx + len * 0.5, wy);
    }
  }
  ctx.stroke();

  // Twinkling sunlit water diamond glints (calm stages)
  if (!stage.isStormy) {
    ctx.fillStyle = 'rgba(255, 246, 206, 0.42)';
    for (let r = rowStart; r <= rowEnd; r += 2) {
      for (let c = colStart; c <= colEnd; c += 2) {
        const pulse = Math.sin(time * 2.8 + c * 1.7 + r * 2.3);
        if (pulse < 0.62) continue;
        const gx = c * cellW + 52 + ((r * 37) % 50);
        const gy = r * cellH + 24 + ((c * 29) % 45);
        const sz = (pulse - 0.62) * 12;
        ctx.beginPath();
        ctx.moveTo(gx, gy - sz);
        ctx.lineTo(gx + sz * 0.55, gy);
        ctx.lineTo(gx, gy + sz);
        ctx.lineTo(gx - sz * 0.55, gy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawJumpPaths(
  ctx: CanvasRenderingContext2D,
  world: SimWorld,
  nextJumpIdx: number | null
): void {
  const { islands, time } = world;
  for (let i = 0; i < islands.length - 1; i++) {
    const a = islands[i];
    const b = islands[i + 1];
    const isNextActive = nextJumpIdx === b.index;
    const isCleared = a.cleared && b.cleared;

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5 - 38;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(midX, midY, b.x, b.y);

    if (isNextActive) {
      // Soft golden halo under active jump trajectory
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.25)';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 232, 140, 0.95)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 9]);
      ctx.lineDashOffset = -time * 48;
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving luminous golden pearl traveling along the active jump arc
      const t = (time * 0.72) % 1;
      const omt = 1 - t;
      const px = omt * omt * a.x + 2 * omt * t * midX + t * t * b.x;
      const py = omt * omt * a.y + 2 * omt * t * midY + t * t * b.y;
      ctx.fillStyle = '#fff5cc';
      ctx.strokeStyle = '#d97b28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isCleared) {
      ctx.strokeStyle = 'rgba(116, 240, 186, 0.65)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(226, 244, 252, 0.26)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 10]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function traceOrganicIsland(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  baseRadius: number,
  seedIndex: number,
  amp1: number,
  amp2: number
): void {
  ctx.beginPath();
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rad =
      baseRadius +
      Math.sin(a * 3 + seedIndex * 1.3) * amp1 +
      Math.cos(a * 5 - seedIndex * 0.9) * amp2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPalm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  swayOffset: number,
  time: number
): void {
  const sway = Math.sin(time * 2.0 + swayOffset) * 0.13;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft canopy cast shadow on turf
  ctx.fillStyle = 'rgba(7, 34, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(6, 9, 20, 15, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Slightly curved woody trunk base
  ctx.strokeStyle = '#6f4222';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(2, 6);
  ctx.quadraticCurveTo(3, 1, 0, -2);
  ctx.stroke();

  ctx.rotate(sway);

  // Layered lush palm fronds with sunlit leaf blades
  for (let f = 0; f < 7; f++) {
    ctx.save();
    ctx.rotate((f / 7) * Math.PI * 2 + 0.25);
    ctx.fillStyle = f % 2 === 0 ? '#2b8f4c' : '#3ca85c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -7, 25, -1.5);
    ctx.quadraticCurveTo(12, 6.5, 0, 0);
    ctx.fill();

    // Sunlit central rib
    ctx.strokeStyle = 'rgba(182, 240, 158, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(20, -1);
    ctx.stroke();
    ctx.restore();
  }

  // Tiny coconuts cluster at crown
  ctx.fillStyle = '#5a3216';
  ctx.beginPath();
  ctx.arc(-2.5, 1.5, 2.8, 0, Math.PI * 2);
  ctx.arc(2.8, 1.2, 2.6, 0, Math.PI * 2);
  ctx.arc(0, -2.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawIslandNode(
  ctx: CanvasRenderingContext2D,
  island: IslandNode,
  world: SimWorld,
  isNextTarget: boolean
): void {
  const { x, y, radius, role, cleared, index } = island;
  const { time } = world;
  const surfPulse = Math.sin(time * 2.2 + island.pulsePhase) * 3.5;

  // 1. Outer deep lagoon turquoise halo (organic contour)
  ctx.fillStyle = 'rgba(38, 198, 206, 0.22)';
  traceOrganicIsland(ctx, x, y + 3, radius + 28 + surfPulse, index, 7, 3.5);
  ctx.fill();

  // 2. Bright crystalline shallow reef ring
  ctx.fillStyle = 'rgba(98, 232, 224, 0.28)';
  traceOrganicIsland(ctx, x, y + 2, radius + 15 + surfPulse * 0.7, index, 6, 3);
  ctx.fill();

  // 3. Animated organic surf foam outline
  ctx.strokeStyle = 'rgba(242, 254, 255, 0.76)';
  ctx.lineWidth = 3;
  traceOrganicIsland(ctx, x, y + 1, radius + 8 + surfPulse * 0.45, index, 5.5, 2.6);
  ctx.stroke();

  // 4. Pulsing golden beacon ring when this island is the next jump target
  if (isNextTarget) {
    const ringT = (time * 1.05) % 1;
    ctx.strokeStyle = `rgba(255, 224, 120, ${(1 - ringT) * 0.88})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, radius + 14 + ringT * 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffe07a';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. Drop shadow beneath island landmass for crisp 2.5D depth
  ctx.fillStyle = 'rgba(5, 28, 42, 0.28)';
  traceOrganicIsland(ctx, x + 2, y + 7, radius + 1, index, 5.5, 2.6);
  ctx.fill();

  // 6. Wet golden-ochre beach rim
  ctx.fillStyle = '#d4ae6d';
  traceOrganicIsland(ctx, x, y, radius + 1.5, index, 5.5, 2.6);
  ctx.fill();

  // 7. Warm sunlit dry sandy beach
  ctx.fillStyle = '#f5dfa9';
  traceOrganicIsland(ctx, x - 1, y - 1.5, radius - 3, index, 5, 2.4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(181, 142, 82, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 8. Lush emerald island turf
  ctx.fillStyle = cleared ? '#309458' : '#32824c';
  traceOrganicIsland(ctx, x - 1, y - 2, radius * 0.74, index + 2, 4, 2);
  ctx.fill();

  // 9. Sunlit upper meadow highlight crown
  ctx.fillStyle = cleared ? '#49b56f' : '#469e5d';
  traceOrganicIsland(ctx, x - 4, y - 6, radius * 0.48, index + 4, 3, 1.5);
  ctx.fill();

  // 10. Tiny vibrant tropical blossoms for visual charm
  const flowerColors = ['#ff8573', '#ffe382', '#fff7e6'];
  for (let f = 0; f < 3; f++) {
    const a = index * 1.9 + f * 2.1;
    const dist = radius * 0.42;
    const fx = x + Math.cos(a) * dist;
    const fy = y + Math.sin(a) * dist;
    ctx.fillStyle = flowerColors[f % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11. Shaded coastal boulders
  for (const rk of island.rocks) {
    ctx.fillStyle = '#54646c';
    ctx.beginPath();
    ctx.arc(x + rk.dx, y + rk.dy + 1.5, rk.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b9ba3';
    ctx.beginPath();
    ctx.arc(x + rk.dx - rk.r * 0.25, y + rk.dy - rk.r * 0.2, rk.r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // 12. Palms
  for (const palm of island.palms) {
    drawPalm(ctx, x + palm.dx, y + palm.dy, palm.scale, palm.swayOffset, time);
  }

  // 13. Landmark details
  if (role === 'main') {
    // Cozy wooden dock projecting east toward Đảo 1
    ctx.fillStyle = '#7e4e2a';
    ctx.strokeStyle = '#3d220e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x + radius - 14, y - 10, 34, 20, 3);
    ctx.fill();
    ctx.stroke();

    // Small expedition canvas tent
    const tx = x - 26;
    const ty = y + 20;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(tx + 2, ty + 10, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6ebd4';
    ctx.strokeStyle = '#5c3c20';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 14);
    ctx.lineTo(tx + 15, ty + 8);
    ctx.lineTo(tx - 15, ty + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d85734';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 14);
    ctx.lineTo(tx + 15, ty + 8);
    ctx.lineTo(tx + 2, ty + 8);
    ctx.closePath();
    ctx.fill();

    // Warm flickering campfire
    const fx = x + 6;
    const fy = y + 36;
    ctx.fillStyle = 'rgba(255, 168, 64, 0.26)';
    ctx.beginPath();
    ctx.arc(fx, fy, 15 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c381c';
    ctx.beginPath();
    ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9838';
    ctx.beginPath();
    ctx.arc(fx, fy - 2, 5.5 + Math.sin(time * 12) * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe98c';
    ctx.beginPath();
    ctx.arc(fx, fy - 3, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Ornate brass-rimmed Math Quiz Medallion
    const badgeX = x + radius * 0.5;
    const badgeY = y - radius * 0.54;
    ctx.fillStyle = 'rgba(4, 18, 28, 0.35)';
    ctx.beginPath();
    ctx.arc(badgeX + 1.5, badgeY + 3, 16.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cleared ? '#168553' : isNextTarget ? '#d96532' : '#0f3852';
    ctx.strokeStyle = cleared ? '#8cf5c4' : isNextTarget ? '#ffe48a' : '#d6b268';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffaf0';
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleared ? '✓' : '?', badgeX, badgeY + 0.5);
  }

  // 14. Crisp gilded nameplate directly beneath island
  ctx.save();
  ctx.font = '700 12.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const labelW = ctx.measureText(island.label).width + 20;
  ctx.fillStyle = 'rgba(6, 24, 38, 0.86)';
  ctx.strokeStyle = role === 'main' ? 'rgba(243, 204, 115, 0.7)' : cleared ? 'rgba(124, 242, 182, 0.65)' : 'rgba(130, 184, 212, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - labelW * 0.5, y + radius + 16, labelW, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = role === 'main' ? '#fae29c' : cleared ? '#9cf5c5' : '#f5ecd9';
  ctx.fillText(island.label, x, y + radius + 21);
  ctx.restore();

  // 15. Floating "NHẢY TỚI ĐÂY" golden-coral beacon cue during active play
  if (isNextTarget && world.phase === 'playing') {
    const bob = Math.sin(time * 5.2) * 4;
    ctx.save();
    ctx.font = '700 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const cue = 'NHẢY TỚI ĐÂY';
    const cueW = ctx.measureText(cue).width + 20;
    const cy = y - radius - 35 + bob;
    ctx.fillStyle = '#d95430';
    ctx.strokeStyle = '#ffcf9e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x - cueW * 0.5, cy - 11, cueW, 23, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(cue, x, cy + 4);
    ctx.restore();
  }
}

function drawDestinationShore(
  ctx: CanvasRenderingContext2D,
  shore: IslandNode,
  world: SimWorld,
  isNextTarget: boolean
): void {
  const { time, worldHeight } = world;
  const edgeX = shore.x - 95;

  // Shallow turquoise coastal shelf
  ctx.fillStyle = 'rgba(58, 214, 216, 0.34)';
  ctx.beginPath();
  ctx.moveTo(world.worldWidth, 0);
  for (let y = 0; y <= worldHeight; y += 55) {
    const wave = Math.sin(y * 0.012) * 28;
    ctx.lineTo(edgeX - 82 + wave + Math.sin(time * 2 + y * 0.03) * 5, y);
  }
  ctx.lineTo(world.worldWidth, worldHeight);
  ctx.closePath();
  ctx.fill();

  // Surf foam ribbon
  ctx.strokeStyle = 'rgba(242, 254, 255, 0.84)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let y = 0; y <= worldHeight; y += 45) {
    const wave = Math.sin(y * 0.012) * 24;
    const fx = edgeX - 18 + wave + Math.sin(time * 2.5 + y * 0.04) * 4;
    if (y === 0) ctx.moveTo(fx, y);
    else ctx.lineTo(fx, y);
  }
  ctx.stroke();

  // Wide sunlit golden mainland beach
  ctx.fillStyle = '#f2da9e';
  ctx.beginPath();
  ctx.moveTo(world.worldWidth, 0);
  for (let y = 0; y <= worldHeight; y += 50) {
    const wave = Math.sin(y * 0.012) * 24;
    ctx.lineTo(edgeX + wave, y);
  }
  ctx.lineTo(world.worldWidth, worldHeight);
  ctx.closePath();
  ctx.fill();

  // Lush coastal mainland forest
  ctx.fillStyle = '#33854d';
  ctx.beginPath();
  ctx.moveTo(world.worldWidth, 0);
  for (let y = 0; y <= worldHeight; y += 50) {
    const wave = Math.sin(y * 0.012 + 0.8) * 20;
    ctx.lineTo(edgeX + 76 + wave, y);
  }
  ctx.lineTo(world.worldWidth, worldHeight);
  ctx.closePath();
  ctx.fill();

  // Elevated coastal highland ridge
  ctx.fillStyle = '#47a35f';
  ctx.beginPath();
  ctx.moveTo(world.worldWidth, 0);
  for (let y = 0; y <= worldHeight; y += 55) {
    const wave = Math.sin(y * 0.014 + 1.5) * 18;
    ctx.lineTo(edgeX + 148 + wave, y);
  }
  ctx.lineTo(world.worldWidth, worldHeight);
  ctx.closePath();
  ctx.fill();

  // Wooden arrival pier with planks & mooring posts
  ctx.fillStyle = '#8b5a34';
  ctx.strokeStyle = '#4a2b12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(shore.x - 94, shore.y - 22, 122, 44, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(54, 29, 12, 0.42)';
  ctx.lineWidth = 1.5;
  for (let px = shore.x - 82; px <= shore.x + 18; px += 14) {
    ctx.beginPath();
    ctx.moveTo(px, shore.y - 21);
    ctx.lineTo(px, shore.y + 21);
    ctx.stroke();
  }

  // Mooring posts
  ctx.fillStyle = '#5c361a';
  const posts = [
    [shore.x - 86, shore.y - 22],
    [shore.x - 86, shore.y + 22],
    [shore.x - 36, shore.y - 22],
    [shore.x - 36, shore.y + 22],
  ];
  for (const [bx, by] of posts) {
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gently bobbing anchored sailboat near the pier
  const boatBob = Math.sin(time * 2.4) * 3;
  const bx = shore.x - 58;
  const by = shore.y + 82 + boatBob;
  ctx.fillStyle = '#9a542d';
  ctx.strokeStyle = '#3e1f0e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(bx - 22, by);
  ctx.quadraticCurveTo(bx, by + 13, bx + 24, by);
  ctx.lineTo(bx + 18, by - 7);
  ctx.lineTo(bx - 16, by - 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Sail
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.moveTo(bx + 2, by - 8);
  ctx.lineTo(bx + 2, by - 36);
  ctx.lineTo(bx + 20, by - 12);
  ctx.closePath();
  ctx.fill();

  if (isNextTarget) {
    const ringT = (time * 1.05) % 1;
    ctx.strokeStyle = `rgba(255, 224, 118, ${(1 - ringT) * 0.9})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(shore.x, shore.y, 34 + ringT * 48, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Iconic White & Gold Harbor Lighthouse with rotating warm lantern beam!
  const lx = shore.x + 125;
  const ly = shore.y - 135;
  const beamAngle = time * 0.65;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(beamAngle);
  ctx.fillStyle = 'rgba(255, 232, 146, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-140, -32);
  ctx.lineTo(-140, 32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(lx + 4, ly + 6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#faf3e3';
  ctx.strokeStyle = '#334e5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(lx, ly, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d85734';
  ctx.beginPath();
  ctx.arc(lx, ly, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe585';
  ctx.beginPath();
  ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Coastal village cottages with terracotta roofs
  const houses = [
    { x: shore.x + 152, y: shore.y + 102, color: '#d45f3d' },
    { x: shore.x + 195, y: shore.y - 24, color: '#df813c' },
  ];
  for (const h of houses) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(h.x - 19, h.y - 11, 46, 30);
    ctx.fillStyle = '#f8eed9';
    ctx.fillRect(h.x - 22, h.y - 14, 44, 28);
    ctx.fillStyle = h.color;
    ctx.fillRect(h.x - 25, h.y - 17, 50, 34);
    ctx.strokeStyle = 'rgba(255, 236, 198, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(h.x - 24, h.y);
    ctx.lineTo(h.x + 24, h.y);
    ctx.stroke();
  }

  // Palms on shore
  for (const palm of shore.palms) {
    drawPalm(ctx, shore.x + palm.dx, shore.y + palm.dy, palm.scale, palm.swayOffset, time);
  }

  // Victory Flag & Gilded Shore Banner
  ctx.strokeStyle = '#faf2e1';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(shore.x + 30, shore.y - 48);
  ctx.lineTo(shore.x + 30, shore.y + 6);
  ctx.stroke();
  ctx.fillStyle = '#df4b36';
  ctx.beginPath();
  ctx.moveTo(shore.x + 30, shore.y - 46);
  ctx.lineTo(shore.x + 70, shore.y - 34 + Math.sin(time * 5.5) * 3);
  ctx.lineTo(shore.x + 30, shore.y - 22);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.font = '800 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6, 22, 34, 0.9)';
  ctx.strokeStyle = 'rgba(246, 209, 114, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(shore.x - 56, shore.y + 36, 112, 27, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe285';
  ctx.fillText('BỜ ĐÍCH', shore.x, shore.y + 54);
  ctx.restore();
}

function drawExplorer(ctx: CanvasRenderingContext2D, world: SimWorld): void {
  const { explorer: ex, time } = world;
  const idleBob = ex.motion === 'idle' ? Math.sin(time * 4.2) * 2.5 : 0;

  ctx.save();

  // Teleport swirling sea-magic rings around character
  if (ex.motion === 'teleporting') {
    const r = 24 + Math.sin(ex.teleportPhase * Math.PI) * 36;
    ctx.strokeStyle = 'rgba(110, 240, 245, 0.88)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 120, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, r * 0.65, time * 8, time * 8 + Math.PI * 1.4);
    ctx.stroke();
  }

  // Ground / water shadow shrinks smoothly as explorer leaps high into the air
  const shadowScale = Math.max(0.45, 1 - ex.z / 210);
  ctx.fillStyle = 'rgba(4, 18, 28, 0.36)';
  ctx.beginPath();
  ctx.ellipse(ex.x, ex.y + 15, 16 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Character body lifted by altitude z
  ctx.translate(ex.x, ex.y - ex.z + idleBob);
  ctx.scale(ex.facing * ex.scaleX, ex.scaleY);

  const flash = ex.hitFlashTimer > 0;

  // Satchel / Backpack
  ctx.fillStyle = flash ? '#ffffff' : '#925629';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-15, -10, 11, 16, 4);
  ctx.fill();
  ctx.stroke();

  // Legs
  const legSwing = ex.motion === 'jumping' ? 5.5 : ex.motion === 'knockback' ? -6 : 0;
  ctx.strokeStyle = '#1f3342';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-5 - legSwing, 16);
  ctx.moveTo(4, 6);
  ctx.lineTo(6 + legSwing, 16);
  ctx.stroke();

  // Tunic / Torso
  ctx.fillStyle = flash ? '#ffffff' : '#268796';
  ctx.strokeStyle = '#0f2733';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-9.5, -11, 19, 19, 6);
  ctx.fill();
  ctx.stroke();

  // Golden belt clasp detail
  if (!flash) {
    ctx.fillStyle = '#f3cc73';
    ctx.fillRect(-8.5, 2, 17, 3);
  }

  // Flowing crimson explorer scarf
  ctx.fillStyle = flash ? '#ffffff' : '#e04c36';
  ctx.beginPath();
  ctx.moveTo(-6, -9);
  ctx.lineTo(-21, -4 + Math.sin(time * 9.5) * 2.8);
  ctx.lineTo(-17, 2 + Math.sin(time * 9.5) * 2.8);
  ctx.lineTo(-4, -5);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f8d7b2';
  ctx.strokeStyle = '#3a2214';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -18.5, 10.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive eye & warm blush
  if (!flash) {
    ctx.fillStyle = '#191c22';
    ctx.beginPath();
    ctx.arc(4.3, -19, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.9, -19.6, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232, 114, 96, 0.4)';
    ctx.beginPath();
    ctx.arc(5.5, -15.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Woven golden straw adventure hat
  ctx.fillStyle = flash ? '#ffffff' : '#ecc46a';
  ctx.strokeStyle = '#4a3312';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -25.5, 16, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -26.5, 8.8, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  // Hat band
  ctx.strokeStyle = '#d44b32';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-8.5, -26.5);
  ctx.lineTo(8.5, -26.5);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: ParticlePool,
  offsetX: number,
  offsetY: number,
  viewW: number,
  viewH: number
): void {
  for (let i = 0; i < particles.items.length; i++) {
    const p = particles.items[i];
    if (!p.active) continue;
    if (
      p.x < offsetX - 60 ||
      p.x > offsetX + viewW + 60 ||
      p.y < offsetY - 60 ||
      p.y > offsetY + viewH + 60
    ) {
      continue;
    }

    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'splinter') {
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGulls(
  ctx: CanvasRenderingContext2D,
  world: SimWorld,
  offsetX: number,
  offsetY: number,
  viewW: number,
  viewH: number
): void {
  ctx.strokeStyle = 'rgba(252, 250, 242, 0.88)';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  for (const gull of world.gulls) {
    if (
      gull.x < offsetX - 40 ||
      gull.x > offsetX + viewW + 40 ||
      gull.y < offsetY - 40 ||
      gull.y > offsetY + viewH + 40
    ) {
      continue;
    }
    const flap = Math.sin(gull.wingPhase) * 5.5 * gull.scale;
    const span = 11.5 * gull.scale;
    ctx.beginPath();
    ctx.moveTo(gull.x - span, gull.y + flap);
    ctx.quadraticCurveTo(gull.x - span * 0.4, gull.y - 4.5 * gull.scale, gull.x, gull.y);
    ctx.quadraticCurveTo(gull.x + span * 0.4, gull.y - 4.5 * gull.scale, gull.x + span, gull.y + flap);
    ctx.stroke();
  }
}

function drawStormRain(ctx: CanvasRenderingContext2D, time: number, viewW: number, viewH: number): void {
  ctx.strokeStyle = 'rgba(204, 232, 252, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 64; i++) {
    const rx = ((i * 197 + time * 420) % (viewW + 140)) - 70;
    const ry = ((i * 131 + time * 760) % (viewH + 120)) - 60;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 14, ry + 26);
  }
  ctx.stroke();
}
