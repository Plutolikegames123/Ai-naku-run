import { GalleryTemplate, Project } from '../types/studio';

export const SQUISHY_TARGET_RUSH_FILES: Record<string, string> = {
  'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Squishy Target Rush — 10-Second Target Shooter</title>
  </head>
  <body class="bg-[#0e111a] text-white overflow-hidden select-none">
    <div id="root"></div>
  </body>
</html>`,
  'src/styles.css': `html, body, #root {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  background: #0e111a;
  font-family: system-ui, -apple-system, sans-serif;
  touch-action: none;
}

@keyframes popIn {
  0% { transform: scale(0.86); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

.pop-in {
  animation: popIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}`,
  'src/game/types.ts': `export interface BeanPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  scaleX: number;
  scaleY: number;
  scaleVx: number;
  scaleVy: number;
  grounded: boolean;
  facing: number;
  recoil: number;
  blinkTimer: number;
}

export interface TargetOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  ringColor: string;
  points: number;
  wobblePhase: number;
  spawnScale: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  trail: { x: number; y: number }[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
}

export type GamePhase = 'ready' | 'playing' | 'gameover';`,
  'src/game/audio.ts': `class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  }

  playShoot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  }

  playHit(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const base = Math.min(980, 440 + combo * 55);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  }
}

export const sfx = new SoundEffects();`,
  'src/game/particles.ts': `import { FloatingText, Particle } from './types';

export function spawnBurst(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count = 16
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 110 + Math.random() * 230;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      radius: 3 + Math.random() * 4.5,
      color,
      alpha: 1,
      decay: 1.6 + Math.random() * 1.1,
    });
  }
}

export function spawnFloatingText(
  texts: FloatingText[],
  x: number,
  y: number,
  text: string,
  color: string
) {
  texts.push({
    x,
    y: y - 10,
    vy: -65,
    text,
    color,
    alpha: 1,
  });
}

export function updateParticlesAndTexts(
  particles: Particle[],
  texts: FloatingText[],
  dt: number
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.alpha -= p.decay * dt;
    if (p.alpha <= 0) {
      particles.splice(i, 1);
    }
  }

  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.y += t.vy * dt;
    t.alpha -= 1.35 * dt;
    if (t.alpha <= 0) {
      texts.splice(i, 1);
    }
  }
}`,
  'src/game/physics.ts': `import { BeanPlayer, TargetOrb } from './types';

const SPRING_K = 210;
const SPRING_DAMP = 14;

export function createBean(width: number, floorY: number): BeanPlayer {
  return {
    x: width * 0.5,
    y: floorY - 26,
    vx: 0,
    vy: 0,
    radius: 26,
    scaleX: 1,
    scaleY: 1,
    scaleVx: 0,
    scaleVy: 0,
    grounded: true,
    facing: 1,
    recoil: 0,
    blinkTimer: 2.4,
  };
}

export function applySquish(bean: BeanPlayer, targetX: number, targetY: number) {
  bean.scaleX = targetX;
  bean.scaleY = targetY;
}

export function updateBeanPhysics(
  bean: BeanPlayer,
  input: { left: boolean; right: boolean; jump: boolean },
  aimX: number,
  width: number,
  floorY: number,
  dt: number,
  onJump: () => void
) {
  const moveSpeed = 360;
  let targetVx = 0;
  if (input.left) targetVx -= moveSpeed;
  if (input.right) targetVx += moveSpeed;

  bean.vx += (targetVx - bean.vx) * Math.min(1, dt * 16);

  if (input.jump && bean.grounded) {
    bean.vy = -590;
    bean.grounded = false;
    applySquish(bean, 0.72, 1.38);
    onJump();
  }

  bean.vy += 1480 * dt;
  bean.x += bean.vx * dt;
  bean.y += bean.vy * dt;

  // Floor collision with landing squash
  if (bean.y + bean.radius >= floorY) {
    if (!bean.grounded && bean.vy > 180) {
      const impact = Math.min(0.42, bean.vy / 1500);
      applySquish(bean, 1 + impact * 1.15, 1 - impact * 0.85);
    }
    bean.y = floorY - bean.radius;
    bean.vy = 0;
    bean.grounded = true;
  }

  // Arena walls
  const margin = bean.radius + 12;
  if (bean.x < margin) {
    bean.x = margin;
    bean.vx = Math.abs(bean.vx) * 0.4;
    applySquish(bean, 0.8, 1.2);
  } else if (bean.x > width - margin) {
    bean.x = width - margin;
    bean.vx = -Math.abs(bean.vx) * 0.4;
    applySquish(bean, 0.8, 1.2);
  }

  // Spring recovery for squash-and-stretch
  const fx = (1 - bean.scaleX) * SPRING_K - bean.scaleVx * SPRING_DAMP;
  const fy = (1 - bean.scaleY) * SPRING_K - bean.scaleVy * SPRING_DAMP;
  bean.scaleVx += fx * dt;
  bean.scaleVy += fy * dt;
  bean.scaleX += bean.scaleVx * dt;
  bean.scaleY += bean.scaleVy * dt;

  bean.facing = aimX >= bean.x ? 1 : -1;
  bean.recoil = Math.max(0, bean.recoil - dt * 6);
  bean.blinkTimer -= dt;
  if (bean.blinkTimer <= -0.12) {
    bean.blinkTimer = 2.2 + Math.random() * 2.5;
  }
}

export function spawnTarget(id: number, width: number, floorY: number): TargetOrb {
  const palette = [
    { color: '#ff5277', ringColor: '#ffd1dc', points: 100, radius: 22 },
    { color: '#38bdf8', ringColor: '#bae6fd', points: 150, radius: 18 },
    { color: '#facc15', ringColor: '#fef08a', points: 250, radius: 15 },
  ];
  const pick = palette[Math.floor(Math.random() * palette.length)];
  const pad = 55;
  return {
    id,
    x: pad + Math.random() * Math.max(100, width - pad * 2),
    y: 65 + Math.random() * Math.max(80, floorY - 190),
    vx: (Math.random() - 0.5) * 140,
    vy: (Math.random() - 0.5) * 90,
    radius: pick.radius,
    color: pick.color,
    ringColor: pick.ringColor,
    points: pick.points,
    wobblePhase: Math.random() * Math.PI * 2,
    spawnScale: 0.1,
  };
}`,
  'src/game/renderer.ts': `import { BeanPlayer, FloatingText, Particle, Projectile, TargetOrb } from './types';

export function renderArena(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  floorY: number,
  bean: BeanPlayer,
  targets: TargetOrb[],
  projectiles: Projectile[],
  particles: Particle[],
  texts: FloatingText[],
  aim: { x: number; y: number },
  shake: number,
  time: number
) {
  ctx.save();
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  // Deep studio arena backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#0f1322');
  bgGrad.addColorStop(1, '#181e34');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  const gridSize = 44;
  for (let gx = 0; gx < width; gx += gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, floorY);
    ctx.stroke();
  }
  for (let gy = 0; gy < floorY; gy += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Floor platform
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#27314f');
  floorGrad.addColorStop(1, '#141929');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  ctx.fillStyle = '#4f7cff';
  ctx.fillRect(0, floorY, width, 3);

  // Targets with bullseye rings
  for (const t of targets) {
    const pulse = 1 + Math.sin(time * 5 + t.wobblePhase) * 0.05;
    const r = t.radius * t.spawnScale * pulse;

    ctx.save();
    ctx.translate(t.x, t.y);

    // Outer glow ring
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = t.color + '28';
    ctx.fill();

    // Target body
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = t.color;
    ctx.fill();

    // Inner bullseye ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = t.ringColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  // Projectiles
  for (const p of projectiles) {
    if (p.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
  }

  // Bean shadow on floor
  const heightAboveFloor = Math.max(0, floorY - (bean.y + bean.radius));
  const shadowScale = Math.max(0.35, 1 - heightAboveFloor / 260);
  ctx.beginPath();
  ctx.ellipse(bean.x, floorY + 6, bean.radius * 0.9 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fill();

  // Squishy White Bean Character
  ctx.save();
  ctx.translate(bean.x, bean.y + bean.radius);
  ctx.scale(bean.scaleX, bean.scaleY);
  ctx.translate(0, -bean.radius);

  // Bean capsule body
  const w = bean.radius * 1.85;
  const h = bean.radius * 2.15;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, w / 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Subtle belly shading
  ctx.beginPath();
  ctx.arc(0, 8, w * 0.32, 0, Math.PI);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
  ctx.fill();

  // Expressive eyes tracking aim
  const eyeOffsetX = bean.facing * 5;
  const isBlinking = bean.blinkTimer < 0;
  ctx.fillStyle = '#0f172a';
  if (isBlinking) {
    ctx.fillRect(eyeOffsetX - 9, -6, 6, 2);
    ctx.fillRect(eyeOffsetX + 4, -6, 6, 2);
  } else {
    ctx.beginPath();
    ctx.arc(eyeOffsetX - 6, -6, 3.2, 0, Math.PI * 2);
    ctx.arc(eyeOffsetX + 7, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blaster pointing toward cursor
  const aimAngle = Math.atan2(aim.y - bean.y, aim.x - bean.x);
  ctx.save();
  ctx.rotate(aimAngle);
  const kick = -bean.recoil * 7;
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(14 + kick, -5, 22, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(28 + kick, -3, 8, 6);
  ctx.restore();

  ctx.restore();

  // Particles
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fillStyle = pt.color;
    ctx.fill();
    ctx.restore();
  }

  // Floating combo texts
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Crosshair
  ctx.save();
  ctx.translate(aim.x, aim.y);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.moveTo(-15, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(0, -15);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 15);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}`,
  'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX, Crosshair, Trophy, Timer } from 'lucide-react';
import {
  BeanPlayer,
  FloatingText,
  GamePhase,
  Particle,
  Projectile,
  TargetOrb,
} from './game/types';
import { applySquish, createBean, spawnTarget, updateBeanPhysics } from './game/physics';
import { spawnBurst, spawnFloatingText, updateParticlesAndTexts } from './game/particles';
import { renderArena } from './game/renderer';
import { sfx } from './game/audio';

const ROUND_SECONDS = 10.0;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('squishy_rush_best') || 0);
    } catch {
      return 0;
    }
  });
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [muted, setMuted] = useState(false);

  const stateRef = useRef<{
    phase: GamePhase;
    score: number;
    combo: number;
    hits: number;
    timeLeft: number;
    bean: BeanPlayer;
    targets: TargetOrb[];
    projectiles: Projectile[];
    particles: Particle[];
    texts: FloatingText[];
    aim: { x: number; y: number };
    keys: { left: boolean; right: boolean; jump: boolean };
    nextTargetId: number;
    shake: number;
    width: number;
    height: number;
    floorY: number;
  }>({
    phase: 'ready',
    score: 0,
    combo: 0,
    hits: 0,
    timeLeft: ROUND_SECONDS,
    bean: createBean(640, 380),
    targets: [],
    projectiles: [],
    particles: [],
    texts: [],
    aim: { x: 420, y: 180 },
    keys: { left: false, right: false, jump: false },
    nextTargetId: 1,
    shake: 0,
    width: 640,
    height: 440,
    floorY: 380,
  });

  const startNewRound = () => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.combo = 0;
    s.hits = 0;
    s.timeLeft = ROUND_SECONDS;
    s.bean = createBean(s.width, s.floorY);
    s.projectiles = [];
    s.particles = [];
    s.texts = [];
    s.targets = [];
    for (let i = 0; i < 4; i++) {
      s.targets.push(spawnTarget(s.nextTargetId++, s.width, s.floorY));
    }
    setScore(0);
    setCombo(0);
    setHits(0);
    setTimeLeft(ROUND_SECONDS);
    setPhase('playing');
  };

  const fireShot = (clientAimX?: number, clientAimY?: number) => {
    const s = stateRef.current;
    if (s.phase === 'ready') {
      startNewRound();
      return;
    }
    if (s.phase !== 'playing') return;

    if (typeof clientAimX === 'number' && typeof clientAimY === 'number') {
      s.aim.x = clientAimX;
      s.aim.y = clientAimY;
    }

    const angle = Math.atan2(s.aim.y - s.bean.y, s.aim.x - s.bean.x);
    const speed = 820;
    s.projectiles.push({
      x: s.bean.x + Math.cos(angle) * 24,
      y: s.bean.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 6,
      life: 1.4,
      trail: [],
    });

    s.bean.recoil = 1;
    applySquish(s.bean, 1.18, 0.85);
    sfx.playShoot();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, rect.width * dpr);
      canvas.height = Math.max(280, rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const s = stateRef.current;
      s.width = rect.width;
      s.height = rect.height;
      s.floorY = Math.max(220, rect.height - 56);
      if (s.bean.y + s.bean.radius > s.floorY) {
        s.bean.y = s.floorY - s.bean.radius;
      }
      if (s.targets.length === 0) {
        for (let i = 0; i < 4; i++) {
          s.targets.push(spawnTarget(s.nextTargetId++, s.width, s.floorY));
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const onKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') s.keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') s.keys.right = true;
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
        s.keys.jump = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') s.keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') s.keys.right = false;
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
        s.keys.jump = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      updateBeanPhysics(s.bean, s.keys, s.aim.x, s.width, s.floorY, dt, () => {
        sfx.playJump();
      });

      // Target floating & spawn growth
      for (const t of s.targets) {
        t.spawnScale = Math.min(1, t.spawnScale + dt * 6);
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < t.radius + 20 || t.x > s.width - t.radius - 20) t.vx *= -1;
        if (t.y < t.radius + 54 || t.y > s.floorY - t.radius - 50) t.vy *= -1;
      }

      if (s.phase === 'playing') {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        setTimeLeft(Number(s.timeLeft.toFixed(1)));

        if (s.timeLeft <= 0) {
          s.phase = 'gameover';
          setPhase('gameover');
          setBestScore((prev) => {
            const next = Math.max(prev, s.score);
            try {
              localStorage.setItem('squishy_rush_best', String(next));
            } catch {}
            return next;
          });
        }
      }

      // Projectiles & collisions
      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const p = s.projectiles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.shift();
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        let hitSomething = false;
        for (let j = s.targets.length - 1; j >= 0; j--) {
          const t = s.targets[j];
          const dx = p.x - t.x;
          const dy = p.y - t.y;
          if (dx * dx + dy * dy <= (p.radius + t.radius) ** 2) {
            hitSomething = true;
            s.combo += 1;
            s.hits += 1;
            const gained = t.points + Math.min(200, (s.combo - 1) * 25);
            s.score += gained;
            s.shake = 7;

            spawnBurst(s.particles, t.x, t.y, t.color, 18);
            spawnFloatingText(
              s.texts,
              t.x,
              t.y,
              s.combo > 1 ? '+' + gained + ' (' + s.combo + 'x)' : '+' + gained,
              t.ringColor
            );
            sfx.playHit(s.combo);

            setScore(s.score);
            setCombo(s.combo);
            setHits(s.hits);

            s.targets.splice(j, 1);
            s.targets.push(spawnTarget(s.nextTargetId++, s.width, s.floorY));
            break;
          }
        }

        if (hitSomething || p.life <= 0 || p.x < -40 || p.x > s.width + 40 || p.y < -40 || p.y > s.height + 40) {
          if (!hitSomething && (p.x < 0 || p.x > s.width || p.y < 0 || p.y > s.floorY)) {
            s.combo = 0;
            setCombo(0);
          }
          s.projectiles.splice(i, 1);
        }
      }

      s.shake = Math.max(0, s.shake - dt * 28);
      updateParticlesAndTexts(s.particles, s.texts, dt);

      renderArena(
        ctx,
        s.width,
        s.height,
        s.floorY,
        s.bean,
        s.targets,
        s.projectiles,
        s.particles,
        s.texts,
        s.aim,
        s.shake,
        now / 1000
      );

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    stateRef.current.aim.x = e.clientX - rect.left;
    stateRef.current.aim.y = e.clientY - rect.top;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    fireShot(e.clientX - rect.left, e.clientY - rect.top);
  };

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  return (
    <div className="relative w-full h-screen bg-[#0e111a] overflow-hidden flex flex-col">
      {/* Top HUD */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-4 bg-[#141929]/85 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-sky-400" />
            <span className="text-xs text-slate-400">Score</span>
            <span className="text-lg font-bold tabular-nums text-white">{score}</span>
          </div>
          <div className="h-4 w-px bg-white/15" />
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-rose-400" />
            <span className="text-lg font-bold tabular-nums text-white">{timeLeft.toFixed(1)}s</span>
          </div>
          {combo > 1 && (
            <>
              <div className="h-4 w-px bg-white/15" />
              <span className="text-xs font-semibold text-amber-300 tabular-nums">{combo}x Combo</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="hidden sm:flex items-center gap-1.5 bg-[#141929]/85 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="tabular-nums">Best {bestScore}</span>
          </div>
          <button
            onClick={toggleMute}
            className="p-2.5 bg-[#141929]/85 hover:bg-[#1e263d] border border-white/10 rounded-xl text-slate-200 transition-colors cursor-pointer"
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={startNewRound}
            className="p-2.5 bg-[#141929]/85 hover:bg-[#1e263d] border border-white/10 rounded-xl text-slate-200 transition-colors cursor-pointer"
            title="Restart Round"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Playable Arena */}
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        className="w-full h-full cursor-crosshair block"
      />

      {/* Mobile Touch Movement Controls */}
      <div className="sm:hidden absolute bottom-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
          <button
            onPointerDown={() => (stateRef.current.keys.left = true)}
            onPointerUp={() => (stateRef.current.keys.left = false)}
            onPointerLeave={() => (stateRef.current.keys.left = false)}
            className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 text-white font-bold active:bg-white/25"
          >
            ◀
          </button>
          <button
            onPointerDown={() => (stateRef.current.keys.right = true)}
            onPointerUp={() => (stateRef.current.keys.right = false)}
            onPointerLeave={() => (stateRef.current.keys.right = false)}
            className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 text-white font-bold active:bg-white/25"
          >
            ▶
          </button>
        </div>
        <button
          onPointerDown={() => (stateRef.current.keys.jump = true)}
          onPointerUp={() => (stateRef.current.keys.jump = false)}
          onPointerLeave={() => (stateRef.current.keys.jump = false)}
          className="px-5 h-12 rounded-xl bg-sky-500/80 border border-sky-300/30 text-white font-semibold pointer-events-auto active:bg-sky-400"
        >
          Jump
        </button>
      </div>

      {/* Start Overlay */}
      {phase === 'ready' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e17]/65 backdrop-blur-xs p-4">
          <div className="pop-in bg-[#161c2e] border border-white/15 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl">
            <h1 className="text-2xl font-bold text-white mb-2">10-Second Target Shooter</h1>
            <p className="text-sm text-slate-300 mb-5">
              Move with <span className="text-white font-medium">A / D</span>, jump with{' '}
              <span className="text-white font-medium">Space</span>, and click targets before time runs out!
            </p>
            <button
              onClick={startNewRound}
              className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Start 10s Rush
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'gameover' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e17]/75 backdrop-blur-sm p-4">
          <div className="pop-in bg-[#161c2e] border border-white/15 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl">
            <div className="text-xs uppercase tracking-wider text-sky-400 font-semibold mb-1">Time Up</div>
            <h2 className="text-3xl font-bold text-white tabular-nums mb-1">{score} pts</h2>
            <p className="text-xs text-slate-400 mb-5">
              Targets Hit: {hits} · Best Score: {bestScore}
            </p>
            <button
              onClick={startNewRound}
              className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again (10s)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}`,
};

export function createPreloadedDemoProject(): Project {
  const now = Date.now();
  const fileNames = Object.keys(SQUISHY_TARGET_RUSH_FILES);
  return {
    id: 'demo-squishy-target-rush',
    title: 'Squishy Target Rush',
    description: '10-Second Target Shooter with squash-and-stretch bean physics and combo multipliers.',
    framework: 'canvas2d',
    createdAt: now - 125000,
    updatedAt: now - 4000,
    files: { ...SQUISHY_TARGET_RUSH_FILES },
    github: {
      owner: 'Plutolikegames123',
      repo: 'Ai-naku-run',
      branch: 'main',
      lastSyncedAt: now - 4000,
    },
    apkConfig: {
      appName: 'Squishy Target Rush',
      packageId: 'com.plutolikegames.squishyrush',
      versionName: '1.0.0',
      versionCode: 1,
      orientation: 'landscape',
      themeColor: '#0e111a',
      wrapperMode: 'capacitor',
    },
    versions: [
      {
        id: 'ver-demo-1',
        timestamp: now - 4000,
        label: 'Initial 10-Second Target Shooter build',
        files: { ...SQUISHY_TARGET_RUSH_FILES },
        modelName: 'Claude Sonnet 4',
      },
    ],
    actionHistory: [
      {
        id: 'act-demo-1',
        timestamp: now - 4000,
        modelName: 'Claude Sonnet 4 (Puter.js)',
        durationLabel: 'Ran for 2m 1s',
        editedFiles: fileNames,
        fileSnapshots: Object.fromEntries(
          fileNames.map((fn) => [fn, { after: SQUISHY_TARGET_RUSH_FILES[fn] }])
        ),
        buildStatus: 'success',
      },
    ],
    messages: [
      {
        id: 'msg-demo-user',
        role: 'user',
        content: 'Build the 10-Second Target Shooter game with a squishy white bean character, spring squash-and-stretch jumping, floating bullseye targets, particle explosions, 10s countdown timer, and instant restart.',
        timestamp: now - 125000,
      },
      {
        id: 'msg-demo-assistant',
        role: 'assistant',
        modelName: 'Claude Sonnet 4',
        provider: 'puter',
        durationMs: 121000,
        editedFiles: fileNames,
        timestamp: now - 4000,
        content: `I have created the **10-Second Target Shooter** game, closely replicating the visual style, physics, and gameplay mechanics from your reference images:

- **Squishy & Bouncy Player Physics:** Built a white bean character with dynamic squash-and-stretch springs that stretch vertically when jumping, squash upon landing, and recoil when firing.
- **10-Second Rush Loop & Combos:** Added floating bullseye targets with combo multipliers, particle burst effects, synthesized Web Audio SFX, and a live 10.0s countdown with Best Score tracking.
- **Desktop & Mobile Ready:** Supports \`A/D\` + \`Space\` + Mouse Aim as well as touch controls on mobile viewports.`,
      },
    ],
  };
}

export const GALLERY_TEMPLATES: GalleryTemplate[] = [
  {
    id: 'tpl-squishy',
    title: 'Squishy Physics Game',
    category: '2D Arcade',
    framework: 'canvas2d',
    description: '10-Second Target Shooter featuring a squishy white bean hero, spring physics, and combo bursts.',
    accentColor: '#38bdf8',
    files: SQUISHY_TARGET_RUSH_FILES,
    initialPrompt: 'Create a 10-Second Target Shooter game with squash-and-stretch bean physics.',
    initialResponse: 'Created Squishy Target Rush across 8 modular files with spring physics, Web Audio SFX, and 10s rush gameplay.',
  },
  {
    id: 'tpl-shooter',
    title: '2D Target Shooter',
    category: 'Arcade Action',
    framework: 'canvas2d',
    description: 'Neon Cyber-Range wave shooter with rapid blaster fire, dash shield, and escalating target drones.',
    accentColor: '#f43f5e',
    initialPrompt: 'Build a Neon 2D Target Shooter wave survival game with dash and combo waves.',
    initialResponse: 'Built Neon Range 2D Target Shooter with mouse-aimed twin blasters, wave escalation, and explosion particles.',
    files: {
      'index.html': `<!doctype html><html><head><meta charset="UTF-8"><title>Neon Range 2D</title></head><body class="bg-[#09090b] text-white"></body></html>`,
      'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, RotateCcw, Zap } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(100);
  const [gameOver, setGameOver] = useState(false);

  const resetRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 640;
    let h = 440;
    const resize = () => {
      const r = canvas.parentElement?.getBoundingClientRect();
      if (!r) return;
      w = r.width;
      h = r.height;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener('resize', resize);

    let player = { x: w / 2, y: h / 2, vx: 0, vy: 0 };
    let aim = { x: w / 2 + 80, y: h / 2 };
    let bullets: { x: number; y: number; vx: number; vy: number }[] = [];
    let drones: { x: number; y: number; r: number; speed: number; hp: number }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; a: number; c: string }[] = [];
    let keys: Record<string, boolean> = {};
    let curScore = 0;
    let curWave = 1;
    let curHp = 100;
    let over = false;
    let spawnTimer = 0;

    const reset = () => {
      player = { x: w / 2, y: h / 2, vx: 0, vy: 0 };
      bullets = [];
      drones = [];
      sparks = [];
      curScore = 0;
      curWave = 1;
      curHp = 100;
      over = false;
      setScore(0);
      setWave(1);
      setHp(100);
      setGameOver(false);
    };
    resetRef.current = reset;

    const onKeyDown = (e: KeyboardEvent) => (keys[e.code] = true);
    const onKeyUp = (e: KeyboardEvent) => (keys[e.code] = false);
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      aim.x = e.clientX - rect.left;
      aim.y = e.clientY - rect.top;
    };
    const onDown = (e: PointerEvent) => {
      if (over) return;
      const rect = canvas.getBoundingClientRect();
      aim.x = e.clientX - rect.left;
      aim.y = e.clientY - rect.top;
      const ang = Math.atan2(aim.y - player.y, aim.x - player.x);
      bullets.push({ x: player.x, y: player.y, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700 });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!over) {
        const sp = 280;
        let mx = 0, my = 0;
        if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) my += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
        player.x = Math.max(20, Math.min(w - 20, player.x + mx * sp * dt));
        player.y = Math.max(20, Math.min(h - 20, player.y + my * sp * dt));

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = Math.max(0.35, 1.3 - curWave * 0.1);
          const edge = Math.floor(Math.random() * 4);
          let dx = 0, dy = 0;
          if (edge === 0) { dx = Math.random() * w; dy = -20; }
          else if (edge === 1) { dx = w + 20; dy = Math.random() * h; }
          else if (edge === 2) { dx = Math.random() * w; dy = h + 20; }
          else { dx = -20; dy = Math.random() * h; }
          drones.push({ x: dx, y: dy, r: 16, speed: 70 + curWave * 16, hp: 1 });
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -10 || b.x > w + 10 || b.y < -10 || b.y > h + 10) {
            bullets.splice(i, 1);
          }
        }

        for (let i = drones.length - 1; i >= 0; i--) {
          const d = drones[i];
          const ang = Math.atan2(player.y - d.y, player.x - d.x);
          d.x += Math.cos(ang) * d.speed * dt;
          d.y += Math.sin(ang) * d.speed * dt;

          if (Math.hypot(d.x - player.x, d.y - player.y) < d.r + 14) {
            drones.splice(i, 1);
            curHp = Math.max(0, curHp - 20);
            setHp(curHp);
            if (curHp <= 0) {
              over = true;
              setGameOver(true);
            }
            continue;
          }

          for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(d.x - b.x, d.y - b.y) < d.r + 5) {
              bullets.splice(j, 1);
              drones.splice(i, 1);
              curScore += 100;
              curWave = 1 + Math.floor(curScore / 800);
              setScore(curScore);
              setWave(curWave);
              for (let k = 0; k < 10; k++) {
                const a = Math.random() * Math.PI * 2;
                const s = 60 + Math.random() * 140;
                sparks.push({ x: d.x, y: d.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: 1, c: '#fb7185' });
              }
              break;
            }
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        sparks[i].x += sparks[i].vx * dt;
        sparks[i].y += sparks[i].vy * dt;
        sparks[i].a -= 2 * dt;
        if (sparks[i].a <= 0) sparks.splice(i, 1);
      }

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);

      // Player
      ctx.beginPath();
      ctx.arc(player.x, player.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      // Bullets
      ctx.fillStyle = '#fef08a';
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drones
      for (const d of drones) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = '#f43f5e';
        ctx.fill();
      }

      // Sparks
      for (const sp of sparks) {
        ctx.globalAlpha = Math.max(0, sp.a);
        ctx.fillStyle = sp.c;
        ctx.fillRect(sp.x, sp.y, 4, 4);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-zinc-950 overflow-hidden">
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-4 bg-zinc-900/90 border border-white/10 rounded-xl px-4 py-2 text-sm pointer-events-auto">
          <span className="flex items-center gap-1.5 font-semibold text-white"><Crosshair className="w-4 h-4 text-rose-400" /> {score}</span>
          <span className="text-zinc-400">Wave {wave}</span>
          <span className="flex items-center gap-1 text-emerald-400"><Zap className="w-3.5 h-3.5" /> {hp}%</span>
        </div>
        <button onClick={() => resetRef.current()} className="p-2 bg-zinc-900/90 border border-white/10 rounded-xl text-white pointer-events-auto cursor-pointer">
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
      <canvas ref={canvasRef} className="w-full h-full cursor-crosshair block" />
      {gameOver && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
          <div className="bg-zinc-900 border border-white/15 rounded-2xl p-6 text-center">
            <h2 className="text-2xl font-bold text-white mb-2">Arena Overrun</h2>
            <p className="text-zinc-400 text-sm mb-4">Final Score: {score} · Wave {wave}</p>
            <button onClick={() => resetRef.current()} className="px-5 py-2.5 bg-rose-500 text-white font-semibold rounded-xl cursor-pointer">Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
}`,
    },
  },
  {
    id: 'tpl-platformer',
    title: 'Platformer',
    category: '2D Platformer',
    framework: 'canvas2d',
    description: 'Sky Hopper platformer with double-jump, squishy landing physics, coins, and moving ledges.',
    accentColor: '#4ade80',
    initialPrompt: 'Build a responsive 2D platformer game with double jump, coins, and moving platforms.',
    initialResponse: 'Created Sky Hopper 2D Platformer with coyote time, double jump, coin pickups, and moving platforms.',
    files: {
      'index.html': `<!doctype html><html><head><meta charset="UTF-8"><title>Sky Hopper</title></head><body class="bg-slate-950 text-white"></body></html>`,
      'src/App.tsx': `import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Coins } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 640, h = 440;
    const resize = () => {
      const r = canvas.parentElement?.getBoundingClientRect();
      if (!r) return;
      w = r.width;
      h = r.height;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener('resize', resize);

    const player = { x: 80, y: 200, vx: 0, vy: 0, w: 28, h: 32, jumps: 2, sx: 1, sy: 1 };
    const platforms = [
      { x: 30, y: 380, w: 220, h: 18, vx: 0 },
      { x: 290, y: 310, w: 140, h: 16, vx: 60 },
      { x: 470, y: 230, w: 140, h: 16, vx: 0 },
      { x: 180, y: 160, w: 150, h: 16, vx: -50 },
    ];
    const pickups = [
      { x: 350, y: 270, taken: false },
      { x: 530, y: 190, taken: false },
      { x: 240, y: 120, taken: false },
    ];
    const keys: Record<string, boolean> = {};
    let jumpPressed = false;
    let collected = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !keys[e.code]) {
        jumpPressed = true;
      }
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => (keys[e.code] = false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      let dir = 0;
      if (keys['ArrowLeft'] || keys['KeyA']) dir -= 1;
      if (keys['ArrowRight'] || keys['KeyD']) dir += 1;
      player.vx = dir * 280;

      if (jumpPressed && player.jumps > 0) {
        player.vy = -520;
        player.jumps -= 1;
        player.sx = 0.78;
        player.sy = 1.28;
      }
      jumpPressed = false;

      player.vy += 1350 * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.sx += (1 - player.sx) * Math.min(1, dt * 12);
      player.sy += (1 - player.sy) * Math.min(1, dt * 12);

      for (const p of platforms) {
        if (p.vx !== 0) {
          p.x += p.vx * dt;
          if (p.x < 40 || p.x + p.w > w - 40) p.vx *= -1;
        }
        if (
          player.vy >= 0 &&
          player.x + player.w > p.x &&
          player.x < p.x + p.w &&
          player.y + player.h >= p.y &&
          player.y + player.h <= p.y + p.h + 14
        ) {
          if (player.vy > 200) {
            player.sx = 1.25;
            player.sy = 0.78;
          }
          player.y = p.y - player.h;
          player.vy = 0;
          player.jumps = 2;
        }
      }

      if (player.y > h + 60) {
        player.x = 80;
        player.y = 200;
        player.vy = 0;
      }

      for (const c of pickups) {
        if (!c.taken && Math.hypot(player.x + player.w / 2 - c.x, player.y + player.h / 2 - c.y) < 24) {
          c.taken = true;
          collected += 1;
          setCoins(collected);
        }
      }
      if (pickups.every((c) => c.taken)) {
        pickups.forEach((c) => (c.taken = false));
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#334155';
      for (const p of platforms) {
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(p.x + 4, p.y, p.w - 8, 3);
        ctx.fillStyle = '#334155';
      }

      for (const c of pickups) {
        if (c.taken) continue;
        ctx.beginPath();
        ctx.arc(c.x, c.y + Math.sin(now / 220) * 4, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
      }

      ctx.save();
      ctx.translate(player.x + player.w / 2, player.y + player.h);
      ctx.scale(player.sx, player.sy);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-player.w / 2, -player.h, player.w, player.h, 8);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -22, 4, 5);
      ctx.fillRect(3, -22, 4, 5);
      ctx.restore();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-slate-950 overflow-hidden">
      <div className="absolute top-3 left-3 z-10 flex items-center gap-3 bg-slate-900/90 border border-white/10 rounded-xl px-4 py-2 text-sm text-white">
        <Coins className="w-4 h-4 text-yellow-400" />
        <span className="font-bold tabular-nums">{coins} Coins</span>
        <span className="text-xs text-slate-400">A/D + Space (Double Jump)</span>
      </div>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}`,
    },
  },
  {
    id: 'tpl-dashboard',
    title: 'React Dashboard',
    category: 'SaaS Analytics',
    framework: 'react',
    description: 'Interactive telemetry and revenue console with live range filters and clean tabular metrics.',
    accentColor: '#60a5fa',
    initialPrompt: 'Build a clean dark SaaS analytics dashboard in React + Tailwind with interactive filters.',
    initialResponse: 'Created PulseMetrics SaaS Analytics Dashboard with filterable timeframe controls and tabular metrics.',
    files: {
      'index.html': `<!doctype html><html><head><meta charset="UTF-8"><title>PulseMetrics Console</title></head><body class="bg-[#0b0d12] text-slate-100"></body></html>`,
      'src/App.tsx': `import React, { useState } from 'react';
import { ArrowUpRight, Search, Activity, Users, DollarSign } from 'lucide-react';

const DATA = {
  '7d': { revenue: '$48,290', users: '14,820', latency: '42ms', bars: [45, 62, 58, 74, 82, 79, 94] },
  '30d': { revenue: '$192,410', users: '52,190', latency: '39ms', bars: [38, 52, 61, 68, 74, 88, 96] },
  '90d': { revenue: '$541,800', users: '128,400', latency: '41ms', bars: [30, 44, 59, 71, 78, 86, 98] },
};

const ACCOUNTS = [
  { name: 'Orbital Labs', plan: 'Enterprise', mrr: '$4,200', status: 'Active' },
  { name: 'Northstar Robotics', plan: 'Scale', mrr: '$1,850', status: 'Active' },
  { name: 'Kinetix Studio', plan: 'Pro', mrr: '$640', status: 'Trial' },
  { name: 'Helios Compute', plan: 'Enterprise', mrr: '$6,400', status: 'Active' },
];

export default function App() {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [query, setQuery] = useState('');
  const metrics = DATA[range];
  const filtered = ACCOUNTS.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="min-h-screen bg-[#0b0d12] text-slate-100 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-white">PulseMetrics Console</h1>
            <p className="text-xs text-slate-400">Workspace performance and customer accounts</p>
          </div>
          <div className="flex items-center gap-1 bg-[#141720] border border-white/10 rounded-lg p-1">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={\`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer \${range === r ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white'}\`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#141720] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Net Revenue</span>
              <DollarSign className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-bold tabular-nums">{metrics.revenue}</div>
          </div>
          <div className="bg-[#141720] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Active Builders</span>
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold tabular-nums">{metrics.users}</div>
          </div>
          <div className="bg-[#141720] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Median Response</span>
              <Activity className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold tabular-nums">{metrics.latency}</div>
          </div>
        </div>

        <div className="bg-[#141720] border border-white/10 rounded-xl p-5">
          <div className="text-sm font-medium text-white mb-4">Daily Throughput</div>
          <div className="flex items-end gap-3 h-36">
            {metrics.bars.map((val, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full bg-blue-500/80 rounded-t-md transition-all" style={{ height: \`\${val}%\` }} />
                <span className="text-[11px] text-slate-500 tabular-nums">D{idx + 1}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#141720] border border-white/10 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-white/10 flex items-center justify-between gap-4">
            <span className="text-sm font-medium">Top Workspaces</span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter accounts..."
                className="pl-8 pr-3 py-1.5 bg-[#0b0d12] border border-white/10 rounded-lg text-xs text-white outline-none"
              />
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-white/10">
              <tr>
                <th className="px-4 py-3 font-medium">Organization</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">MRR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((acc) => (
                <tr key={acc.name} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium text-white flex items-center gap-1.5">
                    {acc.name} <ArrowUpRight className="w-3 h-3 text-slate-500" />
                  </td>
                  <td className="px-4 py-3 text-slate-300">{acc.plan}</td>
                  <td className="px-4 py-3 text-emerald-400">{acc.status}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-white">{acc.mrr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}`,
    },
  },
  {
    id: 'tpl-landing',
    title: 'Landing Page',
    category: 'Product Launch',
    framework: 'react',
    description: 'Clean product launch page with interactive spec selector and reservation form.',
    accentColor: '#a78bfa',
    initialPrompt: 'Build a modern hardware product launch landing page with interactive edition toggle.',
    initialResponse: 'Built Aether Audio Studio Monitor landing page with interactive trim configurator and reservation flow.',
    files: {
      'index.html': `<!doctype html><html><head><meta charset="UTF-8"><title>Aether Acoustic Monitor</title></head><body class="bg-[#111113] text-white"></body></html>`,
      'src/App.tsx': `import React, { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';

export default function App() {
  const [edition, setEdition] = useState<'studio' | 'master'>('studio');
  const [reserved, setReserved] = useState(false);

  return (
    <div className="min-h-screen bg-[#111113] text-zinc-100">
      <header className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between border-b border-white/10">
        <span className="font-semibold tracking-tight text-white">Aether Acoustics</span>
        <nav className="flex items-center gap-6 text-xs text-zinc-400">
          <a href="#specs" className="hover:text-white">Specs</a>
          <a href="#reserve" className="hover:text-white">Reserve</a>
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-16 space-y-16">
        <section className="max-w-2xl space-y-5">
          <p className="text-xs text-zinc-400">Reference Nearfield · 2026 Series</p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-tight">
            Pure acoustic clarity sculpted in milled aluminum.
          </h1>
          <p className="text-base text-zinc-400 leading-relaxed">
            Engineered with dual beryllium tweeters and zero-resonance enclosures for mastering rooms and desktop studios.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => setEdition('studio')}
              className={\`px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer \${edition === 'studio' ? 'bg-white text-black border-white' : 'border-white/15 text-zinc-300'}\`}
            >
              Studio Pair · $1,290
            </button>
            <button
              onClick={() => setEdition('master')}
              className={\`px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer \${edition === 'master' ? 'bg-white text-black border-white' : 'border-white/15 text-zinc-300'}\`}
            >
              Master Edition · $1,890
            </button>
          </div>
        </section>

        <section id="specs" className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/10 pt-10">
          <div>
            <div className="text-2xl font-semibold text-white tabular-nums">34Hz – 42kHz</div>
            <div className="text-xs text-zinc-400 mt-1">Flat frequency response (±1.2 dB)</div>
          </div>
          <div>
            <div className="text-2xl font-semibold text-white tabular-nums">{edition === 'studio' ? '180W' : '320W'}</div>
            <div className="text-xs text-zinc-400 mt-1">Class-D bi-amplified stage</div>
          </div>
          <div>
            <div className="text-2xl font-semibold text-white tabular-nums">0.4 ms</div>
            <div className="text-xs text-zinc-400 mt-1">DSP phase-aligned crossover</div>
          </div>
        </section>

        <section id="reserve" className="bg-[#18181b] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-medium text-white">
              {edition === 'studio' ? 'Aether Studio Pair' : 'Aether Master Edition'}
            </h2>
            <p className="text-xs text-zinc-400">Ships worldwide with calibrated measurement mic</p>
          </div>
          <button
            onClick={() => setReserved(true)}
            className="px-5 py-2.5 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-2 cursor-pointer hover:bg-zinc-200 transition-colors"
          >
            {reserved ? <><Check className="w-4 h-4" /> Reservation Confirmed</> : <>Reserve Build Slot <ArrowRight className="w-4 h-4" /></>}
          </button>
        </section>
      </main>
    </div>
  );
}`,
    },
  },
];
