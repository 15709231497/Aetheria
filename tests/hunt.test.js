import { describe, it, expect, beforeEach } from 'vitest'
import { G, state, newHero, setLevel } from './helpers.js'
import { MONSTERS } from '../src/game/data/combat.js'
import { STARS, ROAM_TIERS, EPITHETS } from '../src/game/data/hunt.js'

function hunter() {
  newHero()
  for (const sk of ['attack', 'strength', 'defence', 'hitpoints', 'ranged', 'magic']) if (state.skills[sk]) setLevel(sk, 60)
  G.ensureSlayer()
  G.ensureHunt()
}

describe('wanted posters', () => {
  beforeEach(() => hunter())

  it('go up on the board, named, with traits by their stars', () => {
    const posters = G.ensurePosters()
    expect(posters.length).toBe(3)
    for (const p of posters) {
      expect(MONSTERS[p.monster]).toBeTruthy()
      expect(p.traits.length).toBe(STARS[p.stars].traits)
      expect(G.bountyName(p)).toContain(MONSTERS[p.monster].name)
      expect(G.bountyMonster(p).hp).toBeGreaterThan(MONSTERS[p.monster].hp)
    }
  })

  it('are tracked by hunting their kind, then brought in for points and a trophy', () => {
    const [p] = G.ensurePosters()
    const m = MONSTERS[p.monster]
    for (let i = 0; i < G.posterTracks(p); i++) G.huntKill(m, { kind: 'area' })
    expect(p.found).toBe(true)
    expect(G.bountyOpen(p)).toBe(true)
    expect(G.startBounty(p.id)).toBe(true)
    const pts = state.slayer.points
    G.bountyKilled()
    expect(state.slayer.points).toBe(pts + STARS[p.stars].pts)
    expect(state.lodge.trophies[p.epithet]).toBeTruthy()
    const [k, v] = Object.entries(EPITHETS[p.epithet].mods)[0]
    expect(G.huntMods(k)).toBeCloseTo(v)
    expect(G.posterById(p.id)).toBe(null)
  })

  it('make the hero wait an hour after being driven off', () => {
    const [p] = G.ensurePosters()
    p.found = true
    G.startBounty(p.id)
    G.bountyFell()
    expect(G.bountyOpen(p)).toBe(false)
  })
})

describe('the roaming beast', () => {
  beforeEach(() => hunter())

  it('is found by hunting in its region, keeps its wounds and pays its shares', () => {
    const b = G.ensureBeast()
    const area = G.beastArea()
    expect(area).toBeTruthy()
    expect(G.beastFound()).toBe(false)
    const m = G.bountyPool().find(x => x.area === area.id)
    for (let i = 0; i < G.beastTracksNeeded(); i++) G.huntKill(m, { kind: 'area' })
    expect(G.beastFound()).toBe(true)
    expect(G.startBeast()).toBe(true)
    expect(state.activity.mHp).toBe(b.hp)
    const pts = state.slayer.points
    G.beastHit({ mHp: Math.floor(b.max * 0.4) })
    expect(b.tiers).toBe(2)
    expect(state.slayer.points).toBe(pts + ROAM_TIERS[0].pts + ROAM_TIERS[1].pts)
    G.stop()
    expect(G.ensureBeast().hp).toBe(Math.floor(b.max * 0.4))
    G.startBeast()
    expect(state.activity.mHp).toBe(Math.floor(b.max * 0.4))
    G.beastKilled()
    expect(b.slain).toBe(true)
    expect(state.lodge.beastKills).toBe(1)
    expect(G.beastFound()).toBe(false)
  })
})

describe('craft tasks', () => {
  beforeEach(() => hunter())

  it('offer three sizes, and pay the moment the experience is earned', () => {
    const offers = G.craftOffers()
    expect(offers.map(o => o.kind)).toEqual(['easy', 'standard', 'hard'])
    expect(G.takeCraft(0)).toBe(true)
    const task = state.lodge.craft.task
    const pts = state.slayer.points
    G.addXp(task.skill, task.target + 10, false)
    G.tickCraft()
    expect(state.lodge.craft.task).toBe(null)
    expect(state.slayer.points).toBeGreaterThan(pts)
    expect(state.lodge.craft.done).toBe(1)
  })

  it('pay slayer experience too, about half of a hunting task of the same size', () => {
    G.takeCraft(0)
    const task = state.lodge.craft.task, r = G.craftReward(), before = state.skills.slayer.xp
    expect(r.slayerXp).toBeGreaterThan(0)
    G.addXp(task.skill, task.target + 10, false)
    G.tickCraft()
    expect(state.skills.slayer.xp - before).toBeCloseTo(r.slayerXp)
    const of = kind => G.craftReward({ kind, skill: 'mining', target: 100 }).slayerXp
    expect(of('standard')).toBeGreaterThan(of('easy'))
    expect(of('hard')).toBeGreaterThan(of('standard'))
    expect(G.craftReward({ kind: 'easy', skill: 'mining', target: 100, superior: true }).slayerXp).toBeCloseTo(of('easy') * 2, -1)
  })

  it('ask for more the harder they are, also in a skill just started', () => {
    for (const sk of Object.keys(state.skills)) setLevel(sk, 1)
    expect(['easy', 'standard', 'hard'].map(k => G.makeCraftOffer(k).target)).toEqual([100, 200, 400])
  })

  it('speed up their skill with the skilled hands perk', () => {
    G.takeCraft(1)
    const skill = state.lodge.craft.task.skill
    state.slayer.perks.handy = true
    expect(G.huntMods('speed.' + skill)).toBeCloseTo(0.1)
  })
})

describe('the lodge across lives', () => {
  it('keeps the trophies and the beasts slain through rebirth', () => {
    hunter()
    state.lodge.trophies.one_eye = Date.now()
    state.lodge.beastKills = 2
    for (const sk of Object.keys(state.skills)) setLevel(sk, 40)
    G.ascend()
    expect(state.lodge.trophies.one_eye).toBeTruthy()
    expect(state.lodge.beastKills).toBe(2)
  })
})

describe('legends in the compendium', () => {
  it('remember which creature bore each name, and every roaming beast met and slain', () => {
    hunter()
    const [p] = G.ensurePosters()
    p.found = true
    G.startBounty(p.id)
    G.bountyKilled()
    expect(state.lodge.named[p.epithet]).toMatchObject({ monster: p.monster, count: 1, best: p.stars })
    const b = G.ensureBeast()
    expect(state.lodge.roamers[b.id].seen).toBe(1)
    G.beastKilled()
    expect(state.lodge.roamers[b.id].slain).toBe(1)
  })
})
