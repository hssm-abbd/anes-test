import * as THREE from 'three';
import {
  GRAVITY,
  JETPACK_HEIGHT,
  JUMP_VELOCITY,
  LANES,
  LANE_SWITCH_SPEED,
  ROLL_DURATION,
  SUPER_JUMP_VELOCITY,
} from './constants.js';

export class PlayerController {
  constructor(scene, assets, particles, audio) {
    this.scene = scene;
    this.assets = assets;
    this.particles = particles;
    this.audio = audio;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.charInstance = null;
    this.currentAction = null;
    this.currentAnimKey = '';

    // Guard / Inspector chaser
    this.guardGroup = new THREE.Group();
    this.guardInstance = null;
    this.guardAction = null;
    this.scene.add(this.guardGroup);

    // Powerup attachments
    this.hoverboardMesh = null;
    this.jetpackMesh = null;
    this.magnetAura = null;
    this.sneakerGlow = null;

    this.setupAttachments();
    this.setupGuard();

    // State
    this.laneIndex = 1;
    this.targetX = LANES[1];
    this.x = LANES[1];
    this.y = 0;
    this.vy = 0;
    this.isGrounded = true;
    this.isRolling = false;
    this.rollTimer = 0;
    this.stumbleTimer = 0; // if > 0, guard is right behind; 2nd stumble = caught
    this.guardZ = 2.6;

    // Active powerup timers
    this.timers = {
      hoverboard: 0,
      jetpack: 0,
      magnet: 0,
      multiplier: 0,
      sneakers: 0,
      shield: 0,
      turbo: 0,
      slowmo: 0,
      coinstorm: 0,
    };

    // Input buffer for crisp responsiveness
    this.bufferedJump = 0;
    this.bufferedRoll = 0;
    this.invulnerableTimer = 0;
  }

  setupAttachments() {
    // Hoverboard
    const board = this.assets.cloneTemplate('skateboard');
    this.hoverboardGroup = new THREE.Group();
    if (board) {
      this.hoverboardGroup.add(board);
    } else {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.1, 1.55),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0e7490 })
      );
      deck.position.y = 0.08;
      this.hoverboardGroup.add(deck);
    }
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.04;
    this.hoverboardGroup.add(glow);
    this.hoverboardGroup.visible = false;
    this.group.add(this.hoverboardGroup);

    // Jetpack
    this.jetpackGroup = new THREE.Group();
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.5,
      roughness: 0.3,
    });
    const nozMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
    for (const sx of [-0.16, 0.16]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10), tankMat);
      tank.position.set(sx, 1.15, 0.28);
      const noz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 10), nozMat);
      noz.position.set(sx, 0.82, 0.28);
      this.jetpackGroup.add(tank, noz);
    }
    this.jetpackGroup.visible = false;
    this.group.add(this.jetpackGroup);

    // Magnet Aura
    this.magnetAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.75 })
    );
    this.magnetAura.rotation.x = Math.PI / 2;
    this.magnetAura.position.y = 1.05;
    this.magnetAura.visible = false;
    this.group.add(this.magnetAura);

    // Sneaker Glow
    this.sneakerGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.55, 20),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    this.sneakerGlow.rotation.x = -Math.PI / 2;
    this.sneakerGlow.position.y = 0.05;
    this.sneakerGlow.visible = false;
    this.group.add(this.sneakerGlow);

    // Energy Shield Sphere
    this.shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 16, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      })
    );
    this.shieldSphere.position.y = 1.0;
    this.shieldSphere.visible = false;
    this.group.add(this.shieldSphere);

    // Turbo Smash Ring
    this.turboAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.85 })
    );
    this.turboAura.position.y = 0.95;
    this.turboAura.visible = false;
    this.group.add(this.turboAura);

    // Slow-Mo Ring
    this.slowmoRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.8 })
    );
    this.slowmoRing.rotation.x = Math.PI / 2;
    this.slowmoRing.position.y = 1.85;
    this.slowmoRing.visible = false;
    this.group.add(this.slowmoRing);

    // Coin Storm Crown Halo
    this.coinstormHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.055, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
    );
    this.coinstormHalo.rotation.x = Math.PI / 2;
    this.coinstormHalo.position.y = 2.1;
    this.coinstormHalo.visible = false;
    this.group.add(this.coinstormHalo);
  }

  setupGuard() {
    this.guardInstance = this.assets.createCharacterInstance('guard');
    this.guardGroup.add(this.guardInstance.root);
    this.playGuardAnim('sprint');
    this.guardGroup.position.set(0, 0, 2.8);
  }

  playGuardAnim(name) {
    if (!this.guardInstance?.mixer) return;
    const action = this.guardInstance.actions[name] || this.guardInstance.actions.walk;
    if (!action || action === this.guardAction) return;
    if (this.guardAction) this.guardAction.fadeOut(0.15);
    action.reset().fadeIn(0.15).play();
    this.guardAction = action;
  }

  setCharacter(charId) {
    if (this.charInstance) {
      this.group.remove(this.charInstance.root);
    }
    this.currentAction = null;
    this.currentAnimKey = '';
    this.charInstance = this.assets.createCharacterInstance(charId);
    this.group.add(this.charInstance.root);
    this.playAnim('idle', true);
  }

  playAnim(logicalKey, loop = true) {
    if (!this.charInstance || !this.charInstance.mixer) return;
    if (this.currentAnimKey === logicalKey) return;

    const map = this.charInstance.config.animMap;
    const clipName = map[logicalKey] || map.run || map.idle;
    const action = this.charInstance.actions[clipName];
    if (!action) return;

    if (this.currentAction) {
      this.currentAction.fadeOut(0.12);
    }
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(0.12).play();
    this.currentAction = action;
    this.currentAnimKey = logicalKey;
  }

  reset() {
    this.laneIndex = 1;
    this.targetX = LANES[1];
    this.x = LANES[1];
    this.y = 0;
    this.vy = 0;
    this.isGrounded = true;
    this.isRolling = false;
    this.rollTimer = 0;
    this.stumbleTimer = 2.8; // Brief exciting chase at start, then guard drops back!
    this.guardZ = 3.5;
    this.invulnerableTimer = 0;
    this.bufferedJump = 0;
    this.bufferedRoll = 0;

    for (const k of Object.keys(this.timers)) {
      this.timers[k] = 0;
    }

    this.group.position.set(this.x, 0, 0);
    this.group.rotation.set(0, 0, 0);
    if (this.charInstance) {
      this.charInstance.root.position.y = 0;
      this.charInstance.root.rotation.set(0, 0, 0);
      this.charInstance.root.scale.set(1, 1, 1);
    }
    this.guardGroup.position.set(this.x, 0, this.guardZ);
    this.updateAttachmentVisibility();
  }

  moveLane(dir) {
    // dir = -1 (left) or +1 (right)
    const next = Math.max(0, Math.min(2, this.laneIndex + dir));
    if (next !== this.laneIndex) {
      this.laneIndex = next;
      this.targetX = LANES[this.laneIndex];
      this.audio.playLane();
      return true;
    }
    return false;
  }

  requestJump() {
    this.bufferedJump = 0.16;
  }

  requestRoll() {
    this.bufferedRoll = 0.16;
  }

  activateHoverboard(duration = 12) {
    if (this.timers.hoverboard > 0) return false;
    this.timers.hoverboard = duration;
    this.audio.playHoverboard();
    this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 0.5, 0), 0x22d3ee, 16, 8);
    return true;
  }

  activatePowerup(type, duration) {
    this.audio.playPowerup();
    this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 1, 0), 0xfbbf24, 16, 8);
    if (type === 'jetpack') {
      this.timers.jetpack = duration;
      this.isRolling = false;
      this.isGrounded = false;
    } else if (type === 'magnet') {
      this.timers.magnet = duration;
    } else if (type === 'multiplier') {
      this.timers.multiplier = duration;
    } else if (type === 'sneakers') {
      this.timers.sneakers = duration;
    } else if (type === 'shield') {
      this.timers.shield = duration;
    } else if (type === 'turbo') {
      this.timers.turbo = duration;
    } else if (type === 'slowmo') {
      this.timers.slowmo = duration;
    } else if (type === 'coinstorm') {
      this.timers.coinstorm = duration;
    }
  }

  triggerStumble() {
    if (this.stumbleTimer > 0) {
      // Already stumbled recently -> Guard catches you!
      return true;
    }
    this.stumbleTimer = 6.0;
    this.guardZ = 1.65;
    this.audio.playStumble();
    this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 0.8, 0), 0xfbbf24, 10, 6);
    return false;
  }

  breakHoverboard() {
    this.timers.hoverboard = 0;
    this.invulnerableTimer = 1.6;
    this.audio.playShieldBreak();
    this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 0.8, 0), 0x22d3ee, 28, 12, 0.65, 1.4);
  }

  breakShield() {
    this.timers.shield = 0;
    this.invulnerableTimer = 1.6;
    this.audio.playShieldBreak();
    this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 1.0, 0), 0x38bdf8, 30, 12, 0.7, 1.4);
  }

  updateAttachmentVisibility() {
    const onBoard = this.timers.hoverboard > 0 && this.timers.jetpack <= 0;
    this.hoverboardGroup.visible = onBoard;
    this.jetpackGroup.visible = this.timers.jetpack > 0;
    this.magnetAura.visible = this.timers.magnet > 0;
    this.sneakerGlow.visible = this.timers.sneakers > 0 && this.timers.jetpack <= 0;
    this.shieldSphere.visible = this.timers.shield > 0;
    this.turboAura.visible = this.timers.turbo > 0;
    this.slowmoRing.visible = this.timers.slowmo > 0;
    this.coinstormHalo.visible = this.timers.coinstorm > 0;
  }

  getHitbox() {
    const height = this.isRolling ? 0.82 : 1.72;
    return {
      x: this.x,
      halfWidth: 0.34,
      yMin: this.y + 0.05,
      yMax: this.y + height,
      zMin: -0.32,
      zMax: 0.32,
    };
  }

  update(dt, state, supportY, speedFactor) {
    if (state === 'menu' || state === 'paused') {
      if (this.charInstance?.mixer) {
        this.playAnim('idle', true);
        this.charInstance.mixer.update(dt);
      }
      return;
    }

    if (state === 'gameover') {
      if (this.charInstance?.mixer) {
        this.playAnim('die', false);
        this.charInstance.mixer.update(dt);
      }
      if (this.guardInstance?.mixer) {
        this.playGuardAnim('idle');
        this.guardInstance.mixer.update(dt);
      }
      this.guardGroup.position.x += (this.x - this.guardGroup.position.x) * Math.min(1, dt * 8);
      this.guardGroup.position.z += (1.15 - this.guardGroup.position.z) * Math.min(1, dt * 8);
      return;
    }

    // Running state!
    for (const k of Object.keys(this.timers)) {
      if (this.timers[k] > 0) this.timers[k] = Math.max(0, this.timers[k] - dt);
    }
    if (this.invulnerableTimer > 0) this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.bufferedJump > 0) this.bufferedJump = Math.max(0, this.bufferedJump - dt);
    if (this.bufferedRoll > 0) this.bufferedRoll = Math.max(0, this.bufferedRoll - dt);

    // Smooth X lane interpolation + lean tilt
    const dx = this.targetX - this.x;
    this.x += dx * Math.min(1, dt * LANE_SWITCH_SPEED);
    this.group.position.x = this.x;
    const targetBank = THREE.MathUtils.clamp(-dx * 0.11, -0.35, 0.35);
    this.group.rotation.z += (targetBank - this.group.rotation.z) * Math.min(1, dt * 14);

    // Jetpack flight overrides normal gravity
    if (this.timers.jetpack > 0) {
      this.y += (JETPACK_HEIGHT - this.y) * Math.min(1, dt * 6);
      this.vy = 0;
      this.isGrounded = false;
      this.isRolling = false;

      // Twin flame particles
      if (Math.random() < 0.85) {
        this.particles.spawnTrail(new THREE.Vector3(this.x - 0.16, this.y + 0.78, 0.35), 0xf97316, 0.24);
        this.particles.spawnTrail(new THREE.Vector3(this.x + 0.16, this.y + 0.78, 0.35), 0xfacc15, 0.22);
      }
    } else {
      // Buffered Jump
      if (this.bufferedJump > 0 && this.isGrounded) {
        this.vy = this.timers.sneakers > 0 ? SUPER_JUMP_VELOCITY : JUMP_VELOCITY;
        this.isGrounded = false;
        this.isRolling = false;
        this.rollTimer = 0;
        this.bufferedJump = 0;
        this.audio.playJump();
        this.particles.spawnBurst(new THREE.Vector3(this.x, this.y + 0.1, 0), 0xe2e8f0, 6, 4, 0.25, 0.7);
      }

      // Buffered Roll / Fast-fall
      if (this.bufferedRoll > 0) {
        if (this.isGrounded) {
          this.isRolling = true;
          this.rollTimer = ROLL_DURATION;
          this.bufferedRoll = 0;
          this.audio.playRoll();
        } else {
          // Fast-fall slam!
          this.vy = Math.min(this.vy, -28);
          this.isRolling = true;
          this.rollTimer = ROLL_DURATION;
          this.bufferedRoll = 0;
          this.audio.playRoll();
        }
      }

      if (this.isRolling) {
        this.rollTimer -= dt;
        if (this.rollTimer <= 0) {
          this.isRolling = false;
        }
      }

      // Gravity & landing on ground or train roof/ramp
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;

      if (this.y <= supportY) {
        if (!this.isGrounded && this.vy < -8) {
          this.particles.spawnBurst(new THREE.Vector3(this.x, supportY + 0.08, 0), 0xcbd5e1, 5, 3.5, 0.22, 0.6);
        }
        this.y = supportY;
        this.vy = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    }

    this.group.position.y = this.y;

    // Hoverboard trail & lift
    const onBoard = this.timers.hoverboard > 0 && this.timers.jetpack <= 0;
    if (onBoard) {
      if (Math.random() < 0.65) {
        this.particles.spawnTrail(new THREE.Vector3(this.x, this.y + 0.12, 0.55), 0x22d3ee, 0.2);
      }
    }

    // Visual roll squash & character elevation on hoverboard
    if (this.charInstance) {
      const root = this.charInstance.root;
      root.position.y = onBoard ? 0.24 : 0;

      if (this.isRolling) {
        root.scale.y += (0.52 - root.scale.y) * Math.min(1, dt * 18);
        root.rotation.x += (-0.42 - root.rotation.x) * Math.min(1, dt * 18);
      } else {
        root.scale.y += (1 - root.scale.y) * Math.min(1, dt * 16);
        const leanForward = this.timers.jetpack > 0 ? -0.35 : 0;
        root.rotation.x += (leanForward - root.rotation.x) * Math.min(1, dt * 14);
      }

      // Pick animation
      if (this.timers.jetpack > 0) {
        this.playAnim('jump', true);
      } else if (onBoard) {
        this.playAnim(this.isGrounded ? 'skate' : 'jump', true);
      } else if (this.isRolling) {
        this.playAnim('roll', true);
      } else if (!this.isGrounded) {
        this.playAnim(this.vy > 0 ? 'jump' : 'fall', true);
      } else {
        this.playAnim('run', true);
      }

      // Flash character briefly during post-hoverboard invulnerability
      this.charInstance.root.visible =
        this.invulnerableTimer <= 0 || Math.floor(this.invulnerableTimer * 18) % 2 === 0;

      if (this.charInstance.mixer) {
        this.charInstance.mixer.update(dt * (this.currentAnimKey === 'run' ? speedFactor : 1));
      }
    }

    // Update attachment visuals
    this.updateAttachmentVisibility();
    if (this.magnetAura.visible) {
      this.magnetAura.rotation.z += dt * 4;
    }
    if (this.shieldSphere.visible) {
      this.shieldSphere.rotation.y += dt * 2.5;
      this.shieldSphere.rotation.x += dt * 1.4;
    }
    if (this.turboAura.visible) {
      this.turboAura.rotation.z -= dt * 8;
      if (Math.random() < 0.85) {
        this.particles.spawnTrail(new THREE.Vector3(this.x, this.y + 0.9, 0.45), 0xd946ef, 0.25);
      }
    }
    if (this.slowmoRing.visible) {
      this.slowmoRing.rotation.z += dt * 2.2;
    }
    if (this.coinstormHalo.visible) {
      this.coinstormHalo.rotation.z += dt * 5;
    }

    // Update Chaser Guard position
    const targetGuardZ = this.stumbleTimer > 0 ? 2.8 : 9.0;
    this.guardZ += (targetGuardZ - this.guardZ) * Math.min(1, dt * 2.2);
    this.guardGroup.position.x += (this.x + 0.55 - this.guardGroup.position.x) * Math.min(1, dt * 7);
    this.guardGroup.position.y = this.y > 0.5 && this.y < 4 ? this.y * 0.25 : 0;
    this.guardGroup.position.z = this.guardZ;
    this.guardGroup.visible = this.guardZ < 7.8;
    if (this.guardInstance?.mixer && this.guardGroup.visible) {
      this.playGuardAnim('sprint');
      this.guardInstance.mixer.update(dt * speedFactor);
    }
  }
}
