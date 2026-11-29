/*
  The rebirth tree (see aetherTree.js): four branches of upgrades bought with Aether shards.
  - Each branch climbs four tiers; a tier opens once enough shards are spent in that branch.
  - At the top, an oath: one of two keystones, a great strength for a price.
  - A socket for an Aether gem opens on the last tier, and a crown with no top keeps shards useful forever.
  An upgrade's rank r costs `cost * r`; a crown's rank r costs CROWN_COST + CROWN_STEP * (r - 1).
*/
export const BRANCHES = [
  { id: 'wisdom', icon: 'open-book', color: '#b38cff' },
  { id: 'fortune', icon: 'two-coins', color: '#e2b65a' },
  { id: 'war', icon: 'crossed-swords', color: '#e0554b' },
  { id: 'time', icon: 'hourglass', color: '#7ad7ff' },
]
export const BRANCH_MAP = Object.fromEntries(BRANCHES.map(b => [b.id, b]))
// Shards spent in a branch to open each tier (and the oath, socket and crown after the last)
export const TIER_GATE = [0, 20, 60, 150]
export const OATH_GATE = 300
export const SOCKET_GATE = 150
export const CROWN_COST = 40
export const CROWN_STEP = 10

const up = (id, branch, tier, icon, max, cost, mods) => ({ id, branch, tier, icon, max, cost, mods })
export const UPGRADES = [
  up('echoes', 'wisdom', 0, 'open-book', 5, 5, { xp: 0.03 }),
  up('memory', 'wisdom', 0, 'brain', 5, 6, { mastery: 0.05 }),
  up('gatherer_lore', 'wisdom', 1, 'notebook', 4, 10, { 'xp.gathering': 0.05 }),
  up('artisan_lore', 'wisdom', 1, 'gears', 4, 10, { 'xp.artisan': 0.05 }),
  up('ancestry', 'wisdom', 2, 'family-tree', 4, 15, { startSkills: 5 }),
  up('scholar', 'wisdom', 2, 'spell-book', 3, 20, { xp: 0.05, mastery: 0.05 }),
  up('sage', 'wisdom', 3, 'star-swirl', 3, 35, { xp: 0.08 }),
  up('gilded', 'fortune', 0, 'two-coins', 5, 5, { gold: 0.08 }),
  up('keen_eye', 'fortune', 0, 'eye-target', 5, 6, { loot: 0.03 }),
  up('inheritance', 'fortune', 1, 'locked-chest', 4, 6, { startGold: 2500 }),
  up('beast_bond', 'fortune', 1, 'paw-print', 4, 12, { petChance: 0.2 }),
  up('bountiful', 'fortune', 2, 'sickle', 3, 15, { double: 0.02 }),
  up('treasure', 'fortune', 2, 'open-treasure-chest', 3, 20, { loot: 0.04, gold: 0.06 }),
  up('midas_touch', 'fortune', 3, 'gold-stack', 3, 35, { gold: 0.15 }),
  up('battle_echo', 'war', 0, 'crossed-swords', 5, 6, { meleeDmg: 0.04, rangedDmg: 0.04, magicDmg: 0.04 }),
  up('ironbound', 'war', 0, 'checked-shield', 5, 6, { defense: 0.04 }),
  up('undying', 'war', 1, 'glass-heart', 4, 10, { maxHp: 3 }),
  up('keen_strikes', 'war', 1, 'bullseye', 4, 10, { crit: 0.01, critDmg: 0.04 }),
  up('forgemaster', 'war', 2, 'anvil-impact', 4, 12, { enchantChance: 0.05 }),
  up('warlord', 'war', 2, 'crowned-skull', 3, 18, { meleeAcc: 0.04, rangedAcc: 0.04, magicAcc: 0.04 }),
  up('war_banner', 'war', 3, 'swords-emblem', 1, 25, { partySlots: 1 }),
  up('champion_blood', 'war', 3, 'battle-axe', 3, 35, { meleeDmg: 0.06, rangedDmg: 0.06, magicDmg: 0.06, defense: 0.03 }),
  up('quickened', 'time', 0, 'hourglass', 5, 8, { speed: 0.02 }),
  up('dreams', 'time', 0, 'night-sleep', 4, 6, { offline: 1 }),
  up('tireless', 'time', 1, 'mining', 4, 10, { 'speed.gathering': 0.04 }),
  up('assembly', 'time', 1, 'gears', 4, 10, { 'speed.artisan': 0.04 }),
  up('green_thumb', 'time', 2, 'sprout', 3, 12, { farmSpeed: 0.08, farmYield: 1 }),
  up('swift', 'time', 2, 'wingfoot', 3, 18, { atkSpeed: 0.02 }),
  up('timeless', 'time', 3, 'stopwatch', 3, 35, { speed: 0.05, offline: 2 }),
]
export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map(u => [u.id, u]))
// The crown of each branch: no top, a little dearer each rank
export const CROWNS = {
  wisdom: { id: 'starlit_mind', icon: 'star-swirl', mods: { xp: 0.02, mastery: 0.02 } },
  fortune: { id: 'golden_age', icon: 'gold-stack', mods: { gold: 0.03, loot: 0.01 } },
  war: { id: 'endless_war', icon: 'sword-spin', mods: { meleeDmg: 0.02, rangedDmg: 0.02, magicDmg: 0.02, defense: 0.01 } },
  time: { id: 'eternal_hour', icon: 'sands-of-time', mods: { speed: 0.01, offline: 0.5 } },
}

// Keystones: a rule-changing strength with a price. `flags` are read where they apply
export const KEYSTONES = {
  eternal_echo: { icon: 'echo-ripples', mods: { startSkills: 25 }, flags: { shardMult: 0.75 } },
  sage_patience: { icon: 'night-sleep', mods: { offline: 10, speed: -0.1 } },
  greed: { icon: 'gold-stack', mods: { gold: 0.5, xp: -0.2 } },
  iron_hand: { icon: 'mailed-fist', mods: { meleeDmg: 0.4, rangedDmg: -0.5, magicDmg: -0.5 } },
  glass_heart: { icon: 'glass-heart', mods: { meleeDmg: 0.35, rangedDmg: 0.35, magicDmg: 0.35 }, flags: { halfHp: true } },
  hermit: { icon: 'hooded-figure', mods: { speed: 0.2 }, flags: { noPets: true } },
  guild_heart: { icon: 'swords-emblem', mods: {}, flags: { guildDouble: true, noSeals: true } },
  // The skill is chosen by the hero (s.ascension.craftSkill); see aetherTotals
  one_craft: { icon: 'anvil-impact', mods: {}, flags: { oneCraft: true } },
}
export const ONE_CRAFT = { own: 0.8, rest: -0.2 } // +60% in the chosen skill once the rest is counted
// The two oaths at the top of each branch: one of them can be sworn
export const OATHS = {
  wisdom: ['eternal_echo', 'one_craft'],
  fortune: ['greed', 'guild_heart'],
  war: ['glass_heart', 'iron_hand'],
  time: ['hermit', 'sage_patience'],
}
export const FREE_RESPEC_MS = 30 * 60e3 // the start of every life is free to rebuild in
export const RESPEC_KEEP = 0.9 // what a rebuild later in a life gives back

/* ---------------- Aether gems ---------------- */
export const GEM_RARITIES = ['common', 'rare', 'epic', 'legendary']
export const GEM_COLORS = { common: '#a7b0c0', rare: '#4d96ff', epic: '#b38cff', legendary: '#e2b65a' }
export const GEM_AFFIXES = {
  xp: [0.02, 0.05], mastery: [0.03, 0.06], speed: [0.015, 0.03], gold: [0.03, 0.06], loot: [0.015, 0.03], double: [0.01, 0.02],
  meleeDmg: [0.03, 0.06], rangedDmg: [0.03, 0.06], magicDmg: [0.03, 0.06], defense: [0.02, 0.04], maxHp: [1, 3],
  crit: [0.01, 0.02], critDmg: [0.03, 0.06], offline: [0.5, 1.5], petChance: [0.05, 0.1], heal: [0.03, 0.06],
}
export const GEM_POWER = { common: 1, rare: 1.2, epic: 1.4, legendary: 1.7 }
export const GEM_AFFIX_COUNT = { common: 1, rare: 2, epic: 3, legendary: 3 }
// A legendary gem has one of these on top of its affixes
export const GEM_UNIQUES = {
  dragon_heart: { maxHp: 6, meleeDmg: 0.08, rangedDmg: 0.08, magicDmg: 0.08 },
  midas: { gold: 0.25 },
  chronos: { speed: 0.08, offline: 3 },
  oracle: { xp: 0.12, mastery: 0.1 },
  phoenix: { heal: 0.2, defense: 0.08 },
  starfall: { loot: 0.1, double: 0.04 },
}
export const GEMS_MAX = 30
export const GEM_SALVAGE = { common: 5, rare: 15, epic: 40, legendary: 100 }
export const GEM_REROLL = { common: 10, rare: 30, epic: 80, legendary: 200 }
export const GEM_UPGRADE = { common: 50, rare: 150, epic: 400 }
// How many gems a rebirth brings, and how rare they come, by the shards earned and the weight of the pacts
export const gemsForLife = (shards, weight) => Math.min(5, 1 + Math.floor(shards / 80) + (weight >= 10 ? 1 : 0))
export const gemOdds = weight => ({ legendary: 0.02 + 0.004 * weight, epic: 0.1 + 0.01 * weight, rare: 0.3 + 0.01 * weight })

/* ---------------- pacts ---------------- */
// A hardship chosen for the next life; each level adds weight, and every point of weight adds shards
export const PACTS = [
  { id: 'brutes', icon: 'ogre', max: 3, weight: 2, per: { monster: 0.2 } },
  { id: 'poverty', icon: 'empty-wood-bucket', max: 3, weight: 1, per: { gold: -0.2 } },
  { id: 'famine', icon: 'fishbone', max: 3, weight: 1, per: { heal: -0.2 } },
  { id: 'dullness', icon: 'brain', max: 3, weight: 2, per: { xp: -0.1 } },
  { id: 'restless', icon: 'night-sleep', max: 3, weight: 1, per: { offline: -2 } },
  { id: 'sloth', icon: 'snail', max: 3, weight: 2, per: { speed: -0.05 } },
  { id: 'cursed', icon: 'cursed-star', max: 3, weight: 1, per: { loot: -0.15 } },
  { id: 'brittle', icon: 'cracked-shield', max: 3, weight: 1, per: { defense: -0.1 } },
  { id: 'closed_shop', icon: 'shop', max: 1, weight: 3, per: {} },
]
export const PACT_MAP = Object.fromEntries(PACTS.map(p => [p.id, p]))
export const PACT_SHARDS = 0.1 // per point of weight

/* ---------------- milestones ---------------- */
// What a number of lives completed opens up for good
export const MILESTONES = [
  { lives: 1, mementos: 1 },
  { lives: 2, gems: true },
  { lives: 3, shards: 0.05 },
  { lives: 5, pacts: true },
  { lives: 8, mementos: 1 },
  { lives: 10, keepGold: 0.1 },
  { lives: 15, gatherStart: 20 },
  { lives: 20, mementos: 1 },
  { lives: 25, ascendancy: true },
  { lives: 35, shards: 0.05 },
  { lives: 50, mementos: 1, title: 'eternal' },
  { lives: 75, shards: 0.1 },
  { lives: 100, tint: true },
]
export const MEMENTO_MAX = 1000 // the most of one item a memento carries

/* ---------------- records ---------------- */
// Beating a record of past lives adds this share of shards for each one beaten
export const RECORD_BONUS = 0.1
export const RECORDS = ['fastest', 'bosses', 'shards', 'weight']

/* ---------------- ascendancies ---------------- */
// Two for each role, eight nodes each; their points come from trials completed (two each)
export const ASC_POINTS_PER_TRIAL = 2
export const ASC_NODES = 8
export const ASCENDANCIES = {
  warrior: [
    { id: 'champion', icon: 'checked-shield', color: '#e2b65a', nodes: [['bastion', { defense: 0.08 }], ['unbroken', { maxHp: 5 }], ['shieldwall', { block: 0.05 }], ['veteran', { defense: 0.06, maxHp: 3 }], ['second_wind', { heal: 0.1 }], ['iron_will', { maxHp: 4, block: 0.03 }], ['rally', { defense: 0.06, heal: 0.06 }], ['the_wall', { defense: 0.1, block: 0.04 }]] },
    { id: 'berserker', icon: 'axe-swing', color: '#e0554b', nodes: [['bloodlust', { meleeDmg: 0.1 }], ['frenzy', { atkSpeed: 0.05 }], ['savage', { critDmg: 0.15 }], ['rampage', { meleeDmg: 0.08, crit: 0.02 }], ['no_retreat', { meleeAcc: 0.1 }], ['blood_price', { critDmg: 0.12, meleeDmg: 0.05 }], ['war_cry', { atkSpeed: 0.04, meleeAcc: 0.05 }], ['red_fury', { meleeDmg: 0.15, atkSpeed: 0.03 }]] },
  ],
  ranger: [
    { id: 'pathfinder', icon: 'compass', color: '#6fcf7a', nodes: [['trailblazer', { 'speed.gathering': 0.08 }], ['forager', { 'xp.gathering': 0.1 }], ['light_step', { dodge: 0.04 }], ['wild_lore', { double: 0.03 }], ['far_roads', { offline: 3 }], ['hidden_trails', { double: 0.03 }], ['herbal_lore', { heal: 0.08, 'xp.gathering': 0.06 }], ['one_with_nature', { 'speed.gathering': 0.1, 'xp.gathering': 0.08 }]] },
    { id: 'sniper', icon: 'bullseye', color: '#3fbf7f', nodes: [['steady_aim', { rangedAcc: 0.1 }], ['piercing', { rangedDmg: 0.1 }], ['weak_spot', { crit: 0.04 }], ['spare_arrows', { ammoSave: 0.1 }], ['killshot', { critDmg: 0.2 }], ['wind_reading', { rangedAcc: 0.08, crit: 0.02 }], ['quick_draw', { atkSpeed: 0.05 }], ['hawk_eye', { rangedDmg: 0.15, rangedAcc: 0.08 }]] },
  ],
  mage: [
    { id: 'elementalist', icon: 'fire-ring', color: '#4d96ff', nodes: [['flame_heart', { magicDmg: 0.1 }], ['focus', { magicAcc: 0.1 }], ['rune_thrift', { runeSave: 0.1 }], ['storm_call', { magicDmg: 0.08, crit: 0.02 }], ['mana_shell', { defense: 0.06, maxHp: 3 }], ['frost_bite', { magicDmg: 0.08, magicAcc: 0.04 }], ['ley_lines', { runeSave: 0.08, mastery: 0.05 }], ['cataclysm', { magicDmg: 0.15, critDmg: 0.1 }]] },
    { id: 'chronomancer', icon: 'stopwatch', color: '#7ad7ff', nodes: [['quickening', { speed: 0.05 }], ['borrowed_hours', { offline: 3 }], ['foresight', { xp: 0.08 }], ['haste', { atkSpeed: 0.04, speed: 0.03 }], ['echo_of_years', { mastery: 0.1 }], ['stolen_seconds', { speed: 0.05 }], ['long_night', { offline: 3, xp: 0.04 }], ['time_lord', { speed: 0.08, xp: 0.06 }]] },
  ],
  artisan: [
    { id: 'artificer', icon: 'gears', color: '#e07a5f', nodes: [['fine_work', { quality: 0.08 }], ['no_waste', { preserve: 0.05 }], ['spark', { enchantChance: 0.06 }], ['bench_speed', { 'speed.artisan': 0.08 }], ['apprentices', { 'xp.artisan': 0.1 }], ['steady_hands', { preserve: 0.05, quality: 0.05 }], ['runed_tools', { 'speed.artisan': 0.08 }], ['masterwork', { quality: 0.1, enchantChance: 0.06 }]] },
    { id: 'merchant', icon: 'scales', color: '#e2b65a', nodes: [['haggler', { gold: 0.1 }], ['stockpile', { double: 0.03 }], ['good_deals', { gold: 0.08, loot: 0.03 }], ['caravans', { offline: 2 }], ['ledger', { mastery: 0.08 }], ['market_eye', { gold: 0.08 }], ['bulk_orders', { double: 0.03, 'speed.artisan': 0.04 }], ['trade_prince', { gold: 0.2, double: 0.03 }]] },
  ],
  rogue: [
    { id: 'shadow', icon: 'cloak-dagger', color: '#8a7dff', nodes: [['unseen', { dodge: 0.04 }], ['backstab', { crit: 0.04 }], ['quiet_feet', { thieving: 0.1 }], ['vital_points', { critDmg: 0.15 }], ['cool_head', { heat: 0.1 }], ['smoke', { dodge: 0.05 }], ['silent_kill', { critDmg: 0.12, crit: 0.02 }], ['nightblade', { crit: 0.04, critDmg: 0.15, dodge: 0.03 }]] },
    { id: 'trickster', icon: 'card-joker', color: '#c77dff', nodes: [['light_fingers', { thieving: 0.1 }], ['finders', { loot: 0.06 }], ['fence_friend', { gold: 0.1 }], ['lucky_break', { double: 0.03 }], ['slippery', { heat: 0.12 }], ['sleight', { thieving: 0.08 }], ['marked_cards', { loot: 0.05, heat: 0.08 }], ['grand_heist', { loot: 0.08, gold: 0.12, thieving: 0.08 }]] },
  ],
  paladin: [
    { id: 'templar', icon: 'holy-symbol', color: '#f5e6a8', nodes: [['devotion', { blessing: 0.1 }], ['aegis', { defense: 0.08 }], ['lay_hands', { heal: 0.12 }], ['sanctuary', { block: 0.05 }], ['faith', { maxHp: 5 }], ['consecrate', { defense: 0.06, blessing: 0.08 }], ['martyr', { maxHp: 5 }], ['saint', { defense: 0.08, heal: 0.1, blessing: 0.1 }]] },
    { id: 'crusader', icon: 'templar-shield', color: '#e0a03a', nodes: [['zeal', { meleeDmg: 0.1 }], ['conviction', { meleeAcc: 0.08 }], ['holy_wrath', { critDmg: 0.12 }], ['iron_faith', { maxHp: 4, defense: 0.04 }], ['smite', { meleeDmg: 0.08, crit: 0.02 }], ['oath', { meleeAcc: 0.06, defense: 0.04 }], ['banner_of_faith', { meleeDmg: 0.08, heal: 0.06 }], ['avenger', { meleeDmg: 0.15, maxHp: 4 }]] },
  ],
}
export const ASCENDANCY_MAP = Object.fromEntries(Object.values(ASCENDANCIES).flat().map(a => [a.id, a]))
