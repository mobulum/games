// Gra8 - Strefa Zero 3D: Konfiguracja globalna gry
window.BR = window.BR || {};

window.BR.CONFIG = {
  MAP_SIZE: 480,
  HALF_MAP: 240,
  ISLAND_RADIUS: 222,
  WATER_LEVEL: -1.2,
  GRID_SIZE: 4,
  WALL_HEIGHT: 3.5,
  TOTAL_COMBATANTS: 30,
  BUILD_COST: 10,
  PREMIUM_PASS_COST: 100,    // Karnet Sezonowy Premium: 100 Diamentów
  NEW_YEAR_PASS_COST: 150,   // Nowy Karnet Nowego Roku: 150 Diamentów (jeszcze lepsze nagrody!)
  NEW_YEAR_EVENT_START: '2026-12-31T00:00:00+01:00', // Event startuje dzisiaj (31.12.2026)
  NEW_YEAR_EVENT_END: '2027-01-31T23:59:59+01:00',   // Trwa przez cały styczeń (do 31.01.2027)
  EXCHANGE_COINS_COST: 150,  // 150 zł -> 10 Diamentów
  EXCHANGE_DIAMONDS_GAIN: 10,
  XP_PER_TIER: 250,
  MAX_BP_TIER: 20,

  RARITIES: {
    common:    { id: 'common',    name: 'Zwykła',     color: '#94a3b8', hex: 0x94a3b8, dmgMult: 1.00, reloadMult: 1.00 },
    uncommon:  { id: 'uncommon',  name: 'Niezwykła',  color: '#22c55e', hex: 0x22c55e, dmgMult: 1.12, reloadMult: 0.95 },
    rare:      { id: 'rare',      name: 'Rzadka',     color: '#38bdf8', hex: 0x38bdf8, dmgMult: 1.25, reloadMult: 0.90 },
    epic:      { id: 'epic',      name: 'Epicka',     color: '#c084fc', hex: 0xc084fc, dmgMult: 1.40, reloadMult: 0.85 },
    legendary: { id: 'legendary', name: 'Legendarna', color: '#facc15', hex: 0xfacc15, dmgMult: 1.58, reloadMult: 0.78 }
  },

  WEAPONS: {
    pickaxe: {
      id: 'pickaxe', name: 'Kilof Taktyczny', short: 'Kilof', icon: '⛏️',
      type: 'melee', damage: 25, harvestDamage: 55, structureMult: 3.0,
      fireRate: 2.0, range: 4.5, magSize: 0, reloadTime: 0, spread: 0,
      auto: true, ammoType: null, adsFov: 70
    },
    ar: {
      id: 'ar', name: 'Karabin AR-47', short: 'AR-47', icon: '🔫',
      type: 'gun', damage: 24, structureMult: 1.1,
      fireRate: 7.5, range: 175, magSize: 30, reloadTime: 2.0,
      spread: 0.024, adsSpread: 0.008, pellets: 1, headshotMult: 1.7,
      auto: true, ammoType: 'medium', adsFov: 50, recoil: 0.014
    },
    shotgun: {
      id: 'shotgun', name: 'Strzelba SG-12', short: 'SG-12', icon: '💥',
      type: 'gun', damage: 13, structureMult: 1.35,
      fireRate: 1.15, range: 45, magSize: 8, reloadTime: 2.4,
      spread: 0.075, adsSpread: 0.052, pellets: 8, headshotMult: 1.5,
      auto: false, ammoType: 'shells', adsFov: 58, recoil: 0.045
    },
    smg: {
      id: 'smg', name: 'Pistolet SMG-9', short: 'SMG-9', icon: '⚡',
      type: 'gun', damage: 15, structureMult: 1.45,
      fireRate: 12.5, range: 95, magSize: 35, reloadTime: 1.75,
      spread: 0.036, adsSpread: 0.017, pellets: 1, headshotMult: 1.6,
      auto: true, ammoType: 'light', adsFov: 56, recoil: 0.010
    },
    sniper: {
      id: 'sniper', name: 'Snajperka SR-50', short: 'SR-50', icon: '🎯',
      type: 'gun', damage: 78, structureMult: 1.6,
      fireRate: 0.68, range: 320, magSize: 5, reloadTime: 2.6,
      spread: 0.035, adsSpread: 0.0015, pellets: 1, headshotMult: 2.1,
      auto: false, ammoType: 'heavy', adsFov: 24, recoil: 0.055
    },
    // Ekskluzywne bronie dostępne TYLKO w Evencie Nowego Roku / Karnecie Nowego Roku!
    sylwester_x: {
      id: 'sylwester_x', name: 'Karabin Plazmowy „Sylwester-X”', short: 'Sylwester-X', icon: '✨',
      type: 'gun', damage: 34, structureMult: 1.85,
      fireRate: 9.2, range: 210, magSize: 40, reloadTime: 1.65,
      spread: 0.015, adsSpread: 0.004, pellets: 1, headshotMult: 1.9,
      auto: true, ammoType: 'medium', adsFov: 46, recoil: 0.010,
      eventOnly: true, tracerColor: 0x22d3ee,
      desc: 'Limitowany karabin plazmowy 2027 — ekstremalna celność i niszczenie osłon.'
    },
    fw_2027: {
      id: 'fw_2027', name: 'Wyrzutnia Fajerwerków „FW-2027”', short: 'FW-2027', icon: '🎇',
      type: 'gun', damage: 92, structureMult: 3.4,
      fireRate: 0.85, range: 145, magSize: 4, reloadTime: 2.4,
      spread: 0.018, adsSpread: 0.006, pellets: 1, headshotMult: 1.3,
      auto: false, ammoType: 'heavy', adsFov: 52, recoil: 0.048,
      eventOnly: true, explosiveRadius: 7.5, tracerColor: 0xfacc15,
      desc: 'Limitowana wyrzutnia fajerwerków — eksploduje kolorowym rozbłyskiem obszarowym!'
    }
  },

  GRENADE: {
    damage: 85,
    structureDamage: 260,
    radius: 12,
    fuseTime: 2.1,
    throwSpeed: 30,
    maxCarry: 6
  },

  MATERIALS: {
    wood:  { id: 'wood',  name: 'Drewno', icon: '🪵', hp: 150, color: 0x9c6644, accent: 0x7f4f24, css: '#c08552' },
    stone: { id: 'stone', name: 'Kamień', icon: '🪨', hp: 300, color: 0x7c8594, accent: 0x525b68, css: '#94a3b8' },
    metal: { id: 'metal', name: 'Metal',  icon: '🔩', hp: 500, color: 0x4b6584, accent: 0x33475b, css: '#60a5fa' }
  },

  BUILD_PIECES: {
    wall:      { id: 'wall',      name: 'Ściana',   key: 'F', icon: '🧱' },
    ramp:      { id: 'ramp',      name: 'Rampa',    key: 'Q', icon: '📐' },
    floor:     { id: 'floor',     name: 'Podłoga',  key: 'X', icon: '⬜' },
    barricade: { id: 'barricade', name: 'Barykada', key: 'T', icon: '🛡️' }
  },

  STORM_PHASES: [
    { wait: 35, shrink: 35, targetRadius: 155, dps: 2  },
    { wait: 28, shrink: 30, targetRadius: 100, dps: 4  },
    { wait: 22, shrink: 28, targetRadius: 55,  dps: 7  },
    { wait: 18, shrink: 25, targetRadius: 22,  dps: 12 },
    { wait: 14, shrink: 22, targetRadius: 4,   dps: 20 }
  ],

  POIS: [
    { id: 'baza',     name: 'Baza Wojskowa',    x: -85, z: -80, radius: 42, color: '#ef4444' },
    { id: 'magazyny', name: 'Magazyny Portowe', x: 95,  z: -65, radius: 40, color: '#f59e0b' },
    { id: 'wioska',   name: 'Wioska Leśna',     x: -75, z: 85,  radius: 40, color: '#22c55e' },
    { id: 'radar',    name: 'Stacja Radarowa',  x: 88,  z: 88,  radius: 36, color: '#38bdf8' },
    { id: 'most',     name: 'Ruiny Mostu',      x: 4,   z: 2,   radius: 34, color: '#a855f7' }
  ],

  DIFFICULTIES: {
    rekrut: {
      id: 'rekrut', name: 'Rekrut', badge: '🟢 Łatwy', color: '#22c55e',
      desc: 'Wolniejsza reakcja botów, większy rozrzut strzałów, rzadkie budowanie osłon.',
      goldMult: 1.0, rpMult: 1.0, diamondMult: 1.0,
      aimSpread: 0.145, reactionTime: 0.80, buildChance: 0.14, fireRateMult: 0.72, botSpeedMult: 0.90
    },
    weteran: {
      id: 'weteran', name: 'Weteran', badge: '🟡 Średni', color: '#eab308',
      desc: 'Lepsza celność, aktywne zbieranie łupów i budowanie ścian obronnych.',
      goldMult: 1.3, rpMult: 1.25, diamondMult: 1.2,
      aimSpread: 0.095, reactionTime: 0.52, buildChance: 0.34, fireRateMult: 0.88, botSpeedMult: 0.97
    },
    komandos: {
      id: 'komandos', name: 'Komandos', badge: '🟠 Trudny', color: '#f97316',
      desc: 'Szybka reakcja, częste osłony w walce, celne serie i flankowanie.',
      goldMult: 1.6, rpMult: 1.5, diamondMult: 1.5,
      aimSpread: 0.058, reactionTime: 0.34, buildChance: 0.56, fireRateMult: 1.02, botSpeedMult: 1.04
    },
    legenda: {
      id: 'legenda', name: 'Legenda', badge: '🔴 Ekstremalny', color: '#ef4444',
      desc: 'Elitarna celność, natychmiastowe stawianie osłon, maksymalne nagrody 2×!',
      goldMult: 2.0, rpMult: 1.8, diamondMult: 2.0,
      aimSpread: 0.032, reactionTime: 0.20, buildChance: 0.78, fireRateMult: 1.15, botSpeedMult: 1.10
    }
  },

  RANKS: [
    { id: 'braz3',    name: 'Brąz 3',     tier: 'bronze',  minRP: 100,  entryFee: 0,  icon: '🥉',     color: '#cd7f32', rewardGold: 0,   rewardDiamonds: 0 },
    { id: 'braz2',    name: 'Brąz 2',     tier: 'bronze',  minRP: 200,  entryFee: 4,  icon: '🥉',     color: '#d98a42', rewardGold: 20,  rewardDiamonds: 4 },
    { id: 'braz1',    name: 'Brąz 1',     tier: 'bronze',  minRP: 300,  entryFee: 6,  icon: '🥉',     color: '#e59952', rewardGold: 25,  rewardDiamonds: 5 },
    { id: 'srebro3',  name: 'Srebro 3',   tier: 'silver',  minRP: 400,  entryFee: 8,  icon: '🥈',     color: '#94a3b8', rewardGold: 35,  rewardDiamonds: 6 },
    { id: 'srebro2',  name: 'Srebro 2',   tier: 'silver',  minRP: 500,  entryFee: 10, icon: '🥈',     color: '#cbd5e1', rewardGold: 40,  rewardDiamonds: 6 },
    { id: 'srebro1',  name: 'Srebro 1',   tier: 'silver',  minRP: 600,  entryFee: 12, icon: '🥈',     color: '#e2e8f0', rewardGold: 45,  rewardDiamonds: 8 },
    { id: 'zloto3',   name: 'Złoto 3',    tier: 'gold',    minRP: 700,  entryFee: 15, icon: '🥇',     color: '#eab308', rewardGold: 55,  rewardDiamonds: 10, unlockOperator: 'sokol' },
    { id: 'zloto2',   name: 'Złoto 2',    tier: 'gold',    minRP: 800,  entryFee: 18, icon: '🥇',     color: '#facc15', rewardGold: 65,  rewardDiamonds: 10 },
    { id: 'zloto1',   name: 'Złoto 1',    tier: 'gold',    minRP: 900,  entryFee: 21, icon: '🥇',     color: '#fde047', rewardGold: 75,  rewardDiamonds: 12 },
    { id: 'diament3', name: '3 Diamenty', tier: 'diamond', minRP: 1000, entryFee: 24, icon: '💎💎💎', color: '#38bdf8', rewardGold: 90,  rewardDiamonds: 12, unlockOperator: 'widmo' },
    { id: 'diament2', name: '2 Diamenty', tier: 'diamond', minRP: 1100, entryFee: 28, icon: '💎💎',   color: '#22d3ee', rewardGold: 105, rewardDiamonds: 14 },
    { id: 'diament1', name: '1 Diament',  tier: 'diamond', minRP: 1200, entryFee: 32, icon: '💎',     color: '#67e8f9', rewardGold: 120, rewardDiamonds: 15 },
    { id: 'mistrz',   name: 'Mistrz',     tier: 'master',  minRP: 1300, entryFee: 36, icon: '👑',     color: '#c084fc', rewardGold: 200, rewardDiamonds: 20, unlockTitle: 'Mistrz Strefy' }
  ],

  // 16 Operatorów z unikalnym wyglądem 3D i pasywnymi bonusami
  OPERATORS: [
    {
      id: 'viper', name: 'Viper', role: 'Rekrut Taktyczny', rarity: 'common',
      currency: 'free', price: 0, unlockHint: 'Odblokowany od startu',
      passive: '+10% szybsze przeładowanie broni',
      bonuses: { reloadMult: 0.90 },
      colors: { armor: 0x3f6212, pants: 0x263318, helmet: 0x365314, visor: 0x38bdf8, accent: 0x84cc16, skin: 0xd6a67c },
      style: 'helmet'
    },
    {
      id: 'kruk', name: 'Kruk', role: 'Zwiadowca Leśny', rarity: 'common',
      currency: 'coins', price: 90, unlockHint: '90 zł',
      passive: '+25 zapasowej amunicji na start i +8% prędkości sprintu',
      bonuses: { startAmmo: 25, speedMult: 1.08 },
      colors: { armor: 0x334155, pants: 0x1e293b, helmet: 0x1e293b, visor: 0xef4444, accent: 0x22c55e, skin: 0xd2a27c },
      style: 'hood'
    },
    {
      id: 'bunkier', name: 'Bunkier', role: 'Inżynier Fortyfikacji', rarity: 'uncommon',
      currency: 'coins', price: 120, unlockHint: '120 zł lub Karnet Darmowy poz. 5',
      passive: '+30% surowców z kilofa i +15% HP stawianych osłon',
      bonuses: { harvestMult: 1.30, buildHpMult: 1.15 },
      colors: { armor: 0xb45309, pants: 0x451a03, helmet: 0xd97706, visor: 0xfef08a, accent: 0xf97316, skin: 0xc9936b },
      style: 'heavy'
    },
    {
      id: 'taran', name: 'Taran', role: 'Saper Szturmowy', rarity: 'uncommon',
      currency: 'coins', price: 160, unlockHint: '160 zł',
      passive: 'Start z +30 Kamienia i +25% obrażeń w budowle przeciwników',
      bonuses: { startStone: 30, structureDmgMult: 1.25 },
      colors: { armor: 0x713f12, pants: 0x292524, helmet: 0xa16207, visor: 0xfde047, accent: 0xeab308, skin: 0xc99c79 },
      style: 'juggernaut'
    },
    {
      id: 'cien', name: 'Cień', role: 'Zwiadowczyni', rarity: 'rare',
      currency: 'coins', price: 200, unlockHint: '200 zł',
      passive: '+10% prędkości sprintu i szybsze sterowanie spadochronem',
      bonuses: { speedMult: 1.10, glideMult: 1.25 },
      colors: { armor: 0x1e293b, pants: 0x0f172a, helmet: 0x0f172a, visor: 0x06b6d4, accent: 0x22d3ee, skin: 0xdfba9c },
      style: 'visor'
    },
    {
      id: 'grom', name: 'Grom', role: 'Szturmowiec Taktyczny', rarity: 'rare',
      currency: 'coins', price: 260, unlockHint: '260 zł',
      passive: '+15% szybsze przeładowanie i +10% szybkostrzelności broni',
      bonuses: { reloadMult: 0.85, fireRateMult: 1.10 },
      colors: { armor: 0x1e3a8a, pants: 0x0f172a, helmet: 0x1d4ed8, visor: 0x60a5fa, accent: 0x38bdf8, skin: 0xd6a67c },
      style: 'helmet'
    },
    {
      id: 'cyberx', name: 'Cyber-X', role: 'Haker Bojowy', rarity: 'epic',
      currency: 'diamonds', price: 20, unlockHint: '20 💎',
      passive: '+20% więcej Monet (zł) i XP z meczu + +20% zbierania surowców',
      bonuses: { matchCoinsMult: 1.20, matchXpMult: 1.20, harvestMult: 1.20 },
      colors: { armor: 0x0f172a, pants: 0x020617, helmet: 0x1e293b, visor: 0x4ade80, accent: 0x22d3ee, skin: 0xd8b494 },
      style: 'cyber'
    },
    {
      id: 'aegis', name: 'Aegis', role: 'Medyk Polowy', rarity: 'epic',
      currency: 'diamonds', price: 25, unlockHint: '25 💎 lub Karnet Premium poz. 8',
      passive: 'Apteczki i tarcze odnawiają +25% więcej HP/Tarczy',
      bonuses: { healMult: 1.25 },
      colors: { armor: 0xe2e8f0, pants: 0x334155, helmet: 0xf8fafc, visor: 0xef4444, accent: 0xef4444, skin: 0xd8a882 },
      style: 'medic'
    },
    {
      id: 'tytan', name: 'Tytan', role: 'Ciężki Kolos', rarity: 'epic',
      currency: 'diamonds', price: 35, unlockHint: '35 💎',
      passive: 'Start z +35 Tarczy i +25% HP wszystkich stawianych osłon',
      bonuses: { startShield: 35, buildHpMult: 1.25 },
      colors: { armor: 0x475569, pants: 0x1e293b, helmet: 0x64748b, visor: 0xf97316, accent: 0x94a3b8, skin: 0xc9936b },
      style: 'juggernaut'
    },
    {
      id: 'sokol', name: 'Sokół', role: 'Strzelec Wyborowy', rarity: 'epic',
      currency: 'diamonds', price: 40, unlockHint: '40 💎, Ranga Złoto 3 lub Karnet Premium poz. 14',
      passive: '+15% obrażeń w głowę (Headshot) i mniejszy rozrzut w ADS',
      bonuses: { headshotBonus: 1.15, adsSpreadMult: 0.78 },
      colors: { armor: 0x64748b, pants: 0x334155, helmet: 0x94a3b8, visor: 0x38bdf8, accent: 0xe2e8f0, skin: 0xd2a27c },
      style: 'hood'
    },
    {
      id: 'kobra', name: 'Kobra', role: 'Cichy Zabójca', rarity: 'epic',
      currency: 'diamonds', price: 50, unlockHint: '50 💎',
      passive: '+18% obrażeń w głowę (Headshot) i +12% prędkości ruchu',
      bonuses: { headshotBonus: 1.18, speedMult: 1.12 },
      colors: { armor: 0x064e3b, pants: 0x022c22, helmet: 0x065f46, visor: 0x34d399, accent: 0x10b981, skin: 0xd2a27c },
      style: 'hood'
    },
    {
      id: 'feniks', name: 'Feniks', role: 'Władca Ognia', rarity: 'legendary',
      currency: 'diamonds', price: 65, unlockHint: '65 💎',
      passive: 'Start z +3 granatami, +25% obrażeń od wybuchów i +10% obrażeń broni',
      bonuses: { extraGrenades: 3, explosiveMult: 1.25, damageMult: 1.10 },
      colors: { armor: 0x7f1d1d, pants: 0x450a0a, helmet: 0xb91c1c, visor: 0xfde047, accent: 0xf97316, skin: 0xd8a882 },
      style: 'exo'
    },
    {
      id: 'widmo', name: 'Widmo Zero', role: 'Komandos Elitarny', rarity: 'legendary',
      currency: 'diamonds', price: 75, unlockHint: '75 💎, Ranga 3 Diamenty lub Karnet Premium poz. 20',
      passive: 'Start meczu z +25 Tarczy, +40 Drewna i +8% obrażeń broni',
      bonuses: { startShield: 25, startWood: 40, damageMult: 1.08 },
      colors: { armor: 0x18181b, pants: 0x09090b, helmet: 0x27272a, visor: 0xc084fc, accent: 0xfacc15, skin: 0xc99c79 },
      style: 'exo'
    },
    {
      id: 'fajerwerk', name: 'Fajerwerk', role: 'Pirotechnik Nowego Roku', rarity: 'legendary',
      currency: 'event', price: 0, eventOnly: true,
      unlockHint: 'TYLKO Event Nowego Roku (31.12 – 31.01) / Karnet Nowego Roku poz. 8 — po styczniu nie do zdobycia!',
      passive: '+30% obrażeń granatów/fajerwerków, +2 granaty na start i +10% szybsze przeładowanie',
      bonuses: { extraGrenades: 2, explosiveMult: 1.30, reloadMult: 0.90 },
      colors: { armor: 0x991b1b, pants: 0x1e1b4b, helmet: 0xf59e0b, visor: 0xfef08a, accent: 0x38bdf8, skin: 0xd6a67c },
      style: 'exo'
    },
    {
      id: 'aurora', name: 'Aurora 2027', role: 'Królowa Lodu Nowego Roku', rarity: 'legendary',
      currency: 'event', price: 0, eventOnly: true,
      unlockHint: 'TYLKO Event Nowego Roku (31.12 – 31.01) / Karnet Nowego Roku poz. 12 — po styczniu nie do zdobycia!',
      passive: 'Start z +35 Tarczy, +50 Kamienia, +10% obrażeń broni i +25% leczenia',
      bonuses: { startShield: 35, startStone: 50, damageMult: 1.10, healMult: 1.25 },
      colors: { armor: 0x0284c7, pants: 0x1e1b4b, helmet: 0xe0f2fe, visor: 0xc084fc, accent: 0x38bdf8, skin: 0xe2c7b1 },
      style: 'cyber'
    },
    {
      id: 'chronos', name: 'Chronos 2027', role: 'Strażnik Nowego Roku', rarity: 'legendary',
      currency: 'event', price: 0, eventOnly: true,
      unlockHint: 'TYLKO Event Nowego Roku (31.12 – 31.01) / Karnet Nowego Roku poz. 20 — po styczniu nie do zdobycia!',
      passive: 'Start z +40 Tarczy, +60 Metalu, +12% obrażeń broni i +10% szybkości ruchu',
      bonuses: { startShield: 40, startMetal: 60, damageMult: 1.12, speedMult: 1.10 },
      colors: { armor: 0xf8fafc, pants: 0x0f172a, helmet: 0xfacc15, visor: 0x22d3ee, accent: 0xf59e0b, skin: 0xd8b494 },
      style: 'exo'
    }
  ],

  WEAPON_CAMOS: [
    { id: 'karbon',    name: 'Taktyczny Karbon', rarity: 'common',    currency: 'free',     price: 0,  bodyHex: 0x262932, accentHex: 0x475569, metalness: 0.4, css: 'linear-gradient(135deg,#262932,#475569)' },
    { id: 'pustynia',  name: 'Pustynna Burza',   rarity: 'uncommon',  currency: 'coins',    price: 80, bodyHex: 0xc29b61, accentHex: 0x7c5c32, metalness: 0.25, css: 'linear-gradient(135deg,#c29b61,#7c5c32)' },
    { id: 'neon',      name: 'Neon Cyber',       rarity: 'rare',      currency: 'diamonds', price: 12, bodyHex: 0x0f172a, accentHex: 0x06b6d4, metalness: 0.7, css: 'linear-gradient(135deg,#0f172a,#06b6d4)' },
    { id: 'szmaragd',  name: 'Szmaragdowy Grom', rarity: 'epic',      currency: 'diamonds', price: 18, bodyHex: 0x065f46, accentHex: 0x34d399, metalness: 0.75, css: 'linear-gradient(135deg,#065f46,#34d399)' },
    { id: 'smok',      name: 'Karmazynowy Smok', rarity: 'epic',      currency: 'diamonds', price: 22, bodyHex: 0x7f1d1d, accentHex: 0xf97316, metalness: 0.8, css: 'linear-gradient(135deg,#7f1d1d,#f97316)' },
    { id: 'zloto',     name: 'Złoto Mistrza',    rarity: 'legendary', currency: 'diamonds', price: 30, bodyHex: 0xd97706, accentHex: 0xfef08a, metalness: 0.92, css: 'linear-gradient(135deg,#b45309,#fde047)' },
    { id: 'ny_fajer',  name: 'Fajerwerk 2027',   rarity: 'legendary', currency: 'event',    price: 0,  eventOnly: true, bodyHex: 0x312e81, accentHex: 0xf43f5e, metalness: 0.9, css: 'linear-gradient(135deg,#312e81,#f43f5e,#facc15)' },
    { id: 'ny_szampan',name: 'Szampańskie Złoto',rarity: 'legendary', currency: 'event',    price: 0,  eventOnly: true, bodyHex: 0xfef3c7, accentHex: 0xd97706, metalness: 0.95, css: 'linear-gradient(135deg,#fef3c7,#f59e0b)' }
  ],

  PARACHUTE_SKINS: [
    { id: 'oliwka',    name: 'Oliwkowy Desant',    rarity: 'common',    currency: 'free',     price: 0,  primaryHex: 0x4d7c0f, stripeHex: 0xd9f99d, css: 'linear-gradient(135deg,#4d7c0f,#84cc16)' },
    { id: 'blysk',     name: 'Błękitna Błyskawica',rarity: 'uncommon',  currency: 'coins',    price: 70, primaryHex: 0x0284c7, stripeHex: 0xe0f2fe, css: 'linear-gradient(135deg,#0284c7,#38bdf8)' },
    { id: 'orzel',     name: 'Karmazynowy Orzeł',  rarity: 'rare',      currency: 'diamonds', price: 12, primaryHex: 0xb91c1c, stripeHex: 0xfef08a, css: 'linear-gradient(135deg,#b91c1c,#facc15)' },
    { id: 'sztorm',    name: 'Neonowy Sztorm',     rarity: 'epic',      currency: 'diamonds', price: 18, primaryHex: 0x6d28d9, stripeHex: 0x22d3ee, css: 'linear-gradient(135deg,#6d28d9,#22d3ee)' },
    { id: 'feniks',    name: 'Złoty Feniks',       rarity: 'legendary', currency: 'diamonds', price: 25, primaryHex: 0xd97706, stripeHex: 0xfef9c3, css: 'linear-gradient(135deg,#d97706,#fef08a)' },
    { id: 'ny_polnoc', name: 'Północ 2027',        rarity: 'legendary', currency: 'event',    price: 0,  eventOnly: true, primaryHex: 0x1e1b4b, stripeHex: 0xfacc15, css: 'linear-gradient(135deg,#1e1b4b,#facc15)' },
    { id: 'ny_krol',   name: 'Królewski Fajerwerk',rarity: 'legendary', currency: 'event',    price: 0,  eventOnly: true, primaryHex: 0xbe123c, stripeHex: 0x38bdf8, css: 'linear-gradient(135deg,#be123c,#38bdf8,#facc15)' }
  ],

  BATTLE_PASS_TIERS: [
    { tier: 1,  free: { type: 'coins', amount: 15, label: '15 zł', icon: '🪙' },                                  premium: { type: 'coins', amount: 45, label: '45 zł', icon: '🪙' } },
    { tier: 2,  free: null,                                                                                        premium: { type: 'diamonds', amount: 5, label: '5 💎', icon: '💎' } },
    { tier: 3,  free: { type: 'title', id: 'Rekrut', label: 'Tytuł [Rekrut]', icon: '🏷️' },                        premium: { type: 'camo', id: 'neon', label: 'Malowanie: Neon Cyber', icon: '🎨' } },
    { tier: 4,  free: { type: 'coins', amount: 20, label: '20 zł', icon: '🪙' },                                  premium: { type: 'coins', amount: 60, label: '60 zł', icon: '🪙' } },
    { tier: 5,  free: { type: 'operator', id: 'bunkier', label: 'Operator: Bunkier', icon: '🪖' },                 premium: { type: 'diamonds', amount: 6, label: '6 💎', icon: '💎' } },
    { tier: 6,  free: null,                                                                                        premium: { type: 'parachute', id: 'orzel', label: 'Spadochron: Karmazynowy Orzeł', icon: '🪂' } },
    { tier: 7,  free: { type: 'diamonds', amount: 3, label: '3 💎', icon: '💎' },                                  premium: { type: 'coins', amount: 75, label: '75 zł', icon: '🪙' } },
    { tier: 8,  free: null,                                                                                        premium: { type: 'operator', id: 'aegis', label: 'Operator 💎: Aegis', icon: '🩺' } },
    { tier: 9,  free: { type: 'camo', id: 'pustynia', label: 'Malowanie: Pustynna Burza', icon: '🎨' },            premium: { type: 'diamonds', amount: 7, label: '7 💎', icon: '💎' } },
    { tier: 10, free: { type: 'coins', amount: 35, label: '35 zł', icon: '🪙' },                                  premium: { type: 'camo', id: 'szmaragd', label: 'Malowanie: Szmaragdowy Grom', icon: '🎨' } },
    { tier: 11, free: null,                                                                                        premium: { type: 'coins', amount: 90, label: '90 zł', icon: '🪙' } },
    { tier: 12, free: { type: 'diamonds', amount: 4, label: '4 💎', icon: '💎' },                                  premium: { type: 'title', id: 'Elita', label: 'Tytuł [Elita]', icon: '⭐' } },
    { tier: 13, free: null,                                                                                        premium: { type: 'parachute', id: 'sztorm', label: 'Spadochron: Neonowy Sztorm', icon: '🪂' } },
    { tier: 14, free: { type: 'parachute', id: 'blysk', label: 'Spadochron: Błyskawica', icon: '🪂' },             premium: { type: 'operator', id: 'sokol', label: 'Operator 💎: Sokół', icon: '🦅' } },
    { tier: 15, free: { type: 'coins', amount: 45, label: '45 zł', icon: '🪙' },                                  premium: { type: 'diamonds', amount: 10, label: '10 💎', icon: '💎' } },
    { tier: 16, free: null,                                                                                        premium: { type: 'camo', id: 'smok', label: 'Malowanie: Karmazynowy Smok', icon: '🐉' } },
    { tier: 17, free: { type: 'diamonds', amount: 5, label: '5 💎', icon: '💎' },                                  premium: { type: 'coins', amount: 120, label: '120 zł', icon: '🪙' } },
    { tier: 18, free: { type: 'title', id: 'Weteran', label: 'Tytuł [Weteran]', icon: '🏷️' },                      premium: { type: 'parachute', id: 'feniks', label: 'Spadochron: Złoty Feniks', icon: '🔥' } },
    { tier: 19, free: { type: 'coins', amount: 55, label: '55 zł', icon: '🪙' },                                  premium: { type: 'camo', id: 'zloto', label: 'Malowanie: Złoto Mistrza', icon: '✨' } },
    { tier: 20, free: { type: 'diamonds', amount: 8, label: '8 💎 + 50 zł', icon: '💎', bonusCoins: 50 },          premium: { type: 'operator', id: 'widmo', label: 'Legenda: Widmo Zero + 37 💎 + 200 zł', icon: '👑', bonusDiamonds: 37, bonusCoins: 200, bonusTitle: 'Legenda' } }
  ],

  // NOWY KARNET NOWEGO ROKU (150 💎) — JESZCZE LEPSZE, LIMITOWANE NAGRODY EVENTOWE!
  NEW_YEAR_PASS_TIERS: [
    { tier: 1,  reward: { type: 'coins', amount: 100, label: '100 zł + 10 💎', icon: '🎆', bonusDiamonds: 10 } },
    { tier: 2,  reward: { type: 'title', id: 'Sylwester 2027', label: 'Limitowany Tytuł [Sylwester 2027]', icon: '🥂' } },
    { tier: 3,  reward: { type: 'camo', id: 'ny_fajer', label: 'Limitowane Malowanie: Fajerwerk 2027', icon: '🎨' } },
    { tier: 4,  reward: { type: 'diamonds', amount: 12, label: '12 💎 + 80 zł', icon: '💎', bonusCoins: 80 } },
    { tier: 5,  reward: { type: 'weapon', id: 'sylwester_x', label: 'LIMITOWANA BROŃ: Karabin Plazmowy „Sylwester-X”', icon: '✨' } },
    { tier: 6,  reward: { type: 'coins', amount: 140, label: '140 zł', icon: '🪙' } },
    { tier: 7,  reward: { type: 'parachute', id: 'ny_polnoc', label: 'Limitowany Spadochron: Północ 2027', icon: '🪂' } },
    { tier: 8,  reward: { type: 'operator', id: 'fajerwerk', label: 'LIMITOWANY OPERATOR: Pirotechnik „Fajerwerk”', icon: '🎆' } },
    { tier: 9,  reward: { type: 'diamonds', amount: 15, label: '15 💎', icon: '💎' } },
    { tier: 10, reward: { type: 'coins', amount: 180, label: '180 zł + 15 💎', icon: '🎁', bonusDiamonds: 15 } },
    { tier: 11, reward: { type: 'camo', id: 'ny_szampan', label: 'Limitowane Malowanie: Szampańskie Złoto', icon: '✨' } },
    { tier: 12, reward: { type: 'operator', id: 'aurora', label: 'LIMITOWANY OPERATOR: Królowa Lodu „Aurora 2027” + 18 💎', icon: '❄️', bonusDiamonds: 18 } },
    { tier: 13, reward: { type: 'coins', amount: 220, label: '220 zł', icon: '🪙' } },
    { tier: 14, reward: { type: 'weapon', id: 'fw_2027', label: 'LIMITOWANA BROŃ: Wyrzutnia Fajerwerków „FW-2027”', icon: '🎇' } },
    { tier: 15, reward: { type: 'diamonds', amount: 22, label: '22 💎 + 150 zł', icon: '💎', bonusCoins: 150 } },
    { tier: 16, reward: { type: 'parachute', id: 'ny_krol', label: 'Limitowany Spadochron: Królewski Fajerwerk', icon: '🪂' } },
    { tier: 17, reward: { type: 'coins', amount: 280, label: '280 zł', icon: '🪙' } },
    { tier: 18, reward: { type: 'diamonds', amount: 25, label: '25 💎', icon: '💎' } },
    { tier: 19, reward: { type: 'coins', amount: 350, label: '350 zł + 20 💎', icon: '🎉', bonusDiamonds: 20 } },
    { tier: 20, reward: { type: 'operator', id: 'chronos', label: 'MITYCZNY OPERATOR: Chronos 2027 + 35 💎 + 400 zł + [Król 2027]', icon: '👑', bonusDiamonds: 35, bonusCoins: 400, bonusTitle: 'Król 2027' } }
  ],

  CHALLENGE_POOL: [
    { id: 'kills_3',    title: 'Zlikwiduj 3 przeciwników',        stat: 'kills',     target: 3,   xp: 180, coins: 20, diamonds: 2 },
    { id: 'kills_6',    title: 'Zlikwiduj 6 przeciwników',        stat: 'kills',     target: 6,   xp: 260, coins: 35, diamonds: 4 },
    { id: 'build_8',    title: 'Postaw 8 osłon budowlanych',      stat: 'built',     target: 8,   xp: 160, coins: 18, diamonds: 2 },
    { id: 'chests_4',   title: 'Otwórz 4 skrzynie zaopatrzenia',  stat: 'chests',    target: 4,   xp: 170, coins: 20, diamonds: 2 },
    { id: 'dmg_350',    title: 'Zadaj 350 obrażeń w walce',       stat: 'damage',    target: 350, xp: 200, coins: 25, diamonds: 3 },
    { id: 'top10_1',    title: 'Dotrwaj do Top 10 w meczu',       stat: 'top10',     target: 1,   xp: 190, coins: 22, diamonds: 3 },
    { id: 'top3_1',     title: 'Zajmij miejsce na podium (Top 3)',stat: 'top3',      target: 1,   xp: 280, coins: 40, diamonds: 5 },
    { id: 'mats_120',   title: 'Wydobądź 120 surowców kilofem',   stat: 'harvested', target: 120, xp: 160, coins: 18, diamonds: 2 },
    { id: 'matches_2',  title: 'Rozegraj 2 mecze Battle Royale',  stat: 'matches',   target: 2,   xp: 150, coins: 20, diamonds: 2 }
  ],

  BOT_NAMES: [
    'Wilk_PL', 'Sokol99', 'Kobra', 'Tytan', 'Grom_X', 'ViperPL', 'Orzel07',
    'Szakal', 'Blysk', 'CichyStrzal', 'Huzar', 'Korsarz', 'Nord', 'Piorun',
    'Raptor', 'Sztorm', 'Zbrojny', 'Mlot', 'Skorpion', 'Fenix', 'Jastrzab',
    'Kruk', 'Bizon', 'Tygrys', 'Wicher', 'Delta', 'Alfa01', 'Omega',
    'Drakon', 'Nomad', 'Spartan', 'Duch', 'Kawaleria', 'Borsuk', 'Rycerz'
  ]
};
