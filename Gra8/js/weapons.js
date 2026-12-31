// Gra8 - Strefa Zero 3D: Walka, pociski, smugi 3D, granaty odłamkowe i trafienia
window.BR = window.BR || {};

window.BR.Weapons = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let tracers = [];
  let grenades = [];
  let explosions = [];
  let radarBlips = [];
  const raycaster = new THREE.Raycaster();

  function addTracer(from, to, color = 0xfef08a) {
    if (!scene) return;
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.88 }));
    scene.add(line);
    tracers.push({ line, life: 0.085 });
  }

  function addRadarBlip(x, z) { radarBlips.push({ x, z, life: 2.2 }); }

  function spawnExplosionVisual(pos, radius) {
    if (!scene) return;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xff6b2b, transparent: true, opacity: 0.75 })
    );
    mesh.position.copy(pos);
    scene.add(mesh);
    explosions.push({ mesh, life: 0.42, maxLife: 0.42, maxRadius: radius });
    if (window.BR.World) {
      window.BR.World.spawnParticles(pos, 0xff9f1c, 16, 13);
      window.BR.World.spawnParticles(pos, 0x334155, 10, 8);
    }
  }

  function detonateGrenade(g) {
    const pos = g.pos, R = CFG.GRENADE.radius;
    spawnExplosionVisual(pos, R * 0.72);
    addRadarBlip(pos.x, pos.z);
    if (window.BR.Player && window.BR.Audio) {
      const d = pos.distanceTo(window.BR.Player.getPosition());
      window.BR.Audio.playExplosion(Math.max(0.08, 1 - d / 140));
    }
    if (window.BR.Building) {
      const pieces = window.BR.Building.getPieces().slice();
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i], dist = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (dist <= R) window.BR.Building.damagePiece(p, Math.round(CFG.GRENADE.structureDamage * (1 - dist / (R * 1.2))), g.ownerId === 'player');
      }
    }
    if (window.BR.Player && window.BR.Player.isAlive()) {
      const d = pos.distanceTo(window.BR.Player.getPosition());
      if (d <= R) {
        const dmg = Math.round(CFG.GRENADE.damage * (1 - d / (R * 1.15)));
        if (dmg > 0) window.BR.Player.takeDamage(dmg, g.ownerName, 'Granat', pos, g.isLiveOwner);
      }
    }
    if (window.BR.Bots) {
      const bots = window.BR.Bots.getBots();
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        if (!b.alive) continue;
        const d = pos.distanceTo(b.pos);
        if (d <= R) {
          const dmg = Math.round(CFG.GRENADE.damage * (1 - d / (R * 1.15)));
          if (dmg > 0) {
            const killed = window.BR.Bots.damageBot(b, dmg, g.ownerId, g.ownerName, 'Granat');
            if (g.ownerId === 'player') window.BR.Player.registerHitDealt(dmg, false, killed, false);
          }
        }
      }
    }
    if (g.ownerId === 'player' && window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) {
      window.BR.Multiplayer.getRemotePlayers().forEach(rp => {
        if (!rp.alive) return;
        const d = pos.distanceTo(rp.pos);
        if (d <= R) {
          const dmg = Math.round(CFG.GRENADE.damage * (1 - d / (R * 1.15)));
          if (dmg > 0) { window.BR.Multiplayer.sendHit(rp.id, dmg, false, 'Granat'); window.BR.Player.registerHitDealt(dmg, false, false, true); }
        }
      });
    }
  }

  function gatherHitTargets(excludeOwnerId) {
    const targets = [];
    if (window.BR.World) targets.push(...window.BR.World.getSolidMeshes());
    if (window.BR.Building) targets.push(...window.BR.Building.getPieceMeshes());
    if (window.BR.Bots) {
      window.BR.Bots.getBots().forEach(b => { if (b.alive && b.id !== excludeOwnerId && b.model) targets.push(b.model.root); });
    }
    if (window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) {
      window.BR.Multiplayer.getRemotePlayers().forEach(r => { if (r.alive && r.id !== excludeOwnerId && r.model) targets.push(r.model.root); });
    }
    return targets;
  }

  return {
    init(threeScene) { scene = threeScene; this.clear(); },
    clear() {
      tracers.forEach(t => scene && scene.remove(t.line));
      grenades.forEach(g => scene && scene.remove(g.mesh));
      explosions.forEach(e => scene && scene.remove(e.mesh));
      tracers = []; grenades = []; explosions = []; radarBlips = [];
    },
    addTracer, addRadarBlip,
    getRadarBlips() { return radarBlips; },
    firePlayerWeapon(origin, muzzlePos, dir, weaponItem, isAds, isCrouching, opBonuses) {
      const def = CFG.WEAPONS[weaponItem.id];
      const rar = CFG.RARITIES[weaponItem.rarity || 'common'] || CFG.RARITIES.common;
      if (!def) return;
      const pellets = def.pellets || 1;
      let spread = isAds && def.adsSpread !== undefined ? def.adsSpread : (def.spread || 0);
      if (isCrouching) spread *= 0.65;
      if (isAds && opBonuses && opBonuses.adsSpreadMult) spread *= opBonuses.adsSpreadMult;
      const targets = gatherHitTargets('player');
      const dmgOpMult = (opBonuses && opBonuses.damageMult) || 1.0;
      const hsOpMult = (opBonuses && opBonuses.headshotBonus) || 1.0;
      const harvestMult = (opBonuses && opBonuses.harvestMult) || 1.0;
      if (def.type !== 'melee') addRadarBlip(muzzlePos.x, muzzlePos.z);
      const playerName = window.BR.Player.getDisplayName();

      for (let p = 0; p < pellets; p++) {
        const shotDir = dir.clone();
        if (spread > 0) {
          shotDir.x += (Math.random() - 0.5) * spread * 2;
          shotDir.y += (Math.random() - 0.5) * spread * 2;
          shotDir.z += (Math.random() - 0.5) * spread * 2;
          shotDir.normalize();
        }
        raycaster.set(origin, shotDir);
        raycaster.far = def.range;
        const hits = raycaster.intersectObjects(targets, true);
        let endPoint = origin.clone().addScaledVector(shotDir, def.range);
        if (hits.length > 0) {
          const hit = hits[0];
          endPoint = hit.point;
          const obj = hit.object;
          let botRef = null, remoteRef = null, cur = obj;
          while (cur) {
            if (cur.userData && cur.userData.bot) { botRef = cur.userData.bot; break; }
            if (cur.userData && cur.userData.remotePlayer) { remoteRef = cur.userData.remotePlayer; break; }
            cur = cur.parent;
          }
          if (botRef && botRef.alive) {
            const isHead = !!obj.userData.isHead;
            const dmg = Math.round(def.damage * rar.dmgMult * dmgOpMult * (isHead ? (def.headshotMult || 1.6) * hsOpMult : 1));
            const killed = window.BR.Bots.damageBot(botRef, dmg, 'player', playerName, def.short);
            window.BR.Player.registerHitDealt(dmg, isHead, killed, false);
            if (window.BR.World) window.BR.World.spawnParticles(hit.point, isHead ? 0xfacc15 : 0xef4444, 6, 6);
          } else if (remoteRef && remoteRef.alive) {
            const isHead = !!obj.userData.isHead;
            const dmg = Math.round(def.damage * rar.dmgMult * dmgOpMult * (isHead ? (def.headshotMult || 1.6) * hsOpMult : 1));
            if (window.BR.Multiplayer) window.BR.Multiplayer.sendHit(remoteRef.id, dmg, isHead, def.short);
            window.BR.Player.registerHitDealt(dmg, isHead, false, true);
            if (window.BR.World) window.BR.World.spawnParticles(hit.point, isHead ? 0xfacc15 : 0x38bdf8, 7, 6);
          } else if (obj.userData && obj.userData.buildPiece) {
            const stOpMult = (opBonuses && opBonuses.structureDmgMult) || 1.0;
            const bDmg = Math.round((def.type === 'melee' ? def.harvestDamage : def.damage * rar.dmgMult) * (def.structureMult || 1) * stOpMult);
            window.BR.Building.damagePiece(obj.userData.buildPiece, bDmg, true);
            if (def.type === 'melee') window.BR.Audio.playHarvest(obj.userData.buildPiece.matType);
          } else if (obj.userData && obj.userData.harvestable) {
            const hDmg = def.type === 'melee' ? def.harvestDamage : Math.round(def.damage * 0.55);
            const res = window.BR.World.damageHarvestable(obj.userData.harvestable, hDmg, def.type === 'melee' ? harvestMult : 0.4);
            if (res) { window.BR.Player.addMaterial(res.type, res.amount); window.BR.Audio.playHarvest(res.type); }
          } else {
            if (window.BR.World) window.BR.World.spawnParticles(hit.point, 0xd4d4d8, 3, 4);
          }
        }
        if (def.type !== 'melee') {
          const tCol = def.tracerColor || (rar.hex === 0xfacc15 ? 0xfde047 : 0xfef08a);
          addTracer(muzzlePos, endPoint, tCol);
          if (def.explosiveRadius && hits.length > 0) {
            const expMult = (opBonuses && opBonuses.explosiveMult) || 1.0;
            spawnExplosionVisual(endPoint, def.explosiveRadius * 0.65);
            if (window.BR.World) {
              window.BR.World.spawnParticles(endPoint, 0xfacc15, 10, 12);
              window.BR.World.spawnParticles(endPoint, 0x38bdf8, 10, 12);
              window.BR.World.spawnParticles(endPoint, 0xf43f5e, 10, 12);
            }
            if (window.BR.Audio) window.BR.Audio.playExplosion(0.65);
            if (window.BR.Bots) {
              window.BR.Bots.getBots().forEach(b => {
                if (!b.alive) return;
                const d = endPoint.distanceTo(b.pos);
                if (d <= def.explosiveRadius) {
                  const sDmg = Math.round(def.damage * 0.65 * expMult * (1 - d / (def.explosiveRadius * 1.15)));
                  if (sDmg > 0) {
                    const killed = window.BR.Bots.damageBot(b, sDmg, 'player', playerName, def.short);
                    window.BR.Player.registerHitDealt(sDmg, false, killed, false);
                  }
                }
              });
            }
          }
          if (p === 0 && window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) window.BR.Multiplayer.sendShot(muzzlePos, endPoint, def.id);
        }
      }
    },
    throwGrenade(origin, dir, ownerId, ownerName, isLiveOwner = false, broadcast = true) {
      if (!scene) return;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshLambertMaterial({ color: 0x3f6212 }));
      mesh.position.copy(origin);
      scene.add(mesh);
      const vel = dir.clone().multiplyScalar(CFG.GRENADE.throwSpeed);
      vel.y += 7.5;
      grenades.push({ mesh, pos: origin.clone(), vel, fuse: CFG.GRENADE.fuseTime, ownerId, ownerName, isLiveOwner });
      if (broadcast && ownerId === 'player' && window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) window.BR.Multiplayer.sendGrenade(origin, dir);
    },
    update(dt) {
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) { if (scene) scene.remove(tracers[i].line); tracers.splice(i, 1); }
      }
      for (let i = grenades.length - 1; i >= 0; i--) {
        const g = grenades[i];
        g.fuse -= dt; g.vel.y -= 24 * dt; g.pos.addScaledVector(g.vel, dt);
        const groundY = window.BR.World ? window.BR.World.getSurfaceHeight(g.pos.x, g.pos.z, g.pos.y) : 0;
        if (g.pos.y < groundY + 0.22) { g.pos.y = groundY + 0.22; g.vel.y = Math.abs(g.vel.y) * 0.42; g.vel.x *= 0.68; g.vel.z *= 0.68; }
        g.mesh.position.copy(g.pos); g.mesh.rotation.x += 8 * dt;
        if (g.fuse <= 0) { if (scene) scene.remove(g.mesh); detonateGrenade(g); grenades.splice(i, 1); }
      }
      for (let i = explosions.length - 1; i >= 0; i--) {
        const e = explosions[i]; e.life -= dt;
        if (e.life <= 0) { if (scene) scene.remove(e.mesh); explosions.splice(i, 1); continue; }
        const t = 1 - e.life / e.maxLife;
        e.mesh.scale.setScalar(1 + t * e.maxRadius);
        e.mesh.material.opacity = (1 - t) * 0.72;
      }
      for (let i = radarBlips.length - 1; i >= 0; i--) {
        radarBlips[i].life -= dt;
        if (radarBlips[i].life <= 0) radarBlips.splice(i, 1);
      }
    }
  };
})();
