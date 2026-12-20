/* =========================================================
   ORDERS — the tavern's order desk: what comes in, from whom, and handing it in.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { ITEMS } from './data/items.js'
import { outputsOf } from './data/actions.js'
import { AREAS, monsterLevel } from './data/combat.js'
import { dayKey, seeded } from './systems.js'
import {
  ORDER_SLOTS, ORDERS_A_DAY, ORDER_EVERY, ORDER_KINDS, ORDER_LOAD, ORDER_VALUE, ORDER_XP, orderBudget, HUNT_KILLS, LUXURY_CLIENT, ORDER_SKILLS,
  CLIENTS, clientFor, clientLevel, clientNeeds, CLIENT_MAX, CLIENT_PAY, CLIENT_GIFTS, STREAK_ORDERS, STREAK_PAY, STREAK_MAX, orderParts,
} from './data/orders.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const HOUR = 3600e3
// day: the day being counted · came: orders arrived today · done: handed in today · nextAt: when the next one
// comes (0 with no free place) · streak: days in a row · trust: what each client remembers · made: ever made
export const orderDesk = () => ({ day: '', came: 0, done: 0, nextAt: 0, streak: 0, trust: {}, made: 0 })

export const orders = {
  desk() {
    const tv = this.s.tavern
    if (!tv.desk?.trust) tv.desk = { ...orderDesk(), ...(tv.desk || {}), trust: {} }
    return tv.desk
  },
  /* ---------- clients ---------- */
  clientLvl(id) { return clientLevel(this.desk().trust[id] || 0) },
  // How far along the way to the next level, 0 to 1
  clientProgress(id) {
    const tr = this.desk().trust[id] || 0, l = clientLevel(tr)
    return l >= CLIENT_MAX ? 1 : (tr - clientNeeds(l)) / (clientNeeds(l + 1) - clientNeeds(l))
  },
  clientBonus(id) { return (this.clientLvl(id) - 1) * CLIENT_PAY },
  orderStreak() { return this.desk().streak * STREAK_PAY },

  /* ---------- what comes in ---------- */
  ensureOrders(now = Date.now()) {
    const tv = this.s.tavern, d = this.desk()
    // Orders from older versions: one good each, from whoever usually asks for it
    if (tv.orders.some(o => !o.id)) {
      tv.orders = tv.orders.filter(o => o.id || (!o.done && ITEMS[o.item])).map(o => (o.id ? o : {
        ...o, id: `o${++d.made}`, kind: 'normal', client: clientFor(o.skill), at: now, until: now + ORDER_KINDS.normal.hours * HOUR,
        items: [{ item: o.item, qty: o.qty, given: 0 }], xps: { [o.skill]: o.xp || 0 },
      }))
    }
    if (tv.orders.some(o => !o.done && o.until <= now)) tv.orders = tv.orders.filter(o => o.done || o.until > now)
    const day = dayKey(new Date(now))
    const waiting = () => tv.orders.filter(o => !o.done).length
    if (d.day !== day) {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      d.streak = d.day === dayKey(y) && d.done >= STREAK_ORDERS ? Math.min(STREAK_MAX, d.streak + 1) : 0
      Object.assign(d, { day, came: 0, done: 0, nextAt: 0 })
      tv.orders = tv.orders.filter(o => !o.done)
      // A new day opens with the desk full
      while (waiting() < ORDER_SLOTS) { tv.orders.push(this.makeOrder(now)); d.came++ }
      return tv.orders
    }
    if (waiting() >= ORDER_SLOTS || d.came >= ORDERS_A_DAY) { if (d.nextAt) d.nextAt = 0; return tv.orders }
    if (!d.nextAt) d.nextAt = now + ORDER_EVERY
    while (d.nextAt <= now && waiting() < ORDER_SLOTS && d.came < ORDERS_A_DAY) {
      const o = this.makeOrder(d.nextAt)
      d.came++
      d.nextAt += ORDER_EVERY
      if (o.until <= now) continue
      tv.orders.push(o)
      // The newcomer takes the place of one already handed in
      const old = tv.orders.findIndex(x => x.done)
      if (old >= 0 && tv.orders.length > ORDER_SLOTS) tv.orders.splice(old, 1)
    }
    return tv.orders
  },
  // Goods the hero can make, with the work each takes
  orderGoods(taken) {
    return ORDER_SKILLS.flatMap(sk => outputsOf(sk)
      .filter(o => this.level(sk) >= o.lvl && ['resource', 'food', 'potion', 'rune'].includes(ITEMS[o.item].type) && !ITEMS[o.item].festival && !taken.has(o.item))
      .map(o => ({ ...o, skill: sk })))
  },
  // Common spoils of the creatures the hero can face
  huntGoods(taken) {
    const cl = this.combatLevel(), out = []
    for (const area of AREAS) {
      if (!this.areaUnlocked(area)) continue
      for (const m of area.monsters) {
        const lvl = monsterLevel(m)
        if (lvl > cl + 10 || (m.slayer && this.level('slayer') < m.slayer)) continue
        for (const l of m.drops) if (l.chance >= 0.3 && ITEMS[l.item]?.type === 'resource' && !taken.has(l.item)) out.push({ item: l.item, monster: m.id, lvl, hp: m.hp, each: l.chance * (l.qty[0] + l.qty[1]) / 2 })
      }
    }
    return out
  },
  makeOrder(at = Date.now()) {
    const tv = this.s.tavern, d = this.desk(), n = ++d.made
    // The same order comes whatever the player does to see another: it is drawn from the hero and its number
    const rng = seeded(`${this.s.created || ''}|order|${n}`)
    const from = list => list[Math.floor(rng() * list.length)]
    const taken = new Set(tv.orders.filter(o => !o.done).flatMap(o => orderParts(o).map(p => p.item)))
    const goods = this.orderGoods(taken)
    const hunts = this.huntGoods(taken)
    const close = goods.filter(g => g.lvl >= 15 && this.clientLvl(clientFor(g.skill)) >= LUXURY_CLIENT)
    const open = { hunt: hunts.length > 0, luxury: close.length > 0, combo: goods.length > 3 }
    const kinds = Object.keys(ORDER_KINDS).filter(k => open[k] !== false)
    let r = rng() * kinds.reduce((s, k) => s + ORDER_KINDS[k].weight, 0)
    const kind = kinds.find(k => (r -= ORDER_KINDS[k].weight) < 0) || 'normal'
    const def = ORDER_KINDS[kind]
    const order = { id: `o${n}`, kind, client: 'merchant', at, until: at + def.hours * HOUR, items: [], gold: 0, tokens: 0, xps: {}, reward: null, done: false }
    let worth = 0, top = 1
    if (kind === 'hunt') {
      const h = from(hunts)
      const qty = clamp(Math.round(HUNT_KILLS * h.each), 3, 80)
      order.client = 'captain'
      order.monster = h.monster
      order.items.push({ item: h.item, qty, given: 0 })
      order.xps.hitpoints = Math.round((qty / h.each) * h.hp * 0.4)
      // Spoils sell for little: the danger is what is paid for
      worth = ITEMS[h.item].value * qty + h.lvl * h.lvl * 1.5
      top = h.lvl
    } else {
      // Fine goods are the dearest the client knows the hero can make
      const pool = kind === 'luxury' ? [...close].sort((a, b) => ITEMS[b.item].value - ITEMS[a.item].value).slice(0, 8) : goods.length ? goods : this.orderGoods(new Set())
      const count = kind === 'combo' ? 2 + Math.floor(rng() * 2) : 1
      const picked = []
      for (let i = 0; i < count; i++) {
        const left = pool.filter(g => !picked.some(p => p.item === g.item))
        // A set is what one client needs: their own trade first
        const own = picked.length ? left.filter(g => clientFor(g.skill) === clientFor(picked[0].skill)) : []
        if (left.length) picked.push(from(own.length ? own : left))
      }
      order.client = clientFor(picked[0].skill)
      for (const g of picked) {
        const most = (orderBudget(this.level(g.skill)) * def.qty) / Math.max(1, ITEMS[g.item].value)
        const load = Math.min(clamp((ORDER_LOAD / g.time) * g.per, 10, 300) * def.qty, most)
        const qty = load < 10 ? Math.max(1, Math.round(load)) : Math.round(load / 5) * 5
        order.items.push({ item: g.item, qty, given: 0 })
        order.xps[g.skill] = (order.xps[g.skill] || 0) + Math.round((g.xp * qty * ORDER_XP) / g.per)
        worth += ITEMS[g.item].value * qty
        top = Math.max(top, g.lvl)
      }
      if (kind === 'luxury') order.reward = rng() < 0.3 ? { treasure_map: 1 } : { gem_chest: 1 }
    }
    order.gold = Math.round(worth * ORDER_VALUE * def.pay + 30 + top * 4)
    order.tokens = 1 + Math.floor(top / 50) + def.tokens
    return order
  },

  /* ---------- handing in ---------- */
  orderById(ref) { return typeof ref === 'number' ? this.s.tavern.orders[ref] : this.s.tavern.orders.find(o => o.id === ref) },
  // Every part is in the bag or already handed in
  orderReady(o) { return !o.done && orderParts(o).every(p => this.qty(p.item) >= p.qty - (p.given || 0)) },
  orderPay(o) { return Math.round(o.gold * (1 + this.clientBonus(o.client) + this.orderStreak())) },
  ordersReady() { return this.s.tavern.orders.filter(o => this.orderReady(o)).length },
  // A big load can be handed in as it is gathered; the pay comes with the last of it
  giveToOrder(ref) {
    const o = this.orderById(ref)
    if (!o || o.done || o.kind !== 'bulk') return 0
    let given = 0
    for (const p of o.items) {
      const n = Math.min(this.qty(p.item), p.qty - p.given)
      if (n <= 0) continue
      this.removeItem(p.item, n)
      p.given += n
      given += n
    }
    if (given && this.orderReady(o)) this.deliverOrder(ref)
    return given
  },
  deliverOrder(ref) {
    const o = this.orderById(ref)
    if (!o || !this.orderReady(o)) return false
    const d = this.desk(), pay = this.orderPay(o)
    const parts = orderParts(o)
    for (const p of parts) if (p.qty > (p.given || 0)) { this.removeItem(p.item, p.qty - (p.given || 0)); if ('given' in p) p.given = p.qty }
    this.addGold(pay)
    this.s.tavern.tokens += o.tokens || 0
    for (const [sk, n] of Object.entries(o.xps || {})) this.addXp(sk, n, false)
    for (const [k, n] of Object.entries(o.reward || {})) this.addItem(k, n)
    o.done = true
    o.paid = pay
    d.done++
    this.s.stats.orders = (this.s.stats.orders || 0) + 1
    this.log('scroll-unfurled', 'log.order', { n: parts[0].qty, item: '@item:' + parts[0].item })
    this.trustClient(o.client, ORDER_KINDS[o.kind]?.trust || 1)
    return true
  },
  trustClient(id, n) {
    if (!CLIENTS[id]) return
    const d = this.desk(), before = this.clientLvl(id)
    d.trust[id] = (d.trust[id] || 0) + n
    for (let l = before + 1; l <= this.clientLvl(id); l++) {
      this.s.tavern.tokens += l
      for (const [k, q] of Object.entries(CLIENT_GIFTS[l] || {})) this.addItem(k, q)
      this.toast(CLIENTS[id].icon, 'tavern.desk.clientUp', { name: '@client:' + id, n: l, tokens: l }, 'rare')
    }
  },
  // Hand in every order whose goods are already in the bag
  deliverReady() {
    let n = 0, gold = 0
    for (const o of [...this.s.tavern.orders]) if (this.deliverOrder(o.id)) { n++; gold += o.paid }
    return { n, gold }
  },
  // Two tokens swap an order nothing was handed in for yet
  rerollOrder(ref) {
    const tv = this.s.tavern, o = this.orderById(ref)
    if (tv.tokens < 2 || !o || o.done || orderParts(o).some(p => p.given)) return false
    tv.tokens -= 2
    tv.orders[tv.orders.indexOf(o)] = this.makeOrder()
    return true
  },
}
