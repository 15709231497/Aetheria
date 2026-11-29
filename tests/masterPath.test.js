import { describe, it, expect, beforeEach } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { PRESTIGE } from '../src/game/data/progression.js'
import { RANKS, SEAL_SHARE, SEAL_CAP, LEADER_PERK, REJOIN_REP, guildPerk, contractReward } from '../src/game/data/guilds.js'
import { XP_TABLE } from '../src/game/data/skills.js'
import { UPGRADE_MAP } from '../src/game/data/ascension.js'

const MASTER = RANKS.length - 1
// The hero as a master of a guild that takes their role
function masterOf(pick = 0) {
  G.ensureGuilds()
  const list = G.guildList().filter(g => g.focus === 'open' || g.roles.includes(state.role))
  const g = list[pick % list.length]
  Object.assign(state.guilds, { member: g.id, trial: null, contracts: [], period: -1 })
  state.guilds.rep[g.id] = RANKS[MASTER].rep
  return g
}

describe('opening containers', () => {
  beforeEach(() => newHero())

  it('opens a whole pile at once, a chosen number, or nothing when there is none', () => {
    G.addItem('seed_pouch', 40)
    expect(G.openChests('seed_pouch', 5).opened).toBe(5)
    expect(G.qty('seed_pouch')).toBe(35)
    const all = G.openChests('seed_pouch')
    expect(all.opened).toBe(35)
    expect(Object.values(all.got).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(35 * 2)
    expect(G.openChests('seed_pouch')).toBe(null)
  })
})

describe('prestige that lasts', () => {
  beforeEach(() => newHero())

  it('keeps the best prestige of a skill through rebirth, with a share of its bonus', () => {
    for (let i = 0; i < 2; i++) { state.skills.mining.xp = XP_TABLE[99] + 10; G.doPrestige('mining') }
    for (const k of Object.keys(state.skills)) state.skills[k].xp = Math.max(state.skills[k].xp, 2e7)
    G.ascend()
    expect(G.prestigeOf('mining')).toBe(0)
    expect(G.prestigeLegacy('mining')).toBe(2)
    expect(G.xpMult('mining') - G.xpMult('woodcutting')).toBeCloseTo(2 * PRESTIGE.legacyXp * G.diff().xp, 5)
    expect(G.speedFactor('mining')).toBeGreaterThan(G.speedFactor('woodcutting'))
  })

  it('gives shards a lasting use once the rest of the tree is full', () => {
    for (const id of ['starlit_mind', 'golden_age', 'endless_war']) expect(UPGRADE_MAP[id].max).toBe(25)
  })
})

describe("the master's path", () => {
  beforeEach(() => newHero())

  it('brings a master to the crossroads', () => {
    const g = masterOf()
    expect(G.atCrossroads()).toBe(true)
    state.guilds.rep[g.id] = RANKS[MASTER - 1].rep
    expect(G.atCrossroads()).toBe(false)
  })

  it('retires with a seal that keeps a share of the perk for good, and lets the hero move on', () => {
    const g = masterOf()
    const full = guildPerk(g, MASTER)
    const key = Object.keys(full)[0]
    expect(G.retireGuild()).toBe(true)
    expect(state.guilds.member).toBe(null)
    expect(G.guildCooldown()).toBe(0)
    expect(G.sealMods(key)).toBeCloseTo(Math.min(full[key] * SEAL_SHARE, SEAL_CAP[key]), 3)
    expect(G.guildStatus(g)).toBe('alumni')
    // Seals stay through rebirth
    for (const k of Object.keys(state.skills)) state.skills[k].xp = 2e7
    G.ascend()
    expect(G.sealCount()).toBe(1)
    expect(G.sealMods(key)).toBeGreaterThan(0)
  })

  it('never lets seals go past the cap', () => {
    G.ensureGuilds()
    state.guilds.seals = Object.fromEntries(G.guildList().map(g => [g.id, { perk: { xp: 0.05, gold: 0.05 } }]))
    expect(G.sealMods('xp')).toBeCloseTo(SEAL_CAP.xp, 5)
  })

  it('takes a retired master back as a veteran who climbs twice as fast', () => {
    const g = masterOf()
    G.retireGuild()
    expect(G.rejoinGuild(g.id)).toBe(true)
    expect(G.guildRep(g.id)).toBe(REJOIN_REP)
    G.addGuildRep(100)
    expect(G.guildRep(g.id)).toBe(REJOIN_REP + 200)
    // The seal of the guild the hero is back in does not count twice
    const key = Object.keys(state.guilds.seals[g.id].perk)[0]
    expect(G.sealMods(key)).toBe(0)
  })

  it('runs the challenge: a task, the hardest enigma, then a duel', () => {
    const g = masterOf()
    expect(G.startChallenge()).toBe(true)
    const c = G.challenge()
    expect(c.level).toBe(2)
    expect(['deliver', 'gold']).not.toContain(c.task.type)
    expect(G.duelOpen()).toBe(false)
    c.task.base -= c.task.target
    c.solved = true
    expect(G.duelOpen()).toBe(true)
    if (!G.isForgeDuel()) {
      const m = G.duelLeader()
      expect(m.name).toBe(g.leader)
      expect(m.boss && m.mechs.length > 0).toBe(true)
    }
  })

  it('makes the winner the leader: a stronger perk, better pay and the mantle', () => {
    const g = masterOf()
    G.startChallenge()
    const key = Object.keys(G.guildPerk(g))[0]
    const before = G.guildMods(key)
    const payBefore = contractReward(G, g, 15).gold
    G.duelWon()
    expect(G.isLeader(g.id)).toBe(true)
    expect(G.qty('guild_mantle')).toBe(1)
    expect(G.guildMods(key)).toBeCloseTo(before * LEADER_PERK, 5)
    expect(contractReward(G, g, 15).gold).toBeGreaterThan(payBefore)
    expect(G.guildMembers(g).find(m => m.leader).hero).toBe(true)
  })

  it('makes a lost duel wait a day, and stepping down retires with the seal', () => {
    const g = masterOf()
    G.startChallenge()
    G.duelLost()
    expect(G.duelWait()).toBeGreaterThan(23 * 3600e3)
    G.duelWon()
    expect(G.abdicate()).toBe(true)
    expect(G.leaderOf()).toBe(null)
    expect(G.sealOf(g.id)).toBeTruthy()
  })

  it('plays a forge duel against the clock for artisans', () => {
    masterOf()
    G.startChallenge()
    G.startForgeDuel()
    const f = G.challenge().duel.forge
    G.tickForgeDuel(f.until + 1)
    expect(G.duelWait()).toBeGreaterThan(0)
    G.challenge().duel.retryAt = 0
    G.startForgeDuel()
    G.challenge().duel.forge.task.base -= G.challenge().duel.forge.task.target
    G.tickForgeDuel()
    expect(G.leaderOf()).toBeTruthy()
  })
})
