// Auto save. Uses the host's storage if there is one, otherwise the browser's.
const Save = (() => {
  const KEY = "takiyudeen-soccer";
  let ready = false;
  return {
    async load() {
      let data = null;
      try {
        const raw = window.storage ? (await window.storage.get(KEY)).value : localStorage.getItem(KEY);
        data = JSON.parse(raw);
      } catch (e) {}
      ready = true;
      return data;
    },
    write(data) {
      if (!ready) return;
      try {
        const raw = JSON.stringify(data);
        window.storage ? window.storage.set(KEY, raw, false).catch(() => {}) : localStorage.setItem(KEY, raw);
      } catch (e) {}
    }
  };
})();
