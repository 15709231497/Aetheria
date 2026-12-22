import { describe, it, expect, vi, afterEach } from 'vitest'
import { G, state, newHero, setLevel } from './helpers.js'
import { OFFERINGS } from '../src/game/data/church.js'
import { LEAGUE_REWARDS } from '../src/game/data/guildHall.js'

// The rest of a player's audit of beta 16 (issue #6)
afterEach(() => vi.useRealTimers())
const DAY = 86400e3
const at = d => { vi.useFakeTimers(); vi.setSystemTime(d) }

describe('player audit of beta 16, second part', () => {
  it('keeps the damage to the weekly boss in last week\'s records, whichever closes the week first', () => {
    at(new Date(2027, 0, 4, 12)) // a Monday
    newHero()
    G.ensureWeekly(); G.tickRecords()
    state.weekly.dealt = 1200
    vi.setSystemTime(Date.now() + 7 * DAY)
    G.ensureWeekly()
    G.tickRecords()
    expect(state.records.last.damage).toBe(1200)
  })

  it('leaves no last week after a long absence', () => {
    at(new Date(2027, 0, 4, 12))
    newHero()
    G.tickRecords()
    state.stats.kills += 44
    vi.setSystemTime(Date.now() + 21 * DAY)
    G.tickRecords()
    expect(state.records.last).toBe(null)
  })

  it('asks the church only for what the hero can make', () => {
    newHero()
    setLevel('herblore', 1)
    expect(G.canMakeOffering('holy_water')).toBe(false)
    expect(G.canMakeOffering('bones')).toBe(true)
    for (let d = 0; d < 60; d++) {
      at(new Date(2027, 2, 1 + d, 12))
      state.church.day = ''
      expect(G.ensureChurch().offering.item).not.toBe('holy_water')
    }
    expect(OFFERINGS.some(o => o.item === 'holy_water')).toBe(true)
  })

  it('does not serve a patron who has already left', () => {
    newHero()
    const p = { id: 'x', at: Date.now() - 1000, until: Date.now() - 1, item: 'shrimp', qty: 1 }
    state.tavern.patrons = [p]
    G.addItem('shrimp', 5)
    const had = G.qty('shrimp')
    expect(G.serve('x')).toBe(null)
    expect(G.qty('shrimp')).toBe(had)
  })

  it('pays every league week left unclaimed', () => {
    newHero()
    G.ensureGuilds()
    vi.spyOn(G, 'leaderOf').mockReturnValue(G.guildList()[0].id)
    const L = G.ensureLeague()
    L.result = { week: L.week - 2, place: 1, guild: G.guildList()[0].id, claimed: false }
    L.week -= 1
    G.ensureLeague()
    expect(L.owed).toHaveLength(1)
    const marks = state.guilds.marks
    const r = G.claimLeague()
    expect(r.weeks).toBe(2)
    expect(state.guilds.marks - marks).toBe(LEAGUE_REWARDS[0].marks + G.leagueReward(L.result.place).marks)
    expect(L.owed).toEqual([])
    expect(G.claimLeague()).toBe(null)
  })
})
