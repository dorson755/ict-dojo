'use client';

import { useEffect, useRef, useState } from 'react';
import { fareStats, SHIFT_MS, type FareMode, type FareRun } from '@/domains/typing/last-fare';
import { createFareGame } from './fare-engine';
import styles from './fare.module.css';

const MODES: { id: FareMode; name: string; description: string }[] = [
  { id: 'rookie', name: 'Rookie route', description: 'Short word pairs. Room to breathe.' },
  { id: 'night', name: 'Night shift', description: 'Sentences, capitals, punctuation.' },
  { id: 'graveyard', name: 'Graveyard', description: 'Numbers & symbols. Bad decisions.' },
];

export default function LastFareClient() {
  const [screen, setScreen] = useState<'warning' | 'garage' | 'drive'>('warning');
  const [gore, setGore] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [mode, setMode] = useState<FareMode>('rookie');
  const [seed, setSeed] = useState(1);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<FareRun | null>(null);
  const [artError, setArtError] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const game = useRef<ReturnType<typeof createFareGame> | null>(null);
  const finished = status?.phase === 'finished';
  const paused = status?.paused && !finished;
  const stats = status ? fareStats(status) : null;

  useEffect(() => {
    primary.current?.focus();
  }, [screen, finished, paused]);

  useEffect(() => {
    if (screen !== 'drive' || !canvas.current) return;
    let cancelled = false;
    try {
      const instance = createFareGame(
        canvas.current,
        mode,
        seed,
        setStatus,
        () => {
          queueMicrotask(() => {
            if (cancelled) return;
            setReady(true);
            game.current?.pause(false);
            input.current?.focus();
          });
        },
        () => setArtError(true),
      );
      game.current = instance;
      return () => {
        cancelled = true;
        instance.destroy();
        game.current = null;
      };
    } catch {
      queueMicrotask(() => {
        if (!cancelled) setError('This browser cannot start the cab. Try another browser.');
      });
      return () => {
        cancelled = true;
      };
    }
  }, [screen, mode, seed]);

  useEffect(() => {
    game.current?.setGore(gore);
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => game.current?.setReducedMotion(reduceMotion || preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, [gore, reduceMotion, screen, seed]);

  useEffect(() => {
    const pause = () => game.current?.pause(true);
    const hidden = () => {
      if (document.hidden) pause();
    };
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  function start() {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    setSeed(value[0]);
    setReady(false);
    setStatus(null);
    setArtError(false);
    setError('');
    setNotice('');
    setScreen('drive');
  }
  function resume() {
    game.current?.pause(false);
    input.current?.focus();
  }
  function returnToGarage() {
    setScreen('garage');
    setStatus(null);
    setReady(false);
  }

  const settings = (
    <div className={styles.settings}>
      <label className={styles.toggle}>
        <input type="checkbox" checked={gore} onChange={(e) => setGore(e.target.checked)} />
        Pixel gore <span>{gore ? 'ON' : 'OFF'}</span>
      </label>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={reduceMotion}
          onChange={(e) => setReduceMotion(e.target.checked)}
        />
        Reduce motion
      </label>
    </div>
  );

  if (screen === 'warning')
    return (
      <section className={styles.warning} aria-labelledby="content-heading">
        <p className={styles.eyebrow}>BEFORE YOU CLOCK IN</p>
        <h2 id="content-heading">Not your usual school run.</h2>
        <p>
          Last Fare is a fictional zombie-driving arcade game with dark humor and cartoon violence.
          Turning pixel gore on adds blood, gibs, and zombies torn apart in pixel art.
        </p>
        <p>Gore is off by default. You can change it at any time. Leave if this is not for you.</p>
        {settings}
        <button ref={primary} className={styles.primary} onClick={() => setScreen('garage')}>
          I understand. Enter the garage.
        </button>
        <a className={styles.textLink} href="/games">
          No thanks, back to games
        </a>
      </section>
    );

  if (screen === 'garage')
    return (
      <section className={styles.garage} aria-labelledby="garage-heading">
        <div className={styles.preview} aria-hidden="true">
          <div className={styles.previewCab} />
          <span className={styles.previewStamp}>LICENSED TO SURVIVE</span>
          <span className={styles.sector}>SECTOR 09 · 02:13 AM</span>
        </div>
        <div className={styles.garageCopy}>
          <p className={styles.eyebrow}>90 SECONDS. ONE QUESTIONABLE CAB.</p>
          <h2 id="garage-heading">
            The dead don&apos;t tip.
            <br />
            The living might.
          </h2>
          <p>
            Type each dispatch to steer: swerve lines name the turn, so typing them drifts the cab
            around wrecks. Clear zombies and deliver fares too. Clean lines earn cash and repair the
            cab. Miss a deadline and take 26 damage. Wrong keys cost 1 HP.
          </p>
          <fieldset className={styles.modes}>
            <legend>Choose your shift</legend>
            {MODES.map((item) => (
              <label key={item.id} className={styles.mode}>
                <input
                  type="radio"
                  name="shift"
                  checked={mode === item.id}
                  onChange={() => setMode(item.id)}
                />
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </span>
              </label>
            ))}
          </fieldset>
          {settings}
          <button ref={primary} className={styles.primary} onClick={start}>
            Clock in →
          </button>
          <p className={styles.fine}>
            Keyboard recommended. Esc or leaving the typing field pauses the shift.
          </p>
        </div>
      </section>
    );

  return (
    <section className={styles.game} aria-label="Last Fare arcade">
      <div className={styles.hud}>
        <div>
          <span>SHIFT LEFT</span>
          <strong>
            {status ? Math.ceil((SHIFT_MS - status.elapsed) / 1000) : 90}
            <small>s</small>
          </strong>
        </div>
        <div>
          <span>CAB HEALTH</span>
          <strong>
            {status?.health ?? 100}
            <small>/100</small>
          </strong>
        </div>
        <div>
          <span>TAKE HOME</span>
          <strong>${status?.cash ?? 0}</strong>
        </div>
        <div>
          <span>CLEAN STREAK</span>
          <strong>
            {status?.combo ?? 0}
            <small>×</small>
          </strong>
        </div>
      </div>
      <div className={styles.viewport}>
        <canvas
          ref={canvas}
          aria-label="Overhead cab driving through a zombie-filled midnight city. Follow the dispatch text below."
        />
        {(!ready || error || paused || finished) && (
          <div className={styles.overlay}>
            {error ? (
              <>
                <h2>Engine trouble.</h2>
                <p>{error}</p>
                <button ref={primary} className={styles.primary} onClick={returnToGarage}>
                  Back to garage
                </button>
              </>
            ) : finished ? (
              <div className={styles.receipt} aria-labelledby="receipt-heading">
                <p className={styles.eyebrow}>LAST FARE / SHIFT RECEIPT</p>
                <h2 id="receipt-heading">
                  {stats?.survived ? 'Still breathing.' : 'Cab totaled.'}
                </h2>
                <dl>
                  <div>
                    <dt>Take-home cash</dt>
                    <dd>${status?.cash}</dd>
                  </div>
                  <div>
                    <dt>Fares delivered</dt>
                    <dd>{status?.fares}</dd>
                  </div>
                  <div>
                    <dt>Zombies cleared</dt>
                    <dd>{status?.kills}</dd>
                  </div>
                  <div>
                    <dt>Near misses</dt>
                    <dd>{status?.nearMisses}</dd>
                  </div>
                  <div>
                    <dt>Typing</dt>
                    <dd>
                      {stats?.wpm} WPM / {stats?.accuracy}%
                    </dd>
                  </div>
                  <div>
                    <dt>Best clean streak</dt>
                    <dd>{status?.bestCombo}×</dd>
                  </div>
                  <div>
                    <dt>Time survived</dt>
                    <dd>{Math.floor((status?.elapsed ?? 0) / 1000)}s</dd>
                  </div>
                </dl>
                <p>LOCAL RESULT · NO XP OR STUDENT RECORD SAVED</p>
                <button ref={primary} className={styles.primary} onClick={start}>
                  Another shift →
                </button>
                <button className={styles.receiptBack} onClick={returnToGarage}>
                  Change route
                </button>
              </div>
            ) : ready ? (
              <>
                <p className={styles.eyebrow}>METER ON HOLD</p>
                <h2>Shift paused.</h2>
                <p>Your clock and dispatch deadline are stopped.</p>
                <button ref={primary} className={styles.primary} onClick={resume}>
                  Resume shift
                </button>
                <button className={styles.secondary} onClick={returnToGarage}>
                  End shift, back to garage
                </button>
              </>
            ) : (
              <>
                <h2>Starting the engine…</h2>
                <p>Loading the city and cab.</p>
              </>
            )}
          </div>
        )}
      </div>
      {!finished && !error && (
        <div className={styles.dispatch}>
          <div className={styles.dispatchTop}>
            <span>{status?.task.label ?? 'CONNECTING TO DISPATCH'}</span>
            <span>
              {status
                ? Math.max(0, (status.task.budget - status.taskElapsed) / 1000).toFixed(1)
                : '—'}
              s TO ACT
            </span>
          </div>
          <div className={styles.deadline} aria-hidden="true">
            <i
              style={{
                width: `${status ? 100 * (1 - status.taskElapsed / status.task.budget) : 100}%`,
              }}
            />
          </div>
          <p className={styles.prompt} id="dispatch-line">
            <span className={styles.typed}>{status?.task.prompt.slice(0, status.cursor)}</span>
            <span className={styles.current}>{status?.task.prompt[status.cursor] ?? ' '}</span>
            <span>{status?.task.prompt.slice((status?.cursor ?? 0) + 1)}</span>
          </p>
          <label htmlFor="fare-typing" className={styles.inputLabel}>
            Dispatch typing
          </label>
          <input
            ref={input}
            id="fare-typing"
            className={styles.input}
            value={status?.task.prompt.slice(0, status.cursor) ?? ''}
            readOnly={!ready || !!paused}
            aria-describedby="dispatch-line typing-help"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Type the line above, exactly."
            onBlur={() => game.current?.pause(true)}
            onPaste={(event) => {
              event.preventDefault();
              setNotice('Paste is disabled. Type each dispatch to drive.');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                game.current?.pause(true);
                return;
              }
              if (event.repeat && (event.key.length === 1 || event.key === 'Backspace')) {
                event.preventDefault();
                return;
              }
              if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing)
                return;
              if (event.key.length === 1 || event.key === 'Backspace') {
                event.preventDefault();
                setNotice('');
                game.current?.typeKey(event.key);
              }
            }}
            onChange={(event) => {
              // Native input/soft keyboards do not always emit character keydown events.
              if (!status || paused) return;
              const prefix = status.task.prompt.slice(0, status.cursor);
              const value = event.target.value;
              if (value.length < prefix.length) game.current?.typeKey('Backspace');
              else if (value.startsWith(prefix)) {
                const added = value.slice(prefix.length);
                for (const key of added) game.current?.typeKey(key);
              }
            }}
          />
          <p id="typing-help" className={styles.help}>
            Spaces and capitals count. Backspace edits. Esc pauses. No Enter needed.
          </p>
          <p className={styles.feedback} role="status">
            {notice || status?.message}
          </p>
          <p className={styles.radio}>DISPATCH / “{status?.task.radio}”</p>
        </div>
      )}
      <div className={styles.bottomBar}>
        {settings}
        {!finished && ready && !paused && (
          <button className={styles.secondary} onClick={() => game.current?.pause(true)}>
            Pause shift
          </button>
        )}
      </div>
      {artError && (
        <p role="status" className={styles.fine}>
          Some city art could not load. The fallback road is still playable.
        </p>
      )}
    </section>
  );
}
