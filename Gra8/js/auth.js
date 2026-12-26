// Gra8 - Strefa Zero 3D: System Logowania, Kont Graczy i Tablica Rankingu (Leaderboard)
window.BR = window.BR || {};

window.BR.Auth = (function () {
  // Nowa przestrzeń v2 — automatycznie czyści wszystkie stare/testowe konta z v1!
  const ACCOUNTS_KEY = 'strefaZero3D_accounts_v2';
  const SESSION_KEY = 'strefaZero3D_session_v2';
  const GUEST_KEY = 'strefaZero3D_guest_profile_v2';

  // Opcjonalni rywale sezonowi (domyślnie wyłączeni, żeby w rankingu były wyłącznie prawdziwe konta graczy!)
  const SEASON_RIVALS = [
    { username: 'MistrzKobra', title: 'Mistrz Strefy', rp: 1620, wins: 38, kills: 214, operator: 'widmo', isBot: true },
    { username: 'Orzel_PL',    title: 'Mistrz Strefy', rp: 1480, wins: 31, kills: 182, operator: 'widmo', isBot: true },
    { username: 'Tytan99',     title: 'Legenda',       rp: 1355, wins: 26, kills: 158, operator: 'sokol', isBot: true },
    { username: 'GromTaktyk',  title: 'Elita',         rp: 1160, wins: 19, kills: 121, operator: 'aegis', isBot: true },
    { username: 'WilkPolnocy', title: 'Elita',         rp: 1055, wins: 16, kills: 108, operator: 'widmo', isBot: true },
    { username: 'NocnyCien',   title: 'Weteran',       rp: 860,  wins: 11, kills: 84,  operator: 'cien',  isBot: true },
    { username: 'PiorunPL',    title: 'Weteran',       rp: 660,  wins: 8,  kills: 63,  operator: 'aegis', isBot: true },
    { username: 'Raptor77',    title: 'Rekrut',        rp: 480,  wins: 5,  kills: 44,  operator: 'bunkier', isBot: true },
    { username: 'Korsarz',     title: 'Rekrut',        rp: 345,  wins: 3,  kills: 29,  operator: 'bunkier', isBot: true },
    { username: 'Nordyk',      title: 'Rekrut',        rp: 225,  wins: 2,  kills: 19,  operator: 'viper', isBot: true }
  ];

  let currentSession = null;

  function wipeLegacyV1() {
    try {
      localStorage.removeItem('strefaZero3D_accounts_v1');
      localStorage.removeItem('strefaZero3D_session_v1');
      localStorage.removeItem('strefaZero3D_guest_profile_v1');
    } catch (e) {}
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveAccounts(accounts) {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch (e) {
      console.warn('Nie udało się zapisać kont:', e);
    }
  }

  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  async function hashPassword(password, salt) {
    const input = `${salt}::${password}::sz3d`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        return fallbackHash(input);
      }
    }
    return fallbackHash(input);
  }

  function normalizeKey(username) {
    return username.trim().toLowerCase();
  }

  function restoreSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed.isGuest) {
        currentSession = parsed;
        return currentSession;
      }
      const accounts = loadAccounts();
      const key = normalizeKey(parsed.username || '');
      if (accounts[key]) {
        currentSession = { username: accounts[key].username, key, isGuest: false };
        return currentSession;
      }
    } catch (e) {}
    return null;
  }

  function persistSession(session) {
    currentSession = session;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  return {
    init() {
      wipeLegacyV1();
      return restoreSession();
    },

    clearAllAccounts() {
      try {
        wipeLegacyV1();
        localStorage.removeItem(ACCOUNTS_KEY);
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(GUEST_KEY);
      } catch (e) {}
      currentSession = null;
    },

    getSession() {
      return currentSession;
    },

    getRecentUsernames() {
      const accounts = loadAccounts();
      return Object.values(accounts)
        .sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0))
        .slice(0, 6)
        .map(a => ({
          username: a.username,
          rp: (a.profile && a.profile.rp) || 100
        }));
    },

    async register(username, password) {
      const cleanName = (username || '').trim();
      if (cleanName.length < 3 || cleanName.length > 18) {
        return { ok: false, error: 'Nazwa gracza musi mieć od 3 do 18 znaków.' };
      }
      if (!/^[a-zA-Z0-9ąćęłńóśźżĄĆĘŁŃÓŚŹŻ _-]+$/.test(cleanName)) {
        return { ok: false, error: 'Dozwolone są tylko litery, cyfry, spacje, _ i -.' };
      }
      if (!password || password.length < 4) {
        return { ok: false, error: 'Hasło musi mieć co najmniej 4 znaki.' };
      }
      const accounts = loadAccounts();
      const key = normalizeKey(cleanName);
      if (accounts[key]) {
        return { ok: false, error: 'Konto o tej nazwie już istnieje. Zaloguj się!' };
      }

      const passHash = await hashPassword(password, key);
      const profile = window.BR.Progression.createDefaultProfile(cleanName);
      accounts[key] = {
        username: cleanName,
        passHash,
        createdAt: Date.now(),
        lastLogin: Date.now(),
        profile
      };
      saveAccounts(accounts);
      persistSession({ username: cleanName, key, isGuest: false });
      window.BR.Progression.loadFromProfile(profile);
      return { ok: true, username: cleanName };
    },

    async login(username, password) {
      const cleanName = (username || '').trim();
      const key = normalizeKey(cleanName);
      const accounts = loadAccounts();
      const acc = accounts[key];
      if (!acc) {
        return { ok: false, error: 'Nie znaleziono konta o tej nazwie.' };
      }
      const passHash = await hashPassword(password || '', key);
      if (passHash !== acc.passHash) {
        return { ok: false, error: 'Nieprawidłowe hasło.' };
      }
      acc.lastLogin = Date.now();
      saveAccounts(accounts);
      persistSession({ username: acc.username, key, isGuest: false });
      window.BR.Progression.loadFromProfile(acc.profile || window.BR.Progression.createDefaultProfile(acc.username));
      return { ok: true, username: acc.username };
    },

    loginAsGuest(customName) {
      const guestName = (customName && customName.trim().length >= 2) ? customName.trim().slice(0, 18) : 'Gość_Taktyk';
      let profile = null;
      try {
        const raw = localStorage.getItem(GUEST_KEY);
        if (raw) profile = JSON.parse(raw);
      } catch (e) {}
      if (!profile) {
        profile = window.BR.Progression.createDefaultProfile(guestName);
      } else {
        profile.username = guestName;
      }
      persistSession({ username: guestName, key: '__guest__', isGuest: true });
      window.BR.Progression.loadFromProfile(profile);
      return { ok: true, username: guestName };
    },

    logout() {
      persistSession(null);
    },

    saveProfile(profile) {
      if (!currentSession) return;
      if (currentSession.isGuest) {
        try { localStorage.setItem(GUEST_KEY, JSON.stringify(profile)); } catch (e) {}
        return;
      }
      const accounts = loadAccounts();
      const acc = accounts[currentSession.key];
      if (acc) {
        acc.profile = profile;
        acc.lastLogin = Date.now();
        saveAccounts(accounts);
      }
    },

    loadActiveProfile() {
      if (!currentSession) return null;
      if (currentSession.isGuest) {
        try {
          const raw = localStorage.getItem(GUEST_KEY);
          if (raw) return JSON.parse(raw);
        } catch (e) {}
        return window.BR.Progression.createDefaultProfile(currentSession.username);
      }
      const accounts = loadAccounts();
      const acc = accounts[currentSession.key];
      if (acc && acc.profile) return acc.profile;
      return window.BR.Progression.createDefaultProfile(currentSession.username);
    },

    getLeaderboard(sortBy = 'rp', includeSeasonalBots = false) {
      const entries = [];
      const accounts = loadAccounts();
      const activeKey = currentSession && !currentSession.isGuest ? currentSession.key : null;

      Object.entries(accounts).forEach(([key, acc]) => {
        const p = acc.profile || {};
        const st = p.stats || {};
        entries.push({
          username: acc.username,
          title: p.equippedTitle || '',
          rp: typeof p.rp === 'number' ? p.rp : 100,
          wins: st.wins || 0,
          kills: st.kills || 0,
          operator: p.equippedOperator || 'viper',
          isCurrent: key === activeKey,
          isLocal: true,
          isBot: false
        });
      });

      if (currentSession && currentSession.isGuest) {
        const gp = window.BR.Progression.getProfile();
        entries.push({
          username: gp.username + ' (Gość)',
          title: gp.equippedTitle || '',
          rp: gp.rp,
          wins: gp.stats.wins || 0,
          kills: gp.stats.kills || 0,
          operator: gp.equippedOperator || 'viper',
          isCurrent: true,
          isLocal: true,
          isBot: false
        });
      }

      if (includeSeasonalBots) {
        SEASON_RIVALS.forEach(r => {
          entries.push({ ...r, isCurrent: false, isLocal: false });
        });
      }

      entries.sort((a, b) => {
        if (sortBy === 'wins') return (b.wins - a.wins) || (b.rp - a.rp);
        if (sortBy === 'kills') return (b.kills - a.kills) || (b.rp - a.rp);
        return (b.rp - a.rp) || (b.wins - a.wins);
      });

      return entries.map((e, i) => ({ ...e, position: i + 1 }));
    }
  };
})();
