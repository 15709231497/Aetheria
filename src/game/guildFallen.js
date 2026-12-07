/* =========================================================
   THE FALLEN LEADER — what becomes of a guild's leader once the hero takes their seat.
   Every leader has a nature (data/guilds.js); beaten, they choose their way by it, with some chance:
   stay on as a master (and can be taken on in the hall), retire for good, come back to win the seat
   back, lead the way in another guild, or sell their sword and wait in the tavern.
   Word about where they went reaches the hero now and then.
   Kept in `s.guilds.fallen`, through rebirth. Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { natureOf, FATE_ODDS, FALLEN_RETURN, FALLEN_RENOWN, FALLEN_RUMOUR, FALLEN_MERC, seeded } from './data/guilds.js'
import { MERC_ROLES } from './data/company.js'

const DAY = 86400e3

export const guildFallen = {
  leaderNature(g) { return natureOf(g) },
  fallenOf(id) { return this.s.guilds?.fallen?.[id] || null },
  fallenList() { return Object.entries(this.s.guilds?.fallen || {}).map(([gid, f]) => ({ gid, ...f })) },
  // Called when the hero wins the seat: the old leader picks their way
  leaderFalls(g, rng = Math.random) {
    const s = this.s.guilds
    if (!g || s.fallen?.[g.id]) return s.fallen?.[g.id] || null
    const nature = natureOf(g), odds = FATE_ODDS[nature]
    let r = rng(), fate = 'stay'
    for (const [f, p] of Object.entries(odds)) { if (r < p) { fate = f; break } r -= p }
    const f = { name: g.leader, role: g.leaderRole, nature, fate, at: Date.now(), color: g.color }
    if (fate === 'rival') f.returnAt = Date.now() + (FALLEN_RETURN[0] + rng() * (FALLEN_RETURN[1] - FALLEN_RETURN[0])) * DAY
    if (fate === 'defect') {
      const others = this.guildList().filter(x => x.id !== g.id)
      f.joined = others[Math.floor(rng() * others.length)]?.id || null
    }
    s.fallen = { ...(s.fallen || {}), [g.id]: f }
    this.log('crowned-skull', `log.fallen.${fate}`, { name: f.name, guild: '@guild:' + g.id, other: f.joined ? '@guild:' + f.joined : '' })
    this.emit('leaderFell', { guild: g, fallen: f })
    return f
  },
  // Members of a guild as the fallen leaders' ways leave them: gone, or a master in another guild
  fallenAdjust(g, list) {
    const mine = this.fallenOf(g.id)
    if (mine && mine.fate !== 'stay') list = list.filter(m => m.name !== mine.name)
    else if (mine) list.forEach(m => { if (m.name === mine.name) m.former = true })
    for (const f of this.fallenList()) {
      if (f.fate === 'defect' && f.joined === g.id && !list.some(m => m.name === f.name)) {
        list.push({ name: f.name, role: f.role, rank: 5, level: Math.min(99, 20 + g.tier * 15 + 5), contrib: 2500, former: true, from: f.gid })
      }
    }
    return list
  },
  // The renown a guild gains from a fallen leader who joined it
  fallenRenown(g) { return this.fallenList().some(f => f.fate === 'defect' && f.joined === g.id) ? FALLEN_RENOWN : 0 },
  // A fallen leader who stayed can be taken on in the hall
  fallenRecruit(g) {
    const f = this.fallenOf(g?.id)
    return f?.fate === 'stay' ? { name: f.name, role: f.role, level: 60, former: true } : null
  },
  // A spiteful leader, back for the seat once their time comes (see ensureRival)
  fallenRivalDue(g, now = Date.now()) {
    const f = this.fallenOf(g?.id)
    return f?.fate === 'rival' && !f.returned && now >= (f.returnAt || 0) ? f : null
  },
  fallenRivalDone(g, won) {
    const f = this.fallenOf(g?.id)
    if (!f || f.fate !== 'rival') return
    f.returned = true
    // Beaten twice, they leave for good; winning, they walk away content
    f.fate = 'retire'
    this.log('crowned-skull', won ? 'log.fallen.beatenTwice' : 'log.fallen.walksAway', { name: f.name })
  },

  /* ---------------- the enigmatic stranger in the tavern ---------------- */
  // Fallen leaders who turned mercenary and wait to be hired
  strangersWaiting() { return this.fallenList().filter(f => f.fate === 'mercenary' && !f.hired && !this.companyMember('fallen:' + f.gid)) },
  strangerCost() { return this.mercHireCost() * 2 },
  hireStranger(gid) {
    const f = this.fallenOf(gid), c = this.s.company
    if (!f || f.fate !== 'mercenary' || this.companyMember('fallen:' + gid)) return null
    const cost = this.strangerCost()
    if (this.s.gold < cost) { this.toast('two-coins', 'company.noGold', { n: cost }, 'warn'); return null }
    this.s.gold -= cost
    const role = FALLEN_MERC[f.role] || 'squire'
    const mem = { id: 'fallen:' + gid, role: MERC_ROLES[role] ? role : 'squire', name: f.name, fallen: gid, lvl: 20, xp: 0, hurtUntil: 0 }
    c.members.push(mem)
    if (c.party.length < this.partySlots()) c.party.push(mem.id)
    f.hired = true
    this.emit('hired', mem)
    return mem
  },

  /* ---------------- word of them ---------------- */
  // Once a day, maybe, a rumour about where a fallen leader went
  fallenRumours(now = Date.now()) {
    const s = this.s.guilds, day = Math.floor(now / DAY)
    if (!s?.fallen || s.rumourDay === day) return
    s.rumourDay = day
    const list = this.fallenList().filter(f => f.fate !== 'stay' && !(f.fate === 'mercenary' && f.hired))
    if (!list.length) return
    const rng = seeded(day * 31 + list.length)
    if (rng() >= FALLEN_RUMOUR) return
    const f = list[Math.floor(rng() * list.length)]
    const kind = f.fate === 'rival' && !f.returned ? 'rival' : f.fate
    this.log('scroll-unfurled', `log.rumour.${kind}`, { name: f.name, guild: '@guild:' + f.gid, other: f.joined ? '@guild:' + f.joined : '' })
  },
}
