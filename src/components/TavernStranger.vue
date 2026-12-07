<script setup>
import { computed } from 'vue'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { FALLEN_MERC } from '../game/data/guilds.js'
import { fmt } from '../game/format.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'

/* A guild leader the hero beat, turned mercenary, waiting in a corner of the tavern to be hired */
const strangers = computed(() => (void state.company.members.length, void state.guilds?.fallen, G.strangersWaiting()))
function hire(f) { if (G.hireStranger(f.gid)) { play('rare'); G.toast('hooded-figure', 'company.strangerHired', { name: f.name }, 'rare') } }
</script>

<template>
  <div v-for="f in strangers" :key="f.gid" class="panel pad stranger">
    <ItemTile icon="hooded-figure" tint="#5a4a6a" size="lg" :tip="false" />
    <div class="grow">
      <div class="small muted label">{{ $t('company.strangers') }}</div>
      <div class="row wrap" style="gap:8px">
        <b class="name">{{ $t('company.strangerName') }}</b>
        <span class="tag tiny">{{ $t(`company.roles.${FALLEN_MERC[f.role] || 'squire'}.name`) }}</span>
      </div>
      <p class="small muted bio">{{ $t(`company.strangerBio.${f.nature}`) }}</p>
      <div class="small ok-text"><GameIcon name="sparkles" :size="11" /> {{ $t('company.strangerPerk') }}</div>
    </div>
    <Button :label="$t('company.hire', { n: fmt(G.strangerCost()) })" icon="pi pi-wallet" :disabled="state.gold < G.strangerCost()" @click="hire(f)" />
  </div>
</template>

<style scoped>
.stranger { display: flex; align-items: center; gap: 16px; margin-top: 14px; border-color: rgba(138, 125, 255, 0.35); background: linear-gradient(110deg, rgba(90, 74, 106, 0.22), var(--panel) 60%); }
.label { text-transform: uppercase; letter-spacing: 0.08em; font-size: 11px; }
.name { font-family: var(--font-display); font-size: 18px; }
.bio { margin: 6px 0; font-style: italic; }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
@media (max-width: 640px) { .stranger { flex-wrap: wrap; } }
</style>
