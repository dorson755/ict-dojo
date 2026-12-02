'use client';

import { useEffect, useEffectEvent, useRef } from 'react';
import type { CSSProperties } from 'react';
import { TRAIL_ENCOUNTER_MS } from './trail-motion';
import styles from './encounter-transition.module.css';

export default function EncounterTransition({
  encounterId,
  guardian,
  legendary,
  onComplete,
}: {
  encounterId: string;
  guardian: boolean;
  legendary: boolean;
  onComplete: (id: string) => void;
}) {
  const skip = useRef<HTMLButtonElement>(null);
  const complete = useEffectEvent(() => onComplete(encounterId));
  useEffect(() => {
    skip.current?.focus();
    const timer = window.setTimeout(complete, TRAIL_ENCOUNTER_MS);
    return () => window.clearTimeout(timer);
  }, [encounterId]);
  return (
    <div
      className={styles.transition}
      style={{ '--encounter-duration': `${TRAIL_ENCOUNTER_MS}ms` } as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label="Entering a Pokémon encounter"
      data-encounter-transition={encounterId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onComplete(encounterId);
        } else if (event.key === 'Tab') {
          event.preventDefault();
          skip.current?.focus();
        }
      }}
    >
      <div className={styles.shutter} aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <span
            key={index}
            className={styles.band}
            style={
              {
                top: `${(index * 100) / 7}%`,
                animationDelay: `${index * 16}ms`,
                '--entry-side': index % 2 ? '100%' : '-100%',
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className={styles.notice}>
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
          <circle cx="32" cy="32" r="27" fill="#f5f4e9" stroke="#101a21" strokeWidth="4" />
          <path d="M5 32a27 27 0 0 1 54 0z" fill="#bf5a49" />
          <path d="M5 32h54" stroke="#101a21" strokeWidth="5" />
          <circle cx="32" cy="32" r="9" fill="#f5f4e9" stroke="#101a21" strokeWidth="4" />
        </svg>
        <p role="status">
          {guardian
            ? 'A guardian challenges you!'
            : legendary
              ? 'Something rare stirs…'
              : 'A wild Pokémon appeared!'}
        </p>
      </div>
      <button
        ref={skip}
        type="button"
        className={styles.skip}
        onClick={() => onComplete(encounterId)}
      >
        Skip animation
      </button>
    </div>
  );
}
