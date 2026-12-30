import type { ReactElement } from 'react';
import type { ExperienceConfig } from '../config/experience';
import poster from '../assets/bouquet.webp';

/** For devices that cannot draw the film: its last frame, and every word of it. */
export function Fallback({ config }: { config: ExperienceConfig }): ReactElement {
  return (
    <main className="fallback">
      <img src={poster} alt="A bouquet of roses in burgundy, velvet and blush, tied with a satin ribbon, standing over dark water." width={1200} height={1500} />
      <div className="fallback-words">
        {config.recipientName && (
          <p className="entry-name" dir="auto">
            {config.recipientName}
          </p>
        )}
        {config.mainMessages.map((line) => (
          <p key={line} dir="auto">
            {line}
          </p>
        ))}
        <h1 dir="auto">{config.finalMessage.replace(/♥\uFE0F?/g, '♥\uFE0E')}</h1>
        {config.afterword.map((line) => (
          <p key={line} className="afterword" data-said="true" dir="auto">
            {line}
          </p>
        ))}
        {config.signature && (
          <p className="signature" dir="auto">
            {config.signature}
          </p>
        )}
        <p className="fallback-note">
          This is the final frame. The moving version needs a browser with WebGL 2.{' '}
          <button type="button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </p>
      </div>
    </main>
  );
}
