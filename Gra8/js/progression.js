// Gra8 - Strefa Zero 3D: Progresja, Rangi (Brąz 3 -> Mistrz), Monety zł & Diamenty, Operatorzy i Karnet Bojowy
window.BR = window.BR || {};

window.BR.Progression = (function () {
  const CFG = window.BR.CONFIG;
  let profile = null;

  function pickChallenges(count, existingIds = []) {
    const pool = CFG.CHALLENGE_POOL.filter(c => !existingIds.includes(c.id));
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    const picked = [];
    for (let i = 0; i < count && i < shuffled.length; i++) {
      picked.push({ id: shuffled[i].id, progress: 0 });
    }
    return picked;
  }

  function createDefaultProfile(username) {
    return {
      username: username || 'Gracz',
      coins: 40,
      diamonds: 10,
      rp: 100, // Brąz 3 i 100 RP na starcie
      xp: 0,
      premiumPass: false,
      newYearPass: false,
      claimedFree: [],
      claimedPremium: [],
      claimedNewYear: [],
      claimedRankRewards: ['braz3'],
      ownedOperators: ['viper'],
      equippedOperator: 'viper',
      ownedEventWeapons: [],
      equippedEventWeapon: '',
      ownedCamos: ['karbon'],
      equippedCamo: 'karbon',
      ownedParachutes: ['oliwka'],
      equippedParachute: 'oliwka',
      ownedTitles: [''],
      equippedTitle: '',
      challenges: pickChallenges(3),
      settings: {
        sensitivity: 1.0,
        cameraMode: 'tps',
        muted: false,
        difficulty: 'rekrut',
        gameMode: 'ranked_bots'
      },
      stats: {
        matches: 0,
        wins: 0,
        kills: 0,
        liveKills: 0,
        bestKills: 0,
        totalDamage: 0,
        totalBuilt: 0,
        highestRP: 100
      }
    };
  }

  function ensureProfileIntegrity(p) {
    const def = createDefaultProfile(p && p.username);
    const merged = {
      ...def,
      ...p,
      settings: { ...def.settings, ...(p && p.settings) },
      stats: { ...def.stats, ...(p && p.stats) }
    };
    if (typeof merged.rp !== 'number' || merged.rp < 100) merged.rp = 100;
    const maxChal = merged.newYearPass ? 5 : (merged.premiumPass ? 4 : 3);
    if (!Array.isArray(merged.challenges)) merged.challenges = [];
    if (!Array.isArray(merged.claimedNewYear)) merged.claimedNewYear = [];
    if (!Array.isArray(merged.ownedEventWeapons)) merged.ownedEventWeapons = [];
    while (merged.challenges.length < maxChal) {
      const ids = merged.challenges.map(c => c.id);
      const next = pickChallenges(1, ids);
      if (next.length === 0) break;
      merged.challenges.push(next[0]);
    }
    return merged;
  }

  function save() {
    if (profile && window.BR.Auth) {
      window.BR.Auth.saveProfile(profile);
    }
  }

  function getRankForRP(rp) {
    const val = Math.max(100, Math.floor(rp || 100));
    let current = CFG.RANKS[0];
    let index = 0;
    for (let i = 0; i < CFG.RANKS.length; i++) {
      if (val >= CFG.RANKS[i].minRP) {
        current = CFG.RANKS[i];
        index = i;
      }
    }
    const nextRank = index < CFG.RANKS.length - 1 ? CFG.RANKS[index + 1] : null;
    const progressPct = nextRank
      ? Math.max(0, Math.min(100, ((val - current.minRP) / (nextRank.minRP - current.minRP)) * 100))
      : 100;
    return { rank: current, index, nextRank, progressPct, rp: val };
  }

  function getBattlePassLevel(xp) {
    const totalXP = Math.max(0, Math.floor(xp || 0));
    const level = Math.min(CFG.MAX_BP_TIER, Math.floor(totalXP / CFG.XP_PER_TIER) + 1);
    const inLevelXP = totalXP % CFG.XP_PER_TIER;
    const pct = level >= CFG.MAX_BP_TIER ? 100 : Math.min(100, (inLevelXP / CFG.XP_PER_TIER) * 100);
    return { level, totalXP, inLevelXP, xpNeeded: CFG.XP_PER_TIER, pct };
  }

  function grantRewardObj(reward) {
    if (!reward || !profile) return [];
    const granted = [];
    if (reward.type === 'coins') {
      profile.coins += reward.amount;
      granted.push(`+${reward.amount} zł`);
    } else if (reward.type === 'diamonds') {
      profile.diamonds += reward.amount;
      granted.push(`+${reward.amount} 💎`);
    } else if (reward.type === 'operator') {
      if (!profile.ownedOperators.includes(reward.id)) profile.ownedOperators.push(reward.id);
      granted.push(reward.label);
    } else if (reward.type === 'weapon') {
      if (!profile.ownedEventWeapons.includes(reward.id)) profile.ownedEventWeapons.push(reward.id);
      if (!profile.equippedEventWeapon) profile.equippedEventWeapon = reward.id;
      granted.push(reward.label);
    } else if (reward.type === 'camo') {
      if (!profile.ownedCamos.includes(reward.id)) profile.ownedCamos.push(reward.id);
      granted.push(reward.label);
    } else if (reward.type === 'parachute') {
      if (!profile.ownedParachutes.includes(reward.id)) profile.ownedParachutes.push(reward.id);
      granted.push(reward.label);
    } else if (reward.type === 'title') {
      if (!profile.ownedTitles.includes(reward.id)) profile.ownedTitles.push(reward.id);
      granted.push(reward.label);
    }
    if (reward.bonusCoins) { profile.coins += reward.bonusCoins; granted.push(`+${reward.bonusCoins} zł`); }
    if (reward.bonusDiamonds) { profile.diamonds += reward.bonusDiamonds; granted.push(`+${reward.bonusDiamonds} 💎`); }
    if (reward.bonusTitle && !profile.ownedTitles.includes(reward.bonusTitle)) profile.ownedTitles.push(reward.bonusTitle);
    return granted;
  }

  return {
    createDefaultProfile,
    loadFromProfile(p) {
      profile = ensureProfileIntegrity(p);
      save();
      return profile;
    },
    getProfile() {
      if (!profile) profile = ensureProfileIntegrity(createDefaultProfile('Gracz'));
      return profile;
    },
    save,
    getRankForRP,
    getBattlePassLevel,

    getEquippedOperator() {
      const p = this.getProfile();
      return CFG.OPERATORS.find(o => o.id === p.equippedOperator) || CFG.OPERATORS[0];
    },
    getEquippedCamo() {
      const p = this.getProfile();
      return CFG.WEAPON_CAMOS.find(c => c.id === p.equippedCamo) || CFG.WEAPON_CAMOS[0];
    },
    getEquippedParachute() {
      const p = this.getProfile();
      return CFG.PARACHUTE_SKINS.find(s => s.id === p.equippedParachute) || CFG.PARACHUTE_SKINS[0];
    },
    getPodiumPreview(diffId) {
      const d = CFG.DIFFICULTIES[diffId] || CFG.DIFFICULTIES.rekrut;
      return {
        first:  { coins: Math.round(50 * d.goldMult), diamonds: Math.round(10 * d.diamondMult), rpBots: Math.round(60 * d.rpMult), rpOnline: 130 },
        second: { coins: Math.round(25 * d.goldMult), diamonds: Math.round(5  * d.diamondMult), rpBots: Math.round(38 * d.rpMult), rpOnline: 85  },
        third:  { coins: Math.round(10 * d.goldMult), diamonds: Math.round(1  * d.diamondMult), rpBots: Math.round(38 * d.rpMult), rpOnline: 85  }
      };
    },
    buyOperator(opId) {
      const p = this.getProfile();
      const op = CFG.OPERATORS.find(o => o.id === opId);
      if (!op) return { ok: false, msg: 'Nieznana postać.' };
      if (p.ownedOperators.includes(opId)) {
        p.equippedOperator = opId;
        save();
        return { ok: true, msg: `Wybrano operatora ${op.name}!` };
      }
      if (op.eventOnly || op.currency === 'event') {
        return { ok: false, msg: `🎆 ${op.name} dostępny TYLKO w Evencie Nowego Roku / Karnecie Nowego Roku (150 💎) — nie do zdobycia później!` };
      }
      if (op.currency === 'coins') {
        if (p.coins < op.price) return { ok: false, msg: `Brakuje ${op.price - p.coins} zł.` };
        p.coins -= op.price;
      } else if (op.currency === 'diamonds') {
        if (p.diamonds < op.price) return { ok: false, msg: `Brakuje ${op.price - p.diamonds} 💎 Diamentów.` };
        p.diamonds -= op.price;
      }
      p.ownedOperators.push(opId);
      p.equippedOperator = opId;
      save();
      return { ok: true, msg: `Odblokowano i wyposażono: ${op.name}!` };
    },
    buyCamo(camoId) {
      const p = this.getProfile();
      const c = CFG.WEAPON_CAMOS.find(x => x.id === camoId);
      if (!c) return { ok: false, msg: 'Nieznane malowanie.' };
      if (p.ownedCamos.includes(camoId)) { p.equippedCamo = camoId; save(); return { ok: true, msg: `Wybrano malowanie: ${c.name}` }; }
      if (c.eventOnly || c.currency === 'event') return { ok: false, msg: '🎆 Dostępne wyłącznie w Karnecie Nowego Roku (150 💎)!' };
      if (c.currency === 'coins') {
        if (p.coins < c.price) return { ok: false, msg: `Brakuje ${c.price - p.coins} zł.` };
        p.coins -= c.price;
      } else if (c.currency === 'diamonds') {
        if (p.diamonds < c.price) return { ok: false, msg: `Brakuje ${c.price - p.diamonds} 💎.` };
        p.diamonds -= c.price;
      }
      p.ownedCamos.push(camoId);
      p.equippedCamo = camoId;
      save();
      return { ok: true, msg: `Kupiono malowanie: ${c.name}!` };
    },
    buyParachute(skinId) {
      const p = this.getProfile();
      const s = CFG.PARACHUTE_SKINS.find(x => x.id === skinId);
      if (!s) return { ok: false, msg: 'Nieznana skórka.' };
      if (p.ownedParachutes.includes(skinId)) { p.equippedParachute = skinId; save(); return { ok: true, msg: `Wybrano spadochron: ${s.name}` }; }
      if (s.eventOnly || s.currency === 'event') return { ok: false, msg: '🎆 Dostępne wyłącznie w Karnecie Nowego Roku (150 💎)!' };
      if (s.currency === 'coins') {
        if (p.coins < s.price) return { ok: false, msg: `Brakuje ${s.price - p.coins} zł.` };
        p.coins -= s.price;
      } else if (s.currency === 'diamonds') {
        if (p.diamonds < s.price) return { ok: false, msg: `Brakuje ${s.price - p.diamonds} 💎.` };
        p.diamonds -= s.price;
      }
      p.ownedParachutes.push(skinId);
      p.equippedParachute = skinId;
      save();
      return { ok: true, msg: `Kupiono spadochron: ${s.name}!` };
    },
    equipTitle(title) {
      const p = this.getProfile();
      if (p.ownedTitles.includes(title)) { p.equippedTitle = title; save(); return true; }
      return false;
    },
    exchangeCoinsForDiamonds() {
      const p = this.getProfile();
      if (p.coins < CFG.EXCHANGE_COINS_COST) return { ok: false, msg: `Potrzebujesz ${CFG.EXCHANGE_COINS_COST} zł (masz ${p.coins} zł).` };
      p.coins -= CFG.EXCHANGE_COINS_COST;
      p.diamonds += CFG.EXCHANGE_DIAMONDS_GAIN;
      save();
      return { ok: true, msg: `Wymieniono ${CFG.EXCHANGE_COINS_COST} zł na +${CFG.EXCHANGE_DIAMONDS_GAIN} 💎 Diamentów!` };
    },
    equipEventWeapon(wId) {
      const p = this.getProfile();
      if (!wId) { p.equippedEventWeapon = ''; save(); return { ok: true, msg: 'Zdjęto limitowaną broń startową.' }; }
      if (!p.ownedEventWeapons.includes(wId)) {
        return { ok: false, msg: '🎆 Ta broń jest dostępna TYLKO w Evencie Nowego Roku / Karnecie Nowego Roku (150 💎) — nie do zdobycia później!' };
      }
      p.equippedEventWeapon = wId;
      save();
      const wDef = CFG.WEAPONS[wId];
      return { ok: true, msg: `Wyposażono limitowaną broń startową: ${wDef ? wDef.name : wId}!` };
    },
    getNewYearEventStatus() {
      const start = new Date(CFG.NEW_YEAR_EVENT_START).getTime();
      const end = new Date(CFG.NEW_YEAR_EVENT_END).getTime();
      const now = Date.now();
      if (now < start) {
        const diffMs = start - now;
        const daysLeft = Math.ceil(diffMs / 86400000);
        const fullDays = Math.floor(diffMs / 86400000);
        const hours = Math.floor((diffMs / 3600000) % 24);
        const mins = Math.floor((diffMs / 60000) % 60);
        return {
          isLive: false, isEnded: false, daysLeft, fullDays, hours, mins,
          headline: `🎆 EVENT NOWEGO ROKU ZA ${daysLeft} ${daysLeft === 1 ? 'DZIEŃ' : 'DNI'}!`,
          clockText: `⏳ Start za ${daysLeft} dni (${fullDays}d ${String(hours).padStart(2, '0')}g ${String(mins).padStart(2, '0')}m)`
        };
      }
      if (now <= end) {
        const remMs = end - now;
        const daysLeft = Math.max(1, Math.ceil(remMs / 86400000));
        const fullDays = Math.floor(remMs / 86400000);
        const hours = Math.floor((remMs / 3600000) % 24);
        const mins = Math.floor((remMs / 60000) % 60);
        return {
          isLive: true, isEnded: false, daysLeft, fullDays, hours, mins,
          headline: '🎆 EVENT NOWEGO ROKU 2027 TRWA! (CAŁY STYCZEŃ · 31.12 – 31.01)',
          clockText: `🔥 TRWA · Zostało ${daysLeft} dni (${fullDays}d ${String(hours).padStart(2, '0')}g ${String(mins).padStart(2, '0')}m)`
        };
      }
      return {
        isLive: false, isEnded: true, daysLeft: 0, fullDays: 0, hours: 0, mins: 0,
        headline: '🔒 EVENT NOWEGO ROKU 2027 ZAKOŃCZONY',
        clockText: 'Zakończony 31.01.2027'
      };
    },
    buyPremiumPass() {
      const p = this.getProfile();
      if (p.premiumPass) return { ok: false, msg: 'Masz już Karnet Premium!' };
      if (p.diamonds < CFG.PREMIUM_PASS_COST) return { ok: false, msg: `Potrzebujesz ${CFG.PREMIUM_PASS_COST} 💎 Diamentów (masz ${p.diamonds} 💎).` };
      p.diamonds -= CFG.PREMIUM_PASS_COST;
      p.premiumPass = true;
      if (p.challenges.length < 4) {
        const extra = pickChallenges(1, p.challenges.map(c => c.id));
        if (extra.length) p.challenges.push(extra[0]);
      }
      save();
      return { ok: true, msg: 'Odblokowano Karnet Sezonowy Premium (100 💎)! (+25% XP, +20% zł i 20 elitarnych nagród!)' };
    },
    buyNewYearPass() {
      const ev = this.getNewYearEventStatus();
      if (ev.isEnded) return { ok: false, msg: 'Event Nowego Roku zakończył się 31.01.2027 — limitowane nagrody nie są już dostępne.' };
      const p = this.getProfile();
      if (p.newYearPass) return { ok: false, msg: 'Masz już Karnet Nowego Roku 2027!' };
      if (p.diamonds < CFG.NEW_YEAR_PASS_COST) return { ok: false, msg: `Potrzebujesz ${CFG.NEW_YEAR_PASS_COST} 💎 Diamentów (masz ${p.diamonds} 💎).` };
      p.diamonds -= CFG.NEW_YEAR_PASS_COST;
      p.newYearPass = true;
      while (p.challenges.length < 5) {
        const extra = pickChallenges(1, p.challenges.map(c => c.id));
        if (!extra.length) break;
        p.challenges.push(extra[0]);
      }
      save();
      return { ok: true, msg: '🎆 Odblokowano KARNET NOWEGO ROKU (150 💎)! (+50% XP, +40% zł, 5 wyzwań i limitowane postacie oraz bronie 2027!)' };
    },
    claimTierReward(tierNum, track) {
      const p = this.getProfile();
      const bp = getBattlePassLevel(p.xp);
      if (tierNum > bp.level) return { ok: false, msg: 'Jeszcze nie osiągnięto tego poziomu.' };
      if (track === 'newyear') {
        if (!p.newYearPass) return { ok: false, msg: `Wymaga Karnetu Nowego Roku (${CFG.NEW_YEAR_PASS_COST} 💎)!` };
        const nyDef = CFG.NEW_YEAR_PASS_TIERS.find(t => t.tier === tierNum);
        if (!nyDef || !nyDef.reward) return { ok: false, msg: 'Brak nagrody.' };
        if (p.claimedNewYear.includes(tierNum)) return { ok: false, msg: 'Już odebrano.' };
        p.claimedNewYear.push(tierNum);
        const granted = grantRewardObj(nyDef.reward);
        save();
        return { ok: true, msg: `🎆 Odebrano (Nowy Rok #${tierNum}): ${granted.join(', ')}` };
      }
      const tierDef = CFG.BATTLE_PASS_TIERS.find(t => t.tier === tierNum);
      if (!tierDef) return { ok: false, msg: 'Nieznany poziom.' };
      if (track === 'free') {
        if (!tierDef.free) return { ok: false, msg: 'Brak nagrody darmowej na tym progu.' };
        if (p.claimedFree.includes(tierNum)) return { ok: false, msg: 'Już odebrano.' };
        p.claimedFree.push(tierNum);
        const granted = grantRewardObj(tierDef.free);
        save();
        return { ok: true, msg: `Odebrano (Darmowy #${tierNum}): ${granted.join(', ')}` };
      } else {
        if (!p.premiumPass) return { ok: false, msg: `Wymaga Karnetu Premium (${CFG.PREMIUM_PASS_COST} 💎)!` };
        if (!tierDef.premium) return { ok: false, msg: 'Brak nagrody.' };
        if (p.claimedPremium.includes(tierNum)) return { ok: false, msg: 'Już odebrano.' };
        p.claimedPremium.push(tierNum);
        const granted = grantRewardObj(tierDef.premium);
        save();
        return { ok: true, msg: `Odebrano (Premium #${tierNum}): ${granted.join(', ')}` };
      }
    },
    claimAllAvailable() {
      const p = this.getProfile();
      const bp = getBattlePassLevel(p.xp);
      let count = 0;
      for (let lvl = 1; lvl <= bp.level; lvl++) {
        const t = CFG.BATTLE_PASS_TIERS[lvl - 1];
        if (t.free && !p.claimedFree.includes(lvl)) { p.claimedFree.push(lvl); grantRewardObj(t.free); count++; }
        if (p.premiumPass && t.premium && !p.claimedPremium.includes(lvl)) { p.claimedPremium.push(lvl); grantRewardObj(t.premium); count++; }
        const ny = CFG.NEW_YEAR_PASS_TIERS[lvl - 1];
        if (p.newYearPass && ny && ny.reward && !p.claimedNewYear.includes(lvl)) { p.claimedNewYear.push(lvl); grantRewardObj(ny.reward); count++; }
      }
      if (count > 0) save();
      return count;
    },
    applyMatchResult(result) {
      const p = this.getProfile();
      const diff = CFG.DIFFICULTIES[result.difficulty] || CFG.DIFFICULTIES.rekrut;
      const mode = result.gameMode || 'ranked_bots';
      const isOnline = mode === 'online_pvp';
      const isRanked = mode === 'ranked_bots' || isOnline;
      const place = Math.max(1, result.placement || 30);
      const botKills = result.botKills || 0;
      const liveKills = result.liveKills || 0;
      const totalKills = botKills + liveKills;
      const dmg = Math.floor(result.damage || 0);
      const built = result.built || 0;
      const chests = result.chests || 0;
      const harvested = result.harvested || 0;
      const survivalSec = Math.floor(result.survivalTime || 0);

      let baseCoins = 0;
      let baseDiamonds = 0;
      if (place === 1) { baseCoins = 50; baseDiamonds = 10; }
      else if (place === 2) { baseCoins = 25; baseDiamonds = 5; }
      else if (place === 3) { baseCoins = 10; baseDiamonds = 1; }
      else if (place <= 10) { baseCoins = 5; }

      const eqOp = CFG.OPERATORS.find(o => o.id === p.equippedOperator) || CFG.OPERATORS[0];
      const opBonuses = (eqOp && eqOp.bonuses) || {};
      const killCoins = totalKills * 2;
      const passCoinsMult = p.newYearPass ? 1.4 : (p.premiumPass ? 1.2 : 1.0);
      const coinsMult = diff.goldMult * passCoinsMult * (opBonuses.matchCoinsMult || 1.0);
      const earnedCoins = Math.round((baseCoins + killCoins) * coinsMult);
      const earnedDiamonds = Math.round(baseDiamonds * diff.diamondMult);

      const beforeRankInfo = getRankForRP(p.rp);
      let rpDelta = 0;
      if (isRanked) {
        let placeRP = 0;
        if (isOnline) {
          if (place === 1) placeRP = 130;
          else if (place <= 3) placeRP = 85;
          else if (place <= 6) placeRP = 55;
          else if (place <= 10) placeRP = 35;
          else if (place <= 15) placeRP = 18;
          rpDelta = placeRP + liveKills * 30 + botKills * 12 + Math.min(22, Math.floor(dmg / 40)) - beforeRankInfo.rank.entryFee;
        } else {
          if (place === 1) placeRP = 60;
          else if (place <= 3) placeRP = 38;
          else if (place <= 6) placeRP = 24;
          else if (place <= 10) placeRP = 15;
          else if (place <= 15) placeRP = 8;
          rpDelta = Math.round((placeRP + totalKills * 10 + Math.min(10, Math.floor(dmg / 60))) * diff.rpMult) - beforeRankInfo.rank.entryFee;
        }
        p.rp = Math.max(100, p.rp + rpDelta);
      }

      const afterRankInfo = getRankForRP(p.rp);
      const promoted = afterRankInfo.index > beforeRankInfo.index;
      const demoted = afterRankInfo.index < beforeRankInfo.index;

      let rankBonusCoins = 0;
      let rankBonusDiamonds = 0;
      const rankUnlocks = [];
      for (let i = 0; i <= afterRankInfo.index; i++) {
        const r = CFG.RANKS[i];
        if (!p.claimedRankRewards.includes(r.id)) {
          p.claimedRankRewards.push(r.id);
          if (r.rewardGold) rankBonusCoins += r.rewardGold;
          if (r.rewardDiamonds) rankBonusDiamonds += r.rewardDiamonds;
          if (r.unlockOperator && !p.ownedOperators.includes(r.unlockOperator)) {
            p.ownedOperators.push(r.unlockOperator);
            const op = CFG.OPERATORS.find(o => o.id === r.unlockOperator);
            if (op) rankUnlocks.push(`Operator: ${op.name}`);
          }
          if (r.unlockTitle && !p.ownedTitles.includes(r.unlockTitle)) {
            p.ownedTitles.push(r.unlockTitle);
            rankUnlocks.push(`Tytuł: [${r.unlockTitle}]`);
          }
        }
      }

      const baseXP = 40 + Math.min(100, Math.floor(survivalSec * 0.55)) + totalKills * 28 + liveKills * 25 +
        (place === 1 ? 140 : place <= 3 ? 80 : place <= 10 ? 40 : 0) + chests * 10 + built * 4;
      const evLiveMult = this.getNewYearEventStatus().isLive ? 1.15 : 1.0;
      const xpPassMult = p.newYearPass ? 1.5 : (p.premiumPass ? 1.25 : 1.0);
      const earnedXP = Math.round(baseXP * xpPassMult * evLiveMult * (opBonuses.matchXpMult || 1.0));

      const completedChallenges = [];
      let chalCoins = 0, chalDiamonds = 0, chalXP = 0;
      const deltas = { kills: totalKills, built, chests, damage: dmg, top10: place <= 10 ? 1 : 0, top3: place <= 3 ? 1 : 0, harvested, matches: 1 };
      for (let i = 0; i < p.challenges.length; i++) {
        const ch = p.challenges[i];
        const def = CFG.CHALLENGE_POOL.find(c => c.id === ch.id);
        if (!def) continue;
        ch.progress += (deltas[def.stat] || 0);
        if (ch.progress >= def.target) {
          completedChallenges.push(def);
          chalXP += def.xp;
          chalCoins += def.coins;
          chalDiamonds += def.diamonds;
          const replacement = pickChallenges(1, p.challenges.map(x => x.id));
          if (replacement.length) p.challenges[i] = replacement[0];
          else ch.progress = 0;
        }
      }

      const totalCoins = earnedCoins + rankBonusCoins + chalCoins;
      const totalDiamonds = earnedDiamonds + rankBonusDiamonds + chalDiamonds;
      const totalXP = earnedXP + chalXP;
      p.coins += totalCoins;
      p.diamonds += totalDiamonds;
      p.xp += totalXP;
      p.stats.matches += 1;
      if (place === 1) p.stats.wins += 1;
      p.stats.kills += totalKills;
      p.stats.liveKills += liveKills;
      p.stats.bestKills = Math.max(p.stats.bestKills, totalKills);
      p.stats.totalDamage += dmg;
      p.stats.totalBuilt += built;
      p.stats.highestRP = Math.max(p.stats.highestRP, p.rp);
      save();

      return {
        place, totalKills, botKills, liveKills,
        earnedCoins, earnedDiamonds, rankBonusCoins, rankBonusDiamonds, chalCoins, chalDiamonds,
        totalCoins, totalDiamonds, totalXP,
        isRanked, isOnline, rpDelta,
        beforeRank: beforeRankInfo, afterRank: afterRankInfo, promoted, demoted,
        rankUnlocks, completedChallenges, bpInfo: getBattlePassLevel(p.xp), diffName: diff.name
      };
    }
  };
})();
