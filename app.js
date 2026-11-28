const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const toast = document.getElementById('toast');
const saved = JSON.parse(localStorage.getItem('dice-kombat-save') || '{}');
let diceCoins = Number.isFinite(saved.diceCoins) ? saved.diceCoins : 250;
let dieLevel = Number.isFinite(saved.dieLevel) ? saved.dieLevel : 1;
let bestWave = Number.isFinite(saved.bestWave) ? saved.bestWave : 0;
let rollCount = 1;
const oldStarterIds = new Set(['starter-iron-edge', 'starter-hood', 'starter-vest', 'starter-lucky-coin']);
const oldStarterNames = new Set(['Iron Edge', 'Trailblazer Hood', 'Ironbound Vest', 'Lucky Coin']);
let inventory = (Array.isArray(saved.inventory) ? saved.inventory : []).filter(item => !oldStarterIds.has(item.id) && !oldStarterNames.has(item.name)).map((item, index) => ({
  ...item,
  id: item.id || `drop-${index}-${String(item.name).replace(/\W/g, '').toLowerCase()}`,
  slot: item.slot || (item.type === 'weapon' ? 'weapon' : item.type === 'charm' ? 'charm' : 'armor'),
  stat: item.stat ?? item.attack ?? 1,
  statLabel: item.statLabel || `+${item.attack || item.stat || 1} ${item.type === 'weapon' ? 'ATK' : item.type === 'charm' ? 'LUCK' : 'DEF'}`,
}));
let loadout = { weapon: null, headgear: null, armor: null, charm: null, ...(saved.loadout || {}) };
if (!saved.loadout && saved.weapon) {
  let legacyWeapon = oldStarterNames.has(saved.weapon.name) ? null : inventory.find(item => item.name === saved.weapon.name && item.type === 'weapon');
  if (!legacyWeapon && !oldStarterNames.has(saved.weapon.name)) {
    legacyWeapon = { ...saved.weapon, id: 'legacy-equipped-weapon', slot: 'weapon', stat: saved.weapon.attack || 12, statLabel: saved.weapon.statLabel || `+${saved.weapon.attack || 12} ATK` };
    inventory.push(legacyWeapon);
  }
  if (legacyWeapon) loadout.weapon = legacyWeapon.id;
}
for (const slot of ['weapon', 'headgear', 'armor', 'charm']) {
  const owned = inventory.find(item => item.id === loadout[slot] && item.slot === slot);
  loadout[slot] = owned ? owned.id : null;
}
const emptyGear = {
  weapon: { name: 'Bare hands', icon: '👊', attack: 0, stat: 0, rarity: 'UNEQUIPPED' },
  headgear: { name: 'No headgear', icon: '—', stat: 0, rarity: 'UNEQUIPPED' },
  armor: { name: 'No armor', icon: '—', stat: 0, rarity: 'UNEQUIPPED' },
  charm: { name: 'No charm', icon: '—', stat: 0, rarity: 'UNEQUIPPED' },
};
let weapon = emptyGear.weapon;
let run = { active: false, wave: 1, enemyHp: 52, enemyMaxHp: 52, hp: 100, coins: 0, cleared: 0 };
let toastTimer;
let currentGameMode = null;
let accountUser = null;
let csrfToken = '';
let remoteSaveTimer;
let applyingAccountProgress = false;
let accountSaveWarningShown = false;

function save() {
  const progress = getCurrentProgress();
  localStorage.setItem('dice-kombat-save', JSON.stringify(progress));
  if (accountUser && !applyingAccountProgress) {
    clearTimeout(remoteSaveTimer);
    remoteSaveTimer = setTimeout(() => saveAccountProgress(progress), 500);
  }
}
function getCurrentProgress() {
  return { diceCoins, dieLevel, bestWave, inventory, loadout };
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
function setGameMessage(message) {
  document.getElementById('game2d-message').textContent = message;
}
function gameLoadout() {
  return {
    weapon,
    headgear: equippedItem('headgear'),
    armor: equippedItem('armor'),
    charm: equippedItem('charm'),
  };
}
function launchGame2D(mode, reset = false) {
  currentGameMode = mode;
  if (mode === 'endless' && (reset || !run.active)) resetRun();
  const overlay = document.getElementById('game2d-overlay');
  overlay.classList.remove('hidden');
  document.body.classList.add('game2d-open');
  document.getElementById('game2d-title').textContent = mode === 'endless' ? 'ENDLESS SURVIVAL' : 'ASHEN PEAKS';
  document.getElementById('game2d-kicker').textContent = mode === 'endless' ? 'SURVIVE THE NEVERENDING GAUNTLET' : 'CHAPTER 03 · ASHEN PASS';
  document.getElementById('game2d-weapon-icon').textContent = weapon.icon;
  document.getElementById('game2d-weapon-name').textContent = weapon.name;
  document.getElementById('game2d-restart').classList.add('hidden');
  document.getElementById('game2d-restart').textContent = mode === 'endless' ? 'START A NEW RUN' : 'TRY AGAIN';
  document.getElementById('game2d-wave').classList.toggle('hidden', mode !== 'endless');
  setGameMessage('WASD to move · Space to attack');
  const headgear = equippedItem('headgear') || emptyGear.headgear;
  const armor = equippedItem('armor') || emptyGear.armor;
  const options = {
    mode,
    wave: mode === 'endless' ? run.wave : 1,
    playerHp: mode === 'endless' ? run.hp : 100,
    coins: mode === 'endless' ? run.coins : 0,
    cleared: mode === 'endless' ? run.cleared : 0,
    enemyHp: mode === 'endless' ? run.enemyHp : undefined,
    enemyMaxHp: mode === 'endless' ? run.enemyMaxHp : undefined,
    attack: 16 + weapon.attack + dieLevel * 3,
    defense: headgear.stat + armor.stat,
    loadout: gameLoadout(),
  };
  if (window.DiceKombat2D) window.DiceKombat2D.start(options);
  else setGameMessage('The battle could not start. Refresh the page and try again.');
}
function closeGame2D() {
  window.DiceKombat2D?.stop();
  document.getElementById('game2d-overlay').classList.add('hidden');
  document.body.classList.remove('game2d-open');
  currentGameMode = null;
}
window.addEventListener('dicebattle:error', event => setGameMessage(event.detail?.message || 'The battle could not start.'));
window.addEventListener('dicebattle:state', event => {
  const state = event.detail;
  document.getElementById('game2d-player-hp').textContent = `${state.hp} / ${state.maxHp}`;
  document.getElementById('game2d-player-bar').style.width = `${state.hp / state.maxHp * 100}%`;
  document.getElementById('game2d-enemy-name').textContent = state.enemyName;
  document.getElementById('game2d-enemy-hp').textContent = `${state.enemyHp} / ${state.enemyMaxHp}`;
  document.getElementById('game2d-enemy-bar').style.width = `${state.enemyHp / state.enemyMaxHp * 100}%`;
  document.querySelector('#game2d-wave b').textContent = state.wave;
  if (state.mode === 'endless') {
    Object.assign(run, { active: true, hp: state.hp, wave: state.wave, enemyHp: state.enemyHp, enemyMaxHp: state.enemyMaxHp, coins: state.coins, cleared: state.cleared });
    renderRun();
  }
});
window.addEventListener('dicebattle:message', event => setGameMessage(event.detail?.text || ''));
window.addEventListener('dicebattle:wave', event => {
  const state = event.detail;
  Object.assign(run, { wave: state.wave, cleared: state.cleared, coins: state.coins });
  renderRun();
  setGameMessage(`Wave cleared! +${state.reward} Dice Coins toward this run. Wave ${state.wave} is coming!`);
});
window.addEventListener('dicebattle:victory', event => {
  const reward = 40 + Math.floor(Math.random() * 21);
  awardCoins(reward, `Adventure victory! +${reward} Dice Coins`);
  setGameMessage(`${event.detail?.enemy || 'Enemy'} defeated! You earned ${reward} Dice Coins.`);
  const restart = document.getElementById('game2d-restart');
  restart.textContent = 'PLAY AGAIN';
  restart.classList.remove('hidden');
});
window.addEventListener('dicebattle:defeated', event => {
  if (event.detail.mode === 'endless') {
    run.hp = 0;
    run.coins = event.detail.coins;
    run.cleared = event.detail.cleared;
    if (run.coins) awardCoins(run.coins, `Run over! You banked ${run.coins} Dice Coins.`);
    endRun();
    setGameMessage(`Run over. You survived ${run.cleared} wave${run.cleared === 1 ? '' : 's'} and banked ${run.coins} Coins.`);
  } else {
    setGameMessage('The Rover has fallen. Regroup and try the encounter again.');
  }
  const restart = document.getElementById('game2d-restart');
  restart.textContent = event.detail.mode === 'endless' ? 'START A NEW RUN' : 'TRY AGAIN';
  restart.classList.remove('hidden');
});
document.getElementById('game2d-exit').addEventListener('click', closeGame2D);
document.getElementById('game2d-touch-attack').addEventListener('click', () => window.DiceKombat2D?.attack());
document.getElementById('game2d-restart').addEventListener('click', () => {
  if (currentGameMode === 'endless') resetRun();
  launchGame2D(currentGameMode || 'adventure');
});
document.querySelectorAll('[data-game-key]').forEach(button => {
  const key = button.dataset.gameKey;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    window.DiceKombat2D?.move(key, true);
  });
  const release = () => window.DiceKombat2D?.move(key, false);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});
function goTo(page) {
  if (!pages.some(p => p.dataset.page === page)) page = 'arena';
  pages.forEach(p => p.classList.toggle('active', p.dataset.page === page));
  navItems.forEach(item => item.classList.toggle('active', item.dataset.tab === page));
  if (page === 'endless' && !run.active) resetRun();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (page === 'adventure') launchGame2D('adventure', true);
  if (page === 'endless') launchGame2D('endless');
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
  mythical: { label: 'MYTHICAL', multiplier: 6.5, color: 'mythical' },
  celestial: { label: 'CELESTIAL', multiplier: 7.8, color: 'celestial' },
  divine: { label: 'DIVINE', multiplier: 9, color: 'divine' },
  transcendent: { label: 'TRANSCENDENT', multiplier: 13, color: 'transcendent' },
  primordial: { label: 'PRIMORDIAL', multiplier: 17, color: 'primordial' },
};
const collectionRarityRank = Object.fromEntries(['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHICAL', 'CELESTIAL', 'DIVINE', 'TRANSCENDENT', 'PRIMORDIAL'].map((rarity, rank) => [rarity, rank]));
function getOdds(level = dieLevel) {
  const odds = {
    rare: Math.min(36, 28 + (level - 1) * .8),
    epic: Math.min(24, 13 + (level - 1) * .35),
    legendary: Math.min(16, 4 + (level - 1) * .2),
    mythical: Math.min(10, .4 + Math.max(0, level - 1) * .12),
    celestial: Math.min(2, .005 + Math.max(0, level - 8) * .035),
    divine: Math.min(6, .05 + Math.max(0, level - 5) * .08),
    transcendent: Math.min(3, .01 + Math.max(0, level - 10) * .04),
    primordial: Math.min(1, .001 + Math.max(0, level - 15) * .015),
  };
  odds.common = Math.max(0, 100 - Object.values(odds).reduce((sum, chance) => sum + chance, 0));
  return odds;
}
function rollRarity() {
  const odds = getOdds();
  let roll = Math.random() * 100;
  for (const key of ['primordial', 'transcendent', 'divine', 'celestial', 'mythical', 'legendary', 'epic', 'rare', 'common']) {
    roll -= odds[key];
    if (roll < 0) return rarityInfo[key];
  }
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
  return inventory.find(item => item.id === loadout[slot] && item.slot === slot) || null;
}
function updateGear() {
  weapon = equippedItem('weapon') || emptyGear.weapon;
  const headgear = equippedItem('headgear') || emptyGear.headgear;
  const armor = equippedItem('armor') || emptyGear.armor;
  const charm = equippedItem('charm') || emptyGear.charm;
  for (const [slot, item] of [['weapon', weapon], ['headgear', headgear], ['armor', armor], ['charm', charm]]) {
    document.getElementById(`gear-${slot}-icon`).textContent = item.icon;
    document.getElementById(`gear-${slot}`).textContent = item.name;
    document.getElementById(`gear-${slot}-detail`).textContent = item.statLabel ? `${item.rarity} · ${item.statLabel}` : 'UNEQUIPPED';
  }
  const power = 100 + weapon.attack + headgear.stat + armor.stat + charm.stat;
  document.getElementById('battle-weapon').textContent = weapon.id ? `${weapon.icon} ${weapon.name}` : '👊 Bare hands';
  document.getElementById('battle-power').textContent = `POWER ${power}`;
  document.getElementById('power-score').textContent = power;
  document.getElementById('stat-attack').textContent = 30 + weapon.attack;
  document.getElementById('stat-defense').textContent = 31 + headgear.stat + armor.stat;
  document.getElementById('stat-luck').textContent = `${12 + charm.stat}%`;
  document.getElementById('endless-weapon').textContent = `${weapon.icon} ${weapon.name}`;
  document.getElementById('character-weapon-glyph').textContent = weapon.id ? weapon.icon : '👊';
  document.getElementById('character-weapon-art').style.display = weapon.id ? '' : 'none';
  document.getElementById('character-headgear-art').style.display = headgear.id ? '' : 'none';
  document.getElementById('character-charm-art').style.display = charm.id ? '' : 'none';
  document.querySelector('.fighter-card').classList.toggle('rover-no-armor', !armor.id);
  renderCollection();
}
function applyAccountProgress(data) {
  applyingAccountProgress = true;
  diceCoins = Number.isFinite(data.diceCoins) ? data.diceCoins : 250;
  dieLevel = Number.isFinite(data.dieLevel) ? data.dieLevel : 1;
  bestWave = Number.isFinite(data.bestWave) ? data.bestWave : 0;
  inventory = (Array.isArray(data.inventory) ? data.inventory : []).filter(item => item && !oldStarterIds.has(item.id) && !oldStarterNames.has(item.name)).map((item, index) => ({
    ...item,
    id: item.id || `drop-${index}-${String(item.name || 'gear').replace(/\W/g, '').toLowerCase()}`,
    slot: item.slot || (item.type === 'weapon' ? 'weapon' : item.type === 'charm' ? 'charm' : 'armor'),
    stat: item.stat ?? item.attack ?? 1,
    statLabel: item.statLabel || `+${item.attack || item.stat || 1} ${item.type === 'weapon' ? 'ATK' : item.type === 'charm' ? 'LUCK' : 'DEF'}`,
  }));
  loadout = { weapon: null, headgear: null, armor: null, charm: null, ...(data.loadout || {}) };
  for (const slot of ['weapon', 'headgear', 'armor', 'charm']) {
    const owned = inventory.find(item => item.id === loadout[slot] && item.slot === slot);
    loadout[slot] = owned ? owned.id : null;
  }
  updateCoins();
  renderOdds();
  document.getElementById('best-wave').textContent = bestWave ? `WAVE ${bestWave}` : '—';
  updateGear();
  applyingAccountProgress = false;
  save();
}

async function accountRequest(url, options = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    if (csrfToken) headers['X-CSRFToken'] = csrfToken;
  }
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers });
  const data = await response.json().catch(() => null);
  if (!data) throw new Error('The account server is not responding. Run Dice Kombat with the Django server to use accounts.');
  if (data.csrfToken) csrfToken = data.csrfToken;
  if (!response.ok) {
    // Hosting platforms often return nested error objects for missing routes.
    // Convert those to useful text instead of displaying "[object Object]".
    const details = data.error ?? data.detail ?? data.message;
    const message = typeof details === 'string'
      ? details
      : details && typeof details === 'object'
        ? (details.message || details.detail || details.error_description || details.code || '')
        : '';
    if (response.status === 404 || response.status === 405) {
      throw new Error('Account sign-in is not available on this hosted version yet. Run Dice Kombat with the Django server locally, or connect a Django backend to the website.');
    }
    throw new Error(message || 'That request could not be completed. Please try again.');
  }
  return data;
}

async function saveAccountProgress(progress = getCurrentProgress()) {
  if (!accountUser) return false;
  try {
    await accountRequest('/api/progress/', { method: 'PUT', body: JSON.stringify(progress) });
    accountSaveWarningShown = false;
    document.getElementById('account-user').classList.remove('save-error');
    document.getElementById('account-user').title = 'Progress saved to your account';
    return true;
  } catch (error) {
    document.getElementById('account-user').classList.add('save-error');
    document.getElementById('account-user').title = 'Could not sync progress. Check your connection.';
    if (!accountSaveWarningShown) {
      showToast('Your progress is saved on this device. Account sync will retry when connected.');
      accountSaveWarningShown = true;
    }
    return false;
  }
}

function updateAccountHeader() {
  const signedIn = Boolean(accountUser);
  document.getElementById('account-login-btn').classList.toggle('hidden', signedIn);
  document.getElementById('account-signup-btn').classList.toggle('hidden', signedIn);
  document.getElementById('account-user').classList.toggle('hidden', !signedIn);
  document.getElementById('account-logout-btn').classList.toggle('hidden', !signedIn);
  document.getElementById('account-user').textContent = signedIn ? `◉ ${accountUser.username}` : '';
  if (signedIn) document.getElementById('account-user').title = 'Progress saved to your account';
}

function setAccountMode(mode) {
  const signingUp = mode === 'signup';
  document.getElementById('account-modal-title').textContent = signingUp ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK';
  document.getElementById('account-modal-copy').textContent = signingUp ? 'Create an account to keep your Dice Kombat progress.' : 'Log in to load your saved gear and Dice Coins.';
  document.getElementById('account-submit').textContent = signingUp ? 'CREATE ACCOUNT' : 'LOG IN';
  document.getElementById('account-confirm-group').classList.toggle('hidden', !signingUp);
  document.getElementById('account-confirm-password').required = signingUp;
  document.getElementById('account-password').autocomplete = signingUp ? 'new-password' : 'current-password';
  document.querySelectorAll('[data-auth-mode]').forEach(button => button.classList.toggle('active', button.dataset.authMode === mode));
  document.getElementById('account-feedback').textContent = '';
}

function openAccountModal(mode) {
  setAccountMode(mode);
  document.getElementById('account-modal').classList.remove('hidden');
  document.getElementById('account-username').focus();
}

async function loadAccountProgress({ keepLocalIfNew = false } = {}) {
  const result = await accountRequest('/api/progress/');
  if (result.progress) {
    applyAccountProgress(result.progress);
  } else if (keepLocalIfNew) {
    await saveAccountProgress(getCurrentProgress());
  } else {
    applyAccountProgress({ diceCoins: 250, dieLevel: 1, bestWave: 0, inventory: [], loadout: {} });
    await saveAccountProgress(getCurrentProgress());
  }
}

async function checkSignedInAccount() {
  try {
    const status = await accountRequest('/api/auth/status/');
    if (!status.authenticated) return;
    accountUser = status.user;
    updateAccountHeader();
    await loadAccountProgress();
  } catch (error) {
    // The static preview can still be played locally; accounts need Django.
    document.getElementById('account-feedback').textContent = error.message;
  }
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
  const sortedItems = inventory.map((item, index) => ({ item, index })).sort((a, b) =>
    (collectionRarityRank[b.item.rarity] ?? -1) - (collectionRarityRank[a.item.rarity] ?? -1) || b.index - a.index
  );
  sortedItems.forEach(({ item }) => {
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
  const rarityKeys = Object.keys(rarityInfo);
  const precision = value => value < 0.1 ? 3 : 2;
  const shownOdds = Object.fromEntries(rarityKeys.filter(key => key !== 'common').map(key => [key, Number(odds[key].toFixed(precision(odds[key])))]));
  shownOdds.common = Math.round((100 - rarityKeys.filter(key => key !== 'common').reduce((sum, key) => sum + shownOdds[key], 0)) * 1000) / 1000;
  for (const key of rarityKeys) {
    const label = `${shownOdds[key]}%`;
    const oddsLabel = document.getElementById(`${key}-odds`);
    const oddsBar = document.getElementById(`${key}-bar`);
    const rewardOdds = document.getElementById(`roll-${key}-odds`);
    if (oddsLabel) oddsLabel.textContent = label;
    if (oddsBar) oddsBar.style.width = `${shownOdds[key]}%`;
    if (rewardOdds) rewardOdds.textContent = label;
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
  altar.classList.remove('has-reward');
  altar.style.removeProperty('--reward-glow');
  document.getElementById('roll-showcase').classList.add('hidden');
  document.getElementById('die-face').textContent = '⚄';
  caption.textContent = 'THE FATES ARE TURNING…';
  const result = makeItem();
  setTimeout(() => {
    die.classList.remove('rolling');
    altar.classList.remove('is-rolling');
    altar.classList.remove('reveal');
    void altar.offsetWidth;
    altar.classList.add('reveal');
    const rewardGlow = { common: '#b1bdce', rare: '#70cfff', epic: '#c78aff', legendary: '#ffd265', mythical: '#f18bd7', celestial: '#aaa4ff', divine: '#fff0a0', transcendent: '#71f5e4', primordial: '#ff9c7c' }[result.color] || '#ffd265';
    altar.style.setProperty('--reward-glow', rewardGlow);
    altar.classList.add('has-reward');
    document.getElementById('roll-item-icon').textContent = result.icon;
    document.getElementById('roll-item-rarity').textContent = `${result.rarity} DROP`;
    document.getElementById('roll-item-name').textContent = result.name;
    document.getElementById('roll-item-type').textContent = `${result.slot.toUpperCase()} · ${result.type.toUpperCase()}`;
    document.getElementById('roll-item-stat').textContent = result.statLabel;
    document.getElementById('roll-showcase').classList.remove('hidden');
    caption.textContent = 'YOUR NEW GEAR IS READY';
    button.innerHTML = '<span>🎲</span> ROLL AGAIN';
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
document.getElementById('battle-button').addEventListener('click', () => launchGame2D('adventure', true));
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
  if (!run.active) resetRun();
  launchGame2D('endless');
});
document.getElementById('restart-endless').addEventListener('click', () => {
  resetRun();
  launchGame2D('endless');
});

document.querySelector('.avatar').addEventListener('click', () => showToast(`THE ROVER · LEVEL 08 · DICE LEVEL ${dieLevel}`));
document.getElementById('account-login-btn').addEventListener('click', () => openAccountModal('login'));
document.getElementById('account-signup-btn').addEventListener('click', () => openAccountModal('signup'));
document.getElementById('account-modal-close').addEventListener('click', () => document.getElementById('account-modal').classList.add('hidden'));
document.getElementById('account-modal').addEventListener('click', event => {
  if (event.target.id === 'account-modal') event.currentTarget.classList.add('hidden');
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape') document.getElementById('account-modal').classList.add('hidden');
});
document.querySelectorAll('[data-auth-mode]').forEach(button => button.addEventListener('click', () => setAccountMode(button.dataset.authMode)));
document.getElementById('account-form').addEventListener('submit', async event => {
  event.preventDefault();
  const mode = document.querySelector('[data-auth-mode].active')?.dataset.authMode || 'login';
  const feedback = document.getElementById('account-feedback');
  const submit = document.getElementById('account-submit');
  const username = document.getElementById('account-username').value.trim();
  const password = document.getElementById('account-password').value;
  const confirmPassword = document.getElementById('account-confirm-password').value;
  if (mode === 'signup' && password !== confirmPassword) {
    feedback.textContent = 'Those passwords do not match.';
    return;
  }
  const localProgress = getCurrentProgress();
  submit.disabled = true;
  feedback.textContent = mode === 'signup' ? 'Creating your account…' : 'Loading your saved game…';
  try {
    const result = await accountRequest(mode === 'signup' ? '/api/auth/signup/' : '/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password, confirmPassword }),
    });
    accountUser = result.user;
    updateAccountHeader();
    if (mode === 'signup') await saveAccountProgress(localProgress);
    else await loadAccountProgress();
    document.getElementById('account-modal').classList.add('hidden');
    document.getElementById('account-form').reset();
    showToast(`Welcome, ${accountUser.username}! Your progress is saved.`);
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
document.getElementById('account-logout-btn').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const progressSaved = await saveAccountProgress(getCurrentProgress());
    if (!progressSaved) throw new Error('Your latest progress did not sync. Check your connection and try again.');
    await accountRequest('/api/auth/logout/', { method: 'POST', body: '{}' });
    localStorage.removeItem('dice-kombat-save');
    window.location.reload();
  } catch (error) {
    button.disabled = false;
    showToast(error.message);
  }
});
updateCoins();
renderOdds();
document.getElementById('best-wave').textContent = bestWave ? `WAVE ${bestWave}` : '—';
updateGear();
checkSignedInAccount();
