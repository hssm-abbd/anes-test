import * as THREE from 'three';
import {
  BASE_SPEED,
  MAX_SPEED,
  SPEED_ACCEL,
  TRAIN_HEIGHT,
  UPGRADES,
} from './constants.js';
import { WorldManager } from './world.js';
import { PlayerController } from './player.js';
import { ParticleSystem } from './particles.js';

export class GameEngine {
  constructor(container, assets, audio, callbacks) {
    this.container = container;
    this.assets = assets;
    this.audio = audio;
    this.callbacks = callbacks;

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.runKeys = 0;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.prevLane = 1;
    this.lastHudSync = 0;

    this.initThree();
    this.particles = new ParticleSystem(this.scene);
    this.world = new WorldManager(this.scene, this.assets);
    this.world.init();

    this.player = new PlayerController(this.scene, this.assets, this.particles, this.audio);

    this.clock = new THREE.Clock();
    this.animFrameId = null;

    this.onResize = this.handleResize.bind(this);
    this.onOrient = () => setTimeout(this.onResize, 120);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrient);
    this.loop();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5ec8ff);
    this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0082);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 260);
    this.camera.position.set(0, 4.4, 7.6);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    // Bright sunny arcade lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
    sun.position.set(18, 32, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 95;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -28;
    this.scene.add(sun);

    // Warm sun disc in the horizon sky
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(14, 32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
    );
    sunDisc.position.set(22, 34, -180);
    this.scene.add(sunDisc);
  }

  handleResize() {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setCharacter(charId) {
    this.player.setCharacter(charId);
  }

  getUpgradeDuration(id, save) {
    const cfg = UPGRADES.find((u) => u.id === id);
    if (!cfg) return 10;
    const lvl = (save.upgrades && save.upgrades[id]) || 0;
    return cfg.baseDuration + lvl * cfg.stepDuration;
  }

  startRun(save) {
    this.saveRef = save;
    this.state = 'playing';
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.runKeys = 0;
    this.shakeTime = 0;
    this.prevLane = 1;

    this.particles.clear();
    this.world.reset();
    this.player.reset();
    this.audio.startMusic();
    this.emitHud();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.pauseMusic();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.clock.getDelta();
    this.audio.startMusic();
  }

  returnToMenu() {
    this.state = 'menu';
    this.audio.stopMusic();
    this.particles.clear();
    this.world.reset();
    this.player.reset();
  }

  reviveWithKey() {
    if (this.state !== 'gameover') return;
    // Clear obstacles right around and ahead of player
    for (let i = this.world.obstacles.length - 1; i >= 0; i--) {
      const obs = this.world.obstacles[i];
      if (obs.zMax > -34 && obs.zMin < 10) {
        this.scene.remove(obs.mesh);
        this.world.obstacles.splice(i, 1);
      }
    }
    this.player.y = 0;
    this.player.vy = 0;
    this.player.isGrounded = true;
    this.player.isRolling = false;
    this.player.stumbleTimer = 0;
    this.player.invulnerableTimer = 2.6;
    this.shakeTime = 0.25;
    this.shakeAmp = 0.35;
    this.particles.spawnBurst(new THREE.Vector3(this.player.x, 1.0, 0), 0x38bdf8, 28, 12, 0.7, 1.3);
    this.audio.playPowerup();
    this.state = 'playing';
    this.audio.startMusic();
    this.emitHud();
  }

  handleAction(action) {
    if (this.state !== 'playing') return;
    if (action === 'left') {
      const cur = this.player.laneIndex;
      if (this.player.moveLane(-1)) this.prevLane = cur;
    } else if (action === 'right') {
      const cur = this.player.laneIndex;
      if (this.player.moveLane(1)) this.prevLane = cur;
    } else if (action === 'jump') {
      this.player.requestJump();
    } else if (action === 'roll') {
      this.player.requestRoll();
    } else if (action === 'hoverboard') {
      if (this.callbacks.onRequestHoverboard && this.callbacks.onRequestHoverboard()) {
        this.player.activateHoverboard(12);
      }
    } else if (action === 'gear_shield') {
      if (this.callbacks.onRequestGear?.('shield')) {
        this.player.activatePowerup('shield', 12);
        this.callbacks.onPickupToast?.('shield');
      }
    } else if (action === 'gear_headstart') {
      if (this.callbacks.onRequestGear?.('headstart')) {
        this.player.activatePowerup('jetpack', 8);
        this.player.activatePowerup('turbo', 4.5);
        this.world.spawnAerialCoins(-18, 95);
        this.callbacks.onPickupToast?.('jetpack');
      }
    } else if (action === 'gear_booster') {
      if (this.callbacks.onRequestGear?.('booster')) {
        this.player.activatePowerup('multiplier', 15);
        this.callbacks.onPickupToast?.('multiplier');
      }
    } else if (action === 'gear_magnet') {
      if (this.callbacks.onRequestGear?.('magnet')) {
        this.player.activatePowerup('magnet', 12);
        this.callbacks.onPickupToast?.('magnet');
      }
    }
  }

  computeSupportY() {
    let supportY = 0;
    const px = this.player.x;

    for (const obs of this.world.obstacles) {
      if (Math.abs(px - obs.x) > obs.halfWidth + 0.22) continue;

      if (obs.type === 'ramp') {
        if (obs.zMax >= -0.25 && obs.zMin <= 0.25) {
          const span = Math.max(0.1, obs.zMax - obs.zMin);
          const t = THREE.MathUtils.clamp(obs.zMax / span, 0, 1);
          supportY = Math.max(supportY, t * TRAIN_HEIGHT);
        }
      } else if (obs.canStandOnTop) {
        if (obs.zMin <= 0.32 && obs.zMax >= -0.32 && this.player.y >= TRAIN_HEIGHT - 0.58) {
          supportY = Math.max(supportY, TRAIN_HEIGHT);
        }
      }
    }
    return supportY;
  }

  checkCollisions() {
    const hb = this.player.getHitbox();

    // 1. Collect Coins
    for (const c of this.world.coins) {
      if (c.collected) continue;
      if (
        Math.abs(c.x - hb.x) < 0.95 &&
        Math.abs(c.z) < 0.95 &&
        c.y >= hb.yMin - 0.45 &&
        c.y <= hb.yMax + 0.55
      ) {
        c.collected = true;
        this.runCoins += this.player.timers.coinstorm > 0 ? 2 : 1;
        this.audio.playCoin();
        this.particles.spawnBurst(new THREE.Vector3(c.x, c.y, c.z), 0xfacc15, 6, 4.5, 0.3, 0.65);
      }
    }

    // 2. Collect Powerups
    for (const p of this.world.powerups) {
      if (p.collected) continue;
      if (
        Math.abs(p.x - hb.x) < 1.05 &&
        Math.abs(p.z) < 1.05 &&
        p.y >= hb.yMin - 0.55 &&
        p.y <= hb.yMax + 0.65
      ) {
        p.collected = true;
        if (p.type === 'key') {
          this.runKeys += 1;
          this.audio.playPowerup();
          this.particles.spawnBurst(new THREE.Vector3(p.x, p.y, p.z), 0x38bdf8, 14, 7);
          this.callbacks.onPickupToast?.('key');
        } else if (p.type === 'mystery') {
          this.audio.playPowerup();
          const bonusCoins = 25 + Math.floor(Math.random() * 50);
          this.runCoins += bonusCoins;
          this.particles.spawnBurst(new THREE.Vector3(p.x, p.y, p.z), 0xf59e0b, 18, 9);
          this.callbacks.onPickupToast?.('mystery', bonusCoins);
        } else {
          const dur = this.getUpgradeDuration(p.type, this.saveRef || {});
          this.player.activatePowerup(p.type, dur);
          if (p.type === 'jetpack') {
            this.world.spawnAerialCoins(-18, Math.min(130, dur * this.speed * 0.72));
          } else if (p.type === 'coinstorm') {
            this.world.spawnCoinStorm(-16, 70);
          }
          this.callbacks.onPickupToast?.(p.type);
        }
      }
    }

    // 3. Obstacle collisions (skip while flying or post-board invulnerable)
    if (this.player.timers.jetpack > 0 || this.player.invulnerableTimer > 0) return;

    const turboActive = this.player.timers.turbo > 0;

    for (let i = this.world.obstacles.length - 1; i >= 0; i--) {
      const obs = this.world.obstacles[i];
      if (obs.type === 'ramp') continue;

      if (Math.abs(hb.x - obs.x) >= obs.halfWidth + hb.halfWidth) continue;
      if (obs.zMin > hb.zMax || obs.zMax < hb.zMin) continue;

      if (obs.type === 'cone') {
        if (hb.yMin < obs.yMax - 0.08) {
          if (turboActive) {
            this.smashObstacle(i, obs);
            continue;
          }
          this.scene.remove(obs.mesh);
          this.world.obstacles.splice(i, 1);
          const caught = this.player.triggerStumble();
          this.shakeTime = 0.25;
          this.shakeAmp = 0.28;
          if (caught) {
            this.triggerGameOver('caught');
            return;
          }
        }
        continue;
      }

      if (obs.type === 'low_barrier') {
        if (hb.yMin < obs.yMax - 0.14) {
          if (turboActive) {
            this.smashObstacle(i, obs);
            continue;
          }
          this.handleFatalObstacle();
          return;
        }
        continue;
      }

      if (obs.type === 'high_gantry') {
        if (hb.yMax > obs.yMin + 0.08 && hb.yMin < obs.yMax - 0.1) {
          if (turboActive) {
            this.smashObstacle(i, obs);
            continue;
          }
          this.handleFatalObstacle();
          return;
        }
        continue;
      }

      if (obs.type === 'train' || obs.type === 'moving_train') {
        if (hb.yMin < obs.yMax - 0.58) {
          if (turboActive) {
            this.smashObstacle(i, obs);
            continue;
          }
          // Side-scrape forgiveness if the front of the train already passed z = 0.55
          if (obs.zMax > 0.6) {
            this.player.laneIndex = this.prevLane;
            this.player.targetX = this.prevLane === 0 ? -3.2 : this.prevLane === 2 ? 3.2 : 0;
            const caught = this.player.triggerStumble();
            this.shakeTime = 0.25;
            this.shakeAmp = 0.3;
            if (caught) {
              this.triggerGameOver('caught');
              return;
            }
          } else {
            this.handleFatalObstacle();
            return;
          }
        }
      }
    }
  }

  smashObstacle(idx, obs) {
    this.scene.remove(obs.mesh);
    this.world.obstacles.splice(idx, 1);
    this.score += 15;
    this.audio.playShieldBreak();
    this.shakeTime = 0.14;
    this.shakeAmp = 0.25;
    this.particles.spawnBurst(new THREE.Vector3(obs.x, 1.2, 0), 0xd946ef, 22, 12, 0.55, 1.3);
  }

  handleFatalObstacle() {
    if (this.player.timers.shield > 0) {
      this.player.breakShield();
      for (let i = this.world.obstacles.length - 1; i >= 0; i--) {
        const obs = this.world.obstacles[i];
        if (obs.zMax > -16 && obs.zMin < 4 && obs.type !== 'ramp') {
          this.scene.remove(obs.mesh);
          this.world.obstacles.splice(i, 1);
        }
      }
      this.shakeTime = 0.32;
      this.shakeAmp = 0.42;
      return;
    }
    if (this.player.timers.hoverboard > 0) {
      this.player.breakHoverboard();
      // Clear obstacles right around the player
      for (let i = this.world.obstacles.length - 1; i >= 0; i--) {
        const obs = this.world.obstacles[i];
        if (obs.zMax > -16 && obs.zMin < 4 && obs.type !== 'ramp') {
          this.scene.remove(obs.mesh);
          this.world.obstacles.splice(i, 1);
        }
      }
      this.shakeTime = 0.32;
      this.shakeAmp = 0.42;
      return;
    }
    this.triggerGameOver('crashed');
  }

  triggerGameOver(reason) {
    this.state = 'gameover';
    this.audio.stopMusic();
    this.audio.playCrash();
    this.shakeTime = 0.42;
    this.shakeAmp = 0.55;
    this.particles.spawnBurst(new THREE.Vector3(this.player.x, this.player.y + 1, 0), 0xef4444, 24, 11, 0.65, 1.2);
    this.emitHud();
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({
        reason,
        score: Math.floor(this.score),
        coins: this.runCoins,
        keys: this.runKeys,
      });
    }
  }

  emitHud() {
    if (!this.callbacks.onHudUpdate) return;
    const mult =
      ((this.saveRef && this.saveRef.baseMultiplier) || 1) *
      (this.player.timers.multiplier > 0 ? 2 : 1);
    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      coins: this.runCoins,
      keys: this.runKeys,
      multiplier: mult,
      timers: { ...this.player.timers },
      speed: Math.round(this.speed),
    });
  }

  updateCamera(dt) {
    const aspect = this.camera.aspect || 1;
    const portraitBoost = aspect < 0.85 ? Math.min(16, (0.85 - aspect) * 32) : 0;

    if (this.state === 'menu') {
      const t = performance.now() * 0.0005;
      const targetPos = new THREE.Vector3(Math.sin(t) * 2.2, 2.5, 5.2 + portraitBoost * 0.12);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 4));
      this.camera.lookAt(0, 1.15, -1.5);
      this.camera.fov += (55 + portraitBoost * 0.75 - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      return;
    }

    const px = this.player.x;
    const py = this.player.y;

    const desiredPos = new THREE.Vector3(px * 0.62, 4.35 + py * 0.72, 7.6 + portraitBoost * 0.08);
    this.camera.position.lerp(desiredPos, Math.min(1, dt * 9));

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmp;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmp;
    }

    const lookTarget = new THREE.Vector3(px * 0.42, 1.55 + py * 0.75, -14);
    this.camera.lookAt(lookTarget);

    const speedRatio = (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
    const targetFov = 62 + portraitBoost + speedRatio * 11 + (this.player.timers.jetpack > 0 ? 5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
    this.camera.updateProjectionMatrix();
  }

  loop() {
    this.animFrameId = requestAnimationFrame(() => this.loop());
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.state === 'playing') {
      this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL * dt);
      let speedMult = 1;
      if (this.player.timers.turbo > 0) speedMult = 1.55;
      else if (this.player.timers.jetpack > 0) speedMult = 1.35;
      else if (this.player.timers.slowmo > 0) speedMult = 0.58;
      const effSpeed = this.speed * speedMult;

      this.distance += effSpeed * dt;
      const mult =
        ((this.saveRef && this.saveRef.baseMultiplier) || 1) *
        (this.player.timers.multiplier > 0 ? 2 : 1);
      this.score += effSpeed * dt * 0.65 * mult;

      this.world.update(
        dt,
        effSpeed,
        this.player.group.position,
        this.player.timers.magnet > 0,
        this.audio
      );
      const supportY = this.computeSupportY();
      this.player.update(dt, this.state, supportY, effSpeed / BASE_SPEED);
      this.checkCollisions();
      this.particles.update(dt);

      const now = performance.now();
      if (now - this.lastHudSync > 65) {
        this.lastHudSync = now;
        this.emitHud();
      }
    } else {
      this.world.updateAmbient(dt);
      this.player.update(dt, this.state, 0, 1);
      this.particles.update(dt);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrient);
    this.audio.stopMusic();
    if (this.renderer && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
