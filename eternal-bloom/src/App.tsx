import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import type { Score } from './audio/Score';
import { experience as config } from './config/experience';
import type { Cue } from './engine/director/film';
import type { Experience, Phase } from './engine/Experience';
import { Controls } from './ui/Controls';
import { Entry } from './ui/Entry';
import { Fallback } from './ui/Fallback';
import { Narration } from './ui/Narration';
import { useIdle } from './ui/useIdle';

type Status = 'loading' | 'ready' | 'failed';

/** The final message gets its silence first, then the afterword arrives a line at a time. */
const AFTERWORD_FIRST_MS = 2600;
const AFTERWORD_EVERY_MS = 4200;
// A lone Arabic "and" belongs to the word after it, never to the end of a line.
const afterword = config.afterword.filter((line) => line.trim()).map((line) => line.replace(/(^|\s)و\s+/g, '$1و\u00A0'));

const supportsWebGL2 = (): boolean => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
};

/** The tag and the constellation are painted from these fonts, so they have to exist before the engine does. */
async function loadLetters(): Promise<void> {
  const text = `${config.bouquet.tag} ${config.constellation || config.recipientName || 'You'}`;
  const wait = Promise.all(['40px Rosarivo', '40px "Aref Ruqaa"', '40px "Mrs Saint Delafield"'].map((font) => document.fonts.load(font, text)));
  await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, 3000))]).catch(() => undefined);
}

/**
 * React owns the words and the few controls. The picture belongs to the engine, which reports back only
 * when something the interface shows has changed, so nothing here renders per frame.
 */
export function App(): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Experience | null>(null);
  const score = useRef<Score | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [phase, setPhase] = useState<Phase>('entry');
  const [cue, setCue] = useState<Cue | null>(null);
  const [sound, setSound] = useState(false);
  const [stars, setStars] = useState(false);
  const [said, setSaid] = useState(0);
  const idle = useIdle(phase === 'final' ? 5200 : 2600);

  useEffect(() => {
    let cancelled = false;
    let created: Experience | null = null;
    document.title = config.recipientName ? `For ${config.recipientName}` : 'Eternal Bloom';

    const start = async (): Promise<void> => {
      if (!supportsWebGL2()) throw new Error('WebGL 2 is not available');
      const [{ Experience: Engine }] = await Promise.all([import('./engine/Experience'), loadLetters()]);
      if (cancelled || !canvas.current) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      created = new Engine(
        canvas.current,
        config,
        {
          onPhase: setPhase,
          onCue: setCue,
          onStars: (open) => {
            setStars(open);
            score.current?.onStars(open);
          },
          onLost: () => setStatus('failed'),
          onBeat: (beat) => score.current?.onBeat(beat),
          onTouch: (flower, opening) => score.current?.onTouch(flower, opening),
          onWater: () => score.current?.onWater(),
        },
        calm,
      );
      await created.prepare();
      if (cancelled) return;
      engine.current = created;
      if (import.meta.env.DEV) Object.assign(window, { bloom: created });
      setStatus('ready');
    };
    start().catch((error: unknown) => {
      if (cancelled) return;
      console.error('Eternal Bloom could not start:', error);
      setStatus('failed');
    });

    return () => {
      cancelled = true;
      created?.dispose();
      score.current?.dispose();
      engine.current = null;
      score.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== 'final') return setSaid(0);
    const timers = afterword.map((_, i) =>
      window.setTimeout(() => {
        setSaid(i + 1);
        if (i === 0) engine.current?.flourish();
      }, AFTERWORD_FIRST_MS + i * AFTERWORD_EVERY_MS),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [phase]);

  const changeSound = useCallback(async (on: boolean) => {
    setSound(on);
    if (on && !score.current && engine.current) {
      // Created on the first request for sound, inside the gesture that asked for it.
      const { Score: ScoreClass } = await import('./audio/Score');
      const current = engine.current;
      if (!current) return;
      try {
        score.current ??= new ScoreClass(config.sound.volume, () => current.pulse, () => current.duration);
      } catch {
        setSound(false); // no audio device: the film is complete without it
        return;
      }
    }
    score.current?.setAudible(on);
  }, []);

  const begin = useCallback(
    async (withSound: boolean) => {
      if (withSound) await changeSound(true);
      score.current?.restart();
      engine.current?.begin();
      canvas.current?.focus({ preventScroll: true });
    },
    [changeSound],
  );

  const replay = useCallback(() => {
    score.current?.restart();
    engine.current?.replay();
  }, []);

  const steer = (event: KeyboardEvent): void => {
    const step = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, 7], ArrowDown: [0, -7] }[event.key];
    if (!step || phase !== 'final') return;
    event.preventDefault();
    engine.current?.nudge(step[0] as number, step[1] as number);
  };

  if (status === 'failed') return <Fallback config={config} />;

  return (
    <main className="stage" data-phase={phase} data-idle={idle && phase !== 'entry'}>
      <canvas
        ref={canvas}
        className="picture"
        data-ready={status === 'ready'}
        tabIndex={phase === 'entry' ? -1 : 0}
        onKeyDown={steer}
        role="img"
        aria-label={phase === 'final' ? 'A bouquet of roses in burgundy, velvet and blush, tied with a satin ribbon, standing over dark water. Use the arrow keys to turn it.' : 'Particles of light gather into a rose, then into a whole bouquet.'}
      />
      <Entry config={config} ready={status === 'ready'} visible={phase === 'entry'} onBegin={begin} />
      <Narration cue={cue} afterword={afterword} said={said} signature={config.signature} />
      <Controls
        phase={phase}
        sound={config.sound.available ? sound : null}
        stars={stars}
        hintAfter={3500 + afterword.length * AFTERWORD_EVERY_MS}
        onSound={() => void changeSound(!sound)}
        onSkip={() => engine.current?.skip()}
        onReplay={replay}
        onStars={() => engine.current?.toggleStars()}
      />
    </main>
  );
}
