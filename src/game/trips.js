/* =========================================================
   TRIPS — the board of offers, the week's grand expedition, what crews ask on the road and how well each
   place is known. Sending and resolving a trip is in systems.js.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { EXPEDITIONS } from './data/tavern.js'
import { weatherAt } from './data/weather.js'
import { weekIndex } from './data/weekly.js'
import { seeded } from './systems.js'
import {
  BOARD_HOURS, BOARD_OFFERS, OFFER_KINDS, RARE_OFFER, GOALS, CONDITIONS, SKY_CONDITION, GRAND_STAGES, GRAND_DURATION, GRAND_PRIZE,
  ASK_CHANCE, ASKS, KNOWN_MAX, knownNeeds, knownLevel, knownPoints, KNOWN_CHANCE, KNOWN_LOOT, FX,
} from './data/trips.js'

const HOUR = 3600e3, BLOCK = BOARD_HOURS * HOUR
const add = (to, fx = {}) => { for (const k of FX) to[k] += fx[k] || 0; return to }
const zero = () => Object.fromEntries(FX.map(k => [k, 0]))

export const trips = {
  /* ---------- how well a place is known ---------- */
  placeKnown(id) { return knownLevel(this.s.tavern.known?.[id] || 0) },
  placeProgress(id) {
    const p = this.s.tavern.known?.[id] || 0, l = knownLevel(p)
    return l >= KNOWN_MAX ? 1 : (p - knownNeeds(l)) / (knownNeeds(l + 1) - knownNeeds(l))
  },
  knowPlace(id, hours) {
    const k = (this.s.tavern.known ||= {}), before = this.placeKnown(id)
    k[id] = (k[id] || 0) + knownPoints(hours)
    return this.placeKnown(id) > before ? this.placeKnown(id) : 0
  },
  /* ---------- a place as a crew finds it ---------- */
  // The place with what this trip adds: how well it is known and, for an offer, its goal and conditions
  tripEx(id, offer = null) {
    const base = EXPEDITIONS.find(e => e.id === id)
    if (!base) return null
    const lvl = this.placeKnown(id) - 1
    const fx = add(zero(), { chance: lvl * KNOWN_CHANCE, loot: lvl * KNOWN_LOOT })
    if (!offer) return Object.assign(Object.create(base), { fx, pay: 1 })
    add(fx, GOALS[offer.goal]?.fx)
    for (const c of offer.conds || []) add(fx, CONDITIONS[c]?.fx)
    return Object.assign(Object.create(base), { fx, pay: OFFER_KINDS[offer.kind]?.pay || 1, power: base.power + (offer.kind === 'grand' ? GRAND_STAGES[offer.stage] || 0 : 0) })
  },

  /* ---------- the board ---------- */
  // Places within reach of whoever could go
  placesInReach(over = 15) {
    const top = Math.max(1, ...this.crewChoices().map(r => this.handLevel(r)))
    const all = EXPEDITIONS.filter(e => !e.map)
    const near = all.filter(e => e.power <= top + over)
    return near.length >= 3 ? near : all.slice(0, 3)
  },
  ensureTripBoard(now = Date.now()) {
    const tv = this.s.tavern, block = Math.floor(now / BLOCK)
    if (tv.offers?.block !== block) {
      const rng = seeded(`${this.s.created || ''}|trips|${block}`)
      const from = list => list[Math.floor(rng() * list.length)]
      // The strongest half of what is in reach, so the board grows with the crews
      const reach = this.placesInReach(), pool = reach.slice(Math.max(0, Math.min(reach.length - BOARD_OFFERS - 1, Math.floor(reach.length / 2))))
      const free = Object.keys(CONDITIONS).filter(c => !CONDITIONS[c].sky)
      const end = (block + 1) * BLOCK
      const make = (i, kind, cond, skip = []) => {
        const conds = cond ? [cond] : [from(free)]
        if (!cond && rng() < 0.4) { const c = from(free); if (!conds.includes(c)) conds.push(c) }
        const left = pool.filter(p => !skip.includes(p.id))
        // A rare one waits a couple of hours from when it is first seen
        const until = OFFER_KINDS[kind].hours ? Math.min(end, now + OFFER_KINDS[kind].hours * HOUR) : end
        return { id: `${block}-${i}`, kind, place: from(left.length ? left : pool).id, goal: from(Object.keys(GOALS)), conds, durIdx: Math.floor(rng() * 3), until }
      }
      const list = []
      for (let i = 0; i < BOARD_OFFERS; i++) list.push(make(i, rng() < RARE_OFFER ? 'rare' : 'board', null, list.map(o => o.place)))
      const sky = weatherAt(now), fest = this.activeFestival()
      const from2 = fest && rng() < 0.5 ? 'feast' : sky.night ? 'moon' : SKY_CONDITION[sky.weather.id] || (fest ? 'feast' : null)
      if (from2) list.push(make(BOARD_OFFERS, 'sky', from2, list.map(o => o.place)))
      tv.offers = { block, list }
    }
    if (tv.offers.list.some(o => o.until <= now)) tv.offers.list = tv.offers.list.filter(o => o.until > now)
    const week = weekIndex(new Date(now))
    if (tv.grand?.week !== week) {
      const rng = seeded(`${this.s.created || ''}|grand|${week}`)
      const reach = this.placesInReach(5), pool = reach.slice(-4), free = Object.keys(CONDITIONS).filter(c => !CONDITIONS[c].sky)
      tv.grand = { week, place: pool[Math.floor(rng() * pool.length)].id, conds: GRAND_STAGES.map(() => free[Math.floor(rng() * free.length)]), stage: 0 }
    }
    return tv.offers.list
  },
  // The stage of the grand expedition open now, as an offer (null once the three are done)
  grandOffer() {
    const g = this.s.tavern.grand
    if (!g || g.stage >= GRAND_STAGES.length) return null
    return { id: 'grand', kind: 'grand', place: g.place, goal: null, conds: [g.conds[g.stage]], durIdx: GRAND_DURATION, stage: g.stage, week: g.week }
  },
  grandOut() { const g = this.s.tavern.grand; return (this.s.tavern.trips || []).some(t => t.offer?.kind === 'grand' && t.offer.week === g?.week) },
  offerById(id) { return id === 'grand' ? this.grandOffer() : this.s.tavern.offers?.list.find(o => o.id === id) || null },
  // An offer is taken once; a stage of the grand expedition can be tried again if it goes wrong
  sendOffer(crew, id, now = Date.now()) {
    const tv = this.s.tavern, o = this.offerById(id)
    if (!o || (o.kind === 'grand' ? this.grandOut() : o.until <= now)) return false
    const trip = this.sendExpedition(crew, o.place, o.durIdx, false, { kind: o.kind, goal: o.goal, conds: [...o.conds], stage: o.stage, week: o.week })
    if (trip && o.kind !== 'grand') tv.offers.list = tv.offers.list.filter(x => x.id !== id)
    return trip
  },
  // What an offer adds when it goes well; returns it for the report
  payOffer(offer) {
    const tv = this.s.tavern, g = tv.grand
    const out = { tokens: OFFER_KINDS[offer.kind]?.tokens || 0, items: {} }
    if (offer.kind === 'grand' && g?.week === offer.week && g.stage === offer.stage) {
      g.stage++
      if (g.stage >= GRAND_STAGES.length) { out.tokens += GRAND_PRIZE.tokens; out.items = { ...GRAND_PRIZE.items }; out.grand = true }
    }
    tv.tokens += out.tokens
    for (const [k, n] of Object.entries(out.items)) this.addItem(k, n)
    return out
  },

  /* ---------- word from the road ---------- */
  rollAsk(total) {
    if (Math.random() >= ASK_CHANCE) return null
    const ids = Object.keys(ASKS)
    return { id: ids[Math.floor(Math.random() * ids.length)], at: Math.round(total * (0.4 + Math.random() * 0.3)), pick: null }
  },
  // The crew is waiting to be told what to do
  asking(trip) { return !!trip.ask && ASKS[trip.ask.id] && !trip.ask.pick && trip.t <= trip.ask.at },
  tripsAsking() { return (this.s.tavern.trips || []).filter(t => this.asking(t)).length },
  answerTrip(uid, pick) {
    const trip = this.s.tavern.trips?.find(t => t.uid === uid)
    if (!trip || !this.asking(trip) || !['a', 'b'].includes(pick)) return false
    trip.ask.pick = pick
    return true
  },
}
