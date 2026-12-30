import { useEffect, useState, type CSSProperties, type ReactElement } from 'react';
import type { Cue } from '../engine/director/film';

const LEAVE_MS = 1500;

interface NarrationProps {
  cue: Cue | null;
  afterword: string[];
  /** How many lines of the afterword have been spoken. */
  said: number;
  signature: string;
}

/** Keeps the previous line on screen while it fades, so words overlap like a dissolve and never cut. */
export function Narration({ cue, afterword, said, signature }: NarrationProps): ReactElement {
  const [shown, setShown] = useState<{ cue: Cue; leaving: boolean }[]>([]);

  useEffect(() => {
    setShown((lines) => {
      const fading = lines.filter((line) => line.cue !== cue).map((line) => ({ ...line, leaving: true }));
      return cue ? [...fading, { cue, leaving: false }] : fading;
    });
    const timer = window.setTimeout(() => setShown((lines) => lines.filter((line) => !line.leaving)), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [cue]);

  return (
    <div className="narration">
      <p className="visually-hidden" role="status">
        {cue ? [cue.text, ...(cue.place === 'final' ? [...afterword.slice(0, said), signature] : [])].filter(Boolean).join(' ') : ''}
      </p>
      {shown.map(({ cue: line, leaving }) => (
        <div key={line.id} className="line" data-place={line.place} data-leaving={leaving} aria-hidden="true">
          <p dir="auto">
            {line.text.split(' ').map((word, i) => (
              // The text variation selector keeps ♥ a printed character instead of a colour emoji.
              <span key={`${word}-${i}`} style={{ '--i': i } as CSSProperties}>
                {word.replace(/♥\uFE0F?/g, '♥\uFE0E')}{' '}
              </span>
            ))}
          </p>
          {/* Present from the start and only revealed later, so the message above never shifts to make room. */}
          {line.place === 'final' &&
            afterword.map((text, i) => (
              <p key={text} className="afterword" data-said={i < said} dir="auto">
                {text}
              </p>
            ))}
          {line.place === 'final' && signature && (
            <p className="signature" dir="auto">
              {signature}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
