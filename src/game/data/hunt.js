/*
  The hunting lodge, alongside the slayer's tasks (see hunt.js):
  - Wanted posters: a named beast, a creature of a region the hero can reach with one or two traits;
    its tracks are found by hunting its kind there, then it is fought in its lair. The first of each
    epithet hangs as a trophy that gives a little for good.
  - The roaming beast: one great beast a week, moving between regions every two days, whose wounds
    stay from one fight to the next; tracks in its region lead to it, and shares of its health paid out.
  - Craft tasks from the master artisan: experience to earn in a gathering or crafting skill.
  Everything pays slayer points, spent in the slayer's shop.
*/

/* ---------------- wanted posters ---------------- */
export const POSTERS = 3 // on the board at once (one more with the board perk)
export const POSTER_EVERY = 24 * 3600e3 // a new poster each day while there is room
export const POSTER_LASTS = 3 * 24 * 3600e3
export const BOUNTY_RETRY = 3600e3 // after a beast drives the hero off
// Stars: how much tougher than its kind, how many traits, how many tracks, and what it pays
export const STARS = {
  1: { hp: 4, traits: 1, tracks: 10, pts: 40, gold: 6 },
  2: { hp: 6, traits: 1, tracks: 20, pts: 90, gold: 10 },
  3: { hp: 8, traits: 2, tracks: 30, pts: 160, gold: 16 },
}
// What a trait does to the beast's numbers
export const BEAST_TRAITS = {
  armoured: { icon: 'checked-shield', def: 1.5 },
  furious: { icon: 'enrage', maxHit: 1.4 },
  colossal: { icon: 'mountaintop', hp: 2 },
  swift: { icon: 'wingfoot', speed: 0.75 },
  cunning: { icon: 'fox-head', att: 1.3 },
}
export const TRAIT_IDS = Object.keys(BEAST_TRAITS)
// The names beasts earn; the first of each brought down hangs as a trophy with a lasting gift
export const EPITHETS = {
  one_eye: { mods: { loot: 0.01 } },
  black_fang: { mods: { meleeDmg: 0.01 } },
  the_widow: { mods: { critDmg: 0.02 } },
  ashmane: { mods: { magicDmg: 0.01 } },
  old_scar: { mods: { defense: 0.01 } },
  bone_crusher: { mods: { maxHp: 1 } },
  night_howl: { mods: { rangedDmg: 0.01 } },
  red_maw: { mods: { gold: 0.01 } },
  the_hollow: { mods: { xp: 0.01 } },
  stormhide: { mods: { dodge: 0.005 } },
  grave_walker: { mods: { heal: 0.02 } },
  the_unbroken: { mods: { block: 0.005 } },
}
export const EPITHET_IDS = Object.keys(EPITHETS)

/* ---------------- the roaming beast ---------------- */
export const ROAMERS = [
  { id: 'ash_behemoth', icon: 'mammoth', color: '#ff7a59' },
  { id: 'abyssal_serpent', icon: 'sea-serpent', color: '#4d96ff' },
  { id: 'eclipse_wolf', icon: 'wolf-howl', color: '#a78bff' },
  { id: 'storm_griffin', icon: 'griffin-symbol', color: '#7ad7ff' },
]
export const ROAM_EVERY = 2 * 24 * 3600e3 // it moves on every two days
export const ROAM_TRACKS = 5 // kills in its region to find it there
export const ROAM_HP = 6 // times a weekly boss's health at the hero's level
// Shares of its health brought down, and what each pays; then the kill
export const ROAM_TIERS = [
  { at: 0.25, pts: 60, items: { gem_chest: 1 } },
  { at: 0.5, pts: 120, items: { gem_chest: 1 } },
  { at: 0.75, pts: 200, items: { gem_chest: 2 } },
]
export const ROAM_KILL = { pts: 400, items: { gem_chest: 3, starlight_shard: 1 } }

/* ---------------- craft tasks ---------------- */
export const CRAFT_SKILLS = ['mining', 'woodcutting', 'fishing', 'farming', 'thieving', 'smithing', 'cooking', 'firemaking', 'fletching', 'crafting', 'herblore', 'runecrafting']
// minutes: work at the hero's pace · min: the least experience asked, so the sizes differ in a new skill too · pts and gold as for the slayer's tasks
export const CRAFT_KINDS = {
  easy: { icon: 'run', minutes: 10, min: 100, pts: 15, gold: 1 },
  standard: { icon: 'hammer-drop', minutes: 20, min: 200, pts: 30, gold: 1.6 },
  hard: { icon: 'anvil-impact', minutes: 40, min: 400, pts: 60, gold: 2.8 },
}
export const CRAFT_SUPERIOR = { chance: 0.05, mult: 2, item: 'gem_chest' }
export const CRAFT_XP_BONUS = 0.1 // of the experience asked, given on top when done
export const CRAFT_SLAYER_SHARE = 0.5 // of what a hunting task of the same size pays in slayer experience

/* ---------------- the lodge's perks ---------------- */
export const HUNT_PERKS = [
  { id: 'tracker', icon: 'paw-print', cost: 200 }, // half the tracks to find a beast
  { id: 'handy', icon: 'gears', cost: 180 }, // +10% speed in the skill of the craft task
  { id: 'legend', icon: 'sword-spin', cost: 300 }, // +25% damage to the roaming beast
  { id: 'board', icon: 'scroll-unfurled', cost: 250 }, // one more poster on the board
]
