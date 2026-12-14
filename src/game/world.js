import * as THREE from 'three';
import {
  LANES,
  LANE_WIDTH,
  TRAIN_CAR_LENGTH,
  TRAIN_HEIGHT,
  TRAIN_WIDTH,
} from './constants.js';

const SEGMENT_LENGTH = 30;
const NUM_SEGMENTS = 9;
const DESPAWN_Z = 24;

export class WorldManager {
  constructor(scene, assets) {
    this.scene = scene;
    this.assets = assets;
    this.segments = [];
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.flags = [];
    this.birds = [];
    this.doorMixers = [];
    this.nextPatternZ = -48;
    this.patternIndex = 0;

    this.createSharedTrackMaterials();
  }

  createSharedTrackMaterials() {
    this.ballastMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.95,
    });
    this.sleeperMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.85,
    });
    this.railMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.25,
    });
    this.platformMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.78,
    });
    this.lawnMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.9,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.7,
    });
    this.neonPalette = [
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
    ];
    this.yellowStripMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });
    this.gantrySteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.35,
    });
    this.headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.headlightConeMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    this.flagPoleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.2,
    });
    this.flagGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.8,
      roughness: 0.2,
    });
    this.algeriaFlagMat = this.createAlgerianFlagMaterial(512, 340);
    this.algeriaVerticalFlagMat = this.createAlgerianFlagMaterial(260, 512);
    this.flagPoleGeo = new THREE.CylinderGeometry(0.06, 0.075, 4.6, 8);
    this.flagClothGeo = new THREE.PlaneGeometry(2.3, 1.52, 6, 1);
    // Offset cloth so left edge attaches to the pole at x = 0
    this.flagClothGeo.translate(1.15, 0, 0);

    // Small vertical hanging banners suspended from the overhead bars above the rails
    this.hangingFlagGeo = new THREE.PlaneGeometry(0.72, 1.42);
    this.hangingFlagGeo.translate(0, -0.78, 0);
    this.hangingCordGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6);

    // Bird materials & geometries
    this.birdBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    this.birdWingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
    this.birdTipMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    this.birdBeakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  }

  createAlgerianFlagMaterial(width = 512, height = 340) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const halfW = width / 2;
    const midY = height / 2;
    const s = Math.min(width, height) / 340;

    // Green left half & White right half
    ctx.fillStyle = '#006233';
    ctx.fillRect(0, 0, halfW, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(halfW, 0, halfW, height);

    // Draw Red Crescent on an offscreen layer so cutout is razor-sharp
    const cres = document.createElement('canvas');
    cres.width = width;
    cres.height = height;
    const cctx = cres.getContext('2d');
    cctx.fillStyle = '#D21034';
    cctx.beginPath();
    cctx.arc(halfW, midY, 86 * s, 0, Math.PI * 2);
    cctx.fill();
    cctx.globalCompositeOperation = 'destination-out';
    cctx.beginPath();
    cctx.arc(halfW + 26 * s, midY, 68 * s, 0, Math.PI * 2);
    cctx.fill();
    ctx.drawImage(cres, 0, 0);

    // 5-pointed Red Star
    ctx.fillStyle = '#D21034';
    ctx.beginPath();
    const sx = halfW + 30 * s;
    const sy = midY;
    const outerR = 38 * s;
    const innerR = 15 * s;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = Math.PI + (i * Math.PI) / 5;
      const px = sx + Math.cos(angle) * r;
      const py = sy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      side: THREE.DoubleSide,
      roughness: 0.55,
      emissive: 0x111111,
    });
  }

  createAlgerianFlag(side) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(this.flagPoleGeo, this.flagPoleMat);
    pole.position.y = 2.3;
    pole.castShadow = true;

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), this.flagGoldMat);
    finial.position.y = 4.65;

    const cloth = new THREE.Mesh(this.flagClothGeo, this.algeriaFlagMat);
    cloth.position.y = 3.72;
    // Angle flag toward the tracks/camera so green, white & crescent are clearly visible
    const baseRot = side === -1 ? -0.45 : Math.PI + 0.45;
    cloth.rotation.y = baseRot;
    cloth.castShadow = true;

    group.add(pole, finial, cloth);
    this.flags.push({ cloth, baseRot, axis: 'y' });
    return group;
  }

  createHangingAlgerianFlag(xPos) {
    const group = new THREE.Group();
    group.position.set(xPos, 7.92, 0);

    const cord = new THREE.Mesh(this.hangingCordGeo, this.flagPoleMat);
    cord.position.y = -0.05;

    const cloth = new THREE.Mesh(this.hangingFlagGeo, this.algeriaVerticalFlagMat);
    cloth.castShadow = true;

    group.add(cord, cloth);
    this.flags.push({ cloth, baseRot: 0, axis: 'x' });
    return group;
  }

  createBird() {
    const bird = new THREE.Group();

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 8), this.birdBodyMat);
    body.rotation.x = Math.PI / 2;

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), this.birdBeakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.z = 0.52;

    const makeWing = (dir) => {
      const pivot = new THREE.Group();
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.34), this.birdWingMat);
      inner.position.x = dir * 0.36;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.22), this.birdTipMat);
      tip.position.set(dir * 0.9, -0.02, -0.04);
      tip.rotation.y = dir * -0.2;
      pivot.add(inner, tip);
      return pivot;
    };

    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    bird.add(body, beak, leftWing, rightWing);
    return { bird, leftWing, rightWing };
  }

  spawnSkyBirds() {
    const flocks = [
      { cx: -10, cy: 17, cz: -45, vx: 2.2, vz: 1.1, count: 5 },
      { cx: 9, cy: 21, cz: -75, vx: -2.0, vz: 0.8, count: 6 },
      { cx: -4, cy: 24, cz: -110, vx: 1.6, vz: -0.9, count: 5 },
      { cx: 14, cy: 15, cz: -32, vx: -2.5, vz: 0.6, count: 4 },
    ];

    for (const fl of flocks) {
      for (let i = 0; i < fl.count; i++) {
        const { bird, leftWing, rightWing } = this.createBird();
        // V-formation offsets
        const side = i % 2 === 0 ? 1 : -1;
        const rank = Math.ceil(i / 2);
        const x = fl.cx + side * rank * 1.9 + (Math.random() - 0.5) * 0.8;
        const y = fl.cy + (Math.random() - 0.5) * 1.6;
        const z = fl.cz - rank * 1.7 + (Math.random() - 0.5) * 0.8;

        const scale = 0.85 + Math.random() * 0.45;
        bird.scale.setScalar(scale);
        bird.position.set(x, y, z);
        bird.rotation.y = Math.atan2(fl.vx, fl.vz);

        this.scene.add(bird);
        this.birds.push({
          mesh: bird,
          leftWing,
          rightWing,
          vx: fl.vx + (Math.random() - 0.5) * 0.3,
          vz: fl.vz + (Math.random() - 0.5) * 0.3,
          baseY: y,
          flapSpeed: 6.5 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  init() {
    this.reset();
  }

  reset() {
    for (const seg of this.segments) this.scene.remove(seg);
    for (const obs of this.obstacles) this.scene.remove(obs.mesh);
    for (const c of this.coins) this.scene.remove(c.mesh);
    for (const p of this.powerups) this.scene.remove(p.mesh);
    for (const b of this.birds) this.scene.remove(b.mesh);

    this.segments = [];
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.flags = [];
    this.birds = [];
    this.doorMixers = [];
    this.nextPatternZ = -42;
    this.patternIndex = 0;

    this.spawnSkyBirds();

    // Build initial track segments from +15 back to -(NUM_SEGMENTS-1)*30
    for (let i = 0; i < NUM_SEGMENTS; i++) {
      const z = 15 - i * SEGMENT_LENGTH;
      this.createTrackSegment(z);
    }

    // Spawn initial obstacle/coin waves
    while (this.nextPatternZ > -210) {
      this.spawnNextPattern(18);
    }
  }

  createTrackSegment(centerZ) {
    const seg = new THREE.Group();
    seg.position.z = centerZ;

    // Gravel roadbed covering 3 lanes
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.4, SEGMENT_LENGTH),
      this.ballastMat
    );
    bed.position.y = -0.2;
    bed.receiveShadow = true;
    seg.add(bed);

    // Side station sidewalks & lush green suburban lawns beyond
    for (const side of [-1, 1]) {
      const sidewalk = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.9, SEGMENT_LENGTH),
        this.platformMat
      );
      sidewalk.position.set(side * 7.5, 0.1, 0);
      sidewalk.receiveShadow = true;
      seg.add(sidewalk);

      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.88, SEGMENT_LENGTH),
        this.lawnMat
      );
      lawn.position.set(side * 20.2, 0.09, 0);
      lawn.receiveShadow = true;
      seg.add(lawn);

      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.96, SEGMENT_LENGTH),
        this.curbMat
      );
      curb.position.set(side * 9.15, 0.1, 0);
      seg.add(curb);

      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.92, SEGMENT_LENGTH),
        this.yellowStripMat
      );
      stripe.position.set(side * 6.05, 0.1, 0);
      seg.add(stripe);
    }

    // Sleepers and steel rails for all 3 lanes
    const sleeperGeo = new THREE.BoxGeometry(2.15, 0.08, 0.28);
    const railGeo = new THREE.BoxGeometry(0.11, 0.12, SEGMENT_LENGTH);

    for (const laneX of LANES) {
      const r1 = new THREE.Mesh(railGeo, this.railMat);
      r1.position.set(laneX - 0.72, 0.07, 0);
      r1.receiveShadow = true;
      const r2 = new THREE.Mesh(railGeo, this.railMat);
      r2.position.set(laneX + 0.72, 0.07, 0);
      r2.receiveShadow = true;
      seg.add(r1, r2);

      for (let sz = -SEGMENT_LENGTH / 2 + 0.8; sz < SEGMENT_LENGTH / 2; sz += 1.5) {
        const sleeper = new THREE.Mesh(sleeperGeo, this.sleeperMat);
        sleeper.position.set(laneX, 0.02, sz);
        sleeper.receiveShadow = true;
        seg.add(sleeper);
      }
    }

    // Overhead railway signal arch every segment
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.2, 0.32), this.gantrySteelMat);
    archLeft.position.set(-5.9, 4.1, 0);
    const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.2, 0.32), this.gantrySteelMat);
    archRight.position.set(5.9, 4.1, 0);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.38, 0.42), this.gantrySteelMat);
    archTop.position.set(0, 8.1, 0);
    seg.add(archLeft, archRight, archTop);

    // Small Algerian flags hanging from the overhead bar above all 3 rails
    for (const fx of [-4.5, -3.0, -1.5, 0, 1.5, 3.0, 4.5]) {
      seg.add(this.createHangingAlgerianFlag(fx));
    }

    // Streetlights & flower planters on platforms
    for (const side of [-1, 1]) {
      const light = this.assets.cloneTemplate('light');
      if (light) {
        const lz = side === -1 ? -6 : 6;
        light.position.set(side * 6.8, 0.55, lz);
        light.rotation.y = side === -1 ? 0 : Math.PI;
        seg.add(light);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), this.headlightMat);
        bulb.position.set(side * 5.85, 6.75, lz);
        seg.add(bulb);
      }

      const planter = this.assets.cloneTemplate('planter');
      if (planter) {
        planter.position.set(side * 8.1, 0.55, side === -1 ? 5 : -5);
        seg.add(planter);
      }
    }

    // Scenic suburban houses, shops, trees, fences & skyscrapers
    const houseKeys = [
      'house-a', 'house-b', 'house-c', 'house-d', 'house-e',
      'house-f', 'house-g', 'house-h', 'house-i', 'house-j',
    ];
    const shopKeys = [
      'building-a', 'building-b', 'building-c', 'building-d',
      'building-e', 'building-f', 'building-g', 'building-h',
    ];
    const skyKeys = ['skyscraper-a', 'skyscraper-b', 'skyscraper-c'];

    for (const side of [-1, 1]) {
      const rot = side === -1 ? Math.PI / 2 : -Math.PI / 2;

      for (const offsetZ of [-10, 0, 10]) {
        const isHouse = Math.random() < 0.68;
        const pool = isHouse ? houseKeys : shopKeys;
        const key = pool[Math.floor(Math.random() * pool.length)];
        const bldg = this.assets.cloneTemplate(key);
        if (bldg) {
          bldg.position.set(side * (isHouse ? 14.8 : 15.2), 0.53, offsetZ);
          bldg.rotation.y = rot;
          bldg.updateMatrixWorld(true);
          seg.add(bldg);

          const bldgBox = new THREE.Box3().setFromObject(bldg);
          const frontX = side === -1 ? bldgBox.max.x : bldgBox.min.x;

          // Add front garden tree, Algerian flags & residents right in front of the house door
          if (isHouse) {
            const tree = this.assets.cloneTemplate('tree-large');
            if (tree) {
              tree.position.set(frontX + (side === -1 ? 0.55 : -0.55), 0.53, offsetZ - 4.4);
              seg.add(tree);
            }

            // Algerian Flag proudly mounted in the front yard & rooftop
            const yardFlag = this.createAlgerianFlag(side);
            yardFlag.position.set(frontX + (side === -1 ? 0.45 : -0.45), 0.53, offsetZ + 3.0);
            seg.add(yardFlag);

            const roofFlag = this.createAlgerianFlag(side);
            roofFlag.position.set(side * 14.5, bldgBox.max.y - 0.4, offsetZ);
            roofFlag.scale.setScalar(0.92);
            seg.add(roofFlag);

            // Diverse residents standing right outside the front door of each house
            const residentPool = [
              'female_a', 'male_b', 'female_b', 'male_c',
              'female_c', 'male_d', 'female_d', 'male_e',
              'female_e', 'male_f', 'female_f', 'skater_girl',
            ];
            const numPeople = Math.random() < 0.65 ? 2 : 1;
            for (let pIdx = 0; pIdx < numPeople; pIdx++) {
              const rId = residentPool[Math.floor(Math.random() * residentPool.length)];
              const person = this.assets.createCharacterInstance(rId);
              const zOff = numPeople === 2 ? (pIdx === 0 ? -0.7 : 0.7) : 0;
              const standX = frontX + (side === -1 ? 0.85 : -0.85);
              person.root.position.set(standX, 0.53, offsetZ + zOff);
              person.root.scale.setScalar(1.12);
              person.root.rotation.y = (side === -1 ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * 0.4;
              seg.add(person.root);
              if (person.mixer) {
                const clipName = Math.random() < 0.5 ? 'emote-yes' : 'idle';
                const clip = person.actions[clipName] || person.actions['idle'];
                if (clip) {
                  clip.reset().play();
                  clip.time = Math.random() * 2.0;
                }
                this.doorMixers.push(person.mixer);
              }
            }
          } else {
            const neonMat = this.neonPalette[Math.floor(Math.random() * this.neonPalette.length)];
            const signStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 3.8), neonMat);
            signStrip.position.set(frontX + (side === -1 ? 0.15 : -0.15), 4.2, offsetZ);
            seg.add(signStrip);
          }
        }
      }

      // Background skyline of tall skyscrapers behind the houses
      for (const skyZ of [-7.5, 7.5]) {
        const skyKey = skyKeys[Math.floor(Math.random() * skyKeys.length)];
        const sky = this.assets.cloneTemplate(skyKey);
        if (sky) {
          sky.position.set(side * (26.5 + Math.random() * 2), 0.53, skyZ);
          sky.rotation.y = rot;
          seg.add(sky);
        }
      }
    }

    this.scene.add(seg);
    this.segments.push(seg);
  }

  addCoinLine(laneIdx, startZ, count, spacing = 2.2, y = 0.75, arcPeak = 0) {
    const x = LANES[laneIdx];
    for (let i = 0; i < count; i++) {
      const mesh = this.assets.createCoinMesh();
      const t = count > 1 ? i / (count - 1) : 0.5;
      const arcY = arcPeak > 0 ? Math.sin(t * Math.PI) * arcPeak : 0;
      const z = startZ - i * spacing;
      const cy = y + arcY;
      mesh.position.set(x, cy, z);
      mesh.rotation.y = i * 0.35;
      this.scene.add(mesh);
      this.coins.push({
        mesh,
        x,
        y: cy,
        z,
        collected: false,
        magnetPulling: false,
      });
    }
  }

  addPowerup(type, laneIdx, z, y = 0.75) {
    const mesh = this.assets.createPowerupVisual(type);
    const x = LANES[laneIdx];
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.powerups.push({
      mesh,
      type,
      x,
      y,
      z,
      collected: false,
    });
  }

  addStationaryTrain(laneIdx, frontZ, numCars = 2, withRamp = false) {
    const x = LANES[laneIdx];
    const styles = [
      ['train-subway-a', 'train-subway-b', 'train-subway-c'],
      ['train-city-a', 'train-city-b', 'train-city-a'],
      ['train-bullet-a', 'train-bullet-b', 'train-bullet-a'],
    ];
    const palette = styles[Math.floor(Math.random() * styles.length)];

    const group = new THREE.Group();
    const totalLen = numCars * TRAIN_CAR_LENGTH;

    for (let i = 0; i < numCars; i++) {
      const modelKey = i === 0 ? palette[0] : i === numCars - 1 ? palette[2] : palette[1];
      const car = this.assets.cloneTemplate(modelKey);
      if (car) {
        car.position.set(0, 0, -i * TRAIN_CAR_LENGTH - TRAIN_CAR_LENGTH / 2);
        group.add(car);
      }
    }

    const meshZ = frontZ; // front face at frontZ, extends to frontZ - totalLen
    group.position.set(x, 0, meshZ);
    this.scene.add(group);

    this.obstacles.push({
      type: 'train',
      lane: laneIdx,
      mesh: group,
      x,
      zMax: frontZ,
      zMin: frontZ - totalLen,
      yMin: 0,
      yMax: TRAIN_HEIGHT,
      halfWidth: TRAIN_WIDTH * 0.46,
      canStandOnTop: true,
      extraSpeed: 0,
    });

    if (withRamp) {
      const rampLen = 4.6;
      const rampMesh = this.assets.createTrainRamp();
      const rampCenterZ = frontZ + rampLen / 2;
      rampMesh.position.set(x, 0, rampCenterZ);
      this.scene.add(rampMesh);

      this.obstacles.push({
        type: 'ramp',
        lane: laneIdx,
        mesh: rampMesh,
        x,
        zMax: frontZ + rampLen, // low end (y = 0)
        zMin: frontZ,           // high end (y = TRAIN_HEIGHT)
        yMin: 0,
        yMax: TRAIN_HEIGHT,
        halfWidth: TRAIN_WIDTH * 0.46,
        canStandOnTop: false,
        extraSpeed: 0,
      });
    }

    return frontZ - totalLen;
  }

  addMovingTrain(laneIdx, frontZ, numCars = 2, extraSpeed = 16) {
    const x = LANES[laneIdx];
    const group = new THREE.Group();
    const totalLen = numCars * TRAIN_CAR_LENGTH;
    const isBullet = Math.random() > 0.45;
    const keys = isBullet
      ? ['train-bullet-a', 'train-bullet-b']
      : ['train-subway-a', 'train-subway-b'];

    for (let i = 0; i < numCars; i++) {
      const car = this.assets.cloneTemplate(i === 0 ? keys[0] : keys[1]);
      if (car) {
        car.position.set(0, 0, -i * TRAIN_CAR_LENGTH - TRAIN_CAR_LENGTH / 2);
        group.add(car);
      }
    }

    // Bright twin headlights on the +Z front facing the player
    for (const hx of [-0.62, 0.62]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), this.headlightMat);
      bulb.position.set(hx, 1.15, 0.08);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.5, 12, 1, true), this.headlightConeMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(hx, 1.1, 2.3);
      group.add(bulb, cone);
    }

    group.position.set(x, 0, frontZ);
    this.scene.add(group);

    this.obstacles.push({
      type: 'moving_train',
      lane: laneIdx,
      mesh: group,
      x,
      zMax: frontZ,
      zMin: frontZ - totalLen,
      yMin: 0,
      yMax: TRAIN_HEIGHT,
      halfWidth: TRAIN_WIDTH * 0.46,
      canStandOnTop: true,
      extraSpeed,
      hornPlayed: false,
    });

    return frontZ - totalLen;
  }

  addLowBarrier(laneIdx, z) {
    const x = LANES[laneIdx];
    const mesh = this.assets.createLowBarrier();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    this.obstacles.push({
      type: 'low_barrier',
      lane: laneIdx,
      mesh,
      x,
      zMax: z + 0.42,
      zMin: z - 0.42,
      yMin: 0,
      yMax: 1.12,
      halfWidth: 1.05,
      canStandOnTop: false,
      extraSpeed: 0,
    });
  }

  addHighGantry(laneIdx, z) {
    const x = LANES[laneIdx];
    const mesh = this.assets.createOverheadGantry();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    this.obstacles.push({
      type: 'high_gantry',
      lane: laneIdx,
      mesh,
      x,
      zMax: z + 0.35,
      zMin: z - 0.35,
      yMin: 1.12, // player can roll/slide under (roll height = 0.85)
      yMax: 2.55,
      halfWidth: 1.05,
      canStandOnTop: false,
      extraSpeed: 0,
    });
  }

  addCone(laneIdx, z) {
    const x = LANES[laneIdx];
    const mesh = this.assets.createConeObstacle();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    this.obstacles.push({
      type: 'cone',
      lane: laneIdx,
      mesh,
      x,
      zMax: z + 0.42,
      zMin: z - 0.42,
      yMin: 0,
      yMax: 1.15,
      halfWidth: 0.5,
      canStandOnTop: false,
      extraSpeed: 0,
    });
  }

  maybeSpawnPowerup(laneIdx, z, y = 0.9, chance = 0.58) {
    if (Math.random() > chance) return false;
    const roll = Math.random();
    let type = 'magnet';
    if (roll < 0.12) type = 'jetpack';
    else if (roll < 0.24) type = 'magnet';
    else if (roll < 0.36) type = 'multiplier';
    else if (roll < 0.48) type = 'sneakers';
    else if (roll < 0.61) type = 'shield';
    else if (roll < 0.74) type = 'turbo';
    else if (roll < 0.85) type = 'slowmo';
    else if (roll < 0.94) type = 'coinstorm';
    else if (roll < 0.97) type = 'mystery';
    else type = 'key';
    this.addPowerup(type, laneIdx, z, y);
    return true;
  }

  spawnNextPattern(currentSpeed) {
    const z = this.nextPatternZ;
    const speedGap = Math.max(13, currentSpeed * 0.62);
    const kind = this.patternIndex % 6;
    this.patternIndex++;

    const shuffledLanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const l0 = shuffledLanes[0];
    const l1 = shuffledLanes[1];
    const l2 = shuffledLanes[2];

    let patternEndZ = z - 16;

    if (kind === 0) {
      // Ramp up onto a 2-car train + roof coins, side lane open with low barrier
      const trainEnd = this.addStationaryTrain(l0, z - 4.6, 2, true);
      this.addCoinLine(l0, z - 6, 6, 2.1, TRAIN_HEIGHT + 0.75);
      this.maybeSpawnPowerup(l0, trainEnd + 1.5, TRAIN_HEIGHT + 0.85, 0.42);

      this.addLowBarrier(l1, z - 5);
      this.addCoinLine(l2, z - 2, 5, 2.3, 0.75);
      patternEndZ = Math.min(trainEnd, z - 16);
    } else if (kind === 1) {
      // Twin stationary trains blocking 2 lanes, 1 clear corridor with coins + gantry
      const end1 = this.addStationaryTrain(l0, z, 2, false);
      const end2 = this.addStationaryTrain(l1, z - 2, 2, Math.random() > 0.4);
      if (Math.random() > 0.4) {
        this.addHighGantry(l2, z - 6);
      } else {
        this.addLowBarrier(l2, z - 6);
      }
      this.addCoinLine(l2, z + 1, 6, 2.2, 0.75);
      patternEndZ = Math.min(end1, end2);
    } else if (kind === 2) {
      // Oncoming Express Train in 1 lane + safe jump/slide in other lanes
      const movingEnd = this.addMovingTrain(l0, z - 28, 2, 14 + Math.random() * 5);
      this.addCoinLine(l1, z, 5, 2.2, 0.75, 1.5);
      this.addLowBarrier(l2, z - 4);
      this.maybeSpawnPowerup(l2, z - 9, 0.85, 0.45);
      patternEndZ = Math.max(z - 22, movingEnd + 14);
    } else if (kind === 3) {
      // Hurdle + Gantry rhythm across all 3 lanes (always solvable!)
      this.addLowBarrier(l0, z);
      this.addHighGantry(l1, z);
      this.addCoinLine(l2, z + 1, 4, 2.0, 0.75);

      this.addHighGantry(l0, z - 11);
      this.addLowBarrier(l2, z - 11);
      this.addCoinLine(l1, z - 9, 4, 2.0, 0.75);
      patternEndZ = z - 18;
    } else if (kind === 4) {
      // Rooftop parkour: Ramp -> 2-car train -> Gap -> 2-car train!
      const t1End = this.addStationaryTrain(l1, z - 4.6, 2, true);
      this.addCoinLine(l1, z - 6, 5, 2.2, TRAIN_HEIGHT + 0.75);

      const gap = 5.2;
      const t2Front = t1End - gap;
      this.addCoinLine(l1, t1End - 1.2, 3, 1.6, TRAIN_HEIGHT + 1.3, 1.4);
      const t2End = this.addStationaryTrain(l1, t2Front, 2, false);
      this.maybeSpawnPowerup(l1, t2Front - 4, TRAIN_HEIGHT + 0.85, 0.55);

      // Side obstacles
      this.addLowBarrier(l0, z - 8);
      this.addHighGantry(l2, t1End - 3);
      patternEndZ = t2End;
    } else {
      // Coin wave + Cone slalom + Powerup
      this.addCoinLine(l0, z, 4, 2.0, 0.75);
      this.addCoinLine(l1, z - 8, 4, 2.0, 0.75);
      this.addCoinLine(l2, z - 16, 4, 2.0, 0.75);
      this.addCone(l1, z - 2);
      this.addCone(l2, z - 9);
      this.maybeSpawnPowerup(l1, z - 18, 0.85, 0.55);
      patternEndZ = z - 24;
    }

    this.nextPatternZ = patternEndZ - speedGap;
  }

  spawnAerialCoins(startZ, length = 85) {
    // High-altitude coin arcs for Jetpack flight!
    let z = startZ;
    let lane = Math.floor(Math.random() * 3);
    while (z > startZ - length) {
      this.addCoinLine(lane, z, 5, 2.4, 7.6);
      z -= 14;
      lane = (lane + (Math.random() > 0.5 ? 1 : 2)) % 3;
    }
  }

  spawnCoinStorm(startZ, length = 70) {
    // Dense 3-lane golden wave for Coin Storm!
    for (let z = startZ; z > startZ - length; z -= 11) {
      this.addCoinLine(0, z, 3, 2.1, 0.75);
      this.addCoinLine(1, z - 2.5, 3, 2.1, 0.75);
      this.addCoinLine(2, z - 5, 3, 2.1, 0.75);
    }
  }

  update(dt, worldSpeed, playerPos, magnetActive, audio) {
    const dz = worldSpeed * dt;
    this.nextPatternZ += dz;

    // Recycle track segments infinitely
    let minSegZ = Infinity;
    for (const seg of this.segments) {
      seg.position.z += dz;
      if (seg.position.z < minSegZ) minSegZ = seg.position.z;
    }
    for (const seg of this.segments) {
      if (seg.position.z - SEGMENT_LENGTH / 2 > DESPAWN_Z) {
        seg.position.z = minSegZ - SEGMENT_LENGTH;
        minSegZ = seg.position.z;
      }
    }

    // Move obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      const moveZ = (worldSpeed + (obs.extraSpeed || 0)) * dt;
      obs.mesh.position.z += moveZ;
      obs.zMin += moveZ;
      obs.zMax += moveZ;

      // Play oncoming train horn when approaching player
      if (obs.type === 'moving_train' && !obs.hornPlayed && obs.zMax > -48 && obs.zMax < -28) {
        obs.hornPlayed = true;
        audio.playTrainHorn();
      }

      if (obs.zMin > DESPAWN_Z + 6) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update coins (spin + magnet pull)
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += dz;
      c.mesh.position.z = c.z;
      c.mesh.rotation.y += dt * 3.8;

      if (magnetActive && !c.collected) {
        const distSq =
          (c.x - playerPos.x) ** 2 +
          (c.y - (playerPos.y + 0.9)) ** 2 +
          (c.z - playerPos.z) ** 2;
        if (distSq < 26 * 26) {
          c.magnetPulling = true;
        }
      }

      if (c.magnetPulling && !c.collected) {
        const pull = Math.min(1, dt * 13);
        c.x += (playerPos.x - c.x) * pull;
        c.y += (playerPos.y + 0.95 - c.y) * pull;
        c.z += (playerPos.z - c.z) * pull;
        c.mesh.position.set(c.x, c.y, c.z);
      }

      if (c.collected || c.z > DESPAWN_Z) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    this.updateAmbient(dt);
    const t = performance.now() * 0.003;
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.z += dz;
      p.mesh.position.z = p.z;
      p.mesh.position.y = p.y + Math.sin(t + i) * 0.18;
      p.mesh.rotation.y += dt * 2.4;

      if (p.collected || p.z > DESPAWN_Z) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }

    // Spawn new patterns ahead
    while (this.nextPatternZ > -200) {
      this.spawnNextPattern(worldSpeed);
    }
  }

  updateAmbient(dt) {
    const t = performance.now() * 0.003;
    for (let i = 0; i < this.flags.length; i++) {
      const f = this.flags[i];
      if (f.axis === 'x') {
        f.cloth.rotation.x = Math.sin(t * 2.8 + i * 0.65) * 0.14;
      } else {
        f.cloth.rotation.y = f.baseRot + Math.sin(t * 2.2 + i * 0.9) * 0.16;
      }
    }

    for (const b of this.birds) {
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.position.y = b.baseY + Math.sin(t * 1.4 + b.phase) * 0.55;

      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.68;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;

      if (b.mesh.position.x > 30) b.mesh.position.x = -30;
      if (b.mesh.position.x < -30) b.mesh.position.x = 30;
      if (b.mesh.position.z > 8) b.mesh.position.z = -150;
      if (b.mesh.position.z < -155) b.mesh.position.z = -18;
    }

    for (let i = 0; i < this.doorMixers.length; i++) {
      this.doorMixers[i].update(dt);
    }
  }
}
