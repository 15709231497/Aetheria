import { describe, it, expect, vi, afterEach } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { ITEMS, BREWS } from '../src/game/data/items.js'
import { DRINKS, EXPEDITIONS } from '../src/game/data/tavern.js'
import { findAction } from '../src/game/data/actions.js'
import { maxPatrons, patronEvery, PATRON_STAY, GUESTS, MOODS, NIGHTS, BAR_UPS, BAR_UP_COST, patronParts } from '../src/game/data/bar.js'

afterEach(() => vi.useRealTimers())

describe('tavern bar', () => {
  it('fills the bar with patrons over time, up to the tavern\'s limit', () => {
    newHero()
    const t0 = 1_800_000_000_000
    state.tavern.patronAt = t0
    expect(G.ensurePatrons(t0)).toHaveLength(0)
    const every = patronEvery(1)
    expect(G.ensurePatrons(t0 + every + 1)).toHaveLength(1)
    // A long absence fills the bar but never past its limit
    expect(G.ensurePatrons(t0 + every * 50).length).toBe(maxPatrons(1))
    // And patrons leave after waiting long enough
    const last = Math.max(...state.tavern.patrons.map(p => p.until))
    expect(G.ensurePatrons(last + 1).filter(p => p.until <= last).length).toBe(0)
    expect(PATRON_STAY).toBeGreaterThan(every)
  })

  it('asks only for food and brews the hero can make', () => {
    newHero()
    const menu = G.barMenu()
    expect(menu.length).toBeGreaterThan(0)
    for (const id of menu) expect(findAction('cooking', id).lvl).toBeLessThanOrEqual(G.level('cooking') + 5)
  })

  it('pays gold for a served patron and builds reputation', () => {
    newHero()
    const p = { id: 'x', at: Date.now(), until: Date.now() + 1e6, name: 'Bel', guest: null, item: 'shrimp', qty: 3, tip: 0.2 }
    state.tavern.patrons = [p]
    state.tavern.patronAt = Date.now()
    state.inventory.shrimp = 2
    expect(G.serve('x')).toBe(null)
    state.inventory.shrimp = 5
    const pay = G.patronPay(p), gold = state.gold
    const r = G.serve('x')
    expect(r.gold).toBeGreaterThan(0)
    expect(state.gold).toBeGreaterThan(gold)
    expect(G.qty('shrimp')).toBe(2)
    expect(state.tavern.rep).toBe(1)
    expect(state.tavern.patrons).toHaveLength(0)
    // Reputation makes the next patron pay more
    state.tavern.rep = 200
    expect(G.patronPay(p)).toBeGreaterThan(pay)
  })

  it('pays special guests with rare goods', () => {
    newHero()
    const g = GUESTS.find(x => x.reward.treasure_map)
    state.tavern.patrons = [{ id: 'g', at: Date.now(), until: Date.now() + 1e6, name: null, guest: g.id, item: 'shrimp', qty: 2, tip: 0.1 }]
    state.tavern.patronAt = Date.now()
    state.inventory.shrimp = 2
    expect(G.serve('g').reward).toEqual(g.reward)
    expect(G.qty('treasure_map')).toBe(1)
    expect(state.tavern.rep).toBeGreaterThan(1)
  })

  it('lets the hero drink their own brews instead of buying', () => {
    newHero()
    BREWS.forEach(b => { expect(DRINKS.some(d => d.id === b.drink)).toBe(true); expect(findAction('cooking', b.id)).toBeTruthy() })
    const b = BREWS[0]
    expect(G.drinkOwn(b.drink)).toBe(false)
    G.addItem(b.id, 1)
    const gold = state.gold
    expect(G.drinkOwn(b.drink)).toBe(true)
    expect(state.tavern.drink.id).toBe(b.drink)
    expect(state.gold).toBe(gold)
    expect(G.qty(b.id)).toBe(0)
  })

  it('spends a treasure map on its expedition', () => {
    newHero()
    expect(ITEMS.treasure_map).toBeTruthy()
    const ex = EXPEDITIONS.find(e => e.map)
    state.tavern.workers = [{ uid: 1, name: 'Ash', spec: 'adventurer', rarity: 'common', level: 1, xp: 0, traits: [], status: 'idle', exp: null, injured: 0 }]
    expect(G.sendExpedition(1, ex.id, 0)).toBe(false)
    G.addItem('treasure_map', 1)
    expect(G.sendExpedition(1, ex.id, 0)).toBeTruthy()
    expect(G.qty('treasure_map')).toBe(0)
    // Maps turn up while thieving from the better-off
    expect(findAction('thieving', 'guard').extra.some(e => e.item === 'treasure_map')).toBe(true)
  })
})

describe('a livelier bar', () => {
  const patron = (x = {}) => ({ id: 'p', at: Date.now(), until: Date.now() + 3600e3, name: 'Bel', guest: null, mood: 'patient', item: 'shrimp', qty: 2, tip: 0.2, ...x })

  it('gives every patron a temper and takes everything they asked for', () => {
    newHero()
    state.tavern.level = 4
    for (let i = 0; i < 200; i++) {
      const p = G.makePatron()
      expect(p.guest ? p.mood === null : !!MOODS[p.mood]).toBe(true)
      expect(new Set(patronParts(p).map(x => x.item)).size).toBe(patronParts(p).length)
      expect(p.qty).toBeGreaterThan(0)
    }
    state.tavern.patrons = [patron({ more: [{ item: 'sardine', qty: 3 }] })]
    state.inventory.shrimp = 2
    expect(G.serve('p')).toBe(null)
    state.inventory.sardine = 3
    expect(G.serve('p')).toBeTruthy()
    expect(G.qty('shrimp') + G.qty('sardine')).toBe(0)
  })

  it('pays more for the dish of the day, for speed and for serving in a row', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 1, 10, 10)); newHero()
    const dish = G.dishOfDay()
    expect(G.dishOfDay()).toBe(dish)
    const p = patron({ qty: 50, item: dish }), now = Date.now()
    const full = G.patronPay(p, now)
    expect(G.patronPay(p, now + 3000e3)).toBeLessThan(full)
    state.tavern.bar.dish = null
    expect(G.patronPay(p, now)).toBeLessThan(full)
    state.tavern.bar.row = 3; state.tavern.bar.rowAt = now
    expect(G.barRow()).toBe(3)
    expect(G.barRow(now + 3600e3)).toBe(0)
  })

  it('has something on some evenings, never in the morning', () => {
    newHero()
    const seen = new Set()
    for (let d = 1; d < 60; d++) {
      expect(G.barNight(new Date(2027, 1, d, 10).getTime())).toBe(null)
      const n = G.barNight(new Date(2027, 1, d, 20).getTime())
      if (n) seen.add(n.id)
    }
    expect([...seen].sort()).toEqual(Object.keys(NIGHTS).sort())
  })

  it('improves with tokens up to its best, and the cellar opens drinks', () => {
    newHero()
    const last = DRINKS.find(d => d.cellar === 5)
    expect(G.upgradeBar('cellar')).toBe(false)
    state.tavern.tokens = 2000
    expect(G.buyDrink(last.id)).toBe(false)
    const seats = G.barSeats(), time = G.drinkTime()
    for (const id of Object.keys(BAR_UPS)) for (let i = 0; i < BAR_UP_COST.length; i++) expect(G.upgradeBar(id)).toBe(true)
    expect(G.upgradeBar('cellar')).toBe(false)
    expect(G.barSeats()).toBe(seats + 5)
    expect(G.drinkTime()).toBeGreaterThan(time)
    expect(G.buyDrink(last.id)).toBe(true)
  })
})
