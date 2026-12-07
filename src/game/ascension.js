/* =========================================================
   ASCENSION — start the whole hero over for Aether shards
   and spend them on permanent upgrades.
   Mixed into G (engine.js); `this` is the engine.
   ========================================================= */
import { RACES } from './data/races.js'
import { SKILLS, XP_TABLE } from './data/skills.js'
import { BOSSES } from './data/combat.js'
import { ASCEND_MIN_TOTAL } from './data/ascension.js'
import { TRIALS, TRIAL_MAP } from './data/trials.js'
import { aetherState } from './aetherTree.js'

// Skills that an "Ancestry" head start raises; combat skills are earned again in battle
const START_SKILLS = ['mining', 'woodcutting', 'fishing', 'farming', 'thieving', 'smithing', 'cooking', 'firemaking', 'fletching', 'crafting', 'herblore', 'runecrafting', 'agility', 'prayer']

// What survives an ascension; everything else goes back to a fresh character
const KEPT = ['created', 'integrity', 'name', 'role', 'origin', 'avatar', 'tint', 'difficulty', 'pets', 'achievements', 'stats', 'history', 'settings', 'daily', 'ascension', 'bestiary', 'cosmetics', 'festival', 'omens', 'companions', 'weekly', 'relicForge', 'journal', 'abilities', 'company', 'guilds', 'codex', 'church', 'thief', 'log', 'legacy', 'routines', 'unlocks', 'records', 'mythics', 'mythicStreak', 'trophies', 'lodge']

// How many finished lives the record keeps, newest last
export const LIVES_KEPT = 100

export const ascensionState = () => ({
  // trial: the rule this life is lived under · trials: how many times each was completed
  // lives: a summary of every life finished · lifeAt: when this life began (time and play time)
  // races: how many lives were completed as each race (their legacy)
  ascension: { shards: 0, total: 0, count: 0, upgrades: {}, trial: null, trials: {}, lives: [], lifeAt: null, races: {}, ...aetherState() },
})

export const ascension = {
  /* ---------------- trials ---------------- */
  trial() { return this.s.ascension?.trial || null },
  underTrial(id) { return this.trial() === id },
  trialDone(id) { return (this.s.ascension?.trials?.[id] || 0) > 0 },
  trialsDone() { return TRIALS.filter(t => this.trialDone(t.id)).length },
  trialMods(key) { let v = 0; for (const t of TRIALS) if (this.trialDone(t.id)) v += t.reward[key] || 0; return v },
  // Giving up a trial keeps the life going without its rule (and without its reward)
  giveUpTrial() { if (this.s.ascension.trial) { this.s.ascension.trial = null; return true } return false },

  canAscend() { return this.totalLevel() >= ASCEND_MIN_TOTAL },
  // What this life has come to so far. Its start is unknown for a life begun before the record
  // existed (a save that had already ascended), so its length is left out
  lifeSummary() {
    const asc = this.s.ascension
    const start = asc.lifeAt || (asc.count ? null : { t: this.s.created, play: 0 })
    const best = Object.keys(SKILLS).reduce((a, k) => (this.s.skills[k].xp > this.s.skills[a].xp ? k : a))
    return {
      n: asc.count + 1,
      start: start?.t ?? null,
      played: start ? Math.max(0, (this.s.stats.playTime || 0) - start.play) : null,
      total: this.totalLevel(), hero: this.heroLevel(), combat: this.combatLevel(),
      bosses: BOSSES.filter(b => (this.s.killsBy[b.id] || 0) > 0).length,
      kills: Object.values(this.s.killsBy || {}).reduce((sum, n) => sum + n, 0),
      best: { skill: best, lvl: this.level(best) },
      finds: start ? Object.keys(this.s.mythics || {}).filter(id => this.s.mythics[id].first >= start.t) : [],
      trial: this.trial(),
    }
  },
  // Shards grow with total level, hero level, quest points and bosses defeated this life
  baseShards() {
    if (!this.canAscend()) return 0
    const bosses = BOSSES.filter(b => (this.s.killsBy[b.id] || 0) > 0).length
    return Math.floor(Math.pow(this.totalLevel() / 100, 1.6) + this.heroLevel() / 4 + this.questPoints() / 4 + bosses * 2)
  },
  // ...times a trial, the pacts, records beaten, milestones and keystones (see aetherTree.js)
  shardsForAscension() {
    const base = this.baseShards()
    if (!base) return 0
    return Math.floor(Object.values(this.shardMultipliers()).reduce((v, m) => v * m, base))
  },
  // next: the trial to live the new life under, or none · race: the race to be born as (the same by default)
  ascend(next = null, race = null) {
    if (!this.canAscend()) return 0
    const gained = this.shardsForAscension()
    const completed = this.trial()
    const life = { ...this.lifeSummary(), end: Date.now(), shards: gained }
    const weight = this.pactWeight()
    const carry = this.carryOver()
    const tasks = this.taskSnapshot()
    const guildTasks = this.guildSnapshot()
    // Prestige is lost with the life, but the best reached in every skill stays as a legacy
    const best = { ...(this.s.ascension.prestigeBest || {}) }
    for (const [k, n] of Object.entries(this.s.prestige || {})) best[k] = Math.max(best[k] || 0, n)
    this.s.ascension.prestigeBest = best
    const kept = {}
    for (const k of KEPT) kept[k] = JSON.parse(JSON.stringify(this.s[k] ?? null))
    const myths = this.mythicsHeld()
    const lived = this.raceId()
    const fresh = this.freshState({ name: kept.name, role: kept.role, avatar: kept.avatar, tint: kept.tint, difficulty: kept.difficulty, race: RACES[race] ? race : lived })
    for (const k of Object.keys(fresh)) this.s[k] = k in kept && kept[k] !== null ? kept[k] : fresh[k]
    const asc = this.s.ascension
    asc.shards += gained
    asc.total += gained
    asc.count++
    asc.races = { ...(asc.races || {}), [lived]: (asc.races?.[lived] || 0) + 1 }
    asc.trials ||= {}
    if (completed) {
      asc.trials[completed] = (asc.trials[completed] || 0) + 1
      this.log(TRIAL_MAP[completed].icon, 'log.trialDone', { trial: '@trial:' + completed })
    }
    asc.trial = TRIAL_MAP[next] ? next : null
    asc.lives = [...(asc.lives || []), life].slice(-LIVES_KEPT)
    asc.lifeAt = { t: life.end, play: this.s.stats.playTime || 0 }
    this.setupCharacter()
    this.returnMythics(myths)
    asc.freeRespec = false
    const gems = this.bringOver(carry, gained, weight)
    life.gems = gems.map(g => g.rarity)
    const lvl = Math.min(99, Math.floor(this.ascensionMods('startSkills')))
    if (lvl > 1) START_SKILLS.forEach(sk => { this.s.skills[sk].xp = Math.max(this.s.skills[sk].xp, XP_TABLE[lvl]) })
    this.s.gold += Math.floor(this.ascensionMods('startGold'))
    // A life of magic only starts with magic chosen
    if (asc.trial === 'arcane') this.setStyleType('magic')
    if (asc.trial === 'steel') this.setStyleType('melee')
    this.s.hp = this.maxHp()
    this.restoreTasks(tasks)
    this.restoreGuildTasks(guildTasks)
    this.log('ankh', 'log.ascend', { n: asc.count, shards: gained })
    this.emit('ascend', { count: asc.count, shards: gained, completed, gems })
    this.save()
    return gained
  },
}
