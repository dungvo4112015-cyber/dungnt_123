export type ParticleKind = 'foam' | 'splash' | 'splinter' | 'sparkle' | 'ring';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  growRate: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vRot: number;
}

const POOL_CAPACITY = 320;

export class ParticlePool {
  readonly items: Particle[];
  private cursor = 0;

  constructor() {
    this.items = new Array<Particle>(POOL_CAPACITY);
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.items[i] = {
        active: false,
        kind: 'foam',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        growRate: 0,
        life: 0,
        maxLife: 1,
        color: '#ffffff',
        rotation: 0,
        vRot: 0,
      };
    }
  }

  clear(): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      this.items[i].active = false;
    }
    this.cursor = 0;
  }

  spawn(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    growRate = 0,
    vRot = 0
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_CAPACITY;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.growRate = growRate;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.rotation = Math.random() * Math.PI * 2;
    p.vRot = vRot;
  }

  spawnBurst(
    kind: ParticleKind,
    x: number,
    y: number,
    count: number,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    lifeMin: number,
    lifeMax: number,
    color: string
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      const lf = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.spawn(
        kind,
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        sz,
        lf,
        color,
        kind === 'foam' ? 8 : -2,
        (Math.random() - 0.5) * 8
      );
    }
  }

  update(dt: number): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.28, dt);
      p.vy *= Math.pow(0.28, dt);
      p.size = Math.max(0.5, p.size + p.growRate * dt);
      p.rotation += p.vRot * dt;
    }
  }
}
