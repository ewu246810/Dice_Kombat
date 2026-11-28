import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const enemyRoster = [
  { name: 'ASHEN WARG', color: 0x67525b, size: 1 },
  { name: 'CINDER OGRE', color: 0x795241, size: 1.35 },
  { name: 'FROST WRAITH', color: 0x648a9e, size: 1.05 },
  { name: 'IRON TROLL', color: 0x617156, size: 1.4 },
  { name: 'VOID STALKER', color: 0x665583, size: 1.12 },
  { name: 'EMBER WYRM', color: 0x9b4e3c, size: 1.25 },
];

const rarityColor = item => ({ COMMON: 0x9daaba, RARE: 0x69caff, EPIC: 0xc18aff, LEGENDARY: 0xffc858, MYTHICAL: 0xf16dca, CELESTIAL: 0x9b96ff, DIVINE: 0xfff0a0, TRANSCENDENT: 0x71f5e4, PRIMORDIAL: 0xff8b69 }[item?.rarity] || 0xb9c6d8);
const event = (name, detail) => window.dispatchEvent(new CustomEvent(`dice3d:${name}`, { detail }));

class DiceKombatArena {
  constructor() {
    this.canvas = document.getElementById('game3d-canvas');
    this.stage = document.getElementById('game3d-stage');
    this.keys = new Set();
    this.mode = 'adventure';
    this.active = false;
    this.frozen = false;
    this.hp = 100;
    this.maxHp = 100;
    this.wave = 1;
    this.coins = 0;
    this.cleared = 0;
    this.attackValue = 28;
    this.defenseValue = 0;
    this.lastAttackAt = 0;
    this.nextEnemyAttack = 0;
    this.attackPoseUntil = 0;
    this.lastFrame = 0;
    this.effects = [];
    this.disposed = false;
    this.ensureRenderer();
    this.createWorld();
    this.bindControls();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
  }

  ensureRenderer() {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.resize();
  }

  createWorld() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x192438);
    this.scene.fog = new THREE.FogExp2(0x253348, 0.018);
    this.camera = new THREE.PerspectiveCamera(53, 1, 0.1, 110);
    this.camera.position.set(0, 4.5, 8);

    const skyLight = new THREE.HemisphereLight(0xb4d3ea, 0x54433c, 2.15);
    this.scene.add(skyLight);
    const sun = new THREE.DirectionalLight(0xffd69a, 3.1);
    sun.position.set(-8, 14, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.bias = -0.00035;
    this.scene.add(sun);
    const coolFill = new THREE.DirectionalLight(0x84bfff, 1.3);
    coolFill.position.set(7, 8, -8);
    this.scene.add(coolFill);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 130),
      new THREE.MeshStandardMaterial({ color: 0x514b43, roughness: 0.96, metalness: 0.02 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 90),
      new THREE.MeshStandardMaterial({ color: 0x82735b, roughness: 0.94 }),
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.018, -12);
    path.receiveShadow = true;
    this.scene.add(path);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(12.7, 0.09, 5, 96),
      new THREE.MeshStandardMaterial({ color: 0xc09855, emissive: 0x543b1f, roughness: 0.72 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.07;
    this.scene.add(ring);

    this.buildRuins();
    this.buildTerrain();
    this.buildFireflies();
    this.player = new THREE.Group();
    this.player.position.set(0, 0, 2);
    this.scene.add(this.player);
    this.cameraTarget = new THREE.Vector3();
    this.tempVector = new THREE.Vector3();
    this.worldClock = new THREE.Clock();
  }

  material(color, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.18, ...extra });
  }

  mesh(geometry, material, parent, position, scale) {
    const object = new THREE.Mesh(geometry, material);
    if (position) object.position.set(...position);
    if (scale) object.scale.set(...scale);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  buildRuins() {
    const stone = this.material(0x53565a, { roughness: 0.94 });
    const stoneLight = this.material(0x777064, { roughness: 0.92 });
    const gold = this.material(0xd2a755, { metalness: 0.66, roughness: 0.36 });
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index++) {
        const z = -5 - index * 8;
        const height = 4.4 + (index % 2) * 1.15;
        const pillar = this.mesh(new THREE.CylinderGeometry(0.36, 0.54, height, 7), stone, this.scene, [side * (6.3 + index * 0.45), height / 2, z]);
        pillar.rotation.z = side * (index % 2 ? -0.025 : 0.035);
        this.mesh(new THREE.BoxGeometry(1.4, 0.35, 1.35), stoneLight, this.scene, [side * (6.3 + index * 0.45), height + 0.1, z]);
        const sconce = this.mesh(new THREE.BoxGeometry(0.25, 0.75, 0.25), gold, this.scene, [side * (6.3 + index * 0.45), 2.4, z + 0.05]);
        sconce.rotation.z = side * 0.12;
      }
    }
    const altar = new THREE.Group();
    altar.position.set(0, 0, -16);
    this.scene.add(altar);
    this.mesh(new THREE.CylinderGeometry(1.35, 1.6, 0.42, 8), stone, altar, [0, 0.21, 0]);
    this.mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.28, 8), stoneLight, altar, [0, 0.56, 0]);
    const crystal = this.mesh(new THREE.OctahedronGeometry(0.62, 0), this.material(0x55c8df, { emissive: 0x145878, emissiveIntensity: 1.2, metalness: 0.4 }), altar, [0, 1.45, 0]);
    this.crystal = crystal;
    const crystalLight = new THREE.PointLight(0x4ad9ec, 13, 10, 2);
    crystalLight.position.set(0, 1.7, 0);
    altar.add(crystalLight);

    for (let index = 0; index < 5; index++) {
      const x = (index - 2) * 1.5;
      this.mesh(new THREE.BoxGeometry(0.25, 1.6 + (index % 2) * 0.4, 0.26), stoneLight, this.scene, [x, 0.8, -23 - (index % 2)]);
    }
  }

  buildTerrain() {
    const rockMaterial = this.material(0x343d4a, { roughness: 1 });
    const pineTrunk = this.material(0x4a382c, { roughness: 0.98 });
    const pineNeedles = [0x32433d, 0x435247, 0x39433f].map(color => this.material(color, { roughness: 0.96 }));
    for (let index = 0; index < 32; index++) {
      const side = index % 2 ? 1 : -1;
      const row = Math.floor(index / 2);
      const x = side * (8.5 + Math.sin(index * 2.1) * 4.6);
      const z = 3 - row * 4.6 + Math.cos(index * 1.7) * 2;
      const scale = 0.55 + ((index * 7) % 9) / 10;
      this.mesh(new THREE.DodecahedronGeometry(1, 0), rockMaterial, this.scene, [x, scale * 0.48, z], [scale, scale * 0.9, scale * 1.15]);
      if (index % 3 === 0) {
        const tree = new THREE.Group();
        tree.position.set(x + side * 1.8, 0, z - 1.2);
        this.scene.add(tree);
        this.mesh(new THREE.CylinderGeometry(0.12, 0.22, 1.3, 6), pineTrunk, tree, [0, 0.65, 0]);
        for (let tier = 0; tier < 3; tier++) {
          this.mesh(new THREE.ConeGeometry(0.88 - tier * 0.13, 1.55, 7), pineNeedles[(index + tier) % pineNeedles.length], tree, [0, 1.15 + tier * 0.68, 0]);
        }
      }
    }
    const mountainColors = [0x384151, 0x45495a, 0x3c4650, 0x4d4b54];
    for (let index = 0; index < 11; index++) {
      const angle = (index / 11) * Math.PI * 2;
      const radius = 32 + (index % 3) * 4;
      const height = 15 + (index % 4) * 4;
      const mountain = this.mesh(
        new THREE.ConeGeometry(10 + (index % 3), height, 7 + (index % 3)),
        this.material(mountainColors[index % mountainColors.length], { roughness: 1, flatShading: true }),
        this.scene,
        [Math.cos(angle) * radius, height * 0.45, Math.sin(angle) * radius - 12],
      );
      mountain.rotation.y = index * 0.7;
    }
    for (let index = 0; index < 8; index++) {
      const z = 4 - index * 5;
      for (const side of [-1, 1]) {
        const torchRoot = new THREE.Group();
        torchRoot.position.set(side * 5.4, 0, z);
        this.scene.add(torchRoot);
        this.mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 7), this.material(0x654537, { metalness: 0.1 }), torchRoot, [0, 0.72, 0]);
        const flame = this.mesh(new THREE.IcosahedronGeometry(0.2, 1), this.material(0xffab4f, { emissive: 0xf45b22, emissiveIntensity: 1.7 }), torchRoot, [0, 1.55, 0]);
        flame.userData.baseY = 1.55;
        flame.userData.flicker = index + side;
        this.flames ??= [];
        this.flames.push(flame);
        const light = new THREE.PointLight(0xff813a, 4, 7, 2);
        light.position.set(0, 1.6, 0);
        torchRoot.add(light);
      }
    }
  }

  buildFireflies() {
    const geometry = new THREE.SphereGeometry(0.035, 6, 6);
    const material = new THREE.MeshBasicMaterial({ color: 0xffd985 });
    this.fireflies = [];
    for (let index = 0; index < 32; index++) {
      const dot = new THREE.Mesh(geometry, material);
      dot.position.set((Math.sin(index * 17) * 0.5 + Math.cos(index * 6) * 0.5) * 14, 0.7 + (index % 7) * 0.35, 5 - (index * 7 % 45));
      dot.userData.phase = index * 1.7;
      dot.userData.baseY = dot.position.y;
      this.scene.add(dot);
      this.fireflies.push(dot);
    }
  }

  buildRover(loadout) {
    this.scene.remove(this.player);
    this.disposeGroup(this.player);
    this.player = new THREE.Group();
    this.scene.add(this.player);
    const armorItem = loadout.armor || {};
    const headItem = loadout.headgear || {};
    const charmItem = loadout.charm || {};
    const weaponItem = loadout.weapon || {};
    const armorMat = this.material(rarityColor(armorItem), { metalness: 0.48, roughness: 0.42 });
    const headMat = this.material(rarityColor(headItem), { metalness: 0.6, roughness: 0.34 });
    const trim = this.material(0xe5bd6a, { metalness: 0.7, roughness: 0.32, emissive: 0x32200b });
    const leather = this.material(0x533d3b, { roughness: 0.86 });
    const darkMetal = this.material(0x293344, { metalness: 0.62, roughness: 0.42 });
    const skin = this.material(0xb97e5c, { roughness: 0.9 });
    const boot = this.material(0x2e2930, { roughness: 0.9 });
    const coreColor = rarityColor(weaponItem);

    this.mesh(new THREE.BoxGeometry(0.62, 0.27, 0.38), leather, this.player, [0, 0.82, 0]);
    this.mesh(new THREE.BoxGeometry(0.86, 0.82, 0.48), armorMat, this.player, [0, 1.37, 0]);
    this.mesh(new THREE.BoxGeometry(0.94, 0.14, 0.52), trim, this.player, [0, 1.02, -0.01]);
    this.mesh(new THREE.BoxGeometry(0.16, 0.56, 0.52), darkMetal, this.player, [-0.27, 1.38, -0.035]);
    this.mesh(new THREE.BoxGeometry(0.16, 0.56, 0.52), darkMetal, this.player, [0.27, 1.38, -0.035]);
    this.mesh(new THREE.OctahedronGeometry(0.11, 0), this.material(coreColor, { emissive: coreColor, emissiveIntensity: 0.25, metalness: 0.42 }), this.player, [0, 1.43, -0.29]);
    this.mesh(new THREE.ConeGeometry(0.68, 1.02, 5), leather, this.player, [0, 1.05, 0.36], [1, 1, 0.34]);

    for (const side of [-1, 1]) {
      this.mesh(new THREE.SphereGeometry(0.28, 10, 8), armorMat, this.player, [side * 0.56, 1.67, 0]);
      const arm = this.mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.65, 8), leather, this.player, [side * 0.57, 1.25, -0.03]);
      arm.rotation.z = -side * 0.12;
      this.mesh(new THREE.BoxGeometry(0.22, 0.23, 0.25), armorMat, this.player, [side * 0.6, 0.99, -0.05]);
      const leg = this.mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.72, 8), darkMetal, this.player, [side * 0.2, 0.42, 0]);
      leg.rotation.z = side * 0.025;
      this.mesh(new THREE.BoxGeometry(0.32, 0.2, 0.46), boot, this.player, [side * 0.2, 0.13, -0.08]);
      this.mesh(new THREE.BoxGeometry(0.25, 0.2, 0.28), armorMat, this.player, [side * 0.56, 1.65, -0.04]);
    }
    this.mesh(new THREE.SphereGeometry(0.27, 12, 9), skin, this.player, [0, 2.03, 0]);
    const helmet = this.mesh(new THREE.SphereGeometry(0.33, 12, 8), headMat, this.player, [0, 2.17, 0]);
    helmet.scale.set(1.06, 0.72, 1.05);
    this.mesh(new THREE.BoxGeometry(0.48, 0.13, 0.38), darkMetal, this.player, [0, 2.07, -0.22]);
    this.mesh(new THREE.BoxGeometry(0.5, 0.08, 0.16), trim, this.player, [0, 2.2, -0.31]);
    const crest = this.mesh(new THREE.ConeGeometry(0.12, 0.5, 5), trim, this.player, [0, 2.53, 0.02]);
    crest.rotation.z = -0.12;

    const pendant = this.mesh(new THREE.OctahedronGeometry(0.105, 0), this.material(rarityColor(charmItem), { emissive: rarityColor(charmItem), emissiveIntensity: 0.4 }), this.player, [0, 1.17, -0.27]);
    pendant.rotation.z = Math.PI / 4;

    this.weaponPivot = new THREE.Group();
    this.weaponPivot.position.set(0.58, 1.33, -0.06);
    this.player.add(this.weaponPivot);
    const bladeMat = this.material(rarityColor(weaponItem), { metalness: 0.72, roughness: 0.27, emissive: rarityColor(weaponItem), emissiveIntensity: 0.18 });
    const grip = this.mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.32, 7), leather, this.weaponPivot, [0, 0.02, 0]);
    grip.rotation.z = 0.12;
    if (weaponItem.icon === '🏹') {
      const bow = this.mesh(new THREE.TorusGeometry(0.39, 0.045, 6, 16, Math.PI * 1.6), bladeMat, this.weaponPivot, [0.03, 0.48, 0]);
      bow.rotation.z = Math.PI * 0.7;
      const string = this.mesh(new THREE.BoxGeometry(0.018, 0.72, 0.018), trim, this.weaponPivot, [-0.14, 0.49, 0]);
      string.rotation.z = -0.1;
    } else if (weaponItem.icon === '🪓' || weaponItem.icon === '🔨') {
      this.mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.88, 7), leather, this.weaponPivot, [0, 0.43, 0]);
      const head = this.mesh(new THREE.BoxGeometry(0.5, weaponItem.icon === '🔨' ? 0.32 : 0.58, 0.16), bladeMat, this.weaponPivot, [0.02, 0.92, 0]);
      head.rotation.z = -0.1;
    } else if (weaponItem.icon === '🔮' || weaponItem.icon === '✨') {
      this.mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.87, 7), leather, this.weaponPivot, [0, 0.43, 0]);
      this.mesh(new THREE.OctahedronGeometry(0.24, 0), bladeMat, this.weaponPivot, [0, 1, 0]);
    } else {
      const sword = this.mesh(new THREE.BoxGeometry(0.14, 0.83, 0.08), bladeMat, this.weaponPivot, [0, 0.58, 0]);
      sword.rotation.z = -0.07;
      const point = this.mesh(new THREE.ConeGeometry(0.1, 0.23, 4), bladeMat, this.weaponPivot, [0.01, 1.09, 0]);
      point.rotation.z = Math.PI;
      this.mesh(new THREE.BoxGeometry(0.42, 0.1, 0.13), trim, this.weaponPivot, [0, 0.19, 0]);
    }

    const shieldMat = this.material(rarityColor(armorItem), { metalness: 0.46, roughness: 0.44 });
    const shield = this.mesh(new THREE.CylinderGeometry(0.37, 0.33, 0.13, 6), shieldMat, this.player, [-0.73, 1.2, -0.05]);
    shield.rotation.x = Math.PI / 2;
    shield.rotation.z = Math.PI / 6;
    this.mesh(new THREE.OctahedronGeometry(0.11, 0), trim, this.player, [-0.73, 1.2, -0.15]);
    this.player.position.set(0, 0, 2);
    this.player.rotation.y = 0;
  }

  buildEnemy(wave) {
    if (this.enemy) {
      this.scene.remove(this.enemy);
      this.disposeGroup(this.enemy);
    }
    this.enemy = new THREE.Group();
    this.scene.add(this.enemy);
    const type = enemyRoster[(wave - 1) % enemyRoster.length];
    const size = type.size;
    const hide = this.material(type.color, { roughness: 0.86, metalness: 0.12 });
    const underbelly = this.material(0x292c35, { roughness: 0.94 });
    const eye = this.material(0xff6750, { emissive: 0xff331e, emissiveIntensity: 1.8, roughness: 0.24 });
    const goldHorn = this.material(0xd2a755, { metalness: 0.45 });
    this.enemyBody = this.mesh(new THREE.SphereGeometry(0.62, 12, 9), hide, this.enemy, [0, 0.94 * size, 0], [0.92 * size, 0.58 * size, 1.15 * size]);
    this.mesh(new THREE.SphereGeometry(0.4, 12, 9), hide, this.enemy, [0, 1.2 * size, -0.88 * size], [0.85 * size, 0.75 * size, 0.82 * size]);
    this.mesh(new THREE.BoxGeometry(0.52 * size, 0.28 * size, 0.12), underbelly, this.enemy, [0, 0.7 * size, -0.64 * size]);
    for (const side of [-1, 1]) {
      const leg = this.mesh(new THREE.CylinderGeometry(0.12 * size, 0.19 * size, 0.65 * size, 7), underbelly, this.enemy, [side * 0.46 * size, 0.38 * size, -0.22 * size]);
      leg.rotation.z = side * 0.12;
      this.mesh(new THREE.CylinderGeometry(0.1 * size, 0.16 * size, 0.58 * size, 7), underbelly, this.enemy, [side * 0.45 * size, 0.33 * size, 0.69 * size]);
      this.mesh(new THREE.SphereGeometry(0.065 * size, 6, 5), eye, this.enemy, [side * 0.24 * size, 1.3 * size, -1.19 * size]);
      const ear = this.mesh(new THREE.ConeGeometry(0.13 * size, 0.42 * size, 5), hide, this.enemy, [side * 0.23 * size, 1.68 * size, -0.88 * size]);
      ear.rotation.z = -side * 0.18;
      if (wave % 3 === 0 || wave === 1) {
        const horn = this.mesh(new THREE.ConeGeometry(0.12 * size, 0.42 * size, 5), goldHorn, this.enemy, [side * 0.37 * size, 1.34 * size, -0.75 * size]);
        horn.rotation.z = side * 0.42;
      }
    }
    const tail = this.mesh(new THREE.ConeGeometry(0.12 * size, 0.62 * size, 6), hide, this.enemy, [0, 1.03 * size, 1.14 * size]);
    tail.rotation.x = Math.PI / 2.6;
    this.enemy.scale.setScalar(size);
    this.enemy.position.set(0, 0, -5.5);
    this.enemy.userData.baseY = 0;
    this.enemyName = type.name;
  }

  disposeGroup(group) {
    group.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
        else object.material.dispose();
      }
    });
  }

  resize() {
    if (!this.renderer || !this.stage) return;
    const rect = this.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
  }

  bindControls() {
    window.addEventListener('keydown', event => {
      if (!this.active || this.frozen) return;
      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
        event.preventDefault();
        this.keys.add(key);
      }
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) this.attack();
      }
    });
    window.addEventListener('keyup', event => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('pointerdown', event => {
      if (this.active && event.pointerType !== 'mouse') this.attack();
    });
  }

  move(key, pressed) {
    const normalized = String(key).toLowerCase();
    if (pressed) this.keys.add(normalized);
    else this.keys.delete(normalized);
  }

  start(options = {}) {
    try {
      this.ensureRenderer();
    } catch (error) {
      event('error', { message: 'This browser could not start the 3D arena. Try refreshing or using a browser with WebGL enabled.' });
      return false;
    }
    this.mode = options.mode || 'adventure';
    this.active = true;
    this.frozen = false;
    this.keys.clear();
    this.hp = options.playerHp ?? 100;
    this.maxHp = options.maxHp ?? 100;
    this.wave = options.wave ?? 1;
    this.coins = options.coins ?? 0;
    this.cleared = options.cleared ?? 0;
    this.attackValue = options.attack ?? 28;
    this.defenseValue = options.defense ?? 0;
    this.lastAttackAt = 0;
    this.nextEnemyAttack = performance.now() + 1500;
    this.buildRover(options.loadout || {});
    this.spawnEnemy(options.enemyHp, options.enemyMaxHp);
    this.resize();
    this.renderer.setAnimationLoop(time => this.frame(time));
    this.emitState();
    return true;
  }

  spawnEnemy(enemyHp, enemyMaxHp) {
    this.buildEnemy(this.wave);
    const forwardX = -Math.sin(this.player.rotation.y);
    const forwardZ = -Math.cos(this.player.rotation.y);
    this.enemy.position.set(this.player.position.x + forwardX * 5.8, 0, this.player.position.z + forwardZ * 5.8);
    this.enemyHp = enemyHp ?? (this.mode === 'endless' ? 52 + this.wave * 4 + (this.wave - 1) * 18 : 145);
    this.enemyMaxHp = enemyMaxHp ?? this.enemyHp;
    this.enemyDamage = this.mode === 'endless' ? 8 + this.wave * 3 : 11;
    this.nextEnemyAttack = performance.now() + 1500;
  }

  attack() {
    if (!this.active || this.frozen || !this.player || performance.now() - this.lastAttackAt < 520) return;
    this.lastAttackAt = performance.now();
    this.attackPoseUntil = performance.now() + 330;
    const dx = this.enemy.position.x - this.player.position.x;
    const dz = this.enemy.position.z - this.player.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 3.6) {
      event('message', { text: 'Move closer to reach the enemy!' });
      return;
    }
    this.enemyHp = Math.max(0, this.enemyHp - this.attackValue - Math.floor(Math.random() * 10));
    this.makeHitEffect();
    event('message', { text: `A hit lands for ${this.attackValue} damage!` });
    if (this.enemyHp <= 0) this.defeatEnemy();
    this.emitState();
  }

  makeHitEffect() {
    const material = new THREE.MeshBasicMaterial({ color: 0xffd878, transparent: true, opacity: 1 });
    const effect = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 5, 18), material);
    effect.position.copy(this.enemy.position).add(new THREE.Vector3(0, 1.2, 0));
    this.scene.add(effect);
    this.effects.push({ mesh: effect, until: performance.now() + 350 });
  }

  defeatEnemy() {
    if (this.mode === 'adventure') {
      this.frozen = true;
      event('victory', { enemy: this.enemyName });
      return;
    }
    const reward = 20 + this.wave * 5;
    this.coins += reward;
    this.cleared += 1;
    this.wave += 1;
    event('wave', { reward, wave: this.wave, cleared: this.cleared, coins: this.coins });
    this.spawnEnemy();
  }

  frame(time) {
    if (!this.active) return;
    const delta = Math.min((time - this.lastFrame) / 1000 || 0, 0.045);
    this.lastFrame = time;
    if (!this.frozen) this.update(delta, time);
    this.renderer.render(this.scene, this.camera);
  }

  update(delta, time) {
    const axisX = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    const axisZ = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
    const length = Math.hypot(axisX, axisZ);
    if (length > 0) {
      const dx = axisX / length;
      const dz = axisZ / length;
      const speed = 5.4;
      this.player.position.x = THREE.MathUtils.clamp(this.player.position.x + dx * speed * delta, -20, 20);
      this.player.position.z = THREE.MathUtils.clamp(this.player.position.z + dz * speed * delta, -35, 14);
      this.player.rotation.y = Math.atan2(-dx, -dz);
      this.player.position.y = Math.abs(Math.sin(time * 0.012)) * 0.025;
    }

    const dx = this.player.position.x - this.enemy.position.x;
    const dz = this.player.position.z - this.enemy.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1.95 && distance < 15) {
      const speed = this.mode === 'endless' ? Math.min(1.8 + this.wave * 0.05, 3.1) : 1.6;
      this.enemy.position.x += (dx / distance) * speed * delta;
      this.enemy.position.z += (dz / distance) * speed * delta;
      this.enemy.rotation.y = Math.atan2(-dx, -dz);
    }
    this.enemy.position.y = Math.sin(time * 0.0024) * 0.055;
    if (distance < 2.25 && time > this.nextEnemyAttack) {
      const armor = Math.floor(this.defenseValue / 4);
      const damage = Math.max(3, this.enemyDamage - armor);
      this.hp = Math.max(0, this.hp - damage);
      this.nextEnemyAttack = time + (this.mode === 'endless' ? 1350 : 1750);
      event('message', { text: `The ${this.enemyName} strikes for ${damage} damage!` });
      this.emitState();
      if (this.hp <= 0) {
        this.frozen = true;
        event('defeated', { wave: this.wave, cleared: this.cleared, coins: this.coins, mode: this.mode });
      }
    }

    if (this.weaponPivot) {
      const remaining = Math.max(0, (this.attackPoseUntil - time) / 330);
      this.weaponPivot.rotation.x = -Math.sin((1 - remaining) * Math.PI) * 1.65;
    }
    if (this.crystal) this.crystal.rotation.y += delta * 0.8;
    for (const flame of this.flames || []) flame.position.y = flame.userData.baseY + Math.sin(time * 0.012 + flame.userData.flicker) * 0.045;
    for (const dot of this.fireflies || []) dot.position.y = dot.userData.baseY + Math.sin(time * 0.0014 + dot.userData.phase) * 0.17;
    this.updateEffects(time);
    this.followCamera(delta);
  }

  updateEffects(time) {
    this.effects = this.effects.filter(effect => {
      const remaining = effect.until - time;
      if (remaining <= 0) {
        this.scene.remove(effect.mesh);
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
        return false;
      }
      const progress = 1 - remaining / 350;
      effect.mesh.scale.setScalar(1 + progress * 1.6);
      effect.mesh.material.opacity = 1 - progress;
      return true;
    });
  }

  followCamera(delta) {
    const yaw = this.player.rotation.y;
    const offset = new THREE.Vector3(Math.sin(yaw) * 7.7, 4.1, Math.cos(yaw) * 7.7);
    const desired = this.player.position.clone().add(offset);
    this.camera.position.lerp(desired, 1 - Math.exp(-5 * delta));
    this.cameraTarget.copy(this.player.position).add(new THREE.Vector3(0, 1.15, -1.3));
    this.camera.lookAt(this.cameraTarget);
  }

  emitState() {
    event('state', {
      mode: this.mode,
      hp: this.hp,
      maxHp: this.maxHp,
      enemyHp: this.enemyHp,
      enemyMaxHp: this.enemyMaxHp,
      enemyName: this.enemyName,
      wave: this.wave,
      coins: this.coins,
      cleared: this.cleared,
    });
  }

  stop() {
    this.active = false;
    this.frozen = true;
    this.keys.clear();
    this.renderer?.setAnimationLoop(null);
  }
}

let arena;
try {
  arena = new DiceKombatArena();
  window.DiceKombat3D = {
    start: options => arena.start(options),
    stop: () => arena.stop(),
    move: (key, pressed) => arena.move(key, pressed),
    attack: () => arena.attack(),
    resize: () => arena.resize(),
    pause: () => { arena.frozen = true; },
  };
  window.dispatchEvent(new Event('dice3d:ready'));
} catch (error) {
  event('error', { message: 'The 3D arena could not start. Check that WebGL is enabled in your browser.' });
}
