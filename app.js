const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const toast = document.getElementById('toast');
const saved = JSON.parse(localStorage.getItem('dice-kombat-save') || '{}');
let diceCoins = Number.isFinite(saved.diceCoins) ? saved.diceCoins : 250;
let dieLevel = Number.isFinite(saved.dieLevel) ? saved.dieLevel : 1;
let bestWave = Number.isFinite(saved.bestWave) ? saved.bestWave : 0;
let rollCount = 1;
const starterGear = [
  { id: 'starter-iron-edge', name: 'Iron Edge', icon: '🗡️', rarity: 'COMMON', type: 'weapon', slot: 'weapon', stat: 12, attack: 12, statLabel: '+12 ATK', color: 'common' },
  { id: 'starter-hood', name: 'Trailblazer Hood', icon: '🪖', rarity: 'COMMON', type: 'armor', slot: 'headgear', stat: 8, statLabel: '+8 DEF', color: 'common' },
  { id: 'starter-vest', name: 'Ironbound Vest', icon: '🦺', rarity: 'RARE', type: 'armor', slot: 'armor', stat: 18, statLabel: '+18 DEF', color: 'rare' },
  { id: 'starter-lucky-coin', name: 'Lucky Coin', icon: '💍', rarity: 'COMMON', type: 'charm', slot: 'charm', stat: 5, statLabel: '+5 LUCK', color: 'common' },
];
let inventory = (Array.isArray(saved.inventory) ? saved.inventory : []).map((item, index) => ({
  ...item,
  id: item.id || `drop-${index}-${String(item.name).replace(/\W/g, '').toLowerCase()}`,
  slot: item.slot || (item.type === 'weapon' ? 'weapon' : item.type === 'charm' ? 'charm' : 'armor'),
  stat: item.stat ?? item.attack ?? 1,
  statLabel: item.statLabel || `+${item.attack || item.stat || 1} ${item.type === 'weapon' ? 'ATK' : item.type === 'charm' ? 'LUCK' : 'DEF'}`,
}));
starterGear.forEach(item => { if (!inventory.some(owned => owned.id === item.id)) inventory.push(item); });
let loadout = saved.loadout || { weapon: 'starter-iron-edge', headgear: 'starter-hood', armor: 'starter-vest', charm: 'starter-lucky-coin' };
if (!saved.loadout && saved.weapon) {
  let legacyWeapon = inventory.find(item => item.name === saved.weapon.name && item.type === 'weapon');
  if (!legacyWeapon) {
    legacyWeapon = { ...saved.weapon, id: 'legacy-equipped-weapon', slot: 'weapon', stat: saved.weapon.attack || 12, statLabel: saved.weapon.statLabel || `+${saved.weapon.attack || 12} ATK` };
    inventory.push(legacyWeapon);
  }
  loadout = { ...loadout, weapon: legacyWeapon.id };
}
for (const item of starterGear) {
  if (!inventory.some(owned => owned.id === loadout[item.slot] && owned.slot === item.slot)) loadout[item.slot] = item.id;
}
let weapon = inventory.find(item => item.id === loadout.weapon) || starterGear[0];
let run = { active: false, wave: 1, enemyHp: 52, enemyMaxHp: 52, hp: 100, coins: 0, cleared: 0 };
let toastTimer;

function save() {
  localStorage.setItem('dice-kombat-save', JSON.stringify({ diceCoins, dieLevel, bestWave, inventory, loadout }));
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
  const slot = type === 'armor' ? (Math.random() < .5 ? 'headgear' : 'armor') : type;
  const info = typeInfo[type];
  const icon = info.icons[Math.floor(Math.random() * info.icons.length)];
  const name = `${wordA[Math.floor(Math.random() * wordA.length)]} ${wordB[Math.floor(Math.random() * wordB.length)]} ${info.names[Math.floor(Math.random() * info.names.length)]}`;
  const stat = Math.max(1, Math.round((info.base + Math.random() * 9) * rarity.multiplier * (1 + (dieLevel - 1) * .13)));
  const statLabel = `+${stat} ${info.stat}`;
  return { id: `drop-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, name, icon, rarity: rarity.label, rarityKey: rarity.color, color: rarity.color, type, slot, attack: type === 'weapon' ? stat : 0, stat, statLabel, power: 100 + stat, generated: true };
}
function equippedItem(slot) {
  return inventory.find(item => item.id === loadout[slot]) || starterGear.find(item => item.slot === slot);
}
function updateGear() {
  weapon = equippedItem('weapon');
  const headgear = equippedItem('headgear');
  const armor = equippedItem('armor');
  const charm = equippedItem('charm');
  for (const [slot, item] of [['weapon', weapon], ['headgear', headgear], ['armor', armor], ['charm', charm]]) {
    document.getElementById(`gear-${slot}-icon`).textContent = item.icon;
    document.getElementById(`gear-${slot}`).textContent = item.name;
    document.getElementById(`gear-${slot}-detail`).textContent = `${item.rarity} · ${item.statLabel}`;
  }
  const power = 100 + weapon.attack + headgear.stat + armor.stat + charm.stat;
  document.getElementById('battle-weapon').textContent = `${weapon.icon} ${weapon.name}`;
  document.getElementById('battle-power').textContent = `POWER ${power}`;
  document.getElementById('power-score').textContent = power;
  document.getElementById('stat-attack').textContent = 30 + weapon.attack;
  document.getElementById('stat-defense').textContent = 31 + headgear.stat + armor.stat;
  document.getElementById('stat-luck').textContent = `${12 + charm.stat}%`;
  document.getElementById('endless-weapon').textContent = `${weapon.icon} ${weapon.name}`;
  document.getElementById('character-weapon-glyph').textContent = weapon.icon;
  renderCollection();
}
function equipItem(id) {
  const item = inventory.find(owned => owned.id === id);
  if (!item) return;
  loadout[item.slot] = item.id;
  updateGear();
  save();
  showToast(`${item.name} equipped!`);
}
function addToCollection(item, persist = true) {
  if (persist) {
    inventory.push(item);
    save();
  }
  renderCollection();
}
function renderCollection() {
  const grid = document.getElementById('collection-grid');
  if (!grid) return;
  const selectedFilter = document.querySelector('.filter.active')?.dataset.filter || 'all';
  grid.innerHTML = '';
  inventory.forEach(item => {
    const isEquipped = loadout[item.slot] === item.id;
    const card = document.createElement('article');
    card.className = `collection-item ${item.color || 'common'}`;
    card.dataset.type = item.type;
    card.innerHTML = `<span class="item-art">${item.icon}</span><span class="item-rarity">${item.rarity}</span><b>${item.name}</b><small>${item.slot.toUpperCase()} · ${item.statLabel}</small><button class="equip-item-button ${isEquipped ? 'equipped' : ''}" data-equip="${item.id}" ${isEquipped ? 'disabled' : ''}>${isEquipped ? 'EQUIPPED' : 'EQUIP'}</button>`;
    if (selectedFilter !== 'all' && item.type !== selectedFilter) card.style.display = 'none';
    grid.appendChild(card);
  });
  document.getElementById('collection-count').textContent = inventory.length;
  document.getElementById('all-count').textContent = inventory.length;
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
    card.innerHTML = `<span class="result-art">${result.icon}</span><div><small>${result.rarity} · ${result.type.toUpperCase()} DROP</small><b>${result.name}</b><p>Added to your collection. Equip it from the Collection when you're ready.</p></div><span class="result-stat">${result.statLabel}</span>`;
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
document.getElementById('collection-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-equip]');
  if (button && !button.disabled) equipItem(button.dataset.equip);
});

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
updateGear();
