<script setup>
import { computed } from 'vue'
import { G, state } from '../game/engine.js'
import { MONSTERS } from '../game/data/combat.js'
import { ROAMERS, EPITHETS, EPITHET_IDS } from '../game/data/hunt.js'
import { EMBLEMS } from '../game/data/guilds.js'
import { guildName } from '../i18n/names.js'
import { modText } from '../i18n/mods.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'

/* Legends of the realm: the roaming beasts, the named beasts brought in, and the guild leaders the hero
   took the seat from — each kept hidden until the hero has met it */
const lodge = computed(() => state.lodge || {})
const roamer = id => lodge.value.roamers?.[id] || { seen: 0, slain: 0 }
const named = id => lodge.value.named?.[id] || null
const trophyText = id => Object.entries(EPITHETS[id].mods).map(([k, v]) => modText(k, v)).join(' · ')
const fallen = computed(() => (void state.guilds?.fallen, G.fallenList().map(f => ({ ...f, g: G.guildById(f.gid) })).filter(f => f.g)))
const counts = computed(() => ({
  roamers: ROAMERS.filter(r => roamer(r.id).seen).length,
  named: EPITHET_IDS.filter(id => named(id) || lodge.value.trophies?.[id]).length,
}))
</script>

<template>
  <div class="legends">
    <!-- The roaming beasts -->
    <div class="row head">
      <div class="section-title grow" style="margin:0">{{ $t('codex.legends.roamers') }}</div>
      <span class="tag tnum">{{ counts.roamers }}/{{ ROAMERS.length }}</span>
    </div>
    <p class="small muted intro">{{ $t('codex.legends.roamersIntro') }}</p>
    <div class="roam-grid">
      <div v-for="r in ROAMERS" :key="r.id" class="card legend" :class="{ unknown: !roamer(r.id).seen, slain: roamer(r.id).slain }" :style="{ '--c': r.color }">
        <div class="row">
          <div :class="{ dark: !roamer(r.id).seen }"><ItemTile :icon="r.icon" :tint="roamer(r.id).seen ? r.color : '#2a2838'" size="md" :tip="false" /></div>
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ roamer(r.id).seen ? $t(`hunt.roamers.${r.id}.name`) : '???' }}</div>
            <div class="card-sub">{{ roamer(r.id).seen ? $t('codex.legends.met', { seen: roamer(r.id).seen, slain: roamer(r.id).slain }) : $t('codex.legends.notMet') }}</div>
          </div>
          <span v-if="roamer(r.id).slain" class="tag gold"><GameIcon name="crowned-skull" :size="11" /> {{ $t('hunt.slain') }}</span>
        </div>
        <p v-if="roamer(r.id).slain" class="lore">{{ $t(`hunt.roamers.${r.id}.desc`) }}</p>
        <p v-else-if="roamer(r.id).seen" class="lore faint">{{ $t('codex.legends.slayToKnow') }}</p>
      </div>
    </div>

    <!-- The named beasts -->
    <div class="row head">
      <div class="section-title grow" style="margin:0">{{ $t('codex.legends.named') }}</div>
      <span class="tag tnum">{{ counts.named }}/{{ EPITHET_IDS.length }}</span>
    </div>
    <p class="small muted intro">{{ $t('codex.legends.namedIntro') }}</p>
    <div class="grid-wide">
      <div v-for="id in EPITHET_IDS" :key="id" class="card legend small-card" :class="{ unknown: !named(id) && !lodge.trophies?.[id] }" style="--c:#c9a04a">
        <div class="row">
          <GameIcon :name="named(id) || lodge.trophies?.[id] ? 'trophy' : 'padlock'" :size="22" class="mark" />
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ named(id) || lodge.trophies?.[id] ? $t('codex.legends.quoted', { name: $t(`hunt.epithets.${id}`) }) : '???' }}</div>
            <div class="card-sub">
              <template v-if="named(id)">{{ $t('codex.legends.bore', { monster: MONSTERS[named(id).monster]?.name || '?', n: named(id).count, stars: '★'.repeat(named(id).best) }) }}</template>
              <template v-else-if="lodge.trophies?.[id]">{{ $t('codex.legends.trophyOnly') }}</template>
              <template v-else>{{ $t('codex.legends.namedUnknown') }}</template>
            </div>
          </div>
        </div>
        <div class="small" :class="lodge.trophies?.[id] ? 'ok-text' : 'faint'">{{ $t('codex.legends.trophy') }}: {{ trophyText(id) }}</div>
      </div>
    </div>

    <!-- The guild leaders the hero took the seat from -->
    <div class="row head">
      <div class="section-title grow" style="margin:0">{{ $t('codex.legends.leaders') }}</div>
      <span class="tag tnum">{{ fallen.length }}</span>
    </div>
    <p class="small muted intro">{{ $t('codex.legends.leadersIntro') }}</p>
    <div v-if="fallen.length" class="grid-wide">
      <div v-for="f in fallen" :key="f.gid" class="card legend" :style="{ '--c': f.g.color }">
        <div class="row">
          <ItemTile :icon="EMBLEMS[f.g.emblem]" :tint="f.g.color" size="md" :tip="false" />
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ f.name }}</div>
            <div class="card-sub">{{ $t('codex.legends.ledGuild', { guild: guildName(f.g) }) }}</div>
          </div>
          <span class="tag tiny" v-tooltip.top="$t(`guilds.fallen.natures.${f.nature}.desc`)">{{ $t(`guilds.fallen.natures.${f.nature}.name`) }}</span>
        </div>
        <p class="lore">{{ $t(`codex.legends.fates.${f.fate}`, { name: f.name, other: f.joined && G.guildById(f.joined) ? guildName(G.guildById(f.joined)) : '' }) }}</p>
      </div>
    </div>
    <p v-else class="panel pad small muted">{{ $t('codex.legends.noLeaders') }}</p>
  </div>
</template>

<style scoped>
.head { margin: 22px 0 6px; }
.roam-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1100px) { .roam-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .roam-grid { grid-template-columns: 1fr; } }
.head:first-child { margin-top: 0; }
.intro { margin: 0 0 12px; }
.legend { display: flex; flex-direction: column; gap: 10px; border-color: color-mix(in srgb, var(--c) 30%, var(--line)); }
.legend.slain { box-shadow: 0 0 24px -14px var(--c); border-color: color-mix(in srgb, var(--c) 55%, var(--line)); }
.legend.unknown { opacity: 0.65; border-color: var(--line); }
.dark :deep(svg) { filter: brightness(0.25); }
.mark { color: var(--gold); flex-shrink: 0; }
.unknown .mark { color: var(--faint); }
.lore { margin: 0; font-size: 13px; font-style: italic; color: var(--ink-2); line-height: 1.5; }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
</style>
