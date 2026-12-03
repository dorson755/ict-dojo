import {
  advanceFare,
  createFareRun,
  pauseFare,
  typeFareKey,
  type FareMode,
  type FareRun,
} from '@/domains/typing/last-fare';

const LANES = [250, 320, 390];
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  part: boolean;
};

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
  let taxiX = LANES[run.lane];
  let particles: Particle[] = [];
  let artFailures = 0;
  let loaded = 0;
  const city = new Image();
  const sprites = new Image();

  function artDone(failed: boolean) {
    if (destroyed) return;
    loaded++;
    if (failed && artFailures++ === 0) onArtError();
    if (loaded === 2) onReady();
  }
  city.onload = () => artDone(false);
  city.onerror = () => artDone(true);
  sprites.onload = () => artDone(false);
  sprites.onerror = () => artDone(true);
  city.src = '/last-fare/city.png';
  sprites.src = '/last-fare/sprites.png';

  function emit(next: FareRun) {
    const old = run;
    run = next;
    if (next.eventId !== old.eventId) {
      effectAt = visualTime;
      if (next.effect === 'ram') {
        const x = LANES[old.task.lane];
        particles = [];
        for (let i = 0; i < 24; i++) {
          const angle = (i / 24) * Math.PI * 2;
          particles.push({
            x: x + ((i % 3) - 1) * 12,
            y: 300,
            vx: Math.cos(angle) * (40 + i * 3),
            vy: Math.sin(angle) * (40 + i * 3),
            life: 1.2,
            color: gore ? ['#a82945', '#e25361', '#90aa77', '#734c69'][i % 4] : '#f6bd46',
            part: gore && i % 4 >= 2,
          });
        }
      }
    }
    onStatus(run);
    published = previous;
  }
  function sprite(index: number, x: number, y: number, scale = 1) {
    if (sprites.complete && sprites.naturalWidth) {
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
      ctx!.fillRect(x - 10, y - 18, 20, 36);
    }
  }
  function draw(dt: number) {
    const c = ctx!;
    c.fillStyle = '#111b2b';
    c.fillRect(0, 0, 640, 400);
    const speed = run.effect === 'boost' && visualTime - effectAt < 900 ? 160 : 70;
    const scroll = reduced ? 0 : ((visualTime / 1000) * speed) % 640;
    if (city.complete && city.naturalWidth) {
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
    const age = visualTime - effectAt;
    const shake =
      !reduced && run.effect === 'hit' && age < 250
        ? Math.sin(age * 0.06) * 4 * (1 - age / 250)
        : 0;
    c.save();
    c.translate(Math.round(shake), 0);
    // The dispatch deadline is represented by the obstacle approaching the cab.
    const progress = run.taskElapsed / run.task.budget;
    const targetY = 20 + progress * 275;
    const targetX = LANES[run.task.lane];
    if (run.task.action === 'ram') {
      for (let i = 0; i < 3; i++) {
        sprite(2, targetX + (i - 1) * 18, targetY + (i % 2) * 20, 0.85);
      }
    } else if (run.task.action === 'swerve') {
      sprite(1, LANES[(run.task.lane + 1) % 3], targetY);
      c.strokeStyle = '#80cece';
      c.setLineDash([4, 5]);
      c.strokeRect(targetX - 22, targetY - 18, 44, 36);
      c.setLineDash([]);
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
    const target = LANES[run.lane];
    taxiX = reduced ? target : taxiX + (target - taxiX) * Math.min(1, dt * 12);
    if (!reduced && run.effect === 'boost' && age < 900) {
      c.fillStyle = '#80cece';
      c.fillRect(taxiX - 12, 338, 5, 22);
      c.fillRect(taxiX + 7, 338, 5, 22);
    }
    c.save();
    c.translate(Math.round(taxiX), 306);
    if (!reduced && run.effect === 'swerve' && age < 300)
      c.rotate(Math.sin((age / 300) * Math.PI) * 0.25);
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.fillRect(-18, -23, 36, 58);
    sprite(0, 0, 0, 1.25);
    c.restore();
    for (const p of particles) {
      if (!run.paused && run.phase === 'playing') {
        p.life -= dt;
        if (!reduced) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 100 * dt;
        }
      }
      if (p.life <= 0) continue;
      c.globalAlpha = Math.min(1, p.life * 2);
      c.fillStyle = p.color;
      // Gore-on: detached green heads/arms and jacket fragments. Gore-off: gold sparks only.
      c.fillRect(Math.round(p.x), Math.round(p.y), p.part ? 5 : 3, p.part ? 9 : 3);
    }
    c.globalAlpha = 1;
    particles = particles.filter((p) => p.life > 0);
    c.restore();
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
    draw(Math.min(dt / 1000, 0.1));
    frame = requestAnimationFrame(tick);
  }
  onStatus(run);
  draw(0);
  frame = requestAnimationFrame(tick);
  return {
    typeKey(key: string) {
      if (destroyed) return;
      // Account for focused time since the last frame before accepting input at a deadline.
      const now = performance.now();
      const next = advanceFare(run, Math.max(0, now - previous));
      previous = now;
      emit(typeFareKey(next, key));
      draw(0);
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
      particles = []; // Turning gore off removes existing blood and body parts immediately.
      draw(0);
    },
    setReducedMotion(enabled: boolean) {
      reduced = enabled;
      draw(0);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      city.onload = city.onerror = sprites.onload = sprites.onerror = null;
      particles = [];
    },
  };
}
