/*
  The tavern's bar. Patrons drop in over time (also while the hero is away), each asking for some
  food or drink from the hero's own stores; serving them pays gold and a tip and builds the tavern's
  reputation, which makes every patron pay more. Now and then a special guest arrives instead, asking
  for more and paying with rare goods. Brews made with Cooking can be drunk instead of bought.
*/
export const PATRON_EVERY = 10 * 60e3 // a new patron about every ten minutes at a humble tavern
export const PATRON_STAY = 60 * 60e3 // and each one waits an hour
export const maxPatrons = level => 2 + Math.floor(level / 2)
export const patronEvery = level => PATRON_EVERY / (1 + 0.15 * (level - 1))
export const PAY_MULT = 2.2 // patrons pay this many times the value of what they get
export const repMult = rep => 1 + Math.min(0.5, rep * 0.002)
export const REP_STEP = 50 // reputation shown in levels of this size

// Special guests: their share of arrivals, and what they pay on top of gold
export const GUEST_CHANCE = 0.07
export const GUESTS = [
  { id: 'faceless', icon: 'hooded-figure', reward: { starlight_shard: 1 } },
  { id: 'bard', icon: 'glass-celebration', reward: { coin_pouch: 4 } },
  { id: 'courier', icon: 'scroll-unfurled', reward: { gem_chest: 1 } },
  { id: 'knight', icon: 'visored-helm', reward: { treasure_map: 1 } },
  // Seasonal guests: only during their festival, and they pay festival tokens too
  { id: 'flower_seller', icon: 'butterfly', reward: { seed_pouch: 2 }, festival: 'spring', festTokens: 25 },
  { id: 'fire_dancer', icon: 'flame', reward: { coin_pouch: 3 }, festival: 'summer', festTokens: 25 },
  { id: 'lantern_maker', icon: 'candle-light', reward: { gem_chest: 1 }, festival: 'harvest', festTokens: 25 },
  { id: 'frost_pilgrim', icon: 'ice-spell-cast', reward: { holy_water: 2 }, festival: 'winter', festTokens: 25 },
]
export const GUEST_MAP = Object.fromEntries(GUESTS.map(g => [g.id, g]))

// What a patron is like. weight: how often · stay and qty: multipliers on the wait and the amount ·
// pay: on the price · tip: added to the tip · rep: reputation left behind
export const MOODS = {
  hurried:  { icon: 'run',               weight: 14, stay: 0.4, tip: 0.35 },
  generous: { icon: 'coins',             weight: 12, tip: 0.3 },
  thrifty:  { icon: 'wallet',            weight: 12, pay: 0.8, stay: 1.5, rep: 2 },
  glutton:  { icon: 'meat',              weight: 12, qty: 1.8, pay: 1.05 },
  gourmet:  { icon: 'cooking-pot',       weight: 12, pay: 1.25, best: true },
  patient:  { icon: 'hourglass',         weight: 14, stay: 2 },
  thirsty:  { icon: 'beer-horn',         weight: 12, pay: 1.1, drinks: true },
  chatty:   { icon: 'talk',              weight: 12, rep: 3 },
}
// How many different things they ask for: the chance of a second and of a third, once the tavern has grown
export const MORE_CHANCE = [0.35, 0.12]
// Served quickly, the tip counts up to twice; patrons served in a row raise the pay
export const ROW_TIME = 5 * 60e3
export const ROW_PAY = 0.03
export const ROW_MAX = 5
export const DISH_PAY = 1.5

// Some evenings the tavern has something on, from five until midnight
export const NIGHT_FROM = 17
export const NIGHT_CHANCE = 0.5
export const NIGHTS = {
  bards:      { icon: 'lyre',              tip: 1.5, rep: 2 },
  tournament: { icon: 'archery-target',    every: 1.6 },
  banquet:    { icon: 'glass-celebration', pay: 1.3 },
  moon:       { icon: 'moon',              guests: 3 },
}

// Improvements bought with tavern tokens
export const BAR_UP_COST = [10, 25, 50, 90, 150]
export const BAR_UPS = {
  tables:  { icon: 'wood-cabin',  each: 1 },    // one more patron each
  kitchen: { icon: 'cooking-pot', each: 0.04 }, // better pay
  stage:   { icon: 'harp',        each: 0.08 }, // patrons come sooner
  cellar:  { icon: 'bubbling-flask', each: 0.1 }, // drinks last longer, and a new one each level
}
export const patronParts = p => [{ item: p.item, qty: p.qty }, ...(p.more || [])]
