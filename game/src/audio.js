// EMBER REACH — sound: a tiny WebAudio synth, no audio files.
// One clear job: bleeps, chimes and a thrust hum, all generated, all guarded
// so a browser without audio (or a screenshot run) never breaks the game.
/** Create the sound board. Nothing starts until `unlock()` runs on a gesture. */
export function createAudio() {
  let context = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ensure() || muted || !context || !master) return;
    try {
      const t0 = context.currentTime + (when ?? 0);
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type ?? 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol ?? 0.16, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      if (!ensure() || !context) return;
      try {
        if (context.state === 'suspended') void context.resume();
      } catch {
        // Ignore.
      }
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(0);
      return muted;
    },
    click() {
      tone(660, 0.07, 'square', 0.08);
    },
    scanTick() {
      tone(880, 0.05, 'sine', 0.07);
    },
    discovery() {
      tone(523.25, 0.16, 'sine', 0.16);
      tone(659.25, 0.16, 'sine', 0.16, 0.09);
      tone(783.99, 0.3, 'sine', 0.18, 0.18);
    },
    hit() {
      tone(140, 0.22, 'sawtooth', 0.2, 0, 55);
      tone(70, 0.3, 'triangle', 0.22, 0, 40);
    },
    cache() {
      tone(392, 0.1, 'sine', 0.14);
      tone(587.33, 0.18, 'sine', 0.14, 0.07);
    },
    dock() {
      tone(330, 0.12, 'sine', 0.1);
      tone(440, 0.2, 'sine', 0.1, 0.1);
    },
    complete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.35, 'sine', 0.16, i * 0.13));
    },
    fail() {
      tone(330, 0.4, 'sawtooth', 0.12, 0, 110);
      tone(220, 0.6, 'sawtooth', 0.1, 0.25, 70);
    },
    /** Continuous thrust hum; level 0 silences it. */
    setThrust(level) {
      if (muted || level <= 0) {
        if (humGain) humGain.gain.value = 0;
        return;
      }
      if (!ensure() || !context || !master) return;
      try {
        if (!humOsc) {
          humOsc = context.createOscillator();
          humGain = context.createGain();
          humOsc.type = 'sawtooth';
          humOsc.frequency.value = 52;
          humGain.gain.value = 0;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          humOsc.connect(filter);
          filter.connect(humGain);
          humGain.connect(master);
          humOsc.start();
        }
        humGain.gain.setTargetAtTime(0.05 * Math.min(1, level), context.currentTime, 0.08);
        humOsc.frequency.setTargetAtTime(48 + level * 26, context.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
  };
}
