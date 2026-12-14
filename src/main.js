import './style.css';
import {
  CHARACTERS,
  TEXTS,
  UPGRADES,
  loadSaveData,
  writeSaveData,
} from './game/constants.js';
import { sound } from './game/audio.js';
import { AssetLibrary } from './game/assets.js';
import { GameEngine } from './game/engine.js';

let save = loadSaveData();
let shopTab = 'characters';
let engine = null;
let toastTimer = null;
let lastTapTime = 0;
let gameOverTime = 0;

const $ = (id) => document.getElementById(id);

function t(key) {
  return (TEXTS[save.lang] || TEXTS.ar)[key] || key;
}

function applyLanguage() {
  const isAr = save.lang === 'ar';
  document.documentElement.lang = save.lang;
  document.documentElement.dir = isAr ? 'rtl' : 'ltr';
  document.title = t('title');

  $('loading-title').textContent = t('title');
  $('loading-text').textContent = t('loading');
  $('menu-title').textContent = t('title');
  $('menu-subtitle').textContent = t('subtitle');
  $('btn-play').textContent = `${t('play')} ▶`;
  $('btn-shop').textContent = `${t('shop')} 🛒`;
  $('controls-title').textContent = t('controlsTitle');
  $('controls-desc').textContent = t('controlsDesc');
  $('btn-lang').textContent = t('langSwitch');

  $('pause-title').textContent = t('paused');
  $('btn-resume').textContent = `${t('resume')} ▶`;
  $('btn-pause-restart').textContent = `${t('restart')} ↻`;
  $('btn-pause-home').textContent = `${t('home')} 🏠`;

  $('gameover-title').textContent = t('gameOver');
  $('lbl-run-score').textContent = t('score');
  $('lbl-best-score').textContent = t('best');
  $('lbl-run-coins').textContent = t('coins');
  $('new-record-badge').textContent = `🏆 ${t('newRecord')}`;
  $('btn-saveme').textContent = `🔑 ${t('saveMe')}`;
  $('btn-restart').textContent = `${t('restart')} ↻`;
  $('btn-home').textContent = `${t('home')} 🏠`;

  $('shop-title').textContent = t('shop');
  $('tab-characters').textContent = t('charactersTab');
  $('tab-upgrades').textContent = t('upgradesTab');
  $('tab-items').textContent = t('itemsTab');

  syncTopbar();
  if (!$('shop-screen').classList.contains('hidden')) {
    renderShop();
  }
}

function syncTopbar() {
  $('total-coins').textContent = save.coins;
  $('total-keys').textContent = save.keys;
  $('total-boards').textContent = save.hoverboards;
  $('best-score-top').textContent = save.highScore;
  $('btn-sfx').textContent = save.sfxEnabled ? '🔊' : '🔇';
  $('btn-music').textContent = save.musicEnabled ? '🎵' : '🔕';
  $('hud-boards-count').textContent = save.hoverboards;
  $('hud-shields-count').textContent = save.gearShields;
  $('hud-headstarts-count').textContent = save.gearHeadstarts;
  $('hud-boosters-count').textContent = save.gearBoosters;
  $('hud-magnets-count').textContent = save.gearMagnets;

  $('btn-hoverboard').disabled = save.hoverboards <= 0;
  $('btn-gear-shield').disabled = save.gearShields <= 0;
  $('btn-gear-headstart').disabled = save.gearHeadstarts <= 0;
  $('btn-gear-booster').disabled = save.gearBoosters <= 0;
  $('btn-gear-magnet').disabled = save.gearMagnets <= 0;
}

function showToast(msg) {
  const el = $('pickup-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}

function updateHud(data) {
  $('hud-score').textContent = String(data.score).padStart(6, '0');
  $('hud-mult').textContent = `×${data.multiplier}`;
  $('run-coins').textContent = data.coins;
  $('run-keys').textContent = data.keys;
  $('hud-boards-count').textContent = save.hoverboards;

  const activeDefs = [
    { key: 'jetpack', icon: '🚀', label: t('powerJetpack'), color: '#ff5e3a', max: 14 },
    { key: 'magnet', icon: '🧲', label: t('powerMagnet'), color: '#ef4444', max: 18 },
    { key: 'multiplier', icon: '⚡', label: t('powerMultiplier'), color: '#3b82f6', max: 18 },
    { key: 'sneakers', icon: '👟', label: t('powerSneakers'), color: '#10b981', max: 18 },
    { key: 'shield', icon: '🛡️', label: t('powerShield'), color: '#0ea5e9', max: 20 },
    { key: 'turbo', icon: '🔥', label: t('powerTurbo'), color: '#d946ef', max: 12 },
    { key: 'slowmo', icon: '⏳', label: t('powerSlowmo'), color: '#8b5cf6', max: 16 },
    { key: 'coinstorm', icon: '💰', label: t('powerCoinStorm'), color: '#f59e0b', max: 16 },
    { key: 'hoverboard', icon: '🛹', label: t('powerBoard'), color: '#22d3ee', max: 12 },
  ];

  const list = $('powerups-list');
  list.innerHTML = '';
  for (const d of activeDefs) {
    const rem = data.timers[d.key] || 0;
    if (rem <= 0) continue;
    const pct = Math.min(100, (rem / d.max) * 100);
    const chip = document.createElement('div');
    chip.className = 'powerup-chip';
    chip.innerHTML = `
      <span>${d.icon}</span>
      <div class="powerup-chip-bar">
        <div class="powerup-chip-fill" style="width:${pct}%;background:${d.color}"></div>
      </div>
      <small>${rem.toFixed(1)}s</small>
    `;
    list.appendChild(chip);
  }
}

function showMenu() {
  $('menu-topbar').classList.remove('hidden');
  $('menu-screen').classList.remove('hidden');
  $('hud').classList.add('hidden');
  $('pause-screen').classList.add('hidden');
  $('gameover-screen').classList.add('hidden');
  syncTopbar();
}

function startRun() {
  sound.playClick();
  $('menu-topbar').classList.add('hidden');
  $('menu-screen').classList.add('hidden');
  $('pause-screen').classList.add('hidden');
  $('gameover-screen').classList.add('hidden');
  $('shop-screen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  engine.startRun(save);
}

function renderShop() {
  const container = $('shop-content');
  container.innerHTML = '';
  const isAr = save.lang === 'ar';

  if (shopTab === 'characters') {
    for (const ch of CHARACTERS) {
      const unlocked = ch.price === 0 || save.unlockedChars.includes(ch.id);
      const selected = save.selectedChar === ch.id;
      const item = document.createElement('div');
      item.className = 'shop-item';

      let btnLabel = `${ch.price} <span class="coin-glyph"></span>`;
      let btnClass = 'shop-action-btn';
      let disabled = false;

      if (selected) {
        btnLabel = t('selected');
        btnClass += ' selected';
      } else if (unlocked) {
        btnLabel = t('select');
        btnClass += ' select';
      } else if (save.coins < ch.price) {
        disabled = true;
      }

      item.innerHTML = `
        <div class="shop-item-info">
          <div class="shop-item-icon" style="border:2px solid ${ch.badgeColor}">${ch.emoji || '🏃'}</div>
          <div>
            <div class="shop-item-title">${isAr ? ch.nameAr : ch.nameEn}</div>
            <div class="shop-item-desc">${isAr ? ch.descAr : ch.descEn}</div>
          </div>
        </div>
        <button class="${btnClass}" ${disabled ? 'disabled' : ''}>${btnLabel}</button>
      `;

      item.querySelector('button').addEventListener('click', () => {
        if (selected) return;
        sound.playClick();
        if (unlocked) {
          save.selectedChar = ch.id;
          engine.setCharacter(ch.id);
        } else if (save.coins >= ch.price) {
          save.coins -= ch.price;
          save.unlockedChars.push(ch.id);
          save.selectedChar = ch.id;
          engine.setCharacter(ch.id);
          sound.playPowerup();
        }
        writeSaveData(save);
        syncTopbar();
        renderShop();
      });

      container.appendChild(item);
    }
  } else if (shopTab === 'upgrades') {
    for (const up of UPGRADES) {
      const lvl = save.upgrades[up.id] || 0;
      const maxed = lvl >= up.maxLevel;
      const cost = maxed ? 0 : up.costs[lvl];
      const disabled = maxed || save.coins < cost;

      let dotsHtml = '';
      for (let i = 0; i < up.maxLevel; i++) {
        dotsHtml += `<span class="level-dot ${i < lvl ? 'filled' : ''}"></span>`;
      }

      const item = document.createElement('div');
      item.className = 'shop-item';
      item.innerHTML = `
        <div class="shop-item-info">
          <div class="shop-item-icon" style="border:2px solid ${up.color}">${up.icon}</div>
          <div>
            <div class="shop-item-title">${isAr ? up.nameAr : up.nameEn} (${t('level')} ${lvl}/${up.maxLevel})</div>
            <div class="shop-item-desc">${isAr ? up.descAr : up.descEn}</div>
            <div class="level-dots">${dotsHtml}</div>
          </div>
        </div>
        <button class="shop-action-btn" ${disabled ? 'disabled' : ''}>${maxed ? t('maxed') : `${cost} <span class="coin-glyph"></span>`}</button>
      `;

      item.querySelector('button').addEventListener('click', () => {
        if (maxed || save.coins < cost) return;
        save.coins -= cost;
        save.upgrades[up.id] = lvl + 1;
        sound.playPowerup();
        writeSaveData(save);
        syncTopbar();
        renderShop();
      });

      container.appendChild(item);
    }
  } else {
    let rewardMsg = '';
    const items = [
      {
        icon: '🛹',
        title: t('buyBoardTitle'),
        desc: t('buyBoardDesc'),
        count: save.hoverboards,
        price: 0,
        onBuy: () => { save.hoverboards += 1; },
      },
      {
        icon: '🔑',
        title: t('buyKeyTitle'),
        desc: t('buyKeyDesc'),
        count: save.keys,
        price: 0,
        onBuy: () => { save.keys += 1; },
      },
      {
        icon: '🛡️',
        title: t('buyShieldTitle'),
        desc: t('buyShieldDesc'),
        count: save.gearShields,
        price: 0,
        onBuy: () => { save.gearShields += 1; },
      },
      {
        icon: '🚀',
        title: t('buyHeadstartTitle'),
        desc: t('buyHeadstartDesc'),
        count: save.gearHeadstarts,
        price: 0,
        onBuy: () => { save.gearHeadstarts += 1; },
      },
      {
        icon: '⚡',
        title: t('buyBoosterTitle'),
        desc: t('buyBoosterDesc'),
        count: save.gearBoosters,
        price: 0,
        onBuy: () => { save.gearBoosters += 1; },
      },
      {
        icon: '🧲',
        title: t('buyMagnetTitle'),
        desc: t('buyMagnetDesc'),
        count: save.gearMagnets,
        price: 0,
        onBuy: () => { save.gearMagnets += 1; },
      },
      {
        icon: '🎁',
        title: t('buyBoxTitle'),
        desc: t('buyBoxDesc'),
        price: 0,
        onBuy: () => {
          const r = Math.random();
          if (r < 0.55) {
            const c = 35 + Math.floor(Math.random() * 105);
            save.coins += c;
            rewardMsg = `🎁 +${c} 💰`;
          } else if (r < 0.8) {
            save.hoverboards += 3;
            rewardMsg = `🎁 +3 🛹`;
          } else {
            save.keys += 1;
            rewardMsg = `🎁 +1 🔑`;
          }
        },
      },
      {
        icon: '💎',
        title: t('buyPackTitle'),
        desc: t('buyPackDesc'),
        price: 0,
        onBuy: () => {
          save.hoverboards += 5;
          save.keys += 2;
          save.gearShields += 2;
          save.gearHeadstarts += 2;
          save.gearMagnets += 2;
        },
      },
    ];
    for (const it of items) {
      const el = document.createElement('div');
      el.className = 'shop-item';
      const countBadge = typeof it.count === 'number' ? ` (${t('owned')}: ${it.count})` : '';
      const isFree = it.price === 0;
      const btnText = isFree ? t('free') : `${it.price} <span class="coin-glyph"></span>`;
      const btnCls = isFree ? 'shop-action-btn select' : 'shop-action-btn';
      el.innerHTML = `
        <div class="shop-item-info">
          <div class="shop-item-icon">${it.icon}</div>
          <div>
            <div class="shop-item-title">${it.title}${countBadge}</div>
            <div class="shop-item-desc">${it.desc}</div>
          </div>
        </div>
        <button class="${btnCls}" ${!isFree && save.coins < it.price ? 'disabled' : ''}>${btnText}</button>
      `;
      el.querySelector('button').addEventListener('click', () => {
        if (save.coins < it.price) return;
        save.coins -= it.price;
        rewardMsg = '';
        it.onBuy();
        sound.playPowerup();
        writeSaveData(save);
        syncTopbar();
        renderShop();
        if (rewardMsg) {
          const banner = document.createElement('div');
          banner.className = 'shop-reward-banner';
          banner.textContent = rewardMsg;
          container.prepend(banner);
        }
      });
      container.appendChild(el);
    }
  }
}

function setupControls() {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (engine.state === 'playing') {
        engine.pause();
        $('pause-screen').classList.remove('hidden');
      } else if (engine.state === 'paused') {
        engine.resume();
        $('pause-screen').classList.add('hidden');
      }
      return;
    }

    if (e.code === 'Space') {
      if (engine.state === 'gameover' && performance.now() - gameOverTime > 300) {
        startRun();
        return;
      }
      if (engine.state === 'menu' && $('shop-screen').classList.contains('hidden')) {
        startRun();
        return;
      }
    }

    if (engine.state !== 'playing') return;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.handleAction('left');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.handleAction('right');
    else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') engine.handleAction('jump');
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') engine.handleAction('roll');
    else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      engine.handleAction('hoverboard');
    } else if (e.code === 'KeyR') engine.handleAction('gear_shield');
    else if (e.code === 'KeyQ') engine.handleAction('gear_headstart');
    else if (e.code === 'KeyF') engine.handleAction('gear_booster');
    else if (e.code === 'KeyG') engine.handleAction('gear_magnet');
  });

  // Unified Pointer swipe controls (prevents mobile touch+mouse double-firing)
  const canvasWrap = $('canvas-container');
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let triggered = false;

  const trySwipe = (x, y) => {
    if (triggered || engine.state !== 'playing') return;
    const dx = x - startX;
    const dy = y - startY;
    const threshold = 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    triggered = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      engine.handleAction(dx > 0 ? 'right' : 'left');
    } else {
      engine.handleAction(dy < 0 ? 'jump' : 'roll');
    }
  };

  canvasWrap.addEventListener('pointerdown', (e) => {
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    triggered = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointerId) return;
    trySwipe(e.clientX, e.clientY);
  });

  const endPointer = (e) => {
    if (e.pointerId !== activePointerId) return;
    if (!triggered && engine.state === 'playing') {
      // Catch ultra-fast flicks that lift before pointermove fires threshold
      trySwipe(e.clientX, e.clientY);
    }
    if (!triggered && engine.state === 'playing') {
      const now = performance.now();
      if (now - lastTapTime < 280) {
        engine.handleAction('hoverboard');
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    }
    activePointerId = null;
  };

  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  // Auto-pause if player switches mobile apps/tabs mid-run
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine && engine.state === 'playing') {
      engine.pause();
      $('pause-screen').classList.remove('hidden');
    }
  });
}

function wireUI() {
  $('btn-play').addEventListener('click', startRun);
  $('btn-restart').addEventListener('click', startRun);
  $('btn-pause-restart').addEventListener('click', startRun);

  $('btn-pause').addEventListener('click', () => {
    if (engine.state === 'playing') {
      sound.playClick();
      engine.pause();
      $('pause-screen').classList.remove('hidden');
    }
  });

  $('btn-resume').addEventListener('click', () => {
    sound.playClick();
    $('pause-screen').classList.add('hidden');
    engine.resume();
  });

  const goHome = () => {
    sound.playClick();
    engine.returnToMenu();
    showMenu();
  };
  $('btn-pause-home').addEventListener('click', goHome);
  $('btn-home').addEventListener('click', goHome);

  $('btn-hoverboard').addEventListener('click', () => {
    engine.handleAction('hoverboard');
  });
  $('btn-gear-shield').addEventListener('click', () => engine.handleAction('gear_shield'));
  $('btn-gear-headstart').addEventListener('click', () => engine.handleAction('gear_headstart'));
  $('btn-gear-booster').addEventListener('click', () => engine.handleAction('gear_booster'));
  $('btn-gear-magnet').addEventListener('click', () => engine.handleAction('gear_magnet'));

  $('btn-saveme').addEventListener('click', () => {
    if (save.keys <= 0) return;
    save.keys -= 1;
    writeSaveData(save);
    syncTopbar();
    $('gameover-screen').classList.add('hidden');
    engine.reviveWithKey();
  });

  $('btn-shop').addEventListener('click', () => {
    sound.playClick();
    $('shop-screen').classList.remove('hidden');
    renderShop();
  });

  $('btn-close-shop').addEventListener('click', () => {
    sound.playClick();
    $('shop-screen').classList.add('hidden');
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playClick();
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      shopTab = btn.dataset.tab;
      renderShop();
    });
  });

  $('btn-lang').addEventListener('click', () => {
    sound.playClick();
    save.lang = save.lang === 'ar' ? 'en' : 'ar';
    writeSaveData(save);
    applyLanguage();
  });

  $('btn-sfx').addEventListener('click', () => {
    save.sfxEnabled = !save.sfxEnabled;
    sound.setSettings(save.sfxEnabled, save.musicEnabled);
    sound.playClick();
    writeSaveData(save);
    syncTopbar();
  });

  $('btn-music').addEventListener('click', () => {
    save.musicEnabled = !save.musicEnabled;
    sound.setSettings(save.sfxEnabled, save.musicEnabled);
    if (save.musicEnabled) sound.startMusic();
    sound.playClick();
    writeSaveData(save);
    syncTopbar();
  });

  // Unlock WebAudio + background music on first mobile/desktop gesture
  const unlockBgm = () => {
    sound.ensureCtx();
    if (save.musicEnabled) sound.startMusic();
    window.removeEventListener('touchend', unlockBgm);
    window.removeEventListener('click', unlockBgm);
    window.removeEventListener('keydown', unlockBgm);
  };
  window.addEventListener('touchend', unlockBgm, { once: true });
  window.addEventListener('click', unlockBgm, { once: true });
  window.addEventListener('keydown', unlockBgm, { once: true });
}

async function boot() {
  sound.setSettings(save.sfxEnabled, save.musicEnabled);
  applyLanguage();

  const assets = new AssetLibrary();
  await assets.loadAll((p) => {
    const pct = Math.round(p * 100);
    $('loading-bar').style.width = `${pct}%`;
    $('loading-pct').textContent = `${pct}%`;
  });

  engine = new GameEngine($('canvas-container'), assets, sound, {
    onHudUpdate: updateHud,
    onRequestHoverboard: () => {
      if (save.hoverboards <= 0 || engine.player.timers.hoverboard > 0) return false;
      save.hoverboards -= 1;
      writeSaveData(save);
      syncTopbar();
      return true;
    },
    onRequestGear: (type) => {
      const map = {
        shield: ['gearShields', 'shield'],
        headstart: ['gearHeadstarts', 'jetpack'],
        booster: ['gearBoosters', 'multiplier'],
        magnet: ['gearMagnets', 'magnet'],
      };
      const entry = map[type];
      if (!entry) return false;
      const [saveKey, timerKey] = entry;
      if ((save[saveKey] || 0) <= 0 || engine.player.timers[timerKey] > 0) return false;
      save[saveKey] -= 1;
      writeSaveData(save);
      syncTopbar();
      return true;
    },
    onPickupToast: (type, amount) => {
      const map = {
        jetpack: `🚀 ${t('powerJetpack')}!`,
        magnet: `🧲 ${t('powerMagnet')}!`,
        multiplier: `⚡ ${t('powerMultiplier')}!`,
        sneakers: `👟 ${t('powerSneakers')}!`,
        shield: `🛡️ ${t('powerShield')}!`,
        turbo: `🔥 ${t('powerTurbo')}!`,
        slowmo: `⏳ ${t('powerSlowmo')}!`,
        coinstorm: `💰 ${t('powerCoinStorm')}!`,
        key: `🔑 +1`,
        mystery: `🎁 ${t('mysteryReward')} +${amount}`,
      };
      if (map[type]) showToast(map[type]);
    },
    onGameOver: ({ reason, score, coins, keys }) => {
      gameOverTime = performance.now();
      save.coins += coins;
      save.keys += keys;
      let isRecord = false;
      if (score > save.highScore) {
        save.highScore = score;
        isRecord = true;
      }
      writeSaveData(save);
      syncTopbar();

      $('gameover-reason').textContent = reason === 'caught' ? t('caught') : t('crashed');
      $('go-score').textContent = score;
      $('go-best').textContent = save.highScore;
      $('go-coins').textContent = `+${coins}`;
      $('new-record-badge').classList.toggle('hidden', !isRecord);
      $('btn-saveme').classList.toggle('hidden', save.keys <= 0);
      $('gameover-screen').classList.remove('hidden');
    },
  });

  engine.setCharacter(save.selectedChar);
  wireUI();
  setupControls();

  $('loading-screen').classList.add('hidden');
  showMenu();
}

boot();
