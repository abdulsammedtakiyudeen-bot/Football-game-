// Crowd, kicks and whistle made in code, so no audio files are needed
const Sound = (() => {
  let ac, crowd;
  function noise(seconds) {
    const b = ac.createBuffer(1, ac.sampleRate*seconds, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
    const s = ac.createBufferSource(); s.buffer = b; return s;
  }
  function chain(src, freq, vol) {
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = "lowpass"; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(ac.destination); return g;
  }
  return {
    start() {
      if (!SETTINGS.sound) return;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
        this.stop();
        const s = noise(3); s.loop = true; const g = chain(s, 600, .08); s.start(); crowd = {s,g};
      } catch (e) {}
    },
    stop() { if (crowd) { crowd.s.stop(); crowd = null; } },
    kick(power = 1) { if (!crowd) return; const s = noise(.06); chain(s, 900, .25+.35*power); s.start(); },
    roar() { if (!crowd) return; const t = ac.currentTime, g = crowd.g.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(.4,t); g.linearRampToValueAtTime(.08,t+3); },
    whistle() { if (!crowd) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.frequency.value = 2300; g.gain.value = .12; o.connect(g); g.connect(ac.destination); o.start(); o.stop(t+.35); }
  };
})();
