const Storage = (() => {
  const KEY = 'empires_web_fase1_save';

  function save(state) {
    try {
      const payload = {
        version: 1,
        savedAt: Date.now(),
        resources: state.resources,
        xp: state.xp,
        level: state.level,
        nextUid: state.nextUid,
        buildings: state.buildings,
        units: state.units,
        obstacles: state.obstacles
      };
      localStorage.setItem(KEY, JSON.stringify(payload));
    } catch (err) {
      console.warn('No se pudo guardar en localStorage:', err);
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) return null;
      return parsed;
    } catch (err) {
      console.warn('Error cargando partida:', err);
      return null;
    }
  }

  function clear() {
    localStorage.removeItem(KEY);
  }

  return { save, load, clear };
})();
