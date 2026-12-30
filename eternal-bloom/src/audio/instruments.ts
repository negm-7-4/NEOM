/** Small synthesised instruments. Everything the film sounds like is computed here; there are no audio files. */

export const midi = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

export interface Bus {
  context: BaseAudioContext;
  dry: AudioNode;
  wet: AudioNode;
}

/** A dark hall: exponentially decaying noise whose highs die first. */
export function createHall(context: BaseAudioContext, seconds = 4.6): ConvolverNode {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const cutoff = 0.55 * Math.pow(1 - t, 2) + 0.03;
      low += (Math.random() * 2 - 1 - low) * cutoff;
      data[i] = low * Math.pow(1 - t, 3.2) * Math.min(1, i / (context.sampleRate * 0.012));
    }
  }
  const hall = context.createConvolver();
  hall.buffer = buffer;
  return hall;
}

function send(bus: Bus, source: AudioNode, pan: number, wet: number): void {
  const panner = bus.context.createStereoPanner();
  panner.pan.value = pan;
  const amount = bus.context.createGain();
  amount.gain.value = wet;
  source.connect(panner);
  panner.connect(bus.dry);
  panner.connect(amount).connect(bus.wet);
}

/** Between a celesta and a felt piano: a soft mallet, a pure fundamental, two quick upper partials. */
export function bell(bus: Bus, at: number, note: number, velocity: number, pan = 0, decay = 3.4): void {
  const { context } = bus;
  const f = midi(note);
  const out = context.createGain();
  out.gain.value = velocity;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = Math.min(6200, f * 5);
  tone.connect(out);
  for (const [ratio, level, life] of [[1, 1, 1], [2.001, 0.22, 0.42], [3.98, 0.07, 0.16]] as const) {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = f * ratio;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + 0.007);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay * life);
    oscillator.connect(envelope).connect(tone);
    oscillator.start(at);
    oscillator.stop(at + decay * life + 0.05);
  }
  send(bus, out, pan, 0.75);
}

/** A single mote catching the light. */
export function glint(bus: Bus, at: number, note: number, velocity: number, pan: number): void {
  const { context } = bus;
  const oscillator = context.createOscillator();
  oscillator.frequency.value = midi(note);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(velocity, at + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.00001, at + 0.5);
  oscillator.connect(envelope);
  oscillator.start(at);
  oscillator.stop(at + 0.55);
  send(bus, envelope, pan, 1.3);
}

/** Breath-like strings: detuned triangles behind a slowly opening filter. Returns when it has faded. */
export function pad(bus: Bus, at: number, length: number, notes: number[], level: number): void {
  const { context } = bus;
  const attack = Math.min(4, length * 0.45);
  const release = 4.5;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.3;
  filter.frequency.setValueAtTime(320, at);
  filter.frequency.linearRampToValueAtTime(980, at + attack + length * 0.3);
  filter.frequency.linearRampToValueAtTime(420, at + length + release);
  const out = context.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(level, at + attack);
  out.gain.setValueAtTime(level, at + length);
  out.gain.linearRampToValueAtTime(0, at + length + release);
  filter.connect(out);
  notes.forEach((note, i) => {
    for (const detune of [-5, 4]) {
      const oscillator = context.createOscillator();
      oscillator.type = i === 0 ? 'sine' : 'triangle';
      oscillator.frequency.value = midi(note);
      oscillator.detune.value = detune + i;
      const voice = context.createGain();
      voice.gain.value = (i === 0 ? 0.42 : 0.2) / Math.sqrt(notes.length);
      const panner = context.createStereoPanner();
      panner.pan.value = i === 0 ? 0 : (detune > 0 ? 1 : -1) * 0.5;
      oscillator.connect(voice).connect(panner).connect(filter);
      oscillator.start(at);
      oscillator.stop(at + length + release + 0.1);
    }
  });
  send(bus, out, 0, 0.55);
}

/** Air rushing towards a moment and stopping exactly on it. */
export function swell(bus: Bus, arriveAt: number, length: number, level: number): void {
  const { context } = bus;
  const start = Math.max(context.currentTime, arriveAt - length);
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * (length + 1.4)), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(260, start);
  filter.frequency.exponentialRampToValueAtTime(2400, arriveAt);
  filter.frequency.exponentialRampToValueAtTime(500, arriveAt + 1.3);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(level, arriveAt);
  envelope.gain.exponentialRampToValueAtTime(0.0001, arriveAt + 1.3);
  source.connect(filter).connect(envelope);
  source.start(start);
  source.stop(arriveAt + 1.35);
  send(bus, envelope, 0, 0.9);
}

/** Felt more than heard: weight under a reveal. */
export function depth(bus: Bus, at: number, level: number): void {
  const { context } = bus;
  const oscillator = context.createOscillator();
  oscillator.frequency.setValueAtTime(62, at);
  oscillator.frequency.exponentialRampToValueAtTime(36, at + 1.8);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, at + 0.09);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + 3);
  oscillator.connect(envelope);
  oscillator.start(at);
  oscillator.stop(at + 3.1);
  send(bus, envelope, 0, 0.3);
}
