// Gra8 - Strefa Zero 3D: System kurczącej się burzy (Strefy)
window.BR = window.BR || {};

window.BR.Storm = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let stormMesh = null;
  let state = null;

  function pickNextCenter(currX, currZ, currR, targetR, randFn) {
    const r = randFn || Math.random;
    const maxShift = Math.max(0, currR - targetR - 8);
    const ang = r() * Math.PI * 2;
    const d = r() * maxShift * 0.65;
    let nx = currX + Math.cos(ang) * d;
    let nz = currZ + Math.sin(ang) * d;
    const limit = Math.max(20, CFG.ISLAND_RADIUS - targetR - 20);
    const distOrigin = Math.hypot(nx, nz);
    if (distOrigin > limit) { nx = (nx / distOrigin) * limit; nz = (nz / distOrigin) * limit; }
    return { x: nx, z: nz };
  }

  return {
    init(threeScene, randFn) {
      scene = threeScene;
      this.clear();
      const phase0 = CFG.STORM_PHASES[0];
      const nextC = pickNextCenter(0, 0, CFG.ISLAND_RADIUS + 20, phase0.targetRadius, randFn);
      state = {
        phaseIndex: 0, status: 'waiting', timer: phase0.wait,
        currentX: 0, currentZ: 0, currentRadius: CFG.ISLAND_RADIUS + 25,
        startX: 0, startZ: 0, startRadius: CFG.ISLAND_RADIUS + 25,
        nextX: nextC.x, nextZ: nextC.z, nextRadius: phase0.targetRadius,
        dps: phase0.dps, pulse: 0
      };
      const geo = new THREE.CylinderGeometry(1, 1, 140, 48, 1, true);
      const mat = new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
      stormMesh = new THREE.Mesh(geo, mat);
      stormMesh.position.set(state.currentX, 55, state.currentZ);
      stormMesh.scale.set(state.currentRadius, 1, state.currentRadius);
      scene.add(stormMesh);
    },
    clear() {
      if (stormMesh && scene) scene.remove(stormMesh);
      stormMesh = null; state = null;
    },
    getState() { return state; },
    isOutside(x, z) { return state ? Math.hypot(x - state.currentX, z - state.currentZ) > state.currentRadius : false; },
    update(dt) {
      if (!state) return;
      state.pulse += dt;
      if (state.status === 'waiting') {
        state.timer -= dt;
        if (state.timer <= 0) {
          const ph = CFG.STORM_PHASES[state.phaseIndex];
          state.status = 'shrinking';
          state.timer = ph.shrink;
          state.startX = state.currentX; state.startZ = state.currentZ; state.startRadius = state.currentRadius;
          if (window.BR.UI) window.BR.UI.showBanner(`⚠️ STREFA FAZA ${state.phaseIndex + 1} KURCZY SIĘ!`, '#c084fc');
          if (state.phaseIndex >= 1 && window.BR.Loot) window.BR.Loot.spawnSupplyDrop(state.nextX, state.nextZ, state.nextRadius * 0.6);
        }
      } else if (state.status === 'shrinking') {
        const ph = CFG.STORM_PHASES[state.phaseIndex];
        state.timer -= dt;
        const progress = Math.max(0, Math.min(1, 1 - state.timer / ph.shrink));
        state.currentX = state.startX + (state.nextX - state.startX) * progress;
        state.currentZ = state.startZ + (state.nextZ - state.startZ) * progress;
        state.currentRadius = state.startRadius + (state.nextRadius - state.startRadius) * progress;
        if (state.timer <= 0) {
          state.currentX = state.nextX; state.currentZ = state.nextZ; state.currentRadius = state.nextRadius;
          if (state.phaseIndex < CFG.STORM_PHASES.length - 1) {
            state.phaseIndex++;
            const nextPh = CFG.STORM_PHASES[state.phaseIndex];
            state.status = 'waiting'; state.timer = nextPh.wait; state.dps = nextPh.dps;
            const nc = pickNextCenter(state.currentX, state.currentZ, state.currentRadius, nextPh.targetRadius);
            state.nextX = nc.x; state.nextZ = nc.z; state.nextRadius = nextPh.targetRadius;
          } else {
            state.status = 'final'; state.timer = 0;
          }
        }
      }
      if (stormMesh) {
        stormMesh.position.set(state.currentX, 55, state.currentZ);
        const r = Math.max(1, state.currentRadius);
        stormMesh.scale.set(r, 1, r);
        stormMesh.material.opacity = 0.22 + Math.sin(state.pulse * 3) * 0.05;
      }
    }
  };
})();
