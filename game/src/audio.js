// Synthesised sound: every effect is a few WebAudio oscillators, so the game ships
// no audio files at all. The context is created on the first user gesture (browsers
// refuse audio before one); headless runs simply never unlock it and stay silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function unlock() {
    if (context !== null) return;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
    } catch {
      context = null;
    }
  }

  function tone(freq, endFreq, duration, type, gain) {
    if (context === null || muted) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const amp = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + duration);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(amp).connect(context.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone(880, 320, 0.08, 'square', 0.05);
    },
    kill() {
      tone(220, 60, 0.16, 'sawtooth', 0.09);
    },
    pickup() {
      tone(660, 660, 0.07, 'sine', 0.08);
      setTimeout(() => tone(990, 990, 0.09, 'sine', 0.08), 60);
    },
    nearMiss() {
      tone(1200, 1800, 0.12, 'sine', 0.07);
    },
    hit() {
      tone(160, 40, 0.35, 'sawtooth', 0.14);
    },
    wave() {
      tone(440, 440, 0.09, 'triangle', 0.08);
      setTimeout(() => tone(660, 660, 0.09, 'triangle', 0.08), 90);
      setTimeout(() => tone(880, 880, 0.14, 'triangle', 0.08), 180);
    },
    over() {
      tone(392, 392, 0.18, 'triangle', 0.1);
      setTimeout(() => tone(311, 311, 0.18, 'triangle', 0.1), 180);
      setTimeout(() => tone(233, 110, 0.4, 'triangle', 0.1), 360);
    },
  };
}
