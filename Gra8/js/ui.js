// Gra8 - Strefa Zero 3D: Interfejs HUD, Minimapa, Lobby (5 zakładek), Logowanie i Modale <dialog>
window.BR = window.BR || {};

window.BR.UI = (function () {
  const CFG = window.BR.CONFIG;
  let fullMapOpen = false, bannerTimer = 0, hitmarkerTimer = 0, dmgFlashTimer = 0;
  let lbSort = 'rp', lbIncludeBots = false;
  let selectedMode = 'ranked_bots', selectedDiff = 'rekrut';
  let activePassTab = 'seasonal'; // 'seasonal' | 'newyear'
  let opFilter = 'all';           // 'all' | 'coins' | 'diamonds' | 'event'
  let mapBgCanvas = null;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function showDialog(dlg) {
    if (!dlg) return;
    if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } }
  }

  function closeDialog(dlg) {
    if (!dlg) return;
    if (dlg.open) { try { dlg.close(); } catch (e) { dlg.removeAttribute('open'); } }
  }

  function buildTerrainMinimapCache() {
    mapBgCanvas = document.createElement('canvas');
    mapBgCanvas.width = 200; mapBgCanvas.height = 200;
    const ctx = mapBgCanvas.getContext('2d');
    const img = ctx.createImageData(200, 200);
    for (let py = 0; py < 200; py++) {
      for (let px = 0; px < 200; px++) {
        const wx = ((px / 200) - 0.5) * CFG.MAP_SIZE;
        const wz = ((py / 200) - 0.5) * CFG.MAP_SIZE;
        const h = window.BR.World.getTerrainHeight(wx, wz);
        let r, g, b;
        if (h < CFG.WATER_LEVEL + 0.35) { r = 14; g = 107; b = 168; }
        else if (h < CFG.WATER_LEVEL + 1.0) { r = 202; g = 181; b = 133; }
        else if (h > 8.2) { r = 115; g = 122; b = 130; }
        else { r = 68; g = 118; b = 64; }
        const idx = (py * 200 + px) * 4;
        img.data[idx] = r; img.data[idx + 1] = g; img.data[idx + 2] = b; img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function renderMapCanvas(canvas, showLabels) {
    if (!canvas || !window.BR.World) return;
    if (!mapBgCanvas) buildTerrainMinimapCache();
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(mapBgCanvas, 0, 0, W, H);

    const toMap = (x, z) => ({ mx: ((x + CFG.HALF_MAP) / CFG.MAP_SIZE) * W, my: ((z + CFG.HALF_MAP) / CFG.MAP_SIZE) * H });
    const scaleR = (r) => (r / CFG.MAP_SIZE) * W;

    CFG.POIS.forEach(poi => {
      const p = toMap(poi.x, poi.z);
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath(); ctx.arc(p.mx, p.my, showLabels ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
      if (showLabels) { ctx.font = 'bold 11px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f8fafc'; ctx.fillText(poi.name, p.mx, p.my - 7); }
    });

    const storm = window.BR.Storm ? window.BR.Storm.getState() : null;
    if (storm) {
      const c = toMap(storm.currentX, storm.currentZ);
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = showLabels ? 2.5 : 2;
      ctx.beginPath(); ctx.arc(c.mx, c.my, Math.max(2, scaleR(storm.currentRadius)), 0, Math.PI * 2); ctx.stroke();
      const nc = toMap(storm.nextX, storm.nextZ);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(nc.mx, nc.my, Math.max(2, scaleR(storm.nextRadius)), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }

    if (window.BR.Loot) {
      window.BR.Loot.getSupplyDrops().forEach(sd => {
        if (sd.opened) return;
        const p = toMap(sd.x, sd.z); ctx.fillStyle = '#38bdf8'; ctx.fillRect(p.mx - 3.5, p.my - 3.5, 7, 7);
      });
    }
    if (window.BR.Weapons) {
      window.BR.Weapons.getRadarBlips().forEach(b => {
        const p = toMap(b.x, b.z); ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(1, b.life / 2)})`;
        ctx.beginPath(); ctx.arc(p.mx, p.my, showLabels ? 4.5 : 3, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (window.BR.Multiplayer && window.BR.Multiplayer.isConnected()) {
      window.BR.Multiplayer.getRemotePlayers().forEach(rp => {
        if (!rp.alive) return;
        const p = toMap(rp.pos.x, rp.pos.z); ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(p.mx, p.my, 3.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (window.BR.Player && window.BR.Player.isAlive()) {
      const pos = window.BR.Player.getPosition(), yaw = window.BR.Player.getYaw(), p = toMap(pos.x, pos.z);
      ctx.save(); ctx.translate(p.mx, p.my); ctx.rotate(-yaw); ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  function updateWalletAndHeader() {
    const p = window.BR.Progression.getProfile();
    const rInfo = window.BR.Progression.getRankForRP(p.rp);
    const bp = window.BR.Progression.getBattlePassLevel(p.xp);
    if ($('lobby-coins')) $('lobby-coins').textContent = `${p.coins} zł`;
    if ($('lobby-diamonds')) $('lobby-diamonds').textContent = `${p.diamonds} 💎`;
    if ($('lobby-username')) $('lobby-username').textContent = (p.equippedTitle ? `[${p.equippedTitle}] ` : '') + p.username;
    if ($('lobby-header-rank')) {
      $('lobby-header-rank').innerHTML = `${rInfo.rank.icon} ${rInfo.rank.name} (${rInfo.rp} RP)`;
      $('lobby-header-rank').style.borderColor = rInfo.rank.color;
    }
    const playRankCard = $('play-rank-summary');
    if (playRankCard) {
      const nextText = rInfo.nextRank ? `Do ${rInfo.nextRank.name}: ${rInfo.nextRank.minRP - rInfo.rp} RP` : 'Maksymalna Ranga — Mistrz!';
      playRankCard.innerHTML = `
        <div class="rank-pill" style="border-color:${rInfo.rank.color}">
          <span class="rank-ico">${rInfo.rank.icon}</span>
          <div>
            <div class="rank-name" style="color:${rInfo.rank.color}">${rInfo.rank.name}</div>
            <div class="rank-rp">${rInfo.rp} RP · ${nextText}</div>
          </div>
        </div>
        <div class="mini-progress"><div class="mini-progress-fill" style="width:${rInfo.progressPct}%;background:${rInfo.rank.color}"></div></div>
        <div class="bp-mini-line">
          <span>🎖️ Karnet Poz. ${bp.level}/${CFG.MAX_BP_TIER} ${p.newYearPass ? '<b class="ny-tag">NOWY ROK</b>' : (p.premiumPass ? '<b class="prem-tag">PREMIUM</b>' : '')}</span>
          <span>${bp.inLevelXP}/${bp.xpNeeded} XP</span>
        </div>`;
    }
    updateNewYearBanner();
  }

  function updateNewYearBanner() {
    const st = window.BR.Progression.getNewYearEventStatus();
    if ($('ny-countdown-title')) $('ny-countdown-title').textContent = st.headline;
    if ($('ny-countdown-clock')) $('ny-countdown-clock').textContent = st.clockText;
  }

  function renderPlayTab() {
    const p = window.BR.Progression.getProfile();
    const diff = CFG.DIFFICULTIES[selectedDiff] || CFG.DIFFICULTIES.rekrut;
    const podium = window.BR.Progression.getPodiumPreview(selectedDiff);

    document.querySelectorAll('.mode-card').forEach(el => el.classList.toggle('active', el.dataset.mode === selectedMode));
    document.querySelectorAll('.diff-btn').forEach(el => el.classList.toggle('active', el.dataset.diff === selectedDiff));

    const previewEl = $('diff-reward-preview');
    if (previewEl) {
      const isOnline = selectedMode === 'online_pvp', isCasual = selectedMode === 'casual';
      const rpFirst = isCasual ? '0 RP (Trening)' : (isOnline ? `+${podium.first.rpOnline} RP (Online 2×!)` : `+${podium.first.rpBots} RP`);
      previewEl.innerHTML = `
        <div class="preview-title"><strong>${diff.badge} ${diff.name}</strong> — <span>${diff.desc}</span></div>
        <div class="preview-mults">
          <span class="mult-chip gold">🪙 Monety: ${diff.goldMult.toFixed(1)}×${p.newYearPass ? ' (+40% NY)' : (p.premiumPass ? ' (+20% Prem)' : '')}</span>
          <span class="mult-chip rp">🏆 Ranking: ${isOnline ? '2.0× Online (+30 RP/gracz)' : (isCasual ? 'Wyłączony' : diff.rpMult.toFixed(2) + '×')}</span>
          <span class="mult-chip dia">💎 Diamenty: ${diff.diamondMult.toFixed(1)}×</span>
        </div>
        <div class="podium-strip">
          <span>🥇 #1: <b>${podium.first.coins} zł</b> + <b>${podium.first.diamonds} 💎</b> · ${rpFirst}</span>
          <span>🥈 #2: <b>${podium.second.coins} zł</b> + <b>${podium.second.diamonds} 💎</b></span>
          <span>🥉 #3: <b>${podium.third.coins} zł</b> + <b>${podium.third.diamonds} 💎</b></span>
        </div>`;
    }

    if ($('online-room-panel')) $('online-room-panel').classList.toggle('hidden', selectedMode !== 'online_pvp');

    const chList = $('play-challenges-list');
    if (chList) {
      chList.innerHTML = p.challenges.map(ch => {
        const def = CFG.CHALLENGE_POOL.find(x => x.id === ch.id);
        if (!def) return '';
        const pct = Math.min(100, Math.round((ch.progress / def.target) * 100));
        return `<div class="challenge-item"><div class="ch-head"><span>${escapeHtml(def.title)}</span><span class="ch-rew">+${def.xp} XP · ${def.coins} zł · ${def.diamonds} 💎</span></div><div class="ch-bar"><div style="width:${pct}%"></div></div><div class="ch-prog">${ch.progress} / ${def.target}</div></div>`;
      }).join('');
    }
  }

  function renderOnlineLobby(mpState) {
    const statusEl = $('online-status'), codeBox = $('online-room-code'), membersEl = $('online-members-list'), startBtn = $('btn-start-match'), fillCheck = $('online-fill-bots');
    if (!mpState || !mpState.connected) {
      if (statusEl) statusEl.textContent = 'Niepołączony — stwórz nowy pokój lub wpisz kod znajomego.';
      if (codeBox) codeBox.textContent = '---';
      if (membersEl) membersEl.innerHTML = '<div class="muted">Brak graczy w pokoju.</div>';
      if (startBtn) startBtn.disabled = false;
      return;
    }
    if (statusEl) statusEl.textContent = mpState.transport === 'peerjs'
      ? '🟢 Online P2P (WebRTC — działa między urządzeniami i kartami)'
      : '🟡 Tryb Lokalny (BroadcastChannel — działa między kartami przeglądarki)';
    if (codeBox) codeBox.textContent = mpState.roomCode;
    if (fillCheck) { fillCheck.checked = mpState.fillWithBots; fillCheck.disabled = !mpState.isHost; }
    if (membersEl) {
      membersEl.innerHTML = mpState.members.map(m => `<div class="member-pill"><span>🌐 <b>${escapeHtml(m.name)}</b> ${m.isHost ? '<em class="host-tag">HOST</em>' : ''}</span><span>${escapeHtml(m.rankName || 'Brąz 3')}</span></div>`).join('');
    }
    if (startBtn && selectedMode === 'online_pvp') {
      startBtn.disabled = !mpState.isHost;
      startBtn.textContent = mpState.isHost ? '🚀 ROZPOCZNIJ MECZ ONLINE (2× RP!)' : '⏳ Czekanie na start Hosta...';
    }
  }

  function renderRanksTab() {
    const p = window.BR.Progression.getProfile();
    const current = window.BR.Progression.getRankForRP(p.rp);
    const grid = $('ranks-ladder-grid');
    if (!grid) return;
    grid.innerHTML = CFG.RANKS.map((r, idx) => {
      const isCur = idx === current.index, reached = idx <= current.index, bonus = [];
      if (r.rewardGold) bonus.push(`${r.rewardGold} zł`);
      if (r.rewardDiamonds) bonus.push(`${r.rewardDiamonds} 💎`);
      if (r.unlockOperator) { const op = CFG.OPERATORS.find(o => o.id === r.unlockOperator); if (op) bonus.push(`Operator: ${op.name}`); }
      if (r.unlockTitle) bonus.push(`Tytuł [${r.unlockTitle}]`);
      return `<div class="rank-row ${isCur ? 'current' : ''} ${reached ? 'reached' : ''}" style="border-left-color:${r.color}"><div class="rr-left"><span class="rr-ico">${r.icon}</span><div><div class="rr-name" style="color:${r.color}">${r.name} ${isCur ? '<span class="you-badge">TWOJA RANGA</span>' : ''}</div><div class="rr-sub">Próg: <b>${r.minRP} RP</b> · Wpisowe: ${r.entryFee > 0 ? '-' + r.entryFee + ' RP' : 'Brak'}</div></div></div><div class="rr-right">${bonus.length ? `<span class="rr-reward">🎁 ${bonus.join(' + ')}</span>` : '<span class="muted">Ranga startowa</span>'}</div></div>`;
    }).join('');
  }

  function renderLeaderboardTab() {
    const tbody = $('leaderboard-body');
    if (!tbody) return;
    const rows = window.BR.Auth.getLeaderboard(lbSort, lbIncludeBots);
    document.querySelectorAll('.lb-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.sort === lbSort));
    if ($('lb-include-bots')) $('lb-include-bots').checked = lbIncludeBots;
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:18px;">Brak zapisanych kont w rankingu.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.slice(0, 30).map(row => {
      const rInfo = window.BR.Progression.getRankForRP(row.rp);
      const op = CFG.OPERATORS.find(o => o.id === row.operator) || CFG.OPERATORS[0];
      const posIcon = row.position === 1 ? '🥇' : row.position === 2 ? '🥈' : row.position === 3 ? '🥉' : `#${row.position}`;
      return `<tr class="${row.isCurrent ? 'lb-me' : ''}"><td class="lb-pos">${posIcon}</td><td><b>${escapeHtml(row.username)}</b>${row.title ? `<span class="lb-title">[${escapeHtml(row.title)}]</span>` : ''}${row.isLocal ? '<span class="lb-local-tag">KONTO</span>' : ''}</td><td style="color:${rInfo.rank.color};font-weight:700;">${rInfo.rank.icon} ${rInfo.rank.name}</td><td><b>${row.rp} RP</b></td><td>${row.wins}</td><td>${row.kills} <span class="muted">(${op.name})</span></td></tr>`;
    }).join('');
  }

  function renderOperatorsTab() {
    const p = window.BR.Progression.getProfile();
    document.querySelectorAll('.op-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.opfilter === opFilter));
    if ($('operators-grid')) {
      const filteredOps = CFG.OPERATORS.filter(op => {
        if (opFilter === 'coins') return op.currency === 'free' || op.currency === 'coins';
        if (opFilter === 'diamonds') return op.currency === 'diamonds';
        if (opFilter === 'event') return !!op.eventOnly || op.currency === 'event';
        return true;
      });
      $('operators-grid').innerHTML = filteredOps.map(op => {
        const owned = p.ownedOperators.includes(op.id), equipped = p.equippedOperator === op.id;
        const rar = CFG.RARITIES[op.rarity] || CFG.RARITIES.common;
        const swatch = `#${op.colors.armor.toString(16).padStart(6, '0')}`, accSwatch = `#${op.colors.accent.toString(16).padStart(6, '0')}`;
        let btnText = 'WYPOSAŻ', btnClass = 'btn-sec';
        if (equipped) { btnText = '✅ WYBRANY'; btnClass = 'btn-equipped'; }
        else if (!owned) {
          if (op.eventOnly || op.currency === 'event') { btnText = '🎆 TYLKO EVENT / KARNET 150 💎'; btnClass = 'btn-ny'; }
          else { btnText = op.currency === 'diamonds' ? `KUP ZA ${op.price} 💎` : `KUP ZA ${op.price} zł`; btnClass = op.currency === 'diamonds' ? 'btn-dia' : 'btn-gold'; }
        }
        return `<div class="op-card ${equipped ? 'equipped' : ''} ${op.eventOnly ? 'event-card' : ''}" style="border-color:${op.eventOnly ? '#f43f5e' : rar.color}"><div class="op-top"><div class="op-avatar" style="background:linear-gradient(135deg,${swatch},${accSwatch})">${op.eventOnly ? '🎆' : '🪖'}</div><div><div class="op-name">${op.name} <span class="rar-tag" style="color:${op.eventOnly ? '#fb7185' : rar.color}">${op.eventOnly ? 'LIMITOWANY EVENT' : rar.name}</span></div><div class="op-role">${op.role}</div></div></div><div class="op-passive">⚡ ${op.passive}</div><div class="op-hint">${owned ? 'Odblokowany' : op.unlockHint}</div><button type="button" class="btn ${btnClass} btn-op-action" data-op="${op.id}">${btnText}</button></div>`;
      }).join('');
    }
    if ($('event-weapons-grid')) {
      const evWpns = Object.values(CFG.WEAPONS).filter(w => w.eventOnly);
      $('event-weapons-grid').innerHTML = evWpns.map(w => {
        const owned = p.ownedEventWeapons && p.ownedEventWeapons.includes(w.id);
        const eq = p.equippedEventWeapon === w.id;
        const btnTxt = eq ? '✅ WYPOSAŻONA NA START' : (owned ? 'WYPOSAŻ NA START' : '🔒 TYLKO EVENT / KARNET NOWEGO ROKU (150 💎)');
        const btnCls = eq ? 'btn-equipped' : (owned ? 'btn-primary' : 'btn-ny');
        return `<div class="op-card event-card" style="border-color:#f43f5e"><div class="op-top"><div class="op-avatar" style="background:linear-gradient(135deg,#312e81,#f43f5e,#facc15)">${w.icon}</div><div><div class="op-name">${w.name}</div><div class="op-role">Obrażenia: <b>${w.damage}</b> · Magazynek: <b>${w.magSize}</b> · TYLKO W EVENCIE!</div></div></div><div class="op-passive">✨ ${w.desc}</div><div class="op-hint">Nie będzie do zdobycia po zakończeniu Eventu Nowego Roku!</div><button type="button" class="btn ${btnCls} btn-ev-wpn" data-evwpn="${w.id}">${btnTxt}</button></div>`;
      }).join('');
    }
    if ($('camos-grid')) {
      $('camos-grid').innerHTML = CFG.WEAPON_CAMOS.map(c => {
        const owned = p.ownedCamos.includes(c.id), eq = p.equippedCamo === c.id;
        const label = eq ? '✅ Aktywne' : (owned ? 'Wybierz' : (c.eventOnly ? '🎆 Nowy Rok' : (c.currency === 'diamonds' ? `${c.price} 💎` : `${c.price} zł`)));
        return `<button type="button" class="cosmetic-chip ${eq ? 'active' : ''}" data-camo="${c.id}"><span class="swatch" style="background:${c.css}"></span><span class="cname">${c.name}</span><span class="cprice">${label}</span></button>`;
      }).join('');
    }
    if ($('parachutes-grid')) {
      $('parachutes-grid').innerHTML = CFG.PARACHUTE_SKINS.map(s => {
        const owned = p.ownedParachutes.includes(s.id), eq = p.equippedParachute === s.id;
        const label = eq ? '✅ Aktywny' : (owned ? 'Wybierz' : (s.eventOnly ? '🎆 Nowy Rok' : (s.currency === 'diamonds' ? `${s.price} 💎` : `${s.price} zł`)));
        return `<button type="button" class="cosmetic-chip ${eq ? 'active' : ''}" data-para="${s.id}"><span class="swatch" style="background:${s.css}"></span><span class="cname">${s.name}</span><span class="cprice">${label}</span></button>`;
      }).join('');
    }
    if ($('titles-grid')) {
      $('titles-grid').innerHTML = p.ownedTitles.map(t => `<button type="button" class="title-chip ${p.equippedTitle === t ? 'active' : ''}" data-title="${escapeHtml(t)}">${t ? `[${escapeHtml(t)}]` : 'Brak tytułu'}</button>`).join('');
    }
  }

  function renderBattlePassTab() {
    const p = window.BR.Progression.getProfile();
    const bp = window.BR.Progression.getBattlePassLevel(p.xp);

    document.querySelectorAll('.bp-switch-btn').forEach(b => b.classList.toggle('active', b.dataset.pass === activePassTab));

    if (activePassTab === 'newyear') {
      if ($('bp-header-box')) {
        $('bp-header-box').className = 'bp-header-box ny-header';
        $('bp-header-box').innerHTML = `
          <div class="bp-top-row">
            <div>
              <h3>🎆 KARNET NOWEGO ROKU 2027 (Poz. ${bp.level} / ${CFG.MAX_BP_TIER})</h3>
              <p class="muted">XP: ${bp.inLevelXP} / ${bp.xpNeeded} · ${p.newYearPass ? '<b class="ny-tag">KARNET NOWEGO ROKU AKTYWNY (+50% XP, +40% zł, 5 wyzwań!)</b>' : '<b>JESZCZE LEPSZE NAGRODY!</b> 3 limitowane postacie (Fajerwerk, Aurora 2027, Chronos 2027), 2 limitowane bronie (Sylwester-X, FW-2027), 1800 zł i +170 💎 zwrotu — <b>NIE DO ZDOBYCIA PÓŹNIEJ!</b>'}</p>
            </div>
            <div class="bp-actions">
              ${p.newYearPass ? '<span class="ny-owned-badge">🎆 NOWY ROK AKTYWNY</span>' : `<button type="button" class="btn btn-ny" id="btn-buy-newyear">🎆 KUP KARNET NOWEGO ROKU (${CFG.NEW_YEAR_PASS_COST} 💎)</button>`}
              <button type="button" class="btn btn-gold" id="btn-claim-all">🎁 Odbierz dostępne</button>
            </div>
          </div>
          <div class="mini-progress"><div class="mini-progress-fill" style="width:${bp.pct}%;background:linear-gradient(90deg,#f43f5e,#facc15,#38bdf8)"></div></div>`;
      }
      if ($('bp-col-headers')) {
        $('bp-col-headers').className = 'bp-col-headers ny-cols';
        $('bp-col-headers').innerHTML = '<div>Poz.</div><div class="ny-col-title">🎆 EKSKLUZYWNE NAGRODY KARNETU NOWEGO ROKU (150 💎) — TYLKO W EVENCIE!</div>';
      }
      if ($('bp-tiers-list')) {
        $('bp-tiers-list').innerHTML = CFG.NEW_YEAR_PASS_TIERS.map(t => {
          const unlocked = t.tier <= bp.level;
          const claimed = p.claimedNewYear && p.claimedNewYear.includes(t.tier);
          let btn = '';
          if (claimed) btn = '<span class="bp-claimed">✅ Odebrano</span>';
          else if (!p.newYearPass) btn = `<span class="bp-locked">🔒 Karnet Nowego Roku (${CFG.NEW_YEAR_PASS_COST} 💎)</span>`;
          else if (unlocked) btn = `<button type="button" class="btn btn-mini btn-claim-tier" data-tier="${t.tier}" data-track="newyear">ODBIERZ</button>`;
          else btn = `<span class="bp-locked">Poz. ${t.tier}</span>`;
          const isHighlight = t.reward.type === 'operator' || t.reward.type === 'weapon';
          return `<div class="bp-tier-row ny-cols ${unlocked ? 'unlocked' : ''}"><div class="bp-num">${t.tier}</div><div class="bp-cell newyear ${isHighlight ? 'mega' : ''} ${unlocked && p.newYearPass && !claimed ? 'ready' : ''} ${claimed ? 'done' : ''}"><span class="bp-ico">${t.reward.icon}</span><div class="bp-label">${t.reward.label}</div>${btn}</div></div>`;
        }).join('');
      }
      return;
    }

    if ($('bp-header-box')) {
      $('bp-header-box').className = 'bp-header-box';
      $('bp-header-box').innerHTML = `
        <div class="bp-top-row">
          <div>
            <h3>🎖️ Karnet Sezonowy — Strefa Zero (Poz. ${bp.level} / ${CFG.MAX_BP_TIER})</h3>
            <p class="muted">XP: ${bp.inLevelXP} / ${bp.xpNeeded} do kolejnego poziomu · ${p.premiumPass ? '<b class="prem-tag">KARNET PREMIUM AKTYWNY (+25% XP, +20% zł, 4 wyzwania!)</b>' : 'W Karnecie Premium (100 💎) nagroda na KAŻDYM poziomie + 3 elitarnych Operatorów + 65 💎 zwrotu!'}</p>
          </div>
          <div class="bp-actions">
            ${p.premiumPass ? '<span class="prem-owned-badge">👑 PREMIUM AKTYWNY</span>' : `<button type="button" class="btn btn-dia" id="btn-buy-premium">👑 KUP KARNET PREMIUM (${CFG.PREMIUM_PASS_COST} 💎)</button>`}
            <button type="button" class="btn btn-gold" id="btn-claim-all">🎁 Odbierz dostępne</button>
          </div>
        </div>
        <div class="mini-progress"><div class="mini-progress-fill" style="width:${bp.pct}%;background:linear-gradient(90deg,#f59e0b,#c084fc)"></div></div>`;
    }
    if ($('bp-col-headers')) {
      $('bp-col-headers').className = 'bp-col-headers';
      $('bp-col-headers').innerHTML = `<div>Poz.</div><div>Ścieżka Darmowa</div><div class="prem-col-title">👑 KARNET PREMIUM (${CFG.PREMIUM_PASS_COST} 💎) — Lepsze nagrody!</div>`;
    }
    if ($('bp-tiers-list')) {
      $('bp-tiers-list').innerHTML = CFG.BATTLE_PASS_TIERS.map(t => {
        const unlocked = t.tier <= bp.level;
        const renderCell = (rew, track, claimed, lockedByPass) => {
          if (!rew) return '<div class="bp-cell empty">—</div>';
          let btn = '';
          if (claimed) btn = '<span class="bp-claimed">✅ Odebrano</span>';
          else if (lockedByPass) btn = `<span class="bp-locked">🔒 Premium (${CFG.PREMIUM_PASS_COST} 💎)</span>`;
          else if (unlocked) btn = `<button type="button" class="btn btn-mini btn-claim-tier" data-tier="${t.tier}" data-track="${track}">ODBIERZ</button>`;
          else btn = `<span class="bp-locked">Poz. ${t.tier}</span>`;
          return `<div class="bp-cell ${track} ${unlocked && !lockedByPass && !claimed ? 'ready' : ''} ${claimed ? 'done' : ''}"><span class="bp-ico">${rew.icon}</span><div class="bp-label">${rew.label}</div>${btn}</div>`;
        };
        return `<div class="bp-tier-row ${unlocked ? 'unlocked' : ''}"><div class="bp-num">${t.tier}</div>${renderCell(t.free, 'free', p.claimedFree.includes(t.tier), false)}${renderCell(t.premium, 'premium', p.claimedPremium.includes(t.tier), !p.premiumPass)}</div>`;
      }).join('');
    }
  }

  function refreshAllLobby() {
    updateWalletAndHeader(); renderPlayTab(); renderRanksTab(); renderLeaderboardTab(); renderOperatorsTab(); renderBattlePassTab();
  }

  function switchLobbyTab(tabId) {
    document.querySelectorAll('.lobby-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.lobby-tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== 'tab-' + tabId));
    refreshAllLobby();
  }

  function showLobbyToast(msg, isError = false) {
    const el = $('lobby-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'lobby-toast ' + (isError ? 'err' : 'ok');
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = '0'; }, 3200);
  }

  function renderAuthRecent() {
    const box = $('auth-recent-list');
    if (!box) return;
    const recent = window.BR.Auth.getRecentUsernames();
    if (!recent.length) {
      box.innerHTML = '<span class="muted">Brak zapisanych kont — utwórz pierwsze konto lub wejdź jako Gość!</span>';
      return;
    }
    box.innerHTML = recent.map(r => {
      const rank = window.BR.Progression.getRankForRP(r.rp).rank;
      return `<button type="button" class="recent-acc-btn" data-user="${escapeHtml(r.username)}">👤 ${escapeHtml(r.username)} <small>(${rank.icon} ${r.rp} RP)</small></button>`;
    }).join('');
  }

  function bindUIEvents() {
    const authErr = $('auth-error');
    document.querySelectorAll('.auth-switch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.authMode;
        document.querySelectorAll('.auth-switch-btn').forEach(b => b.classList.toggle('active', b === btn));
        $('auth-login-form').classList.toggle('hidden', mode !== 'login');
        $('auth-register-form').classList.toggle('hidden', mode !== 'register');
        if (authErr) authErr.textContent = '';
      });
    });

    if ($('auth-login-form')) {
      $('auth-login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await window.BR.Auth.login($('login-username').value, $('login-password').value);
        if (!res.ok) { if (authErr) authErr.textContent = res.error; return; }
        window.BR.Audio.playClick();
        closeDialog($('auth-dialog'));
        window.BR.UI.openLobbyDialog();
      });
    }

    if ($('auth-register-form')) {
      $('auth-register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await window.BR.Auth.register($('reg-username').value, $('reg-password').value);
        if (!res.ok) { if (authErr) authErr.textContent = res.error; return; }
        window.BR.Audio.playRankUp();
        closeDialog($('auth-dialog'));
        window.BR.UI.openLobbyDialog();
        showLobbyToast(`Witaj ${res.username}! Startujesz z rangą Brąz 3 (100 RP) + 40 zł + 10 💎!`);
      });
    }

    if ($('btn-play-guest')) {
      $('btn-play-guest').addEventListener('click', () => {
        window.BR.Auth.loginAsGuest($('login-username') ? $('login-username').value : '');
        window.BR.Audio.playClick();
        closeDialog($('auth-dialog'));
        window.BR.UI.openLobbyDialog();
      });
    }

    if ($('btn-clear-accounts')) {
      $('btn-clear-accounts').addEventListener('click', () => {
        window.BR.Auth.clearAllAccounts();
        renderAuthRecent();
        if (authErr) { authErr.style.color = '#4ade80'; authErr.textContent = 'Usunięto wszystkie zapisane konta.'; }
      });
    }

    if ($('auth-recent-list')) {
      $('auth-recent-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.recent-acc-btn');
        if (!btn) return;
        if ($('login-username')) $('login-username').value = btn.dataset.user;
        if ($('login-password')) $('login-password').focus();
      });
    }

    document.querySelectorAll('.lobby-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => { window.BR.Audio.playClick(); switchLobbyTab(btn.dataset.tab); });
    });

    if ($('btn-logout')) {
      $('btn-logout').addEventListener('click', () => {
        window.BR.Multiplayer.leaveRoom();
        window.BR.Auth.logout();
        closeDialog($('start-dialog'));
        window.BR.UI.openAuthDialog();
      });
    }

    document.querySelectorAll('.mode-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedMode = card.dataset.mode;
        window.BR.Audio.playClick();
        renderPlayTab();
        const btn = $('btn-start-match');
        if (btn) {
          if (selectedMode === 'online_pvp') {
            btn.textContent = window.BR.Multiplayer.isConnected() ? (window.BR.Multiplayer.isHost() ? '🚀 ROZPOCZNIJ MECZ ONLINE (2× RP!)' : '⏳ Czekanie na Hosta...') : '🚀 START ONLINE (STWÓRZ POKÓJ I GRAJ)';
            btn.disabled = window.BR.Multiplayer.isConnected() && !window.BR.Multiplayer.isHost();
          } else if (selectedMode === 'ranked_bots') { btn.textContent = '🏆 ROZPOCZNIJ MECZ RANKINGOWY (BOTY)'; btn.disabled = false; }
          else { btn.textContent = '🎯 ROZPOCZNIJ MECZ SWOBODNY'; btn.disabled = false; }
        }
      });
    });

    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => { selectedDiff = btn.dataset.diff; window.BR.Audio.playClick(); renderPlayTab(); });
    });

    if ($('btn-create-room')) $('btn-create-room').addEventListener('click', () => { const code = window.BR.Multiplayer.createRoom(); showLobbyToast(`Utworzono pokój Online: ${code} — podaj kod znajomym!`); });
    if ($('btn-join-room')) $('btn-join-room').addEventListener('click', () => {
      const res = window.BR.Multiplayer.joinRoom($('input-room-code') ? $('input-room-code').value : '');
      showLobbyToast(res.ok ? `Łączenie z pokojem ${res.code}...` : res.msg, !res.ok);
    });
    if ($('btn-leave-room')) $('btn-leave-room').addEventListener('click', () => { window.BR.Multiplayer.leaveRoom(); showLobbyToast('Opuszczono pokój Online.'); });
    if ($('online-fill-bots')) $('online-fill-bots').addEventListener('change', () => window.BR.Multiplayer.setFillWithBots($('online-fill-bots').checked));

    if ($('btn-start-match')) {
      $('btn-start-match').addEventListener('click', () => {
        if (selectedMode === 'online_pvp' && !window.BR.Multiplayer.isConnected()) window.BR.Multiplayer.createRoom();
        closeDialog($('start-dialog'));
        window.BR.Main.startMatch({ gameMode: selectedMode, difficulty: selectedDiff });
      });
    }

    document.querySelectorAll('.lb-filter-btn').forEach(b => b.addEventListener('click', () => { lbSort = b.dataset.sort; renderLeaderboardTab(); }));
    if ($('lb-include-bots')) $('lb-include-bots').addEventListener('change', () => { lbIncludeBots = $('lb-include-bots').checked; renderLeaderboardTab(); });

    if ($('btn-open-ny-pass')) {
      $('btn-open-ny-pass').addEventListener('click', () => {
        window.BR.Audio.playClick();
        activePassTab = 'newyear';
        switchLobbyTab('battlepass');
      });
    }

    if ($('tab-operators')) {
      $('tab-operators').addEventListener('click', (e) => {
        const fBtn = e.target.closest('.op-filter-btn');
        if (fBtn) { opFilter = fBtn.dataset.opfilter; window.BR.Audio.playClick(); renderOperatorsTab(); return; }
        const opBtn = e.target.closest('.btn-op-action');
        if (opBtn) { const res = window.BR.Progression.buyOperator(opBtn.dataset.op); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playChest(); refreshAllLobby(); return; }
        const evWpnBtn = e.target.closest('.btn-ev-wpn');
        if (evWpnBtn) { const res = window.BR.Progression.equipEventWeapon(evWpnBtn.dataset.evwpn); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playClick(); refreshAllLobby(); return; }
        const camoBtn = e.target.closest('[data-camo]');
        if (camoBtn) { const res = window.BR.Progression.buyCamo(camoBtn.dataset.camo); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playClick(); refreshAllLobby(); return; }
        const paraBtn = e.target.closest('[data-para]');
        if (paraBtn) { const res = window.BR.Progression.buyParachute(paraBtn.dataset.para); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playClick(); refreshAllLobby(); return; }
        const tBtn = e.target.closest('[data-title]');
        if (tBtn) { window.BR.Progression.equipTitle(tBtn.dataset.title); window.BR.Audio.playClick(); refreshAllLobby(); }
      });
    }
    if ($('btn-exchange-diamonds')) $('btn-exchange-diamonds').addEventListener('click', () => {
      const res = window.BR.Progression.exchangeCoinsForDiamonds();
      showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playChest(); refreshAllLobby();
    });

    if ($('tab-battlepass')) {
      $('tab-battlepass').addEventListener('click', (e) => {
        const sw = e.target.closest('.bp-switch-btn');
        if (sw) { activePassTab = sw.dataset.pass; window.BR.Audio.playClick(); renderBattlePassTab(); return; }
        if (e.target.closest('#btn-buy-premium')) { const res = window.BR.Progression.buyPremiumPass(); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playRankUp(); refreshAllLobby(); return; }
        if (e.target.closest('#btn-buy-newyear')) { const res = window.BR.Progression.buyNewYearPass(); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playVictory(); refreshAllLobby(); return; }
        if (e.target.closest('#btn-claim-all')) { const cnt = window.BR.Progression.claimAllAvailable(); showLobbyToast(cnt > 0 ? `Odebrano ${cnt} nagród z Karnetów!` : 'Brak nieodebranych nagród.', cnt === 0); if (cnt > 0) window.BR.Audio.playChest(); refreshAllLobby(); return; }
        const claimBtn = e.target.closest('.btn-claim-tier');
        if (claimBtn) { const res = window.BR.Progression.claimTierReward(Number(claimBtn.dataset.tier), claimBtn.dataset.track); showLobbyToast(res.msg, !res.ok); if (res.ok) window.BR.Audio.playChest(); refreshAllLobby(); }
      });
    }

    setInterval(updateNewYearBanner, 30000);

    const pauseDlg = $('pause-dialog');
    if (pauseDlg) {
      pauseDlg.addEventListener('close', () => {
        const val = pauseDlg.returnValue; pauseDlg.returnValue = '';
        if ((val === 'resume' || val === '') && window.BR.Main.isRunning()) { window.BR.Main.setPaused(false); window.BR.Player.requestLock(); }
      });
    }
    if ($('btn-pause-resume')) $('btn-pause-resume').addEventListener('click', () => { closeDialog($('pause-dialog')); window.BR.Main.setPaused(false); window.BR.Player.requestLock(); });
    if ($('btn-pause-camera')) $('btn-pause-camera').addEventListener('click', () => {
      const p = window.BR.Progression.getProfile(), next = p.settings.cameraMode === 'tps' ? 'fps' : 'tps';
      p.settings.cameraMode = next; window.BR.Progression.save(); window.BR.Player.setCameraMode(next);
      $('btn-pause-camera').textContent = next === 'fps' ? '👁️ Kamera: 1. osoba (FPS)' : '🎥 Kamera: 3. osoba (TPS)';
    });
    if ($('pause-sensitivity')) $('pause-sensitivity').addEventListener('input', () => { window.BR.Progression.getProfile().settings.sensitivity = Number($('pause-sensitivity').value); window.BR.Progression.save(); });
    if ($('btn-pause-mute')) $('btn-pause-mute').addEventListener('click', () => {
      const m = !window.BR.Audio.isMuted(); window.BR.Audio.setMuted(m); window.BR.Progression.getProfile().settings.muted = m; window.BR.Progression.save();
      $('btn-pause-mute').textContent = m ? '🔇 Dźwięk: WYCISZONY' : '🔊 Dźwięk: WŁĄCZONY';
    });
    if ($('btn-pause-restart')) $('btn-pause-restart').addEventListener('click', () => { closeDialog($('pause-dialog')); window.BR.Main.startMatch({ gameMode: window.BR.Main.getCurrentMode(), difficulty: window.BR.Main.getCurrentDifficulty() }); });
    if ($('btn-pause-lobby')) $('btn-pause-lobby').addEventListener('click', () => { closeDialog($('pause-dialog')); window.BR.Main.returnToLobby(); });
    if ($('btn-end-again')) $('btn-end-again').addEventListener('click', () => { closeDialog($('end-dialog')); window.BR.Main.startMatch({ gameMode: window.BR.Main.getCurrentMode(), difficulty: window.BR.Main.getCurrentDifficulty() }); });
    if ($('btn-end-lobby')) $('btn-end-lobby').addEventListener('click', () => { closeDialog($('end-dialog')); window.BR.Main.returnToLobby(); });
  }

  return {
    init() { bindUIEvents(); },
    renderOnlineLobby,
    isAnyModalOpen() { return ['auth-dialog', 'start-dialog', 'pause-dialog', 'end-dialog'].some(id => { const d = $(id); return d && d.open; }); },
    openAuthDialog() {
      $('hud').classList.add('hidden');
      closeDialog($('start-dialog')); closeDialog($('pause-dialog')); closeDialog($('end-dialog'));
      if ($('auth-error')) { $('auth-error').style.color = '#f87171'; $('auth-error').textContent = ''; }
      renderAuthRecent(); showDialog($('auth-dialog'));
    },
    openLobbyDialog() {
      $('hud').classList.add('hidden'); fullMapOpen = false; $('map-overlay').classList.add('hidden');
      closeDialog($('auth-dialog')); closeDialog($('pause-dialog')); closeDialog($('end-dialog'));
      const p = window.BR.Progression.getProfile();
      selectedMode = p.settings.gameMode || 'ranked_bots'; selectedDiff = p.settings.difficulty || 'rekrut';
      window.BR.Audio.setMuted(!!p.settings.muted);
      refreshAllLobby(); showDialog($('start-dialog'));
    },
    openPauseDialog() {
      if (!window.BR.Main.isRunning()) return;
      window.BR.Main.setPaused(true);
      const p = window.BR.Progression.getProfile();
      if ($('pause-sensitivity')) $('pause-sensitivity').value = p.settings.sensitivity || 1.0;
      if ($('btn-pause-camera')) $('btn-pause-camera').textContent = p.settings.cameraMode === 'fps' ? '👁️ Kamera: 1. osoba (FPS)' : '🎥 Kamera: 3. osoba (TPS)';
      if ($('btn-pause-mute')) $('btn-pause-mute').textContent = window.BR.Audio.isMuted() ? '🔇 Dźwięk: WYCISZONY' : '🔊 Dźwięk: WŁĄCZONY';
      showDialog($('pause-dialog'));
    },
    onMatchStarted(mode, diffId) {
      mapBgCanvas = null; fullMapOpen = false; $('map-overlay').classList.add('hidden'); $('kill-feed').innerHTML = ''; $('hud').classList.remove('hidden');
      const d = CFG.DIFFICULTIES[diffId] || CFG.DIFFICULTIES.rekrut;
      if ($('hud-mode-badge')) $('hud-mode-badge').textContent = mode === 'online_pvp' ? '🌐 ONLINE 2× RP' : (mode === 'ranked_bots' ? `🏆 RANKING (${d.name})` : `🎯 SWOBODNY (${d.name})`);
      this.showBanner('✈️ SAMOLOT TRANSPORTOWY — NACIŚNIJ [SPACJA] ABY WYSKOCZYĆ!', '#facc15');
    },
    toggleFullMap() { fullMapOpen = !fullMapOpen; $('map-overlay').classList.toggle('hidden', !fullMapOpen); if (fullMapOpen) renderMapCanvas($('full-map-canvas'), true); },
    showBanner(text, color = '#facc15') {
      const el = $('hud-banner'); if (!el) return;
      el.textContent = text; el.style.borderColor = color; el.style.color = color; el.classList.add('visible'); bannerTimer = 3.2;
      if ($('sr-announcer')) $('sr-announcer').textContent = text;
    },
    addKillFeed(killer, victim, weapon, isPlayerKill, isLive) {
      const feed = $('kill-feed'); if (!feed) return;
      const item = document.createElement('div');
      item.className = 'kf-item' + (isPlayerKill ? ' mine' : '');
      item.innerHTML = `${isLive ? '🌐 ' : ''}<b>${escapeHtml(killer)}</b> <span class="kf-wpn">[${escapeHtml(weapon)}]</span> ☠️ ${escapeHtml(victim)}`;
      feed.prepend(item);
      while (feed.children.length > 5) feed.removeChild(feed.lastChild);
      setTimeout(() => { if (item.parentNode) item.remove(); }, 7500);
    },
    flashHitmarker(isHead, isKill) {
      const hm = $('hitmarker'); if (!hm) return;
      hm.className = 'hitmarker active' + (isKill ? ' kill' : (isHead ? ' head' : ''));
      hitmarkerTimer = 0.22;
    },
    flashDamage() { const vig = $('damage-vignette'); if (vig) { vig.classList.add('active'); dmgFlashTimer = 0.35; } },
    showEndDialog(summary, stats) {
      $('hud').classList.add('hidden');
      const isWin = summary.place === 1;
      $('end-title').textContent = isWin ? '👑 ZWYCIĘSTWO KRÓLEWSKIE #1!' : `☠️ WYELIMINOWANY — MIEJSCE #${summary.place}`;
      $('end-title').style.color = isWin ? '#facc15' : '#ef4444';
      const rpSign = summary.rpDelta >= 0 ? '+' : '', rpColor = summary.rpDelta >= 0 ? '#22c55e' : '#ef4444';
      const rankLine = summary.isRanked
        ? `<div class="end-rank-box" style="border-color:${summary.afterRank.rank.color}"><span class="end-rank-ico">${summary.afterRank.rank.icon}</span><div><div class="end-rank-name" style="color:${summary.afterRank.rank.color}">${summary.afterRank.rank.name} (${summary.afterRank.rp} RP) <b style="color:${rpColor}">${rpSign}${summary.rpDelta} RP</b></div><div class="muted">${summary.promoted ? '🎉 AWANS NA WYŻSZĄ RANGĘ!' : (summary.demoted ? '⬇️ Spadek rangi' : (summary.isOnline ? 'Mecz Online z Prawdziwymi Graczami (2× RP!)' : `Tryb Rankingowy Boty (${summary.diffName})`))}</div></div></div>`
        : `<div class="end-rank-box"><span>🎯</span><div>Tryb Swobodny — bez zmian RP (Twój poziom: ${summary.afterRank.rank.name} · ${summary.afterRank.rp} RP)</div></div>`;
      $('end-summary-body').innerHTML = `
        ${rankLine}
        <div class="end-rewards-grid">
          <div class="rew-box gold"><span>🪙 Monety</span><strong>+${summary.totalCoins} zł</strong><small>Mecz: +${summary.earnedCoins} zł</small></div>
          <div class="rew-box dia"><span>💎 Diamenty</span><strong>+${summary.totalDiamonds} 💎</strong><small>Mecz: +${summary.earnedDiamonds} 💎</small></div>
          <div class="rew-box xp"><span>🎖️ Karnet XP</span><strong>+${summary.totalXP} XP</strong><small>Poz. ${summary.bpInfo.level}/${CFG.MAX_BP_TIER}</small></div>
        </div>
        ${summary.completedChallenges.length ? `<div class="end-challenges">✅ Ukończone wyzwania: ${summary.completedChallenges.map(c => `<b>${escapeHtml(c.title)}</b>`).join(', ')}</div>` : ''}
        ${summary.rankUnlocks.length ? `<div class="end-unlocks">🎁 Odblokowano za awans: ${summary.rankUnlocks.join(', ')}</div>` : ''}
        <div class="end-stats-row"><span>💀 Eliminacje: <b>${summary.totalKills}</b> ${summary.liveKills ? `(🌐 ${summary.liveKills} żywych)` : ''}</span><span>💥 Obrażenia: <b>${Math.round(stats.damage)}</b></span><span>🧱 Zbudowano: <b>${stats.built}</b></span><span>⏱️ Czas: <b>${Math.floor(stats.survivalTime / 60)}m ${Math.floor(stats.survivalTime % 60)}s</b></span></div>`;
      showDialog($('end-dialog'));
    },
    updateHUD(aliveCount) {
      const pState = window.BR.Player ? window.BR.Player.getState() : null;
      if (!pState) return;
      if (bannerTimer > 0) { bannerTimer -= 0.016; if (bannerTimer <= 0) $('hud-banner').classList.remove('visible'); }
      if (hitmarkerTimer > 0) { hitmarkerTimer -= 0.016; if (hitmarkerTimer <= 0) $('hitmarker').className = 'hitmarker'; }
      if (dmgFlashTimer > 0) { dmgFlashTimer -= 0.016; if (dmgFlashTimer <= 0) $('damage-vignette').classList.remove('active'); }

      $('hud-hp-fill').style.width = `${Math.max(0, Math.min(100, pState.hp))}%`;
      $('hud-hp-val').textContent = Math.ceil(pState.hp);
      $('hud-shield-fill').style.width = `${Math.max(0, Math.min(100, pState.shield))}%`;
      $('hud-shield-val').textContent = Math.ceil(pState.shield);
      $('hud-alive').textContent = aliveCount;
      $('hud-kills').textContent = pState.matchStats.botKills + pState.matchStats.liveKills;

      const storm = window.BR.Storm ? window.BR.Storm.getState() : null;
      if (storm) {
        $('hud-storm-text').textContent = storm.status === 'waiting' ? `Faza ${storm.phaseIndex + 1} za ${Math.ceil(storm.timer)}s` : (storm.status === 'shrinking' ? `⚡ BURZA KURCZY SIĘ (${Math.ceil(storm.timer)}s)` : '⚡ OSTATNIA STREFA');
        $('storm-vignette').classList.toggle('active', window.BR.Storm.isOutside(pState.pos.x, pState.pos.z) && pState.phase === 'ground');
      }

      const deg = (((-pState.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      $('hud-compass').textContent = `${dirs[Math.round(deg / 45) % 8]} · ${Math.round(deg)}°`;

      $('mat-wood').textContent = pState.materials.wood;
      $('mat-stone').textContent = pState.materials.stone;
      $('mat-metal').textContent = pState.materials.metal;
      $('hud-medkits').textContent = pState.medkits;
      $('hud-shields-item').textContent = pState.shields;
      $('hud-grenades').textContent = pState.grenades;

      document.querySelectorAll('.mat-chip').forEach(el => el.classList.toggle('active', pState.buildMode && el.dataset.mat === pState.buildMaterial));
      document.querySelectorAll('.build-slot').forEach(el => el.classList.toggle('active', pState.buildMode && el.dataset.piece === pState.buildPiece));

      for (let i = 0; i < 4; i++) {
        const el = $('slot-' + i); if (!el) continue;
        const slot = pState.slots[i];
        el.classList.toggle('active', !pState.buildMode && pState.activeSlot === i);
        if (!slot) { el.style.borderColor = 'rgba(148,163,184,0.22)'; el.querySelector('.slot-name').textContent = 'Pusty'; el.querySelector('.slot-ammo').textContent = '—'; }
        else {
          const def = CFG.WEAPONS[slot.id], rar = CFG.RARITIES[slot.rarity] || CFG.RARITIES.common;
          el.style.borderColor = slot.id === 'pickaxe' ? '#94a3b8' : rar.color;
          el.querySelector('.slot-name').textContent = `${def.icon} ${def.short}`;
          el.querySelector('.slot-ammo').textContent = def.type === 'melee' ? '∞' : (pState.reloading > 0 && pState.activeSlot === i ? 'Przeł...' : `${slot.ammo}/${pState.reserveAmmo}`);
        }
      }

      const prompt = $('hud-prompt');
      if (pState.phase === 'plane') { prompt.textContent = 'Naciśnij [SPACJA], aby wyskoczyć ze spadochronem!'; prompt.classList.remove('hidden'); }
      else if (pState.phase === 'ground' && pState.nearestInteractable) { prompt.textContent = `[E] ${pState.nearestInteractable.label}`; prompt.classList.remove('hidden'); }
      else prompt.classList.add('hidden');

      const ch = $('crosshair');
      if (ch) { ch.style.setProperty('--gap', (5 + Math.round(pState.crosshairBloom * 14)) + 'px'); ch.classList.toggle('hidden', pState.phase !== 'ground'); }

      renderMapCanvas($('minimap-canvas'), false);
      if (fullMapOpen) renderMapCanvas($('full-map-canvas'), true);
    }
  };
})();
