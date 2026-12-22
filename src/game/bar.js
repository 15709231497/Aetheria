/* =========================================================
   BAR — patrons and special guests at the tavern, and the hero's own brews.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { ITEMS, BREWS } from './data/items.js'
import { ACTIONS } from './data/actions.js'
import { DRINKS, DRINK_DURATION } from './data/tavern.js'
import { rollName } from './data/journal.js'
import { dayKey, seeded } from './systems.js'
import {
  PATRON_STAY, maxPatrons, patronEvery, PAY_MULT, repMult, GUEST_CHANCE, GUESTS, GUEST_MAP, MOODS, MORE_CHANCE, ROW_TIME, ROW_PAY, ROW_MAX, DISH_PAY,
  NIGHT_FROM, NIGHT_CHANCE, NIGHTS, BAR_UPS, BAR_UP_COST, patronParts,
} from './data/bar.js'

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

// up: improvements bought · row, rowAt: patrons served one after another · dish: today's dish
export const barState = () => ({ up: {}, row: 0, rowAt: 0, dish: null })

export const bar = {
  barInfo() { return (this.s.tavern.bar ||= barState()) },
  barUp(id) { return this.s.tavern.bar?.up?.[id] || 0 },
  barUpCost(id) { return BAR_UP_COST[this.barUp(id)] ?? null },
  upgradeBar(id) {
    const cost = this.barUpCost(id), t = this.s.tavern
    if (!BAR_UPS[id] || cost === null || t.tokens < cost) return false
    t.tokens -= cost
    this.barInfo().up[id] = this.barUp(id) + 1
    return true
  },
  barSeats() { return maxPatrons(this.s.tavern.level) + this.barUp('tables') * BAR_UPS.tables.each },
  barEvery(now = Date.now()) { return patronEvery(this.s.tavern.level) / (1 + this.barUp('stage') * BAR_UPS.stage.each) / (this.barNight(now)?.every || 1) },
  drinkTime() { return Math.round(DRINK_DURATION * (1 + this.barUp('cellar') * BAR_UPS.cellar.each)) },
  drinkOpen(d) { return !d.cellar || this.barUp('cellar') >= d.cellar },

  /* ---------- what is on ---------- */
  // Tonight's event, whether or not it has begun (null most evenings off)
  nightOf(now = Date.now()) {
    const rng = seeded(`${this.s.created || ''}|night|${dayKey(new Date(now))}`)
    if (rng() >= NIGHT_CHANCE) return null
    const ids = Object.keys(NIGHTS)
    return ids[Math.floor(rng() * ids.length)]
  },
  // The event going on right now
  barNight(now = Date.now()) {
    if (new Date(now).getHours() < NIGHT_FROM) return null
    const id = this.nightOf(now)
    return id ? { id, ...NIGHTS[id] } : null
  },
  // The dish of the day, one of those the hero can make
  dishOfDay(now = Date.now()) {
    const b = this.barInfo(), day = dayKey(new Date(now))
    if (b.dish?.day !== day) {
      const lvl = this.level('cooking')
      const able = this.barMenu().filter(id => ACTIONS.cooking.find(a => a.out[id])?.lvl <= lvl)
      // Among the better half of what they know
      const list = able.slice(Math.floor(able.length / 2))
      if (!list.length) return null
      b.dish = { day, item: list[Math.floor(seeded(`${this.s.created || ''}|dish|${day}`)() * list.length)] }
    }
    return b.dish.item
  },
  // Patrons already served in this run, 0 once it has gone cold
  barRow(now = Date.now()) { const b = this.s.tavern.bar; return b && now - b.rowAt < ROW_TIME ? b.row : 0 },

  // What patrons may ask for: cooked food and brews the hero can already make (or nearly)
  barMenu() {
    const lvl = this.level('cooking')
    return (ACTIONS.cooking || []).filter(a => a.lvl <= lvl + 5).map(a => Object.keys(a.out)[0]).filter(id => ITEMS[id] && ITEMS[id].type !== 'junk' && !ITEMS[id].festival)
  },
  // Patrons come and go with the clock, so the bar fills up while the hero is away too
  ensurePatrons(now = Date.now()) {
    const t = this.s.tavern
    if (!Array.isArray(t.patrons)) t.patrons = []
    if (!t.rep) t.rep = 0
    // Only touch the state when something changed: the screens call this while rendering
    if (t.patrons.some(p => p.until <= now)) t.patrons = t.patrons.filter(p => p.until > now)
    const every = this.barEvery(now), max = this.barSeats()
    if (!t.patronAt) t.patronAt = now - every
    if (now - t.patronAt > every * max) t.patronAt = now - every * max
    while (t.patronAt + every <= now) {
      t.patronAt += every
      if (t.patrons.length < max) {
        const p = this.makePatron(t.patronAt)
        if (p && p.until > now) t.patrons.push(p)
      }
    }
    return t.patrons
  },
  makePatron(at = Date.now()) {
    const menu = this.barMenu()
    if (!menu.length) return null
    const level = this.s.tavern.level
    // During a festival its own guests drop in, and guests come twice as often
    const fest = this.activeFestival()?.id
    const pool = GUESTS.filter(x => !x.festival || x.festival === fest)
    const guest = Math.random() < GUEST_CHANCE * (fest ? 2 : 1) * (this.barNight(at)?.guests || 1) ? pool[Math.floor(Math.random() * pool.length)] : null
    let r = Math.random() * Object.values(MOODS).reduce((s, m) => s + m.weight, 0)
    const moodId = guest ? null : Object.keys(MOODS).find(k => (r -= MOODS[k].weight) < 0) || 'patient'
    const mood = MOODS[moodId] || {}
    const brews = menu.filter(id => ITEMS[id].type === 'drink')
    const able = mood.drinks && brews.length ? brews : mood.best ? menu.slice(Math.floor(menu.length * 0.6)) : menu
    const parts = []
    const ask = list => {
      const left = list.filter(id => !parts.some(p => p.item === id))
      if (left.length) parts.push({ item: left[Math.floor(Math.random() * left.length)], qty: Math.round(rand(2, 3 + level) * (guest ? 2 : 1) * (mood.qty || 1)) })
    }
    ask(able)
    if (level > 1) for (const c of MORE_CHANCE) { if (Math.random() >= c) break; ask(menu) }
    const [{ item, qty }, ...more] = parts
    return {
      id: `${at}-${Math.floor(Math.random() * 1e6)}`, at, until: at + PATRON_STAY * (mood.stay || 1), mood: moodId,
      name: guest ? null : rollName(Math.random, Math.random() < 0.5 ? 'he' : 'she'), guest: guest?.id || null,
      item, qty, more, tip: rand(10, 30) / 100 + (mood.tip || 0),
    }
  },
  // How long they have left, 1 just in and 0 leaving
  patience(p, now = Date.now()) { return Math.max(0, Math.min(1, (p.until - now) / Math.max(1, p.until - p.at))) },
  patronPay(p, now = Date.now()) {
    const dish = this.s.tavern.bar?.dish, today = dish?.day === dayKey(new Date(now)) ? dish.item : null
    const night = this.barNight(now)
    const worth = patronParts(p).reduce((s, x) => s + ITEMS[x.item].value * x.qty * (x.item === today ? DISH_PAY : 1), 0)
    const base = worth * PAY_MULT * repMult(this.s.tavern.rep || 0) * (p.guest ? 1.5 : 1) * (MOODS[p.mood]?.pay || 1)
      * (1 + this.barUp('kitchen') * BAR_UPS.kitchen.each) * (night?.pay || 1) * (1 + Math.min(ROW_MAX, this.barRow(now)) * ROW_PAY)
    return Math.max(5, Math.round(base * (1 + p.tip * (night?.tip || 1) * (1 + this.patience(p, now)))))
  },
  canServe(p) { return patronParts(p).every(x => this.qty(x.item) >= x.qty) },
  serve(id) {
    const t = this.s.tavern
    const i = t.patrons.findIndex(p => p.id === id)
    const p = t.patrons[i]
    const now = Date.now()
    // One who has just left cannot be served, even from a screen not yet updated
    if (!p || p.until <= now || !this.canServe(p)) return null
    const b = this.barInfo()
    for (const x of patronParts(p)) this.removeItem(x.item, x.qty)
    const gold = this.addGold(this.patronPay(p, now))
    b.row = this.barRow(now) + 1
    b.rowAt = now
    t.patrons.splice(i, 1)
    t.rep = (t.rep || 0) + (p.guest ? 4 : MOODS[p.mood]?.rep || 1) * (this.barNight(now)?.rep || 1)
    this.s.stats.patrons = (this.s.stats.patrons || 0) + 1
    const reward = p.guest ? GUEST_MAP[p.guest].reward : null
    if (reward) {
      this.s.stats.guests = (this.s.stats.guests || 0) + 1
      Object.entries(reward).forEach(([k, n]) => this.addItem(k, n))
      if (GUEST_MAP[p.guest].festTokens) this.addFestivalTokens(GUEST_MAP[p.guest].festTokens)
      this.log(GUEST_MAP[p.guest].icon, 'log.guest', { guest: '@guest:' + p.guest })
    }
    return { gold, reward }
  },
  // Bar staff serve whoever they can by themselves
  serveAll() {
    let n = 0, gold = 0
    for (const p of [...this.ensurePatrons()]) { const r = this.serve(p.id); if (r) { n++; gold += r.gold } }
    return { n, gold }
  },
  patronsReady() { return (this.s.tavern.patrons || []).filter(p => p.until > Date.now() && this.canServe(p)).length },

  /* ---------- the hero's own brews ---------- */
  brewFor(drinkId) { return BREWS.find(b => b.drink === drinkId) || null },
  drinkOwn(drinkId) {
    const b = this.brewFor(drinkId)
    if (!b || this.qty(b.id) <= 0 || !DRINKS.some(d => d.id === drinkId)) return false
    this.removeItem(b.id, 1)
    this.s.tavern.drink = { id: drinkId, t: this.drinkTime() }
    return true
  },
}
