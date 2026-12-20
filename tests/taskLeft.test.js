import { it, expect } from 'vitest'
import { G, state, newHero } from './helpers.js'
import { taskLeft } from '../src/ui/tips.js'
import { MONSTERS } from '../src/game/data/combat.js'

it('counts down the slayer task only for the creature it asks for', () => {
  newHero()
  G.ensureSlayer()
  state.slayer.task = null
  expect(taskLeft(MONSTERS.cow)).toBe('')
  state.slayer.task = { monster: 'cow', kind: 'easy', left: 3, total: 15 }
  expect(taskLeft(MONSTERS.cow)).toMatch(/3.*15/)
  expect(taskLeft(MONSTERS.chicken)).toBe('')
})
