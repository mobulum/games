// Gra8 - Strefa Zero 3D: Boty AI (skok ze spadochronem, walka, budowanie osłon, poziomy trudności)
window.BR = window.BR || {};

window.BR.Bots = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null, botsGroup = null, bots = [];
  let difficulty = CFG.DIFFICULTIES.rekrut;
  const raycaster = new THREE.Raycaster();
  const BOT_WEAPON_POOL = ['ar', 'shotgun', 'smg', 'sniper'];

  function createBot(index, name) {
    const op = CFG.OPERATORS[index % CFG.OPERATORS.length];
    const camo = CFG.WEAPON_CAMOS[index % CFG.WEAPON_CAMOS.length];
    const model = window.BR.World.createCharacterMesh(op, camo);
    const targetPoi = index < 15 ? CFG.POIS[index % CFG.POIS.length] : null;
    const ang = Math.random() * Math.PI * 2;
    const dist = 25 + Math.random() * (CFG.ISLAND_RADIUS - 55);
    const landX = targetPoi ? targetPoi.x + (Math.random() - 0.5) * 42 : Math.cos(ang) * dist;
    const landZ = targetPoi ? targetPoi.z + (Math.random() - 0.5) * 42 : Math.sin(ang) * dist;

    const bot = {
      id: 'bot_' + index, name, alive: true, dropping: true,
      pos: new THREE.Vector3(landX + (Math.random() - 0.5) * 26, 72 + Math.random() * 48, landZ + (Math.random() - 0.5) * 26),
      targetLand: new THREE.Vector3(landX, 0, landZ),
      yaw: Math.random() * Math.PI * 2, hp: 100, shield: Math.random() < 0.35 ? 40 : 0,
      weaponId: BOT_WEAPON_POOL[index % BOT_WEAPON_POOL.length],
      rarity: Math.random() < 0.25 ? 'rare' : (Math.random() < 0.55 ? 'uncommon' : 'common'),
      wood: 60 + Math.floor(Math.random() * 50), medkits: 1,
      fireCooldown: 0.5 + Math.random() * 0.6, buildCooldown: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1, strafeTimer: 1.5 + Math.random() * 2,
      roamTarget: new THREE.Vector3(landX, 0, landZ), roamTimer: 2 + Math.random() * 4,
      animPhase: Math.random() * 6, kills: 0, model
    };
    model.root.position.copy(bot.pos);
    model.paraGroup.visible = true;
    model.root.traverse(c => { if (c.isMesh) c.userData.bot = bot; });
    botsGroup.add(model.root);
    return bot;
  }

  function pickRoamPoint(bot) {
    const storm = window.BR.Storm.getState();
    const ang = Math.random() * Math.PI * 2;
    if (storm) {
      const r = Math.random() * Math.max(12, storm.nextRadius * 0.85);
      bot.roamTarget.set(storm.nextX + Math.cos(ang) * r, 0, storm.nextZ + Math.sin(ang) * r);
    } else {
      const r = Math.random() * 140;
      bot.roamTarget.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    }
  }

  function botTryBuildCover(bot, threatPos) {
    if (bot.wood < CFG.BUILD_COST || bot.buildCooldown > 0 || Math.random() > difficulty.buildChance) return;
    const faceYaw = Math.atan2(-(threatPos.x - bot.pos.x), -(threatPos.z - bot.pos.z));
    if (window.BR.Building.placePiece(bot.pos, faceYaw, 'wall', 'wood', 0, bot.id, 1.0, false)) {
      bot.wood -= CFG.BUILD_COST;
      bot.buildCooldown = 3.2;
    }
  }

  function botShootAt(bot, targetPos, isPlayerTarget, targetBot) {
    const wDef = CFG.WEAPONS[bot.weaponId] || CFG.WEAPONS.ar;
    const rar = CFG.RARITIES[bot.rarity] || CFG.RARITIES.common;
    const origin = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.5, bot.pos.z);
    const dir = new THREE.Vector3(targetPos.x, targetPos.y + 1.25, targetPos.z).sub(origin).normalize();
    const sp = difficulty.aimSpread;
    dir.x += (Math.random() - 0.5) * sp * 2;
    dir.y += (Math.random() - 0.5) * sp * 1.4;
    dir.z += (Math.random() - 0.5) * sp * 2;
    dir.normalize();
    const distToTarget = origin.distanceTo(targetPos);
    const endPoint = origin.clone().addScaledVector(dir, Math.min(wDef.range, distToTarget + 8));

    const blockMeshes = window.BR.Building ? window.BR.Building.getPieceMeshes() : [];
    raycaster.set(origin, dir);
    raycaster.far = distToTarget;
    const wallHits = blockMeshes.length ? raycaster.intersectObjects(blockMeshes, false) : [];
    if (wallHits.length > 0) {
      const wh = wallHits[0];
      window.BR.Weapons.addTracer(origin, wh.point, 0xfb923c);
      if (wh.object.userData && wh.object.userData.buildPiece) window.BR.Building.damagePiece(wh.object.userData.buildPiece, Math.round(wDef.damage * 1.15), false);
      return;
    }
    window.BR.Weapons.addTracer(origin, endPoint, 0xfb923c);
    window.BR.Weapons.addRadarBlip(origin.x, origin.z);
    if (window.BR.Player && window.BR.Audio) {
      const dPlayer = origin.distanceTo(window.BR.Player.getPosition());
      if (dPlayer < 120) window.BR.Audio.playShot(bot.weaponId, Math.max(0.05, 1 - dPlayer / 120) * 0.45);
    }
    const trueDir = new THREE.Vector3(targetPos.x - origin.x, (targetPos.y + 1.2) - origin.y, targetPos.z - origin.z).normalize();
    if (dir.dot(trueDir) >= Math.max(0.96, 1 - (0.85 / Math.max(6, distToTarget)))) {
      const dmg = Math.max(6, Math.round(wDef.damage * rar.dmgMult * 0.72));
      if (isPlayerTarget && window.BR.Player && window.BR.Player.isAlive()) window.BR.Player.takeDamage(dmg, bot.name, wDef.short, origin, false);
      else if (targetBot && targetBot.alive) this.damageBot(targetBot, dmg, bot.id, bot.name, wDef.short);
    }
  }

  return {
    init(threeScene, count = 29, diffId = 'rekrut') {
      scene = threeScene; difficulty = CFG.DIFFICULTIES[diffId] || CFG.DIFFICULTIES.rekrut;
      this.clear(); botsGroup = new THREE.Group(); scene.add(botsGroup);
      const names = CFG.BOT_NAMES.slice().sort(() => Math.random() - 0.5);
      for (let i = 0; i < count; i++) bots.push(createBot(i, names[i % names.length] + (i >= names.length ? '_' + i : '')));
    },
    clear() { if (botsGroup && scene) scene.remove(botsGroup); botsGroup = null; bots = []; },
    getBots() { return bots; },
    getAliveCount() { let c = 0; for (let i = 0; i < bots.length; i++) if (bots[i].alive) c++; return c; },
    damageBot(bot, dmg, attackerId, attackerName, weaponShort) {
      if (!bot || !bot.alive) return false;
      let rem = dmg;
      if (bot.shield > 0) { const ab = Math.min(bot.shield, rem); bot.shield -= ab; rem -= ab; }
      bot.hp -= rem;
      if (bot.alive && !bot.dropping && attackerId === 'player' && window.BR.Player) botTryBuildCover(bot, window.BR.Player.getPosition());
      if (bot.hp <= 0) {
        bot.alive = false;
        if (botsGroup && bot.model) botsGroup.remove(bot.model.root);
        if (window.BR.Loot) window.BR.Loot.dropBotLoot(bot.pos.x, bot.pos.y, bot.pos.z, bot.weaponId, bot.rarity);
        if (window.BR.UI) window.BR.UI.addKillFeed(attackerName || 'Strefa', bot.name, weaponShort || 'Burza', attackerId === 'player', false);
        return true;
      }
      return false;
    },
    update(dt) {
      const player = window.BR.Player;
      const playerPos = player ? player.getPosition() : null;
      const playerAlive = player && player.isAlive() && !player.isAirborne();
      const storm = window.BR.Storm, stormState = storm ? storm.getState() : null;
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i]; if (!b.alive) continue;
        b.fireCooldown = Math.max(0, b.fireCooldown - dt);
        b.buildCooldown = Math.max(0, b.buildCooldown - dt);
        if (b.dropping) {
          const dx = b.targetLand.x - b.pos.x, dz = b.targetLand.z - b.pos.z, dist = Math.hypot(dx, dz);
          if (dist > 1) { b.pos.x += (dx / dist) * 14 * dt; b.pos.z += (dz / dist) * 14 * dt; b.yaw = Math.atan2(-dx, -dz); }
          b.pos.y -= 17 * dt;
          const gY = window.BR.World.getSurfaceHeight(b.pos.x, b.pos.z, b.pos.y);
          if (b.pos.y <= gY) { b.pos.y = gY; b.dropping = false; b.model.paraGroup.visible = false; pickRoamPoint(b); }
          b.model.root.position.copy(b.pos); b.model.root.rotation.y = b.yaw + Math.PI; continue;
        }
        if (storm && storm.isOutside(b.pos.x, b.pos.z)) {
          b.hp -= (stormState ? stormState.dps : 4) * dt;
          if (b.hp <= 0) { this.damageBot(b, 999, 'storm', 'Burza', '⚡'); continue; }
        }
        if (b.hp < 45 && b.medkits > 0) { b.hp = Math.min(100, b.hp + 50); b.medkits--; }
        let targetPos = null, isPlayerTarget = false, targetBot = null, bestDist = 68;
        if (playerAlive && playerPos) { const dp = b.pos.distanceTo(playerPos); if (dp < bestDist) { bestDist = dp; targetPos = playerPos; isPlayerTarget = true; } }
        for (let j = 0; j < bots.length; j++) {
          if (i === j || !bots[j].alive || bots[j].dropping) continue;
          const db = b.pos.distanceTo(bots[j].pos);
          if (db < bestDist) { bestDist = db; targetPos = bots[j].pos; isPlayerTarget = false; targetBot = bots[j]; }
        }
        let moveX = 0, moveZ = 0;
        const speed = 7.2 * difficulty.botSpeedMult;
        if (storm && stormState && Math.hypot(b.pos.x - stormState.nextX, b.pos.z - stormState.nextZ) > stormState.nextRadius * 0.92) {
          const dx = stormState.nextX - b.pos.x, dz = stormState.nextZ - b.pos.z, d = Math.hypot(dx, dz) || 1;
          moveX = (dx / d) * speed; moveZ = (dz / d) * speed; b.yaw = Math.atan2(-dx, -dz);
        } else if (targetPos) {
          const dx = targetPos.x - b.pos.x, dz = targetPos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
          b.yaw = Math.atan2(-dx, -dz);
          b.strafeTimer -= dt; if (b.strafeTimer <= 0) { b.strafeDir *= -1; b.strafeTimer = 1.1 + Math.random() * 1.8; }
          const fwd = d > 26 ? 0.7 : (d < 10 ? -0.5 : 0);
          moveX = ((dx / d) * fwd + (-dz / d) * b.strafeDir * 0.75) * speed;
          moveZ = ((dz / d) * fwd + (dx / d) * b.strafeDir * 0.75) * speed;
          if (b.fireCooldown <= 0 && d < 62) {
            const wDef = CFG.WEAPONS[b.weaponId] || CFG.WEAPONS.ar;
            botShootAt.call(this, b, targetPos, isPlayerTarget, targetBot);
            b.fireCooldown = (1 / (wDef.fireRate * 0.45 * difficulty.fireRateMult)) + difficulty.reactionTime * Math.random();
          }
        } else {
          b.roamTimer -= dt;
          const dx = b.roamTarget.x - b.pos.x, dz = b.roamTarget.z - b.pos.z, d = Math.hypot(dx, dz);
          if (d < 4 || b.roamTimer <= 0) { pickRoamPoint(b); b.roamTimer = 5 + Math.random() * 6; }
          else { moveX = (dx / d) * speed * 0.85; moveZ = (dz / d) * speed * 0.85; b.yaw = Math.atan2(-dx, -dz); }
        }
        const resolved = window.BR.World.resolveHorizontalCollision(b.pos.x + moveX * dt, b.pos.y, b.pos.z + moveZ * dt, 0.55);
        b.pos.x = resolved.x; b.pos.z = resolved.z;
        b.pos.y = window.BR.World.getSurfaceHeight(b.pos.x, b.pos.z, b.pos.y);
        const moving = Math.hypot(moveX, moveZ) > 0.5;
        if (moving) b.animPhase += dt * 9;
        const swing = moving ? Math.sin(b.animPhase) * 0.55 : 0;
        b.model.leftLeg.rotation.x = swing; b.model.rightLeg.rotation.x = -swing;
        b.model.root.position.copy(b.pos); b.model.root.rotation.y = b.yaw + Math.PI;
      }
    }
  };
})();
