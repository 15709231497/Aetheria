import { describe, it, expect, vi, afterEach } from 'vitest'
import { G, state, newHero, setLevel, run } from './helpers.js'
import { writeBackup } from '../src/game/backup.js'
import { BOND_TIME } from '../src/game/data/companions.js'
import { STATUSES } from '../src/game/data/fighting.js'
import { MECHANICS, WEEKLY_BOSSES } from '../src/game/data/weekly.js'
import { SUNFISH } from '../src/game/data/festivalActs.js'
import { ACTIONS } from '../src/game/data/actions.js'

// Bugs found by a player's audit of beta 16 (issue #6)
afterEach(() => vi.useRealTimers())

describe('player audit of beta 16', () => {
  it('does not claim a backup the browser could not keep', async () => {
    expect(await writeBackup(0, '{}', {})).toBe(false)
  })

  it('moves on to other food when the chosen one runs out, and leaves a cleared choice alone', () => {
    newHero()
    state.inventory = { shrimp: 1, trout: 3 }
    state.food = 'shrimp'
    state.autoEatPct = 50
    state.hp = Math.floor(G.maxHp() / 2)
    G.autoEat()
    expect(state.food).toBe('trout')
    state.hp = 1
    G.autoEat()
    expect(G.qty('trout')).toBeLessThan(3)
    state.food = null
    state.hp = 1
    G.autoEat()
    expect(state.hp).toBe(1)
  })

  it('keeps the pet bonding through time away with nothing else going on', () => {
    newHero()
    state.activity = null
    state.hp = G.maxHp()
    vi.spyOn(G, 'hasPet').mockReturnValue(true)
    vi.spyOn(G, 'isFed').mockReturnValue(true)
    state.companions.active = 'rock_golem'
    const bond = vi.spyOn(G, 'addBond').mockImplementation(() => {})
    const sim = G.simStart ? G.simStart(BOND_TIME * 3 + 5) : null
    if (sim) { G.simStep(sim, Infinity); G.simFinish(sim) } else G.simulate(BOND_TIME * 3 + 5)
    expect(bond).toHaveBeenCalledTimes(3)
  })

  it('books bleeding on the roaming beast like any other damage', () => {
    newHero()
    G.ensureSlayer(); G.ensureHunt()
    const b = G.ensureBeast()
    const act = { type: 'combat', kind: 'beast', target: b.id, mHp: b.hp, fx: { monster: { bleed: { t: 5, n: 1, power: 100, tick: 0.5 } }, player: {} }, runKills: 0 }
    expect(STATUSES.bleed.dot).toBeGreaterThan(0)
    const before = b.hp
    state.activity = act
    G.tickStatuses(state.activity, 1)
    expect(state.activity.mHp).toBeLessThan(before)
    expect(G.ensureBeast().hp).toBe(state.activity.mHp)
  })

  it('counts the blow that slays the reflecting boss as a win', () => {
    newHero()
    G.ensureWeekly()
    const boss = WEEKLY_BOSSES.find(x => x.mechanic === 'reflect')
    state.weekly.boss = boss.id
    state.weekly.cl = 60; state.weekly.max = 1000; state.weekly.hp = 20
    state.hp = 1
    state.food = null
    const act = { t: 0, dealt: 0, recent: 0, mHp: 0 }
    expect(MECHANICS.reflect.share).toBeGreaterThan(0)
    expect(G.weeklyDealt(act, 20)).toBe(false)
    expect(state.hp).toBe(1)
    // And one left at no health by an older version can still be beaten
    state.weekly.hp = 0
    G.beginWeeklyAttempt(act)
    expect(act.mHp).toBe(1)
  })

  it('ends festival work with its festival', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 1, 10, 12)); newHero()
    const a = ACTIONS.fishing.find(x => x.festival)
    expect(a && SUNFISH).toBeTruthy()
    state.gold = 1e6
    const w = { uid: 1, name: 'Lys', spec: 'fisher', rarity: 'common', xp: 2e6, traits: [], task: null, status: 'idle', injured: 0, exp: null }
    state.tavern.workers = [w]
    expect(G.assign(1, a.id)).toBe(false)
    state.tavern.workers[0].task = { action: a.id, progress: 0 }
    G.updateWorkers(1)
    expect(state.tavern.workers[0].task).toBe(null)
    // A fight with the wraith ends at its next respawn
    state.activity = { type: 'combat', kind: 'festival', target: 'frost_wraith', respawn: 1, runKills: 0, fx: null, cd: {}, hb: {} }
    run(0.5)
    expect(state.activity).toBe(null)
  })

  it('remembers the best festival place without opening the ranking', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 6, 1, 12)); newHero(); setLevel('attack', 50)
    state.stats.festBestPlace = 0
    G.addFestivalPoints(1e7)
    expect(state.stats.festBestPlace).toBe(1)
  })
})
