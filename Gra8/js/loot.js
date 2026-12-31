// Gra8 - Strefa Zero 3D: Skrzynie z lootem, przedmioty na ziemi i Zrzuty Zaopatrzenia
window.BR = window.BR || {};

window.BR.Loot = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let lootGroup = null;
  let chests = [], pickups = [], supplyDrops = [];
  let nextId = 1, timeAcc = 0;
  const GUN_IDS = ['ar', 'shotgun', 'smg', 'sniper'];

  function rollRarity(highTier = false) {
    const r = Math.random();
    if (highTier) return r < 0.45 ? 'legendary' : 'epic';
    if (r < 0.36) return 'common';
    if (r < 0.66) return 'uncommon';
    if (r < 0.86) return 'rare';
    if (r < 0.96) return 'epic';
    return 'legendary';
  }

  function createChestMesh(x, y, z) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.78, 0.9), new THREE.MeshLambertMaterial({ color: 0xb45309 }));
    base.position.y = 0.39; base.castShadow = true; group.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.94), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    lid.position.y = 0.86; group.add(lid);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 3.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    glow.position.y = 2.0; group.add(glow);
    group.position.set(x, y, z);
    return { group, lid, glow };
  }

  function spawnPickup(opts) {
    if (!lootGroup) return null;
    const x = opts.x, z = opts.z;
    const y = (opts.y !== undefined ? opts.y : window.BR.World.getTerrainHeight(x, z)) + 0.55;
    const group = new THREE.Group();
    let colorHex = 0x94a3b8;
    if (opts.kind === 'weapon') {
      const rar = CFG.RARITIES[opts.rarity || 'common'] || CFG.RARITIES.common;
      colorHex = rar.hex;
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.15), new THREE.MeshLambertMaterial({ color: 0x1e293b })));
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.6), new THREE.MeshBasicMaterial({ color: colorHex })));
    } else if (opts.kind === 'medkit') {
      colorHex = 0x22c55e;
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.5), new THREE.MeshLambertMaterial({ color: 0xf8fafc })));
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.14), new THREE.MeshBasicMaterial({ color: 0x22c55e })));
    } else if (opts.kind === 'shield') {
      colorHex = 0x38bdf8;
      group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.62, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
    } else if (opts.kind === 'grenade') {
      colorHex = 0xf97316;
      group.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshLambertMaterial({ color: 0x4d7c0f })));
    } else {
      colorHex = opts.kind === 'ammo' ? 0xfacc15 : 0xc08552;
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.42), new THREE.MeshLambertMaterial({ color: colorHex })));
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 3.2, 6, 1, true), new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 1.4;
    group.add(beam);
    group.position.set(x, y, z);
    lootGroup.add(group);
    const item = { id: 'p_' + (nextId++), kind: opts.kind, weaponId: opts.weaponId || null, rarity: opts.rarity || 'common', amount: opts.amount || 1, x, y, z, mesh: group, taken: false };
    pickups.push(item);
    return item;
  }

  function showerLoot(cx, cy, cz, highTier = false) {
    const wId = GUN_IDS[Math.floor(Math.random() * GUN_IDS.length)];
    const scatter = (idx, total) => {
      const ang = (idx / total) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 1.6 + Math.random() * 1.4;
      return { x: cx + Math.cos(ang) * dist, z: cz + Math.sin(ang) * dist };
    };
    const p1 = scatter(0, 4); spawnPickup({ kind: 'weapon', weaponId: wId, rarity: rollRarity(highTier), x: p1.x, y: cy, z: p1.z });
    const p2 = scatter(1, 4); spawnPickup({ kind: 'ammo', amount: highTier ? 60 : 35, x: p2.x, y: cy, z: p2.z });
    const p3 = scatter(2, 4); spawnPickup({ kind: Math.random() > 0.48 ? 'shield' : 'medkit', amount: 1, x: p3.x, y: cy, z: p3.z });
    const p4 = scatter(3, 4); spawnPickup({ kind: Math.random() > 0.5 ? 'grenade' : 'materials', amount: highTier ? 50 : 25, x: p4.x, y: cy, z: p4.z });
    if (highTier) {
      const evLive = window.BR.Progression && window.BR.Progression.getNewYearEventStatus().isLive;
      const w2 = evLive ? (Math.random() < 0.5 ? 'sylwester_x' : 'fw_2027') : GUN_IDS[(GUN_IDS.indexOf(wId) + 1) % GUN_IDS.length];
      spawnPickup({ kind: 'weapon', weaponId: w2, rarity: 'legendary', x: cx, y: cy + 0.3, z: cz + 1.8 });
    } else if (window.BR.Progression && window.BR.Progression.getNewYearEventStatus().isLive && Math.random() < 0.16) {
      const evW = Math.random() < 0.55 ? 'sylwester_x' : 'fw_2027';
      spawnPickup({ kind: 'weapon', weaponId: evW, rarity: 'legendary', x: cx, y: cy + 0.25, z: cz - 1.5 });
    }
  }

  return {
    init(threeScene) {
      scene = threeScene; this.clear();
      lootGroup = new THREE.Group(); scene.add(lootGroup);
      (window.BR.World ? window.BR.World.getChestSpawns() : []).forEach(s => {
        const cm = createChestMesh(s.x, s.y, s.z);
        lootGroup.add(cm.group);
        chests.push({ id: 'c_' + (nextId++), x: s.x, y: s.y, z: s.z, opened: false, mesh: cm.group, lid: cm.lid, glow: cm.glow });
      });
      CFG.POIS.forEach(poi => {
        for (let k = 0; k < 2; k++) {
          const x = poi.x + (Math.random() - 0.5) * 26, z = poi.z + (Math.random() - 0.5) * 26;
          const y = window.BR.World.getTerrainHeight(x, z);
          if (y > CFG.WATER_LEVEL + 0.8) spawnPickup({ kind: 'weapon', weaponId: GUN_IDS[Math.floor(Math.random() * GUN_IDS.length)], rarity: rollRarity(false), x, y, z });
        }
      });
    },
    clear() {
      if (lootGroup && scene) scene.remove(lootGroup);
      lootGroup = null; chests = []; pickups = []; supplyDrops = []; nextId = 1;
    },
    spawnPickup, showerLoot,
    dropBotLoot(x, y, z, weaponId, rarity) {
      spawnPickup({ kind: 'weapon', weaponId: weaponId || 'ar', rarity: rarity || 'uncommon', x: x + 0.9, y, z });
      spawnPickup({ kind: 'ammo', amount: 30, x: x - 0.9, y, z });
      spawnPickup({ kind: Math.random() > 0.5 ? 'shield' : 'medkit', amount: 1, x, y, z: z + 0.9 });
    },
    spawnSupplyDrop(centerX, centerZ, spreadR) {
      if (!lootGroup) return;
      const ang = Math.random() * Math.PI * 2, d = Math.random() * spreadR;
      const x = centerX + Math.cos(ang) * d, z = centerZ + Math.sin(ang) * d;
      const targetY = Math.max(CFG.WATER_LEVEL + 1, window.BR.World.getTerrainHeight(x, z));
      const group = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 2.0), new THREE.MeshLambertMaterial({ color: 0x0284c7 }));
      crate.position.y = 0.9; crate.castShadow = true; group.add(crate);
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.35, 2.08), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      band.position.y = 0.9; group.add(band);
      const para = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 2.6), new THREE.MeshLambertMaterial({ color: 0xef4444 }));
      para.position.y = 5.4; group.add(para);
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 24, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
      flare.position.y = 12; flare.visible = false; group.add(flare);
      group.position.set(x, 110, z);
      lootGroup.add(group);
      supplyDrops.push({ id: 'sd_' + (nextId++), x, y: 110, targetY, z, landed: false, opened: false, mesh: group, para, flare });
      if (window.BR.UI) window.BR.UI.showBanner('📦 ZRZUT ZAOPATRZENIA SPADA NA WYSPĘ!', '#38bdf8');
    },
    getSupplyDrops() { return supplyDrops; },
    getChests() { return chests; },
    getNearestInteractable(pos) {
      let best = null, bestDist = 4.2;
      for (let i = 0; i < chests.length; i++) {
        const c = chests[i]; if (c.opened) continue;
        const d = Math.hypot(c.x - pos.x, c.z - pos.z);
        if (d < bestDist && Math.abs(c.y - pos.y) < 3.5) { bestDist = d; best = { type: 'chest', target: c, label: 'Otwórz Skrzynię Zaopatrzenia' }; }
      }
      for (let i = 0; i < supplyDrops.length; i++) {
        const sd = supplyDrops[i]; if (!sd.landed || sd.opened) continue;
        const d = Math.hypot(sd.x - pos.x, sd.z - pos.z);
        if (d < 4.8 && Math.abs(sd.y - pos.y) < 3.5) { bestDist = d; best = { type: 'supply', target: sd, label: 'Otwórz Zrzut Zaopatrzenia (Legendarny!)' }; }
      }
      for (let i = 0; i < pickups.length; i++) {
        const p = pickups[i]; if (p.taken || p.kind !== 'weapon') continue;
        const d = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (d < bestDist && Math.abs(p.y - pos.y) < 3.0) {
          bestDist = d;
          best = { type: 'weapon', target: p, label: `Podnieś ${CFG.WEAPONS[p.weaponId].name} (${CFG.RARITIES[p.rarity].name})` };
        }
      }
      return best;
    },
    interact(item, player) {
      if (!item) return false;
      if (item.type === 'chest') {
        const c = item.target; if (c.opened) return false;
        c.opened = true; c.lid.rotation.x = -1.25; c.lid.position.y = 1.1; c.lid.position.z = -0.35; c.glow.visible = false;
        showerLoot(c.x, c.y, c.z, false);
        if (window.BR.Audio) window.BR.Audio.playChest();
        player.onChestOpened();
        return true;
      }
      if (item.type === 'supply') {
        const sd = item.target; if (sd.opened) return false;
        sd.opened = true; sd.flare.visible = false;
        showerLoot(sd.x, sd.targetY, sd.z, true);
        if (window.BR.Audio) window.BR.Audio.playChest();
        player.onChestOpened();
        return true;
      }
      if (item.type === 'weapon') {
        const p = item.target; if (p.taken) return false;
        if (player.pickupWeapon(p.weaponId, p.rarity)) {
          p.taken = true; if (lootGroup) lootGroup.remove(p.mesh);
          if (window.BR.Audio) window.BR.Audio.playClick();
          return true;
        }
      }
      return false;
    },
    checkAutoPickups(player) {
      const pos = player.getPosition();
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i]; if (p.taken || p.kind === 'weapon') continue;
        if (Math.hypot(p.x - pos.x, p.z - pos.z) < 2.2 && Math.abs(p.y - pos.y) < 2.6) {
          let consumed = false;
          if (p.kind === 'ammo') { player.addAmmo(p.amount); consumed = true; }
          else if (p.kind === 'medkit') consumed = player.addConsumable('medkit', 1);
          else if (p.kind === 'shield') consumed = player.addConsumable('shield', 1);
          else if (p.kind === 'grenade') consumed = player.addGrenade(1);
          else if (p.kind === 'materials') { player.addMaterial('wood', p.amount); player.addMaterial('stone', Math.round(p.amount * 0.6)); player.addMaterial('metal', Math.round(p.amount * 0.4)); consumed = true; }
          if (consumed) { p.taken = true; if (lootGroup) lootGroup.remove(p.mesh); if (window.BR.Audio) window.BR.Audio.playClick(); }
        }
      }
    },
    update(dt) {
      timeAcc += dt;
      for (let i = 0; i < pickups.length; i++) {
        const p = pickups[i]; if (p.taken) continue;
        p.mesh.rotation.y += 1.6 * dt;
        p.mesh.position.y = p.y + Math.sin(timeAcc * 3 + i) * 0.14;
      }
      for (let i = 0; i < supplyDrops.length; i++) {
        const sd = supplyDrops[i];
        if (!sd.landed) {
          sd.y -= 14 * dt;
          if (sd.y <= sd.targetY) { sd.y = sd.targetY; sd.landed = true; sd.para.visible = false; sd.flare.visible = true; }
          sd.mesh.position.y = sd.y;
        } else if (!sd.opened) sd.flare.rotation.y += 1.2 * dt;
      }
    }
  };
})();
