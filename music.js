// Menu music: plays outside matches. A song you choose stays on your own phone.
const Music = (() => {
  let ac, timer, audio, step = 0, wanted = true;
  const TUNE = [262,330,392,523,392,330,294,370,440,587,440,370,220,277,330,440,330,277,247,311,370,494,370,311];
  function note() {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = "triangle"; o.frequency.value = TUNE[step++%TUNE.length];
    g.gain.setValueAtTime(.07,t); g.gain.exponentialRampToValueAtTime(.001,t+.35);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t+.36);
  }
  function halt() { clearInterval(timer); timer = null; audio?.pause(); }
  function play() {
    wanted = true;
    if (!SETTINGS.music || !SETTINGS.sound) return halt();
    if (audio) return void audio.play().catch(() => {});
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      if (!timer) timer = setInterval(note, 240);
    } catch (e) {}
  }
  const stop = () => { wanted = false; halt(); };
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open("taki-music",1);
    r.onupgradeneeded = () => r.result.createObjectStore("song");
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  function use(blob) {
    halt(); audio = new Audio(URL.createObjectURL(blob)); audio.loop = true;
    if (wanted) play();
  }
  async function choose(file) {
    use(file);
    try { (await db()).transaction("song","readwrite").objectStore("song").put(file,"mine"); } catch (e) {}
  }
  (async () => {
    try {
      const get = (await db()).transaction("song").objectStore("song").get("mine");
      get.onsuccess = () => get.result && use(get.result);
    } catch (e) {}
  })();
  // Phones only allow sound after the first touch
  addEventListener("pointerdown", () => { if (wanted) play(); });
  return {play, stop, choose};
})();
