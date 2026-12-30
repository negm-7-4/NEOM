import { useEffect, useState, type ReactElement } from 'react';
import type { Phase } from '../engine/Experience';

interface ControlsProps {
  phase: Phase;
  /** null: sound is switched off in the configuration. */
  sound: boolean | null;
  stars: boolean;
  /** Milliseconds of the final scene to leave alone before inviting a touch. */
  hintAfter: number;
  onSound: () => void;
  onSkip: () => void;
  onReplay: () => void;
  onStars: () => void;
}

/** Present only while someone is looking for them. */
export function Controls({ phase, sound, stars, hintAfter, onSound, onSkip, onReplay, onStars }: ControlsProps): ReactElement {
  const [full, setFull] = useState(false);
  const [hint, setHint] = useState(false);
  const canFull = typeof document !== 'undefined' && document.fullscreenEnabled;
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    const change = (): void => setFull(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  // One quiet invitation, once the last words have been read.
  useEffect(() => {
    if (phase !== 'final') return setHint(false);
    const show = window.setTimeout(() => setHint(true), hintAfter);
    const hide = window.setTimeout(() => setHint(false), hintAfter + 11500);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [phase, hintAfter]);

  const toggleFull = (): void => {
    const change = full ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => undefined); // refused by the browser: stay as we are
  };

  return (
    <>
      <p className="hint" data-visible={hint && !stars}>
        {touch ? 'Touch a rose, or the water. Hold to see what the stars say.' : 'Click a rose, or the water. Press and hold to see what the stars say.'}
      </p>
      <nav className="controls" data-visible={phase !== 'entry'} inert={phase === 'entry'} aria-label="Film">
        {phase === 'film' && (
          <button type="button" className="control" onClick={onSkip}>
            Skip to the bouquet
          </button>
        )}
        {phase === 'final' && (
          <>
            <button type="button" className="control" onClick={onReplay}>
              Watch again
            </button>
            <button type="button" className="control" onClick={onStars} aria-pressed={stars}>
              {stars ? 'Close the stars' : 'Read the stars'}
            </button>
          </>
        )}
        {sound !== null && (
          <button type="button" className="control icon" onClick={onSound} aria-pressed={sound} aria-label="Sound" title={sound ? 'Turn sound off' : 'Turn sound on'}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="waves" data-on={sound}>
              {[5, 9.67, 14.33, 19].map((x) => (
                <line key={x} x1={x} x2={x} y1="6" y2="18" />
              ))}
            </svg>
          </button>
        )}
        {canFull && (
          <button type="button" className="control icon" onClick={toggleFull} aria-pressed={full} aria-label="Full screen" title={full ? 'Leave full screen' : 'Full screen'}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
            </svg>
          </button>
        )}
      </nav>
    </>
  );
}
