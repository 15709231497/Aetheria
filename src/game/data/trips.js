/*
  What makes one expedition differ from the next: the board of offers that changes every few hours, the
  week's grand expedition in three stages, the choices a crew meets on the road and how well each place
  is known. The places themselves are in tavern.js.
  fx, everywhere here: chance (added to success), loot, gold and xp (shares), rare (sure finds of the rarest).
*/
export const BOARD_HOURS = 6
export const BOARD_OFFERS = 4
// How an offer comes: on the board, now and then a rare one that will not wait, or brought by the sky
// (the weather, the night or a festival)
export const OFFER_KINDS = {
  board: { pay: 1.25, tokens: 1 },
  rare:  { pay: 2.5,  tokens: 4, hours: 2 },
  sky:   { pay: 1.6,  tokens: 2 },
  grand: { pay: 2,    tokens: 3 },
}
export const RARE_OFFER = 0.15

export const GOALS = {
  rescue:  { icon: 'healing-shield', fx: { chance: -0.05, gold: 0.4, xp: 0.2 } },
  hunt:    { icon: 'crossed-swords', fx: { loot: 0.3, xp: 0.3 } },
  explore: { icon: 'compass',        fx: { rare: 1, loot: 0.1 } },
  escort:  { icon: 'caravan',        fx: { gold: 0.8, loot: -0.4 } },
  relic:   { icon: 'ankh',           fx: { rare: 2, chance: -0.1 } },
}
export const CONDITIONS = {
  fog:     { icon: 'fog',            fx: { chance: -0.1, loot: 0.4 } },
  bandits: { icon: 'bandit',         fx: { chance: -0.12, gold: 0.5 } },
  rivals:  { icon: 'duel',           fx: { chance: -0.08, gold: 0.35 } },
  tempest: { icon: 'lightning-bow',  fx: { chance: -0.15, xp: 0.5, loot: 0.3 } },
  flood:   { icon: 'water-drop',     fx: { chance: -0.06, loot: 0.25 } },
  ancient: { icon: 'rune-stone',     fx: { chance: -0.08, rare: 1 } },
  frost:   { icon: 'ice-spell-cast', fx: { chance: -0.08, xp: 0.4 } },
  heat:    { icon: 'sun',            fx: { chance: -0.06, gold: 0.25 } },
  guide:   { icon: 'lantern',        fx: { chance: 0.1, gold: -0.15 } },
  fair:    { icon: 'sprout',         fx: { chance: 0.06 } },
  plenty:  { icon: 'basket',         fx: { loot: 0.5 } },
  moon:    { icon: 'moon',           fx: { rare: 1, loot: 0.15 }, sky: true },
  feast:   { icon: 'glass-celebration', fx: { chance: 0.05, gold: 0.4, xp: 0.3 }, sky: true },
}
// The condition each kind of weather brings to its offer
export const SKY_CONDITION = { fog: 'fog', rain: 'flood', storm: 'tempest', snow: 'frost', blizzard: 'frost', heatwave: 'heat' }

// The grand expedition: the same place for the whole week, each stage harder than the one before
export const GRAND_STAGES = [0, 8, 16]
export const GRAND_DURATION = 2 // index in EXPEDITION_DURATIONS
export const GRAND_PRIZE = { tokens: 15, items: { gem_chest: 3, starlight_shard: 1, treasure_map: 1 } }

// Halfway, some crews send word and ask what to do. With no answer they take the second way, the careful one
export const ASK_CHANCE = 0.6
export const ASKS = {
  fork:    { icon: 'road',           a: { chance: -0.08, loot: 0.35 },  b: { chance: 0.06 } },
  cave:    { icon: 'stone-block',    a: { chance: -0.08, rare: 1 },     b: { gold: 0.1 } },
  toll:    { icon: 'two-coins',      a: { chance: -0.06, gold: 0.25 },  b: { gold: -0.15, chance: 0.08 } },
  bridge:  { icon: 'bridge',         a: { chance: -0.06, loot: 0.25 },  b: { chance: 0.05 } },
  grave:   { icon: 'skull-crossed-bones', a: { chance: -0.1, rare: 1, gold: 0.1 }, b: { chance: 0.07 } },
  beast:   { icon: 'bear-head',      a: { chance: -0.06, loot: 0.3 },   b: { xp: 0.3 } },
  party:   { icon: 'campfire',       a: { xp: 0.5, loot: -0.1 },        b: { chance: 0.05 } },
  village: { icon: 'wood-cabin',     a: { xp: 0.4, chance: 0.03, gold: -0.2 }, b: { gold: 0.1 } },
}

// How well a place is known, from the hours of successful trips there
export const KNOWN_MAX = 10
export const knownNeeds = lvl => lvl * (lvl - 1)
export const knownLevel = pts => { let l = 1; while (l < KNOWN_MAX && pts >= knownNeeds(l + 1)) l++; return l }
export const knownPoints = hours => Math.max(1, Math.round(hours / 2))
export const KNOWN_CHANCE = 0.01
export const KNOWN_LOOT = 0.02

export const FX = ['chance', 'loot', 'gold', 'xp', 'rare']
