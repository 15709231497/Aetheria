<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { MILESTONES, ASC_POINTS_PER_TRIAL } from '../game/data/aether.js'
import { modText } from '../i18n/mods.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'

/* Milestones of lives lived, and the ascendancy of the hero's role */
const { t } = useI18n()
const asc = computed(() => state.ascension)
const what = m => [
  m.mementos && t('ascension.miles.mementos'), m.gems && t('ascension.miles.gems'), m.points && t('ascension.miles.points', { n: m.points }),
  m.pacts && t('ascension.miles.pacts'), m.keepGold && t('ascension.miles.keepGold', { n: Math.round(m.keepGold * 100) }),
  m.gatherStart && t('ascension.miles.gatherStart', { n: m.gatherStart }), m.ascendancy && t('ascension.miles.ascendancy'),
  m.title && t('ascension.miles.eternalTitle'), m.shards && t('ascension.miles.shards', { n: Math.round(m.shards * 100) }), m.tint && t('ascension.miles.tint'),
].filter(Boolean).join(' · ')
const choices = computed(() => G.ascendancyChoices())
const mine = computed(() => (asc.value.rev, G.ascendancy()))
const taken = computed(() => (asc.value.rev, G.ascNodesTaken()))
const nodeText = m => Object.entries(m).map(([k, v]) => modText(k, v)).join(' · ')
function choose(id) { if (G.chooseAscendancy(id)) play('rare') }
function takeNode() { if (G.takeAscNode()) play('level') }
</script>

<template>
  <div class="paths">
    <!-- Ascendancy -->
    <div class="section-title" style="margin-top:0">{{ $t('ascension.asc.title') }}</div>
    <p class="small muted" style="margin-top:0">{{ $t('ascension.asc.intro', { n: ASC_POINTS_PER_TRIAL }) }}</p>
    <div v-if="!G.ascendancyOpen()" class="panel pad small muted"><i class="pi pi-lock" /> {{ $t('ascension.asc.locked', { n: 25 }) }}</div>
    <div v-else class="asc-grid">
      <div v-for="a in choices" :key="a.id" class="card asc" :class="{ on: mine?.id === a.id }" :style="{ '--c': a.color }">
        <div class="row" style="gap:10px">
          <ItemTile :icon="a.icon" :tint="a.color" size="sm" :tip="false" />
          <div class="grow">
            <b class="asc-name">{{ $t(`ascension.asc.list.${a.id}.name`) }}</b>
            <div class="small muted">{{ $t(`ascension.asc.list.${a.id}.desc`) }}</div>
          </div>
          <Button v-if="mine?.id !== a.id" :label="$t('ascension.asc.choose')" size="small" :disabled="!!mine && !G.respecFree()" @click="choose(a.id)" />
          <span v-else class="tag ok tnum">{{ taken }}/{{ G.ascPoints() }}</span>
        </div>
        <ol class="asc-nodes">
          <li v-for="([id, m], i) in a.nodes" :key="id" :class="{ got: mine?.id === a.id && i < taken }">
            <b>{{ $t(`ascension.asc.nodes.${id}`) }}</b> <span class="small muted">{{ nodeText(m) }}</span>
          </li>
        </ol>
        <Button v-if="mine?.id === a.id && taken < G.ascPoints() && taken < a.nodes.length" :label="$t('ascension.asc.take')" size="small" @click="takeNode" />
      </div>
    </div>

    <!-- Milestones -->
    <div class="section-title">{{ $t('ascension.miles.title') }}</div>
    <div class="miles">
      <div v-for="m in MILESTONES" :key="m.lives" class="mile" :class="{ got: asc.count >= m.lives }">
        <span class="mile-n tnum">{{ m.lives }}</span>
        <div class="grow">
          <div class="small">{{ what(m) }}</div>
        </div>
        <GameIcon v-if="asc.count >= m.lives" name="check-mark" :size="16" class="ok-text" />
        <i v-else class="pi pi-lock faint" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.asc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
.asc { display: flex; flex-direction: column; gap: 10px; }
.asc.on { border-color: var(--c); box-shadow: 0 0 24px -14px var(--c); }
.asc-name { color: var(--c); font-family: var(--font-display); font-size: 17px; }
.asc-nodes { margin: 0; padding-inline-start: 22px; display: flex; flex-direction: column; gap: 4px; }
.asc-nodes li { opacity: 0.6; }
.asc-nodes li.got { opacity: 1; }
.asc-nodes li.got b { color: var(--c); }
.asc :deep(.p-button) { align-self: flex-start; }
.miles { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; }
.mile { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel); }
.mile.got { border-color: color-mix(in srgb, var(--gold) 40%, var(--line)); }
.mile-n { width: 38px; height: 38px; flex-shrink: 0; display: grid; place-items: center; border-radius: 10px; background: var(--tint-2); font-family: var(--font-display); font-size: 16px; color: var(--muted); }
.mile.got .mile-n { color: var(--gold-hi); background: rgba(226, 182, 90, 0.14); }
</style>
