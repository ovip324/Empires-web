(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const Sound = {
    enabled: true,
    ctx: null,
    play(freq, dur = 0.09, type = 'sine', vol = 0.08) {
      if (!this.enabled) return;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + dur);
      } catch (_) {}
    }
  };

  let island = null;
  let camera = null;
  let activeShopCategory = 'economy';
  let activeTrainBuilding = null;

  const uiState = {
    selected: null,
    placement: null,
    floaters: []
  };

  const elCoins = document.getElementById('resCoins');
  const elWood = document.getElementById('resWood');
  const elOil = document.getElementById('resOil');
  const elPop = document.getElementById('hudPop');
  const elArmy = document.getElementById('hudArmy');
  const elLevel = document.getElementById('hudLevel');
  const elCollectBadge = document.getElementById('collectBadge');

  const placementBar = document.getElementById('placementBar');
  const placementLabel = document.getElementById('placementLabel');
  const placementHint = document.getElementById('placementHint');
  const btnConfirmPlace = document.getElementById('btnConfirmPlace');
  const btnCancelPlace = document.getElementById('btnCancelPlace');

  const contextBar = document.getElementById('contextBar');
  const ctxTitle = document.getElementById('ctxTitle');
  const ctxSub = document.getElementById('ctxSub');
  const ctxButtons = document.getElementById('ctxButtons');

  const shopModal = document.getElementById('shopModal');
  const shopGrid = document.getElementById('shopGrid');

  const trainModal = document.getElementById('trainModal');
  const trainTitle = document.getElementById('trainTitle');
  const trainQueueBox = document.getElementById('trainQueueBox');
  const trainList = document.getElementById('trainList');

  const campaignModal = document.getElementById('campaignModal');
  const armySummary = document.getElementById('armySummary');

  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2300);
  }

  function addFloater(gx, gy, text, color = '#ffd166') {
    const w = IsoEngine.gridToWorld(gx + 0.5, gy + 0.5);
    uiState.floaters.push({ wx: w.x, wy: w.y - 24, text, color, createdAt: performance.now() });
  }

  function updateHUD() {
    elCoins.textContent = island.resources.coins;
    elWood.textContent = island.resources.wood;
    elOil.textContent = island.resources.oil;
    elLevel.textContent = island.level;
    const pop = island.getPopulationStats();
    elPop.textContent = `${pop.used}/${pop.cap}`;
    elArmy.textContent = island.units.length;

    const readyCount = island.buildings.filter((b) => b.readyToCollect).length;
    if (readyCount > 0) {
      elCollectBadge.textContent = readyCount;
      elCollectBadge.classList.remove('hidden');
    } else {
      elCollectBadge.classList.add('hidden');
    }
  }

  function closeAllModals() {
    shopModal.classList.add('hidden');
    trainModal.classList.add('hidden');
    campaignModal.classList.add('hidden');
    activeTrainBuilding = null;
  }

  function clearSelection() {
    uiState.selected = null;
    contextBar.classList.add('hidden');
  }

  function startPlacement(config) {
    closeAllModals();
    clearSelection();

    const terrain = config.kind === 'building'
      ? island.buildingDefs[config.type].terrain
      : island.unitDefs[config.type].terrain;
    const size = config.kind === 'building' ? island.buildingDefs[config.type].size : 1;
    const ignoreUid = config.entity ? config.entity.uid : null;

    let startX = config.x;
    let startY = config.y;
    if (startX === undefined || startY === undefined) {
      const spot = island.findFreeTileNear(11, 11, size, terrain) || { x: 10, y: 10 };
      startX = spot.x;
      startY = spot.y;
    }

    uiState.placement = {
      ...config,
      x: startX,
      y: startY,
      valid: island.canPlaceArea(startX, startY, size, terrain, ignoreUid)
    };

    const name = config.kind === 'building'
      ? island.buildingDefs[config.type].name
      : island.unitDefs[config.type].name;

    placementLabel.textContent = config.mode === 'new' ? `Construir: ${name}` : `Mover: ${name}`;
    placementHint.textContent = terrain === 'water'
      ? 'Toca una zona de MAR COSTERO (azul claro) libre'
      : 'Toca una zona de TIERRA FIRME libre';
    btnConfirmPlace.disabled = !uiState.placement.valid;
    placementBar.classList.remove('hidden');

    const w = IsoEngine.gridToWorld(startX + size / 2, startY + size / 2);
    camera.centerOn(w.x, w.y);
  }

  function cancelPlacement() {
    uiState.placement = null;
    placementBar.classList.add('hidden');
  }

  function confirmPlacement() {
    const p = uiState.placement;
    if (!p || !p.valid) return;

    if (p.mode === 'new') {
      const created = island.placeNewBuilding(p.type, p.x, p.y);
      if (created) {
        Sound.play(520, 0.12, 'triangle', 0.12);
        addFloater(p.x, p.y, '¡Construido!', '#4ade80');
      }
    } else if (p.mode === 'move-building') {
      island.moveEntity('building', p.entity.uid, p.x, p.y);
      Sound.play(440, 0.08, 'sine', 0.08);
    } else if (p.mode === 'move-unit') {
      island.moveEntity('unit', p.entity.uid, p.x, p.y);
      Sound.play(480, 0.08, 'sine', 0.08);
    }

    cancelPlacement();
    updateHUD();
  }

  function openContextBar(kind, entity) {
    uiState.selected = { kind, uid: entity.uid };
    ctxButtons.innerHTML = '';

    if (kind === 'building') {
      const def = island.buildingDefs[entity.type];
      ctxTitle.textContent = def.name;
      ctxSub.textContent = `Nivel ${entity.level} • ${def.size}x${def.size}`;

      if (def.produces && entity.readyToCollect) {
        addCtxBtn('💰 Recolectar', 'Listo ahora', 'primary', () => {
          collectOne(entity);
          openContextBar('building', entity);
        });
      }

      if (def.trains && def.trains.length > 0) {
        addCtxBtn('⚔️ Entrenar', `${entity.queue?.length || 0}/4 en cola`, 'info', () => {
          openTrainModal(entity);
        });
      }

      if (entity.level < 5) {
        const up = island.getUpgradeCost(entity);
        const costTxt = `${up.coins}🪙 ${up.wood}🪵${up.oil ? ` ${up.oil}🛢️` : ''}`;
        addCtxBtn('⬆️ Mejorar', costTxt, 'warn', () => {
          if (island.upgradeBuilding(entity)) {
            Sound.play(660, 0.14, 'triangle', 0.1);
            addFloater(entity.x, entity.y, `¡Nivel ${entity.level}!`, '#38bdf8');
            updateHUD();
            openContextBar('building', entity);
          } else {
            showToast('No tienes suficientes recursos para mejorar.');
          }
        });
      }

      addCtxBtn('↔️ Mover', 'Reubicar', '', () => {
        startPlacement({ mode: 'move-building', kind: 'building', type: entity.type, entity, x: entity.x, y: entity.y });
      });

      if (entity.type !== 'hq') {
        addCtxBtn('🗑️ Vender', '+50% reembolso', 'danger', () => {
          island.sellBuilding(entity);
          Sound.play(260, 0.1, 'sawtooth', 0.07);
          clearSelection();
          updateHUD();
          showToast(`${def.name} vendido.`);
        });
      }
    } else if (kind === 'unit') {
      const def = island.unitDefs[entity.type];
      ctxTitle.textContent = def.name;
      ctxSub.textContent = `${def.branchLabel} • ${def.subclass} • ❤️${def.hp} ⚔️${def.atk}`;

      addCtxBtn('↔️ Mover', def.terrain === 'water' ? 'Casilla de mar' : 'Casilla de tierra', 'info', () => {
        startPlacement({ mode: 'move-unit', kind: 'unit', type: entity.type, entity, x: entity.x, y: entity.y });
      });

      addCtxBtn('ℹ️ Ventaja', def.strongVs, '', () => {
        showToast(`Fuerte contra: ${def.strongVs}`);
      });

      addCtxBtn('🚪 Retirar', 'Libera población', 'danger', () => {
        island.dismissUnit(entity);
        clearSelection();
        updateHUD();
        showToast(`${def.name} retirado.`);
      });
    } else if (kind === 'obstacle') {
      const isPalm = entity.kind === 'palm';
      ctxTitle.textContent = isPalm ? 'Palmera Silvestre' : 'Roca Costera';
      ctxSub.textContent = 'Despeja para ganar terreno y recursos';
      addCtxBtn('🪓 Despejar', '40🪙 → +Madera/Oro', 'primary', () => {
        const res = island.clearObstacle(entity);
        if (res) {
          Sound.play(580, 0.1, 'triangle', 0.1);
          addFloater(entity.x, entity.y, `+${res.wood}🪵 +${res.coins}🪙`, '#4ade80');
          clearSelection();
          updateHUD();
        } else {
          showToast('Necesitas 40 monedas para despejar.');
        }
      });
    }

    contextBar.classList.remove('hidden');
  }

  function addCtxBtn(label, sub, cls, onClick) {
    const btn = document.createElement('button');
    btn.className = `ctx-btn ${cls}`;
    btn.innerHTML = `<span>${label}</span><small>${sub}</small>`;
    btn.addEventListener('click', onClick);
    ctxButtons.appendChild(btn);
  }

  function collectOne(b) {
    const res = island.collectBuilding(b);
    if (!res) return false;
    Sound.play(820, 0.08, 'sine', 0.09);
    const icon = res.resource === 'coins' ? '🪙' : res.resource === 'wood' ? '🪵' : '🛢️';
    const def = island.buildingDefs[b.type];
    addFloater(b.x + (def.size - 1) / 2, b.y + (def.size - 1) / 2, `+${res.amount} ${icon}`, '#ffd166');
    updateHUD();
    return true;
  }

  function renderShop() {
    shopGrid.innerHTML = '';
    const defs = Object.values(island.buildingDefs).filter((d) => d.category === activeShopCategory && d.id !== 'hq');

    defs.forEach((def) => {
      const count = island.countBuildings(def.id);
      const reachedMax = count >= def.maxCount;
      const affordable = island.canAfford(def.cost);

      const card = document.createElement('div');
      card.className = `shop-card ${(!affordable || reachedMax) ? 'disabled' : ''}`;

      const costsHtml = [
        def.cost.coins ? `<span>🪙 ${def.cost.coins}</span>` : '',
        def.cost.wood ? `<span>🪵 ${def.cost.wood}</span>` : '',
        def.cost.oil ? `<span>🛢️ ${def.cost.oil}</span>` : ''
      ].join('');

      card.innerHTML = `
        <div>
          <div class="shop-card-top">
            <span class="shop-name">${def.name}</span>
            <span class="terrain-tag ${def.terrain === 'water' ? 'terrain-water' : 'terrain-land'}">
              ${def.terrain === 'water' ? 'Mar' : 'Tierra'}
            </span>
          </div>
          <p class="shop-desc">${def.description}</p>
        </div>
        <div>
          <div class="shop-meta">Tamaño ${def.size}x${def.size} • ${count}/${def.maxCount}</div>
          <div class="shop-costs">${costsHtml}</div>
          <button class="btn-buy" ${(!affordable || reachedMax) ? 'disabled' : ''}>
            ${reachedMax ? 'Límite alcanzado' : 'Construir'}
          </button>
        </div>
      `;

      const buyBtn = card.querySelector('.btn-buy');
      buyBtn.addEventListener('click', () => {
        startPlacement({ mode: 'new', kind: 'building', type: def.id });
      });

      shopGrid.appendChild(card);
    });
  }

  function openTrainModal(building) {
    closeAllModals();
    activeTrainBuilding = building;
    const bDef = island.buildingDefs[building.type];
    trainTitle.textContent = `${bDef.name} (Nv. ${building.level})`;
    renderTrainModal();
    trainModal.classList.remove('hidden');
  }

  function renderTrainModal() {
    if (!activeTrainBuilding) return;
    const bDef = island.buildingDefs[activeTrainBuilding.type];

    if (activeTrainBuilding.queue && activeTrainBuilding.queue.length > 0) {
      const first = activeTrainBuilding.queue[0];
      const rem = Math.max(0, Math.ceil((first.endsAt - Date.now()) / 1000));
      const uName = island.unitDefs[first.unitType].name;
      trainQueueBox.innerHTML = `<strong>En entrenamiento (${activeTrainBuilding.queue.length}/4):</strong> ${uName} — listo en <strong>${rem}s</strong>`;
      trainQueueBox.classList.remove('hidden');
    } else {
      trainQueueBox.classList.add('hidden');
    }

    trainList.innerHTML = '';
    bDef.trains.forEach((uId) => {
      const u = island.unitDefs[uId];
      const affordable = island.canAfford(u.cost);
      const pop = island.getPopulationStats();
      const hasPop = pop.used + u.pop <= pop.cap;

      const card = document.createElement('div');
      card.className = 'unit-card';
      card.innerHTML = `
        <div class="shop-card-top">
          <span class="shop-name">${u.name}</span>
          <span class="terrain-tag ${u.terrain === 'water' ? 'terrain-water' : 'terrain-land'}">${u.subclass}</span>
        </div>
        <div class="unit-stats">
          <span>❤️ ${u.hp}</span>
          <span>⚔️ ${u.atk}</span>
          <span>👥 ${u.pop}</span>
          <span>⏱️ ${u.trainSec}s</span>
        </div>
        <div class="shop-costs">
          ${u.cost.coins ? `<span>🪙 ${u.cost.coins}</span>` : ''}
          ${u.cost.wood ? `<span>🪵 ${u.cost.wood}</span>` : ''}
          ${u.cost.oil ? `<span>🛢️ ${u.cost.oil}</span>` : ''}
        </div>
        <button class="btn-buy" ${(!affordable || !hasPop) ? 'disabled' : ''}>
          ${!hasPop ? 'Falta población' : 'Entrenar'}
        </button>
      `;

      card.querySelector('.btn-buy').addEventListener('click', () => {
        const res = island.queueUnit(activeTrainBuilding, uId);
        if (res.ok) {
          Sound.play(540, 0.08, 'sine', 0.08);
          updateHUD();
          renderTrainModal();
        } else {
          showToast(res.reason);
        }
      });
      trainList.appendChild(card);
    });
  }

  function openCampaignModal() {
    closeAllModals();
    armySummary.innerHTML = '';
    const counts = {};
    island.units.forEach((u) => { counts[u.type] = (counts[u.type] || 0) + 1; });

    const keys = Object.keys(counts);
    if (keys.length === 0) {
      armySummary.innerHTML = '<div class="army-chip">Aún no tienes unidades desplegadas.</div>';
    } else {
      keys.forEach((k) => {
        const def = island.unitDefs[k];
        const chip = document.createElement('div');
        chip.className = 'army-chip';
        chip.innerHTML = `<strong>${def.name}</strong><br/><span class="muted">${def.branchLabel} (${def.subclass}) • x${counts[k]}</span>`;
        armySummary.appendChild(chip);
      });
    }
    campaignModal.classList.remove('hidden');
  }

  function handleCanvasTap(sx, sy) {
    const world = camera.screenToWorld(sx, sy);
    const { gx, gy } = IsoEngine.worldToGrid(world.x, world.y);

    if (uiState.placement) {
      const p = uiState.placement;
      const size = p.kind === 'building' ? island.buildingDefs[p.type].size : 1;
      const terrain = p.kind === 'building' ? island.buildingDefs[p.type].terrain : island.unitDefs[p.type].terrain;
      const ignoreUid = p.entity ? p.entity.uid : null;

      const tx = gx - Math.floor(size / 2);
      const ty = gy - Math.floor(size / 2);
      p.x = tx;
      p.y = ty;
      p.valid = island.canPlaceArea(tx, ty, size, terrain, ignoreUid);
      btnConfirmPlace.disabled = !p.valid;
      Sound.play(p.valid ? 420 : 200, 0.05, 'sine', 0.05);
      return;
    }

    const hit = island.hitTest(gx, gy);
    if (!hit) {
      clearSelection();
      return;
    }

    if (hit.kind === 'building' && hit.entity.readyToCollect) {
      collectOne(hit.entity);
      openContextBar('building', hit.entity);
      return;
    }

    Sound.play(360, 0.05, 'sine', 0.06);
    openContextBar(hit.kind, hit.entity);
  }

  function bindUI() {
    btnConfirmPlace.addEventListener('click', confirmPlacement);
    btnCancelPlace.addEventListener('click', cancelPlacement);
    document.getElementById('btnCloseCtx').addEventListener('click', clearSelection);

    document.getElementById('btnShop').addEventListener('click', () => {
      cancelPlacement();
      clearSelection();
      closeAllModals();
      renderShop();
      shopModal.classList.remove('hidden');
    });

    document.getElementById('btnCloseShop').addEventListener('click', () => shopModal.classList.add('hidden'));

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeShopCategory = btn.dataset.cat;
        renderShop();
      });
    });

    document.getElementById('btnCloseTrain').addEventListener('click', () => {
      trainModal.classList.add('hidden');
      activeTrainBuilding = null;
    });

    document.getElementById('btnCampaign').addEventListener('click', openCampaignModal);
    document.getElementById('btnCloseCampaign').addEventListener('click', () => campaignModal.classList.add('hidden'));

    document.getElementById('btnCollectAll').addEventListener('click', () => {
      let total = 0;
      island.buildings.forEach((b) => {
        if (b.readyToCollect && collectOne(b)) total++;
      });
      if (total === 0) showToast('Todavía no hay recursos listos para recolectar.');
    });

    document.getElementById('btnSound').addEventListener('click', (e) => {
      Sound.enabled = !Sound.enabled;
      e.currentTarget.textContent = Sound.enabled ? '🔊' : '🔇';
    });

    document.getElementById('btnReset').addEventListener('click', () => {
      if (confirm('¿Reiniciar tu isla desde cero?')) {
        Storage.clear();
        location.reload();
      }
    });

    document.getElementById('btnZoomIn').addEventListener('click', () => {
      camera.zoomAt(1.18, canvas.clientWidth / 2, canvas.clientHeight / 2);
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
      camera.zoomAt(0.84, canvas.clientWidth / 2, canvas.clientHeight / 2);
    });
    document.getElementById('btnCenter').addEventListener('click', () => {
      const center = IsoEngine.gridToWorld(island.gridSize / 2, island.gridSize / 2);
      camera.centerOn(center.x, center.y, window.innerWidth < 700 ? 0.78 : 1.0);
    });
  }

  async function init() {
    try {
      const [bRes, uRes] = await Promise.all([
        fetch('./data/buildings.json'),
        fetch('./data/units.json')
      ]);
      const buildingDefs = await bRes.json();
      const unitDefs = await uRes.json();

      island = new IslandState(buildingDefs, unitDefs);
      camera = new IsometricCamera(canvas, handleCanvasTap);

      const center = IsoEngine.gridToWorld(island.gridSize / 2, island.gridSize / 2);
      camera.centerOn(center.x, center.y, window.innerWidth < 700 ? 0.78 : 1.0);

      bindUI();
      updateHUD();

      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }

      setInterval(() => {
        island.tick((unit, uDef) => {
          Sound.play(740, 0.14, 'triangle', 0.1);
          addFloater(unit.x, unit.y, `¡${uDef.name} listo!`, '#38bdf8');
          showToast(`${uDef.name} desplegado en tu isla.`);
        });
        updateHUD();
        if (activeTrainBuilding && !trainModal.classList.contains('hidden')) {
          renderTrainModal();
        }
      }, 500);

      function loop(ts) {
        camera.update();
        IsoEngine.render(ctx, canvas, camera, island, uiState, ts / 1000);
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    } catch (err) {
      console.error(err);
      document.getElementById('protocolError').classList.remove('hidden');
    }
  }

  init();
})();
