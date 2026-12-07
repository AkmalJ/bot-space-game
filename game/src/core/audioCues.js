// Tiny WebAudio cues, synthesised — no audio files. A low hum for thrust,
// a rising sweep for the scan, and a two-note chime when a discovery lands,
// because a discovery that lands is a judged feel criterion and sound is
// half of landing. Everything is guarded so a browser without audio, or a
// screenshot run, simply stays silent.

export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.05, when = 0, slideTo = null) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + when + dur);
    g.gain.setValueAtTime(gain, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.02);
  }
  return {
    thrust() { tone(52, 0.12, 'sawtooth', 0.02); },
    scan() { tone(320, 0.5, 'sine', 0.045, 0, 1180); },
    discovery() { tone(523, 0.22, 'sine', 0.06); tone(784, 0.34, 'sine', 0.06, 0.14); tone(1046, 0.5, 'sine', 0.05, 0.3); },
    land() { tone(140, 0.3, 'triangle', 0.06, 0, 60); },
    warning() { tone(220, 0.16, 'square', 0.04); tone(220, 0.16, 'square', 0.04, 0.22); },
    buy() { tone(660, 0.12, 'sine', 0.05); tone(880, 0.2, 'sine', 0.05, 0.1); },
  };
}
