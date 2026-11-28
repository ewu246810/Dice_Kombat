const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const toast = document.getElementById('toast');
const saved = JSON.parse(localStorage.getItem('dice-kombat-save') || '{}');
let diceCoins = Number.isFinite(saved.diceCoins) ? saved.diceCoins : 250;
let dieLevel = Number.isFinite(saved.dieLevel) ? saved.dieLevel : 1;
let bestWave = Number.isFinite(saved.bestWave) ? saved.bestWave : 0;
let rollCount = 1;
let inventory = Array.isArray(saved.inventory) ? saved.inventory : [];
let weapon = saved.weapon || { name: 'Iron Edge', icon: '🗡️', rarity: 'COMMON', attack: 12, power: 112, type: 'weapon', color: 'common' };
let run = { active: false, wave: 1, enemyHp: 52, enemyMaxHp: 52, hp: 100, coins: 0, cleared: 0 };
let toastTimer;

function save() {
  localStorage.setItem('dice-kombat-save', JSON.stringify({ diceCoins, dieLevel, bestWave, inventory, weapon }));
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2300);
}
function updateCoins() {
  document.getElementById('dice-coins').textContent = diceCoins.toLocaleString();
  document.getElementById('shop-coins').textContent = diceCoins.toLocaleString();
  save();
}
function goTo(page) {
  if (!pages.some(p => p.dataset.page === page)) page = 'arena';
  pages.forEach(p => p.classList.toggle('active', p.dataset.page === page));
  navItems.forEach(item => item.classList.toggle('active', item.dataset.tab === page));
  if (page === 'endless' && !run.active) resetRun();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
navItems.forEach(item => item.addEventListener('click', () => goTo(item.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => goTo(button.dataset.go)));

const wordA = ['Ashen','Storm','Moonlit','Runebound','Thorn','Ember','Frost','Dread','Sunken','Starforged','Wild','Hollow','Thunder','Gilded','Wraith','Verdant','Iron','Dusk','Skybreaker','Blood'];
const wordB = ['fang','whisper','breaker','keeper','reaver','song','bane','walker','shard','howl','brand','seeker','bloom','rider','wrath','spark','edge','crown','echo','thorn'];
const typeInfo = {
  weapon: { icons: ['🗡️','🏹','🔨','🪓','🔱','⚔️','🔮'], names: ['Blade','Longbow','Warhammer','Axe','Spear','Saber','Orb'], stat: 'ATK', base: 9 },
  armor: { icons: ['🛡️','🦺','🪖','🥋','⛑️'], names: ['Aegis','Vest','Helm','Wraps','Guard'], stat: 'DEF', base: 7 },
  charm: { icons: ['💍','📿','🧿','✨','🪬'], names: ['Talisman','Charm','Sigil','Token','Relic'], stat: 'LUCK', base: 3 },
};
const rarityInfo = {
  common: { label: 'COMMON', multiplier: 1, color: 'common' },
  rare: { label: 'RARE', multiplier: 1.8, color: 'rare' },
  epic: { label: 'EPIC', multiplier: 2.8, color: 'epic' },
  legendary: { label: 'LEGENDARY', multiplier: 4.5, color: 'legendary' },
};
function getOdds(level = dieLevel) {
  const rare = Math.min(42, 28 + (level - 1) * 1.5);
  const epic = Math.min(33, 13 + (level - 1) * 1.1);
  const legendary = Math.min(25, 4 + (level - 1) * .65);
  return { common: 100 - rare - epic - legendary, rare, epic, legendary };
}
function rollRarity() {
  const odds = getOdds();
  const roll = Math.random() * 100;
  if (roll < odds.legendary) return rarityInfo.legendary;
  if (roll < odds.legendary + odds.epic) return rarityInfo.epic;
  if (roll < odds.legendary + odds.epic + odds.rare) return rarityInfo.rare;
  return rarityInfo.common;
}
function makeItem() {
  const rarity = rollRarity();
  const types = ['weapon','weapon','weapon','armor','charm'];
  const type = types[Math.floor(Math.random() * types.length)];
  const info = typeInfo[type];
  const icon = info.icons[Math.floor(Math.random() * info.icons.length)];
  const name = `${wordA[Math.floor(Math.random() * wordA.length)]} ${wordB[Math.floor(Math.random() * wordB.length)]} ${info.names[Math.floor(Math.random() * info.names.length)]}`;
  const stat = Math.max(1, Math.round((info.base + Math.random() * 9) * rarity.multiplier * (1 + (dieLevel - 1) * .13)));
  const statLabel = `+${stat} ${info.stat}`;
  return { name, icon, rarity: rarity.label, rarityKey: rarity.color, color: rarity.color, type, attack: type === 'weapon' ? stat : 0, stat, statLabel, power: 100 + stat, generated: true };
}
function updateGear(item) {
  weapon = { ...item, power: 100 + item.attack };
  document.getElementById('gear-weapon').textContent = item.name;
  document.getElementById('gear-rarity').textContent = `${item.rarity} · ${item.statLabel || `+${item.attack} ATK`}`;
  document.getElementById('battle-weapon').textContent = `${item.icon} ${item.name}`;
  document.getElementById('battle-power').textContent = `POWER ${weapon.power}`;
  document.getElementById('power-score').textContent = weapon.power;
  document.getElementById('stat-attack').textContent = 30 + item.attack;
  document.getElementById('endless-weapon').textContent = `${item.icon} ${item.name}`;
}
function addToCollection(item, persist = true) {
  const grid = document.getElementById('collection-grid');
  const card = document.createElement('div');
  card.className = `collection-item ${item.color}`;
  card.dataset.type = item.type;
  card.innerHTML = `<span class="item-art">${item.icon}</span><span class="item-rarity">${item.rarity}</span><b>${item.name}</b><small>${item.type.toUpperCase()} · ${item.statLabel}</small>${item.type === 'weapon' ? '<span class="equipped-tag">EQUIPPED</span>' : ''}`;
  grid.prepend(card);
  const count = grid.querySelectorAll('.collection-item').length;
  document.getElementById('collection-count').textContent = count;
  document.getElementById('all-count').textContent = count;
  card.style.display = document.querySelector('.filter.active').dataset.filter === 'all' || document.querySelector('.filter.active').dataset.filter === item.type ? 'flex' : 'none';
  if (persist) {
    inventory.push(item);
    save();
  }
}

function renderOdds() {
  const odds = getOdds();
  const shownOdds = {
    rare: Math.round(odds.rare),
    epic: Math.round(odds.epic),
    legendary: Math.round(odds.legendary),
  };
  shownOdds.common = 100 - shownOdds.rare - shownOdds.epic - shownOdds.legendary;
  for (const key of ['common','rare','epic','legendary']) {
    document.getElementById(`${key}-odds`).textContent = `${shownOdds[key]}%`;
    document.getElementById(`${key}-bar`).style.width = `${shownOdds[key]}%`;
    document.getElementById(`roll-${key}-odds`).textContent = `${shownOdds[key]}%`;
  }
  document.getElementById('die-level').textContent = dieLevel;
  document.getElementById('upgrade-level').textContent = dieLevel;
  document.getElementById('next-level').textContent = dieLevel + 1;
  document.getElementById('odds-level').textContent = dieLevel;
  document.getElementById('roll-odds-level').textContent = dieLevel;
  document.getElementById('shop-die-name').childNodes[0].textContent = dieLevel >= 10 ? 'Fateforged Die ' : dieLevel >= 5 ? 'Runebound Die ' : 'Wanderer’s Die ';
  document.getElementById('upgrade-cost').textContent = upgradeCost().toLocaleString();
  document.getElementById('upgrade-bonus-text').textContent = `+${Math.min(10, 1.5 + dieLevel * .5).toFixed(1)}% rare chance · +${13}% item power`;
  document.getElementById('upgrade-hint').textContent = `Upgrade costs ${upgradeCost().toLocaleString()} Dice Coins. Earn coins in Adventure and Endless.`;
  document.getElementById('upgrade-button').disabled = diceCoins < upgradeCost();
}
function upgradeCost() { return Math.round(100 * Math.pow(dieLevel, 1.45)); }
function upgradeDie() {
  const cost = upgradeCost();
  if (diceCoins < cost) { showToast('Not enough Dice Coins. Fight for more!'); return; }
  diceCoins -= cost;
  dieLevel++;
  updateCoins();
  renderOdds();
  document.getElementById('shop-die-name').classList.remove('upgrade-pop');
  void document.getElementById('shop-die-name').offsetWidth;
  document.getElementById('shop-die-name').classList.add('upgrade-pop');
  showToast(`Dice upgraded to level ${dieLevel}!`);
}
document.getElementById('upgrade-button').addEventListener('click', upgradeDie);

document.getElementById('roll-button').addEventListener('click', () => {
  const die = document.getElementById('big-die');
  const altar = document.querySelector('.altar-panel');
  const button = document.getElementById('roll-button');
  const caption = document.getElementById('roll-caption');
  if (button.disabled) return;
  button.disabled = true;
  die.classList.add('rolling');
  altar.classList.add('is-rolling');
  caption.textContent = 'THE FATES ARE TURNING…';
  document.getElementById('roll-result').classList.add('hidden');
  const result = makeItem();
  setTimeout(() => {
    die.classList.remove('rolling');
    altar.classList.remove('is-rolling');
    altar.classList.remove('reveal');
    void altar.offsetWidth;
    altar.classList.add('reveal');
    document.getElementById('die-face').textContent = ['⚀','⚁','⚂','⚃','⚄','⚅'][Math.floor(Math.random()*6)];
    caption.textContent = `${result.rarity} ${result.type.toUpperCase()} DROP!`;
    const card = document.getElementById('roll-result');
    card.className = `result-card ${result.color}-result`;
    card.innerHTML = `<span class="result-art">${result.icon}</span><div><small>${result.rarity} · ${result.type.toUpperCase()} DROP</small><b>${result.name}</b><p>Procedurally forged at dice level ${dieLevel}. Added to your collection.</p></div><span class="result-stat">${result.statLabel}</span>`;
    if (result.type === 'weapon') updateGear(result);
    addToCollection(result);
    rollCount++;
    document.getElementById('quest-label').innerHTML = `${Math.min(rollCount,3)} / 3 <span>·</span> Reward: <b>100 ◈</b>`;
    if (rollCount >= 3) document.getElementById('quest-claim').disabled = false;
    button.disabled = false;
    showToast(`${result.rarity} ${result.name} rolled!`);
  }, 920);
});

function awardCoins(amount, message) {
  diceCoins += amount;
  updateCoins();
  renderOdds();
  showToast(message || `+${amount} Dice Coins`);
}
document.getElementById('battle-button').addEventListener('click', event => {
  const button = event.currentTarget;
  const result = document.getElementById('battle-result');
  button.disabled = true;
  button.textContent = '⚔ FIGHTING…';
  result.classList.add('hidden');
  setTimeout(() => {
    const win = Math.random() < .8 || weapon.attack >= 35;
    result.classList.remove('hidden');
    if (win) {
      const reward = 40 + Math.floor(Math.random() * 21);
      result.innerHTML = `🏆 <b>Victory!</b> The Ashen Warg is defeated. You earned <b>◈ ${reward} Dice Coins</b> and 250 XP.`;
      awardCoins(reward, `Victory! +${reward} Dice Coins`);
    } else {
      result.innerHTML = `💥 <b>Defeat!</b> The Warg got away. Upgrade your die or roll for stronger gear, then try again.`;
    }
    button.disabled = false;
    button.textContent = '⚔ FIGHT ASHEN WARG';
  }, 850);
});
document.getElementById('quest-claim').addEventListener('click', event => {
  if (rollCount < 3) return;
  awardCoins(100, 'Daily quest complete! +100 Dice Coins');
  event.currentTarget.textContent = 'CLAIMED';
  event.currentTarget.disabled = true;
});
document.querySelectorAll('.filter').forEach(filter => filter.addEventListener('click', () => {
  document.querySelectorAll('.filter').forEach(f => f.classList.remove('active'));
  filter.classList.add('active');
  document.querySelectorAll('.collection-item').forEach(item => {
    item.style.display = filter.dataset.filter === 'all' || item.dataset.type === filter.dataset.filter ? 'flex' : 'none';
  });
}));

const enemyNames = ['ASHEN WARG','CINDER OGRE','FROST WRAITH','IRON TROLL','VOID STALKER','EMBER WYRM'];
const enemyIcons = ['🐺','👹','👻','🧌','👾','🐲'];
function resetRun() {
  run = { active: true, wave: 1, enemyHp: 52 + dieLevel * 4, enemyMaxHp: 52 + dieLevel * 4, hp: 100, coins: 0, cleared: 0 };
  document.getElementById('endless-death').classList.add('hidden');
  document.getElementById('endless-fight').classList.remove('hidden');
  document.getElementById('endless-log').textContent = `The gate groans open. A ${enemyNames[0]} prowls into the arena.`;
  renderRun();
}
function renderRun() {
  document.getElementById('wave-number').textContent = run.wave;
  document.getElementById('endless-enemy').textContent = enemyIcons[(run.wave - 1) % enemyIcons.length];
  document.getElementById('endless-enemy-name').textContent = enemyNames[(run.wave - 1) % enemyNames.length];
  document.getElementById('enemy-hp-label').textContent = `${Math.max(0,run.enemyHp)} / ${run.enemyMaxHp}`;
  document.getElementById('enemy-hp-bar').style.width = `${Math.max(0,run.enemyHp) / run.enemyMaxHp * 100}%`;
  document.getElementById('player-hp-label').textContent = `${run.hp} / 100`;
  document.getElementById('player-hp-bar').style.width = `${run.hp}%`;
  document.getElementById('waves-cleared').textContent = run.cleared;
  document.getElementById('run-coins').textContent = run.coins;
  document.getElementById('endless-weapon').textContent = `${weapon.icon} ${weapon.name}`;
  document.getElementById('endless-fight').textContent = `⚔ FIGHT WAVE ${run.wave}`;
}
function endRun() {
  run.active = false;
  document.getElementById('endless-fight').classList.add('hidden');
  document.getElementById('death-summary').textContent = `You cleared ${run.cleared} wave${run.cleared === 1 ? '' : 's'} and earned ◈ ${run.coins} Dice Coins. Best: wave ${Math.max(bestWave, run.cleared)}.`;
  document.getElementById('endless-death').classList.remove('hidden');
  if (run.cleared > bestWave) bestWave = run.cleared;
  document.getElementById('best-wave').textContent = bestWave ? `WAVE ${bestWave}` : '—';
  save();
  showToast(`Run over! You survived ${run.cleared} waves.`);
}
document.getElementById('endless-fight').addEventListener('click', event => {
  const button = event.currentTarget;
  if (!run.active) return;
  button.disabled = true;
  button.textContent = '⚔ CLASHING…';
  setTimeout(() => {
    const playerHit = 16 + weapon.attack + dieLevel * 3 + Math.floor(Math.random() * 12);
    run.enemyHp = Math.max(0, run.enemyHp - playerHit);
    if (run.enemyHp <= 0) {
      const reward = 20 + run.wave * 5;
      run.coins += reward;
      run.cleared++;
      run.wave++;
      run.enemyMaxHp = 52 + dieLevel * 4 + (run.wave - 1) * 18;
      run.enemyHp = run.enemyMaxHp;
      document.getElementById('endless-log').innerHTML = `💥 You dealt ${playerHit} damage and defeated the enemy! <b>+${reward} Dice Coins</b>. Wave ${run.wave} approaches…`;
    } else {
      const enemyHit = Math.max(3, 8 + run.wave * 3 - Math.floor(dieLevel / 2));
      run.hp = Math.max(0, run.hp - enemyHit);
      document.getElementById('endless-log').innerHTML = `⚔ You dealt ${playerHit} damage. The ${enemyNames[(run.wave - 1) % enemyNames.length]} hit back for ${enemyHit}.`;
    }
    renderRun();
    button.disabled = false;
    if (run.hp <= 0) {
      if (run.coins) awardCoins(run.coins, `You banked ${run.coins} Dice Coins!`);
      endRun();
    }
  }, 420);
});
document.getElementById('restart-endless').addEventListener('click', resetRun);

document.querySelector('.avatar').addEventListener('click', () => showToast(`THE ROVER · LEVEL 08 · DICE LEVEL ${dieLevel}`));
updateCoins();
renderOdds();
document.getElementById('best-wave').textContent = bestWave ? `WAVE ${bestWave}` : '—';
inventory.forEach(item => addToCollection(item, false));
if (saved.weapon) updateGear(weapon);
