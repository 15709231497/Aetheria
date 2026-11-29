import { describe, it, expect, beforeEach } from 'vitest'
import { G, state, newHero, setLevel } from './helpers.js'
import { AETHER_NODES, AETHER_EDGES, SOCKETS, ROOT, PACT_MAP, GEM_AFFIX_COUNT } from '../src/game/data/aether.js'
import { TRIALS } from '../src/game/data/trials.js'

// Lives lived so far, for the milestones
const lives = n => { state.ascension.count = n; state.ascension.rev++ }
const rng = (seq => () => { seq = (seq * 9301 + 49297) % 233280; return seq / 233280 })(7)

describe('the Aether tree', () => {
  beforeEach(() => newHero())

  it('is one connected tree with its sockets and keystones', () => {
    const seen = new Set([ROOT]), stack = [ROOT]
    while (stack.length) for (const l of AETHER_NODES[stack.pop()].links) if (!seen.has(l)) { seen.add(l); stack.push(l) }
    expect(seen.size).toBe(Object.keys(AETHER_NODES).length)
    expect(SOCKETS.length).toBe(8)
    expect(Object.values(AETHER_NODES).filter(n => n.kind === 'keystone').length).toBe(9)
    expect(AETHER_EDGES.length).toBeGreaterThan(Object.keys(AETHER_NODES).length - 1)
  })

  it('gives back every shard a save spent on the old upgrades', () => {
    state.ascension.upgrades = { echoes: 2, gilded: 1 }
    state.ascension.shards = 3
    G.ensureAetherTree()
    expect(state.ascension.shards).toBe(3 + 5 + 10 + 5)
    expect(state.ascension.upgrades).toEqual({})
    expect(G.respecFree()).toBe(true)
  })

  it('lets keystones change the rules', () => {
    state.ascension.total = 1e6
    const hp = G.maxHp()
    const path = ['marksman.s1', 'marksman.s2', 'marksman.s3', 'marksman.s4', 'marksman.s5', 'marksman.s6', 'marksman.s7', 'marksman.s8', 'marksman.s9', 'marksman.s10']
    path.forEach(id => expect(G.takePassive(id)).toBe(true))
    expect(G.maxHp()).toBe(Math.max(1, Math.floor(hp * 0.5)))
    expect(G.ascensionMods('meleeDmg')).toBeCloseTo(0.35)
  })
})

describe('gems', () => {
  beforeEach(() => newHero())

  it('come only after the second life, and sit in sockets the tree reaches', () => {
    expect(G.findGems(100, 0, rng)).toEqual([])
    lives(2)
    const found = G.findGems(100, 0, rng)
    expect(found.length).toBe(2)
    const g = found[0]
    expect(Object.keys(g.mods).length).toBe(GEM_AFFIX_COUNT[g.rarity])
    expect(G.socketGem('wisdom.b4', g.id)).toBe(false)
    state.ascension.total = 1e6
    for (const id of ['wisdom.s1', 'wisdom.s2', 'wisdom.s3', 'wisdom.s4', 'wisdom.b1', 'wisdom.b2', 'wisdom.b3', 'wisdom.b4']) G.takePassive(id)
    const before = G.ascensionMods(Object.keys(g.mods)[0])
    expect(G.socketGem('wisdom.b4', g.id)).toBe(true)
    expect(G.ascensionMods(Object.keys(g.mods)[0])).toBeGreaterThan(before)
  })

  it('can be reforged, raised and broken for shards', () => {
    lives(2)
    const [g] = G.findGems(10, 0, rng)
    g.rarity = 'common'
    state.ascension.shards = 1000
    expect(G.upgradeGem(g.id, rng)).toBe(true)
    expect(g.rarity).toBe('rare')
    expect(Object.keys(g.mods).length).toBe(2)
    expect(G.rerollGem(g.id, rng)).toBe(true)
    const shards = state.ascension.shards
    expect(G.salvageGem(g.id)).toBe(15)
    expect(state.ascension.shards).toBe(shards + 15)
  })
})

describe('pacts, milestones and records', () => {
  beforeEach(() => newHero())

  it('weigh on the life and pay in shards', () => {
    expect(G.setNextPact('poverty', 2)).toBe(false) // not open yet
    lives(5)
    expect(G.setNextPact('poverty', 2)).toBe(true)
    expect(G.setNextPact('closed_shop', 1)).toBe(true)
    expect(G.pactWeight(state.ascension.pactsNext)).toBe(2 + PACT_MAP.closed_shop.weight)
    for (const sk of Object.keys(state.skills)) setLevel(sk, 40)
    G.ascend()
    expect(G.pactWeight()).toBe(5)
    expect(G.ascensionMods('gold')).toBeCloseTo(-0.4)
    expect(G.shopClosed()).toBe(true)
    expect(G.shardMultipliers().pacts).toBeCloseTo(1.5)
    G.breakPacts()
    expect(G.shopClosed()).toBe(false)
  })

  it('carry mementos and gold into the next life, and start gathering ahead', () => {
    lives(15)
    G.addItem('iron_bar', 1500)
    expect(G.setMemento(0, 'iron_bar')).toBe(true)
    state.gold = 100000
    for (const sk of Object.keys(state.skills)) setLevel(sk, 40)
    G.ascend()
    expect(G.qty('iron_bar')).toBe(1000)
    expect(state.gold).toBeGreaterThanOrEqual(10000)
    expect(G.level('mining')).toBeGreaterThanOrEqual(20)
    expect(G.level('smithing')).toBeLessThan(20)
  })

  it('pays for beating a record of past lives', () => {
    for (const sk of Object.keys(state.skills)) setLevel(sk, 40)
    state.ascension.records = { shards: 1 }
    expect(G.recordsBeaten()).toContain('shards')
    expect(G.shardMultipliers().records).toBeCloseTo(1.1)
  })
})

describe('trials and ascendancies', () => {
  beforeEach(() => newHero())

  it('has ten trials, with their rules', () => {
    expect(TRIALS.length).toBe(10)
    state.ascension.trial = 'pacifist'
    expect(G.attackBlocker()?.key).toBe('trials.noFighting')
    state.ascension.trial = 'sleepless'
    expect(G.offlineCapHours()).toBe(0)
    state.ascension.trial = 'deathless'
    state.activity = { type: 'combat', kind: 'area', target: 'x' }
    G.die({ name: 'x' })
    expect(G.trial()).toBe(null)
  })

  it('opens an ascendancy whose points come from trials', () => {
    lives(25)
    const [a] = G.ascendancyChoices()
    expect(G.chooseAscendancy(a.id)).toBe(true)
    expect(G.takeAscNode()).toBe(false) // no trials yet
    state.ascension.trials = { fasting: 1, frail: 1 }
    expect(G.ascPoints()).toBe(4)
    expect(G.takeAscNode()).toBe(true)
    const [k, v] = Object.entries(a.nodes[0][1])[0]
    expect(G.ascensionMods(k)).toBeGreaterThanOrEqual(v)
  })
})

describe('ways through the tree', () => {
  beforeEach(() => newHero())

  it('finds the shortest way to a far node and takes it at once', () => {
    state.ascension.total = 100 // 9 points
    expect(G.pathTo('wisdom.s4')).toEqual(['wisdom.s1', 'wisdom.s2', 'wisdom.s3', 'wisdom.s4'])
    expect(G.takePath('wisdom.s10')).toBe(0) // too far for 9 points
    expect(G.takePath('wisdom.s4')).toBe(4)
    expect(G.hasPassive('wisdom.s3')).toBe(true)
    expect(G.pathTo('wisdom.s6')).toEqual(['wisdom.s5', 'wisdom.s6'])
  })
})

describe('master of one craft', () => {
  beforeEach(() => newHero())

  it('gives one chosen skill far more experience and the rest less', () => {
    state.ascension.total = 1e6
    expect(G.takePath('wisdom.k')).toBeGreaterThan(0)
    const base = G.xpMult('mining')
    expect(G.setCraftSkill('mining')).toBe(true)
    expect(G.xpMult('mining')).toBeGreaterThan(base)
    expect(G.xpMult('cooking')).toBeLessThan(G.xpMult('mining'))
    expect(G.ascensionMods('xp.mining')).toBeCloseTo(0.8)
  })

  it('opens all eight nodes of an ascendancy with four trials', () => {
    state.ascension.count = 25
    state.ascension.trials = { fasting: 1, frail: 1, arcane: 1, selfmade: 1 }
    const [a] = G.ascendancyChoices()
    G.chooseAscendancy(a.id)
    for (let i = 0; i < 8; i++) expect(G.takeAscNode()).toBe(true)
    expect(G.takeAscNode()).toBe(false)
    expect(a.nodes.length).toBe(8)
  })
})
