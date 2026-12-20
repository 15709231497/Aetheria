/*
  The tavern's order desk. Up to eight orders wait at once; a new one comes every so often into a free
  place, up to a number a day. They come in kinds (a hurry, a big load handed in by parts, several goods
  together, the spoils of a hunt, fine goods) from six regular clients, who pay better the better they
  know the hero. Handing in a few every day keeps a streak that raises the pay.
*/
export const ORDER_SLOTS = 8
export const ORDERS_A_DAY = 15
export const ORDER_EVERY = 45 * 60e3

// weight: how often they come · hours: how long they wait · qty: share of a normal load · pay: multiplier
// on the gold · tokens: on top of the normal ones · trust: what the client remembers
export const ORDER_KINDS = {
  normal: { icon: 'scroll-unfurled', weight: 40, hours: 24, qty: 1,   pay: 1,    tokens: 0, trust: 1 },
  urgent: { icon: 'hourglass',       weight: 15, hours: 2,  qty: 0.6, pay: 1.6,  tokens: 1, trust: 2 },
  bulk:   { icon: 'knapsack',        weight: 12, hours: 72, qty: 3,   pay: 1.15, tokens: 2, trust: 3 },
  combo:  { icon: 'stack',           weight: 14, hours: 36, qty: 0.5, pay: 1.2,  tokens: 1, trust: 2 },
  hunt:   { icon: 'crossed-swords',  weight: 12, hours: 36, qty: 1,   pay: 1.2,  tokens: 1, trust: 2 },
  luxury: { icon: 'cut-diamond',     weight: 7,  hours: 48, qty: 0.5, pay: 1.3,  tokens: 2, trust: 3 },
}
export const ORDER_LOAD = 240       // a normal load is this many seconds of work
export const ORDER_VALUE = 1.4      // and pays this many times what it is worth
export const ORDER_XP = 0.2
// The most a normal load can be worth for a skill level: dear goods are asked for in smaller numbers
export const orderBudget = lvl => 300 + 2.6 * lvl * lvl
export const HUNT_KILLS = 25        // a hunting order asks for about what this many kills drop
export const LUXURY_CLIENT = 3      // only clients this close ask for fine goods

// Who asks for what
export const CLIENTS = {
  smith:    { icon: 'anvil-impact',  tint: '#8a5a3a', skills: ['mining', 'smithing'] },
  healer:   { icon: 'herbs-bundle',  tint: '#4a8a5a', skills: ['herblore'] },
  captain:  { icon: 'visored-helm',  tint: '#7a3a3a', skills: ['fletching', 'hunt'] },
  cook:     { icon: 'cooking-pot',   tint: '#b0722a', skills: ['fishing', 'cooking'] },
  mage:     { icon: 'warlock-hood',  tint: '#6a4fbf', skills: ['runecrafting'] },
  merchant: { icon: 'caravan',       tint: '#3f7a6a', skills: ['woodcutting', 'crafting'] },
}
export const ORDER_SKILLS = Object.values(CLIENTS).flatMap(c => c.skills).filter(s => s !== 'hunt')
export const clientFor = skill => Object.keys(CLIENTS).find(c => CLIENTS[c].skills.includes(skill)) || 'merchant'

// Friendship: the trust each level takes, what it adds to their pay and the gifts on the way
export const CLIENT_MAX = 10
export const clientNeeds = lvl => 2 * lvl * (lvl - 1)
export const clientLevel = trust => { let l = 1; while (l < CLIENT_MAX && trust >= clientNeeds(l + 1)) l++; return l }
export const CLIENT_PAY = 0.02
export const CLIENT_GIFTS = { 5: { gem_chest: 1 }, 10: { gem_chest: 2, treasure_map: 1, starlight_shard: 1 } }

// Days in a row handing in enough orders
export const STREAK_ORDERS = 3
export const STREAK_PAY = 0.05
export const STREAK_MAX = 5

// What an order still asks for, whatever version of the game wrote it
export const orderParts = o => o.items || [{ item: o.item, qty: o.qty, given: 0 }]
