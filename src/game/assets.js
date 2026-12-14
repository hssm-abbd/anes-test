import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  CHARACTERS,
  TRAIN_CAR_LENGTH,
  TRAIN_HEIGHT,
  TRAIN_WIDTH,
} from './constants.js';

const MODEL_PATHS = {
  // Guard
  'guard': '/models/mini-characters/character-male-a.glb',

  // Trains & rail
  'train-subway-a': '/models/train/train-subway-a.glb',
  'train-subway-b': '/models/train/train-subway-b.glb',
  'train-subway-c': '/models/train/train-subway-c.glb',
  'train-city-a': '/models/train/train-city-a.glb',
  'train-city-b': '/models/train/train-city-b.glb',
  'train-bullet-a': '/models/train/train-bullet-a.glb',
  'train-bullet-b': '/models/train/train-bullet-b.glb',
  'rail': '/models/train/railroad-rail-straight.glb',

  // Collectibles & props
  'coin': '/models/platformer/coin-gold.glb',
  'key': '/models/platformer/key.glb',
  'star': '/models/platformer/star.glb',
  'jewel': '/models/platformer/jewel.glb',
  'crate': '/models/platformer/crate-item.glb',
  'skateboard': '/models/mini-skate/skateboard.glb',
  'barrier': '/models/city-roads/construction-barrier.glb',
  'cone': '/models/city-roads/construction-cone.glb',
  'sign': '/models/city-roads/sign-highway.glb',
  'light': '/models/city-roads/light-curved.glb',

  // City buildings & suburban houses
  'building-a': '/models/city-commercial/building-a.glb',
  'building-b': '/models/city-commercial/building-b.glb',
  'building-c': '/models/city-commercial/building-c.glb',
  'building-d': '/models/city-commercial/building-d.glb',
  'building-e': '/models/city-commercial/building-e.glb',
  'building-f': '/models/city-commercial/building-f.glb',
  'building-g': '/models/city-commercial/building-g.glb',
  'building-h': '/models/city-commercial/building-h.glb',
  'skyscraper-a': '/models/city-commercial/building-skyscraper-a.glb',
  'skyscraper-b': '/models/city-commercial/building-skyscraper-b.glb',
  'skyscraper-c': '/models/city-commercial/building-skyscraper-c.glb',
  'house-a': '/models/city-suburban/building-type-a.glb',
  'house-b': '/models/city-suburban/building-type-b.glb',
  'house-c': '/models/city-suburban/building-type-c.glb',
  'house-d': '/models/city-suburban/building-type-d.glb',
  'house-e': '/models/city-suburban/building-type-e.glb',
  'house-f': '/models/city-suburban/building-type-f.glb',
  'house-g': '/models/city-suburban/building-type-g.glb',
  'house-h': '/models/city-suburban/building-type-h.glb',
  'house-i': '/models/city-suburban/building-type-i.glb',
  'house-j': '/models/city-suburban/building-type-j.glb',
  'tree-large': '/models/city-suburban/tree-large.glb',
  'planter': '/models/city-suburban/planter.glb',
  'fence-low': '/models/city-suburban/fence-low.glb',
  'awning': '/models/city-commercial/detail-awning-wide.glb',
  'parasol': '/models/city-commercial/detail-parasol-a.glb',
};

export class AssetLibrary {
  constructor() {
    this.loader = new GLTFLoader();
    this.raw = new Map();
    this.templates = new Map();
  }

  async loadAll(onProgress) {
    const entries = [
      ...Object.entries(MODEL_PATHS),
      ...CHARACTERS.map((c) => [`char:${c.id}`, c.model]),
    ];
    let loaded = 0;

    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const resolvedUrl = url.startsWith('/')
            ? `${import.meta.env.BASE_URL}${url.slice(1)}`
            : url;
          const gltf = await this.loader.loadAsync(resolvedUrl);
          this.raw.set(key, gltf);
        } catch (err) {
          console.warn(`Failed to load model ${key} (${url}):`, err);
        } finally {
          loaded++;
          if (onProgress) onProgress(loaded / entries.length);
        }
      })
    );

    this.buildStaticTemplates();
  }

  normalizeToBox(sourceScene, targetSize, { centerXZ = true, groundY = 0, rotY = 0 } = {}) {
    const wrapper = new THREE.Group();
    const inner = sourceScene.clone(true);
    inner.rotation.y = rotY;
    inner.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const sx = targetSize.x && size.x > 0.0001 ? targetSize.x / size.x : null;
    const sy = targetSize.y && size.y > 0.0001 ? targetSize.y / size.y : null;
    const sz = targetSize.z && size.z > 0.0001 ? targetSize.z / size.z : null;

    let scaleX = sx ?? sy ?? sz ?? 1;
    let scaleY = sy ?? sx ?? sz ?? 1;
    let scaleZ = sz ?? sx ?? sy ?? 1;

    if (targetSize.uniform) {
      const u = sy ?? sx ?? sz ?? 1;
      scaleX = u;
      scaleY = u;
      scaleZ = u;
    }

    inner.scale.set(scaleX, scaleY, scaleZ);
    inner.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(inner);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);

    if (centerXZ) {
      inner.position.x -= center2.x;
      inner.position.z -= center2.z;
    }
    inner.position.y += groundY - box2.min.y;

    inner.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    wrapper.add(inner);
    return wrapper;
  }

  buildStaticTemplates() {
    // Trains (3 variants: subway, city, bullet)
    const trainConfigs = [
      ['train-subway-a', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-subway-b', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-subway-c', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-city-a', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-city-b', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-bullet-a', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
      ['train-bullet-b', { x: TRAIN_WIDTH, y: TRAIN_HEIGHT, z: TRAIN_CAR_LENGTH }],
    ];
    for (const [key, size] of trainConfigs) {
      const gltf = this.raw.get(key);
      if (gltf) {
        this.templates.set(key, this.normalizeToBox(gltf.scene, size, { groundY: 0.12 }));
      }
    }

    // Props
    const propSpecs = [
      ['coin', { y: 0.72, uniform: true }],
      ['key', { y: 0.88, uniform: true }],
      ['star', { y: 0.92, uniform: true }],
      ['jewel', { y: 0.85, uniform: true }],
      ['crate', { x: 0.95, y: 0.95, z: 0.95 }],
      ['skateboard', { x: 0.65, y: 0.25, z: 1.55 }],
      ['barrier', { x: 2.35, y: 1.15, z: 0.65, rotY: Math.PI / 2 }],
      ['cone', { y: 1.22, uniform: true }],
      ['light', { y: 6.5, uniform: true, rotY: Math.PI / 2 }],
      ['rail', { x: 2.4, y: 0.16, z: 10 }],
    ];
    for (const [key, size] of propSpecs) {
      const gltf = this.raw.get(key);
      if (gltf) {
        const { rotY = 0, ...targetSize } = size;
        this.templates.set(key, this.normalizeToBox(gltf.scene, targetSize, { rotY }));
      }
    }

    // Buildings, suburban houses & landscaping
    const bldgHeights = {
      'building-a': 13.5,
      'building-b': 14.5,
      'building-c': 11,
      'building-d': 14.5,
      'building-e': 13,
      'building-f': 15,
      'building-g': 12.5,
      'building-h': 14,
      'skyscraper-a': 24,
      'skyscraper-b': 34,
      'skyscraper-c': 30,
      'house-a': 8.2,
      'house-b': 8.8,
      'house-c': 7.8,
      'house-d': 9.2,
      'house-e': 8.4,
      'house-f': 9.5,
      'house-g': 8.0,
      'house-h': 9.0,
      'house-i': 8.6,
      'house-j': 9.4,
      'tree-large': 5.8,
      'planter': 1.25,
      'fence-low': 1.05,
      'awning': 1.6,
      'parasol': 2.6,
    };
    for (const [key, h] of Object.entries(bldgHeights)) {
      const gltf = this.raw.get(key);
      if (gltf) {
        this.templates.set(key, this.normalizeToBox(gltf.scene, { y: h, uniform: true }));
      }
    }
  }

  cloneTemplate(key) {
    const tpl = this.templates.get(key);
    if (tpl) return tpl.clone(true);
    return null;
  }

  createCharacterInstance(charId) {
    const cfg = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
    const rawKey = charId === 'guard' ? 'guard' : `char:${cfg.id}`;
    const gltf = this.raw.get(rawKey);

    const root = new THREE.Group();
    if (!gltf) {
      // Fallback stylized runner
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.35, 0.9, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0x00d2ff })
      );
      body.position.y = 0.9;
      body.castShadow = true;
      root.add(body);
      return { root, mixer: null, actions: {}, config: cfg };
    }

    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.rotation.y = charId === 'guard' ? Math.PI : cfg.facingY;
    cloned.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);

    const targetH = charId === 'guard' ? 1.92 : cfg.targetHeight;
    const scale = size.y > 0.0001 ? targetH / size.y : 1;
    cloned.scale.multiplyScalar(scale);
    cloned.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(cloned);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);
    cloned.position.x -= center2.x;
    cloned.position.z -= center2.z;
    cloned.position.y -= box2.min.y;

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    root.add(cloned);

    const mixer = new THREE.AnimationMixer(cloned);
    const actions = {};
    for (const clip of gltf.animations || []) {
      actions[clip.name] = mixer.clipAction(clip);
    }

    return { root, mixer, actions, config: cfg };
  }

  createCoinMesh() {
    const model = this.cloneTemplate('coin');
    if (model) {
      model.traverse((c) => {
        if (c.isMesh && c.material) {
          c.material = c.material.clone();
          c.material.emissive = new THREE.Color(0x553300);
          c.material.emissiveIntensity = 0.45;
          c.material.metalness = 0.65;
          c.material.roughness = 0.25;
        }
      });
      return model;
    }
    const geo = new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0x664400,
      metalness: 0.8,
      roughness: 0.2,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.4;
    return m;
  }

  createConeObstacle() {
    const group = new THREE.Group();
    const model = this.cloneTemplate('cone');
    if (model) {
      model.traverse((c) => {
        if (c.isMesh && c.material) {
          c.material = c.material.clone();
          c.material.emissive = new THREE.Color(0xff4500);
          c.material.emissiveIntensity = 0.32;
        }
      });
      group.add(model);
    } else {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.2, 14),
        new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0x9a3412, emissiveIntensity: 0.45 })
      );
      cone.position.y = 0.6;
      group.add(cone);
    }

    // Bright reflective white collar + glowing orange warning base ring on the tracks
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.31, 0.2, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    collar.position.y = 0.66;

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.78, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff6b00,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.06;

    group.add(collar, baseRing);
    return group;
  }

  createPowerupVisual(type) {
    const colorMap = {
      jetpack: 0xff5e3a,
      magnet: 0xef4444,
      multiplier: 0x38bdf8,
      sneakers: 0x10b981,
      shield: 0x0ea5e9,
      turbo: 0xd946ef,
      slowmo: 0x8b5cf6,
      coinstorm: 0xfbbf24,
      key: 0x22d3ee,
      mystery: 0xfacc15,
    };
    const color = colorMap[type] || 0xfacc15;

    const group = new THREE.Group();

    // Large glowing vertical aura ring + outer halo + vertical light pillar
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.075, 10, 28),
      new THREE.MeshBasicMaterial({ color })
    );
    glowRing.position.y = 0.72;
    group.add(glowRing);

    const floorHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.92, 24),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = -0.78;
    group.add(floorHalo);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 2.4, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.y = 0.4;
    group.add(pillar);

    const iconHolder = new THREE.Group();
    iconHolder.scale.setScalar(1.38);
    iconHolder.position.y = -0.05;
    group.add(iconHolder);

    if (type === 'key') {
      const key = this.cloneTemplate('key');
      if (key) {
        key.traverse((c) => {
          if (c.isMesh && c.material) {
            c.material = c.material.clone();
            c.material.emissive = new THREE.Color(0x0284c7);
            c.material.emissiveIntensity = 0.55;
          }
        });
        key.position.y = 0.12;
        iconHolder.add(key);
        return group;
      }
    }

    if (type === 'mystery') {
      const crate = this.cloneTemplate('crate');
      if (crate) {
        crate.traverse((c) => {
          if (c.isMesh && c.material) {
            c.material = c.material.clone();
            c.material.emissive = new THREE.Color(0xb45309);
            c.material.emissiveIntensity = 0.4;
          }
        });
        crate.position.y = 0.12;
        iconHolder.add(crate);
        return group;
      }
    }

    if (type === 'multiplier') {
      const star = this.cloneTemplate('star');
      if (star) {
        star.traverse((c) => {
          if (c.isMesh && c.material) {
            c.material = c.material.clone();
            c.material.color.setHex(0x38bdf8);
            c.material.emissive = new THREE.Color(0x1d4ed8);
            c.material.emissiveIntensity = 0.85;
          }
        });
        star.position.y = 0.12;
        iconHolder.add(star);
        return group;
      }
    }

    if (type === 'magnet') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.55,
        metalness: 0.4,
        roughness: 0.25,
      });
      const tipMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x475569,
        metalness: 0.8,
        roughness: 0.2,
      });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 10, 20, Math.PI), mat);
      arc.position.y = 0.62;
      const left = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 10), tipMat);
      left.position.set(-0.32, 0.48, 0);
      const right = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 10), tipMat);
      right.position.set(0.32, 0.48, 0);
      iconHolder.add(arc, left, right);
      return group;
    }

    if (type === 'jetpack') {
      const tankMat = new THREE.MeshStandardMaterial({
        color: 0xff6b35,
        emissive: 0xea580c,
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.25,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xca8a04,
        emissiveIntensity: 0.4,
        metalness: 0.7,
        roughness: 0.2,
      });
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.62, 12), tankMat);
      t1.position.set(-0.17, 0.56, 0);
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.62, 12), tankMat);
      t2.position.set(0.17, 0.56, 0);
      const cap1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 12), trimMat);
      cap1.position.set(-0.17, 0.94, 0);
      const cap2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 12), trimMat);
      cap2.position.set(0.17, 0.94, 0);
      iconHolder.add(t1, t2, cap1, cap2);
      return group;
    }

    if (type === 'shield') {
      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        metalness: 0.3,
        roughness: 0.2,
        transparent: true,
        opacity: 0.85,
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), shieldMat);
      core.position.y = 0.58;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd })
      );
      ring.position.y = 0.58;
      ring.rotation.x = Math.PI / 3;
      iconHolder.add(core, ring);
      return group;
    }

    if (type === 'turbo') {
      const flameMat = new THREE.MeshStandardMaterial({
        color: 0xd946ef,
        emissive: 0xa21caf,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      const tipMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xeab308,
        emissiveIntensity: 0.65,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 12), flameMat);
      cone.position.y = 0.62;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 20), tipMat);
      ring1.rotation.x = Math.PI / 2;
      ring1.position.y = 0.36;
      iconHolder.add(cone, ring1);
      return group;
    }

    if (type === 'slowmo') {
      const timeMat = new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        emissive: 0x5b21b6,
        emissiveIntensity: 0.7,
        metalness: 0.4,
        roughness: 0.25,
      });
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.36, 12), timeMat);
      top.rotation.x = Math.PI;
      top.position.y = 0.74;
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.36, 12), timeMat);
      bot.position.y = 0.42;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.05, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xc4b5fd })
      );
      rim.position.y = 0.58;
      iconHolder.add(top, bot, rim);
      return group;
    }

    if (type === 'coinstorm') {
      const jewel = this.cloneTemplate('jewel');
      const coinMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.65,
        metalness: 0.7,
        roughness: 0.2,
      });
      for (const [cx, cy, cz] of [[-0.22, 0.5, 0], [0.22, 0.5, 0], [0, 0.76, 0]]) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), coinMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(cx, cy, cz);
        iconHolder.add(disc);
      }
      if (jewel) {
        jewel.scale.setScalar(0.55);
        jewel.position.y = 0.15;
        iconHolder.add(jewel);
      }
      return group;
    }

    // Super Sneakers
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x444444 });
    const shoe1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.46), shoeMat);
    shoe1.position.set(-0.16, 0.56, 0);
    const sole1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.48), soleMat);
    sole1.position.set(-0.16, 0.43, 0);
    const shoe2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.46), shoeMat);
    shoe2.position.set(0.16, 0.64, 0.08);
    const sole2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.48), soleMat);
    sole2.position.set(0.16, 0.51, 0.08);
    iconHolder.add(shoe1, sole1, shoe2, sole2);
    return group;
  }

  createOverheadGantry() {
    // High barrier to slide/roll under! Clearance below = 1.18m, top = 2.65m
    const group = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x713f12,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.3,
    });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), legMat);
    leftLeg.position.set(-1.18, 1.35, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), legMat);
    rightLeg.position.set(1.18, 1.35, 0);
    rightLeg.castShadow = true;

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.05, 0.32), beamMat);
    board.position.set(0, 1.78, 0);
    board.castShadow = true;

    const barTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.36), stripeMat);
    barTop.position.set(0, 2.32, 0);

    const barBot = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.36), stripeMat);
    barBot.position.set(0, 1.24, 0);

    // Arrow pointing down
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), stripeMat);
    arrow.rotation.z = Math.PI;
    arrow.position.set(0, 1.76, 0.22);

    group.add(leftLeg, rightLeg, board, barTop, barBot, arrow);
    return group;
  }

  createLowBarrier() {
    const model = this.cloneTemplate('barrier');
    if (model) {
      // Add vibrant top hazard stripe for crystal-clear visibility at high speed
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.22, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0x9a3412,
          emissiveIntensity: 0.4,
        })
      );
      stripe.position.set(0, 1.02, 0);
      model.add(stripe);
      return model;
    }
    const g = new THREE.Group();
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.95, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf97316 })
    );
    bar.position.y = 0.5;
    g.add(bar);
    return g;
  }

  createTrainRamp() {
    // Sloped wedge leading from ground (z = +2.2, y = 0) up to train roof (z = -2.2, y = TRAIN_HEIGHT)
    const length = 4.6;
    const width = TRAIN_WIDTH * 0.96;
    const height = TRAIN_HEIGHT;

    const shape = new THREE.Shape();
    shape.moveTo(-length / 2, 0);
    shape.lineTo(length / 2, 0);
    shape.lineTo(length / 2, height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: false,
    });
    // Center width along X, align slope so +Z is low (0) and -Z is high (height)
    geo.translate(0, 0, -width / 2);
    geo.rotateY(Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.45,
      metalness: 0.2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const group = new THREE.Group();
    group.add(mesh);

    // Side rails / chevrons for visual pop
    const stripGeo = new THREE.BoxGeometry(0.14, 0.14, Math.hypot(length, height));
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xca8a04,
      emissiveIntensity: 0.5,
    });
    const angle = Math.atan2(height, length);
    for (const side of [-1, 1]) {
      const s = new THREE.Mesh(stripGeo, stripMat);
      s.position.set(side * (width / 2 - 0.08), height / 2 + 0.05, 0);
      s.rotation.x = angle;
      group.add(s);
    }

    return group;
  }
}
