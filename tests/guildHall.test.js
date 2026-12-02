import { describe, it, expect, beforeEach, vi } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { RANKS, CONTRACT_SLOTS } from '../src/game/data/guilds.js'
import { HALL_STORE_HOURS, MEMBER_SHARE } from '../src/game/data/guildHall.js'

const HOUR = 3600e3
// The hero as the leader of a guild that takes their role, with plenty to build with
function leader() {
  newHero()
  G.ensureGuilds()
  const g = G.guildList().find(x => x.focus === 'open' || x.roles.includes(state.role))
  Object.assign(state.guilds, { member: g.id, trial: null, contracts: [], period: -1, leader: g.id, marks: 1e6 })
  state.guilds.rep[g.id] = RANKS[RANKS.length - 1].rep
  state.gold = 1e9
  return g
}
const fill = id => { const c = G.hallCost(id); Object.entries(c.items).forEach(([k, n]) => G.addItem(k, n)) }
const build = id => { fill(id); return G.buildHall(id) }

describe('the guild hall', () => {
  beforeEach(() => leader())

  it('builds rooms with gold, marks and the guild line’s materials, up to level five', () => {
    const before = state.gold
    expect(G.canBuildHall('treasury')).toBe(G.hasItems(G.hallCost('treasury').items))
    expect(build('treasury')).toBe(true)
    expect(G.hallRoom('treasury')).toBe(1)
    expect(state.gold).toBe(before - 25000)
    for (let i = 0; i < 4; i++) build('treasury')
    expect(G.hallRoom('treasury')).toBe(5)
    expect(build('treasury')).toBe(false)
  })

  it('fills the treasury and the workshop while the hero is away, up to twelve hours', () => {
    build('treasury'); build('workshop')
    const t0 = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 30 * HOUR)
    const stored = G.treasuryStored()
    expect(stored.gold).toBeGreaterThan(0)
    const gold = state.gold, marks = state.guilds.marks
    G.collectTreasury()
    expect(state.gold - gold).toBeGreaterThanOrEqual(stored.gold)
    expect(state.guilds.marks - marks).toBe(Math.floor(0.5 * HALL_STORE_HOURS))
    const made = G.collectWorkshop()
    expect(made.n).toBeGreaterThan(0)
    expect(G.qty(made.item)).toBeGreaterThanOrEqual(made.n)
  })

  it('pays more for contracts and offers more of them', () => {
    const g = G.myGuild()
    const before = G.ensureContracts()[0].reward.gold
    build('contracts')
    state.guilds.period = -1
    expect(G.ensureContracts().length).toBe(CONTRACT_SLOTS + 1)
    expect(G.makeContract(g, ['kills'], 10).reward.gold).toBeGreaterThan(before * 0.99)
  })

  it('hangs a banner for every seal, while the hero leads', () => {
    state.guilds.seals = { a: { perk: {} }, b: { perk: {} } }
    expect(G.hallMods('xp')).toBe(0)
    build('banners')
    expect(G.hallMods('xp')).toBeCloseTo(0.02, 5)
    state.guilds.leader = null
    expect(G.hallMods('xp')).toBe(0)
  })

  it('makes the archive pay for the first hint from level three', () => {
    for (let i = 0; i < 3; i++) build('archive')
    expect(G.hallArchive().freeHint).toBe(true)
    expect(G.archiveReward({ marks: 100, rep: 10, gold: 1000 }).gold).toBe(1300)
  })

  it('sends members on jobs that pay out after they are done, and they grow', () => {
    const name = G.recruitable()[0].name
    expect(G.recruit(name)).toBe(true)
    expect(G.recruit(G.recruitable()[0].name)).toBe(true)
    expect(G.recruit(G.recruitable()[0].name)).toBe(false) // two places until the barracks are built
    const m = G.hall().members[0]
    m.lvl = 1 // the roster changes by the day: start low so one job is enough to grow
    const preview = G.jobPreview(m, 8)
    expect(G.sendMember(0, 8)).toBe(true)
    expect(G.claimJob(0)).toBe(null)
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    vi.spyOn(Date, 'now').mockReturnValue(m.job.end + 1)
    const gold = state.gold, lvl = m.lvl
    const got = G.claimJob(0)
    expect(got.gold).toBe(preview.gold)
    expect(state.gold).toBeGreaterThan(gold)
    expect(m.lvl).toBeGreaterThan(lvl)
    expect(m.job).toBe(null)
    expect(MEMBER_SHARE).toBeGreaterThan(0)
  })

  it('sleeps when the hero steps down, and keeps what was built', () => {
    build('workshop')
    const id = state.guilds.leader
    G.abdicate()
    expect(G.hall()).toBe(null)
    expect(G.hallOf(id).rooms.workshop).toBe(1)
  })
})

describe("the guild's standing", () => {
  beforeEach(() => leader())

  it('lifts the guild a tier with enough renown', () => {
    const g = G.myGuild()
    g.tier = 1
    const perk = Object.values(G.guildPerk(g))[0]
    G.addHallRenown(1500)
    expect(g.tier).toBe(2)
    expect(Object.values(G.guildPerk(g))[0]).toBeGreaterThan(perk)
    G.addHallRenown(1e6)
    expect(g.tier).toBe(5)
  })

  it('earns renown from the members’ jobs and the rooms', () => {
    build('barracks')
    expect(G.hallRenown()).toBe(100)
    G.recruit(G.recruitable()[0].name)
    G.sendMember(0, 4)
    vi.spyOn(Date, 'now').mockReturnValue(G.hall().members[0].job.end + 1)
    G.claimJob(0)
    expect(G.hallRenown()).toBe(120)
  })

  it('ranks the week and pays the leader’s guild by its place', () => {
    const t0 = Date.now()
    G.ensureLeague(t0)
    G.addHallRenown(1e5)
    expect(G.leagueTable()[0].g.id).toBe(G.leaderOf())
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 8 * 86400e3)
    const L = G.ensureLeague()
    expect(L.result.place).toBe(1)
    const marks = state.guilds.marks
    expect(G.claimLeague().place).toBe(1)
    expect(state.guilds.marks).toBe(marks + 150)
    expect(G.claimLeague()).toBe(null)
  })

  it('makes the other guilds race through the week, hour by hour', () => {
    const g = G.guildList().find(x => x.id !== G.leaderOf())
    const week = 3000, start = (week * 7 - 3) * 86400e3
    const early = G.npcGain(g, start + 3600e3, week), mid = G.npcGain(g, start + 3.5 * 86400e3, week), end = G.npcGain(g, start + 7 * 86400e3 - 1, week)
    expect(early).toBeLessThan(mid)
    expect(mid).toBeLessThan(end)
    expect(end).toBeGreaterThan(1500 * g.tier * 0.5)
    // A guild on the hero's heels keeps close behind whatever the hero gains
    G.ensureLeague()
    const shadows = Object.keys(G.leagueShadows(G.s.guilds.league.week))
    expect(shadows.length).toBe(2)
    G.addHallRenown(50000)
    const row = G.leagueTable().find(r => r.g.id === shadows[0])
    expect(row.gain).toBeGreaterThan(50000 * 2 * 0.85)
  })

  it('tells how far the guild above is', () => {
    G.ensureLeague()
    const gap = G.leagueGap()
    if (gap) expect(gap.need).toBeGreaterThan(0)
  })

  it('sends rivals now and then; winning brings renown and a lapse costs some, never the seat', () => {
    const t0 = Date.now()
    G.ensureRival(t0)
    expect(G.rival()).toBe(null)
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 5 * 86400e3)
    const r = G.ensureRival()
    expect(r.name).toBeTruthy()
    if (!G.isForgeDuel()) expect(G.rivalMonster().name).toBe(r.name)
    G.rivalWon()
    expect(G.hallRenown()).toBe(400)
    G.hall().nextRival = 1
    G.ensureRival()
    G.hall().rival.until = 0
    G.ensureRival()
    expect(G.hallRenown()).toBe(150)
    expect(G.leaderOf()).toBeTruthy()
  })
})

describe('experience past the cap', () => {
  it('still counts for tasks once a skill is full', () => {
    newHero()
    state.skills.runecrafting.xp = 200_000_000
    const t = { type: 'xp', skill: 'runecrafting', target: 1000, base: 200_000_000 }
    G.addXp('runecrafting', 5000, false)
    expect(state.skills.runecrafting.xp).toBe(200_000_000)
    expect(G.taskCur(t)).toBe(1000)
  })
})
