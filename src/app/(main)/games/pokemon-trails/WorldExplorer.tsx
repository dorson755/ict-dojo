'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { PokemonCollection } from '@/domains/typing/pokemon';
import {
  initialTrailWorld,
  nearbyWorldObject,
  walkTrailWorld,
  worldArea,
  worldRelics,
  worldTile,
  WORLD_AREAS,
  WORLD_DISCOVERIES,
  WORLD_HEIGHT,
  WORLD_SHRINES,
  WORLD_WIDTH,
} from '@/domains/typing/pokemon-world';
import type { TrailDirection } from '@/domains/typing/pokemon-world';
import { TRAIL_TRAINERS } from '@/domains/typing/pokemon-trainer';
import type { TrailTrainer } from '@/domains/typing/pokemon-trainer';
import styles from './world.module.css';

const TILE = 32;
const VIEW_W = 20,
  VIEW_H = 13;
const DIRECTION_ROW: Record<TrailDirection, number> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
};
const directions: Record<string, TrailDirection> = {
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
};
function TrainerSprite({
  trainer,
  direction = 'down',
  frame = 0,
  className,
}: {
  trainer: TrailTrainer;
  direction?: TrailDirection;
  frame?: number;
  className?: string;
}) {
  const sprite = TRAIL_TRAINERS[trainer];
  return (
    <svg
      className={className}
      viewBox={`${(frame % sprite.columns) * sprite.frameWidth} ${DIRECTION_ROW[direction] * 48} ${sprite.frameWidth} 48`}
      width={sprite.frameWidth}
      height="48"
      overflow="hidden"
      preserveAspectRatio="none"
      data-trainer={trainer}
      data-frame={frame % sprite.columns}
      aria-hidden="true"
    >
      <image
        href={`/pokemon-trails/trainers/${sprite.file}`}
        width={sprite.columns * sprite.frameWidth}
        height="192"
        style={{ imageRendering: 'pixelated' }}
      />
    </svg>
  );
}
const terrainColor = {
  grass: '#76a759',
  lawn: '#a7bf77',
  path: '#dbc594',
  bridge: '#b58b62',
  water: '#609ca6',
  tree: '#689254',
  sand: '#d4cd9f',
  stone: '#b5b49b',
};
const tiles = Array.from({ length: WORLD_HEIGHT * WORLD_WIDTH }, (_, i) => ({
  x: i % WORLD_WIDTH,
  y: Math.floor(i / WORLD_WIDTH),
  type: worldTile(i % WORLD_WIDTH, Math.floor(i / WORLD_WIDTH)),
}));
const WorldTerrain = memo(function WorldTerrain() {
  return (
    <>
      <defs>
        <pattern id="trail-grass" width="32" height="32" patternUnits="userSpaceOnUse">
          <rect width="32" height="32" fill="#83ad61" />
          <path d="M4 23l-1-6 5 4 3-7 2 9m9-13-2-5 5 3 3-5 1 7" fill="#578943" />
          <path d="M15 30l-1-5 4 3 2-6 2 8" fill="#a7c477" />
        </pattern>
        <pattern id="trail-water" width="32" height="32" patternUnits="userSpaceOnUse">
          <rect width="32" height="32" fill="#609ca6" />
          <path d="M3 9h12m5 13h9M0 30h6" stroke="#9ac8bc" strokeWidth="2" />
          <path d="M18 3h8M5 21h5" stroke="#4c8999" strokeWidth="2" />
        </pattern>
        <pattern id="trail-path" width="32" height="32" patternUnits="userSpaceOnUse">
          <rect width="32" height="32" fill="#dbc594" />
          <path d="M5 8h3m13 13h4M9 29h2" stroke="#bca77a" strokeWidth="2" />
        </pattern>
        <symbol id="trail-tree" viewBox="0 0 32 40">
          <path d="M13 28h7v11h-7z" fill="#806c4d" />
          <path d="M15 1 3 14h5L0 26l7 7h19l6-7-8-12h5L18 1z" fill="#3e7051" />
          <path d="M14 3 5 14h7l-8 11 6 4h11l5-4-9-12h6l-7-10z" fill="#56875a" />
          <path d="m14 5-6 8h9l-8 11h8l-2-8h5z" fill="#70985d" />
        </symbol>
        <symbol id="trail-person" viewBox="0 0 24 30">
          <ellipse cx="12" cy="28" rx="9" ry="2" fill="#294b43" opacity=".25" />
          <path d="M6 21h5v8H5v-3h1m7-5h5v5h1v3h-6z" fill="#344957" />
          <path d="M5 12h14v11H5z" fill="#bd514c" />
          <path d="M8 14h8v7H8z" fill="#e2bb76" />
          <path d="M3 14h3v9H3zm15 0h3v9h-3zM7 7h10v7H7z" fill="#ebc59b" />
          <path d="M5 4h14v7h-3V8H8v3H5z" fill="#3c4043" />
          <path d="M7 1h10v3h3v4H4V4h3z" fill="#c9584d" />
          <path d="M4 6h16v3H4z" fill="#e4d5ac" />
        </symbol>
      </defs>
      <rect width={WORLD_WIDTH * TILE} height={WORLD_HEIGHT * TILE} fill="#a7bf77" />
      {tiles.map(({ x, y, type }) => (
        <g key={`${x},${y}`} transform={`translate(${x * TILE} ${y * TILE})`}>
          <rect
            width="32"
            height="32"
            fill={
              type === 'grass'
                ? 'url(#trail-grass)'
                : type === 'water'
                  ? 'url(#trail-water)'
                  : type === 'path'
                    ? 'url(#trail-path)'
                    : terrainColor[type]
            }
          />
          {type === 'tree' && <use href="#trail-tree" x="-2" y="-8" width="36" height="44" />}
          {type === 'bridge' && (
            <path
              d="M0 4h32M0 13h32M0 22h32M0 30h32M3 0v32M29 0v32"
              stroke="#795e45"
              strokeWidth="2"
            />
          )}
          {type === 'stone' && <path d="M4 6h13v8H4zm15 12h10v9H19z" fill="#969e8b" opacity=".5" />}
          {type === 'lawn' && (x + y) % 3 === 0 && (
            <path d="M12 18h4v4h-4zm2-2v8m-4-4h8" stroke="#efe0a6" strokeWidth="2" />
          )}
        </g>
      ))}
      <g transform="translate(64 288)">
        <path d="M4 26h88v35H4z" fill="#e1cf9e" stroke="#786d56" strokeWidth="3" />
        <path d="M-4 25 14 0h68l18 25z" fill="#a3594a" stroke="#744d43" strokeWidth="3" />
        <path d="M10 15h78M16 5h65" stroke="#c27a5b" strokeWidth="3" />
        <path d="M37 34h22v27H37z" fill="#53675b" />
        <path d="M14 34h13v14H14zm56 0h13v14H70z" fill="#8eb9b5" stroke="#7c785a" strokeWidth="2" />
      </g>
      {WORLD_SHRINES.map((shrine) => (
        <g key={shrine.id} transform={`translate(${shrine.x * TILE} ${shrine.y * TILE})`}>
          <path d="M2 29h28v3H2zM6 12h20v17H6z" fill="#778b80" stroke="#4f6961" strokeWidth="2" />
          <path d="m2 12 14-12 14 12z" fill="#cad0af" stroke="#4f6961" strokeWidth="2" />
          <path d="m16 15 5 5-5 6-5-6z" fill="#e1bf76" />
        </g>
      ))}
      <g fill="#2d5149" fontFamily="monospace" fontSize="12" fontWeight="bold" textAnchor="middle">
        <text x="155" y="440">
          BASE CAMP
        </text>
        <text x="330" y="355">
          WHISPERING GROVE ↑
        </text>
        <text x="820" y="355">
          EMBERFALL RUINS ↑
        </text>
        <text x="820" y="435">
          SILVERWATER COAST ↓
        </text>
      </g>
    </>
  );
});

export default function WorldExplorer({
  collection,
  disabled,
  onTravel,
  onChooseTrainer,
}: {
  collection: PokemonCollection;
  disabled: boolean;
  onTravel: (
    directions: TrailDirection[],
    expectedSteps: number,
    interact: boolean,
  ) => Promise<{ collection: PokemonCollection; message: string }>;
  onChooseTrainer: (trainer: TrailTrainer) => Promise<PokemonCollection>;
}) {
  const [world, setWorld] = useState(() => collection.world ?? initialTrailWorld());
  const [syncing, setSyncing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState(
    'Your journey begins at camp. Focus the map, then use WASD or arrow keys to walk.',
  );
  const [journal, setJournal] = useState(false);
  const [choosingTrainer, setChoosingTrainer] = useState(!collection.trainer);
  const [trainerSaving, setTrainerSaving] = useState(false);
  const [trainerError, setTrainerError] = useState('');
  const [walking, setWalking] = useState(false);
  const [walkFrame, setWalkFrame] = useState(0);
  const current = useRef(world);
  const saved = useRef(world);
  const pending = useRef<TrailDirection[]>([]);
  const lock = useRef(false);
  const map = useRef<HTMLDivElement>(null);
  const firstTrainerChoice = useRef<HTMLButtonElement>(null);
  const changeTrainerButton = useRef<HTMLButtonElement>(null);
  const wasChoosingTrainer = useRef(false);
  const walkingTimer = useRef<number | null>(null);
  const lastStep = useRef(0);
  const interactionAttempt = useRef(false);
  const active = !!collection.active;
  const trainer = collection.trainer ? TRAIL_TRAINERS[collection.trainer] : null;
  const frameCount = trainer?.columns ?? 4;
  const area = worldArea(world.x, world.y);
  const nearby = nearbyWorldObject(world);
  const cx = Math.max(0, Math.min(WORLD_WIDTH - VIEW_W, world.x - Math.floor(VIEW_W / 2)));
  const cy = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_H, world.y - Math.floor(VIEW_H / 2)));

  useEffect(() => {
    if (!walking) return;
    const timer = window.setInterval(() => setWalkFrame((frame) => frame + 1), 100);
    return () => window.clearInterval(timer);
  }, [walking]);
  useEffect(
    () => () => {
      if (walkingTimer.current !== null) window.clearTimeout(walkingTimer.current);
    },
    [],
  );
  useEffect(() => {
    if (choosingTrainer) firstTrainerChoice.current?.focus();
    else if (wasChoosingTrainer.current) changeTrainerButton.current?.focus();
    wasChoosingTrainer.current = choosingTrainer;
  }, [choosingTrainer]);
  function animateStep() {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setWalking(true);
    if (walkingTimer.current !== null) window.clearTimeout(walkingTimer.current);
    walkingTimer.current = window.setTimeout(() => {
      setWalking(false);
      walkingTimer.current = null;
    }, 260);
  }
  async function chooseTrainer(trainerId: TrailTrainer) {
    setTrainerSaving(true);
    setTrainerError('');
    try {
      await onChooseTrainer(trainerId);
      setWalkFrame(0);
      setChoosingTrainer(false);
      setMessage(
        `${TRAIL_TRAINERS[trainerId].name} is ready to explore. Your collection and trail progress are unchanged.`,
      );
    } catch {
      setTrainerError('Your trainer could not be saved. Please try again.');
    } finally {
      setTrainerSaving(false);
    }
  }
  const sync = useCallback(
    async (interact = false) => {
      if (
        lock.current ||
        disabled ||
        active ||
        choosingTrainer ||
        !collection.trainer ||
        (!pending.current.length && !interact)
      )
        return;
      lock.current = true;
      interactionAttempt.current = interact;
      setSyncing(true);
      setFailed(false);
      try {
        const result = await onTravel([...pending.current], saved.current.steps, interact);
        const next = result.collection.world ?? saved.current;
        current.current = next;
        saved.current = next;
        pending.current = [];
        setDirty(false);
        setWorld(next);
        setMessage(result.collection.active ? 'A Pokémon appeared!' : result.message);
      } catch {
        setFailed(true);
        setMessage(
          'Trail save failed. Retry before walking again. If another tab changed your trail, reload to restore its saved position.',
        );
      } finally {
        lock.current = false;
        setSyncing(false);
      }
    },
    [disabled, active, choosingTrainer, collection.trainer, onTravel],
  );
  function move(direction: TrailDirection) {
    if (
      lock.current ||
      disabled ||
      active ||
      failed ||
      journal ||
      choosingTrainer ||
      !collection.trainer
    )
      return;
    const previous = current.current;
    const next = walkTrailWorld(previous, [direction]);
    current.current = next.world;
    pending.current.push(direction);
    setDirty(true);
    setWorld(next.world);
    if (next.world.steps > previous.steps) animateStep();
    if (next.trigger || pending.current.length >= 24) void sync();
  }
  // Save short walks too; the timeout is cancelled while the student keeps moving.
  useEffect(() => {
    if (!pending.current.length || syncing || failed) return;
    const timer = window.setTimeout(() => void sync(), 900);
    return () => window.clearTimeout(timer);
  }, [world, syncing, failed, sync]);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (pending.current.length) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, []);

  return (
    <section className={styles.explorer} aria-label="Pokémon overworld">
      <header className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>Kanto + Johto · Field expedition</span>
          <h2>{WORLD_AREAS[area].name}</h2>
        </div>
        <div className={styles.progress}>
          <span>{worldRelics(world)} / 3 relics</span>
          <span>
            {syncing ? 'Saving…' : failed ? 'Not saved' : dirty ? 'Exploring…' : 'Trail saved'}
          </span>
        </div>
      </header>
      {collection.trainer && !choosingTrainer && (
        <div className={styles.currentTrainer}>
          <TrainerSprite trainer={collection.trainer} className={styles.currentTrainerSprite} />
          <span>
            Exploring as <strong>{trainer?.name}</strong>
          </span>
          <button
            ref={changeTrainerButton}
            type="button"
            className={styles.changeTrainer}
            disabled={disabled || trainerSaving || syncing || dirty}
            onClick={() => {
              setTrainerError('');
              setChoosingTrainer(true);
            }}
          >
            Change trainer
          </button>
        </div>
      )}
      {choosingTrainer && (
        <section className={styles.trainerPicker} aria-label="Choose your trainer">
          <div className={styles.trainerPickerHeading}>
            <h3>{collection.trainer ? 'Choose a different trainer' : 'Choose your trainer'}</h3>
            <p>
              Your Pokémon collection and trail progress stay saved when you choose or change your
              trainer.
            </p>
          </div>
          <div className={styles.trainerGrid} role="group" aria-label="Available trainers">
            {(Object.keys(TRAIL_TRAINERS) as TrailTrainer[]).map((trainerId, index) => (
              <button
                key={trainerId}
                ref={index === 0 ? firstTrainerChoice : undefined}
                type="button"
                className={styles.trainerChoice}
                aria-pressed={collection.trainer === trainerId}
                disabled={disabled || trainerSaving}
                onClick={() => void chooseTrainer(trainerId)}
              >
                <TrainerSprite trainer={trainerId} className={styles.trainerPreview} />
                <span>Choose {TRAIL_TRAINERS[trainerId].name}</span>
              </button>
            ))}
          </div>
          {trainerError && (
            <p className={styles.trainerError} role="alert">
              {trainerError}
            </p>
          )}
          {collection.trainer && (
            <button
              type="button"
              className={styles.keepTrainer}
              disabled={trainerSaving}
              onClick={() => setChoosingTrainer(false)}
            >
              Keep {trainer?.name}
            </button>
          )}
        </section>
      )}
      <div className={styles.frame}>
        <div
          ref={map}
          className={styles.viewport}
          tabIndex={0}
          role="group"
          aria-label={`Walkable world. ${WORLD_AREAS[area].name}. Position ${world.x}, ${world.y}.`}
          aria-describedby="world-controls"
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight W A S D E Enter"
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const direction = directions[event.key];
            if (direction) {
              event.preventDefault();
              if (performance.now() - lastStep.current < 105 && event.repeat) return;
              lastStep.current = performance.now();
              move(direction);
            } else if (event.key === 'e' || event.key === 'E' || event.key === 'Enter') {
              event.preventDefault();
              if (!event.repeat && !journal) void sync(true);
            }
          }}
        >
          <svg
            viewBox={`0 0 ${VIEW_W * TILE} ${VIEW_H * TILE}`}
            className={styles.map}
            aria-hidden="true"
          >
            <g transform={`translate(${-cx * TILE} ${-cy * TILE})`}>
              <WorldTerrain />
              {WORLD_DISCOVERIES.filter((d) => !world.discoveries.includes(d.id)).map((d) => (
                <g key={d.id} transform={`translate(${d.x * TILE} ${d.y * TILE})`}>
                  <circle cx="16" cy="18" r="11" fill="#596e49" opacity=".25" />
                  <path
                    d="m16 4 5 9 9 4-9 4-5 9-5-9-9-4 9-4z"
                    fill="#f6d580"
                    stroke="#896d3c"
                    strokeWidth="2"
                  />
                  <path d="M16 11v12m-6-6h12" stroke="#fff2bd" strokeWidth="2" />
                </g>
              ))}
              {collection.trainer ? (
                <g
                  transform={`translate(${world.x * TILE + (TILE - trainer!.frameWidth) / 2} ${world.y * TILE - 16})`}
                >
                  <TrainerSprite
                    trainer={collection.trainer}
                    direction={world.facing}
                    frame={walking ? walkFrame % frameCount : 0}
                    className={styles.mapTrainer}
                  />
                </g>
              ) : (
                <g
                  transform={`translate(${world.x * TILE + 4} ${world.y * TILE - 4})`}
                  data-facing={world.facing}
                >
                  <use href="#trail-person" width="24" height="32" />
                </g>
              )}
            </g>
          </svg>
          <span className={styles.focusHint}>Click the map to walk · WASD / arrows</span>
          {syncing && (
            <div className={styles.mapStatus} role="status">
              Checking the trail…
            </div>
          )}
          {(disabled || active || choosingTrainer || !collection.trainer) && (
            <div className={styles.mapStatus} role="status">
              {choosingTrainer || !collection.trainer
                ? 'Choose a trainer before exploring.'
                : active
                  ? 'Resume or leave your unfinished encounter to walk.'
                  : 'Saving your expedition…'}
            </div>
          )}
        </div>
        <aside className={styles.side}>
          <svg
            viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
            className={styles.minimap}
            aria-label="World overview"
            role="img"
          >
            {tiles.map(({ x, y, type }) => (
              <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={terrainColor[type]} />
            ))}
            {WORLD_SHRINES.map((s) => (
              <rect key={s.id} x={s.x} y={s.y} width="1.4" height="1.4" fill="#f9e2ad" />
            ))}
            <rect
              x={world.x - 0.2}
              y={world.y - 0.2}
              width="1.5"
              height="1.5"
              fill="#992e37"
              stroke="#fff3cf"
              strokeWidth=".3"
            />
          </svg>
          <p>{WORLD_AREAS[area].hint}</p>
          <dl className={styles.legend}>
            <div>
              <dt>Gold sparkle</dt>
              <dd>A discovery</dd>
            </div>
            <div>
              <dt>Stone shrine</dt>
              <dd>A legendary secret</dd>
            </div>
            <div>
              <dt>Tall grass</dt>
              <dd>Wild encounters</dd>
            </div>
          </dl>
          <p className={styles.quiet}>
            Legendaries are very rare in any grass. Three relics + five wins awaken the shrines.
            Words always match your typing belt.
          </p>
        </aside>
      </div>
      <div className={styles.toolbar}>
        <div className={styles.pad} role="group" aria-label="Walking controls">
          {(['up', 'left', 'down', 'right'] as const).map((direction) => (
            <button
              key={direction}
              type="button"
              aria-label={`Walk ${direction}`}
              disabled={
                disabled ||
                active ||
                syncing ||
                failed ||
                journal ||
                choosingTrainer ||
                !collection.trainer
              }
              onClick={() => {
                move(direction);
                map.current?.focus();
              }}
            >
              {{ up: '↑', left: '←', down: '↓', right: '→' }[direction]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.interact}
          disabled={
            disabled ||
            active ||
            syncing ||
            failed ||
            journal ||
            choosingTrainer ||
            !collection.trainer
          }
          onClick={() => {
            void sync(true);
            map.current?.focus();
          }}
        >
          {nearby ? `Examine ${nearby.object.name}` : 'Examine nearby'} <kbd>E</kbd>
        </button>
        <button
          type="button"
          disabled={syncing || choosingTrainer}
          aria-expanded={journal}
          onClick={() => {
            setJournal(!journal);
            if (journal) map.current?.focus();
          }}
        >
          Field journal · {world.discoveries.length}/{WORLD_DISCOVERIES.length}
        </button>
        {failed && (
          <button type="button" onClick={() => void sync(interactionAttempt.current)}>
            Retry trail save
          </button>
        )}
      </div>
      <p className={styles.message} role="status" aria-live="polite">
        {message}
      </p>
      <p id="world-controls" className={styles.instructions}>
        Focus the map to walk with WASD or arrow keys. E / Enter examines a nearby object. Tab
        leaves the map. Walking pauses during saves, battles, and while the journal is open.
      </p>
      {journal && (
        <section className={styles.journal} aria-label="Discovery journal">
          <h3>Your discoveries</h3>
          <ul>
            {WORLD_DISCOVERIES.map((d) => (
              <li key={d.id}>
                <strong>{world.discoveries.includes(d.id) ? d.name : 'Undiscovered'}</strong>
                <p>
                  {world.discoveries.includes(d.id)
                    ? d.text
                    : 'Search the meadow, woodland, coast, and ruins for gold markers.'}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
