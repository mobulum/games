// Gra8 - Strefa Zero 3D: Multiplayer Online z Prawdziwymi Graczami (WebRTC PeerJS + fallback BroadcastChannel)
window.BR = window.BR || {};

window.BR.Multiplayer = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null, remoteGroup = null;
  let transport = 'none', isHost = false, roomCode = '', myPeerId = '', peer = null;
  let connections = new Map(), bc = null, fillWithBots = true;
  let lobbyMembers = new Map(), remotePlayers = new Map();
  let onLobbyUpdate = null, onMatchStartFromHost = null, syncTimer = 0;

  function randomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return 'SZ-' + s;
  }

  function makeNameSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fillRect(8, 12, 240, 40);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.strokeRect(8, 12, 240, 40);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 22px Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌐 ' + text.slice(0, 14), 128, 32);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
    sp.scale.set(2.8, 0.7, 1); sp.position.set(0, 2.9, 0);
    return sp;
  }

  function getSelfInfo() {
    const p = window.BR.Progression.getProfile();
    return { id: myPeerId, name: p.username, rankName: window.BR.Progression.getRankForRP(p.rp).rank.name, operatorId: p.equippedOperator, camoId: p.equippedCamo, isHost };
  }

  function notifyLobby() {
    if (onLobbyUpdate) onLobbyUpdate({ connected: transport !== 'none', transport, roomCode, isHost, fillWithBots, members: Array.from(lobbyMembers.values()) });
  }

  function broadcastPacket(pkt, excludeId = null) {
    pkt.senderId = myPeerId;
    if (transport === 'peerjs') {
      connections.forEach((conn, id) => { if (id !== excludeId && conn && conn.open) { try { conn.send(pkt); } catch (e) {} } });
    }
    if (bc) { try { bc.postMessage(pkt); } catch (e) {} }
  }

  function ensureRemoteAvatar(member) {
    if (!scene || !remoteGroup || member.id === myPeerId) return null;
    let rp = remotePlayers.get(member.id);
    if (rp) return rp;
    const op = CFG.OPERATORS.find(o => o.id === member.operatorId) || CFG.OPERATORS[0];
    const camo = CFG.WEAPON_CAMOS.find(c => c.id === member.camoId) || CFG.WEAPON_CAMOS[0];
    const model = window.BR.World.createCharacterMesh(op, camo);
    const sprite = makeNameSprite(member.name || 'Gracz');
    model.root.add(sprite);
    rp = { id: member.id, name: member.name || 'Gracz', alive: true, pos: new THREE.Vector3(0, 95, 0), targetPos: new THREE.Vector3(0, 95, 0), yaw: 0, dropping: true, model, sprite };
    model.root.traverse(c => { if (c.isMesh) c.userData.remotePlayer = rp; });
    remoteGroup.add(model.root);
    remotePlayers.set(member.id, rp);
    return rp;
  }

  function handlePacket(pkt, fromConnId) {
    if (!pkt || pkt.senderId === myPeerId) return;
    if (isHost && pkt.relay !== false && transport === 'peerjs') broadcastPacket({ ...pkt, relay: false }, fromConnId);
    if (pkt.type === 'hello') {
      lobbyMembers.set(pkt.member.id, pkt.member);
      if (isHost) broadcastPacket({ type: 'roster', members: Array.from(lobbyMembers.values()), fillWithBots });
      notifyLobby();
    } else if (pkt.type === 'roster') {
      lobbyMembers.clear();
      (pkt.members || []).forEach(m => lobbyMembers.set(m.id, m));
      if (typeof pkt.fillWithBots === 'boolean') fillWithBots = pkt.fillWithBots;
      notifyLobby();
    } else if (pkt.type === 'leave') {
      lobbyMembers.delete(pkt.senderId);
      const rp = remotePlayers.get(pkt.senderId);
      if (rp && remoteGroup) remoteGroup.remove(rp.model.root);
      remotePlayers.delete(pkt.senderId);
      notifyLobby();
    } else if (pkt.type === 'start_match') {
      if (onMatchStartFromHost) onMatchStartFromHost({ seed: pkt.seed, difficulty: pkt.difficulty, fillWithBots: pkt.fillWithBots });
    } else if (pkt.type === 'state') {
      const mem = lobbyMembers.get(pkt.senderId) || { id: pkt.senderId, name: pkt.name, operatorId: pkt.op, camoId: pkt.camo };
      const rp = ensureRemoteAvatar(mem);
      if (rp) {
        rp.targetPos.set(pkt.x, pkt.y, pkt.z); rp.yaw = pkt.yaw; rp.alive = pkt.alive; rp.dropping = !!pkt.dropping;
        rp.model.root.visible = rp.alive; rp.model.paraGroup.visible = rp.dropping;
      }
    } else if (pkt.type === 'shot') {
      if (window.BR.Weapons) {
        window.BR.Weapons.addTracer(new THREE.Vector3(pkt.fx, pkt.fy, pkt.fz), new THREE.Vector3(pkt.tx, pkt.ty, pkt.tz), 0x38bdf8);
        window.BR.Weapons.addRadarBlip(pkt.fx, pkt.fz);
      }
      if (window.BR.Player && window.BR.Audio) {
        const d = window.BR.Player.getPosition().distanceTo(new THREE.Vector3(pkt.fx, pkt.fy, pkt.fz));
        if (d < 130) window.BR.Audio.playShot(pkt.weaponId || 'ar', Math.max(0.05, 1 - d / 130) * 0.55);
      }
    } else if (pkt.type === 'hit') {
      if (pkt.targetId === myPeerId && window.BR.Player && window.BR.Player.isAlive()) {
        const attacker = lobbyMembers.get(pkt.senderId);
        const aName = attacker ? attacker.name : 'Gracz Online';
        if (window.BR.Player.takeDamage(pkt.dmg, aName, pkt.weaponShort || 'AR-47', null, true)) {
          broadcastPacket({ type: 'eliminated', victimId: myPeerId, victimName: window.BR.Player.getDisplayName(), killerId: pkt.senderId, killerName: aName, weaponShort: pkt.weaponShort || 'AR-47' });
        }
      }
    } else if (pkt.type === 'eliminated') {
      const rp = remotePlayers.get(pkt.victimId);
      if (rp) { rp.alive = false; rp.model.root.visible = false; }
      if (pkt.killerId === myPeerId && window.BR.Player) window.BR.Player.registerLiveElimination();
      if (window.BR.UI) window.BR.UI.addKillFeed(pkt.killerName, pkt.victimName, pkt.weaponShort, pkt.killerId === myPeerId, true);
    } else if (pkt.type === 'build') { if (window.BR.Building) window.BR.Building.placePieceFromNetwork(pkt.data); }
    else if (pkt.type === 'build_dmg') { if (window.BR.Building) window.BR.Building.damagePieceById(pkt.pieceId, pkt.dmg); }
    else if (pkt.type === 'grenade') {
      if (window.BR.Weapons) {
        const mem = lobbyMembers.get(pkt.senderId);
        window.BR.Weapons.throwGrenade(new THREE.Vector3(pkt.ox, pkt.oy, pkt.oz), new THREE.Vector3(pkt.dx, pkt.dy, pkt.dz), pkt.senderId, mem ? mem.name : 'Gracz Online', true, false);
      }
    }
  }

  function setupBroadcastChannel(code) {
    if (bc) { try { bc.close(); } catch (e) {} bc = null; }
    if (typeof BroadcastChannel === 'undefined') return;
    bc = new BroadcastChannel('strefa_zero_room_' + code);
    bc.onmessage = (ev) => handlePacket(ev.data, 'bc');
  }

  function cleanupNetwork() {
    if (transport !== 'none') broadcastPacket({ type: 'leave' });
    connections.forEach(c => { try { c.close(); } catch (e) {} });
    connections.clear();
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    if (bc) { try { bc.close(); } catch (e) {} bc = null; }
    transport = 'none'; isHost = false; roomCode = ''; lobbyMembers.clear(); notifyLobby();
  }

  return {
    initScene(threeScene) {
      scene = threeScene;
      if (remoteGroup && scene) scene.remove(remoteGroup);
      remoteGroup = new THREE.Group(); scene.add(remoteGroup);
      remotePlayers.clear();
      lobbyMembers.forEach(m => { if (m.id !== myPeerId) ensureRemoteAvatar(m); });
    },
    clearAvatars() { if (remoteGroup && scene) scene.remove(remoteGroup); remoteGroup = null; remotePlayers.clear(); },
    setCallbacks(lobbyCb, startCb) { onLobbyUpdate = lobbyCb; onMatchStartFromHost = startCb; },
    setFillWithBots(val) {
      fillWithBots = !!val;
      if (isHost && transport !== 'none') broadcastPacket({ type: 'roster', members: Array.from(lobbyMembers.values()), fillWithBots });
      notifyLobby();
    },
    getFillWithBots() { return fillWithBots; },
    isConnected() { return transport !== 'none'; },
    isHost() { return isHost; },
    getRoomCode() { return roomCode; },
    getRemotePlayers() { return Array.from(remotePlayers.values()); },
    getAliveRemoteCount() { let c = 0; remotePlayers.forEach(rp => { if (rp.alive) c++; }); return c; },
    createRoom() {
      cleanupNetwork(); roomCode = randomCode(); isHost = true;
      myPeerId = 'sz3d_' + roomCode.replace('-', '') + '_host';
      lobbyMembers.set(myPeerId, getSelfInfo());
      setupBroadcastChannel(roomCode);
      if (typeof window.Peer !== 'undefined') {
        transport = 'peerjs';
        try {
          peer = new window.Peer(myPeerId);
          peer.on('open', () => notifyLobby());
          peer.on('connection', (conn) => {
            conn.on('open', () => { connections.set(conn.peer, conn); conn.send({ type: 'roster', members: Array.from(lobbyMembers.values()), fillWithBots, senderId: myPeerId }); });
            conn.on('data', (data) => handlePacket(data, conn.peer));
            conn.on('close', () => { connections.delete(conn.peer); lobbyMembers.delete(conn.peer); broadcastPacket({ type: 'leave', senderId: conn.peer }); notifyLobby(); });
          });
          peer.on('error', () => { transport = 'broadcast'; notifyLobby(); });
        } catch (e) { transport = 'broadcast'; }
      } else transport = 'broadcast';
      notifyLobby();
      return roomCode;
    },
    joinRoom(codeInput) {
      const clean = (codeInput || '').trim().toUpperCase();
      if (clean.length < 4) return { ok: false, msg: 'Wpisz poprawny kod pokoju (np. SZ-4829).' };
      const normalized = clean.startsWith('SZ-') ? clean : ('SZ-' + clean);
      cleanupNetwork(); roomCode = normalized; isHost = false;
      myPeerId = 'sz3d_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 999);
      lobbyMembers.set(myPeerId, getSelfInfo());
      setupBroadcastChannel(roomCode);
      setTimeout(() => { if (bc) bc.postMessage({ type: 'hello', member: getSelfInfo(), senderId: myPeerId }); }, 80);
      if (typeof window.Peer !== 'undefined') {
        transport = 'peerjs';
        const hostId = 'sz3d_' + roomCode.replace('-', '') + '_host';
        try {
          peer = new window.Peer(myPeerId);
          peer.on('open', () => {
            const conn = peer.connect(hostId, { reliable: true });
            conn.on('open', () => { connections.set(hostId, conn); conn.send({ type: 'hello', member: getSelfInfo(), senderId: myPeerId }); notifyLobby(); });
            conn.on('data', (data) => handlePacket(data, hostId));
            conn.on('error', () => { transport = 'broadcast'; notifyLobby(); });
          });
          peer.on('error', () => { transport = 'broadcast'; notifyLobby(); });
        } catch (e) { transport = 'broadcast'; }
      } else transport = 'broadcast';
      notifyLobby();
      return { ok: true, code: roomCode };
    },
    leaveRoom() { cleanupNetwork(); },
    hostStartMatch(seed, difficulty) { if (isHost) broadcastPacket({ type: 'start_match', seed, difficulty, fillWithBots }); },
    sendPlayerState(pos, yaw, alive, dropping) {
      const p = window.BR.Progression.getProfile();
      broadcastPacket({ type: 'state', x: Math.round(pos.x * 100) / 100, y: Math.round(pos.y * 100) / 100, z: Math.round(pos.z * 100) / 100, yaw: Math.round(yaw * 100) / 100, alive, dropping, name: p.username, op: p.equippedOperator, camo: p.equippedCamo });
    },
    sendShot(from, to, weaponId) { broadcastPacket({ type: 'shot', fx: from.x, fy: from.y, fz: from.z, tx: to.x, ty: to.y, tz: to.z, weaponId }); },
    sendHit(targetId, dmg, isHead, weaponShort) { broadcastPacket({ type: 'hit', targetId, dmg, isHead, weaponShort }); },
    sendBuild(data) { broadcastPacket({ type: 'build', data }); },
    sendBuildDamage(pieceId, dmg) { broadcastPacket({ type: 'build_dmg', pieceId, dmg }); },
    sendGrenade(origin, dir) { broadcastPacket({ type: 'grenade', ox: origin.x, oy: origin.y, oz: origin.z, dx: dir.x, dy: dir.y, dz: dir.z }); },
    update(dt) {
      remotePlayers.forEach(rp => {
        if (!rp.alive) return;
        rp.pos.lerp(rp.targetPos, Math.min(1, dt * 14));
        rp.model.root.position.copy(rp.pos);
        rp.model.root.rotation.y = rp.yaw + Math.PI;
      });
      if (transport !== 'none' && window.BR.Player && window.BR.Main && window.BR.Main.isRunning()) {
        syncTimer += dt;
        if (syncTimer >= 0.055) {
          syncTimer = 0;
          const pl = window.BR.Player;
          this.sendPlayerState(pl.getPosition(), pl.getYaw(), pl.isAlive(), pl.isParachuting());
        }
      }
    }
  };
})();
