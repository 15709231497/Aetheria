<script setup>
import { computed } from 'vue'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { ROAMERS, ROAM_TIERS, ROAM_KILL } from '../game/data/hunt.js'
import { fmt, fmtTime } from '../game/format.js'
import { throttled } from '../ui/throttled.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'
import Arena from './Arena.vue'

/* The roaming beast of the week: where it was seen, its tracks there, and its health that stays all week */
const now = throttled(() => (void state.lastTick, Date.now()), 1000)
const beast = computed(() => (now.value, G.ensureBeast()))
const info = computed(() => ROAMERS.find(r => r.id === beast.value.id))
const area = computed(() => (now.value, G.beastArea()))
const tracks = computed(() => (now.value, beast.value.tracks[G.beastLeg()] || 0))
const fighting = computed(() => state.activity?.kind === 'beast')
function hunt() { const m = area.value && G.bountyPool().find(x => x.area === area.value.id); if (m) { G.startCombat('area', m.id); play('quest') } }
function face() { if (G.startBeast()) play('quest') }
</script>

<template>
  <div class="beast panel" :style="{ '--c': info.color }">
    <div class="glow" aria-hidden="true" />
    <div class="row wrap top">
      <ItemTile :icon="info.icon" :tint="info.color" size="xl" :tip="false" />
      <div class="grow" style="min-width:0">
        <div class="small eyebrow">{{ $t('hunt.beastWeek') }}</div>
        <h2>{{ $t(`hunt.roamers.${beast.id}.name`) }}</h2>
        <p class="small muted" style="margin:4px 0 0">{{ $t(`hunt.roamers.${beast.id}.desc`) }}</p>
      </div>
      <span v-if="beast.slain" class="tag gold"><GameIcon name="crowned-skull" :size="12" /> {{ $t('hunt.slain') }}</span>
    </div>

    <!-- Its health, shared by every fight this week, and the shares that pay -->
    <div class="hp">
      <div class="hp-bar"><i :style="{ width: (beast.hp / beast.max) * 100 + '%' }" />
        <span v-for="t in ROAM_TIERS" :key="t.at" class="mark" :class="{ got: beast.hp <= beast.max * (1 - t.at) }" :style="{ left: (1 - t.at) * 100 + '%' }" />
      </div>
      <div class="row small"><span class="tnum grow">{{ fmt(beast.hp) }} / {{ fmt(beast.max) }}</span><span class="muted">{{ $t('hunt.beastKeeps') }}</span></div>
    </div>
    <div class="tiers">
      <div v-for="t in ROAM_TIERS" :key="t.at" class="tier" :class="{ got: beast.hp <= beast.max * (1 - t.at) }">
        <b>{{ Math.round(t.at * 100) }} %</b><span class="small">+{{ t.pts }} {{ $t('slayer.ptsShort') }} · {{ Object.values(t.items).reduce((a, b) => a + b, 0) }} <GameIcon name="locked-chest" :size="11" /></span>
      </div>
      <div class="tier kill" :class="{ got: beast.slain }">
        <b>{{ $t('hunt.kill') }}</b><span class="small">+{{ ROAM_KILL.pts }} {{ $t('slayer.ptsShort') }} · {{ $t('hunt.killLoot') }}</span>
      </div>
    </div>

    <!-- Where it is, and finding it there -->
    <div v-if="!beast.slain && area" class="where">
      <div class="grow">
        <div><GameIcon name="world" :size="14" /> {{ $t('hunt.seenIn', { area: area.name }) }} <span class="small faint">· {{ $t('hunt.movesIn', { time: fmtTime(Math.ceil(G.beastMovesIn(now) / 1000)) }) }}</span></div>
        <template v-if="!G.beastFound()">
          <div class="small" style="margin-top:6px">{{ $t('hunt.beastTracks', { n: tracks, max: G.beastTracksNeeded(), area: area.name }) }}</div>
          <div class="bar" style="margin-top:6px"><i :style="{ width: (tracks / G.beastTracksNeeded()) * 100 + '%' }" /></div>
        </template>
        <div v-else class="small ok-text" style="margin-top:6px"><i class="pi pi-map-marker" /> {{ $t('hunt.beastHere') }}</div>
      </div>
      <Button v-if="!G.beastFound()" :label="$t('hunt.track')" icon="pi pi-search" @click="hunt" />
      <Button v-else :label="fighting ? $t('combat.retreat') : $t('hunt.face')" :icon="fighting ? 'pi pi-flag' : 'pi pi-bolt'" :severity="fighting ? 'danger' : undefined" @click="fighting ? G.stop() : face()" />
    </div>
    <p v-else-if="beast.slain" class="small gold-text">{{ $t('hunt.slainText') }}</p>
    <Arena v-if="fighting" style="margin-top:14px" />
    <p class="small faint" style="margin:12px 0 0">{{ $t('hunt.beastHint', { n: state.lodge?.beastKills || 0 }) }}</p>
  </div>
</template>

<style scoped>
.beast { position: relative; overflow: hidden; padding: 22px; border-color: color-mix(in srgb, var(--c) 40%, var(--line)); }
.glow { position: absolute; inset: -40% -10% auto auto; width: 60%; aspect-ratio: 1; max-width: 100%; background: radial-gradient(circle, color-mix(in srgb, var(--c) 28%, transparent), transparent 65%); pointer-events: none; }
.top { gap: 16px; position: relative; }
.eyebrow { text-transform: uppercase; letter-spacing: 0.16em; color: var(--c); font-size: 11px; }
h2 { margin: 2px 0 0; font-family: var(--font-display); font-size: 28px; }
.hp { margin-top: 18px; position: relative; }
.hp-bar { position: relative; height: 22px; border-radius: 11px; background: rgba(0, 0, 0, 0.4); border: 1px solid var(--line); overflow: hidden; margin-bottom: 6px; }
.hp-bar i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #8a1c2c, #e0554b); transition: width 0.4s; }
.mark { position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255, 255, 255, 0.35); }
.mark.got { background: var(--gold); box-shadow: 0 0 8px var(--gold); }
.tiers { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.tier { padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--tint-1); display: flex; flex-direction: column; }
.tier.got { border-color: color-mix(in srgb, var(--gold) 50%, var(--line)); color: var(--gold-hi); }
.tier.kill { border-style: dashed; }
.where { display: flex; align-items: center; gap: 14px; margin-top: 16px; padding: 12px 14px; border-radius: 12px; background: var(--tint-1); border: 1px solid var(--line); flex-wrap: wrap; }
@media (max-width: 640px) { .tiers { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
