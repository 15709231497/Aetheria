/*
  The Aether tree: the passive tree of rebirth (see aetherTree.js).
  Six regions around a centre, each with a spine, three side branches and bridges to its neighbours.
  - small nodes: a little of the region's stats, the paths between the big ones
  - notables: named, a big step
  - keystones: change the rules, a great strength for a price (`flags` read by the engine)
  - sockets: hold an Aether gem
  Points come from all the shards ever earned, so the tree keeps growing however long the game goes on,
  and is never full: what to take always matters.
  Positions are in tree units (one step of a spine); the screen scales them.
*/

export const ROOT = 'root'

// Stats of a region: its spine alternates the first two; the branches have one each
export const REGIONS = [
  { id: 'wisdom', icon: 'open-book', color: '#b38cff', spine: [['xp', 0.02], ['mastery', 0.03]], a: ['xp.gathering', 0.03], b: ['xp.artisan', 0.03], c: ['startSkills', 2] },
  { id: 'time', icon: 'hourglass', color: '#7ad7ff', spine: [['speed', 0.015], ['offline', 0.5]], a: ['speed.gathering', 0.025], b: ['speed.artisan', 0.025], c: ['farmSpeed', 0.04] },
  { id: 'fortune', icon: 'two-coins', color: '#e2b65a', spine: [['gold', 0.03], ['loot', 0.015]], a: ['double', 0.01], b: ['petChance', 0.05], c: ['startGold', 2500] },
  { id: 'steel', icon: 'crossed-swords', color: '#e0554b', spine: [['meleeDmg', 0.03], ['meleeAcc', 0.02]], a: ['defense', 0.02], b: ['maxHp', 1], c: ['critDmg', 0.04] },
  { id: 'marksman', icon: 'bow-arrow', color: '#6fcf7a', spine: [['rangedDmg', 0.03], ['rangedAcc', 0.02]], a: ['dodge', 0.01], b: ['ammoSave', 0.02], c: ['crit', 0.01] },
  { id: 'arcane', icon: 'wizard-staff', color: '#4d96ff', spine: [['magicDmg', 0.03], ['magicAcc', 0.02]], a: ['runeSave', 0.02], b: ['heal', 0.03], c: ['enchantChance', 0.02] },
]
export const REGION_MAP = Object.fromEntries(REGIONS.map(r => [r.id, r]))

// The notables of each region: [spine 4, spine 8, branch a, branch b, branch c]
const NOTABLES = {
  wisdom: [['scholar', 'open-book', { xp: 0.06, mastery: 0.06 }], ['sage_mind', 'brain', { xp: 0.1 }], ['field_notes', 'notebook', { 'xp.gathering': 0.1, 'speed.gathering': 0.03 }], ['masters_eye', 'eye-target', { 'xp.artisan': 0.1, mastery: 0.08 }], ['ancestral', 'family-tree', { startSkills: 8 }]],
  time: [['swift_hands', 'hand', { speed: 0.04, atkSpeed: 0.02 }], ['timeless', 'hourglass', { speed: 0.06, offline: 2 }], ['tireless', 'mining', { 'speed.gathering': 0.08 }], ['assembly', 'gears', { 'speed.artisan': 0.08, preserve: 0.03 }], ['green_thumb', 'sprout', { farmSpeed: 0.1, farmYield: 1 }]],
  fortune: [['coin_sense', 'two-coins', { gold: 0.1 }], ['treasure_hunter', 'open-treasure-chest', { loot: 0.06, gold: 0.06 }], ['twice_blessed', 'clover', { double: 0.03 }], ['beast_whisper', 'paw-print', { petChance: 0.2 }], ['old_money', 'gold-stack', { startGold: 15000 }]],
  steel: [['war_band', 'swords-emblem', { meleeDmg: 0.06, meleeAcc: 0.04, partySlots: 1 }], ['juggernaut', 'armor-vest', { meleeDmg: 0.1, defense: 0.05 }], ['bulwark', 'checked-shield', { defense: 0.06, block: 0.03 }], ['iron_skin', 'glass-heart', { maxHp: 4 }], ['executioner', 'battle-axe', { critDmg: 0.12, crit: 0.02 }]],
  marksman: [['deadeye', 'eye-target', { rangedAcc: 0.08, rangedDmg: 0.04 }], ['volley', 'arrow-cluster', { rangedDmg: 0.1, atkSpeed: 0.03 }], ['evasion', 'wingfoot', { dodge: 0.03 }], ['quiver', 'quiver', { ammoSave: 0.08 }], ['sharpshooter', 'bullseye', { crit: 0.03, critDmg: 0.06 }]],
  arcane: [['spellweaver', 'spell-book', { magicDmg: 0.08, magicAcc: 0.04 }], ['archmage', 'wizard-staff', { magicDmg: 0.1, magicAcc: 0.05 }], ['rune_saver', 'rune-stone', { runeSave: 0.08 }], ['mending', 'healing', { heal: 0.1, maxHp: 2 }], ['enchanter', 'magic-swirl', { enchantChance: 0.08 }]],
}

// Keystones: a rule-changing strength with a price. `flags` are read where they apply
export const KEYSTONES = {
  eternal_echo: { icon: 'echo-ripples', mods: { startSkills: 25 }, flags: { shardMult: 0.75 } },
  sage_patience: { icon: 'night-sleep', mods: { offline: 10, speed: -0.1 } },
  greed: { icon: 'gold-stack', mods: { gold: 0.5, xp: -0.2 } },
  iron_hand: { icon: 'mailed-fist', mods: { meleeDmg: 0.4, rangedDmg: -0.5, magicDmg: -0.5 } },
  glass_heart: { icon: 'glass-heart', mods: { meleeDmg: 0.35, rangedDmg: 0.35, magicDmg: 0.35 }, flags: { halfHp: true } },
  burning_soul: { icon: 'fire-silhouette', mods: { magicDmg: 0.4, defense: -0.25 } },
  hermit: { icon: 'hooded-figure', mods: { speed: 0.2 }, flags: { noPets: true } },
  guild_heart: { icon: 'swords-emblem', mods: {}, flags: { guildDouble: true, noSeals: true } },
  // The skill is chosen by the hero (s.ascension.craftSkill); see aetherTotals
  one_craft: { icon: 'anvil-impact', mods: {}, flags: { oneCraft: true } },
}
export const ONE_CRAFT = { own: 0.8, rest: -0.2 } // +60% in the chosen skill once the rest is counted
// Which keystone ends each region's spine, and which two hang past the end of a branch
const SPINE_KEYSTONE = { wisdom: 'eternal_echo', time: 'sage_patience', fortune: 'greed', steel: 'iron_hand', marksman: 'glass_heart', arcane: 'burning_soul' }
const BRANCH_KEYSTONE = { time: 'hermit', fortune: 'guild_heart', wisdom: 'one_craft' }
// Bridges on the outer ring whose middle node is a socket
const RING_SOCKETS = ['wisdom', 'steel']

/* ---------------- building the tree ---------------- */
const NODES = {}
const EDGES = []
const at = (r, deg) => { const a = (deg * Math.PI) / 180; return { x: +(r * Math.cos(a)).toFixed(3), y: +(r * Math.sin(a)).toFixed(3) } }
function node(id, kind, pos, data) { NODES[id] = { id, kind, ...pos, ...data, links: [] } }
function link(a, b) { EDGES.push([a, b]); NODES[a].links.push(b); NODES[b].links.push(a) }
const mods = (pair, k = 1) => ({ [pair[0]]: +(pair[1] * k).toFixed(4) })

node(ROOT, 'root', { x: 0, y: 0 }, { region: null, mods: {} })
REGIONS.forEach((R, i) => {
  const deg = -90 + i * 60
  const N = NOTABLES[R.id]
  const notable = (id, n, pos) => node(id, 'notable', pos, { region: R.id, name: n[0], icon: n[1], mods: n[2] })
  // The spine, from the centre outwards: notables at 4 and 8, a keystone at its end
  let prev = ROOT
  for (let s = 1; s <= 10; s++) {
    const id = `${R.id}.s${s}`
    if (s === 4) notable(id, N[0], at(s, deg))
    else if (s === 8) notable(id, N[1], at(s, deg))
    else if (s === 10) node(id, 'keystone', at(s + 0.4, deg), { region: R.id, name: SPINE_KEYSTONE[R.id], ...KEYSTONES[SPINE_KEYSTONE[R.id]] })
    else node(id, 'small', at(s, deg), { region: R.id, mods: mods(R.spine[s % 2]) })
    link(prev, id)
    prev = id
  }
  // Branch a, from spine 2, leaning one way
  const branch = (key, from, r0, side, last, extra) => {
    let p = `${R.id}.s${from}`
    for (let j = 1; j <= 4; j++) {
      const id = `${R.id}.${key}${j}`
      const pos = at(r0 + j, deg + side * (8 + j * 1.2))
      if (j === 4) last(id, pos)
      else if (key === 'b' && j === 3) notable(id, N[3], pos)
      else node(id, 'small', pos, { region: R.id, mods: mods(R[key]) })
      link(p, id)
      p = id
    }
    if (extra) extra(p)
  }
  branch('a', 2, 2, 1, (id, pos) => notable(id, N[2], pos))
  branch('b', 4, 4, -1, (id, pos) => node(id, 'socket', pos, { region: R.id, mods: {} }))
  branch('c', 7, 7, 1, (id, pos) => notable(id, N[4], pos), BRANCH_KEYSTONE[R.id] && (p => {
    const k = BRANCH_KEYSTONE[R.id], id = `${R.id}.k`
    node(id, 'keystone', at(12.3, deg + 14), { region: R.id, name: k, ...KEYSTONES[k] })
    link(p, id)
  }))
})
// Bridges between neighbours: on the inner ring at spine 5 and the outer ring at spine 9
REGIONS.forEach((R, i) => {
  const S = REGIONS[(i + 1) % REGIONS.length]
  const deg = -90 + i * 60
  for (const s of [5, 9]) {
    let p = `${R.id}.s${s}`
    for (let k = 1; k <= 3; k++) {
      const id = `br${s}.${R.id}.${k}`
      const pos = at(s, deg + 15 * k)
      if (s === 9 && k === 2 && RING_SOCKETS.includes(R.id)) node(id, 'socket', pos, { region: null, mods: {} })
      else node(id, 'small', pos, { region: null, mods: { ...mods(R.spine[0], 0.6), ...mods(S.spine[0], 0.6) } })
      link(p, id)
      p = id
    }
    link(p, `${S.id}.s${s}`)
  }
})
Object.values(NODES).forEach(n => Object.freeze(n.mods))

export const AETHER_NODES = NODES
export const AETHER_EDGES = EDGES
export const AETHER_SIZE = Object.keys(NODES).length
export const SOCKETS = Object.values(NODES).filter(n => n.kind === 'socket').map(n => n.id)

/* ---------------- points ---------------- */
// Points from every shard ever earned: grows forever, a little slower each time
export const pointsFromShards = total => Math.floor(Math.sqrt(Math.max(0, total)) * 0.9)
export const RESPEC_COST = 5 // shards for each node taken back during a life
export const FREE_RESPEC_MS = 30 * 60e3 // the start of every life is free to rebuild in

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
  { lives: 3, points: 2 },
  { lives: 5, pacts: true },
  { lives: 8, mementos: 1 },
  { lives: 10, keepGold: 0.1 },
  { lives: 15, gatherStart: 20 },
  { lives: 20, mementos: 1 },
  { lives: 25, ascendancy: true },
  { lives: 35, points: 3 },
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
