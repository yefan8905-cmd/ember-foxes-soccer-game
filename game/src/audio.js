// All sound is synthesised with WebAudio — no audio files, no network.
// Kick: a low thump. Whistle: two-tone referee whistle. Cheer: filtered noise
// that swells like a crowd. Pass: a short blip. Everything is best-effort:
// if audio is unavailable the game plays silently.
export function createSound() {
  let ctx = null;
  let crowdGain = null;
  let crowdOn = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.15, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch { /* silent */ }
  }

  function noiseBurst(dur, vol, filterFreq) {
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      filter.Q.value = 0.6;
      const g = c.createGain();
      g.gain.value = vol || 0.2;
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch { /* silent */ }
  }

  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    kick(power) { tone(110, 0.12, 'sine', 0.25 + 0.2 * (power || 0), 55); noiseBurst(0.06, 0.12, 500); },
    pass() { tone(520, 0.07, 'triangle', 0.12, 700); },
    bounce() { tone(180, 0.06, 'sine', 0.08, 120); },
    save() { tone(300, 0.15, 'square', 0.08, 180); noiseBurst(0.12, 0.1, 1200); },
    foul() { tone(2100, 0.18, 'square', 0.07); setTimeout(() => tone(2100, 0.18, 'square', 0.07), 160); },
    whistle(times) {
      const n = times || 1;
      for (let i = 0; i < n; i += 1) {
        setTimeout(() => tone(2350, 0.22, 'square', 0.09, 2600), i * 260);
      }
    },
    goalCheer() {
      noiseBurst(1.6, 0.35, 800);
      noiseBurst(1.2, 0.25, 1400);
      tone(523, 0.5, 'triangle', 0.1, 784);
      tone(659, 0.5, 'triangle', 0.08, 880);
    },
    crowdStart() {
      const c = ensure();
      if (!c || crowdOn) return;
      crowdOn = true;
      try {
        const len = c.sampleRate * 2;
        const buf = c.createBuffer(1, len, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        crowdGain = c.createGain();
        crowdGain.gain.value = 0.018;
        src.connect(filter).connect(crowdGain).connect(c.destination);
        src.start();
      } catch { /* silent */ }
    },
    crowdExcite(level) {
      if (crowdGain && ctx) crowdGain.gain.linearRampToValueAtTime(0.018 + 0.05 * (level || 0), ctx.currentTime + 0.4);
    },
  };
}
