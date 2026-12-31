// Gra8 - Strefa Zero 3D: Główny silnik Three.js i zarządzanie cyklem meczu
window.BR = window.BR || {};

window.BR.Main = (function () {
  const CFG = window.BR.CONFIG;
  let renderer = null, scene = null, camera = null;
  let running = false, paused = false, matchEnded = false;
  let currentMode = 'ranked_bots', currentDifficulty = 'rekrut';
  let lobbyAngle = 0, lastTime = 0;

  function initThree() {
    const container = document.getElementById('game-canvas-container');
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6ec3f4);
    scene.fog = new THREE.FogExp2(0x8fd3f4, 0.0028);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 650);
    scene.add(camera);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x3f5e3b, 0.82));
    const sun = new THREE.DirectionalLight(0xfffbeb, 0.92);
    sun.position.set(110, 180, 75);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 480;
    sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
    sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
    scene.add(sun);

    window.addEventListener('resize', () => {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.BR.World.init(scene, 1337);
  }

  function getTotalAlive() {
    const pAlive = (window.BR.Player && window.BR.Player.isAlive()) ? 1 : 0;
    const bAlive = window.BR.Bots ? window.BR.Bots.getAliveCount() : 0;
    const rAlive = (window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) ? window.BR.Multiplayer.getAliveRemoteCount() : 0;
    return pAlive + bAlive + rAlive;
  }

  function finishMatch(placement) {
    if (matchEnded) return;
    matchEnded = true; running = false; paused = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    const pState = window.BR.Player.getState();
    const st = pState ? pState.matchStats : { botKills: 0, liveKills: 0, damage: 0, built: 0, chests: 0, harvested: 0, survivalTime: 0 };
    const summary = window.BR.Progression.applyMatchResult({
      placement, gameMode: currentMode, difficulty: currentDifficulty,
      botKills: st.botKills, liveKills: st.liveKills, damage: st.damage,
      built: st.built, chests: st.chests, harvested: st.harvested, survivalTime: st.survivalTime
    });
    if (placement === 1) window.BR.Audio.playVictory();
    else if (summary.promoted) window.BR.Audio.playRankUp();
    window.BR.UI.showEndDialog(summary, st);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    if (!running) {
      lobbyAngle += dt * 0.08;
      window.BR.World.update(dt);
      camera.position.set(Math.cos(lobbyAngle) * 135, 46, Math.sin(lobbyAngle) * 135);
      camera.lookAt(0, 6, 0);
      renderer.render(scene, camera);
      return;
    }
    if (!paused) {
      window.BR.World.update(dt);
      window.BR.Storm.update(dt);
      window.BR.Loot.update(dt);
      window.BR.Weapons.update(dt);
      window.BR.Player.update(dt);
      window.BR.Bots.update(dt);
      window.BR.Multiplayer.update(dt);
      const alive = getTotalAlive();
      window.BR.UI.updateHUD(alive);
      if (!matchEnded && window.BR.Player.isAlive() && alive <= 1) finishMatch(1);
    }
    renderer.render(scene, camera);
  }

  return {
    boot() {
      initThree();
      const session = window.BR.Auth.init();
      if (session) window.BR.Progression.loadFromProfile(window.BR.Auth.loadActiveProfile());
      window.BR.Multiplayer.setCallbacks(
        (mpState) => window.BR.UI.renderOnlineLobby(mpState),
        (cfg) => this.startMatch({ gameMode: 'online_pvp', difficulty: cfg.difficulty || 'weteran', seed: cfg.seed, fillWithBots: cfg.fillWithBots })
      );
      window.BR.UI.init();
      if (session) window.BR.UI.openLobbyDialog();
      else window.BR.UI.openAuthDialog();
      lastTime = performance.now();
      requestAnimationFrame(loop);
    },
    startMatch(opts = {}) {
      const profile = window.BR.Progression.getProfile();
      currentMode = opts.gameMode || profile.settings.gameMode || 'ranked_bots';
      currentDifficulty = opts.difficulty || profile.settings.difficulty || 'rekrut';
      const seed = opts.seed || Math.floor(1000 + Math.random() * 90000);
      profile.settings.gameMode = currentMode;
      profile.settings.difficulty = currentDifficulty;
      window.BR.Progression.save();
      if (currentMode === 'online_pvp' && window.BR.Multiplayer.isConnected() && window.BR.Multiplayer.isHost() && !opts.seed) {
        window.BR.Multiplayer.hostStartMatch(seed, currentDifficulty);
      }
      window.BR.World.init(scene, seed);
      window.BR.Building.init(scene);
      window.BR.Storm.init(scene);
      window.BR.Weapons.init(scene);
      window.BR.Loot.init(scene);
      window.BR.Player.init(scene, camera, seed);
      let botCount = CFG.TOTAL_COMBATANTS - 1;
      if (currentMode === 'online_pvp') {
        window.BR.Multiplayer.initScene(scene);
        const remotes = window.BR.Multiplayer.getRemotePlayers().length;
        const fill = (opts.fillWithBots !== undefined) ? opts.fillWithBots : window.BR.Multiplayer.getFillWithBots();
        botCount = fill ? Math.max(0, CFG.TOTAL_COMBATANTS - 1 - remotes) : 0;
        if (remotes === 0 && botCount === 0) botCount = 12;
      } else window.BR.Multiplayer.clearAvatars();
      window.BR.Bots.init(scene, botCount, currentDifficulty);
      running = true; paused = false; matchEnded = false;
      window.BR.UI.onMatchStarted(currentMode, currentDifficulty);
      window.BR.Audio.unlock();
      window.BR.Player.requestLock();
    },
    onPlayerEliminated() { finishMatch(Math.max(2, getTotalAlive() + 1)); },
    returnToLobby() {
      running = false; paused = false; matchEnded = false;
      if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
      window.BR.UI.openLobbyDialog();
    },
    setPaused(val) { paused = !!val; },
    isRunning() { return running; },
    getCurrentMode() { return currentMode; },
    getCurrentDifficulty() { return currentDifficulty; }
  };
})();

window.addEventListener('DOMContentLoaded', () => { window.BR.Main.boot(); });
