const enemyRoster = [
  { name: 'ASHEN WARG', color: '#a84e46', accent: '#ffb265', icon: '🐺', hp: 145, speed: 112 },
  { name: 'CINDER OGRE', color: '#a65336', accent: '#ffd06f', icon: '👹', hp: 205, speed: 78 },
  { name: 'FROST WRAITH', color: '#5687a4', accent: '#b0f3ff', icon: '👻', hp: 170, speed: 104 },
  { name: 'IRON TROLL', color: '#657d50', accent: '#d1e07c', icon: '🧌', hp: 235, speed: 72 },
  { name: 'VOID STALKER', color: '#76519d', accent: '#d89cff', icon: '👾', hp: 185, speed: 124 },
  { name: 'EMBER WYRM', color: '#b84c35', accent: '#ffe08a', icon: '🐲', hp: 215, speed: 92 },
];
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(`dicebattle:${name}`, { detail }));
const rarityTint = item => ({ COMMON: '#aab4c4', RARE: '#70cfff', EPIC: '#c78aff', LEGENDARY: '#ffd265', MYTHICAL: '#f18bd7', CELESTIAL: '#aaa4ff', DIVINE: '#fff0a0', TRANSCENDENT: '#71f5e4', PRIMORDIAL: '#ff9c7c' }[item?.rarity] || '#c7d2e0');

class DiceKombat2DArena {
  constructor() {
    this.canvas = document.getElementById('game2d-canvas');
    this.stage = document.getElementById('game2d-stage');
    this.ctx = this.canvas.getContext('2d');
    this.keys = new Set();
    this.effects = [];
    this.active = false;
    this.lastFrame = 0;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
    this.bindControls();
    this.resize();
  }

  resize() {
    const rect = this.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.player) {
      this.player.x = Math.min(this.width - 70, Math.max(70, this.player.x));
      this.player.y = Math.min(this.height - 80, Math.max(120, this.player.y));
      if (this.enemy) {
        this.enemy.x = this.width * 0.72;
        this.enemy.y = this.height * 0.5;
      }
    }
  }

  bindControls() {
    window.addEventListener('keydown', event => {
      if (!this.active) return;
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
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('pointerdown', event => {
      if (!this.active || event.pointerType === 'mouse') return;
      const rect = this.canvas.getBoundingClientRect();
      this.attack({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    });
  }

  move(key, pressed) {
    if (pressed) this.keys.add(String(key).toLowerCase());
    else this.keys.delete(String(key).toLowerCase());
  }

  start(options = {}) {
    this.resize();
    this.mode = options.mode || 'adventure';
    this.active = true;
    this.keys.clear();
    this.effects = [];
    this.hp = options.playerHp ?? 100;
    this.maxHp = options.maxHp ?? 100;
    this.wave = options.wave ?? 1;
    this.coins = options.coins ?? 0;
    this.cleared = options.cleared ?? 0;
    this.attackValue = options.attack ?? 28;
    this.defenseValue = options.defense ?? 0;
    this.loadout = options.loadout || {};
    this.weapon = this.loadout.weapon || {};
    this.player = { x: this.width * 0.29, y: this.height * 0.54, facing: 0, attackUntil: 0, invulnerableUntil: 0 };
    this.spawnEnemy(options.enemyHp, options.enemyMaxHp);
    this.nextEnemyAttack = performance.now() + 1100;
    this.lastAttackAt = 0;
    this.lastFrame = 0;
    this.canvas.focus?.();
    cancelAnimationFrame(this.frameId);
    this.emitState();
    this.draw(performance.now());
    this.frameId = requestAnimationFrame(time => this.frame(time));
  }

  spawnEnemy(enemyHp, enemyMaxHp) {
    const type = enemyRoster[(this.wave - 1) % enemyRoster.length];
    const maxHp = enemyMaxHp ?? (this.mode === 'endless' ? 62 + this.wave * 14 : type.hp);
    this.enemy = { ...type, maxHp, hp: enemyHp ?? maxHp, x: this.width * 0.72, y: this.height * 0.48, attackUntil: 0 };
    this.nextEnemyAttack = performance.now() + 1200;
  }

  attack(target) {
    if (!this.active || performance.now() - this.lastAttackAt < 430) return;
    this.lastAttackAt = performance.now();
    const player = this.player;
    const enemy = this.enemy;
    if (target) player.facing = Math.atan2(target.y - player.y, target.x - player.x);
    else player.facing = Math.atan2(enemy.y - player.y, enemy.x - player.x);
    player.attackUntil = performance.now() + 360;
    const ranged = ['🏹', '🔮', '✨'].includes(this.weapon.icon);
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (!ranged && dist > 106) {
      emit('message', { text: 'Move closer to strike!' });
      return;
    }
    if (ranged) {
      this.effects.push({ kind: 'projectile', x: player.x + Math.cos(player.facing) * 28, y: player.y + Math.sin(player.facing) * 28, targetX: enemy.x, targetY: enemy.y, startX: player.x, startY: player.y, born: performance.now(), color: rarityTint(this.weapon), icon: this.weapon.icon });
      emit('message', { text: `${this.weapon.name || 'Weapon'} unleashed!` });
    } else {
      const hitX = enemy.x;
      const hitY = enemy.y;
      this.hitEnemy();
      for (let i = 0; i < 14; i++) this.addSpark(hitX, hitY, rarityTint(this.weapon), player.facing + (Math.random() - 0.5) * 1.5);
      this.effects.push({ kind: 'slash', x: player.x, y: player.y, facing: player.facing, born: performance.now(), color: rarityTint(this.weapon) });
      emit('message', { text: `${this.weapon.name || 'Weapon'} lands a heavy strike!` });
    }
  }

  hitEnemy() {
    this.enemy.hp = Math.max(0, this.enemy.hp - this.attackValue - Math.floor(Math.random() * 11));
    if (this.enemy.hp <= 0) this.defeatEnemy();
    this.emitState();
  }

  addSpark(x, y, color, angle) {
    const speed = 50 + Math.random() * 190;
    this.effects.push({ kind: 'spark', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born: performance.now(), life: 250 + Math.random() * 300, color, size: 2 + Math.random() * 4 });
  }

  defeatEnemy() {
    if (this.mode === 'adventure') {
      this.active = false;
      emit('victory', { enemy: this.enemy.name });
      return;
    }
    const reward = 20 + this.wave * 5;
    this.coins += reward;
    this.cleared += 1;
    this.wave += 1;
    emit('wave', { reward, wave: this.wave, cleared: this.cleared, coins: this.coins });
    this.spawnEnemy();
    this.emitState();
  }

  frame(time) {
    if (!this.active) return;
    const dt = Math.min((time - this.lastFrame) / 1000 || 0, 0.04);
    this.lastFrame = time;
    this.update(dt, time);
    this.draw(time);
    if (this.active) this.frameId = requestAnimationFrame(next => this.frame(next));
  }

  update(dt, time) {
    const xAxis = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    const yAxis = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
    const length = Math.hypot(xAxis, yAxis);
    if (length) {
      const dx = xAxis / length;
      const dy = yAxis / length;
      this.player.x = Math.max(45, Math.min(this.width - 45, this.player.x + dx * 245 * dt));
      this.player.y = Math.max(112, Math.min(this.height - 56, this.player.y + dy * 245 * dt));
      this.player.facing = Math.atan2(dy, dx);
    }
    const dx = this.player.x - this.enemy.x;
    const dy = this.player.y - this.enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > 66) {
      this.enemy.x += dx / dist * this.enemy.speed * dt;
      this.enemy.y += dy / dist * this.enemy.speed * dt;
    }
    if (dist < 82 && time >= this.nextEnemyAttack) {
      const damage = Math.max(3, 10 + this.wave * 2 - Math.floor(this.defenseValue / 5));
      this.hp = Math.max(0, this.hp - damage);
      this.player.invulnerableUntil = time + 500;
      this.enemy.attackUntil = time + 300;
      this.nextEnemyAttack = time + 1400;
      for (let i = 0; i < 10; i++) this.addSpark(this.player.x, this.player.y, '#ff756e', Math.random() * Math.PI * 2);
      emit('message', { text: `The ${this.enemy.name} hits you for ${damage} damage!` });
      this.emitState();
      if (!this.hp) {
        this.active = false;
        emit('defeated', { wave: this.wave, cleared: this.cleared, coins: this.coins, mode: this.mode });
      }
    }
    this.updateEffects(time, dt);
  }

  updateEffects(time, dt) {
    this.effects = this.effects.filter(effect => {
      const age = time - effect.born;
      if (effect.kind === 'projectile') {
        const progress = Math.min(1, age / 250);
        effect.x = effect.startX + (effect.targetX - effect.startX) * progress;
        effect.y = effect.startY + (effect.targetY - effect.startY) * progress;
        if (progress >= 1) {
          this.hitEnemy();
          for (let i = 0; i < 18; i++) this.addSpark(effect.targetX, effect.targetY, effect.color, Math.random() * Math.PI * 2);
          return false;
        }
        return true;
      }
      if (effect.kind === 'spark') {
        effect.x += effect.vx * dt;
        effect.y += effect.vy * dt;
        effect.vx *= 0.96;
        effect.vy *= 0.96;
      }
      return age < (effect.life || 390);
    });
  }

  emitState() {
    emit('state', { mode: this.mode, hp: this.hp, maxHp: this.maxHp, enemyHp: this.enemy.hp, enemyMaxHp: this.enemy.maxHp, enemyName: this.enemy.name, wave: this.wave, coins: this.coins, cleared: this.cleared });
  }

  draw(time) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);
    this.drawArena(time);
    this.drawEnemy(time);
    this.drawHero(time);
    this.drawEffects(time);
  }

  drawArena(time) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#25344a');
    sky.addColorStop(0.48, '#41404a');
    sky.addColorStop(1, '#171c2b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const moon = ctx.createRadialGradient(w * 0.7, h * .2, 4, w * .7, h * .2, Math.min(w, h) * .45);
    moon.addColorStop(0, '#f2bd7d35');
    moon.addColorStop(1, '#ed9c4800');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);
    const cell = 74;
    for (let row = 0; row < Math.ceil(h / cell); row++) {
      for (let col = 0; col < Math.ceil(w / cell); col++) {
        const x = col * cell + (row % 2) * 5;
        const y = row * cell;
        ctx.fillStyle = (row + col) % 2 ? '#ffffff04' : '#080d170a';
        ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        ctx.strokeStyle = '#e3c99b0a';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
      }
    }
    ctx.save();
    ctx.translate(w * .5, h * .53);
    ctx.strokeStyle = '#e5bc6d3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.min(w * .37, 420), Math.min(h * .32, 230), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e9bf7040';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + time * .00012;
      const radius = Math.min(w * .37, 420);
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * Math.min(h * .32, 230);
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.lineTo(x + 7, y);
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x, y + 7);
      ctx.stroke();
    }
    ctx.restore();
    this.drawTorch(38, 95, time);
    this.drawTorch(w - 38, 95, time);
    this.drawTorch(38, h - 42, time);
    this.drawTorch(w - 38, h - 42, time);
    const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.max(w, h) * .75);
    vignette.addColorStop(0, '#090e1a00');
    vignette.addColorStop(1, '#070b19b0');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  drawTorch(x, y, time) {
    const ctx = this.ctx;
    const flicker = Math.sin(time * .012 + x) * 4;
    ctx.fillStyle = '#121722';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 23, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#755039';
    ctx.fillRect(x - 4, y - 6, 8, 25);
    const glow = ctx.createRadialGradient(x, y - 12, 1, x, y - 12, 31 + flicker);
    glow.addColorStop(0, '#ffe48c');
    glow.addColorStop(.25, '#ff874b99');
    glow.addColorStop(1, '#ff753000');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 12, 32 + flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd378';
    ctx.beginPath();
    ctx.moveTo(x, y - 2 - flicker);
    ctx.quadraticCurveTo(x - 12, y - 22, x + flicker, y - 34 - flicker);
    ctx.quadraticCurveTo(x + 16, y - 18, x, y - 2 - flicker);
    ctx.fill();
  }

  drawHero(time) {
    const ctx = this.ctx;
    const p = this.player;
    const blink = time < p.invulnerableUntil && Math.floor(time / 70) % 2 === 0;
    if (blink) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.facing);
    ctx.fillStyle = '#090e18a0';
    ctx.beginPath();
    ctx.ellipse(-2, 22, 29, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    if (time < p.attackUntil && !['🏹', '🔮', '✨'].includes(this.weapon.icon)) {
      const progress = 1 - (p.attackUntil - time) / 360;
      ctx.strokeStyle = rarityTint(this.weapon);
      ctx.globalAlpha = 1 - progress;
      ctx.lineWidth = 7;
      ctx.shadowColor = rarityTint(this.weapon);
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, 61, -1.1, 1.1);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#513840';
    ctx.beginPath();
    ctx.moveTo(-15, -8);
    ctx.lineTo(-24, 13);
    ctx.lineTo(-16, 24);
    ctx.lineTo(1, 28);
    ctx.lineTo(14, 17);
    ctx.lineTo(10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = this.loadout.armor ? rarityTint(this.loadout.armor) : '#704b3c';
    ctx.strokeStyle = this.loadout.armor ? '#f3d48c' : '#a27a56';
    ctx.lineWidth = this.loadout.armor ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(-17, -15, 34, 35, this.loadout.armor ? 9 : 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c59066';
    ctx.beginPath();
    ctx.arc(0, -19, 11, 0, Math.PI * 2);
    ctx.fill();
    if (this.loadout.headgear) {
      ctx.fillStyle = rarityTint(this.loadout.headgear);
      ctx.beginPath();
      ctx.arc(0, -22, 13, Math.PI, 0);
      ctx.lineTo(12, -16);
      ctx.lineTo(-12, -16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#242a38';
      ctx.fillRect(-10, -19, 20, 4);
    } else {
      ctx.fillStyle = '#382c2c';
      ctx.beginPath();
      ctx.arc(0, -27, 10, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = rarityTint(this.loadout.charm);
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    this.drawHeldWeapon(time);
    ctx.restore();
  }

  drawHeldWeapon(time) {
    const ctx = this.ctx;
    const icon = this.weapon.icon;
    const color = rarityTint(this.weapon);
    const attacking = time < this.player.attackUntil;
    const lift = attacking ? -10 : 0;
    ctx.save();
    ctx.translate(17, -5 + lift);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (!this.weapon.id) {
      ctx.fillStyle = '#b97e5c';
      ctx.strokeStyle = '#704b3c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(7, -8, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -13); ctx.lineTo(3, -5); ctx.moveTo(8, -14); ctx.lineTo(8, -5); ctx.moveTo(13, -12); ctx.lineTo(13, -5); ctx.stroke();
    } else if (icon === '🏹') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(7, -8, 20, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#f4e7c1';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(15, -26); ctx.lineTo(15, 10); ctx.stroke();
    } else if (icon === '🪓' || icon === '🔨') {
      ctx.strokeStyle = '#754d38'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(22, -26); ctx.stroke();
      ctx.fillStyle = color; ctx.strokeStyle = '#fff0bd'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (icon === '🔨') ctx.roundRect(10, -34, 22, 11, 3);
      else { ctx.moveTo(13, -31); ctx.lineTo(31, -38); ctx.lineTo(27, -19); ctx.lineTo(16, -22); }
      ctx.fill(); ctx.stroke();
    } else if (icon === '🔮' || icon === '✨') {
      ctx.strokeStyle = '#76533c'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(12, -25); ctx.stroke();
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(15, -30, 9, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = '#76513b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(18, -24); ctx.stroke();
      ctx.fillStyle = color; ctx.strokeStyle = '#fff1bf'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(9, -23); ctx.lineTo(18, -48); ctx.lineTo(24, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e8c16d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -20); ctx.lineTo(25, -12); ctx.stroke();
    }
    ctx.restore();
  }

  drawEnemy(time) {
    const ctx = this.ctx;
    const e = this.enemy;
    const scale = 1 + Math.sin(time * .005) * .035;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#080c1680';
    ctx.beginPath(); ctx.ellipse(0, 23, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = e.accent;
    ctx.shadowBlur = 15;
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 1, 30, 24, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#30222b';
    ctx.beginPath(); ctx.ellipse(-2, -13, 22, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.accent;
    ctx.shadowColor = e.accent; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.ellipse(-11, -12, 4, 5, 0, 0, Math.PI * 2); ctx.ellipse(8, -12, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff4dc'; ctx.font = '22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e.icon, 0, 34);
    if (time < e.attackUntil) {
      ctx.strokeStyle = '#ff7169'; ctx.lineWidth = 6; ctx.globalAlpha = .8;
      ctx.beginPath(); ctx.arc(0, 0, 45, .2, 2.7); ctx.stroke();
    }
    ctx.restore();
    const barW = 72;
    ctx.fillStyle = '#090d17cc'; ctx.fillRect(e.x - barW / 2, e.y - 54, barW, 7);
    ctx.fillStyle = '#f16660'; ctx.fillRect(e.x - barW / 2, e.y - 54, barW * e.hp / e.maxHp, 7);
  }

  drawEffects(time) {
    const ctx = this.ctx;
    for (const effect of this.effects) {
      const age = time - effect.born;
      ctx.save();
      if (effect.kind === 'projectile') {
        ctx.translate(effect.x, effect.y);
        ctx.shadowColor = effect.color; ctx.shadowBlur = 21;
        ctx.fillStyle = effect.color;
        if (effect.icon === '🏹') {
          ctx.rotate(Math.atan2(effect.targetY - effect.startY, effect.targetX - effect.startX));
          ctx.fillRect(-13, -2, 27, 4);
          ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(25, 0); ctx.lineTo(16, 6); ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(0, 0, 10 + Math.sin(age * .04) * 2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (effect.kind === 'spark') {
        ctx.globalAlpha = Math.max(0, 1 - age / effect.life);
        ctx.fillStyle = effect.color; ctx.shadowColor = effect.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(effect.x, effect.y, effect.size, 0, Math.PI * 2); ctx.fill();
      } else if (effect.kind === 'slash') {
        const progress = age / 390;
        ctx.translate(effect.x, effect.y); ctx.rotate(effect.facing);
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = effect.color; ctx.shadowColor = effect.color; ctx.shadowBlur = 22; ctx.lineWidth = 9 - progress * 6;
        ctx.beginPath(); ctx.arc(0, 0, 76 + progress * 9, -1.2 + progress * .5, 1.2 + progress * .5); ctx.stroke();
      }
      ctx.restore();
    }
  }

  stop() {
    this.active = false;
    this.keys.clear();
    cancelAnimationFrame(this.frameId);
  }
}

const arena = new DiceKombat2DArena();
window.DiceKombat2D = {
  start: options => arena.start(options),
  stop: () => arena.stop(),
  move: (key, pressed) => arena.move(key, pressed),
  attack: () => arena.attack(),
  resize: () => arena.resize(),
};
window.dispatchEvent(new Event('dicebattle:ready'));
