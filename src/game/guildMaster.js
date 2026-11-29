/* =========================================================
   THE MASTER'S PATH — what comes after the top rank of a guild.
   A master stands at a crossroads:
   - challenge the guild's leader (a big task, the guild's enigma at its hardest and a duel, or a
     forge duel for artisans) and lead the guild: its perk half as strong again, better paid
     contracts and the guildmaster's mantle, but bound to that guild;
   - or retire with honours: a seal keeps a share of the guild's master perk for good, and the hero
     can go on to master another guild. A guild welcomes a retired master back as a veteran.
   A leader can step down at any time and retire. Everything lives in `s.guilds`, which is kept
   through rebirth.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import {
  RANKS, isMaster, guildPerk, seeded, makeTask, asksOf, LEADER_PERK, SEAL_SHARE, SEAL_CAP,
  CHALLENGE_TASK, DUEL_RETRY, FORGE_MINUTES, FORGE_LIMIT, REJOIN_REP, DUEL_MOVES, duelStats,
} from './data/guilds.js'
import { named } from '../i18n/bind.js'

const MASTER = RANKS.length - 1
// The challenge's task counts things done, never takes the hero's items
const COUNTED = ask => !ask.startsWith('deliver') && ask !== 'gold'
const forgeGuild = g => g.focus === 'artisan'
let duelCache = { key: null, m: null }

export const guildMaster = {
  /* ---------------- where the hero stands ---------------- */
  leaderOf() { return this.s.guilds?.leader || null },
  isLeader(id = this.s.guilds?.member) { return !!id && this.leaderOf() === id },
  sealOf(id) { return this.s.guilds?.seals?.[id] || null },
  sealCount() { return Object.keys(this.s.guilds?.seals || {}).length },
  // The crossroads shows for a master of the guild they are in who has not led nor retired from it
  atCrossroads() {
    const s = this.s.guilds, id = s?.member
    return !!id && isMaster(this.guildRank(id)) && !this.isLeader(id) && !this.sealOf(id) && !s.challenge
  },
  // A retired master who has come back can challenge again, but never retires twice from one guild
  canChallenge() {
    const s = this.s.guilds, id = s?.member
    return !!id && isMaster(this.guildRank(id)) && !this.isLeader(id) && !this.leaderOf() && !s.challenge
  },
  canRetire() { const id = this.s.guilds?.member; return !!id && isMaster(this.guildRank(id)) && !this.sealOf(id) },

  /* ---------------- the perk ---------------- */
  // The guild the hero is in (half as strong again when they lead it) and the seals of the others
  guildMods(key) {
    const g = this.s.guilds?.member && this.myGuild()
    // The guild's heart keystone doubles the perk of the guild the hero is in, and silences the seals
    const own = g ? (this.guildPerk(g)[key] || 0) * (this.isLeader(g.id) ? LEADER_PERK : 1) * (this.aetherFlag('guildDouble') ? 2 : 1) : 0
    return own + (this.aetherFlag('noSeals') ? 0 : this.sealMods(key)) + this.hallMods(key)
  },
  sealMods(key) {
    const seals = this.s.guilds?.seals
    if (!seals) return 0
    const here = this.s.guilds.member
    let v = 0
    for (const id in seals) if (id !== here) v += seals[id].perk?.[key] || 0
    return Math.min(v, SEAL_CAP[key] ?? v)
  },
  // Every stat the seals give, after the cap, for the screens
  sealTotals() {
    const keys = new Set(Object.values(this.s.guilds?.seals || {}).flatMap(x => Object.keys(x.perk || {})))
    return Object.fromEntries([...keys].map(k => [k, this.sealMods(k)]).filter(([, v]) => v > 0))
  },

  /* ---------------- retiring ---------------- */
  retireGuild() {
    if (!this.canRetire()) return false
    const s = this.s.guilds, g = this.myGuild()
    const perk = Object.fromEntries(Object.entries(guildPerk(g, MASTER)).map(([k, v]) => [k, Math.round(v * SEAL_SHARE * 1000) / 1000]))
    s.seals = { ...(s.seals || {}), [g.id]: { at: Date.now(), perk, tier: g.tier } }
    if (s.leader === g.id) s.leader = null
    s.challenge = null
    s.best[g.id] = MASTER
    // The seal is what a master takes away: coming back, they climb again from veteran
    s.rep[g.id] = 0
    // A retired master leaves with honour: no reputation lost for nothing, no wait before the next guild
    Object.assign(s, { member: null, contracts: [], period: -1, leftAt: 0 })
    this.dropAffair()
    this.log('laurel-crown', 'log.guildRetire', { guild: '@guild:' + g.id })
    this.emit('guildSeal', { guild: g, n: this.sealCount() })
    this.checkAchievements?.()
    return true
  },
  // Stepping down as leader: the hero retires from the guild with its seal (if not already theirs)
  abdicate() {
    const s = this.s.guilds, g = this.myGuild()
    if (!g || !this.isLeader(g.id)) return false
    s.leader = null
    if (this.sealOf(g.id)) {
      Object.assign(s, { member: null, contracts: [], period: -1, leftAt: 0 })
      this.dropAffair()
      this.log('laurel-crown', 'log.guildAbdicate', { guild: '@guild:' + g.id })
      return true
    }
    return this.retireGuild()
  },
  // A guild takes back a master who retired from it straight away, as a veteran
  canRejoin(g) { const s = this.s.guilds; return !!this.sealOf(g.id) && !s.member && !s.trial },
  rejoinGuild(id) {
    const g = this.guildById(id), s = this.s.guilds
    if (!g || !this.canRejoin(g)) return false
    Object.assign(s, { member: g.id, joined: Date.now(), contracts: [], period: -1 })
    s.rep[g.id] = Math.max(s.rep[g.id] || 0, REJOIN_REP)
    this.ensureContracts()
    this.log('swords-emblem', 'log.guildRejoin', { guild: '@guild:' + g.id })
    return true
  },

  /* ---------------- the challenge ---------------- */
  challenge() { return this.s.guilds?.challenge || null },
  startChallenge() {
    if (!this.canChallenge()) return false
    const g = this.myGuild(), rng = seeded(g.seed + Date.now())
    const asks = asksOf(g).filter(COUNTED)
    // The leader's enigma is the hardest there is
    const wit = this.trialEnigma(g, rng, 2)
    this.s.guilds.challenge = {
      guild: g.id, started: Date.now(),
      task: makeTask(this, asks[Math.floor(rng() * asks.length)], CHALLENGE_TASK[g.tier], rng),
      enigma: wit.enigma, ctx: wit.ctx, kind: wit.kind, level: wit.level, solved: false, waitUntil: 0,
      duel: { done: false, retryAt: 0, forge: null },
    }
    this.log('crossed-swords', 'log.guildChallenge', { guild: '@guild:' + g.id })
    return true
  },
  giveUpChallenge() { this.s.guilds.challenge = null },
  challengeWait() { const c = this.challenge(); return c ? Math.max(0, c.waitUntil - Date.now()) : 0 },
  duelWait() { const c = this.challenge(); return c ? Math.max(0, c.duel.retryAt - Date.now()) : 0 },
  challengeTaskDone() { const c = this.challenge(); return !!c && this.taskMet(c.task) },
  // The duel opens once the task is done and the enigma solved
  duelOpen() { const c = this.challenge(); return !!c && c.solved && this.challengeTaskDone() && !c.duel.done && this.duelWait() <= 0 },
  answerChallenge(answer) { return this.answerEnigmaOf('challenge', answer) },

  /* ---------------- the duel ---------------- */
  isForgeDuel() { const g = this.myGuild(); return !!g && forgeGuild(g) },
  // The leader, as an opponent: as strong as the hero's combat level and the guild's tier allow
  duelLeader() {
    const g = this.myGuild()
    if (!g) return null
    const cl = this.combatLevel(), f = this.monsterMult()
    const key = `${g.id}|${cl}|${f}`
    if (duelCache.key !== key) {
      const st = duelStats(cl, g.tier)
      const line = g.focus === 'open' || g.focus === 'multi' ? 'open' : g.focus
      duelCache = { key, m: named({
        id: 'guild_leader', icon: 'crowned-skull', boss: true, guildDuel: true, mechs: DUEL_MOVES[line] || DUEL_MOVES.open,
        traits: [], speed: st.speed, gold: [0, 0], drops: [], respawn: 0,
        hp: Math.round(st.hp * f), att: Math.round(st.att * f), def: Math.round(st.def * f), maxHit: Math.max(1, Math.round(st.maxHit * f)),
      }, () => g.leader) }
    }
    return duelCache.m
  },
  startDuel() {
    if (!this.duelOpen()) return false
    if (this.isForgeDuel()) return this.startForgeDuel()
    this.startCombat('guildDuel', this.s.guilds.member)
    return this.s.activity?.kind === 'guildDuel'
  },
  duelWon() {
    const c = this.challenge(), g = this.myGuild()
    if (!c || !g) return
    c.duel.done = true
    this.s.guilds.leader = g.id
    this.s.guilds.challenge = null
    this.s.guilds.led = { ...(this.s.guilds.led || {}), [g.id]: Date.now() }
    this.addItem('guild_mantle', 1)
    this.log('laurel-crown', 'log.guildLeader', { guild: '@guild:' + g.id })
    this.emit('guildLeader', { guild: g })
    this.leaderFalls(g)
    this.checkAchievements?.()
  },
  duelLost() {
    const c = this.challenge()
    if (c) { c.duel.retryAt = Date.now() + DUEL_RETRY; c.duel.forge = null }
  },
  // Combat hooks (combat.js): the duel ends the fight either way and costs no gold
  guildDuelKilled() { this.stop(); this.duelWon() },
  guildDuelFell() { this.duelLost() },

  /* ---------------- the forge duel ---------------- */
  // The leader does a set amount of work in the guild's craft; the hero must match it in time
  startForgeDuel() {
    const c = this.challenge(), g = this.myGuild()
    const skills = asksOf(g).filter(a => a.startsWith('xp:'))
    const skill = (skills.length ? skills : ['xp:smithing']).map(a => a.split(':')[1]).sort((a, b) => this.level(b) - this.level(a))[0]
    c.duel.forge = { task: makeTask(this, 'xp:' + skill, FORGE_MINUTES, Math.random), until: Date.now() + FORGE_LIMIT }
    return true
  },
  forgeLeft() { const f = this.challenge()?.duel.forge; return f ? Math.max(0, f.until - Date.now()) : 0 },
  // Checked as the game runs: the hero wins by matching the work in time, and loses when time runs out
  tickForgeDuel(now = Date.now()) {
    const f = this.challenge()?.duel.forge
    if (!f) return
    if (this.taskMet(f.task)) this.duelWon()
    else if (now >= f.until) this.duelLost()
  },
}
