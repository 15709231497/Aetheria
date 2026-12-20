import { describe, it, expect } from 'vitest'
import { G, state, newHero, setLevel } from './helpers.js'
import { ITEMS } from '../src/game/data/items.js'
import { ORDER_SLOTS, ORDERS_A_DAY, ORDER_EVERY, ORDER_KINDS, orderBudget, CLIENTS, STREAK_MAX, CLIENT_MAX, clientLevel, clientNeeds } from '../src/game/data/orders.js'

const NOON = new Date(2027, 1, 10, 12).getTime(), DAY = 86400e3
const hero = (lvl = 40) => { newHero(); for (const s of Object.keys(state.skills)) setLevel(s, lvl); state.tavern.orders = []; state.tavern.desk = null }
const give = o => o.items.forEach(p => G.addItem(p.item, p.qty))
const find = kind => { for (let i = 0; i < 500; i++) { const o = G.makeOrder(); if (o.kind === kind) return o } }
const waiting = () => state.tavern.orders.filter(o => !o.done)

describe('the order desk', () => {
  it('opens the day full and lets them in one by one, up to the day\'s number', () => {
    hero()
    G.ensureOrders(NOON)
    expect(waiting()).toHaveLength(ORDER_SLOTS)
    G.ensureOrders(NOON + 1000)
    expect(state.tavern.desk.came).toBe(ORDER_SLOTS)
    state.tavern.orders.forEach(o => { o.until = NOON + 3 * DAY })
    give(state.tavern.orders[0])
    expect(G.deliverOrder(state.tavern.orders[0].id)).toBe(true)
    G.ensureOrders(NOON + 2000)
    expect(waiting()).toHaveLength(ORDER_SLOTS - 1)
    G.ensureOrders(NOON + 2000 + ORDER_EVERY)
    expect(waiting()).toHaveLength(ORDER_SLOTS)
    expect(state.tavern.orders).toHaveLength(ORDER_SLOTS)
    // However many are handed in, the day has its limit
    for (let i = 0; i < 40; i++) { state.tavern.orders.forEach(o => { o.done = true }); G.ensureOrders(NOON + 3000 + i * 1000); state.tavern.desk.nextAt &&= 1 }
    expect(state.tavern.desk.came).toBeLessThanOrEqual(ORDERS_A_DAY)
  })

  it('makes every kind out of goods that exist, with someone to pay for them', () => {
    hero(60)
    for (const c of Object.keys(CLIENTS)) G.desk().trust[c] = clientNeeds(5)
    for (const kind of Object.keys(ORDER_KINDS)) {
      const o = find(kind)
      expect(o, kind).toBeTruthy()
      expect(CLIENTS[o.client]).toBeTruthy()
      expect(o.gold).toBeGreaterThan(0)
      expect(o.items.length).toBeGreaterThanOrEqual(kind === 'combo' ? 2 : 1)
      for (const p of o.items) { expect(ITEMS[p.item]).toBeTruthy(); expect(p.qty).toBeGreaterThan(0) }
    }
  })

  it('works for someone who has just started', () => {
    newHero()
    G.ensureOrders()
    expect(waiting()).toHaveLength(ORDER_SLOTS)
  })

  it('takes a big load by parts and pays once at the end', () => {
    hero()
    const o = find('bulk')
    state.tavern.orders = [o]
    const p = o.items[0], gold = state.gold
    G.addItem(p.item, p.qty - 1)
    expect(G.giveToOrder(o.id)).toBe(p.qty - 1)
    expect(G.qty(p.item)).toBe(0)
    expect(state.gold).toBe(gold)
    state.tavern.tokens = 10
    expect(G.rerollOrder(o.id)).toBe(false)
    G.addItem(p.item, 5)
    expect(G.giveToOrder(o.id)).toBe(1)
    expect(o.done || state.tavern.orders[0].done).toBe(true)
    expect(G.qty(p.item)).toBe(4)
    expect(state.gold).toBeGreaterThan(gold)
  })

  it('asks for few of the dear goods, and always pays more than the shop', () => {
    for (const lvl of [1, 35, 50, 90]) {
      hero(lvl)
      for (let i = 0; i < 300; i++) {
        state.tavern.orders = []
        const o = G.makeOrder()
        const worth = o.items.reduce((n, p) => n + p.qty * ITEMS[p.item].value, 0)
        expect(o.items.every(p => p.qty >= 1)).toBe(true)
        expect(o.gold).toBeGreaterThan(worth)
        if (o.kind !== 'hunt') expect(worth).toBeLessThanOrEqual(orderBudget(lvl) * ORDER_KINDS[o.kind].qty * o.items.length * 1.5)
      }
    }
  })

  it('drops the ones that waited too long', () => {
    hero()
    G.ensureOrders(NOON)
    state.tavern.orders[0].until = NOON + 10
    const id = state.tavern.orders[0].id
    G.ensureOrders(NOON + 20)
    expect(state.tavern.orders.some(o => o.id === id)).toBe(false)
  })

  it('counts a streak of days, and breaks it on a day missed', () => {
    hero()
    G.ensureOrders(NOON)
    for (let d = 1; d <= STREAK_MAX + 2; d++) {
      state.tavern.desk.done = 3
      G.ensureOrders(NOON + d * DAY)
      expect(state.tavern.desk.streak).toBe(Math.min(STREAK_MAX, d))
    }
    const o = state.tavern.orders[0]
    expect(G.orderPay(o)).toBe(Math.round(o.gold * 1.25))
    G.ensureOrders(NOON + (STREAK_MAX + 3) * DAY)
    expect(state.tavern.desk.streak).toBe(0)
  })

  it('grows friendships that raise the pay', () => {
    hero()
    expect(clientLevel(0)).toBe(1)
    expect(clientLevel(1e9)).toBe(CLIENT_MAX)
    const tokens = state.tavern.tokens
    G.trustClient('smith', clientNeeds(5))
    expect(G.clientLvl('smith')).toBe(5)
    expect(G.clientBonus('smith')).toBeCloseTo(0.08)
    expect(state.tavern.tokens).toBe(tokens + 2 + 3 + 4 + 5)
    expect(G.qty('gem_chest')).toBe(1)
  })

  it('keeps the orders of an older save', () => {
    hero()
    state.tavern.orders = [{ item: 'logs', qty: 10, skill: 'woodcutting', gold: 500, tokens: 2, xp: 90, done: false }, { item: 'copper_ore', qty: 10, skill: 'mining', gold: 5, tokens: 2, xp: 9, done: true }]
    G.ensureOrders(NOON)
    const o = state.tavern.orders[0]
    expect(o).toMatchObject({ kind: 'normal', client: 'merchant', gold: 500, xps: { woodcutting: 90 }, items: [{ item: 'logs', qty: 10, given: 0 }] })
    expect(state.tavern.orders).toHaveLength(ORDER_SLOTS)
    give(o)
    expect(G.deliverOrder(o.id)).toBe(true)
  })
})
