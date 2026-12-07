/* =========================================================
   THE GUILD HALL — a guild leader's second home.
   Six rooms to build up, a treasury and a workshop that fill while the hero is away, and members of the
   guild sent out on jobs. Each guild keeps its own hall; it only works while the hero leads that guild
   and sleeps, kept as it is, otherwise. Lives in `s.guilds.halls`, kept through rebirth.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import {
  HALL_MAX, HALL_STORE_HOURS, HALL_ROOMS, ROOM_EFFECT, hallRoomCost, lineOf, workshopItem, WORKSHOP_RATE,
  MEMBER_MAX_LEVEL, JOB_HOURS, MEMBER_SHARE, GREAT_HAUL, memberXpFor, memberYieldMult, MEMBER_TRAITS, TRAIT_IDS, jobYield, RENOWN,
} from './data/guildHall.js'
import { guildRoster, hashStr } from './data/guilds.js'

const HOUR = 3600e3
const DAY = 86400e3
const freshHall = (now = Date.now()) => ({ rooms: {}, members: [], treasuryAt: now, workshopAt: now })

export const guildHall = {
  /* ---------------- the hall ---------------- */
  // The hall of the guild the hero leads (made the first time), or null
  hall() {
    const id = this.leaderOf()
    if (!id) return null
    const s = this.s.guilds
    s.halls ||= {}
    // A hall that slept starts filling again from when it woke
    if (!s.halls[id]) s.halls[id] = freshHall()
    return s.halls[id]
  },
  hallOf(id) { return this.s.guilds?.halls?.[id] || null },
  hallRoom(id, hall = this.hall()) { return hall?.rooms?.[id] || 0 },
  hallEffect(id, hall = this.hall()) { return ROOM_EFFECT[id](this.hallRoom(id, hall), this.heroLevel()) },
  hallCost(id) {
    const g = this.guildById(this.leaderOf())
    return g ? hallRoomCost(g, this.hallRoom(id)) : null
  },
  canBuildHall(id) {
    const c = this.hallCost(id)
    return !!c && this.hallRoom(id) < HALL_MAX && this.s.gold >= c.gold && this.s.guilds.marks >= c.marks && this.hasItems(c.items)
  },
  buildHall(id) {
    if (!this.canBuildHall(id)) return false
    const hall = this.hall(), c = this.hallCost(id)
    // Rooms that store work are emptied into the bag first, so a bigger room does not count the past twice
    if (id === 'treasury') this.collectTreasury()
    if (id === 'workshop') this.collectWorkshop()
    this.s.gold -= c.gold
    this.s.guilds.marks -= c.marks
    Object.entries(c.items).forEach(([k, n]) => this.removeItem(k, n))
    hall.rooms[id] = this.hallRoom(id) + 1
    this.addHallRenown(RENOWN.roomLevel * hall.rooms[id])
    if (id === 'treasury') hall.treasuryAt = Date.now()
    if (id === 'workshop') hall.workshopAt = Date.now()
    this.log('castle', 'log.hallRoom', { room: '@hallRoom:' + id, level: hall.rooms[id] })
    return true
  },
  hallLevelTotal(hall = this.hall()) { return HALL_ROOMS.reduce((n, r) => n + this.hallRoom(r.id, hall), 0) },

  /* ---------------- what the rooms give ---------------- */
  // Contracts: more of them and better paid (contractReward and ensureContracts ask here)
  hallContractPay(gid) { return this.leaderOf() === gid ? ROOM_EFFECT.contracts(this.hallRoom('contracts', this.hallOf(gid))).pay : 0 },
  hallContractSlots(gid) { return this.leaderOf() === gid ? ROOM_EFFECT.contracts(this.hallRoom('contracts', this.hallOf(gid))).slots : 0 },
  // The archive: affairs sooner, better paid, and a free first hint
  hallArchive() { return this.isLeader() ? this.hallEffect('archive') : { sooner: 0, reward: 0, freeHint: false } },
  // Banners of the seals hung in the hall: XP and gold while the hero leads
  hallBanners() {
    if (!this.isLeader()) return 0
    return Math.min(this.sealCount(), this.hallEffect('banners').room)
  },
  hallMods(key) {
    if (key !== 'xp' && key !== 'gold') return 0
    return this.hallBanners() * ROOM_EFFECT.banners(0).each
  },

  /* ---------------- the treasury and the workshop ---------------- */
  storedHours(since, now = Date.now()) { return Math.min(HALL_STORE_HOURS, Math.max(0, (now - since) / HOUR)) },
  treasuryStored(now = Date.now()) {
    const hall = this.hall()
    if (!hall || !this.hallRoom('treasury')) return { gold: 0, marks: 0 }
    const h = this.storedHours(hall.treasuryAt, now), e = this.hallEffect('treasury')
    return { gold: Math.floor(e.gold * h), marks: Math.floor(e.marks * h) }
  },
  collectTreasury(now = Date.now()) {
    const hall = this.hall()
    if (!hall) return null
    const got = this.treasuryStored(now)
    if (got.gold) this.addGold(got.gold, true)
    this.s.guilds.marks += got.marks
    hall.treasuryAt = now
    return got
  },
  workshopMakes() { const g = this.guildById(this.leaderOf()); return g ? workshopItem(this, lineOf(g)) : null },
  workshopStored(now = Date.now()) {
    const hall = this.hall(), g = this.guildById(this.leaderOf())
    if (!hall || !g || !this.hallRoom('workshop')) return 0
    const rate = this.hallEffect('workshop').perHour * (WORKSHOP_RATE[lineOf(g)] || 1)
    return Math.floor(rate * this.storedHours(hall.workshopAt, now))
  },
  collectWorkshop(now = Date.now()) {
    const hall = this.hall()
    if (!hall) return null
    const n = this.workshopStored(now), item = this.workshopMakes()
    if (n > 0 && item) this.addItem(item, n)
    hall.workshopAt = now
    return n > 0 ? { item, n } : null
  },
  hallReady() {
    const hall = this.isLeader() ? this.hall() : null
    if (!hall) return 0
    return (this.treasuryStored().gold > 0 ? 1 : 0) + (this.workshopStored() > 0 ? 1 : 0) + hall.members.filter(m => m.job && Date.now() >= m.job.end).length
  },

  /* ---------------- members ---------------- */
  memberSlots() { return this.hallEffect('barracks').members },
  // Members of the guild who could be taken on: its roster, without the hero, the old leader or those already in the hall
  recruitable() {
    const g = this.guildById(this.leaderOf()), hall = this.hall()
    if (!g || !hall) return []
    const taken = new Set(hall.members.map(m => m.name))
    const old = this.fallenRecruit(g)
    const list = guildRoster(g, Math.floor(Date.now() / DAY), this.s.guilds.founded).filter(m => !m.leader && !taken.has(m.name)).slice(0, 8)
    // The leader the hero beat, if they stayed on, can be taken on too
    return old && !taken.has(old.name) ? [old, ...list] : list
  },
  recruit(name) {
    const hall = this.hall()
    if (!hall || hall.members.length >= this.memberSlots()) return false
    const m = this.recruitable().find(x => x.name === name)
    if (!m) return false
    const lvl = m.former ? 20 : Math.max(1, Math.min(MEMBER_MAX_LEVEL, Math.round(m.level / 4)))
    const trait = m.former ? 'former_leader' : TRAIT_IDS[hashStr(m.name) % TRAIT_IDS.length]
    hall.members.push({ name: m.name, role: m.role, lvl, xp: 0, trait, job: null, former: !!m.former })
    return true
  },
  dismissMember(i) {
    const hall = this.hall()
    if (!hall?.members[i] || hall.members[i].job) return false
    hall.members.splice(i, 1)
    return true
  },
  memberTrait(m, key) { return MEMBER_TRAITS[m.trait]?.[key] || 0 },
  // What a job of `hours` will bring, without the luck of a great haul
  jobPreview(m, hours) {
    const base = jobYield(this, m.role)
    const f = hours * memberYieldMult(m.lvl) * (1 + this.memberTrait(m, 'yield')) * (1 - MEMBER_SHARE - this.memberTrait(m, 'share'))
    const out = { gold: Math.round(base.gold * f * (1 + this.memberTrait(m, 'gold'))), items: {} }
    for (const [k, v] of Object.entries(base.items)) out.items[k] = Math.max(1, Math.round(v * f))
    if (base.rare) out.rare = { item: base.rare.item, chance: Math.min(1, base.rare.chance * hours) }
    return out
  },
  sendMember(i, hours) {
    const hall = this.hall(), m = hall?.members[i]
    if (!m || m.job || !JOB_HOURS.includes(hours)) return false
    const now = Date.now()
    m.job = { hours, start: now, end: now + hours * HOUR }
    return true
  },
  jobLeft(m, now = Date.now()) { return m.job ? Math.max(0, m.job.end - now) : 0 },
  // Brings back what a member found; jobs that finished while the hero was away count the same
  claimJob(i, now = Date.now()) {
    const hall = this.hall(), m = hall?.members[i]
    if (!m?.job || now < m.job.end) return null
    const got = this.jobPreview(m, m.job.hours)
    const haul = Math.random() < GREAT_HAUL.chance + this.memberTrait(m, 'haul')
    const mult = haul ? GREAT_HAUL.mult : 1
    if (got.gold) this.addGold(got.gold * mult, true)
    const items = {}
    for (const [k, v] of Object.entries(got.items)) { items[k] = v * mult; this.addItem(k, v * mult) }
    if (got.rare && Math.random() < got.rare.chance) { items[got.rare.item] = (items[got.rare.item] || 0) + 1; this.addItem(got.rare.item, 1) }
    // Experience, with the barracks' training and the learner's knack
    m.xp += Math.round(m.job.hours * 10 * (1 + this.hallEffect('barracks').xp) * (1 + this.memberTrait(m, 'xp')))
    while (m.lvl < MEMBER_MAX_LEVEL && m.xp >= memberXpFor(m.lvl)) { m.xp -= memberXpFor(m.lvl); m.lvl++ }
    if (m.lvl >= MEMBER_MAX_LEVEL) m.xp = 0
    this.addHallRenown(RENOWN.jobHour * m.job.hours)
    m.job = null
    this.s.stats.hallJobs = (this.s.stats.hallJobs || 0) + 1
    return { gold: got.gold * mult, items, haul }
  },
  claimAllJobs(now = Date.now()) {
    const hall = this.hall()
    if (!hall) return []
    return hall.members.map((m, i) => (m.job && now >= m.job.end ? this.claimJob(i, now) : null)).filter(Boolean)
  },
}
