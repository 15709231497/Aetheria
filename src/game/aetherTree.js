/* =========================================================
   THE AETHER TREE — what rebirth builds up for good.
   - The tree (data/aether.js): four branches of upgrades bought with shards, tier by tier, an oath
     at the top of each (one keystone of two), a gem socket and a crown with no top. Free to rebuild
     at the start of a life; later on a rebuild gives back most of what was spent.
   - Aether gems: found at every rebirth, socketed in the tree, reforged with shards.
   - Pacts: hardships chosen for the next life, each adding weight and shards.
   - Milestones: what a number of lives opens up (mementos, gems, pacts, ascendancies…).
   - Records of past lives, which pay for beating them, and how shards flow in this life.
   - Ascendancies: two for each role, their points earned by completing trials.
   Everything lives in `s.ascension`, kept through rebirth.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import {
  BRANCHES, UPGRADES, UPGRADE_MAP, TIER_GATE, OATH_GATE, SOCKET_GATE, CROWNS, CROWN_COST, CROWN_STEP, KEYSTONES, OATHS, FREE_RESPEC_MS, RESPEC_KEEP,
  GEM_RARITIES, GEM_AFFIXES, GEM_POWER, GEM_AFFIX_COUNT, GEM_UNIQUES, GEMS_MAX, GEM_SALVAGE, GEM_REROLL, GEM_UPGRADE, gemsForLife, gemOdds,
  PACTS, PACT_MAP, PACT_SHARDS, MILESTONES, MEMENTO_MAX, RECORD_BONUS, ASCENDANCIES, ASCENDANCY_MAP, ASC_POINTS_PER_TRIAL, ASC_NODES, ONE_CRAFT,
} from './data/aether.js'
import { OLD_UPGRADE_COSTS } from './data/ascension.js'
import { ITEMS } from './data/items.js'
import { XP_TABLE } from './data/skills.js'

const GATHERING = ['mining', 'woodcutting', 'fishing', 'farming', 'thieving']

const round = v => Math.round(v * 10000) / 10000
let cache = { asc: null, rev: -1, totals: null, flags: null }

// treeV: 2 once the save uses this tree (older saves had other upgrades under the same names)
export const aetherState = () => ({ treeV: 2, upgrades: {}, crowns: {}, oaths: {}, gems: [], sockets: {}, gemSeq: 0, pacts: {}, pactsNext: {}, mementos: [], ascendancy: null, ascNodes: 0, records: {}, peak: 0, rev: 0 })

export const aetherTree = {
  aether() { return this.s.ascension },
  touchAether() { this.aether().rev = (this.aether().rev || 0) + 1 },
  // Saves from before this tree: every shard spent on the old upgrades comes back, and the tree is free to build
  ensureAetherTree() {
    const asc = this.s.ascension
    if (asc.treeV !== 2) {
      let refund = 0
      for (const [id, rank] of Object.entries(asc.upgrades || {})) { const u = OLD_UPGRADE_COSTS[id]; if (u) for (let r = 1; r <= Math.min(rank, u[0]); r++) refund += u[1] * r }
      asc.shards += refund
      asc.upgrades = {}
      asc.sockets = {}
      asc.freeRespec = true
      delete asc.passives
      asc.treeV = 2
    }
    const fresh = aetherState()
    for (const k in fresh) if (asc[k] === undefined) asc[k] = fresh[k]
    this.touchAether()
  },

  /* ---------------- what everything adds up to ---------------- */
  aetherTotals() {
    const asc = this.s.ascension
    if (cache.asc === asc && cache.rev === asc.rev) return cache
    const totals = {}, flags = {}
    const add = (m, k = 1) => { for (const key in m) totals[key] = (totals[key] || 0) + m[key] * k }
    for (const [id, rank] of Object.entries(asc.upgrades || {})) { const u = UPGRADE_MAP[id]; if (u && rank > 0) add(u.mods, Math.min(rank, u.max)) }
    for (const b of BRANCHES) {
      const crown = asc.crowns?.[b.id] || 0
      if (crown) add(CROWNS[b.id].mods, crown)
      const oath = asc.oaths?.[b.id]
      if (oath && KEYSTONES[oath]) { add(KEYSTONES[oath].mods); Object.assign(flags, KEYSTONES[oath].flags || {}) }
    }
    for (const [branch, gid] of Object.entries(asc.sockets || {})) {
      const g = this.socketOpen(branch) && asc.gems.find(x => x.id === gid)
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

  /* ---------------- the tree ---------------- */
  upgradeRank(id) { return this.s.ascension.upgrades?.[id] || 0 },
  upgradeCost(u) { return u.cost * (this.upgradeRank(u.id) + 1) },
  // Shards spent in a branch, upgrades and crown together: it opens the tiers above
  branchSpent(branch) {
    let v = 0
    for (const u of UPGRADES) if (u.branch === branch) for (let r = 1; r <= this.upgradeRank(u.id); r++) v += u.cost * r
    for (let r = 1; r <= (this.s.ascension.crowns?.[branch] || 0); r++) v += CROWN_COST + CROWN_STEP * (r - 1)
    return v
  },
  treeSpent() { return BRANCHES.reduce((v, b) => v + this.branchSpent(b.id), 0) },
  tierOpen(branch, tier) { return this.branchSpent(branch) >= TIER_GATE[tier] },
  canBuyUpgrade(u) { return !!u && this.upgradeRank(u.id) < u.max && this.tierOpen(u.branch, u.tier) && this.s.ascension.shards >= this.upgradeCost(u) },
  buyUpgrade(id) {
    const u = UPGRADE_MAP[id]
    if (!this.canBuyUpgrade(u)) return false
    this.s.ascension.shards -= this.upgradeCost(u)
    this.s.ascension.upgrades[id] = this.upgradeRank(id) + 1
    this.touchAether()
    return true
  },
  // The crown: open with the oath, no top, a little dearer each rank
  crownRank(branch) { return this.s.ascension.crowns?.[branch] || 0 },
  crownCost(branch) { return CROWN_COST + CROWN_STEP * this.crownRank(branch) },
  crownOpen(branch) { return this.branchSpent(branch) >= OATH_GATE },
  buyCrown(branch) {
    const asc = this.s.ascension
    if (!CROWNS[branch] || !this.crownOpen(branch) || asc.shards < this.crownCost(branch)) return false
    asc.shards -= this.crownCost(branch)
    asc.crowns = { ...asc.crowns, [branch]: this.crownRank(branch) + 1 }
    this.touchAether()
    return true
  },
  // The oath at the top of a branch: one of two keystones; changing it waits for a free rebuild
  oathOf(branch) { return this.s.ascension.oaths?.[branch] || null },
  oathOpen(branch) { return this.branchSpent(branch) >= OATH_GATE },
  swearOath(branch, id) {
    const asc = this.s.ascension
    if (!OATHS[branch]?.includes(id) || !this.oathOpen(branch)) return false
    if (this.oathOf(branch) && this.oathOf(branch) !== id && !this.respecFree()) return false
    asc.oaths = { ...asc.oaths, [branch]: id }
    this.touchAether()
    return true
  },
  socketOpen(branch) { return this.branchSpent(branch) >= SOCKET_GATE },
  // The skill the master of one craft gives themselves to; free to change while rebuilding is
  setCraftSkill(skill) {
    const asc = this.s.ascension
    if (!this.s.skills[skill] || (asc.craftSkill && asc.craftSkill !== skill && !this.respecFree())) return false
    asc.craftSkill = skill
    this.touchAether()
    return true
  },
  // Rebuilding is free at the start of a life (and once after the tree came in); later it gives back most
  respecFree() {
    const asc = this.s.ascension
    if (asc.freeRespec) return true
    const start = asc.lifeAt?.play ?? 0
    return ((this.s.stats.playTime || 0) - start) * 1000 < FREE_RESPEC_MS
  },
  respecRefund() { const spent = this.treeSpent(); return this.respecFree() ? spent : Math.floor(spent * RESPEC_KEEP) },
  resetTree() {
    const asc = this.s.ascension
    if (!this.treeSpent() && !Object.keys(asc.oaths || {}).length) return 0
    const back = this.respecRefund()
    asc.shards += back
    Object.assign(asc, { upgrades: {}, crowns: {}, oaths: {}, sockets: {}, freeRespec: false })
    this.touchAether()
    return back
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
  gemIn(branch) { return this.socketOpen(branch) ? this.gemById(this.s.ascension.sockets[branch]) : null },
  socketOf(gemId) { return Object.keys(this.s.ascension.sockets).find(k => this.s.ascension.sockets[k] === gemId) || null },
  socketGem(socket, gemId) {
    const asc = this.s.ascension
    if (!BRANCHES.some(b => b.id === socket) || !this.socketOpen(socket) || !this.gemById(gemId)) return false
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
