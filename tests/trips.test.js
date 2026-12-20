import { describe, it, expect, vi, afterEach } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { XP_TABLE } from '../src/game/data/skills.js'
import { ITEMS } from '../src/game/data/items.js'
import { EXPEDITIONS } from '../src/game/data/tavern.js'
import { GOALS, CONDITIONS, ASKS, BOARD_OFFERS, BOARD_HOURS, GRAND_STAGES, GRAND_PRIZE, KNOWN_MAX, knownLevel, SKY_CONDITION } from '../src/game/data/trips.js'
import { WEATHER_MAP } from '../src/game/data/weather.js'
import { te } from '../src/i18n/index.js'

const NOON = new Date(2027, 1, 10, 13).getTime()
const W = uid => ({ k: 'w', uid })
function hero(lvl = 60, n = 2) {
  newHero()
  state.gold = 1e6
  state.tavern.level = 3
  for (let uid = 1; uid <= n; uid++) state.tavern.workers.push({ uid, name: 'Hand' + uid, avatar: 'hood', spec: 'adventurer', rarity: 'common', xp: XP_TABLE[lvl], traits: [], task: null, status: 'idle', injured: 0, exp: null, made: 0, vet: 0 })
  state.tavern.offers = null
  state.tavern.grand = null
}
afterEach(() => vi.restoreAllMocks())

describe('expedition board', () => {
  it('only names things that exist, with their texts', () => {
    for (const e of EXPEDITIONS) {
      for (const l of e.loot) expect(ITEMS[l.item], `${e.id}: ${l.item}`).toBeTruthy()
      expect(te(`expeditions.${e.id}`)).toBe(true)
      if (!e.map) expect(te(`tavern.trip.places.${e.id}`)).toBe(true)
    }
    for (const g of Object.keys(GOALS)) expect(te(`tavern.trip.goals.${g}`)).toBe(true)
    for (const c of Object.keys(CONDITIONS)) expect(te(`tavern.trip.conds.${c}`)).toBe(true)
    for (const a of Object.keys(ASKS)) for (const k of ['name', 'text', 'a', 'b']) expect(te(`tavern.trip.ask.${a}.${k}`)).toBe(true)
    for (const [w, c] of Object.entries(SKY_CONDITION)) { expect(WEATHER_MAP[w]).toBeTruthy(); expect(CONDITIONS[c]).toBeTruthy() }
  })

  it('stays the same for its hours, then changes, and an offer is taken once', () => {
    hero()
    const list = G.ensureTripBoard(NOON)
    expect(list.length).toBeGreaterThanOrEqual(BOARD_OFFERS)
    const ids = list.map(o => o.id)
    expect(G.ensureTripBoard(NOON + 1000).map(o => o.id)).toEqual(ids)
    const trip = G.sendOffer([W(1)], ids[0], NOON)
    expect(trip.offer.goal).toBeTruthy()
    expect(G.ensureTripBoard(NOON + 2000).map(o => o.id)).toEqual(ids.slice(1))
    expect(G.sendOffer([W(2)], ids[0], NOON)).toBe(false)
    expect(state.tavern.lastTrip).toBeFalsy()
    expect(G.ensureTripBoard(NOON + BOARD_HOURS * 3600e3).some(o => ids.includes(o.id))).toBe(false)
  })

  it('works with no one hired yet', () => {
    hero(1, 0)
    expect(G.ensureTripBoard(NOON).length).toBeGreaterThanOrEqual(BOARD_OFFERS)
    expect(G.sendOffer([], state.tavern.offers.list[0].id, NOON)).toBe(false)
  })

  it('pays an offer more than the same place on an ordinary day', () => {
    hero()
    const plain = G.tripEx('forest'), o = { kind: 'rare', goal: 'escort', conds: [] }
    expect(G.tripGold([W(1)], G.tripEx('forest', o), 1)).toBe(Math.round(G.tripGold([W(1)], plain, 1) * 2.5 * 1.8))
    expect(plain.loot).toBe(EXPEDITIONS.find(e => e.id === 'forest').loot)
  })
})

describe('the grand expedition', () => {
  it('goes stage by stage, lets a failed one be tried again and pays at the end', () => {
    hero(99)
    G.ensureTripBoard(NOON)
    const first = G.sendOffer([W(1)], 'grand', NOON)
    expect(G.sendOffer([W(2)], 'grand', NOON)).toBe(false)
    vi.spyOn(Math, 'random').mockReturnValue(0.999)
    G.resolveTrip(first, [])
    expect(state.tavern.grand.stage).toBe(0)
    state.tavern.workers[0].injured = 0
    Math.random.mockReturnValue(0)
    for (let i = 0; i < GRAND_STAGES.length; i++) {
      const trip = G.sendOffer([W(1)], 'grand', NOON)
      const rep = G.resolveTrip(trip, [])
      expect(rep.prize.grand || false).toBe(i === GRAND_STAGES.length - 1)
    }
    expect(G.grandOffer()).toBe(null)
    expect(G.qty('gem_chest')).toBeGreaterThanOrEqual(GRAND_PRIZE.items.gem_chest)
    G.ensureTripBoard(NOON + 8 * 86400e3)
    expect(G.grandOffer().stage).toBe(0)
  })
})

describe('on the road', () => {
  it('asks once, takes the answer, and decides alone without one', () => {
    hero()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const trip = G.sendExpedition([W(1)], 'forest', 1)
    const mine = state.tavern.trips[0]
    expect(G.answerTrip(trip.uid, 'a')).toBe(false)
    mine.t = mine.ask.at
    expect(G.tripsAsking()).toBe(1)
    expect(G.answerTrip(trip.uid, 'a')).toBe(true)
    expect(G.answerTrip(trip.uid, 'b')).toBe(false)
    expect(G.resolveTrip(mine, []).asked).toMatchObject({ pick: 'a', alone: false })
    const t2 = G.sendExpedition([W(1)], 'forest', 1)
    expect(G.resolveTrip(t2, []).asked).toMatchObject({ pick: 'b', alone: true })
  })

  it('learns a place trip by trip', () => {
    hero()
    expect(knownLevel(0)).toBe(1)
    expect(knownLevel(1e9)).toBe(KNOWN_MAX)
    const before = G.expeditionChance([W(1)], G.tripEx('dragons'))
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(G.resolveTrip(G.sendExpedition([W(1)], 'dragons', 3), []).known).toBe(3)
    expect(G.expeditionChance([W(1)], G.tripEx('dragons'))).toBeGreaterThan(before)
  })

  it('brings home a trip and reads reports from before all this', () => {
    hero()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    state.tavern.known = undefined
    const rep = G.resolveTrip({ uid: 9, exp: 'forest', hours: 1, mult: 1, t: 0, total: 3600, crew: [W(1)], repeat: false }, [])
    expect(rep.ok).toBe(true)
    expect(rep.asked).toBe(null)
  })
})
