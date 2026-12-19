<script setup>
import { computed } from 'vue'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { CRAFT_KINDS, CRAFT_SUPERIOR } from '../game/data/hunt.js'
import { SKILLS } from '../game/data/skills.js'
import { fmt } from '../game/format.js'
import { throttled } from '../ui/throttled.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'

/* The master artisan's tasks: experience to earn in a gathering or crafting skill, paid in slayer points */
const now = throttled(() => (void state.lastTick, Date.now()), 1000)
const craft = computed(() => (now.value, G.ensureHunt().craft))
const task = computed(() => craft.value.task)
const offers = computed(() => (now.value, task.value ? [] : G.craftOffers()))
const cur = computed(() => (now.value, task.value ? G.taskCur(task.value) : 0))
const rewardOf = o => G.craftReward({ ...o, target: o.target })
function take(i) { if (G.takeCraft(i)) play('quest') }
</script>

<template>
  <div class="two-col">
    <div class="panel pad">
      <h3 class="panel-title"><GameIcon name="hammer-drop" /> {{ $t('hunt.craftTitle') }}</h3>
      <template v-if="task">
        <div class="row">
          <ItemTile :icon="SKILLS[task.skill].icon" tint="#7a4a1f" size="xl" :tip="false" />
          <div class="grow">
            <div class="row wrap" style="gap:8px">
              <div class="card-name" style="font-size:19px">{{ $t('hunt.craftAsk', { n: fmt(task.target), skill: SKILLS[task.skill].name }) }}</div>
              <span class="tag">{{ $t(`slayer.kinds.${task.kind}`) }}</span>
              <span v-if="task.superior" class="tag arcane"><GameIcon name="crowned-skull" :size="11" /> {{ $t('hunt.superior') }}</span>
            </div>
            <div class="bar thick" style="margin-top:12px;--c:#c9a04a"><i :style="{ width: Math.min(1, cur / task.target) * 100 + '%' }" /></div>
            <div class="small muted tnum" style="margin-top:6px">{{ fmt(cur) }} / {{ fmt(task.target) }} XP</div>
          </div>
        </div>
        <div class="row wrap small" style="gap:6px;margin-top:14px">
          <span class="tag gold">+{{ G.craftReward().pts }} {{ $t('slayer.ptsShort') }}</span>
          <span class="tag"><GameIcon name="two-coins" :size="11" /> {{ fmt(G.craftReward().gold) }}</span>
          <span class="tag"><GameIcon name="death-skull" :size="11" /> {{ $t('hunt.craftXp', { n: fmt(G.craftReward().slayerXp), skill: SKILLS.slayer.name }) }}</span>
          <span class="tag"><GameIcon :name="SKILLS[task.skill].icon" :size="11" /> {{ $t('hunt.craftXp', { n: fmt(G.craftReward().xp), skill: SKILLS[task.skill].name }) }}</span>
          <span v-if="G.craftReward().item" class="tag arcane"><GameIcon name="locked-chest" :size="11" /> {{ $t('hunt.superiorLoot') }}</span>
        </div>
        <p class="small muted">{{ $t('hunt.craftAuto') }}</p>
        <Button :label="$t('hunt.craftDrop')" icon="pi pi-times" size="small" severity="secondary" outlined @click="G.dropCraft()" />
      </template>
      <template v-else>
        <p class="muted" style="margin-top:0">{{ $t('hunt.craftPick') }}</p>
        <div class="offers">
          <button v-for="(o, i) in offers" :key="o.kind" class="offer" :class="{ sup: o.superior }" @click="take(i)">
            <span class="tag"><GameIcon :name="CRAFT_KINDS[o.kind].icon" :size="11" /> {{ $t(`slayer.kinds.${o.kind}`) }}</span>
            <ItemTile :icon="SKILLS[o.skill].icon" tint="#7a4a1f" size="md" :tip="false" />
            <b>{{ SKILLS[o.skill].name }}</b>
            <span class="small muted">{{ $t('hunt.craftAsk', { n: fmt(o.target), skill: SKILLS[o.skill].name }) }}</span>
            <span class="small muted">~{{ CRAFT_KINDS[o.kind].minutes }} min</span>
            <span class="small gold-text">+{{ rewardOf(o).pts }} {{ $t('slayer.ptsShort') }} · {{ fmt(rewardOf(o).gold) }} {{ $t('common.gold') }}</span>
            <span class="small gold-text">{{ $t('hunt.craftXp', { n: fmt(rewardOf(o).slayerXp), skill: SKILLS.slayer.name }) }}</span>
            <span class="small gold-text">{{ $t('hunt.craftXp', { n: fmt(rewardOf(o).xp), skill: SKILLS[o.skill].name }) }}</span>
            <span v-if="o.superior" class="tag arcane tiny">{{ $t('hunt.superior') }}</span>
          </button>
        </div>
        <Button :label="$t('slayer.reroll', { n: 5 })" icon="pi pi-refresh" size="small" severity="secondary" outlined style="margin-top:12px" :disabled="state.slayer.points < 5" @click="G.rerollCraft()" />
      </template>
    </div>
    <div class="panel pad">
      <h3 class="panel-title"><GameIcon name="medal" /> {{ $t('slayer.record') }}</h3>
      <div class="kv"><span>{{ $t('slayer.points') }}</span><b class="gold-text">{{ fmt(state.slayer.points) }}</b></div>
      <div class="kv"><span>{{ $t('hunt.craftDone2') }}</span><b>{{ craft.done || 0 }}</b></div>
      <div class="kv"><span>{{ $t('slayer.streak') }}</span><b>{{ craft.streak || 0 }}</b></div>
      <div class="kv"><span>{{ $t('hunt.superiorOdds') }}</span><b>{{ Math.round(CRAFT_SUPERIOR.chance * 100) }} %</b></div>
      <div class="kv"><span>{{ $t('hunt.bountiesDone') }}</span><b>{{ state.lodge?.bounties || 0 }}</b></div>
      <p class="small muted" style="margin-bottom:0">{{ $t('hunt.craftExplain') }}</p>
    </div>
  </div>
</template>

<style scoped>
.offers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.offer { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 10px; border-radius: var(--radius); text-align: center; background: var(--tint-1); border: 1px solid var(--line); color: inherit; font: inherit; cursor: pointer; }
.offer:hover { border-color: var(--line-hi); background: var(--tint-2); }
.offer.sup { border-color: rgba(179, 140, 255, 0.5); box-shadow: 0 0 18px -10px #b38cff; }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
@media (max-width: 640px) { .offers { grid-template-columns: 1fr; } }
</style>
