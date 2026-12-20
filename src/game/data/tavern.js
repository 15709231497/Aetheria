/* =========================================================
   TAVERN — staff, expeditions, daily orders and the bar
   ========================================================= */
import { named } from '../../i18n/bind.js'

/* ---------------- Specialties ---------------- */
// skill: the skill whose actions the worker can perform · tavern: tavern level needed for them to show up
export const SPECIALTIES = {
  miner:      { icon: 'war-pick',           skill: 'mining',       tavern: 1 },
  lumberjack: { icon: 'wood-axe',           skill: 'woodcutting',  tavern: 1 },
  fisher:     { icon: 'fishing-pole',       skill: 'fishing',      tavern: 1 },
  adventurer: { icon: 'crossed-swords',     skill: null,           tavern: 1 },
  cook:       { icon: 'cooking-pot',        skill: 'cooking',      tavern: 2 },
  smith:      { icon: 'anvil-impact',       skill: 'smithing',     tavern: 2 },
  thief:      { icon: 'robber',             skill: 'thieving',     tavern: 2 },
  fletcher:   { icon: 'arrow-flights',      skill: 'fletching',    tavern: 3 },
  crafter:    { icon: 'sewing-needle',      skill: 'crafting',     tavern: 3 },
  alchemist:  { icon: 'round-bottom-flask', skill: 'herblore',     tavern: 4 },
  runesmith:  { icon: 'rune-stone',         skill: 'runecrafting', tavern: 4 },
}
Object.entries(SPECIALTIES).forEach(([k, s]) => named(s, `specs.${k}`))

/* ---------------- Rarity ---------------- */
// eff: efficiency compared to the hero · wage: wage multiplier · lvl: starting level range
export const RARITIES = {
  common:    { color: '#a8a8b8', eff: 0.4,  wage: 1,   weight: 60, lvl: [1, 10],  traits: 1, tavern: 1 },
  rare:      { color: '#4d96ff', eff: 0.55, wage: 1.8, weight: 28, lvl: [8, 25],  traits: 1, tavern: 1 },
  epic:      { color: '#b38cff', eff: 0.7,  wage: 3.2, weight: 10, lvl: [22, 45], traits: 2, tavern: 3 },
  legendary: { color: '#e2b65a', eff: 0.9,  wage: 6,   weight: 2,  lvl: [40, 60], traits: 2, tavern: 5 },
}
Object.entries(RARITIES).forEach(([k, r]) => named(r, `rarities.${k}`))

/* ---------------- Traits ---------------- */
export const TRAITS = {
  hardworking: { good: true,  speed: 0.15 },
  lazy:        { good: false, speed: -0.1, wage: -0.2 },
  lucky:       { good: true,  double: 0.06 },
  thrifty:     { good: true,  preserve: 0.1 },
  learner:     { good: true,  xp: 0.5 },
  cheap:       { good: true,  wage: -0.25 },
  greedy:      { good: false, wage: 0.3, speed: 0.1 },
  brave:       { good: true,  expSuccess: 0.1, expLoot: 0.2 },
  tough:       { good: true,  noInjury: true },
  clumsy:      { good: false, clumsy: 0.1 },
}
Object.entries(TRAITS).forEach(([k, tr]) => named(tr, `traits.${k}.name`, `traits.${k}.desc`))

export const WORKER_NAMES = ['Bram', 'Elda', 'Tobias', 'Mirella', 'Gundar', 'Lys', 'Oskar', 'Fenna', 'Rurik', 'Sabela', 'Corwin', 'Ilsa', 'Dorian', 'Maeve', 'Tomas',
  'Yara', 'Hugo', 'Nessa', 'Brokk', 'Alba', 'Kellan', 'Ines', 'Wulf', 'Greta', 'Piers', 'Lucia', 'Hamish', 'Vera', 'Ansel', 'Runa']

export const WAGE_BASE = 45        // coins per hour for a level 1 common worker
export const HIRE_FEE_HOURS = 3    // hiring costs this many hours of wages
export const BOARD_REFRESH = 3 * 3600

/* ---------------- Tavern levels ---------------- */
export const TAVERN_LEVELS = [
  { level: 1, slots: 1, board: 3, maxBet: 1000,   cost: {} },
  { level: 2, slots: 2, board: 3, maxBet: 5000,   cost: { gold: 3000, oak_logs: 60, iron_bar: 10 } },
  { level: 3, slots: 3, board: 4, maxBet: 20000,  cost: { gold: 15000, willow_logs: 80, steel_bar: 25 } },
  { level: 4, slots: 4, board: 4, maxBet: 80000,  cost: { gold: 75000, maple_logs: 100, mithril_bar: 25, gold_bar: 10 } },
  { level: 5, slots: 5, board: 5, maxBet: 300000, cost: { gold: 350000, yew_logs: 120, adamant_bar: 25, diamond: 3 } },
]
TAVERN_LEVELS.forEach(l => named(l, `tavernLevels.${l.level}`))

/* ---------------- Expeditions ---------------- */
export const EXPEDITION_DURATIONS = [
  { hours: 1, mult: 1 },
  { hours: 4, mult: 4.5 },
  { hours: 8, mult: 10 },
  { hours: 12, mult: 16 },
]
const L = (item, chance, a = 1, b = a) => ({ item, chance, qty: [a, b] })
export const EXPEDITIONS = [
  { id: 'meadows', icon: 'wheat', power: 1, gold: 30,
    loot: [L('feathers', 0.6, 5, 15), L('cowhide', 0.5, 1, 3), L('potato_seed', 0.3, 1, 3), L('bones', 0.6, 1, 3), L('copper_ore', 0.4, 2, 6)] },
  { id: 'forest', icon: 'pine-tree', power: 10, gold: 80,
    loot: [L('logs', 0.6, 4, 10), L('oak_logs', 0.4, 2, 6), L('wolf_pelt', 0.3, 1, 2), L('onion_seed', 0.25, 1, 3), L('uncut_sapphire', 0.04)] },
  { id: 'caves', icon: 'stone-block', power: 25, gold: 180,
    loot: [L('iron_ore', 0.6, 3, 8), L('coal', 0.5, 3, 8), L('gold_ore', 0.2, 1, 3), L('big_bones', 0.4, 1, 2), L('uncut_emerald', 0.04), L('coin_pouch', 0.08)] },
  { id: 'swamp', icon: 'mushroom', power: 40, gold: 320,
    loot: [L('venom_sac', 0.4, 1, 3), L('harralander_seed', 0.12, 1, 2), L('ranarr_seed', 0.06), L('chaos_rune', 0.3, 5, 15), L('uncut_ruby', 0.03)] },
  { id: 'peaks', icon: 'crystal-cluster', power: 60, gold: 600,
    loot: [L('ice_shard', 0.4, 1, 3), L('mithril_ore', 0.4, 2, 5), L('adamantite_ore', 0.2, 1, 3), L('raw_shark', 0.3, 2, 5), L('uncut_diamond', 0.02), L('gem_chest', 0.03)] },
  { id: 'dragons', icon: 'dragon-head', power: 80, gold: 1200,
    loot: [L('dragon_bones', 0.5, 1, 3), L('green_dhide', 0.4, 1, 2), L('runite_ore', 0.15, 1, 2), L('blood_rune', 0.2, 2, 6), L('torstol_seed', 0.03), L('gem_chest', 0.06)] },
]
// Following a treasure map: it costs the map, and pays like few other trips
EXPEDITIONS.push({ id: 'treasure', icon: 'treasure-map', power: 30, gold: 1500, map: true,
  loot: [L('gem_chest', 0.35), L('coin_pouch', 0.6, 2, 5), L('uncut_ruby', 0.2), L('uncut_diamond', 0.1), L('starlight_shard', 0.05), L('stardust', 0.5, 10, 30)] })
// The rest of the known world, for crews of every level
EXPEDITIONS.push(
  { id: 'coast', icon: 'seagull', power: 5, gold: 50,
    loot: [L('raw_shrimp', 0.6, 4, 10), L('raw_sardine', 0.5, 3, 8), L('feathers', 0.4, 4, 10), L('casket', 0.05)] },
  { id: 'mill', icon: 'grain', power: 15, gold: 110,
    loot: [L('egg', 0.5, 2, 6), L('flax_seed', 0.35, 1, 4), L('potato_seed', 0.35, 2, 5), L('tomato_seed', 0.2, 1, 2), L('seed_pouch', 0.06)] },
  { id: 'oldruins', icon: 'castle-ruins', power: 32, gold: 240,
    loot: [L('rune_essence', 0.6, 5, 15), L('mind_rune', 0.4, 8, 20), L('gold_ore', 0.3, 1, 4), L('coin_pouch', 0.12), L('uncut_emerald', 0.05)] },
  { id: 'shipwreck', icon: 'empty-wood-bucket', power: 36, gold: 290,
    loot: [L('raw_lobster', 0.5, 2, 6), L('raw_tuna', 0.5, 2, 6), L('gold_ore', 0.25, 1, 3), L('casket', 0.1), L('uncut_sapphire', 0.08)] },
  { id: 'cursed', icon: 'cursed-star', power: 50, gold: 430,
    loot: [L('ectoplasm', 0.4, 1, 3), L('big_bones', 0.5, 1, 4), L('death_rune', 0.2, 2, 6), L('irit_seed', 0.06), L('uncut_ruby', 0.04)] },
  { id: 'desert', icon: 'sands-of-time', power: 55, gold: 520,
    loot: [L('gold_ore', 0.5, 2, 6), L('venom_sac', 0.3, 1, 3), L('chaos_rune', 0.3, 8, 20), L('geode', 0.15), L('uncut_ruby', 0.05)] },
  { id: 'elderwood', icon: 'evil-tree', power: 66, gold: 720,
    loot: [L('yew_logs', 0.5, 3, 8), L('nature_rune', 0.3, 3, 10), L('bird_nest', 0.2, 1, 2), L('kwuarm_seed', 0.06), L('uncut_diamond', 0.02)] },
  { id: 'volcano', icon: 'peaks', power: 72, gold: 900,
    loot: [L('coal', 0.6, 8, 20), L('adamantite_ore', 0.4, 2, 5), L('runite_ore', 0.1), L('fire_rune', 0.5, 20, 60), L('uncut_diamond', 0.04)] },
  { id: 'deepsea', icon: 'kraken-tentacle', power: 76, gold: 1050,
    loot: [L('raw_shark', 0.5, 3, 8), L('raw_anglerfish', 0.25, 1, 4), L('casket', 0.15, 1, 2), L('treasure_map', 0.02), L('gem_chest', 0.05)] },
  { id: 'demongate', icon: 'daemon-skull', power: 90, gold: 1700,
    loot: [L('demon_ashes', 0.5, 1, 3), L('blood_rune', 0.35, 4, 12), L('soul_rune', 0.15, 2, 6), L('runite_ore', 0.2, 1, 3), L('gem_chest', 0.08)] },
  { id: 'spires', icon: 'floating-crystal', power: 100, gold: 2400,
    loot: [L('void_essence', 0.3, 1, 2), L('aetherium_ore', 0.25, 1, 2), L('astral_bones', 0.4, 1, 2), L('stardust', 0.3, 5, 15), L('starlight_shard', 0.03)] },
)
EXPEDITIONS.sort((a, b) => a.power - b.power)
EXPEDITIONS.forEach(e => named(e, `expeditions.${e.id}`))
export const INJURY_TIME = 1800

/* ---------------- Expedition crews ---------------- */
// How many set out together: two at first, one more at the third and fifth tavern levels
export const crewSize = tavernLevel => 2 + Math.floor((tavernLevel - 1) / 2)
// Every hand after the first adds to the crew's level, and to what they carry home
export const CREW_LEVEL_EACH = 3
export const CREW_HAUL_EACH = 0.25
// What each trade brings on the road. chance: added to success · loot: more of every find ·
// rare: the rarest finds turn up more often · shield: nobody comes home hurt
export const TRIP_ROLES = {
  adventurer: { chance: 0.05 },
  squire: { chance: 0.04, shield: true },
  archer: { loot: 0.25 },
  mage: { rare: 0.6 },
  cleric: { chance: 0.1 },
}
// What happens along the way: one event for every four hours out (at least one). A mishap is turned
// away by someone of the trade in `by`, who then earns a little more trust
export const TRIP_EVENTS = {
  cache:    { icon: 'open-treasure-chest', good: true, loot: 0.3 },
  merchant: { icon: 'shop',                good: true, gold: 0.5 },
  ruins:    { icon: 'stone-tower',         good: true, rare: 1 },
  shrine:   { icon: 'candle-light',        good: true, chance: 0.08 },
  camp:     { icon: 'campfire',            good: true, xp: 0.5 },
  ambush:   { icon: 'goblin-camp',   chance: -0.12, by: ['squire'] },
  wolves:   { icon: 'wolf-head',     loot: -0.25,   by: ['archer', 'adventurer'] },
  spirits:  { icon: 'floating-ghost', gold: -0.35,  by: ['mage'] },
  fever:    { icon: 'herbs-bundle',  chance: -0.08, by: ['cleric'] },
  spring:   { icon: 'well',            good: true, chance: 0.06 },
  scrap:    { icon: 'treasure-map',    good: true, rare: 1 },
  stars:    { icon: 'star-swirl',      good: true, xp: 0.4 },
  wagon:    { icon: 'caravan',         good: true, gold: 0.4 },
  orchard:  { icon: 'basket',          good: true, loot: 0.2 },
  bard:     { icon: 'lyre',            good: true, xp: 0.3 },
  pilgrims: { icon: 'prayer',          good: true, chance: 0.06 },
  rockfall: { icon: 'stone-pile',    chance: -0.1,  by: ['squire', 'adventurer'] },
  thieves:  { icon: 'robber',        gold: -0.3,    by: ['archer'] },
  lost:     { icon: 'compass',       loot: -0.2,    by: ['adventurer', 'mage'] },
  curse:    { icon: 'cursed-star',   chance: -0.1,  by: ['mage', 'cleric'] },
  bog:      { icon: 'swamp',         loot: -0.2,    by: ['squire'] },
  swarm:    { icon: 'bat',           chance: -0.08, by: ['mage'] },
  storm:    { icon: 'lightning-bow', chance: -0.08, by: ['adventurer'] },
  snakes:   { icon: 'snake',         chance: -0.08, by: ['cleric', 'archer'] },
}
export const tripEventCount = hours => Math.max(1, Math.round(hours / 4))
// A companion on the ground they know best does better there
export const HOME_CHANCE = 0.1
export const HOME_LOOT = 0.25
// Trust a companion earns from a trip, and for turning a mishap away
export const TRUST_TRIP = 3
export const TRUST_TRIP_FAIL = 1
export const TRUST_SAVE = 1
export const REPORTS_KEPT = 12

/* ---------------- Staff growth ---------------- */
// At these levels a worker sheds a bad trait, or picks up a good one if they have none
export const VETERAN_LEVELS = [25, 50, 75]
// Raising a worker to the next rarity: the level they must have reached and the tokens it takes;
// the gold is this many hours of their new wage
export const PROMOTIONS = {
  rare:      { lvl: 15, tokens: 3 },
  epic:      { lvl: 35, tokens: 8 },
  legendary: { lvl: 55, tokens: 20 },
}
export const PROMOTE_HOURS = 12
export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary']

/* ---------------- Bar: drinks ---------------- */
export const DRINK_DURATION = 1800
export const DRINKS = [
  { id: 'ale',     icon: 'beer-horn',         price: { gold: 300 },  mods: { speed: 0.1 } },
  { id: 'mead',    icon: 'honeypot',          price: { gold: 500 },  mods: { xp: 0.1 } },
  { id: 'wine',    icon: 'glass-celebration', price: { gold: 800 },  mods: { double: 0.05, loot: 0.1 } },
  { id: 'grog',    icon: 'fire-bottle',       price: { gold: 600 },  mods: { meleeDmg: 0.1, rangedDmg: 0.1, magicDmg: 0.1 } },
  { id: 'special', icon: 'bubbling-flask',    price: { tokens: 5 },  mods: { xp: 0.2, speed: 0.1 } },
  // From the cellar, one for each of its levels
  { id: 'cider',      icon: 'strawberry',   price: { gold: 900 },  mods: { gold: 0.12 }, cellar: 1 },
  { id: 'tea',        icon: 'herbs-bundle', price: { gold: 900 },  mods: { heal: 0.2, defense: 0.06 }, cellar: 2 },
  { id: 'moonshine',  icon: 'moon',         price: { gold: 2500 }, mods: { petChance: 0.25, loot: 0.08 }, cellar: 3 },
  { id: 'stout',      icon: 'fire-bottle',  price: { gold: 3000 }, mods: { crit: 0.04, critDmg: 0.1 }, cellar: 4 },
  { id: 'dragonfire', icon: 'dragon-breath', price: { tokens: 8 }, mods: { meleeDmg: 0.18, rangedDmg: 0.18, magicDmg: 0.18 }, cellar: 5 },
]
DRINKS.forEach(d => named(d, `drinks.${d.id}.name`, `drinks.${d.id}.desc`))
export const MYSTERY_CHEST = { tokens: 10, loot: [L('gem_chest', 0.25), L('coin_pouch', 0.3, 2, 4), L('wisdom_elixir', 0.15), L('ranarr_seed', 0.2, 2, 4), L('death_rune', 0.2, 20, 50), L('uncut_diamond', 0.05)] }

/* ---------- table games ---------- */
// The King's Twenty-One, the old card game of the realm, against the tavern keeper: a fresh deck of
// coins, cups, swords and staves each hand, the keeper draws to 17, twenty-one in two cards pays 3 to 2
// and a tie gives the bet back. Doubling is allowed on the first two cards
export const CARD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const CARD_SUITS = ['coins', 'cups', 'swords', 'staves']
export const SUIT_LOOK = {
  coins: { icon: 'two-coins', color: '#a8741c' }, cups: { icon: 'trophy-cup', color: '#a8322a' },
  swords: { icon: 'broadsword', color: '#34506e' }, staves: { icon: 'wizard-staff', color: '#356b3d' },
}
export const BLACKJACK = 21
export const KEEPER_STANDS = 17
export const NATURAL_PAYS = 1.5
// Darts: three darts; rings by distance from the centre (share of the board's radius) and their points.
// The total sets the payout as a multiple of the bet
export const DART_THROWS = 3
export const DART_RINGS = [{ r: 0.07, pts: 50 }, { r: 0.18, pts: 25 }, { r: 0.42, pts: 10 }, { r: 0.7, pts: 5 }, { r: 1, pts: 2 }]
export const DART_PAYS = [{ min: 100, mult: 3 }, { min: 70, mult: 2 }, { min: 45, mult: 1 }]
// Knucklebone: one throw of the bone; the face it lands on sets the payout as a multiple of the bet
// (luck pays three times, flesh twice, belly gives the bet back, the hollow loses it). About even
export const TABA_FACES = [
  { id: 'luck', p: 0.08, mult: 3 }, { id: 'flesh', p: 0.34, mult: 2 }, { id: 'belly', p: 0.08, mult: 1 }, { id: 'hollow', p: 0.5, mult: 0 },
]
// Arm wrestling: a ladder of regulars, each beaten one opening the next, stronger and paying more.
// force: how far they push the arms per second (a share of the table); the hero pushes with every
// press, harder with Strength, and presses quicker than ARM_PRESS seconds apart do not count.
// Each rival comes in a different form every bout (ARM_FORM). Simulated at six presses a second, a
// rival is beaten about half the time by a hero with `str` Strength and nearly always 15 levels later.
// share: the part of the tavern's betting limit they will wrestle for, so the easy rungs pay little
export const ARM_RIVALS = [
  { id: 'farmhand', icon: 'farmer', force: 0.17, mult: 1.8, str: 1, share: 0.04 },
  { id: 'viking', icon: 'viking-head', force: 0.205, mult: 1.9, str: 15, share: 0.08 },
  { id: 'dwarf', icon: 'dwarf-face', force: 0.24, mult: 2, str: 30, share: 0.15 },
  { id: 'barbarian', icon: 'barbarian', force: 0.275, mult: 2.1, str: 45, share: 0.25 },
  { id: 'ogre', icon: 'ogre', force: 0.31, mult: 2.2, str: 60, share: 0.4 },
  { id: 'troll', icon: 'troll', force: 0.345, mult: 2.4, str: 75, share: 0.65 },
  { id: 'champion', icon: 'dwarf-king', force: 0.38, mult: 2.6, str: 90, share: 1 },
]
export const ARM_TIME = 15
export const ARM_PRESS = 0.15
export const ARM_FORM = [0.8, 1.25]
// Form bands to tell the hero how the rival came in today
export const armFormKind = f => (f < 0.92 ? 'weak' : f > 1.12 ? 'strong' : 'usual')
// How many results each table keeps to show
export const RECENT_KEPT = 10
// Drinking contest: each round the hero drinks when the tankard is steady; the rival may stagger,
// more likely with every round. A spilled round or a stagger ends it
export const BEER_ROUNDS = 12
export const beerRivalFails = round => Math.min(0.9, 0.06 + 0.07 * round)
// Three men's morris against the keeper: three pieces each, placed then moved along the lines,
// three in a row wins; the centre cannot be taken with the first piece. Long games end in a draw
export const MORRIS_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
export const MORRIS_LINKS = [[1, 3, 4], [0, 2, 4], [1, 5, 4], [0, 6, 4], [0, 1, 2, 3, 5, 6, 7, 8], [2, 8, 4], [3, 7, 4], [6, 8, 4], [5, 7, 4]]
export const MORRIS_MAX_MOVES = 40
export const MORRIS_PAYS = 2
// The rune shell game: three stones, one marked; the keeper swaps them and the hero picks one.
// Runecrafting slows the hands down
export const RUNE_SWAPS = 7
export const RUNE_PAYS = 2.6
// Horseshoes: three shoes at a stake. Each throw is set in two steps, the strength of the toss and
// then its line; how far both are from true decides where it lands (as a share of the pit's reach).
// A ringer circles the stake, a leaner rests on it, a close one still scores
export const SHOE_THROWS = 3
export const SHOE_RINGS = [{ id: 'ringer', r: 0.07, pts: 3 }, { id: 'leaner', r: 0.15, pts: 2 }, { id: 'close', r: 0.3, pts: 1 }]
// Three ringers pay four times; a steady hand averages about two points a shoe, which gives the bet back
export const SHOE_PAYS = [{ min: 9, mult: 4 }, { min: 7, mult: 2 }, { min: 5, mult: 1 }]
// Bards' duel: a rival minstrel sings a line and the hero answers with one of three. The crowd
// scores each answer (a fitting rhyme, a lame one, or none) and the rival's own line
export const BARD_VERSES = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10']
export const BARD_ROUNDS = 3
export const BARD_TIME = 12
export const BARD_PAYS = 2
// What the crowd gives an answer; a fitting one sometimes brings the house down
export const BARD_SCORES = { good: 2, flat: 1, off: 0 }
export const BARD_ROAR = 0.3
// How the rival's lines go down: chances of 1, 2 and 3 points
export const BARD_RIVAL = [0.25, 0.45, 0.3]
