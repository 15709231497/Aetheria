/* =========================================================
   THE AETHER TREE — what rebirth builds up for good.
   - The passive tree (data/aether.js): points from every shard ever earned, nodes taken next to
     nodes already held, keystones that change the rules, sockets for gems. Free to rebuild at the
     start of a life, a few shards a node later on.
   - Aether gems: found at every rebirth, socketed in the tree, reforged with shards.
   - Pacts: hardships chosen for the next life, each adding weight and shards.
   - Milestones: what a number of lives opens up (mementos, gems, pacts, ascendancies…).
   - Records of past lives, which pay for beating them, and how shards flow in this life.
   - Ascendancies: two for each role, their points earned by completing trials.
   Everything lives in `s.ascension`, kept through rebirth.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import {
  ROOT, AETHER_NODES, SOCKETS, pointsFromShards, RESPEC_COST, FREE_RESPEC_MS,
  GEM_RARITIES, GEM_AFFIXES, GEM_POWER, GEM_AFFIX_COUNT, GEM_UNIQUES, GEMS_MAX, GEM_SALVAGE, GEM_REROLL, GEM_UPGRADE, gemsForLife, gemOdds,
  PACTS, PACT_MAP, PACT_SHARDS, MILESTONES, MEMENTO_MAX, RECORD_BONUS, ASCENDANCIES, ASCENDANCY_MAP, ASC_POINTS_PER_TRIAL, ASC_NODES, ONE_CRAFT,
} from './data/aether.js'
import { OLD_UPGRADE_COSTS } from './data/ascension.js'
import { ITEMS } from './data/items.js'
import { XP_TABLE } from './data/skills.js'

const GATHERING = ['mining', 'woodcutting', 'fishing', 'farming', 'thieving']

const round = v => Math.round(v * 10000) / 10000
let cache = { asc: null, rev: -1, totals: null, flags: null }

export const aetherState = () => ({ passives: [ROOT], gems: [], sockets: {}, gemSeq: 0, pacts: {}, pactsNext: {}, mementos: [], ascendancy: null, ascNodes: 0, records: {}, peak: 0, rev: 0 })

export const aetherTree = {
  aether() { return this.s.ascension },
  touchAether() { this.aether().rev = (this.aether().rev || 0) + 1 },
  // Saves from before the tree: every shard spent on the old upgrades comes back, and the tree is free to build
  ensureAetherTree() {
    const asc = this.s.ascension
    const fresh = aetherState()
    for (const k in fresh) if (asc[k] === undefined) asc[k] = fresh[k]
    if (!asc.passives.includes(ROOT)) asc.passives.unshift(ROOT)
    asc.passives = asc.passives.filter(id => AETHER_NODES[id])
    if (asc.upgrades && Object.keys(asc.upgrades).length) {
      let refund = 0
      for (const [id, rank] of Object.entries(asc.upgrades)) { const u = OLD_UPGRADE_COSTS[id]; if (u) for (let r = 1; r <= Math.min(rank, u[0]); r++) refund += u[1] * r }
      asc.shards += refund
      asc.upgrades = {}
      asc.freeRespec = true
    }
    this.touchAether()
  },

  /* ---------------- what everything adds up to ---------------- */
  aetherTotals() {
    const asc = this.s.ascension
    if (cache.asc === asc && cache.rev === asc.rev) return cache
    const totals = {}, flags = {}
    const add = m => { for (const k in m) totals[k] = (totals[k] || 0) + m[k] }
    for (const id of asc.passives || []) {
      const n = AETHER_NODES[id]
      if (!n) continue
      add(n.mods)
      if (n.flags) Object.assign(flags, n.flags)
    }
    for (const [sock, gid] of Object.entries(asc.sockets || {})) {
      const g = (asc.passives || []).includes(sock) && asc.gems.find(x => x.id === gid)
      if (g) { add(g.mods); if (g.unique) add(GEM_UNIQUES[g.unique]) }
    }
    // Master of one craft: far more experience in one skill, less in every other
    if (flags.oneCraft && asc.craftSkill) {
      totals.xp = (totals.xp || 0) + ONE_CRAFT.rest
      totals['xp.' + asc.craftSkill] = (totals['xp.' + asc.craftSkill] || 0) + ONE_CRAFT.own
    }
    const a = this.ascendancy()
    if (a) a.nodes.slice(0, this.ascNodesTaken()).forEach(([, m]) => add(m))
    for (const [id, lvl] of Object.entries(asc.pacts || {})) { const p = PACT_MAP[id]; if (p) for (const k in p.per) if (k !== 'monster') totals[k] = (totals[k] || 0) + p.per[k] * lvl }
    cache = { asc, rev: asc.rev, totals, flags }
    return cache
  },
  ascensionMods(key) { return this.aetherTotals().totals[key] || 0 },
  aetherFlag(id) { return !!this.aetherTotals().flags[id] },
  noPets() { return this.aetherFlag('noPets') || this.underTrial('lonely') },

  /* ---------------- the passive tree ---------------- */
  passivePoints() { return pointsFromShards(this.s.ascension.total) + this.milestoneSum('points') },
  passivesUsed() { return this.s.ascension.passives.length - 1 },
  passivesFree() { return this.passivePoints() - this.passivesUsed() },
  hasPassive(id) { return this.s.ascension.passives.includes(id) },
  canTakePassive(id) {
    const n = AETHER_NODES[id]
    return !!n && !this.hasPassive(id) && this.passivesFree() > 0 && n.links.some(l => this.hasPassive(l))
  },
  takePassive(id) {
    if (!this.canTakePassive(id)) return false
    this.s.ascension.passives.push(id)
    this.touchAether()
    return true
  },
  // The skill the master of one craft gives themselves to; free to change while rebuilding is
  setCraftSkill(skill) {
    const asc = this.s.ascension
    if (!this.s.skills[skill] || (asc.craftSkill && asc.craftSkill !== skill && !this.respecFree())) return false
    asc.craftSkill = skill
    this.touchAether()
    return true
  },
  // The shortest way from what the hero holds to a node: the nodes still to take, in order (empty if held)
  pathTo(id) {
    if (!AETHER_NODES[id] || this.hasPassive(id)) return []
    const held = new Set(this.s.ascension.passives)
    const from = new Map(), queue = [...held]
    held.forEach(h => from.set(h, null))
    while (queue.length) {
      const cur = queue.shift()
      if (cur === id) break
      for (const l of AETHER_NODES[cur].links) if (!from.has(l)) { from.set(l, cur); queue.push(l) }
    }
    const path = []
    for (let n = id; n && !held.has(n); n = from.get(n)) path.unshift(n)
    return path
  },
  // Takes the whole way to a node at once, when there are points enough
  takePath(id) {
    const path = this.pathTo(id)
    if (!path.length || path.length > this.passivesFree()) return 0
    path.forEach(n => this.s.ascension.passives.push(n))
    this.touchAether()
    return path.length
  },
  // Rebuilding is free at the start of a life (and once after the tree came in), a few shards a node otherwise
  respecFree() {
    const asc = this.s.ascension
    if (asc.freeRespec) return true
    const start = asc.lifeAt?.play ?? 0
    return (this.s.stats.playTime || 0) * 1000 - start * 1000 < FREE_RESPEC_MS
  },
  respecCost(n = 1) { return this.respecFree() ? 0 : RESPEC_COST * n },
  // A node can be given back only if every other node still reaches the centre
  canDropPassive(id) {
    if (id === ROOT || !this.hasPassive(id) || this.s.ascension.shards < this.respecCost()) return false
    const held = new Set(this.s.ascension.passives)
    held.delete(id)
    const seen = new Set([ROOT]), stack = [ROOT]
    while (stack.length) for (const l of AETHER_NODES[stack.pop()].links) if (held.has(l) && !seen.has(l)) { seen.add(l); stack.push(l) }
    return seen.size === held.size
  },
  dropPassive(id) {
    if (!this.canDropPassive(id)) return false
    const asc = this.s.ascension
    asc.shards -= this.respecCost()
    asc.passives = asc.passives.filter(x => x !== id)
    delete asc.sockets[id]
    this.touchAether()
    return true
  },
  resetPassives() {
    const asc = this.s.ascension, cost = this.respecCost(this.passivesUsed())
    if (!this.passivesUsed() || asc.shards < cost) return false
    asc.shards -= cost
    asc.passives = [ROOT]
    asc.sockets = {}
    asc.freeRespec = false
    this.touchAether()
    return true
  },

  /* ---------------- gems ---------------- */
  gemsOpen() { return this.milestoneHas('gems') },
  rollGem(rarity, rng = Math.random) {
    const asc = this.s.ascension
    const keys = Object.keys(GEM_AFFIXES)
    const mods = {}
    while (Object.keys(mods).length < GEM_AFFIX_COUNT[rarity]) {
      const k = keys[Math.floor(rng() * keys.length)]
      if (mods[k]) continue
      const [lo, hi] = GEM_AFFIXES[k]
      mods[k] = round((lo + rng() * (hi - lo)) * GEM_POWER[rarity])
    }
    const uniques = Object.keys(GEM_UNIQUES)
    return { id: ++asc.gemSeq, rarity, mods, unique: rarity === 'legendary' ? uniques[Math.floor(rng() * uniques.length)] : null }
  },
  rollRarity(weight, rng = Math.random) {
    const o = gemOdds(weight), r = rng()
    return r < o.legendary ? 'legendary' : r < o.legendary + o.epic ? 'epic' : r < o.legendary + o.epic + o.rare ? 'rare' : 'common'
  },
  // The gems a finished life leaves; the oldest common ones make room when the pouch is full
  findGems(shards, weight, rng = Math.random) {
    if (!this.gemsOpen()) return []
    const asc = this.s.ascension
    const found = Array.from({ length: gemsForLife(shards, weight) }, () => this.rollGem(this.rollRarity(weight, rng), rng))
    asc.gems.push(...found)
    while (asc.gems.length > GEMS_MAX) {
      const socketed = new Set(Object.values(asc.sockets))
      const i = asc.gems.findIndex(g => !socketed.has(g.id) && g.rarity === 'common')
      const j = i >= 0 ? i : asc.gems.findIndex(g => !socketed.has(g.id))
      if (j < 0) break
      asc.shards += GEM_SALVAGE[asc.gems[j].rarity]
      asc.gems.splice(j, 1)
    }
    this.touchAether()
    return found
  },
  gemById(id) { return this.s.ascension.gems.find(g => g.id === id) || null },
  gemIn(socket) { return this.gemById(this.s.ascension.sockets[socket]) },
  socketOf(gemId) { return Object.keys(this.s.ascension.sockets).find(k => this.s.ascension.sockets[k] === gemId) || null },
  socketGem(socket, gemId) {
    const asc = this.s.ascension
    if (!SOCKETS.includes(socket) || !this.hasPassive(socket) || !this.gemById(gemId)) return false
    const was = this.socketOf(gemId)
    if (was) delete asc.sockets[was]
    asc.sockets[socket] = gemId
    this.touchAether()
    return true
  },
  unsocket(socket) { delete this.s.ascension.sockets[socket]; this.touchAether(); return true },
  salvageGem(id) {
    const asc = this.s.ascension, g = this.gemById(id)
    if (!g) return 0
    const was = this.socketOf(id)
    if (was) delete asc.sockets[was]
    asc.gems = asc.gems.filter(x => x.id !== id)
    asc.shards += GEM_SALVAGE[g.rarity]
    this.touchAether()
    return GEM_SALVAGE[g.rarity]
  },
  rerollGem(id, rng = Math.random) {
    const asc = this.s.ascension, g = this.gemById(id)
    if (!g || asc.shards < GEM_REROLL[g.rarity]) return false
    asc.shards -= GEM_REROLL[g.rarity]
    const fresh = this.rollGem(g.rarity, rng)
    asc.gemSeq--
    g.mods = fresh.mods
    if (g.rarity === 'legendary') g.unique = fresh.unique
    this.touchAether()
    return true
  },
  upgradeGem(id, rng = Math.random) {
    const asc = this.s.ascension, g = this.gemById(id)
    const cost = g && GEM_UPGRADE[g.rarity]
    if (!cost || asc.shards < cost) return false
    asc.shards -= cost
    g.rarity = GEM_RARITIES[GEM_RARITIES.indexOf(g.rarity) + 1]
    const keys = Object.keys(GEM_AFFIXES).filter(k => !g.mods[k])
    // What it had grows with its new rarity, and it gains one more
    for (const k in g.mods) g.mods[k] = round(g.mods[k] * GEM_POWER[g.rarity] / GEM_POWER[GEM_RARITIES[GEM_RARITIES.indexOf(g.rarity) - 1]])
    if (Object.keys(g.mods).length < GEM_AFFIX_COUNT[g.rarity]) {
      const k = keys[Math.floor(rng() * keys.length)], [lo, hi] = GEM_AFFIXES[k]
      g.mods[k] = round((lo + rng() * (hi - lo)) * GEM_POWER[g.rarity])
    }
    if (g.rarity === 'legendary') { const u = Object.keys(GEM_UNIQUES); g.unique = u[Math.floor(rng() * u.length)] }
    this.touchAether()
    return true
  },

  /* ---------------- pacts ---------------- */
  pactsOpen() { return this.milestoneHas('pacts') },
  pactWeight(pacts = this.s.ascension.pacts) { return Object.entries(pacts || {}).reduce((w, [id, l]) => w + (PACT_MAP[id]?.weight || 0) * l, 0) },
  pactLevel(id, next = false) { return (next ? this.s.ascension.pactsNext : this.s.ascension.pacts)?.[id] || 0 },
  setNextPact(id, lvl) {
    const p = PACT_MAP[id]
    if (!p || !this.pactsOpen()) return false
    const next = { ...this.s.ascension.pactsNext }
    if (lvl > 0) next[id] = Math.min(p.max, lvl)
    else delete next[id]
    this.s.ascension.pactsNext = next
    return true
  },
  pactMonsterMult() { return 1 + (PACT_MAP.brutes.per.monster * this.pactLevel('brutes')) },
  shopClosed() { return this.underTrial('selfmade') || this.pactLevel('closed_shop') > 0 },
  // Breaking the pacts of this life: the hardships go, and so does what they would have paid
  breakPacts() { this.s.ascension.pacts = {}; this.touchAether() },

  /* ---------------- milestones ---------------- */
  milestonesReached() { const n = this.s.ascension?.count || 0; return MILESTONES.filter(m => n >= m.lives) },
  milestoneHas(key) { return this.milestonesReached().some(m => m[key]) },
  milestoneSum(key) { return this.milestonesReached().reduce((v, m) => v + (typeof m[key] === 'number' ? m[key] : 0), 0) },
  nextMilestone() { const n = this.s.ascension?.count || 0; return MILESTONES.find(m => m.lives > n) || null },

  /* ---------------- mementos ---------------- */
  mementoSlots() { return this.milestoneSum('mementos') },
  setMemento(i, item) {
    if (i < 0 || i >= this.mementoSlots()) return false
    const list = [...(this.s.ascension.mementos || [])]
    list[i] = item && ITEMS[item] ? item : null
    this.s.ascension.mementos = list.slice(0, this.mementoSlots())
    return true
  },
  // What the mementos will carry, as things stand: [{ item, n }]
  mementoCarry() {
    return (this.s.ascension.mementos || []).slice(0, this.mementoSlots()).filter(Boolean)
      .map(item => ({ item, n: Math.min(MEMENTO_MAX, this.qty(item) + (Object.values(this.s.equipment || {}).includes(item) ? 1 : 0)) })).filter(m => m.n > 0)
  },

  /* ---------------- records and the flow of shards ---------------- */
  // What this life would set against the records of the past ones
  lifeMarks() {
    const sum = this.lifeSummary()
    return { fastest: sum.played, bosses: sum.bosses, shards: this.baseShards(), weight: this.pactWeight() }
  },
  recordsBeaten() {
    const rec = this.s.ascension.records || {}, now = this.lifeMarks()
    return ['fastest', 'bosses', 'shards', 'weight'].filter(k => {
      if (rec[k] == null || now[k] == null) return false
      return k === 'fastest' ? now[k] < rec[k] : now[k] > rec[k]
    })
  },
  saveRecords(marks) {
    const rec = (this.s.ascension.records ||= {})
    for (const [k, v] of Object.entries(marks)) {
      if (v == null || (k !== 'fastest' && v <= 0)) continue
      if (rec[k] == null || (k === 'fastest' ? v < rec[k] : v > rec[k])) rec[k] = v
    }
  },
  // Every multiplier on the shards of this life
  shardMultipliers() {
    return {
      trial: this.trial() ? 1.5 : 1,
      pacts: 1 + PACT_SHARDS * this.pactWeight(),
      records: 1 + RECORD_BONUS * this.recordsBeaten().length,
      milestones: 1 + this.milestoneSum('shards'),
      keystone: this.aetherTotals().flags.shardMult || 1,
    }
  },
  // Shards an hour this life, and the best it has been (the time to be reborn is when it drops)
  shardRate() {
    const played = this.lifeSummary().played
    if (!played || played < 600) return 0
    return this.shardsForAscension() / (played / 3600)
  },
  trackShardPeak(now = Date.now()) {
    if (now - (this._peakAt || 0) < 60e3) return
    this._peakAt = now
    const r = this.shardRate()
    if (r > (this.s.ascension.peak || 0)) this.s.ascension.peak = r
  },
  rebirthAdvice() {
    const r = this.shardRate(), peak = this.s.ascension.peak || 0
    if (!this.canAscend() || !r || !peak) return null
    return r < peak * 0.85 ? 'now' : 'rising'
  },

  /* ---------------- ascendancies ---------------- */
  ascendancyOpen() { return this.milestoneHas('ascendancy') },
  ascendancyChoices() { return ASCENDANCIES[this.s.role] || [] },
  ascendancy() { const id = this.s.ascension?.ascendancy; return id && ASCENDANCY_MAP[id] && this.ascendancyChoices().some(a => a.id === id) ? ASCENDANCY_MAP[id] : null },
  ascPoints() { return this.ascendancyOpen() ? Math.min(ASC_NODES, this.trialsDone() * ASC_POINTS_PER_TRIAL) : 0 },
  ascNodesTaken() { return Math.min(this.ascPoints(), this.s.ascension.ascNodes || 0, ASC_NODES) },
  // An ascendancy is chosen once, and can be changed only at the start of a life
  chooseAscendancy(id) {
    if (!this.ascendancyOpen() || !this.ascendancyChoices().some(a => a.id === id)) return false
    if (this.s.ascension.ascendancy && this.s.ascension.ascendancy !== id && !this.respecFree()) return false
    this.s.ascension.ascendancy = id
    this.s.ascension.ascNodes = 0
    this.touchAether()
    return true
  },
  takeAscNode() {
    const asc = this.s.ascension
    if (!this.ascendancy() || (asc.ascNodes || 0) >= this.ascPoints()) return false
    asc.ascNodes = (asc.ascNodes || 0) + 1
    this.touchAether()
    return true
  },

  /* ---------------- at rebirth ---------------- */
  // Taken before the old life is cleared, given after the new one starts
  carryOver() {
    return {
      mementos: this.mementoCarry(),
      gold: Math.floor(this.s.gold * this.milestoneSum('keepGold')),
      marks: this.lifeMarks(),
    }
  },
  bringOver(carry, gained, weight) {
    const asc = this.s.ascension
    for (const m of carry.mementos) this.addItem(m.item, m.n)
    this.s.gold += carry.gold
    const start = this.milestoneSum('gatherStart')
    if (start > 1) for (const sk of GATHERING) if (this.s.skills[sk]) this.s.skills[sk].xp = Math.max(this.s.skills[sk].xp, XP_TABLE[start])
    this.saveRecords(carry.marks)
    const gems = this.findGems(gained, weight)
    // The pacts chosen for this life come into force; the start of a life is free to rebuild in
    asc.pacts = this.pactsOpen() ? { ...asc.pactsNext } : {}
    asc.peak = 0
    this.touchAether()
    return gems
  },
}
export { PACTS, GEM_RARITIES }
