// Every sound is made here, with no audio files. Nothing starts until the first unmute.
export function createSound() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = true;
  let volume = 0.6;

  // The ear hears volume on a curve, so half of the slider should sound like half.
  const level = () => (muted ? 0 : volume ** 2);

  function start() {
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  function apply() {
    if (!ctx) return;
    if (!muted) ctx.resume();
    master.gain.setTargetAtTime(level(), ctx.currentTime, 0.02);
  }

  // Rises fast and fades to nothing.
  function envelope({ at, peak, attack = 0.004, length, pan = 0 }) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    gain.connect(side).connect(master);
    return gain;
  }

  function tone({ from, to = from, type = "sine", delay = 0, ...shape }) {
    const at = ctx.currentTime + delay;
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + shape.length);
    source.connect(envelope({ at, ...shape }));
    source.start(at);
    source.stop(at + shape.length + 0.02);
  }

  function hiss({ from, to, q = 1, type = "bandpass", delay = 0, ...shape }) {
    const at = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + shape.length);
    source.connect(filter).connect(envelope({ at, ...shape }));
    source.start(at, Math.random() * 0.4);
    source.stop(at + shape.length + 0.02);
  }

  const notes = (pitches, gap, length, peak) =>
    pitches.forEach((pitch, i) => tone({ from: pitch, type: "triangle", delay: i * gap, length, peak, attack: 0.012 }));

  const sounds = {
    lunge: (pan) => {
      hiss({ from: 700, to: 3600, q: 1.6, peak: 0.22, attack: 0.09, length: 0.24, pan });
    },
    hit: (pan) => {
      tone({ from: 170, to: 48, peak: 0.75, length: 0.2, pan });
      hiss({ from: 2600, to: 500, q: 0.8, peak: 0.55, length: 0.11, pan });
      // The blade rings a little. Its overtones are not multiples of each other, like real metal.
      for (const [pitch, peak, length] of [[1850, 0.1, 0.34], [3120, 0.06, 0.26], [4730, 0.035, 0.18]]) tone({ from: pitch, peak, length, pan });
    },
    fall: (pan) => {
      tone({ from: 96, to: 34, peak: 0.8, delay: 0.5, length: 0.4, pan });
      hiss({ from: 600, to: 120, q: 0.7, type: "lowpass", peak: 0.5, delay: 0.5, length: 0.26, pan });
    },
    ready: () => notes([392], 0, 0.22, 0.2),
    fight: () => notes([587, 784], 0.07, 0.34, 0.24),
    won: () => notes([523, 659, 784, 1047], 0.11, 0.5, 0.2),
    lost: () => notes([392, 349, 294], 0.17, 0.6, 0.18),
    draw: () => notes([440, 440], 0.18, 0.4, 0.18),
    click: () => tone({ from: 620, to: 480, type: "triangle", peak: 0.12, length: 0.06 }),
  };

  return {
    get muted() {
      return muted;
    },
    set muted(value) {
      muted = value;
      if (!muted && !ctx) start();
      apply();
    },
    set volume(value) {
      volume = value;
      apply();
    },
    // Stops everything while the tab is not being looked at.
    set hidden(value) {
      if (!ctx) return;
      if (value) ctx.suspend();
      else apply();
    },
    play(name, pan = 0) {
      if (!muted && ctx?.state === "running") sounds[name](pan);
    },
  };
}
