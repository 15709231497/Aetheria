/* =========================================================
   THE HUNTING LODGE — what the slayer does beyond their tasks.
   - Wanted posters: named beasts with traits; tracks first, then the fight in the lair.
   - The roaming beast of the week: its wounds stay between fights, its shares pay as they fall.
   - Craft tasks from the master artisan: experience to earn in a gathering or crafting skill.
   Kept in `s.lodge` (trophies, the beast and the record stay through rebirth); points go to the
   slayer's, and the lodge's perks are slayer perks. Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { MONSTERS, AREAS, monsterLevel } from './data/combat.js'
import { weeklyStats } from './data/weekly.js'
import { makeTask, seeded } from './data/guilds.js'
import {
  POSTERS, POSTER_EVERY, POSTER_LASTS, BOUNTY_RETRY, STARS, BEAST_TRAITS, TRAIT_IDS, EPITHETS, EPITHET_IDS,
  ROAMERS, ROAM_EVERY, ROAM_TRACKS, ROAM_HP, ROAM_TIERS, ROAM_KILL, CRAFT_SKILLS, CRAFT_KINDS, CRAFT_SUPERIOR, CRAFT_XP_BONUS, CRAFT_SLAYER_SHARE, HUNT_PERKS,
} from './data/hunt.js'
import { weekOf, weekStart } from './data/guildHall.js'
import { cloneNamed } from '../i18n/bind.js'
import { t } from '../i18n/index.js'

const pick = (rng, list) => list[Math.floor(rng() * list.length)]
let bountyCache = { key: null, m: null }
let beastCache = { key: null, m: null }

export const huntState = () => ({ lodge: { posters: [], nextPoster: 0, posterSeq: 0, trophies: {}, beast: null, beastKills: 0, craft: { task: null, offers: [], streak: 0, done: 0 } } })

export const hunt = {
  ensureHunt() {
    const h = (this.s.lodge ||= huntState().lodge)
    h.posters ||= []
    h.trophies ||= {}
    h.craft ||= { task: null, offers: [], streak: 0, done: 0 }
    return h
  },
  huntPerk(id) { return this.slayerPerk(id) },
  buyHuntPerk(id) {
    const p = HUNT_PERKS.find(x => x.id === id), sl = this.ensureSlayer()
    if (!p || sl.perks[id] || sl.points < p.cost) return false
    sl.points -= p.cost
    sl.perks[id] = true
    return true
  },
  // What the trophies on the wall give, and the handy perk while on a craft task
  huntMods(key) {
    let v = 0
    const h = this.s.lodge
    if (h?.trophies) for (const id in h.trophies) v += EPITHETS[id]?.mods[key] || 0
    const task = h?.craft?.task
    if (task && key === 'speed.' + task.skill && this.huntPerk('handy')) v += 0.1
    return v
  },

  /* ---------------- wanted posters ---------------- */
  posterSlots() { return POSTERS + (this.huntPerk('board') ? 1 : 0) },
  // Creatures a poster can be about: of a region the hero can reach, not far above their level
  bountyPool() {
    const cl = this.combatLevel()
    return Object.values(MONSTERS).filter(m => this.areaUnlocked(AREAS.find(a => a.id === m.area)) && monsterLevel(m) <= cl + 10 && !m.slayer)
  },
  makePoster(rng = Math.random) {
    const h = this.ensureHunt(), pool = this.bountyPool()
    if (!pool.length) return null
    const m = pool[Math.floor(Math.pow(rng(), 0.6) * pool.length)]
    const stars = rng() < 0.45 ? 1 : rng() < 0.7 ? 2 : 3
    const traits = [...TRAIT_IDS].sort(() => rng() - 0.5).slice(0, STARS[stars].traits)
    const epithet = pick(rng, EPITHET_IDS)
    return { id: ++h.posterSeq, monster: m.id, stars, traits, epithet, until: Date.now() + POSTER_LASTS, tracks: 0, found: false, retryAt: 0 }
  },
  // Posters run out and new ones go up, one a day while there is room
  ensurePosters(now = Date.now()) {
    const h = this.ensureHunt()
    // Only touch the board when a poster has run out: rewriting it every check makes every screen redraw
    if (h.posters.some(p => p.until <= now || !MONSTERS[p.monster])) h.posters = h.posters.filter(p => p.until > now && MONSTERS[p.monster])
    if (!h.nextPoster) h.nextPoster = now
    while (h.posters.length < this.posterSlots() && h.nextPoster <= now) {
      const p = this.makePoster()
      if (!p) break
      h.posters.push(p)
      h.nextPoster = h.posters.length < this.posterSlots() ? h.nextPoster : now + POSTER_EVERY
    }
    if (h.posters.length >= this.posterSlots() && h.nextPoster <= now) h.nextPoster = now + POSTER_EVERY
    return h.posters
  },
  posterTracks(p) { return Math.ceil(STARS[p.stars].tracks * (this.huntPerk('tracker') ? 0.5 : 1)) },
  posterById(id) { return this.ensureHunt().posters.find(p => p.id === id) || null },
  bountyName(p) { return t('hunt.named', { monster: MONSTERS[p.monster].name, epithet: t(`hunt.epithets.${p.epithet}`) }) },
  bountyMonster(p) {
    const key = `${p.id}|${this.monsterMult()}`
    if (bountyCache.key !== key) {
      const base = this.scaleMonster(MONSTERS[p.monster]), s = STARS[p.stars]
      const o = { hp: base.hp * s.hp, att: base.att * 1.15, def: base.def * 1.15, maxHit: base.maxHit * 1.2, speed: base.speed }
      for (const tr of p.traits) { const d = BEAST_TRAITS[tr]; for (const k of ['hp', 'att', 'def', 'maxHit', 'speed']) if (d[k]) o[k] *= d[k] }
      const m = cloneNamed(base, { id: base.id, bounty: true, boss: true, hp: Math.round(o.hp), att: Math.round(o.att), def: Math.round(o.def), maxHit: Math.max(1, Math.round(o.maxHit)), speed: o.speed, drops: [], gold: [0, 0], respawn: 0 })
      Object.defineProperty(m, 'name', { get: () => this.bountyName(p), enumerable: true, configurable: true })
      bountyCache = { key, m }
    }
    return bountyCache.m
  },
  bountyReward(p) {
    const s = STARS[p.stars], m = MONSTERS[p.monster]
    return { pts: s.pts, gold: Math.round(monsterLevel(m) * 40 * s.gold), xp: Math.round(m.hp * s.hp * 3), trophy: !this.ensureHunt().trophies[p.epithet] }
  },
  bountyOpen(p) { return !!p && p.found && Date.now() >= (p.retryAt || 0) },
  startBounty(id) {
    const p = this.posterById(id)
    if (!this.bountyOpen(p)) return false
    this.s.lodge.fight = id
    this.startCombat('bounty', id)
    return this.s.activity?.kind === 'bounty'
  },
  bountyKilled() {
    const h = this.ensureHunt(), p = this.posterById(this.s.activity?.target)
    this.stop()
    if (!p) return
    const r = this.bountyReward(p), sl = this.ensureSlayer()
    sl.points += r.pts
    const gold = this.addGold(r.gold, true)
    this.addXp('slayer', r.xp)
    if (r.trophy) h.trophies[p.epithet] = Date.now()
    // The compendium remembers which creature bore each name, and how many of them fell
    h.named ||= {}
    const n = (h.named[p.epithet] ||= { monster: p.monster, count: 0, best: 0 })
    n.count++
    n.best = Math.max(n.best, p.stars)
    h.bounties = (h.bounties || 0) + 1
    h.posters = h.posters.filter(x => x.id !== p.id)
    this.log('death-skull', 'log.bountyDone', { name: this.bountyName(p), pts: r.pts })
    this.emit('bountyDone', { name: this.bountyName(p), pts: r.pts, gold, trophy: r.trophy ? p.epithet : null })
  },
  bountyFell() {
    const p = this.posterById(this.s.activity?.target)
    if (p) p.retryAt = Date.now() + BOUNTY_RETRY
  },

  /* ---------------- the roaming beast ---------------- */
  roamer(week = weekOf()) { return ROAMERS[week % ROAMERS.length] },
  // The regions the beast can roam: those the hero can reach that hold creatures
  roamAreas() { return AREAS.filter(a => this.areaUnlocked(a) && Object.values(MONSTERS).some(m => m.area === a.id && !m.slayer)) },
  // Where it is now: a region a while, then another
  beastArea(now = Date.now()) {
    const areas = this.roamAreas()
    if (!areas.length) return null
    const week = weekOf(now), leg = Math.floor((now - weekStart(week)) / ROAM_EVERY)
    return areas[Math.floor(seeded(week * 97 + leg)() * areas.length)]
  },
  beastMovesIn(now = Date.now()) { const w = weekOf(now), from = weekStart(w); return ROAM_EVERY - ((now - from) % ROAM_EVERY) },
  // The beast of this week: its health is set the first time it is seen and stays all week
  ensureBeast(now = Date.now()) {
    const h = this.ensureHunt(), week = weekOf(now)
    if (!h.beast || h.beast.week !== week) {
      const cl = Math.max(30, this.combatLevel())
      const max = Math.round(weeklyStats(cl).hp * ROAM_HP * this.diff().monster)
      h.beast = { week, id: this.roamer(week).id, cl, max, hp: max, tiers: 0, tracks: {}, slain: false }
      h.roamers ||= {}
      const r = (h.roamers[h.beast.id] ||= { seen: 0, slain: 0 })
      r.seen++
    }
    return h.beast
  },
  beastTracksNeeded() { return Math.ceil(ROAM_TRACKS * (this.huntPerk('tracker') ? 0.5 : 1)) },
  beastLeg(now = Date.now()) { return Math.floor((now - weekStart(weekOf(now))) / ROAM_EVERY) },
  beastFound(now = Date.now()) { const b = this.ensureBeast(now); return !b.slain && (b.tracks[this.beastLeg(now)] || 0) >= this.beastTracksNeeded() },
  beastMonster() {
    const b = this.ensureBeast(), r = ROAMERS.find(x => x.id === b.id)
    const key = `${b.week}|${b.cl}|${this.huntPerk('legend')}`
    if (beastCache.key !== key) {
      const st = weeklyStats(b.cl), f = this.diff().monster
      const m = { id: 'roaming_beast', icon: r.icon, boss: true, roaming: true, hp: b.max, att: Math.round(st.att * f * 1.05), def: Math.round(st.def * f / (this.huntPerk('legend') ? 1.25 : 1)),
        maxHit: Math.max(1, Math.round(st.maxHit * f * 1.1)), speed: st.speed, gold: [0, 0], drops: [], respawn: 0, traits: [], mechs: [] }
      Object.defineProperty(m, 'name', { get: () => t(`hunt.roamers.${b.id}.name`), enumerable: true, configurable: true })
      beastCache = { key, m }
    }
    return beastCache.m
  },
  startBeast() {
    if (!this.beastFound()) return false
    this.startCombat('beast', this.ensureBeast().id)
    return this.s.activity?.kind === 'beast'
  },
  // Every blow at the beast stays: its health is the week's, and its shares pay as they fall
  beastHit(act) {
    const b = this.ensureBeast()
    b.hp = Math.max(0, act.mHp)
    while (b.tiers < ROAM_TIERS.length && b.hp <= b.max * (1 - ROAM_TIERS[b.tiers].at)) {
      const tier = ROAM_TIERS[b.tiers++]
      this.ensureSlayer().points += tier.pts
      Object.entries(tier.items).forEach(([k, n]) => this.addItem(k, n))
      this.toast(ROAMERS.find(x => x.id === b.id).icon, 'hunt.beastTier', { pct: Math.round(tier.at * 100), pts: tier.pts }, 'success')
    }
  },
  beastKilled() {
    const b = this.ensureBeast(), h = this.ensureHunt()
    this.stop()
    b.hp = 0
    b.slain = true
    this.ensureSlayer().points += ROAM_KILL.pts
    Object.entries(ROAM_KILL.items).forEach(([k, n]) => this.addItem(k, n))
    h.beastKills = (h.beastKills || 0) + 1
    h.roamers ||= {}
    const rec = (h.roamers[b.id] ||= { seen: 1, slain: 0 })
    rec.slain++
    this.log('crowned-skull', 'log.beastSlain', { name: t(`hunt.roamers.${b.id}.name`) })
    this.emit('beastSlain', { id: b.id })
  },

  /* ---------------- tracks: hunting a beast's kind, or in the roaming beast's region ---------------- */
  huntKill(m, act) {
    if (act?.kind !== 'area') return
    const h = this.s.lodge
    if (!h) return
    for (const p of h.posters || []) if (!p.found && p.monster === m.id) { p.tracks++; if (p.tracks >= this.posterTracks(p)) { p.found = true; this.toast('paw-print', 'hunt.lairFound', { name: this.bountyName(p) }, 'success') } }
    const b = h.beast
    if (b && !b.slain && b.week === weekOf()) {
      const area = this.beastArea(), leg = this.beastLeg()
      if (area && m.area === area.id && (b.tracks[leg] || 0) < this.beastTracksNeeded()) {
        b.tracks[leg] = (b.tracks[leg] || 0) + 1
        if (b.tracks[leg] >= this.beastTracksNeeded()) this.toast(ROAMERS.find(x => x.id === b.id).icon, 'hunt.beastFound', { name: t(`hunt.roamers.${b.id}.name`) }, 'rare')
      }
    }
  },

  /* ---------------- craft tasks ---------------- */
  craftSkills() { return CRAFT_SKILLS.filter(s => this.s.skills[s]) },
  makeCraftOffer(kind, rng = Math.random) {
    const skills = this.craftSkills()
    if (!skills.length) return null
    const skill = pick(rng, skills), k = CRAFT_KINDS[kind]
    const task = makeTask(this, 'xp:' + skill, k.minutes, rng, k.min)
    return { kind, skill, target: task.target, superior: rng() < CRAFT_SUPERIOR.chance }
  },
  craftOffers() {
    const c = this.ensureHunt().craft
    if (!c.task && !c.offers.length) c.offers = Object.keys(CRAFT_KINDS).map(k => this.makeCraftOffer(k)).filter(Boolean)
    return c.offers
  },
  rerollCraft() {
    const c = this.ensureHunt().craft, sl = this.ensureSlayer()
    if (c.task || sl.points < 5) return false
    sl.points -= 5
    c.offers = []
    this.craftOffers()
    return true
  },
  takeCraft(i) {
    const c = this.ensureHunt().craft, o = this.craftOffers()[i]
    if (c.task || !o) return false
    const task = makeTask(this, 'xp:' + o.skill, CRAFT_KINDS[o.kind].minutes, Math.random)
    task.target = o.target
    c.task = { ...task, kind: o.kind, skill: o.skill, superior: o.superior }
    c.offers = []
    return true
  },
  dropCraft() { const c = this.ensureHunt().craft; c.task = null; c.offers = []; c.streak = 0 },
  // The slayer experience already counts the hero's bonuses, so the screen shows what is really given
  craftReward(task = this.s.lodge?.craft?.task) {
    if (!task) return null
    const k = CRAFT_KINDS[task.kind], mult = task.superior ? CRAFT_SUPERIOR.mult : 1
    return { pts: Math.round(k.pts * mult), gold: Math.round((150 + this.heroLevel() * 40) * k.gold * mult), xp: Math.round(task.target * CRAFT_XP_BONUS), slayerXp: Math.round(this.slayerTaskXp(task.kind) * this.xpMult('slayer') * CRAFT_SLAYER_SHARE * mult), item: task.superior ? CRAFT_SUPERIOR.item : null }
  },
  // Checked as the game runs: a craft task done pays at once
  tickCraft() {
    const c = this.s.lodge?.craft, task = c?.task
    if (!task || !this.taskMet(task)) return
    const r = this.craftReward(task)
    c.task = null
    c.offers = []
    c.streak = (c.streak || 0) + 1
    c.done = (c.done || 0) + 1
    this.ensureSlayer().points += r.pts
    const gold = this.addGold(r.gold, true)
    this.addXp(task.skill, r.xp, false)
    this.addXp('slayer', r.slayerXp, false)
    if (r.item) this.addItem(r.item, 1)
    this.log('hammer-drop', 'log.craftTask', { skill: '@skill:' + task.skill, pts: r.pts })
    this.toast('hammer-drop', 'hunt.craftDone', { pts: r.pts, gold }, 'success')
  },
}
