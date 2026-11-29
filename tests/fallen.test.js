import { describe, it, expect, beforeEach, vi } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { RANKS, NATURES, FATE_ODDS, FALLEN_RENOWN, natureOf } from '../src/game/data/guilds.js'

// The hero as a master who has just won the seat of a guild of their role
function newLeader() {
  newHero()
  G.ensureGuilds()
  const g = G.guildList().find(x => x.focus !== 'artisan' && (x.focus === 'open' || x.roles.includes(state.role)))
  Object.assign(state.guilds, { member: g.id, trial: null, contracts: [], period: -1, leader: g.id, marks: 1000 })
  state.guilds.rep[g.id] = RANKS[RANKS.length - 1].rep
  return g
}
// A random roll that lands on a given fate for the leader's nature
const rollFor = (g, fate) => {
  let at = 0
  for (const [f, p] of Object.entries(FATE_ODDS[natureOf(g)])) { if (f === fate) return () => at + p / 2; at += p }
}

describe('the fallen leader', () => {
  let g
  beforeEach(() => { g = newLeader() })

  it('has a nature of their own, the same every time', () => {
    expect(NATURES).toContain(G.leaderNature(g))
    expect(G.leaderNature(g)).toBe(natureOf(g))
    for (const n of NATURES) expect(Object.values(FATE_ODDS[n]).reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })

  it('leaves the rank of leader to the hero alone', () => {
    G.leaderFalls(g, rollFor(g, 'stay'))
    const list = G.guildMembers(g)
    expect(list.filter(m => m.leader).map(m => m.name)).toEqual([state.name])
    expect(list.find(m => m.name === g.leader)?.former).toBe(true)
  })

  it('can be taken on in the hall when they stay', () => {
    G.leaderFalls(g, rollFor(g, 'stay'))
    expect(G.recruitable()[0].name).toBe(g.leader)
    expect(G.recruit(g.leader)).toBe(true)
    expect(G.hall().members[0].trait).toBe('former_leader')
  })

  it('leaves the guild when they retire', () => {
    G.leaderFalls(g, rollFor(g, 'retire'))
    expect(G.guildMembers(g).some(m => m.name === g.leader)).toBe(false)
  })

  it('joins another guild and lifts its renown', () => {
    const f = G.leaderFalls(g, rollFor(g, 'defect'))
    const other = G.guildById(f.joined)
    expect(other.id).not.toBe(g.id)
    expect(G.guildMembers(other).some(m => m.name === g.leader && m.former)).toBe(true)
    expect(G.fallenRenown(other)).toBe(FALLEN_RENOWN)
  })

  it('comes back for the seat, stronger, and leaves once beaten again', () => {
    const f = G.leaderFalls(g, rollFor(g, 'rival'))
    G.ensureRival(Date.now())
    expect(G.rival()?.fallen).toBeFalsy()
    vi.spyOn(Date, 'now').mockReturnValue(f.returnAt + 1)
    G.hall().rival = null
    const r = G.ensureRival()
    expect(r.name).toBe(g.leader)
    expect(r.fallen).toBe(true)
    G.rivalWon()
    expect(G.hallRenown()).toBe(800)
    expect(G.fallenOf(g.id).fate).toBe('retire')
  })

  it('waits in the tavern as a mercenary to be hired', () => {
    G.leaderFalls(g, rollFor(g, 'mercenary'))
    expect(G.strangersWaiting().length).toBe(1)
    state.gold = 1e7
    const m = G.hireStranger(g.id)
    expect(m.name).toBe(g.leader)
    expect(G.strangersWaiting().length).toBe(0)
    // A fallen leader does not take the place of a hired hand of the same trade
    expect(G.hireMerc(m.role)).not.toBe(null)
  })

  it('falls only once, and word of them gets around', () => {
    G.leaderFalls(g, rollFor(g, 'retire'))
    const f = G.fallenOf(g.id)
    expect(G.leaderFalls(g, rollFor(g, 'stay'))).toBe(f)
    const logged = state.log.length
    for (let d = 1; d <= 40; d++) G.fallenRumours(Date.now() + d * 86400e3)
    expect(state.log.length).toBeGreaterThan(logged)
  })
})
