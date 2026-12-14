class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.coinStreak = 0;
    this.lastCoinTime = 0;
    this.musicTimer = null;
    this.musicStep = 0;
    this.isPlayingMusic = false;
    this.bgm = null;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSettings(sfx, music) {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!music) {
      this.pauseMusic();
    } else if (this.isPlayingMusic) {
      this.startMusic();
    }
  }

  playTone(freq, endFreq, duration, type = 'sine', volume = 0.14, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCoin() {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCoinTime < 450) {
      this.coinStreak = Math.min(10, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = nowMs;
    const base = 780 + this.coinStreak * 45;
    this.playTone(base, base * 1.48, 0.11, 'triangle', 0.12);
    this.playTone(base * 1.5, base * 2.0, 0.09, 'sine', 0.08, 0.045);
  }

  playJump() {
    this.playTone(230, 560, 0.16, 'sine', 0.13);
  }

  playRoll() {
    this.playTone(320, 120, 0.14, 'triangle', 0.11);
  }

  playLane() {
    this.playTone(280, 360, 0.06, 'sine', 0.07);
  }

  playPowerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.03, 0.14, 'triangle', 0.13, i * 0.055);
    });
  }

  playHoverboard() {
    this.playTone(180, 720, 0.24, 'sawtooth', 0.08);
    this.playTone(360, 960, 0.22, 'sine', 0.1, 0.06);
  }

  playShieldBreak() {
    this.playTone(640, 140, 0.28, 'sawtooth', 0.15);
    this.playTone(420, 90, 0.22, 'square', 0.09, 0.04);
  }

  playStumble() {
    this.playTone(170, 65, 0.22, 'sawtooth', 0.16);
  }

  playCrash() {
    this.playTone(140, 38, 0.42, 'sawtooth', 0.2);
    this.playTone(95, 30, 0.45, 'square', 0.14, 0.03);
  }

  playTrainHorn() {
    this.playTone(277, 265, 0.36, 'sawtooth', 0.07);
    this.playTone(349, 336, 0.36, 'sawtooth', 0.06, 0.01);
  }

  playClick() {
    this.playTone(540, 680, 0.05, 'sine', 0.09);
  }

  ensureBgm() {
    if (!this.bgm && typeof Audio !== 'undefined') {
      this.bgm = new Audio(`${import.meta.env.BASE_URL}music.mp3`);
      this.bgm.loop = true;
      this.bgm.volume = 0.45;
    }
    return this.bgm;
  }

  startMusic(reset = false) {
    if (!this.musicEnabled) return;
    const bgm = this.ensureBgm();
    if (!bgm) return;
    this.isPlayingMusic = true;
    if (reset) {
      bgm.currentTime = 0;
    }
    const p = bgm.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  }

  pauseMusic() {
    this.isPlayingMusic = false;
    if (this.bgm) {
      this.bgm.pause();
    }
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
    }
  }
}

export const sound = new SoundEngine();
