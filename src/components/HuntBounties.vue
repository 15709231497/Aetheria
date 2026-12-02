<script setup>
import { computed } from 'vue'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { MONSTERS, AREAS, monsterLevel } from '../game/data/combat.js'
import { STARS, BEAST_TRAITS, EPITHETS, EPITHET_IDS } from '../game/data/hunt.js'
import { fmt, fmtTime } from '../game/format.js'
import { modText } from '../i18n/mods.js'
import { throttled } from '../ui/throttled.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'
import Arena from './Arena.vue'

/* The wanted posters: named beasts to track down and bring in, and the trophies of the ones already taken */
const now = throttled(() => (void state.lastTick, Date.now()), 1000)
const posters = computed(() => (now.value, G.ensurePosters()))
const areaOf = id => AREAS.find(a => a.id === MONSTERS[id].area)
const fighting = id => state.activity?.kind === 'bounty' && state.activity.target === id
const trophyText = id => Object.entries(EPITHETS[id].mods).map(([k, v]) => modText(k, v)).join(' · ')
const trophies = computed(() => EPITHET_IDS.filter(id => state.lodge?.trophies?.[id]).length)
function track(p) { G.startCombat('area', p.monster); play('quest') }
function face(p) { if (G.startBounty(p.id)) play('quest') }
</script>

<template>
  <div class="bounties">
    <div class="row wrap head">
      <p class="small muted grow" style="margin:0">{{ $t('hunt.bountyIntro') }}</p>
      <span class="tag tnum">{{ $t('hunt.nextPoster', { time: fmtTime(Math.max(0, Math.ceil((state.lodge.nextPoster - now) / 1000))) }) }}</span>
    </div>
    <div class="posters">
      <div v-for="p in posters" :key="p.id" class="poster" :class="'s' + p.stars">
        <div class="wanted">{{ $t('hunt.wanted') }}</div>
        <div class="stars">{{ '★'.repeat(p.stars) }}<span>{{ '★'.repeat(3 - p.stars) }}</span></div>
        <ItemTile :icon="MONSTERS[p.monster].icon" tint="#7a2a52" size="xl" :tip="false" />
        <h4>{{ G.bountyName(p) }}</h4>
        <div class="small muted">{{ areaOf(p.monster).name }} · {{ $t('common.lvlShort', { n: monsterLevel(MONSTERS[p.monster]) }) }}</div>
        <div class="traits">
          <span v-for="tr in p.traits" :key="tr" class="tag tiny" v-tooltip.top="$t(`hunt.traits.${tr}.desc`)"><GameIcon :name="BEAST_TRAITS[tr].icon" :size="11" /> {{ $t(`hunt.traits.${tr}.name`) }}</span>
        </div>
        <div class="reward small">
          <b class="gold-text">+{{ STARS[p.stars].pts }} {{ $t('slayer.ptsShort') }}</b>
          <span>· {{ fmt(G.bountyReward(p).gold) }} {{ $t('common.gold') }}</span>
          <span v-if="G.bountyReward(p).trophy" class="trophy" v-tooltip.top="trophyText(p.epithet)"><GameIcon name="trophy" :size="11" /> {{ $t('hunt.trophyNew') }}</span>
        </div>
        <!-- Tracks first, then the lair -->
        <template v-if="!p.found">
          <div class="small">{{ $t('hunt.tracks', { n: p.tracks, max: G.posterTracks(p), monster: MONSTERS[p.monster].name }) }}</div>
          <div class="bar"><i :style="{ width: (p.tracks / G.posterTracks(p)) * 100 + '%' }" /></div>
          <Button :label="$t('hunt.track')" icon="pi pi-search" size="small" fluid @click="track(p)" />
        </template>
        <template v-else>
          <div class="small ok-text"><i class="pi pi-map-marker" /> {{ $t('hunt.lair') }}</div>
          <Button v-if="now < p.retryAt" :label="$t('hunt.retryIn', { time: fmtTime(Math.ceil((p.retryAt - now) / 1000)) })" size="small" fluid disabled />
          <Button v-else :label="fighting(p.id) ? $t('combat.retreat') : $t('hunt.face')" :icon="fighting(p.id) ? 'pi pi-flag' : 'pi pi-bolt'" :severity="fighting(p.id) ? 'danger' : undefined" size="small" fluid
            @click="fighting(p.id) ? G.stop() : face(p)" />
        </template>
        <div class="small faint tnum">{{ $t('hunt.leaves', { time: fmtTime(Math.max(0, Math.ceil((p.until - now) / 1000))) }) }}</div>
      </div>
      <p v-if="!posters.length" class="panel pad small muted">{{ $t('hunt.noPosters') }}</p>
    </div>
    <Arena v-if="state.activity?.kind === 'bounty'" style="margin-top:16px" />

    <!-- The trophy room -->
    <div class="row" style="margin:24px 0 12px">
      <div class="section-title grow" style="margin:0">{{ $t('hunt.trophyRoom') }}</div>
      <span class="tag gold tnum">{{ trophies }}/{{ EPITHET_IDS.length }}</span>
    </div>
    <div class="trophies">
      <div v-for="id in EPITHET_IDS" :key="id" class="trophy-card" :class="{ got: state.lodge?.trophies?.[id] }">
        <GameIcon :name="state.lodge?.trophies?.[id] ? 'trophy' : 'padlock'" :size="20" />
        <div class="grow">
          <b class="small">{{ state.lodge?.trophies?.[id] ? $t(`hunt.epithets.${id}`) : '???' }}</b>
          <div class="small muted">{{ trophyText(id) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.head { gap: 10px; margin-bottom: 14px; }
.posters { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 14px; }
/* A poster is a card like the rest of the game: its stars colour the frame, the glow and the title */
.poster { --c: var(--gold); position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 16px 14px; text-align: center; overflow: hidden;
  border-radius: var(--radius); background: var(--panel); border: 1px solid color-mix(in srgb, var(--c) 35%, var(--line)); }
.poster::before { content: ""; position: absolute; inset: 0 0 auto; height: 120px; background: radial-gradient(70% 100% at 50% 0%, color-mix(in srgb, var(--c) 16%, transparent), transparent); pointer-events: none; }
.poster > * { position: relative; }
.poster.s2 { --c: #e07a5f; }
.poster.s3 { --c: #e0554b; box-shadow: 0 0 26px -14px var(--c); }
.wanted { font-family: var(--font-display); font-size: 13px; letter-spacing: 0.3em; color: var(--c); text-transform: uppercase; }
.stars { color: var(--c); letter-spacing: 2px; margin-top: -4px; }
.stars span { color: var(--tint-3); }
.poster h4 { margin: 0; font-family: var(--font-display); font-size: 17px; line-height: 1.2; text-wrap: balance; }
.traits { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
.reward { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 6px; }
.trophy { color: var(--gold-hi); }
.poster .bar { width: 100%; }
.poster :deep(.p-button) { margin-top: 2px; }
.trophies { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
.trophy-card { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel); color: var(--faint); }
.trophy-card.got { color: var(--gold-hi); border-color: color-mix(in srgb, var(--gold) 40%, var(--line)); }
.trophy-card.got b { color: var(--text); }
</style>
