import type { ReactElement } from 'react';
import type { ExperienceConfig } from '../config/experience';

interface EntryProps {
  config: ExperienceConfig;
  ready: boolean;
  visible: boolean;
  onBegin: (withSound: boolean) => void;
}

/** One light, one sentence, one choice. The light above the words is already the engine's. */
export function Entry({ config, ready, visible, onBegin }: EntryProps): ReactElement {
  return (
    <section className="entry" data-visible={visible} inert={!visible}>
      {config.recipientName && (
        <p className="entry-name" dir="auto">
          {config.recipientName}
        </p>
      )}
      <h1 className="entry-lines">
        {config.entry.lines.map((line) => (
          <span key={line} dir="auto">
            {line}
          </span>
        ))}
      </h1>
      <div className="entry-actions" data-ready={ready}>
        {config.sound.available && (
          <button type="button" className="begin" disabled={!ready} onClick={() => onBegin(true)}>
            {config.entry.begin}
          </button>
        )}
        <button type="button" className={config.sound.available ? 'quiet' : 'begin'} disabled={!ready} onClick={() => onBegin(false)}>
          {config.sound.available ? config.entry.beginSilent : 'Begin'}
        </button>
      </div>
      <p className="visually-hidden" role="status">
        {ready ? '' : 'Preparing the light'}
      </p>
    </section>
  );
}
