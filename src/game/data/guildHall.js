import { findAction } from './actions.js'

/*
  The guild hall: the second home of a guild's leader (see guildHall.js).
  Six rooms of five levels, and members of the guild sent out on jobs that run while the hero is away.
  A hall only works while the hero leads its guild; it sleeps, kept as it is, otherwise.
*/
export const HALL_MAX = 5
export const HALL_STORE_HOURS = 12

// The line a guild works in, for the workshop and what its rooms cost
export const lineOf = g => (g.focus === 'open' || g.focus === 'multi' ? 'open' : g.focus)

export const HALL_ROOMS = [
  { id: 'contracts', icon: 'scroll-unfurled' },
  { id: 'treasury', icon: 'locked-chest' },
  { id: 'archive', icon: 'bookshelf' },
  { id: 'workshop', icon: 'anvil-impact' },
  { id: 'barracks', icon: 'castle' },
  { id: 'banners', icon: 'flying-flag' },
]
export const HALL_ROOM_MAP = Object.fromEntries(HALL_ROOMS.map(r => [r.id, r]))

// What each room does at a level
export const ROOM_EFFECT = {
  contracts: l => ({ pay: 0.06 * l, slots: (l >= 1 ? 1 : 0) + (l >= 3 ? 1 : 0) }),
  treasury: (l, hero = 1) => ({ gold: Math.round(60 * l * (1 + hero / 25)), marks: 0.5 * l }),
  archive: l => ({ sooner: 0.15 * l, reward: 0.1 * l, freeHint: l >= 3 }),
  workshop: l => ({ perHour: 2 * l }),
  barracks: l => ({ members: 2 + l, xp: 0.1 * l }),
  banners: l => ({ room: 3 * l, each: 0.01 }),
}

// The materials of each line, for building
const LINE_MATS = {
  warrior: ['steel_bar', 'mithril_bar', 'adamant_bar', 'rune_bar', 'aether_bar'],
  ranger: ['maple_logs', 'yew_logs', 'magic_logs', 'elder_logs', 'elder_logs'],
  mage: ['chaos_rune', 'nature_rune', 'death_rune', 'blood_rune', 'soul_rune'],
  rogue: ['silver_goblet', 'jewelled_ring', 'old_painting', 'noble_seal', 'noble_seal'],
  paladin: ['big_bones', 'big_bones', 'dragon_bones', 'dragon_bones', 'astral_bones'],
  artisan: ['steel_bar', 'mithril_bar', 'adamant_bar', 'rune_bar', 'aether_bar'],
  open: ['iron_bar', 'steel_bar', 'mithril_bar', 'adamant_bar', 'rune_bar'],
}
// The cost of taking a room from level `l` to the next
export function hallRoomCost(g, l) {
  const line = lineOf(g)
  const scarce = ['silver_goblet', 'jewelled_ring', 'old_painting', 'noble_seal', 'astral_bones', 'aether_bar', 'soul_rune']
  const item = LINE_MATS[line][l]
  return {
    gold: Math.round(25000 * Math.pow(2.5, l)),
    marks: 40 * (l + 1),
    items: { [item]: (scarce.includes(item) ? 3 : 25) * (l + 1) },
  }
}

// The best item of a list the hero can make in a skill (the first one when none)
function best(G, skill, ids) {
  let pick = ids[0]
  for (const id of ids) { const a = findAction(skill, id); if (a && a.lvl <= G.level(skill)) pick = id }
  return pick
}
const BARS = ['bronze_bar', 'iron_bar', 'steel_bar', 'mithril_bar', 'adamant_bar', 'rune_bar']
const ARROWS = ['bronze_arrow', 'iron_arrow', 'steel_arrow', 'mithril_arrow', 'adamant_arrow', 'rune_arrow']
const RUNES = ['air_rune', 'mind_rune', 'water_rune', 'earth_rune', 'fire_rune', 'chaos_rune', 'nature_rune', 'death_rune', 'blood_rune']
const POTIONS = ['attack_potion', 'strength_potion', 'defense_potion', 'super_attack', 'super_strength', 'super_defense']
const LOGS = ['logs', 'oak_logs', 'willow_logs', 'maple_logs', 'yew_logs', 'magic_logs']
const BONES = ['bones', 'big_bones', 'dragon_bones']
const VALUABLES = ['silver_goblet', 'jewelled_ring', 'old_painting', 'noble_seal']

// What the workshop makes, by line: one item, of the best kind the hero could make themselves
export function workshopItem(G, line) {
  switch (line) {
    case 'warrior': return best(G, 'herblore', POTIONS)
    case 'ranger': return best(G, 'fletching', ARROWS)
    case 'mage': return best(G, 'runecrafting', RUNES)
    case 'rogue': return VALUABLES[Math.min(VALUABLES.length - 1, Math.floor(G.level('thieving') / 25))]
    case 'paladin': return 'holy_water'
    case 'artisan': return best(G, 'smithing', BARS)
    default: return 'coin_pouch'
  }
}
// The workshop makes a few of the rarer things more slowly
export const WORKSHOP_RATE = { rogue: 0.15, paladin: 0.5, open: 0.5 }

/* ---------------- members ---------------- */
export const MEMBER_MAX_LEVEL = 50
export const JOB_HOURS = [1, 4, 8]
export const MEMBER_SHARE = 0.2 // what a member keeps of what they bring
export const GREAT_HAUL = { chance: 0.05, mult: 3 }
export const memberXpFor = lvl => 10 * lvl // to go from `lvl` to the next
export const memberYieldMult = lvl => 1 + 0.04 * (lvl - 1)
export const MEMBER_TRAITS = {
  hardworking: { yield: 0.15 },
  lucky: { haul: 0.05 },
  thrifty: { share: -0.1 },
  learner: { xp: 0.5 },
  generous: { gold: 0.25 },
  // Only a leader the hero beat, who stayed on: brings far more, and great hauls more often
  former_leader: { yield: 0.35, haul: 0.04 },
}
export const TRAIT_IDS = Object.keys(MEMBER_TRAITS).filter(id => id !== 'former_leader')
// What one hour of a member's job brings, by trade, at level 1 (before their share)
export function jobYield(G, role) {
  switch (role) {
    case 'warrior': return { gold: 50, items: { [best(G, 'prayer', BONES) === 'dragon_bones' ? 'dragon_bones' : 'big_bones']: 2 } }
    case 'ranger': return { gold: 15, items: { [best(G, 'woodcutting', LOGS)]: 12, leather: 2 } }
    case 'mage': return { gold: 10, items: { [best(G, 'runecrafting', RUNES)]: 20 } }
    case 'rogue': return { gold: 90, items: {} , rare: { item: VALUABLES[Math.min(3, Math.floor(G.level('thieving') / 25))], chance: 0.15 } }
    case 'paladin': return { gold: 20, items: { [best(G, 'prayer', BONES)]: 5 }, rare: { item: 'holy_water', chance: 0.25 } }
    case 'artisan': return { gold: 15, items: { [best(G, 'smithing', BARS)]: 5 } }
    default: return { gold: 40, items: { coin_pouch: 1 } }
  }
}

/* ---------------- renown, the weekly league and rivals ---------------- */
// Renown the hall's guild earns from what the hero does as its leader; enough of it lifts the guild a tier
export const TIER_UP = [0, 1500, 5000, 12000, 25000] // renown needed to leave each tier (1 to 4)
export const RENOWN = { jobHour: 5, roomLevel: 100, rivalWon: 400, rivalLost: 250 }
// The league: every week the guilds are ranked by the renown they gained; the leader's guild is paid by its place
export const LEAGUE_REWARDS = [
  { marks: 150, items: { gem_chest: 2, starlight_shard: 1 } },
  { marks: 100, items: { gem_chest: 2 } },
  { marks: 70, items: { gem_chest: 1 } },
  { marks: 40, items: { coin_pouch: 5 } },
  { marks: 40, items: { coin_pouch: 3 } },
  { marks: 40, items: {} },
]
export const LEAGUE_REST = { marks: 20, items: {} }
export const weekOf = (now = Date.now()) => Math.floor((now / 86400e3 + 3) / 7) // weeks start on Monday
export const weekStart = week => (week * 7 - 3) * 86400e3
// How the other guilds race through a week: renown hour by hour at a pace set by their tier
export const LEAGUE_PACE = { base: 1200, perTier: 900, low: 0.8, spread: 0.6, push: 1.25 }
// steady: the same every day · sprinter: strong start, then slower · closer: slow start, hard finish
export const LEAGUE_STYLES = ['steady', 'sprinter', 'closer']
export const LEAGUE_CURVE = { steady: t => t, sprinter: t => 1 - (1 - t) * (1 - t), closer: t => Math.pow(t, 1.7) }
// Now and then a guild lands a great deal: a share of its week at once
export const LEAGUE_BURST = { chance: 0.3, share: 0.1 }
// Two guilds each week keep pace with the leader's guild, close behind it
export const LEAGUE_SHADOWS = 2
export const LEAGUE_SHADOW = [0.88, 0.98]
// Rivals: a member of the guild challenges the leader now and then; a challenge left too long counts as lost
export const RIVAL_EVERY = [2, 4] // days between challenges
export const RIVAL_WINDOW = 48 * 3600e3
export const RIVAL_STRENGTH = 0.85 // a rival is a little weaker than the old leader was
