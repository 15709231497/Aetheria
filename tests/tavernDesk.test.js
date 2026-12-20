import { describe, it, expect } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { XP_TABLE } from '../src/game/data/skills.js'
import { EXPEDITIONS } from '../src/game/data/tavern.js'
import { ACTIONS } from '../src/game/data/actions.js'

const forest = EXPEDITIONS.find(e => e.id === 'forest')
function hand(uid, spec, lvl = 10) {
  const w = { uid, name: 'Hand' + uid, avatar: 'hood', spec, rarity: 'common', xp: XP_TABLE[lvl], traits: [], task: null, status: 'idle', injured: 0, exp: null, made: 0, vet: 0 }
  state.tavern.workers.push(w)
  return w
}
function hero() {
  newHero()
  state.gold = 1e7
  state.tavern.level = 3
}

describe('putting the idle staff to work', () => {
  it('gives each idle hand the highest task they know', () => {
    hero()
    const w = hand(1, 'miner', 20)
    const best = ACTIONS.mining.filter(a => a.lvl <= 20 && !a.festival).reduce((b, a) => (a.lvl > b.lvl ? a : b))
    expect(G.assignIdle()).toBe(1)
    expect(w.task.action).toBe(best.id)
    // Someone already at work is left alone
    expect(G.assignIdle()).toBe(0)
  })

  it('skips tasks without materials, and hands away or hurt', () => {
    hero()
    const smith = hand(1, 'smith', 99)
    expect(G.assignIdle()).toBe(0)
    expect(smith.task).toBe(null)
    const away = hand(2, 'miner'); away.exp = { trip: 1 }
    const hurt = hand(3, 'miner'); hurt.injured = 60
    expect(G.assignIdle()).toBe(0)
  })

  it('moves a hand stuck without materials to a task they can do', () => {
    hero()
    const smith = hand(1, 'smith', 99)
    smith.task = { action: ACTIONS.smithing.at(-1).id, progress: 0 }
    smith.status = 'nomat'
    const bar = ACTIONS.smithing.find(a => a.lvl === 1 && !a.festival)
    for (const [k, q] of Object.entries(bar.in)) G.addItem(k, q * 10)
    expect(G.assignIdle()).toBe(1)
    expect(smith.status).toBe('working')
  })
})

describe('expedition planning', () => {
  it('picks the strongest free crew up to the crew size', () => {
    hero()
    hand(1, 'adventurer', 5); hand(2, 'adventurer', 40); hand(3, 'adventurer', 20); hand(4, 'adventurer', 30)
    const crew = G.bestCrew(forest)
    expect(crew).toHaveLength(G.crewSize())
    expect(crew[0].uid).toBe(2)
    state.tavern.workers[1].injured = 100
    expect(G.bestCrew(forest).some(r => r.uid === 2)).toBe(false)
  })

  it('remembers the last trip sent', () => {
    hero()
    hand(1, 'adventurer')
    G.sendExpedition([{ k: 'w', uid: 1 }], 'forest', 2)
    expect(state.tavern.lastTrip).toEqual({ exp: 'forest', durIdx: 2, crew: [{ k: 'w', uid: 1 }] })
  })
})

describe('tavern orders', () => {
  it('hands in every ready order at once', () => {
    hero()
    G.ensureOrders()
    const [a, b] = state.tavern.orders
    for (const o of [a, b]) for (const p of o.items) G.addItem(p.item, p.qty)
    const gold = a.gold + b.gold
    const r = G.deliverReady()
    expect(r).toEqual({ n: 2, gold })
    expect(a.done && b.done).toBe(true)
    expect(G.deliverReady().n).toBe(0)
  })
})
