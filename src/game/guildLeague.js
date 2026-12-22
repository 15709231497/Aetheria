/* =========================================================
   THE GUILD'S STANDING — what a leader does for their guild beyond the hall.
   - Renown: contracts, affairs, the members' jobs and the hall's rooms add to the renown of the guild
     the hero leads; enough of it lifts the guild a tier (a stronger perk, a better shop, better pay).
   - The weekly league: the guilds of the realm ranked by the renown they gained this week, with a
     reward for the leader's guild by its place.
   - Rivals: now and then a member challenges the leader to a duel (a forge duel in a guild of
     artisans). Winning brings renown; losing, or letting it lapse, costs some, never the seat.
   Kept in the hall of each guild (`s.guilds.halls`) and in `s.guilds.league`, through rebirth.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { TIER_UP, RENOWN, LEAGUE_REWARDS, LEAGUE_REST, weekOf, weekStart, LEAGUE_PACE, LEAGUE_STYLES, LEAGUE_CURVE, LEAGUE_BURST, LEAGUE_SHADOWS, LEAGUE_SHADOW, RIVAL_EVERY, RIVAL_WINDOW, RIVAL_STRENGTH, lineOf } from './data/guildHall.js'
import { guildRoster, seeded, makeTask, asksOf, duelStats, DUEL_MOVES, FORGE_MINUTES, FORGE_LIMIT, FALLEN_STRENGTH } from './data/guilds.js'
import { named } from '../i18n/bind.js'

const DAY = 86400e3
let rivalCache = { key: null, m: null }
const planCache = new Map()

export const guildLeague = {
  /* ---------------- renown and tiers ---------------- */
  hallRenown(id = this.leaderOf()) { return this.hallOf(id)?.renown || 0 },
  // Adds renown to the guild the hero leads, and lifts its tier when it has earned enough
  addHallRenown(n) {
    const hall = this.isLeader() ? this.hall() : null
    if (!hall || !n) return
    hall.renown = Math.max(0, (hall.renown || 0) + n)
    const g = this.myGuild()
    while (g.tier < 5 && hall.renown >= TIER_UP[g.tier]) {
      g.tier++
      hall.tierUps = (hall.tierUps || 0) + 1
      this.log('laurel-crown', 'log.guildTierUp', { guild: '@guild:' + g.id, n: g.tier })
      this.emit('guildTierUp', { guild: g, tier: g.tier })
    }
  },
  // How far the guild is from its next tier: { have, need } (null at the top)
  tierProgress() {
    const g = this.isLeader() ? this.myGuild() : null
    if (!g || g.tier >= 5) return null
    return { have: this.hallRenown(), need: TIER_UP[g.tier], from: TIER_UP[g.tier - 1] || 0 }
  },

  /* ---------------- the weekly league ---------------- */
  // How a guild races this week: its pace, its style and the great deals it lands (the same all week)
  leaguePlan(g, week) {
    const key = g.id + '|' + g.seed + '|' + week + '|' + g.tier
    if (planCache.has(key)) return planCache.get(key)
    const rng = seeded(g.seed + week * 131)
    const P = LEAGUE_PACE
    const weekly = (P.base + P.perTier * g.tier) * (P.low + rng() * P.spread) * P.push
    const style = LEAGUE_STYLES[Math.floor(rng() * LEAGUE_STYLES.length)]
    const start = weekStart(week), bursts = []
    for (let d = 0; d < 7; d++) if (rng() < LEAGUE_BURST.chance) bursts.push({ at: start + (d + rng()) * DAY, n: Math.round(weekly * LEAGUE_BURST.share * (0.6 + rng() * 0.8)) })
    const plan = { weekly, style, bursts }
    if (planCache.size > 400) planCache.clear()
    planCache.set(key, plan)
    return plan
  },
  // The renown a guild the hero does not lead has gained this week, up to `now`
  npcGain(g, now = Date.now(), week = weekOf(now)) {
    const plan = this.leaguePlan(g, week)
    const t = Math.min(1, Math.max(0, (now - weekStart(week)) / (7 * DAY)))
    let v = plan.weekly * LEAGUE_CURVE[plan.style](t)
    for (const b of plan.bursts) if (b.at <= now) v += b.n
    return Math.round(v)
  },
  // The guilds that shadow the leader's guild this week, and how close they keep
  leagueShadows(week) {
    const mine = this.leaderOf()
    if (!mine) return {}
    const rng = seeded(week * 7 + mine.length * 13)
    const others = this.guildList().filter(g => g.id !== mine).sort(() => rng() - 0.5).slice(0, LEAGUE_SHADOWS)
    return Object.fromEntries(others.map(g => [g.id, LEAGUE_SHADOW[0] + rng() * (LEAGUE_SHADOW[1] - LEAGUE_SHADOW[0])]))
  },
  ensureLeague(now = Date.now()) {
    const s = this.s.guilds
    if (!s) return null
    const week = weekOf(now)
    const L = (s.league ||= { week, base: {}, result: null })
    if (L.week !== week) {
      // The week that ended is ranked as it stood at its end; the other guilds keep what they gained
      const end = weekStart(L.week + 1) - 1
      const table = this.leagueTable(L, end)
      const mine = this.leaderOf() && table.find(r => r.g.id === this.leaderOf())
      // A result not yet claimed is kept, to be paid with the next one
      if (L.result?.claimed === false && mine) (L.owed ||= []).push(L.result)
      L.result = mine ? { week: L.week, place: mine.place, guild: mine.g.id, claimed: false } : L.result?.claimed === false ? L.result : null
      s.leagueRenown ||= {}
      for (const r of table) if (r.g.id !== this.leaderOf()) s.leagueRenown[r.g.id] = (s.leagueRenown[r.g.id] || 0) + r.gain
      L.week = week
      L.base = {}
      L.day = null
      L.seen = []
    }
    for (const g of this.guildList()) if (L.base[g.id] == null) L.base[g.id] = this.guildRenown(g)
    // The places at the start of each day, for the arrows of the table
    const day = Math.floor(now / DAY)
    if (L.day !== day) { L.day = day; L.dayPlaces = Object.fromEntries(this.leagueTable(L, now).map(r => [r.g.id, r.place])) }
    return L
  },
  leagueTable(L = this.ensureLeague(), now = Date.now()) {
    const mine = this.leaderOf(), week = L.week
    const myGain = mine ? Math.max(0, this.guildRenown(this.guildById(mine)) - (L.base[mine] ?? 0)) : 0
    const shadows = this.leagueShadows(week)
    return this.guildList().map(g => {
      if (g.id === mine) return { g, gain: myGain, mine: true }
      let gain = this.npcGain(g, now, week)
      if (shadows[g.id]) gain = Math.max(gain, Math.round(myGain * shadows[g.id]))
      return { g, gain, shadow: !!shadows[g.id] }
    }).sort((a, b) => b.gain - a.gain).map((r, i) => ({ ...r, place: i + 1, moved: (L.dayPlaces?.[r.g.id] || i + 1) - (i + 1) }))
  },
  // How far the leader's guild is from the place above it
  leagueGap(table = this.leagueTable()) {
    const i = table.findIndex(r => r.mine)
    if (i <= 0) return null
    return { place: table[i - 1].place, need: table[i - 1].gain - table[i].gain + 1, guild: table[i - 1].g }
  },
  // Word of the great deals the other guilds land, as they happen
  leagueNews(now = Date.now()) {
    const L = this.s.guilds?.league
    if (!L || !this.leaderOf()) return
    L.seen ||= []
    for (const g of this.guildList()) {
      if (g.id === this.leaderOf()) continue
      this.leaguePlan(g, L.week).bursts.forEach((b, i) => {
        const key = g.id + ':' + i
        if (b.at > now || L.seen.includes(key)) return
        L.seen.push(key)
        // Only fresh news: what happened while the game was closed long ago is not told
        if (now - b.at < 6 * 3600e3) this.log('trophy', 'log.leagueBurst', { guild: '@guild:' + g.id, n: b.n })
      })
    }
  },
  leagueReward(place) { return LEAGUE_REWARDS[place - 1] || LEAGUE_REST },
  leagueEndsIn(now = Date.now()) { return (weekOf(now) + 1) * 7 * DAY - 3 * DAY - now },
  claimLeague() {
    const r = this.ensureLeague()?.result
    if (!r || r.claimed) return null
    const L = this.s.guilds.league, all = [...(L.owed || []), r]
    const reward = { marks: 0, items: {} }
    for (const x of all) {
      const w = this.leagueReward(x.place)
      reward.marks += w.marks
      Object.entries(w.items).forEach(([k, n]) => { reward.items[k] = (reward.items[k] || 0) + n })
    }
    this.s.guilds.marks += reward.marks
    Object.entries(reward.items).forEach(([k, n]) => this.addItem(k, n))
    r.claimed = true
    L.owed = []
    return { place: r.place, weeks: all.length, ...reward }
  },

  /* ---------------- rivals ---------------- */
  rival() { return this.isLeader() ? this.hall()?.rival || null : null },
  // A challenge comes every few days; one left past its time counts as lost
  ensureRival(now = Date.now()) {
    const hall = this.isLeader() ? this.hall() : null
    if (!hall) return null
    const rng = seeded((hall.renown || 0) + Math.floor(now / DAY))
    if (hall.rival && now > hall.rival.until && !this.rivalFighting()) this.rivalLost(true)
    if (!hall.nextRival) hall.nextRival = now + (RIVAL_EVERY[0] + rng() * (RIVAL_EVERY[1] - RIVAL_EVERY[0])) * DAY
    // A spiteful leader the hero beat comes back for the seat when their time comes
    const back = !hall.rival && this.fallenRivalDue(this.myGuild(), now)
    if (back) {
      hall.rival = { name: back.name, role: back.role, at: now, until: now + RIVAL_WINDOW, forge: null, fallen: true }
      this.emit('guildRival', { name: back.name, guild: this.myGuild(), fallen: true })
    }
    if (!hall.rival && now >= hall.nextRival) {
      const g = this.myGuild()
      const pool = guildRoster(g, Math.floor(now / DAY), this.s.guilds.founded).filter(m => !m.leader && !hall.members.some(x => x.name === m.name))
      const m = pool[Math.floor(rng() * pool.length)]
      if (m) {
        hall.rival = { name: m.name, role: m.role, at: now, until: now + RIVAL_WINDOW, forge: null }
        this.emit('guildRival', { name: m.name, guild: g })
      }
      hall.nextRival = now + (RIVAL_EVERY[0] + rng() * (RIVAL_EVERY[1] - RIVAL_EVERY[0])) * DAY
    }
    return hall.rival
  },
  rivalLeft(now = Date.now()) { const r = this.rival(); return r ? Math.max(0, r.until - now) : 0 },
  rivalFighting() { return this.s.activity?.kind === 'guildRival' },
  rivalMonster() {
    const g = this.myGuild(), r = this.rival()
    if (!g || !r) return null
    const cl = this.combatLevel(), f = this.monsterMult() * (r.fallen ? FALLEN_STRENGTH : RIVAL_STRENGTH)
    const key = `${g.id}|${r.name}|${cl}|${f}`
    if (rivalCache.key !== key) {
      const st = duelStats(cl, g.tier)
      const line = lineOf(g)
      rivalCache = { key, m: named({
        id: 'guild_rival', icon: 'hooded-figure', boss: true, guildDuel: true, mechs: DUEL_MOVES[line] || DUEL_MOVES.open,
        traits: [], speed: st.speed, gold: [0, 0], drops: [], respawn: 0,
        hp: Math.round(st.hp * f), att: Math.round(st.att * f), def: Math.round(st.def * f), maxHit: Math.max(1, Math.round(st.maxHit * f)),
      }, () => r.name) }
    }
    return rivalCache.m
  },
  defendSeat() {
    const r = this.rival()
    if (!r) return false
    if (this.isForgeDuel()) {
      const g = this.myGuild()
      const skills = asksOf(g).filter(a => a.startsWith('xp:')).map(a => a.split(':')[1])
      const skill = (skills.length ? skills : ['smithing']).sort((a, b) => this.level(b) - this.level(a))[0]
      r.forge = { task: makeTask(this, 'xp:' + skill, FORGE_MINUTES, Math.random), until: Date.now() + FORGE_LIMIT }
      return true
    }
    this.startCombat('guildRival', this.s.guilds.member)
    return this.rivalFighting()
  },
  rivalForgeLeft() { const f = this.rival()?.forge; return f ? Math.max(0, f.until - Date.now()) : 0 },
  tickRivalForge(now = Date.now()) {
    const f = this.rival()?.forge
    if (!f) return
    if (this.taskMet(f.task)) this.rivalWon()
    else if (now >= f.until) this.rivalLost()
  },
  rivalWon() {
    const hall = this.hall(), r = hall?.rival
    if (!r) return
    hall.rival = null
    hall.defended = (hall.defended || 0) + 1
    this.addHallRenown(RENOWN.rivalWon * (r.fallen ? 2 : 1))
    if (r.fallen) this.fallenRivalDone(this.myGuild(), true)
    this.log('crowned-skull', 'log.rivalWon', { name: r.name })
    this.emit('rivalWon', { name: r.name })
  },
  // lapsed: the challenge ran out of time without an answer
  rivalLost(lapsed = false) {
    const hall = this.hall(), r = hall?.rival
    if (!r) return
    hall.rival = null
    this.addHallRenown(-RENOWN.rivalLost)
    if (r.fallen) this.fallenRivalDone(this.myGuild(), false)
    this.log('cross-mark', lapsed ? 'log.rivalLapsed' : 'log.rivalLost', { name: r.name })
  },
  // Combat hooks (combat.js)
  guildRivalKilled() { this.stop(); this.rivalWon() },
  guildRivalFell() { this.rivalLost() },
}
