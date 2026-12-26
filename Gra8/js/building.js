// Gra8 - Strefa Zero 3D: System budowania osłon 3D (Ściana, Rampa, Podłoga, Barykada)
window.BR = window.BR || {};

window.BR.Building = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let buildGroup = null;
  let ghostGroup = null;
  let pieces = [];
  let occupiedKeys = new Set();
  let pieceMeshes = [];
  let nextId = 1;

  function createPieceMesh(type, matType, isGhost) {
    const matCfg = CFG.MATERIALS[matType] || CFG.MATERIALS.wood;
    const S = CFG.GRID_SIZE, H = CFG.WALL_HEIGHT;
    const group = new THREE.Group();
    const baseMat = isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.42, depthWrite: false })
      : new THREE.MeshLambertMaterial({ color: matCfg.color });
    const accentMat = isGhost
      ? new THREE.MeshBasicMaterial({ color: 0x67e8f9, wireframe: true })
      : new THREE.MeshLambertMaterial({ color: matCfg.accent });

    if (type === 'wall') {
      const main = new THREE.Mesh(new THREE.BoxGeometry(S, H, 0.34), baseMat);
      main.position.set(0, H / 2, 0);
      if (!isGhost) { main.castShadow = true; main.receiveShadow = true; }
      group.add(main);
      const beam1 = new THREE.Mesh(new THREE.BoxGeometry(S + 0.04, 0.22, 0.42), accentMat);
      beam1.position.set(0, H - 0.15, 0);
      group.add(beam1);
      const beam2 = new THREE.Mesh(new THREE.BoxGeometry(S + 0.04, 0.22, 0.42), accentMat);
      beam2.position.set(0, 0.2, 0);
      group.add(beam2);
    } else if (type === 'ramp') {
      const slopeLen = Math.hypot(S, H);
      const angle = Math.atan2(H, S);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(S, 0.28, slopeLen), baseMat);
      slab.position.set(0, H / 2, 0);
      slab.rotation.x = angle;
      if (!isGhost) { slab.castShadow = true; slab.receiveShadow = true; }
      group.add(slab);
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, slopeLen), accentMat);
      railL.position.set(-S / 2 + 0.12, H / 2 + 0.1, 0);
      railL.rotation.x = angle;
      group.add(railL);
      const railR = railL.clone();
      railR.position.x = S / 2 - 0.12;
      group.add(railR);
    } else if (type === 'floor') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(S, 0.28, S), baseMat);
      slab.position.set(0, 0.14, 0);
      if (!isGhost) { slab.castShadow = true; slab.receiveShadow = true; }
      group.add(slab);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(S + 0.05, 0.12, S + 0.05), accentMat);
      rim.position.set(0, 0.26, 0);
      group.add(rim);
    } else {
      const low = new THREE.Mesh(new THREE.BoxGeometry(S, 1.45, 0.65), baseMat);
      low.position.set(0, 0.725, 0);
      if (!isGhost) { low.castShadow = true; low.receiveShadow = true; }
      group.add(low);
      const top = new THREE.Mesh(new THREE.BoxGeometry(S * 0.96, 0.28, 0.72), accentMat);
      top.position.set(0, 1.45, 0);
      group.add(top);
    }
    return group;
  }

  function computePlacement(playerPos, yaw, pieceType, extraRotSteps = 0) {
    const S = CFG.GRID_SIZE, H = CFG.WALL_HEIGHT;
    const dist = pieceType === 'floor' ? 3.2 : 4.2;
    const rawX = playerPos.x + (-Math.sin(yaw)) * dist;
    const rawZ = playerPos.z + (-Math.cos(yaw)) * dist;
    const gx = Math.round(rawX / S) * S;
    const gz = Math.round(rawZ / S) * S;
    const baseTerrain = window.BR.World ? window.BR.World.getTerrainHeight(gx, gz) : 0;
    let gy = Math.max(baseTerrain, Math.floor((playerPos.y + 0.4) / H) * H);
    if (Math.abs(playerPos.y - baseTerrain) < 1.8) gy = baseTerrain;
    const snappedAngle = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2) + extraRotSteps * (Math.PI / 2);
    const rotIndex = ((Math.round(snappedAngle / (Math.PI / 2)) % 4) + 4) % 4;
    const rotY = rotIndex * (Math.PI / 2);
    return { x: gx, y: gy, z: gz, rotY, rotIndex, key: `${pieceType}_${gx}_${Math.round(gy)}_${gz}_${rotIndex}` };
  }

  function addPieceInternal(data) {
    if (occupiedKeys.has(data.key)) return null;
    const matCfg = CFG.MATERIALS[data.matType] || CFG.MATERIALS.wood;
    const maxHp = Math.round(matCfg.hp * (data.hpMult || 1.0));
    const mesh = createPieceMesh(data.type, data.matType, false);
    mesh.position.set(data.x, data.y, data.z);
    mesh.rotation.y = data.rotY;
    if (buildGroup) buildGroup.add(mesh);
    const piece = {
      id: data.id || ('b_' + (nextId++)), key: data.key, type: data.type, matType: data.matType,
      x: data.x, y: data.y, z: data.z, rotY: data.rotY, hp: maxHp, maxHp, mesh, ownerId: data.ownerId || 'player'
    };
    mesh.traverse(c => { if (c.isMesh) { c.userData.buildPiece = piece; pieceMeshes.push(c); } });
    pieces.push(piece);
    occupiedKeys.add(data.key);
    return piece;
  }

  return {
    init(threeScene) { scene = threeScene; this.clear(); buildGroup = new THREE.Group(); scene.add(buildGroup); },
    clear() {
      if (buildGroup && scene) scene.remove(buildGroup);
      if (ghostGroup && scene) scene.remove(ghostGroup);
      buildGroup = null; ghostGroup = null; pieces = []; occupiedKeys = new Set(); pieceMeshes = []; nextId = 1;
    },
    getPieces() { return pieces; },
    getPieceMeshes() { return pieceMeshes; },
    hideGhost() { if (ghostGroup) ghostGroup.visible = false; },
    updateGhost(playerPos, yaw, pieceType, matType, extraRotSteps, canAfford) {
      if (!scene) return null;
      const pl = computePlacement(playerPos, yaw, pieceType, extraRotSteps);
      const valid = canAfford && !occupiedKeys.has(pl.key);
      if (!ghostGroup || ghostGroup.userData.pieceType !== pieceType) {
        if (ghostGroup) scene.remove(ghostGroup);
        ghostGroup = createPieceMesh(pieceType, matType, true);
        ghostGroup.userData.pieceType = pieceType;
        scene.add(ghostGroup);
      }
      ghostGroup.visible = true;
      ghostGroup.position.set(pl.x, pl.y, pl.z);
      ghostGroup.rotation.y = pl.rotY;
      const colorHex = valid ? 0x22d3ee : 0xef4444;
      ghostGroup.traverse(c => { if (c.isMesh && c.material) c.material.color.setHex(colorHex); });
      return { placement: pl, valid };
    },
    placePiece(playerPos, yaw, pieceType, matType, extraRotSteps, ownerId, hpMult = 1.0, broadcast = true) {
      const pl = computePlacement(playerPos, yaw, pieceType, extraRotSteps);
      if (occupiedKeys.has(pl.key)) return null;
      const piece = addPieceInternal({ type: pieceType, matType, x: pl.x, y: pl.y, z: pl.z, rotY: pl.rotY, key: pl.key, ownerId, hpMult });
      if (piece && broadcast && window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) {
        window.BR.Multiplayer.sendBuild({ id: piece.id, type: piece.type, matType: piece.matType, x: piece.x, y: piece.y, z: piece.z, rotY: piece.rotY, key: piece.key, hpMult });
      }
      return piece;
    },
    placePieceFromNetwork(data) { return addPieceInternal(data); },
    damagePiece(piece, dmg, broadcast = true) {
      if (!piece || piece.hp <= 0) return false;
      piece.hp -= dmg;
      const matCfg = CFG.MATERIALS[piece.matType] || CFG.MATERIALS.wood;
      if (window.BR.World) window.BR.World.spawnParticles(new THREE.Vector3(piece.x, piece.y + 1.6, piece.z), matCfg.color, piece.hp <= 0 ? 14 : 5, piece.hp <= 0 ? 9 : 5);
      if (piece.hp <= 0) { this.removePiece(piece.id); if (window.BR.Audio) window.BR.Audio.playBreak(); }
      else {
        const ratio = Math.max(0.25, piece.hp / piece.maxHp);
        const baseCol = new THREE.Color(matCfg.color).multiplyScalar(0.45 + 0.55 * ratio);
        piece.mesh.traverse(c => { if (c.isMesh && c.material && c.material.color) c.material.color.copy(baseCol); });
      }
      if (broadcast && window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) window.BR.Multiplayer.sendBuildDamage(piece.id, dmg);
      return piece.hp <= 0;
    },
    damagePieceById(id, dmg) { const p = pieces.find(x => x.id === id); if (p) this.damagePiece(p, dmg, false); },
    removePiece(id) {
      const idx = pieces.findIndex(x => x.id === id);
      if (idx < 0) return;
      const piece = pieces[idx];
      occupiedKeys.delete(piece.key);
      if (buildGroup) buildGroup.remove(piece.mesh);
      piece.mesh.traverse(c => { if (c.isMesh) { const mi = pieceMeshes.indexOf(c); if (mi >= 0) pieceMeshes.splice(mi, 1); } });
      pieces.splice(idx, 1);
    },
    getSupportHeight(x, z, currentFootY) {
      const half = CFG.GRID_SIZE / 2 + 0.15, H = CFG.WALL_HEIGHT;
      let best = -999;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        if (p.type !== 'floor' && p.type !== 'ramp') continue;
        const dx = x - p.x, dz = z - p.z;
        if (Math.abs(dx) > half + 0.4 || Math.abs(dz) > half + 0.4) continue;
        const cos = Math.cos(-p.rotY), sin = Math.sin(-p.rotY);
        const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
        if (Math.abs(lx) > half || Math.abs(lz) > half) continue;
        const surfY = p.type === 'floor' ? p.y + 0.3 : p.y + Math.max(0, Math.min(1, 0.5 - lz / CFG.GRID_SIZE)) * H + 0.2;
        if (surfY <= currentFootY + 1.5 && surfY > best) best = surfY;
      }
      return best;
    },
    resolveCollision(x, y, z, radius = 0.55) {
      let nx = x, nz = z;
      const half = CFG.GRID_SIZE / 2, footY = y + 0.35, headY = y + 1.85;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        if (p.type !== 'wall' && p.type !== 'barricade') continue;
        const h = p.type === 'wall' ? CFG.WALL_HEIGHT : 1.55;
        if (headY < p.y || footY > p.y + h - 0.15) continue;
        const thick = p.type === 'wall' ? 0.25 : 0.40;
        const dx = nx - p.x, dz = nz - p.z;
        const cos = Math.cos(-p.rotY), sin = Math.sin(-p.rotY);
        let lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
        const cx = Math.max(-half, Math.min(lx, half)), cz = Math.max(-thick, Math.min(lz, thick));
        const ex = lx - cx, ez = lz - cz, dSq = ex * ex + ez * ez;
        if (dSq < radius * radius) {
          if (dSq > 0.00001) { const d = Math.sqrt(dSq); lx += (ex / d) * (radius - d); lz += (ez / d) * (radius - d); }
          else lz += (lz >= 0 ? radius + thick : -(radius + thick));
          const wcos = Math.cos(p.rotY), wsin = Math.sin(p.rotY);
          nx = p.x + lx * wcos - lz * wsin;
          nz = p.z + lx * wsin + lz * wcos;
        }
      }
      return { x: nx, z: nz };
    }
  };
})();
