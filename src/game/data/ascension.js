/*
  Ascension: start the hero over for Aether shards, spent on the Aether tree (see data/aether.js).
*/
export const ASCEND_MIN_TOTAL = 500 // total level needed to ascend

// The upgrades of the tree before the Aether tree, kept only to give back what saves spent on them:
// rank r of an upgrade cost `cost * r` shards
export const OLD_UPGRADE_COSTS = {
  echoes: [5, 5], memory: [3, 8], ancestry: [4, 12], dreams: [3, 10], quickened: [5, 15],
  gilded: [5, 5], keen_eye: [4, 8], inheritance: [4, 6], beast_bond: [4, 15], bountiful: [3, 12],
  battle_echo: [5, 6], ironbound: [5, 6], undying: [4, 10], forgemaster: [4, 12], warlord: [3, 18], war_banner: [1, 25],
  starlit_mind: [25, 40], golden_age: [25, 40], endless_war: [25, 40],
}
