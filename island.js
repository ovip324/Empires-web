class IslandState {
  constructor(buildingDefs, unitDefs) {
    this.buildingDefs = buildingDefs;
    this.unitDefs = unitDefs;
    this.gridSize = 24;
    this.map = this.generateMap();

    this.resources = { coins: 1200, wood: 450, oil: 300 };
    this.xp = 0;
    this.level = 1;
    this.nextUid = 1;
    this.buildings = [];
    this.units = [];
    this.obstacles = [];

    const saved = Storage.load();
    if (saved) {
      this.resources = saved.resources;
      this.xp = saved.xp || 0;
      this.level = saved.level || 1;
      this.nextUid = saved.nextUid || 100;
      this.buildings = saved.buildings || [];
      this.units = saved.units || [];
      this.obstacles = saved.obstacles || [];
    } else {
      this.setupStarterIsland();
      Storage.save(this);
    }
  }

  generateMap() {
    // 0 = mar profundo, 1 = mar costero (construible naval), 2 = tierra firme
    const N = this.gridSize;
    const grid = Array.from({ length: N }, () => Array(N).fill(0));
    const cx = N / 2 - 0.5;
    const cy = N / 2 - 0.5;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = (x - cx) / 7.4;
        const dy = (y - cy) / 7.4;
        const wobble = Math.sin(x * 0.65) * 0.08 + Math.cos(y * 0.7) * 0.08;
        const dist = Math.hypot(dx, dy) + wobble;

        if (dist <= 0.96) {
          grid[y][x] = 2;
        } else if (dist <= 1.38) {
          grid[y][x] = 1;
        } else {
          grid[y][x] = 0;
        }
      }
    }
    return grid;
  }

  getCell(x, y) {
    if (x < 0 || y < 0 || x >= this.gridSize || y >= this.gridSize) return 0;
    return this.map[y][x];
  }

  setupStarterIsland() {
    const now = Date.now();
    const addB = (type, x, y, ready = false) => {
      const def = this.buildingDefs[type];
      this.buildings.push({
        uid: this.nextUid++,
        type,
        x,
        y,
        level: 1,
        lastCollectAt: ready && def.produces ? now - def.produces.intervalSec * 1000 : now,
        readyToCollect: ready,
        queue: []
      });
    };

    addB('hq', 10, 10, true);
    addB('house', 7, 10, true);
    addB('sawmill', 7, 13, true);
    addB('oil_rig', 14, 10, false);
    addB('barracks', 10, 14, false);
    addB('shipyard', 10, 19, false);

    this.units.push({ uid: this.nextUid++, type: 'infantry', x: 13, y: 14 });
    this.units.push({ uid: this.nextUid++, type: 'tank', x: 13, y: 15 });
    this.units.push({ uid: this.nextUid++, type: 'destroyer', x: 13, y: 19 });

    const obsCoords = [
      [6, 8, 'palm'], [15, 7, 'palm'], [16, 13, 'palm'],
      [8, 16, 'palm'], [15, 15, 'rock'], [7, 15, 'rock']
    ];
    for (const [x, y, kind] of obsCoords) {
      if (this.canPlaceArea(x, y, 1, 'land')) {
        this.obstacles.push({ uid: this.nextUid++, x, y, kind });
      }
    }
  }

  getPopulationStats() {
    let cap = 0;
    for (const b of this.buildings) {
      const def = this.buildingDefs[b.type];
      if (def.popCap) cap += def.popCap + (b.level - 1) * Math.ceil(def.popCap * 0.4);
    }
    let used = 0;
    for (const u of this.units) {
      used += this.unitDefs[u.type].pop;
    }
    for (const b of this.buildings) {
      if (b.queue) {
        for (const q of b.queue) used += this.unitDefs[q.unitType].pop;
      }
    }
    return { used, cap };
  }

  countBuildings(type) {
    return this.buildings.filter((b) => b.type === type).length;
  }

  canAfford(cost) {
    return (
      this.resources.coins >= (cost.coins || 0) &&
      this.resources.wood >= (cost.wood || 0) &&
      this.resources.oil >= (cost.oil || 0)
    );
  }

  spend(cost) {
    this.resources.coins -= cost.coins || 0;
    this.resources.wood -= cost.wood || 0;
    this.resources.oil -= cost.oil || 0;
  }

  addXp(amount) {
    this.xp += amount;
    const needed = this.level * 120;
    if (this.xp >= needed) {
      this.xp -= needed;
      this.level += 1;
      return true;
    }
    return false;
  }

  canPlaceArea(gx, gy, size, terrain, ignoreUid = null) {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const tx = gx + dx;
        const ty = gy + dy;
        if (tx < 0 || ty < 0 || tx >= this.gridSize || ty >= this.gridSize) return false;
        const cell = this.map[ty][tx];
        if (terrain === 'land' && cell !== 2) return false;
        if (terrain === 'water' && cell !== 1) return false;

        for (const b of this.buildings) {
          if (b.uid === ignoreUid) continue;
          const bSize = this.buildingDefs[b.type].size;
          if (tx >= b.x && tx < b.x + bSize && ty >= b.y && ty < b.y + bSize) return false;
        }
        for (const u of this.units) {
          if (u.uid === ignoreUid) continue;
          if (tx === u.x && ty === u.y) return false;
        }
        for (const o of this.obstacles) {
          if (o.uid === ignoreUid) continue;
          if (tx === o.x && ty === o.y) return false;
        }
      }
    }
    return true;
  }

  findFreeTileNear(cx, cy, size, terrain) {
    for (let r = 0; r < this.gridSize; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (this.canPlaceArea(tx, ty, size, terrain)) {
            return { x: tx, y: ty };
          }
        }
      }
    }
    return null;
  }

  placeNewBuilding(type, x, y) {
    const def = this.buildingDefs[type];
    if (!this.canAfford(def.cost)) return null;
    if (!this.canPlaceArea(x, y, def.size, def.terrain)) return null;

    this.spend(def.cost);
    const b = {
      uid: this.nextUid++,
      type,
      x,
      y,
      level: 1,
      lastCollectAt: Date.now(),
      readyToCollect: false,
      queue: []
    };
    this.buildings.push(b);
    this.addXp(25);
    Storage.save(this);
    return b;
  }

  moveEntity(kind, uid, x, y) {
    if (kind === 'building') {
      const b = this.buildings.find((it) => it.uid === uid);
      if (!b) return false;
      const def = this.buildingDefs[b.type];
      if (!this.canPlaceArea(x, y, def.size, def.terrain, uid)) return false;
      b.x = x;
      b.y = y;
      Storage.save(this);
      return true;
    } else if (kind === 'unit') {
      const u = this.units.find((it) => it.uid === uid);
      if (!u) return false;
      const def = this.unitDefs[u.type];
      if (!this.canPlaceArea(x, y, 1, def.terrain, uid)) return false;
      u.x = x;
      u.y = y;
      Storage.save(this);
      return true;
    }
    return false;
  }

  getUpgradeCost(b) {
    const base = this.buildingDefs[b.type].upgradeBase;
    const mult = Math.pow(1.6, b.level - 1);
    return {
      coins: Math.round((base.coins || 0) * mult),
      wood: Math.round((base.wood || 0) * mult),
      oil: Math.round((base.oil || 0) * mult)
    };
  }

  upgradeBuilding(b) {
    if (b.level >= 5) return false;
    const cost = this.getUpgradeCost(b);
    if (!this.canAfford(cost)) return false;
    this.spend(cost);
    b.level += 1;
    this.addXp(40);
    Storage.save(this);
    return true;
  }

  sellBuilding(b) {
    if (b.type === 'hq') return false;
    const def = this.buildingDefs[b.type];
    this.resources.coins += Math.round((def.cost.coins || 0) * 0.5);
    this.resources.wood += Math.round((def.cost.wood || 0) * 0.5);
    this.buildings = this.buildings.filter((it) => it.uid !== b.uid);
    Storage.save(this);
    return true;
  }

  clearObstacle(obs) {
    const cost = { coins: 40, wood: 0, oil: 0 };
    if (!this.canAfford(cost)) return false;
    this.spend(cost);
    const rewardWood = obs.kind === 'palm' ? 65 : 35;
    const rewardCoins = obs.kind === 'rock' ? 95 : 25;
    this.resources.wood += rewardWood;
    this.resources.coins += rewardCoins;
    this.obstacles = this.obstacles.filter((o) => o.uid !== obs.uid);
    this.addXp(15);
    Storage.save(this);
    return { wood: rewardWood, coins: rewardCoins };
  }

  collectBuilding(b) {
    const def = this.buildingDefs[b.type];
    if (!def.produces || !b.readyToCollect) return null;
    const amount = Math.round(def.produces.amount * (1 + (b.level - 1) * 0.35));
    this.resources[def.produces.resource] += amount;
    b.readyToCollect = false;
    b.lastCollectAt = Date.now();
    this.addXp(8);
    Storage.save(this);
    return { resource: def.produces.resource, amount };
  }

  queueUnit(b, unitType) {
    const uDef = this.unitDefs[unitType];
    const pop = this.getPopulationStats();
    if (pop.used + uDef.pop > pop.cap) return { ok: false, reason: 'Sin población suficiente. Construye más Villas.' };
    if (!this.canAfford(uDef.cost)) return { ok: false, reason: 'Recursos insuficientes.' };
    if (!b.queue) b.queue = [];
    if (b.queue.length >= 4) return { ok: false, reason: 'Cola llena (máximo 4 unidades).' };

    this.spend(uDef.cost);
    const durationSec = Math.max(3, Math.round(uDef.trainSec * Math.pow(0.88, b.level - 1)));
    const startAt = b.queue.length > 0 ? b.queue[b.queue.length - 1].endsAt : Date.now();
    b.queue.push({
      unitType,
      durationSec,
      endsAt: startAt + durationSec * 1000
    });
    Storage.save(this);
    return { ok: true };
  }

  dismissUnit(u) {
    const def = this.unitDefs[u.type];
    this.resources.coins += Math.round((def.cost.coins || 0) * 0.35);
    this.units = this.units.filter((it) => it.uid !== u.uid);
    Storage.save(this);
  }

  hitTest(gx, gy) {
    for (const u of this.units) {
      if (u.x === gx && u.y === gy) return { kind: 'unit', entity: u };
    }
    for (const b of this.buildings) {
      const s = this.buildingDefs[b.type].size;
      if (gx >= b.x && gx < b.x + s && gy >= b.y && gy < b.y + s) {
        return { kind: 'building', entity: b };
      }
    }
    for (const o of this.obstacles) {
      if (o.x === gx && o.y === gy) return { kind: 'obstacle', entity: o };
    }
    return null;
  }

  tick(onUnitSpawned) {
    const now = Date.now();
    let changed = false;

    for (const b of this.buildings) {
      const def = this.buildingDefs[b.type];
      if (def.produces && !b.readyToCollect) {
        const elapsed = (now - b.lastCollectAt) / 1000;
        if (elapsed >= def.produces.intervalSec) {
          b.readyToCollect = true;
          changed = true;
        }
      }

      if (b.queue && b.queue.length > 0) {
        while (b.queue.length > 0 && now >= b.queue[0].endsAt) {
          const job = b.queue[0];
          const uDef = this.unitDefs[job.unitType];
          const spot = this.findFreeTileNear(b.x, b.y, 1, uDef.terrain);
          if (spot) {
            b.queue.shift();
            const newUnit = { uid: this.nextUid++, type: job.unitType, x: spot.x, y: spot.y };
            this.units.push(newUnit);
            this.addXp(18);
            changed = true;
            if (onUnitSpawned) onUnitSpawned(newUnit, uDef);
          } else {
            break;
          }
        }
      }
    }

    if (changed) Storage.save(this);
  }
}
