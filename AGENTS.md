# Dice Kombat design decisions

## Product direction

- Dice Kombat is a browser based fantasy combat game prototype focused on rolling for gear, building a loadout, and taking that gear into adventure battles.
- Keep the experience lively and game-like, with clear rewards, visible progression, and short, direct calls to action.
- The interface is an original fantasy game layout. Use a persistent bottom tab bar for Home, Adventure, Roll, Armory, Collection, and Shop; each tab switches the main view in place.

## Visual direction

- Use a dark midnight blue base with layered slate panels, warm gold highlights, and orange firelight. Rarity colors are neutral for Common, blue for Rare, violet for Epic, gold for Legendary, magenta for Mythical, periwinkle for Celestial, pale gold for Divine, teal for Transcendent, and ember coral for Primordial.
- Aim for an illustrated fantasy frontier mood: dramatic lighting, glowing edges, atmospheric gradients, depth, and restrained ornamental details.
- Show the Rover as a visible, physical character illustration in the Armory. Keep the character stage prominent beside the equipment slots; use editable vector/CSS art before adding raster dependencies.
- The dice altar is the visual centerpiece. Keep the die large and dimensional, with animated floating, orbit rings, rune accents, sparks, a spin while rolling, and a bright reveal when the reward lands.
- When a roll finishes, replace the die in the altar with a large animated item showcase. Clearly show the item's art, name, rarity, slot/type, and stat with a glow that matches the rarity; keep the reveal prominent rather than as a card below the altar.
- Use motion to make rewards and navigation feel responsive. Respect `prefers-reduced-motion` in CSS.
- Use the condensed display face for bold game headings and the sans serif body face for interface text. Keep small labels uppercase and letter spaced.
- Keep the layout responsive: desktop can use multiple columns; on narrow screens, stack cards and preserve comfortable touch targets and a readable bottom navigation.

## Interaction decisions

- Rolls procedurally generate weapons, armor, and charms from randomized names, icons, rarities, and stats. The large combination space and die-level stat scaling are intended to make drops feel effectively endless; keep rolls varied and add new word, icon, and gear pools when extending content.
- Loot rarities are Common, Rare, Epic, Legendary, Mythical, Celestial, Divine, Transcendent, and Primordial. Keep each rarity in the roll distribution, reward and forge odds, collection styling, reward reveal, and equipped gear colors. Rare tiers should stay meaningfully scarce; upgrade levels improve their chances, and shown odds must match the roll logic and sum to 100%.
- All drops go into the collection unequipped. The player explicitly equips items from their Collection card; only then update the Armory slots and combat power. Never auto-equip a drop based on type or stats.
- New players start with empty weapon, armor, headgear, and charm slots and an empty collection. They can fight bare-handed and equip gear after rolling it. When loading older local saves, remove the prototype starter items while preserving other owned gear and valid equipment choices.
- Dice Coins are the progression currency. Adventure wins and cleared waves in Endless award coins; upgrades in the Dice Forge spend them.
- Die upgrades have increasing costs and improve rarity odds and item strength. Keep the displayed odds in sync with the actual roll distribution and ensure all odds sum to 100%.
- Endless is an accessible survival mode linked from Home and Adventure. Keep its mode page available for run details and start combat only when the player presses its fight button. Each fight can damage the player; cleared waves accumulate coin rewards, which are banked when the run ends at zero health. Keep the run summary visible until the player chooses a restart.
- Adventure and Endless fight buttons open a full-screen 2D action arena; their destination pages stay accessible through bottom navigation. The Rover uses the player's currently equipped weapon, headgear, armor, and charm; drops remain unequipped until selected in Collection. WASD or arrow keys move, Space attacks, and touch controls support phones. Weapon types get distinct melee, projectile, and spell effects. Adventure ends with a win or defeat; Endless advances through waves until the Rover falls, then banks the run's coins and offers a restart.
- `game2d.js` draws the arena, Rover, enemies, and weapon effects on a Canvas 2D surface and owns combat, keyboard input, and touch input. Keep this battle self-contained in vanilla JavaScript without an external 3D library.
- The daily roll quest also pays Dice Coins. Keep currency labels and rewards consistent across the interface.
- The collection filters by item type in the browser. Django accounts use server-side sessions and a per-user progress record for Dice Coins, die level, best wave, inventory, and loadout. Guest progress stays local; account progress is loaded on login and synced after changes. Creating an account carries the current guest save into that account.
- Sort Collection items by rarity from highest to lowest, keeping newly added items first within the same rarity. Filters should preserve this order.
- Use HTML, CSS, and vanilla JavaScript for the current prototype; avoid adding dependencies for simple interface behavior.

## Project structure

- `index.html` contains the app shell, page markup, and bottom navigation.
- `styles.css` contains the visual system, responsive layout, and animation effects.
- `app.js` contains tab navigation, procedural loot, the local progression save, shop upgrades, and prototype combat state/interactions.
- `game2d.js` contains the Canvas 2D Adventure and Endless gameplay.
- `manage.py`, `dicekombat_site/`, and `progress/` contain the Django account, session, and progress-save server. Run database migrations before starting the server.
- Keep future design changes consistent with these decisions and update this file when the product direction or interaction model changes.
