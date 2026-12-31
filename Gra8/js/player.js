// Gra8 - Strefa Zero 3D: Kontroler gracza (płynne obracanie 360° z/bez Pointer Lock, strzałki, TPS/FPS, spadochron, budowanie)
window.BR = window.BR || {};

window.BR.Player = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let camera = null;
  let model = null;
  let fpWeapon = null;
  let planeMesh = null;
  const raycaster = new THREE.Raycaster();
  const MAT_ORDER = ['wood', 'stone', 'metal'];

  let state = null;
  const keys = {};
  let mouseDownLeft = false;
  let mouseDownRight = false;
  let pointerLocked = false;
  let listenersBound = false;

  // Fallback sterowania kamerą 360° bez Pointer Lock (działa również w oknie podglądu/webview!)
  let lastMouseX = null;
  let lastMouseY = null;
  let cursorNormX = 0.5;
  let cursorInside = false;

  function safeRequestPointerLock() {
    const container = document.getElementById('game-canvas-container');
    if (container && container.requestPointerLock) {
      try {
        const p = container.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (err) {}
    }
  }

  function createPlaneMesh() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 13.5), new THREE.MeshLambertMaterial({ color: 0x334155 })));
    const wings = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.4, 3.2), new THREE.MeshLambertMaterial({ color: 0x475569 }));
    wings.position.set(0, 0.5, -0.5); g.add(wings);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 1.8), new THREE.MeshLambertMaterial({ color: 0x475569 }));
    tail.position.set(0, 0.6, 5.8); g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 2.2), new THREE.MeshLambertMaterial({ color: 0xf59e0b }));
    fin.position.set(0, 1.8, 5.6); g.add(fin);
    return g;
  }

  function createFirstPersonWeapon(camoDef) {
    const g = new THREE.Group();
    const bCol = camoDef ? camoDef.bodyHex : 0x262932;
    const aCol = camoDef ? camoDef.accentHex : 0x475569;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.65), new THREE.MeshLambertMaterial({ color: bCol })));
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.36), new THREE.MeshLambertMaterial({ color: aCol }));
    top.position.set(0, 0.08, -0.04); g.add(top);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6), new THREE.MeshLambertMaterial({ color: 0x0f172a }));
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.45); g.add(barrel);
    g.position.set(0.32, -0.26, -0.55);
    return g;
  }

  function makeWeaponSlot(id, rarity = 'common') {
    const def = CFG.WEAPONS[id];
    return { id, rarity, ammo: def.magSize || 0, maxAmmo: def.magSize || 0 };
  }

  function getActiveSlot() {
    if (!state) return null;
    return state.slots[state.activeSlot] || state.slots[0];
  }

  function startReload() {
    if (!state || !state.alive || state.buildMode || state.reloading > 0) return;
    const slot = getActiveSlot();
    if (!slot || slot.id === 'pickaxe') return;
    const def = CFG.WEAPONS[slot.id];
    const rar = CFG.RARITIES[slot.rarity] || CFG.RARITIES.common;
    if (slot.ammo >= slot.maxAmmo || state.reserveAmmo <= 0) return;
    const opMult = (state.opBonuses && state.opBonuses.reloadMult) || 1.0;
    state.reloading = def.reloadTime * rar.reloadMult * opMult;
    state.reloadMax = state.reloading;
    if (window.BR.Audio) window.BR.Audio.playReload();
  }

  function selectSlot(idx) {
    if (!state || idx < 0 || idx > 3 || !state.slots[idx]) return;
    state.buildMode = false;
    state.activeSlot = idx;
    state.reloading = 0;
    if (window.BR.Building) window.BR.Building.hideGhost();
    if (window.BR.Audio) window.BR.Audio.playClick();
  }

  function enterBuildPiece(pieceId) {
    if (!state || !state.alive || state.phase !== 'ground') return;
    if (state.buildMode && state.buildPiece === pieceId) {
      state.buildMode = false;
      if (window.BR.Building) window.BR.Building.hideGhost();
    } else {
      state.buildMode = true;
      state.buildPiece = pieceId;
      state.reloading = 0;
    }
    if (window.BR.Audio) window.BR.Audio.playClick();
  }

  function cycleBuildMaterial() {
    if (!state) return;
    const idx = MAT_ORDER.indexOf(state.buildMaterial);
    state.buildMaterial = MAT_ORDER[(idx + 1) % MAT_ORDER.length];
    if (window.BR.Audio) window.BR.Audio.playClick();
  }

  function tryPlaceBuild() {
    if (!state || !state.buildMode || state.phase !== 'ground') return;
    const mat = state.buildMaterial;
    if (state.materials[mat] < CFG.BUILD_COST) {
      if (window.BR.UI) window.BR.UI.showBanner(`Brakuje materiału: ${CFG.MATERIALS[mat].name} (potrzeba ${CFG.BUILD_COST})`, '#ef4444');
      return;
    }
    const hpMult = (state.opBonuses && state.opBonuses.buildHpMult) || 1.0;
    const placed = window.BR.Building.placePiece(state.pos, state.yaw, state.buildPiece, mat, state.buildRotSteps, 'player', hpMult, true);
    if (placed) {
      state.materials[mat] -= CFG.BUILD_COST;
      state.matchStats.built++;
      if (window.BR.Audio) window.BR.Audio.playBuild();
    }
  }

  function useConsumable(kind) {
    if (!state || !state.alive || state.phase !== 'ground') return;
    const healMult = (state.opBonuses && state.opBonuses.healMult) || 1.0;
    if (kind === 'medkit') {
      if (state.medkits <= 0 || state.hp >= 100) return;
      state.medkits--;
      const gain = Math.round(50 * healMult);
      state.hp = Math.min(100, state.hp + gain);
      if (window.BR.Audio) window.BR.Audio.playHeal();
      if (window.BR.UI) window.BR.UI.showBanner(`🩹 Użyto Apteczki (+${gain} HP)`, '#22c55e');
    } else if (kind === 'shield') {
      if (state.shields <= 0 || state.shield >= 100) return;
      state.shields--;
      const gain = Math.round(50 * healMult);
      state.shield = Math.min(100, state.shield + gain);
      if (window.BR.Audio) window.BR.Audio.playHeal();
      if (window.BR.UI) window.BR.UI.showBanner(`🛡️ Aktywowano Tarczę (+${gain})`, '#38bdf8');
    }
  }

  function throwGrenadeAction() {
    if (!state || !state.alive || state.phase !== 'ground') return;
    if (state.grenades <= 0) {
      if (window.BR.UI) window.BR.UI.showBanner('Brak granatów odłamkowych!', '#f97316');
      return;
    }
    state.grenades--;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = new THREE.Vector3(state.pos.x, state.pos.y + 1.65, state.pos.z).addScaledVector(dir, 0.8);
    window.BR.Weapons.throwGrenade(origin, dir, 'player', getDisplayName(), true, true);
    if (window.BR.Audio) window.BR.Audio.playClick();
  }

  function jumpFromPlane() {
    if (!state || state.phase !== 'plane') return;
    state.phase = 'parachute';
    state.pos.copy(state.planePos);
    state.pos.y -= 3;
    if (model) {
      model.root.visible = true;
      model.paraGroup.visible = true;
    }
    if (window.BR.Audio) window.BR.Audio.playClick();
    if (window.BR.UI) window.BR.UI.showBanner('🪂 SPADOCHRON ROZŁOŻONY — STERUJ WASD + MYSZ / STRZAŁKI!', '#38bdf8');
  }

  function getDisplayName() {
    const p = window.BR.Progression.getProfile();
    return p.equippedTitle ? `[${p.equippedTitle}] ${p.username}` : p.username;
  }

  function applyLookDelta(dx, dy) {
    if (!state || !state.alive) return;
    // Odfiltruj skoki kursora (np. pierwsze wejście w Pointer Lock)
    const clampedX = Math.max(-120, Math.min(120, dx));
    const clampedY = Math.max(-120, Math.min(120, dy));
    const sens = (window.BR.Progression.getProfile().settings.sensitivity || 1.0) * 0.0026;
    const adsScale = (mouseDownRight && !state.buildMode && state.phase === 'ground') ? 0.55 : 1.0;
    state.yaw -= clampedX * sens * adsScale;
    state.pitch = Math.max(-1.25, Math.min(1.15, state.pitch - clampedY * sens * adsScale));
  }

  function bindListeners() {
    if (listenersBound) return;
    listenersBound = true;

    document.addEventListener('pointerlockchange', () => {
      const container = document.getElementById('game-canvas-container');
      pointerLocked = document.pointerLockElement === container;
      lastMouseX = null;
      lastMouseY = null;
      if (!pointerLocked && window.BR.Main && window.BR.Main.isRunning() && state && state.alive) {
        if (!window.BR.UI.isAnyModalOpen()) {
          window.BR.UI.openPauseDialog();
        }
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!window.BR.Main || !window.BR.Main.isRunning()) return;
      if (window.BR.UI && window.BR.UI.isAnyModalOpen()) return;
      if (!state || !state.alive) return;

      cursorInside = true;
      cursorNormX = window.innerWidth > 0 ? (e.clientX / window.innerWidth) : 0.5;

      if (pointerLocked) {
        applyLookDelta(e.movementX || 0, e.movementY || 0);
      } else {
        // Płynne obracanie myszą również BEZ Pointer Lock!
        if (lastMouseX !== null && lastMouseY !== null) {
          const dx = e.clientX - lastMouseX;
          const dy = e.clientY - lastMouseY;
          applyLookDelta(dx * 1.45, dy * 1.15);
        }
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    });

    document.addEventListener('mouseleave', () => {
      cursorInside = false;
      lastMouseX = null;
      lastMouseY = null;
    });

    document.addEventListener('mousedown', (e) => {
      if (!window.BR.Main || !window.BR.Main.isRunning()) return;
      if (window.BR.UI && window.BR.UI.isAnyModalOpen()) return;
      window.BR.Audio.unlock();

      // Spróbuj włączyć Pointer Lock w tle, ale NIE blokuj akcji strzału/budowania jeśli przeglądarka go nie obsługuje!
      if (!pointerLocked) {
        safeRequestPointerLock();
      }

      if (e.button === 0) {
        mouseDownLeft = true;
        if (state && state.buildMode) tryPlaceBuild();
        else if (state && state.phase === 'ground') tryFireWeapon(true);
      } else if (e.button === 2) {
        mouseDownRight = true;
        if (state && state.buildMode) cycleBuildMaterial();
      }
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouseDownLeft = false;
      if (e.button === 2) mouseDownRight = false;
    });

    document.addEventListener('contextmenu', (e) => {
      if (window.BR.Main && window.BR.Main.isRunning()) e.preventDefault();
    });

    document.addEventListener('wheel', (e) => {
      if (!window.BR.Main || !window.BR.Main.isRunning()) return;
      if (window.BR.UI && window.BR.UI.isAnyModalOpen()) return;
      if (!state || !state.alive) return;
      if (state.buildMode) { cycleBuildMaterial(); return; }
      const dir = e.deltaY > 0 ? 1 : -1;
      for (let step = 1; step <= 4; step++) {
        const next = (state.activeSlot + dir * step + 4) % 4;
        if (state.slots[next]) { selectSlot(next); break; }
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (!window.BR.Main || !window.BR.Main.isRunning()) return;
      if (window.BR.UI && window.BR.UI.isAnyModalOpen()) return;
      if (!state || !state.alive) return;

      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
      }

      if (e.code === 'Space') {
        if (state.phase === 'plane') { e.preventDefault(); jumpFromPlane(); }
        else if (state.phase === 'ground' && state.onGround) { e.preventDefault(); state.velY = 10.6; state.onGround = false; }
      } else if (e.code === 'Digit1') selectSlot(0);
      else if (e.code === 'Digit2') selectSlot(1);
      else if (e.code === 'Digit3') selectSlot(2);
      else if (e.code === 'Digit4') selectSlot(3);
      else if (e.code === 'KeyF') enterBuildPiece('wall');
      else if (e.code === 'KeyQ') enterBuildPiece('ramp');
      else if (e.code === 'KeyX') enterBuildPiece('floor');
      else if (e.code === 'KeyT') enterBuildPiece('barricade');
      else if (e.code === 'Tab' && state.buildMode) { e.preventDefault(); cycleBuildMaterial(); }
      else if (e.code === 'KeyR') {
        if (state.buildMode) { state.buildRotSteps = (state.buildRotSteps + 1) % 4; if (window.BR.Audio) window.BR.Audio.playClick(); }
        else startReload();
      } else if (e.code === 'KeyV') {
        state.cameraMode = state.cameraMode === 'tps' ? 'fps' : 'tps';
        window.BR.Progression.getProfile().settings.cameraMode = state.cameraMode;
        window.BR.Progression.save();
        if (window.BR.UI) window.BR.UI.showBanner(state.cameraMode === 'fps' ? '👁️ Kamera: Pierwsza Osoba (FPS)' : '🎥 Kamera: Trzecia Osoba (TPS)', '#38bdf8');
      } else if (e.code === 'KeyE') {
        if (state.nearestInteractable && window.BR.Loot) window.BR.Loot.interact(state.nearestInteractable, window.BR.Player);
      } else if (e.code === 'KeyG') throwGrenadeAction();
      else if (e.code === 'KeyH') useConsumable('medkit');
      else if (e.code === 'KeyJ') useConsumable('shield');
      else if (e.code === 'KeyM') { if (window.BR.UI) window.BR.UI.toggleFullMap(); }
      else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (document.pointerLockElement) document.exitPointerLock();
        if (window.BR.UI) window.BR.UI.openPauseDialog();
      }
    });

    document.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });
  }

  function tryFireWeapon(isInitialPress) {
    if (!state || !state.alive || state.phase !== 'ground' || state.buildMode) return;
    if (state.fireCooldown > 0 || state.reloading > 0) return;
    const slot = getActiveSlot();
    if (!slot) return;
    const def = CFG.WEAPONS[slot.id];
    if (!def || (!def.auto && !isInitialPress)) return;

    if (def.type !== 'melee') {
      if (slot.ammo <= 0) { startReload(); return; }
      slot.ammo--;
    }

    const fireMult = (state.opBonuses && state.opBonuses.fireRateMult) || 1.0;
    state.fireCooldown = 1 / (def.fireRate * fireMult);
    const isAds = mouseDownRight && def.type !== 'melee';
    const isCrouching = !!(keys['KeyC'] || keys['ControlLeft']);
    const origin = camera.position.clone();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);

    let muzzlePos = origin.clone().addScaledVector(dir, 1.1);
    if (state.cameraMode === 'tps' && model) {
      muzzlePos = new THREE.Vector3(state.pos.x, state.pos.y + (isCrouching ? 1.1 : 1.45), state.pos.z).addScaledVector(dir, 0.7);
    }

    window.BR.Weapons.firePlayerWeapon(origin, muzzlePos, dir, slot, isAds, isCrouching, state.opBonuses);
    if (window.BR.Audio) window.BR.Audio.playShot(def.id, 1.0);

    if (def.recoil) {
      state.pitch = Math.min(1.15, state.pitch + def.recoil * (isAds ? 0.6 : 1.0));
      state.crosshairBloom = Math.min(1.0, state.crosshairBloom + 0.35);
    }
    if (def.type === 'melee') state.swingAnim = 0.28;
    if (def.type !== 'melee' && slot.ammo === 0 && state.reserveAmmo > 0) startReload();
  }

  return {
    init(threeScene, threeCamera, matchSeed) {
      scene = threeScene;
      camera = threeCamera;
      bindListeners();
      this.clear();

      const profile = window.BR.Progression.getProfile();
      const op = window.BR.Progression.getEquippedOperator();
      const camo = window.BR.Progression.getEquippedCamo();
      const paraSkin = window.BR.Progression.getEquippedParachute();
      const bonuses = op.bonuses || {};

      model = window.BR.World.createCharacterMesh(op, camo);
      model.paraCanopy.material.color.setHex(paraSkin.primaryHex);
      model.paraStripe.material.color.setHex(paraSkin.stripeHex);
      model.root.visible = false;
      scene.add(model.root);

      fpWeapon = createFirstPersonWeapon(camo);
      camera.add(fpWeapon);
      fpWeapon.visible = false;

      planeMesh = createPlaneMesh();
      scene.add(planeMesh);

      const flightAngle = ((matchSeed % 360) * Math.PI) / 180;
      const planeStart = new THREE.Vector3(Math.cos(flightAngle) * 215, 108, Math.sin(flightAngle) * 215);
      const planeDir = new THREE.Vector3(-Math.cos(flightAngle), 0, -Math.sin(flightAngle)).normalize();
      planeMesh.position.copy(planeStart);
      planeMesh.rotation.y = Math.atan2(-planeDir.x, -planeDir.z);

      const evWpn = profile.equippedEventWeapon && profile.ownedEventWeapons && profile.ownedEventWeapons.includes(profile.equippedEventWeapon)
        ? makeWeaponSlot(profile.equippedEventWeapon, 'legendary')
        : null;

      state = {
        alive: true, phase: 'plane',
        planePos: planeStart.clone(), planeDir, planeProgress: 0,
        pos: planeStart.clone(), velY: 0, onGround: false,
        yaw: Math.atan2(-planeDir.x, -planeDir.z), pitch: -0.22,
        hp: 100, shield: bonuses.startShield || 0,
        slots: [makeWeaponSlot('pickaxe', 'common'), makeWeaponSlot('ar', 'common'), evWpn, null],
        activeSlot: evWpn ? 2 : 1, reserveAmmo: 75 + (bonuses.startAmmo || 0), grenades: 2 + (bonuses.extraGrenades || 0), medkits: 1, shields: 1,
        materials: { wood: 40 + (bonuses.startWood || 0), stone: 20 + (bonuses.startStone || 0), metal: 10 + (bonuses.startMetal || 0) },
        buildMode: false, buildPiece: 'wall', buildMaterial: 'wood', buildRotSteps: 0,
        cameraMode: profile.settings.cameraMode || 'tps',
        fireCooldown: 0, reloading: 0, reloadMax: 1, crosshairBloom: 0,
        swingAnim: 0, animPhase: 0, stormPulse: 0, damageFlash: 0,
        nearestInteractable: null, opBonuses: bonuses, killerName: '',
        matchStats: { botKills: 0, liveKills: 0, damage: 0, built: 0, chests: 0, harvested: 0, survivalTime: 0 }
      };

      mouseDownLeft = false;
      mouseDownRight = false;
      lastMouseX = null;
      lastMouseY = null;
    },

    clear() {
      if (model && scene) scene.remove(model.root);
      if (planeMesh && scene) scene.remove(planeMesh);
      if (fpWeapon && camera) camera.remove(fpWeapon);
      model = null; planeMesh = null; fpWeapon = null; state = null;
    },

    getState() { return state; },
    getPosition() { return state ? state.pos : new THREE.Vector3(); },
    getYaw() { return state ? state.yaw : 0; },
    isAlive() { return !!(state && state.alive); },
    isAirborne() { return !!(state && state.phase !== 'ground'); },
    isParachuting() { return !!(state && state.phase === 'parachute'); },
    getDisplayName,
    setCameraMode(mode) { if (state) state.cameraMode = mode; },
    requestLock() { safeRequestPointerLock(); },

    addMaterial(type, amount) {
      if (!state || state.materials[type] === undefined) return;
      state.materials[type] = Math.min(999, (state.materials[type] || 0) + amount);
      state.matchStats.harvested += amount;
    },
    addAmmo(amount) { if (state) state.reserveAmmo = Math.min(400, state.reserveAmmo + amount); },
    addConsumable(kind, amount) {
      if (!state) return false;
      if (kind === 'medkit' && state.medkits < 4) { state.medkits += amount; return true; }
      if (kind === 'shield' && state.shields < 4) { state.shields += amount; return true; }
      return false;
    },
    addGrenade(amount) {
      if (!state || state.grenades >= CFG.GRENADE.maxCarry) return false;
      state.grenades = Math.min(CFG.GRENADE.maxCarry, state.grenades + amount);
      return true;
    },
    onChestOpened() { if (state) state.matchStats.chests++; },
    pickupWeapon(weaponId, rarity) {
      if (!state) return false;
      const newSlot = makeWeaponSlot(weaponId, rarity);
      for (let i = 1; i <= 3; i++) {
        if (!state.slots[i]) { state.slots[i] = newSlot; state.activeSlot = i; state.buildMode = false; state.reserveAmmo = Math.min(400, state.reserveAmmo + 25); return true; }
      }
      const targetIdx = state.activeSlot === 0 ? 1 : state.activeSlot;
      state.slots[targetIdx] = newSlot; state.activeSlot = targetIdx; state.buildMode = false;
      state.reserveAmmo = Math.min(400, state.reserveAmmo + 20);
      return true;
    },
    registerHitDealt(dmg, isHeadshot, isKill, isLiveTarget) {
      if (!state) return;
      state.matchStats.damage += dmg;
      if (isKill) { if (isLiveTarget) state.matchStats.liveKills++; else state.matchStats.botKills++; }
      if (window.BR.Audio) window.BR.Audio.playHit(isHeadshot, isKill);
      if (window.BR.UI) window.BR.UI.flashHitmarker(isHeadshot, isKill);
    },
    registerLiveElimination() {
      if (!state) return;
      state.matchStats.liveKills++;
      if (window.BR.Audio) window.BR.Audio.playHit(false, true);
      if (window.BR.UI) { window.BR.UI.flashHitmarker(true, true); window.BR.UI.showBanner('🌐 ELIMINACJA PRAWDZIWEGO GRACZA (+30 RP)!', '#38bdf8'); }
    },
    takeDamage(dmg, attackerName, weaponShort, sourcePos, isLiveAttacker) {
      if (!state || !state.alive) return false;
      let rem = dmg;
      if (state.shield > 0) { const ab = Math.min(state.shield, rem); state.shield -= ab; rem -= ab; }
      state.hp = Math.max(0, state.hp - rem);
      state.damageFlash = 0.35;
      if (window.BR.Audio) window.BR.Audio.playDamageTaken();
      if (window.BR.UI) window.BR.UI.flashDamage(sourcePos, state.pos, state.yaw);
      if (state.hp <= 0) {
        state.alive = false; state.killerName = attackerName || 'Strefa';
        if (model) model.root.visible = false;
        if (window.BR.Building) window.BR.Building.hideGhost();
        if (window.BR.UI) window.BR.UI.addKillFeed(attackerName || 'Strefa', getDisplayName(), weaponShort || 'Burza', false, !!isLiveAttacker);
        if (window.BR.Main) window.BR.Main.onPlayerEliminated(attackerName || 'Strefa');
        return true;
      }
      return false;
    },

    update(dt) {
      if (!state || !state.alive) return;

      // 1. Płynne obracanie klawiszami strzałek (← → ↑ ↓)
      const sens = window.BR.Progression.getProfile().settings.sensitivity || 1.0;
      const keyTurnSpeed = 2.4 * sens;
      if (keys['ArrowLeft'])  state.yaw += keyTurnSpeed * dt;
      if (keys['ArrowRight']) state.yaw -= keyTurnSpeed * dt;
      if (keys['ArrowUp'])    state.pitch = Math.min(1.15, state.pitch + 1.5 * dt);
      if (keys['ArrowDown'])  state.pitch = Math.max(-1.25, state.pitch - 1.5 * dt);

      // 2. Ciągły obrót 360° przy krawędziach ekranu, gdy nie ma Pointer Lock
      if (!pointerLocked && cursorInside && state.phase !== 'plane') {
        const edgeZone = 0.14;
        if (cursorNormX < edgeZone) {
          const factor = (edgeZone - cursorNormX) / edgeZone;
          state.yaw += factor * 2.6 * sens * dt;
        } else if (cursorNormX > 1 - edgeZone) {
          const factor = (cursorNormX - (1 - edgeZone)) / edgeZone;
          state.yaw -= factor * 2.6 * sens * dt;
        }
      }

      state.matchStats.survivalTime += dt;
      state.fireCooldown = Math.max(0, state.fireCooldown - dt);
      state.crosshairBloom = Math.max(0, state.crosshairBloom - dt * 1.8);
      state.swingAnim = Math.max(0, state.swingAnim - dt);
      state.damageFlash = Math.max(0, state.damageFlash - dt);

      if (state.reloading > 0) {
        state.reloading -= dt;
        if (state.reloading <= 0) {
          const slot = getActiveSlot();
          if (slot && slot.maxAmmo > 0) {
            const take = Math.min(slot.maxAmmo - slot.ammo, state.reserveAmmo);
            slot.ammo += take;
            state.reserveAmmo -= take;
          }
        }
      }

      if (state.phase === 'plane') {
        state.planeProgress += dt * 36;
        state.planePos.addScaledVector(state.planeDir, 36 * dt);
        if (planeMesh) planeMesh.position.copy(state.planePos);
        state.pos.copy(state.planePos);
        if (state.planeProgress > 340) jumpFromPlane();
      }

      if (state.phase === 'parachute') {
        if (planeMesh) { state.planePos.addScaledVector(state.planeDir, 36 * dt); planeMesh.position.copy(state.planePos); }
        const glideSpeed = 24 * ((state.opBonuses && state.opBonuses.glideMult) || 1.0);
        const fwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
        const strafe = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
        const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
        let mx = -sinY * fwd + cosY * strafe, mz = -cosY * fwd - sinY * strafe;
        const mLen = Math.hypot(mx, mz);
        if (mLen > 0) { mx /= mLen; mz /= mLen; }
        state.pos.x = Math.max(-(CFG.HALF_MAP - 15), Math.min(CFG.HALF_MAP - 15, state.pos.x + mx * glideSpeed * dt));
        state.pos.z = Math.max(-(CFG.HALF_MAP - 15), Math.min(CFG.HALF_MAP - 15, state.pos.z + mz * glideSpeed * dt));
        state.pos.y -= (keys['KeyW'] ? 21 : 14) * dt;
        const gY = window.BR.World.getSurfaceHeight(state.pos.x, state.pos.z, state.pos.y);
        if (state.pos.y <= gY) {
          state.pos.y = gY; state.phase = 'ground'; state.onGround = true;
          if (model) model.paraGroup.visible = false;
          if (window.BR.UI) window.BR.UI.showBanner('⚔️ WYLĄDOWAŁEŚ! ZBIERAJ ŁUPY I BUDUJ OSŁONY!', '#22c55e');
        }
      }

      if (state.phase === 'ground') {
        if (planeMesh && planeMesh.visible) {
          state.planePos.addScaledVector(state.planeDir, 45 * dt);
          planeMesh.position.copy(state.planePos);
          if (state.planePos.length() > 550) planeMesh.visible = false;
        }
        const isCrouching = !!(keys['KeyC'] || keys['ControlLeft']);
        const isSprinting = !!(keys['ShiftLeft'] || keys['ShiftRight']) && !isCrouching && !mouseDownRight;
        let speed = 8.4 * ((state.opBonuses && state.opBonuses.speedMult) || 1.0);
        if (isSprinting) speed *= 1.38;
        if (isCrouching) speed *= 0.56;
        if (mouseDownRight && !state.buildMode) speed *= 0.65;
        if (window.BR.World.isInWater(state.pos.x, state.pos.z)) speed *= 0.65;

        const fwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
        const strafe = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
        const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
        let mx = -sinY * fwd + cosY * strafe, mz = -cosY * fwd - sinY * strafe;
        const mLen = Math.hypot(mx, mz);
        if (mLen > 0) {
          mx /= mLen; mz /= mLen;
          state.crosshairBloom = Math.min(0.6, state.crosshairBloom + dt * 0.8);
          state.animPhase += dt * (isSprinting ? 13 : 9);
        }

        const res = window.BR.World.resolveHorizontalCollision(state.pos.x + mx * speed * dt, state.pos.y, state.pos.z + mz * speed * dt, 0.55);
        state.pos.x = res.x; state.pos.z = res.z;
        state.velY -= 26 * dt;
        state.pos.y += state.velY * dt;
        const surfY = window.BR.World.getSurfaceHeight(state.pos.x, state.pos.z, state.pos.y);
        if (state.pos.y <= surfY) { state.pos.y = surfY; state.velY = 0; state.onGround = true; }
        else state.onGround = false;

        if (mouseDownLeft && !state.buildMode) tryFireWeapon(false);

        if (state.buildMode && window.BR.Building) {
          window.BR.Building.updateGhost(state.pos, state.yaw, state.buildPiece, state.buildMaterial, state.buildRotSteps, state.materials[state.buildMaterial] >= CFG.BUILD_COST);
        } else if (window.BR.Building) {
          window.BR.Building.hideGhost();
        }

        if (window.BR.Loot) {
          window.BR.Loot.checkAutoPickups(this);
          state.nearestInteractable = window.BR.Loot.getNearestInteractable(state.pos);
        }

        if (window.BR.Storm && window.BR.Storm.isOutside(state.pos.x, state.pos.z)) {
          const st = window.BR.Storm.getState();
          state.stormPulse += dt;
          if (state.stormPulse >= 1.0) { state.stormPulse -= 1.0; this.takeDamage(st ? st.dps : 4, 'Burza', '⚡', null, false); }
        } else state.stormPulse = 0;

        if (model) {
          const swing = mLen > 0 ? Math.sin(state.animPhase) * 0.58 : 0;
          model.leftLeg.rotation.x = swing; model.rightLeg.rotation.x = -swing;
          model.root.scale.y = isCrouching ? 0.78 : 1.0;
          model.gunGroup.rotation.x = state.swingAnim > 0 ? -Math.sin(state.swingAnim * 18) * 1.1 : 0;
        }
      }

      if (model) {
        model.root.position.copy(state.pos);
        model.root.rotation.y = state.yaw + Math.PI;
        model.root.visible = (state.phase === 'parachute') || (state.phase === 'ground' && state.cameraMode === 'tps');
      }

      const isCrouchingNow = state.phase === 'ground' && !!(keys['KeyC'] || keys['ControlLeft']);
      const eyeH = isCrouchingNow ? 1.25 : 1.72;
      const isAds = mouseDownRight && state.phase === 'ground' && !state.buildMode;
      const activeSlot = getActiveSlot();
      const wDef = activeSlot ? CFG.WEAPONS[activeSlot.id] : CFG.WEAPONS.ar;
      const targetFov = isAds && wDef ? wDef.adsFov : 72;
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();

      if (state.phase === 'plane') {
        const back = state.planeDir.clone().multiplyScalar(-22);
        camera.position.set(state.planePos.x + back.x, state.planePos.y + 8, state.planePos.z + back.z);
        camera.lookAt(state.planePos.x, state.planePos.y - 2, state.planePos.z);
        if (fpWeapon) fpWeapon.visible = false;
      } else if (state.cameraMode === 'fps' && state.phase === 'ground') {
        camera.position.set(state.pos.x, state.pos.y + eyeH, state.pos.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = state.yaw;
        camera.rotation.x = state.pitch;
        if (fpWeapon) {
          fpWeapon.visible = !state.buildMode;
          fpWeapon.position.x = isAds ? 0.0 : 0.30;
          fpWeapon.position.y = isAds ? -0.17 : -0.26 + Math.sin(state.animPhase) * 0.015;
          fpWeapon.rotation.x = state.swingAnim > 0 ? -Math.sin(state.swingAnim * 18) * 0.9 : 0;
        }
      } else {
        if (fpWeapon) fpWeapon.visible = false;
        const pivot = new THREE.Vector3(state.pos.x, state.pos.y + (state.phase === 'parachute' ? 2.4 : eyeH), state.pos.z);
        const dist = state.phase === 'parachute' ? 9.5 : (isAds ? 2.4 : 4.8);
        const sideOffset = state.phase === 'parachute' ? 0 : (isAds ? 0.65 : 0.92);
        const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
        const cosP = Math.cos(state.pitch), sinP = Math.sin(state.pitch);
        let camPos = new THREE.Vector3(
          pivot.x + sinY * cosP * dist + cosY * sideOffset,
          pivot.y - sinP * dist + (state.phase === 'parachute' ? 2.0 : 0.45),
          pivot.z + cosY * cosP * dist - sinY * sideOffset
        );
        const camDir = camPos.clone().sub(pivot);
        const camDist = camDir.length();
        if (camDist > 0.1 && state.phase === 'ground') {
          camDir.normalize();
          const obs = [];
          if (window.BR.World) obs.push(...window.BR.World.getSolidMeshes());
          if (window.BR.Building) obs.push(...window.BR.Building.getPieceMeshes());
          raycaster.set(pivot, camDir);
          raycaster.far = camDist;
          const hits = raycaster.intersectObjects(obs, true);
          if (hits.length > 0) camPos = pivot.clone().addScaledVector(camDir, Math.max(0.9, hits[0].distance - 0.35));
        }
        const terrainAtCam = window.BR.World.getTerrainHeight(camPos.x, camPos.z) + 0.6;
        if (camPos.y < terrainAtCam) camPos.y = terrainAtCam;
        camera.position.copy(camPos);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = state.yaw;
        camera.rotation.x = state.pitch;
      }
    }
  };
})();
