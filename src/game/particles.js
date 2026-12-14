import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  }

  spawnBurst(pos, color, count = 12, speed = 7, life = 0.45, scale = 1) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.6 + Math.random() * 0.7));
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed,
          Math.random() * speed * 0.9 + 1.5,
          (Math.random() - 0.5) * speed
        ),
        life,
        maxLife: life,
        gravity: 16,
      });
    }
  }

  spawnTrail(pos, color, size = 0.22) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(this.geo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(size / 0.16);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 1.1,
        Math.random() * 0.9,
        4 + Math.random() * 2
      ),
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      disposeMat: true,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.disposeMat) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.multiplyScalar(0.96);
      if (p.mesh.material.transparent) {
        p.mesh.material.opacity = ratio;
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if (p.disposeMat) p.mesh.material.dispose();
    }
    this.particles.length = 0;
  }
}
