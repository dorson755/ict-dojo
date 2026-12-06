import {
  advanceFare,
  createFareRun,
  pauseFare,
  typeFareKey,
  type FareMode,
  type FareRun,
} from '@/domains/typing/last-fare';

const LANES = [250, 320, 390];
const CAB_Y = 306;
const GRAVITY = 520;
const HIT_STOP_MS = 90;
const LUNGE_MS = 120;
/** Cell layout of public/last-fare/gore.png; the asset test compares it to the manifest. */
export const GORE_LAYOUT = {
  size: [448, 162],
  blast: { x: 0, y: 0, w: 34, h: 34, frames: 13 },
  burst: { x: 0, y: 34, w: 20, h: 20, frames: 9 },
  gibs: { x: 0, y: 54, w: 12, h: 12, frames: 21 },
  stains: { x: 0, y: 66, w: 32, h: 32, frames: 8 },
  mist: { x: 0, y: 98, w: 64, h: 64, frames: 1 },
  parts: { x: 64, y: 98, w: 16, h: 16, frames: 4 },
} as const;
type Cell = Exclude<keyof typeof GORE_LAYOUT, 'size'>;
type Particle = {
  kind: 'part' | 'gib' | 'drop' | 'spark' | 'smoke' | 'glass' | 'body';
  frame: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  life: number;
  max: number;
  color: string;
};
/** Ground-layer marks scroll with the road: screen y = road + w. */
type Decal = {
  cell: Cell | 'tire';
  frame: number;
  x: number;
  w: number;
  rot: number;
  scale: number;
};
type Anim = { cell: 'blast' | 'burst' | 'mist'; x: number; y: number; t: number; scale: number };
type Passing = { sprite: number; x: number; y: number };
type Banner = { text: string; x: number; y: number; t: number; color: string };

const MAX_PARTICLES = 220;
const MAX_DECALS = 70;
const MAX_TIRE = 160;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pickOf = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

/** Canvas presentation around the independently tested dispatch simulation. */
export function createFareGame(
  canvas: HTMLCanvasElement,
  mode: FareMode,
  seed: number,
  onStatus: (run: FareRun) => void,
  onReady: () => void,
  onArtError: () => void,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  canvas.width = 640;
  canvas.height = 400;
  ctx.imageSmoothingEnabled = false;
  let run = pauseFare(createFareRun(mode, seed), true);
  let gore = false;
  let reduced = false;
  let destroyed = false;
  let previous = performance.now();
  let published = 0;
  let frame = 0;
  let visualTime = 0;
  let effectAt = -10_000;
  let road = 0;
  let speed = 70;
  let trauma = 0;
  let hitStopUntil = 0;
  let taxiX = LANES[run.lane];
  let taxiVx = 0;
  let tilt = 0;
  let lunge = 0;
  /** A clean ram launches the cab at the horde; the hit lands when it arrives. */
  let charge: { victims: { x: number; y: number }[]; x: number; dist: number; at: number } | null =
    null;
  let particles: Particle[] = [];
  let decals: Decal[] = [];
  let tire: Decal[] = [];
  let anims: Anim[] = [];
  let passing: Passing[] = [];
  let banners: Banner[] = [];
  let artFailures = 0;
  let loaded = 0;
  const city = new Image();
  const sprites = new Image();
  const goreArt = new Image();
  const images = [city, sprites, goreArt];

  function artDone(failed: boolean) {
    if (destroyed) return;
    loaded++;
    if (failed && artFailures++ === 0) onArtError();
    if (loaded === images.length) onReady();
  }
  for (const image of images) {
    image.onload = () => artDone(false);
    image.onerror = () => artDone(true);
  }
  city.src = '/last-fare/city.png';
  sprites.src = '/last-fare/sprites.png';
  goreArt.src = '/last-fare/gore.png';
  const ready = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

  function obstacleY(state: FareRun) {
    // The dispatch deadline is represented by the obstacle approaching the cab.
    return 20 + Math.min(1, state.taskElapsed / state.task.budget) * 275;
  }
  function horde(state: FareRun) {
    const count = 3 + (state.taskIndex % 4);
    const x = LANES[state.task.lane];
    const y = obstacleY(state);
    return Array.from({ length: count }, (_, i) => ({
      x: x + ((i % 3) - 1) * 17 + (i >= 3 ? 8 : 0),
      y: y - Math.floor(i / 3) * 24 + (i % 2) * 9,
    }));
  }
  function add(p: Omit<Particle, 'max' | 'rot' | 'spin'> & Partial<Particle>) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push({ rot: 0, spin: 0, max: p.life, ...p });
  }
  function decal(d: Decal) {
    // A still road never scrolls marks away, so reduced motion keeps only the latest few.
    while (decals.length >= (reduced ? 16 : MAX_DECALS)) decals.shift();
    decals.push(d);
  }
  function stain(x: number, y: number, green: boolean) {
    decal({
      cell: 'stains',
      frame: Math.floor(Math.random() * 4) + (green ? 4 : 0),
      x,
      w: y - road,
      rot: rand(0, Math.PI * 2),
      scale: rand(1.2, 1.9),
    });
  }
  function dismember(x: number, y: number) {
    if (reduced) {
      // No flying debris: the aftermath appears in place.
      stain(x, y, Math.random() < 0.7);
      for (let part = 0; part < 4; part++)
        decal({
          cell: 'parts',
          frame: part,
          x: x + rand(-16, 16),
          w: y + rand(-12, 12) - road,
          rot: rand(-1.5, 1.5),
          scale: 1,
        });
      return;
    }
    // Head, torso, two arms, two legs: each limb leaves the body on its own arc.
    for (const part of [0, 1, 2, 2, 3, 3]) {
      add({
        kind: 'part',
        frame: part,
        x,
        y,
        z: 10,
        vx: rand(-150, 150),
        vy: rand(-190, -40),
        vz: rand(140, 260),
        rot: rand(0, 6),
        spin: rand(-14, 14),
        life: 2.4,
        color: '#90aa77',
      });
    }
    for (let i = 0; i < 7; i++)
      add({
        kind: 'gib',
        frame: Math.floor(Math.random() * GORE_LAYOUT.gibs.frames),
        x,
        y,
        z: 8,
        vx: rand(-200, 200),
        vy: rand(-220, 40),
        vz: rand(100, 300),
        spin: rand(-18, 18),
        life: 2,
        color: '#8e1b2c',
      });
    for (let i = 0; i < 14; i++)
      add({
        kind: 'drop',
        frame: 0,
        x,
        y,
        z: 6,
        vx: rand(-240, 240),
        vy: rand(-260, 60),
        vz: rand(60, 220),
        life: rand(0.5, 1),
        color: pickOf(['#a82945', '#8e1b2c', '#5d8a3a', '#d9515d']),
      });
    anims.push({ cell: 'blast', x, y, t: 0, scale: 2 });
    anims.push({ cell: 'burst', x: x + rand(-10, 10), y: y - 8, t: -60, scale: 2 });
    anims.push({ cell: 'mist', x, y, t: 0, scale: 1 });
    stain(x, y, Math.random() < 0.7);
  }
  function sparks(
    x: number,
    y: number,
    count: number,
    colors: readonly string[],
    kind: 'spark' | 'glass',
  ) {
    if (reduced) return;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const force = rand(60, 200);
      add({
        kind,
        frame: 0,
        x,
        y,
        z: 6,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force,
        vz: rand(40, 160),
        spin: rand(-10, 10),
        life: rand(0.4, 0.8),
        color: colors[i % colors.length],
      });
    }
  }
  function impact(amount: number, freeze: boolean) {
    if (reduced) return;
    trauma = Math.min(1, trauma + amount);
    if (freeze) hitStopUntil = performance.now() + HIT_STOP_MS;
  }
  function banner(text: string, x: number, color: string, y = CAB_Y - 52) {
    banners = [...banners.slice(-2), { text, x, y, t: 0, color }];
  }
  function strike(victims: { x: number; y: number }[], laneX: number) {
    for (const v of victims) {
      if (gore) dismember(v.x, v.y);
      else if (!reduced) {
        // Gore off: zombies are knocked aside whole, with gold sparks only.
        add({
          kind: 'body',
          frame: 2,
          x: v.x,
          y: v.y,
          z: 4,
          vx: (v.x < laneX ? -1 : 1) * rand(120, 220),
          vy: rand(-140, -60),
          vz: rand(120, 200),
          spin: rand(-8, 8),
          life: 1.4,
          color: '#734c69',
        });
        sparks(v.x, v.y, 8, ['#f6bd46', '#ffe0a0'], 'spark');
      }
    }
    impact(0.45 + victims.length * 0.06, true);
    // Beside the impact, so it never covers the splatter or the next dispatch's obstacle.
    const nearest = Math.max(...victims.map((v) => v.y));
    const side = laneX > LANES[1] ? -70 : 70;
    banner(`${victims.length} DOWN`, laneX + side, gore ? '#e25361' : '#f6bd46', nearest + 4);
  }

  function emit(next: FareRun) {
    const old = run;
    run = next;
    if (next.eventId !== old.eventId) {
      effectAt = visualTime;
      if (next.effect === 'ram') {
        const victims = horde(old);
        const laneX = LANES[old.task.lane];
        if (charge) strike(charge.victims, charge.x);
        charge = null;
        if (reduced) strike(victims, laneX);
        else {
          const nearest = Math.max(...victims.map((v) => v.y));
          const dist = Math.max(0, CAB_Y - 44 - nearest);
          charge = { victims, x: laneX, dist, at: visualTime + LUNGE_MS };
        }
      } else if (next.effect === 'swerve') {
        if (!reduced) passing.push({ sprite: 1, x: LANES[old.task.from], y: obstacleY(old) });
        banner('NEAR MISS', (LANES[old.task.from] + LANES[old.task.lane]) / 2, '#80cece');
        impact(0.15, false);
      } else if (next.effect === 'pickup') {
        banner('FARE IN', LANES[old.task.lane], '#f6bd46');
      } else if (next.effect === 'boost') {
        banner('SHORTCUT', LANES[old.task.lane], '#80cece');
        impact(0.12, false);
      } else if (next.effect === 'hit') {
        const x = taxiX;
        sparks(x, CAB_Y - 30, 14, ['#f6bd46', '#ffe0a0', '#be762b'], 'spark');
        sparks(x, CAB_Y - 30, 10, ['#80cece', '#306576', '#e5d9b6'], 'glass');
        impact(0.7, true);
      }
    }
    onStatus(run);
    published = previous;
  }
  function sprite(index: number, x: number, y: number, scale = 1) {
    if (ready(sprites)) {
      ctx!.drawImage(
        sprites,
        index * 32,
        0,
        32,
        64,
        Math.round(x - 16 * scale),
        Math.round(y - 32 * scale),
        32 * scale,
        64 * scale,
      );
    } else {
      ctx!.fillStyle = index === 0 ? '#f6bd46' : index === 1 ? '#734c69' : '#90aa77';
      ctx!.fillRect(x - 10 * scale, y - 18 * scale, 20 * scale, 36 * scale);
    }
  }
  function cell(name: Cell, index: number, x: number, y: number, scale = 1, rot = 0) {
    const c = ctx!;
    const box = GORE_LAYOUT[name];
    const w = box.w * scale;
    const h = box.h * scale;
    if (!ready(goreArt)) {
      c.fillStyle = name === 'stains' && index >= 4 ? '#5d8a3a' : '#a82945';
      c.fillRect(Math.round(x - w / 4), Math.round(y - h / 4), Math.ceil(w / 2), Math.ceil(h / 2));
      return;
    }
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (rot) c.rotate(rot);
    c.drawImage(goreArt, box.x + index * box.w, box.y, box.w, box.h, -w / 2, -h / 2, w, h);
    c.restore();
  }

  function update(dt: number) {
    const boosting = run.effect === 'boost' && visualTime - effectAt < 900;
    speed += ((boosting ? 190 : 70) - speed) * Math.min(1, dt * 5);
    const travel = reduced ? 0 : speed * dt;
    road += travel;
    // Typing steers: a swerve line pulls the cab toward the gap as it is typed.
    const steer =
      run.task.action === 'swerve' && run.phase === 'playing'
        ? (run.cursor / run.task.prompt.length) * 0.45
        : 0;
    const target = LANES[run.lane] + (LANES[run.task.lane] - LANES[run.lane]) * steer;
    const before = taxiX;
    taxiX = reduced ? target : taxiX + (target - taxiX) * Math.min(1, dt * (charge ? 30 : 9));
    if (charge) {
      const p = Math.min(1, 1 - (charge.at - visualTime) / LUNGE_MS);
      lunge = charge.dist * (1 - (1 - p) * (1 - p));
      if (visualTime >= charge.at) {
        strike(charge.victims, charge.x);
        charge = null;
      }
    } else lunge += (0 - lunge) * Math.min(1, dt * 5);
    const cabY = CAB_Y - lunge;
    taxiVx = dt > 0 ? (taxiX - before) / dt : 0;
    const lean = reduced ? 0 : Math.max(-0.38, Math.min(0.38, taxiVx / 520));
    tilt += (lean - tilt) * Math.min(1, dt * 14);
    if (!reduced && Math.abs(taxiVx) > 70) {
      for (const side of [-13, 13]) {
        if (tire.length >= MAX_TIRE) tire.shift();
        tire.push({
          cell: 'tire',
          frame: 0,
          x: taxiX + side,
          w: cabY + 26 - road,
          rot: tilt,
          scale: 1,
        });
      }
      if (Math.random() < dt * 30)
        add({
          kind: 'smoke',
          frame: 0,
          x: taxiX + pickOf([-14, 14]),
          y: cabY + 30,
          z: 0,
          vx: rand(-20, 20),
          vy: rand(10, 40),
          vz: 20,
          life: 0.6,
          color: '#c9c7bd',
        });
    }
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt + travel;
      p.rot += p.spin * dt;
      if (p.kind === 'smoke') continue;
      p.z += p.vz * dt;
      p.vz -= GRAVITY * dt;
      if (p.z <= 0) {
        p.z = 0;
        if (p.vz < -140 && (p.kind === 'part' || p.kind === 'gib')) {
          p.vz *= -0.35; // One small bounce before limbs settle on the asphalt.
          p.spin *= 0.5;
        } else {
          p.vz = 0;
          const drag = Math.max(0, 1 - dt * 7);
          p.vx *= drag;
          p.vy *= drag;
          p.spin *= drag;
          if ((p.kind === 'part' || p.kind === 'gib') && Math.hypot(p.vx, p.vy) < 12) {
            decal({
              cell: p.kind === 'part' ? 'parts' : 'gibs',
              frame: p.frame,
              x: p.x,
              w: p.y - road,
              rot: p.rot,
              scale: 1,
            });
            p.life = 0;
          }
        }
      }
    }
    particles = particles.filter((p) => p.life > 0 && p.y < 460 && p.x > -40 && p.x < 680);
    for (const a of anims) {
      a.t += dt * 1000;
      a.y += travel;
    }
    anims = anims.filter((a) => a.t < (a.cell === 'mist' ? 700 : GORE_LAYOUT[a.cell].frames * 45));
    for (const p of passing) p.y += travel + dt * 90;
    passing = passing.filter((p) => p.y < 460);
    for (const b of banners) b.t += dt * 1000;
    banners = banners.filter((b) => b.t < 900);
    decals = decals.filter((d) => d.w + road < 440);
    tire = tire.filter((d) => d.w + road < 420);
    trauma = Math.max(0, trauma - dt * 1.8);
  }

  function draw() {
    const c = ctx!;
    c.fillStyle = '#111b2b';
    c.fillRect(0, 0, 640, 400);
    const scroll = road % 640;
    if (ready(city)) {
      for (let y = scroll - 640; y < 400; y += 640) c.drawImage(city, 0, Math.round(y), 640, 640);
    } else {
      c.fillStyle = '#233849';
      c.fillRect(0, 0, 185, 400);
      c.fillRect(455, 0, 185, 400);
      c.fillStyle = '#f6bd46';
      for (let y = (scroll % 60) - 60; y < 400; y += 60) c.fillRect(318, y, 4, 24);
    }
    c.fillStyle = 'rgba(5, 12, 22, .18)';
    c.fillRect(0, 0, 640, 400);
    c.save();
    // Trauma shake: offset scales with trauma squared so small hits stay subtle.
    if (!reduced && trauma > 0) {
      const amount = trauma * trauma;
      c.translate(Math.round(rand(-1, 1) * 9 * amount), Math.round(rand(-1, 1) * 7 * amount));
    }
    c.fillStyle = 'rgba(7, 10, 14, .55)';
    for (const t of tire) c.fillRect(Math.round(t.x - 2), Math.round(t.w + road), 4, 3);
    for (const d of decals) {
      if (d.cell !== 'tire') cell(d.cell, d.frame, d.x, d.w + road, d.scale, d.rot);
    }
    if (!reduced && run.effect === 'boost' && visualTime - effectAt < 900) {
      c.fillStyle = 'rgba(128, 206, 206, .45)';
      for (let i = 0; i < 14; i++) {
        const x = 190 + ((i * 97) % 260);
        const y = ((road * 3 + i * 61) % 460) - 60;
        c.fillRect(x, Math.round(y), 2, 26);
      }
    }
    const targetY = obstacleY(run);
    const targetX = LANES[run.task.lane];
    if (run.phase === 'playing') {
      if (run.task.action === 'ram') {
        for (const z of horde(run)) sprite(2, z.x, z.y, 0.85);
      } else if (run.task.action === 'swerve') {
        const wreckX = LANES[run.task.from];
        sprite(1, wreckX, targetY);
        c.strokeStyle = '#d9515d';
        c.lineWidth = 2;
        c.setLineDash([4, 5]);
        c.strokeRect(wreckX - 20, targetY - 34, 40, 68);
        c.setLineDash([]);
        // Chevron points the way the dispatch line will steer.
        const dir = run.task.direction === 'left' ? -1 : 1;
        c.strokeStyle = '#80cece';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(targetX - 8 * dir, targetY - 12);
        c.lineTo(targetX + 8 * dir, targetY);
        c.lineTo(targetX - 8 * dir, targetY + 12);
        c.stroke();
      } else if (run.task.action === 'pickup') {
        sprite(3, targetX, targetY);
        c.fillStyle = '#f6bd46';
        c.fillRect(targetX - 18, targetY - 38, 36, 3);
      } else {
        c.strokeStyle = '#80cece';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(targetX - 18, targetY + 8);
        c.lineTo(targetX, targetY - 12);
        c.lineTo(targetX + 18, targetY + 8);
        c.stroke();
      }
    }
    for (const p of passing) sprite(p.sprite, p.x, p.y);
    if (charge) for (const z of charge.victims) sprite(2, z.x, z.y, 0.85);
    if (!reduced && run.effect === 'swerve' && visualTime - effectAt < 350) {
      // Wind streaks in the gap between the cab and the wreck it just missed.
      c.fillStyle = 'rgba(229, 217, 182, .8)';
      const mid = (taxiX + LANES[run.task.from]) / 2;
      for (let i = 0; i < 4; i++)
        c.fillRect(Math.round(mid - 6 + i * 4), CAB_Y - 30 + i * 13, 2, 18);
    }
    c.save();
    c.translate(Math.round(taxiX), Math.round(CAB_Y - lunge));
    if (tilt) c.rotate(tilt);
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.fillRect(-18, -23, 36, 58);
    sprite(0, 0, 0, 1.25);
    c.restore();
    for (const p of particles) {
      const y = p.y - p.z;
      c.globalAlpha = Math.max(0, Math.min(1, (p.life / p.max) * 3));
      if (p.z > 2 && (p.kind === 'part' || p.kind === 'gib' || p.kind === 'body')) {
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.fillRect(Math.round(p.x - 4), Math.round(p.y), 8, 3);
      }
      if (p.kind === 'part') cell('parts', p.frame, p.x, y, 1 + p.z / 160, p.rot);
      else if (p.kind === 'gib') cell('gibs', p.frame, p.x, y, 1 + p.z / 200, p.rot);
      else if (p.kind === 'body') {
        c.save();
        c.translate(Math.round(p.x), Math.round(y));
        c.rotate(p.rot);
        sprite(2, 0, 0, 0.85);
        c.restore();
      } else {
        c.fillStyle = p.color;
        const size = p.kind === 'smoke' ? 6 + (1 - p.life / p.max) * 8 : p.kind === 'glass' ? 2 : 3;
        if (p.kind === 'smoke') c.globalAlpha *= 0.35;
        c.fillRect(Math.round(p.x - size / 2), Math.round(y - size / 2), size, size);
      }
    }
    c.globalAlpha = 1;
    for (const a of anims) {
      if (a.t < 0) continue;
      if (a.cell === 'mist') {
        c.globalAlpha = 0.55 * (1 - a.t / 700);
        cell('mist', 0, a.x, a.y, 1 + a.t / 500);
        c.globalAlpha = 1;
      } else cell(a.cell, Math.floor(a.t / 45), a.x, a.y, a.scale);
    }
    if (!reduced && run.effect === 'hit' && visualTime - effectAt < 140) {
      c.fillStyle = 'rgba(217, 81, 93, .28)';
      c.fillRect(-20, -20, 680, 440);
    }
    c.restore();
    c.font = 'bold 14px monospace';
    c.textAlign = 'center';
    for (const b of banners) {
      const rise = reduced ? 0 : b.t * 0.03;
      c.globalAlpha = Math.min(1, (900 - b.t) / 300);
      c.fillStyle = '#071017';
      c.fillText(b.text, Math.round(b.x) + 2, Math.round(b.y - rise) + 2);
      c.fillStyle = b.color;
      c.fillText(b.text, Math.round(b.x), Math.round(b.y - rise));
    }
    c.globalAlpha = 1;
    c.textAlign = 'left';
    c.fillStyle = '#071017';
    c.fillRect(12, 14, 145, 26);
    c.fillStyle = '#f6bd46';
    c.font = 'bold 12px monospace';
    c.fillText('SECTOR 09 / NIGHT', 22, 31);
    c.fillStyle = '#071017';
    c.fillRect(487, 14, 140, 26);
    c.fillStyle = '#80cece';
    c.fillText(gore ? 'GORE: ON' : 'GORE: OFF', 501, 31);
  }
  function tick(now: number) {
    if (destroyed) return;
    const dt = Math.max(0, now - previous);
    previous = now;
    if (!run.paused && run.phase === 'playing') {
      visualTime += dt;
      const next = advanceFare(run, dt);
      if (next.eventId !== run.eventId || next.phase !== run.phase || now - published >= 100)
        emit(next);
      else run = next;
    }
    // Hit-stop freezes only the picture; the shift clock keeps running.
    const animating =
      !run.paused && (run.phase === 'playing' || particles.length > 0 || charge !== null);
    if (animating && now >= hitStopUntil) update(Math.min(dt / 1000, 0.1));
    draw();
    frame = requestAnimationFrame(tick);
  }
  onStatus(run);
  draw();
  frame = requestAnimationFrame(tick);
  return {
    typeKey(key: string) {
      if (destroyed) return;
      // Account for focused time since the last frame before accepting input at a deadline.
      const now = performance.now();
      const next = advanceFare(run, Math.max(0, now - previous));
      previous = now;
      emit(typeFareKey(next, key));
      draw();
    },
    pause(paused: boolean) {
      if (destroyed) return;
      const now = performance.now();
      const next = advanceFare(run, Math.max(0, now - previous));
      previous = now;
      emit(pauseFare(next, paused));
    },
    setGore(enabled: boolean) {
      gore = enabled;
      // Toggling removes every existing effect, so no blood, limbs or stains outlive "off".
      particles = [];
      decals = [];
      anims = [];
      draw();
    },
    setReducedMotion(enabled: boolean) {
      reduced = enabled;
      if (enabled) {
        if (charge) strike(charge.victims, charge.x);
        charge = null;
        lunge = 0;
        passing = [];
        trauma = 0;
        tilt = 0;
        particles = [];
        anims = [];
      }
      draw();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      for (const image of images) image.onload = image.onerror = null;
      particles = [];
      decals = [];
      tire = [];
      anims = [];
    },
  };
}
