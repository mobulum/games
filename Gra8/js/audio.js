// Gra8 - Strefa Zero 3D: Proceduralny syntezator Web Audio API
window.BR = window.BR || {};

window.BR.Audio = (function () {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      noiseBuffer = createNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(c) {
    const length = c.sampleRate * 1.2;
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function playTone(freq, endFreq, duration, type, volume, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function playNoise(duration, filterFreq, filterType, volume, delay = 0) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 1000, t);
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(val) { muted = !!val; },
    isMuted() { return muted; },
    playClick() { playTone(620, 440, 0.05, 'triangle', 0.08); },
    playShot(weaponId, distScale = 1) {
      const vol = Math.max(0.02, Math.min(1, distScale));
      if (weaponId === 'shotgun') {
        playNoise(0.24, 520, 'lowpass', 0.32 * vol);
        playTone(135, 36, 0.2, 'sawtooth', 0.25 * vol);
      } else if (weaponId === 'sniper') {
        playNoise(0.32, 950, 'bandpass', 0.36 * vol);
        playTone(180, 32, 0.28, 'sawtooth', 0.28 * vol);
      } else if (weaponId === 'smg') {
        playNoise(0.08, 1600, 'bandpass', 0.16 * vol);
        playTone(290, 95, 0.06, 'square', 0.11 * vol);
      } else if (weaponId === 'pickaxe') {
        playNoise(0.09, 1200, 'highpass', 0.14 * vol);
        playTone(320, 140, 0.09, 'triangle', 0.12 * vol);
      } else {
        playNoise(0.13, 1250, 'bandpass', 0.24 * vol);
        playTone(210, 65, 0.11, 'sawtooth', 0.16 * vol);
      }
    },
    playReload() {
      playTone(300, 420, 0.07, 'square', 0.07, 0);
      playTone(460, 620, 0.08, 'square', 0.08, 0.14);
    },
    playHit(isHeadshot, isKill) {
      if (isKill) {
        playTone(540, 880, 0.12, 'triangle', 0.18, 0);
        playTone(880, 1240, 0.16, 'triangle', 0.18, 0.08);
      } else if (isHeadshot) {
        playTone(1150, 1620, 0.08, 'sine', 0.18);
      } else {
        playTone(760, 520, 0.055, 'triangle', 0.14);
      }
    },
    playHarvest(matType) {
      if (matType === 'metal') {
        playTone(740, 480, 0.12, 'square', 0.13);
        playNoise(0.08, 2200, 'highpass', 0.10);
      } else if (matType === 'stone') {
        playTone(210, 110, 0.11, 'triangle', 0.16);
        playNoise(0.10, 800, 'bandpass', 0.14);
      } else {
        playTone(280, 145, 0.10, 'triangle', 0.16);
        playNoise(0.08, 650, 'lowpass', 0.12);
      }
    },
    playBuild() {
      playTone(240, 420, 0.07, 'triangle', 0.14);
      playTone(420, 560, 0.06, 'sine', 0.10, 0.04);
    },
    playBreak() {
      playNoise(0.22, 600, 'lowpass', 0.22);
      playTone(140, 48, 0.18, 'sawtooth', 0.14);
    },
    playExplosion(distScale = 1) {
      const vol = Math.max(0.05, Math.min(1, distScale));
      playNoise(0.55, 280, 'lowpass', 0.42 * vol);
      playTone(95, 22, 0.50, 'sawtooth', 0.34 * vol);
    },
    playChest() {
      playTone(440, 554, 0.11, 'sine', 0.14, 0);
      playTone(554, 659, 0.11, 'sine', 0.14, 0.08);
      playTone(659, 880, 0.18, 'triangle', 0.16, 0.16);
    },
    playHeal() {
      playTone(392, 587, 0.22, 'sine', 0.12, 0);
      playTone(587, 784, 0.25, 'sine', 0.12, 0.12);
    },
    playDamageTaken() {
      playTone(140, 68, 0.14, 'sawtooth', 0.18);
      playNoise(0.12, 420, 'lowpass', 0.15);
    },
    playRankUp() {
      [523, 659, 784, 1046].forEach((f, idx) => {
        playTone(f, f * 1.02, 0.22, 'triangle', 0.15, idx * 0.09);
      });
    },
    playVictory() {
      [440, 554, 659, 880, 1108].forEach((f, idx) => {
        playTone(f, f, 0.28, 'triangle', 0.16, idx * 0.1);
      });
    }
  };
})();
