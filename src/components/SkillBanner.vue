<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { useConfirm } from 'primevue/useconfirm'
import { help } from '../ui/tips.js'
import { G, state } from '../game/engine.js'
import { SKILLS, MAX_LEVEL } from '../game/data/skills.js'
import { PRESTIGE } from '../game/data/progression.js'
import { fmt, pct } from '../game/format.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'

const props = defineProps({ skill: { type: String, required: true } })
const { t } = useI18n()
const confirm = useConfirm()
const s = computed(() => SKILLS[props.skill])
const lvl = computed(() => G.level(props.skill))
const prestige = computed(() => G.prestigeOf(props.skill))
// The best prestige reached in any life keeps paying after rebirth
const legacy = computed(() => G.prestigeLegacy(props.skill))
const legacyTip = () => t('prestige.legacyTip', { n: legacy.value, xp: Math.round(legacy.value * PRESTIGE.legacyXp * 100), speed: +(legacy.value * PRESTIGE.legacySpeed * 100).toFixed(1) })

// The speed tag explains itself: every source and what it adds
const speedTip = () => help('skill.speed', {}, G.speedSources(props.skill).map(x => ({ text: t('speedSrc.' + x.id) + ': ' + (x.v > 0 ? '+' : '') + pct(x.v, 1), kind: x.v < 0 ? 'bad' : '' })))
function askPrestige() {
  confirm.require({
    header: t('prestige.title', { skill: s.value.name }),
    message: t('prestige.message', {
      lvl: props.skill === 'hitpoints' ? 10 : 1, xp: PRESTIGE.xpPerLevel * 100, speed: PRESTIGE.speedPerLevel * 100, global: PRESTIGE.globalXp * 100,
    }) + ' ' + t('prestige.legacyNote', { xp: PRESTIGE.legacyXp * 100, speed: PRESTIGE.legacySpeed * 100 }),
    icon: 'pi pi-star',
    acceptLabel: t('prestige.confirm'),
    rejectLabel: t('common.cancel'),
    rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.doPrestige(props.skill) && G.toast('sparkles', 'prestige.done', { n: G.prestigeOf(props.skill), skill: '@skill:' + props.skill }, 'success'),
  })
}
</script>

<template>
  <div class="banner" :style="{ '--c': s.color }">
    <GameIcon class="banner-ghost" :name="s.icon" :size="230" />
    <ItemTile :icon="s.icon" :tint="s.color" size="xl" :tip="false" />
    <div class="grow">
      <div class="row wrap">
        <h1 class="banner-title">{{ s.name }}</h1>
        <span v-if="prestige" class="stars" :class="{ maxed: G.prestigeMaxed(skill) }" v-tooltip.top="$t('prestige.badge', { n: prestige, max: PRESTIGE.max })"><GameIcon v-for="i in Math.min(prestige, 5)" :key="i" name="sparkles" :size="16" /><b v-if="prestige > 5">×{{ prestige }}</b></span>
      </div>
      <div class="banner-desc">{{ s.desc }}</div>
      <div class="bar thick" :style="{ '--c': s.color }"><i :style="{ width: G.levelProgress(skill) * 100 + '%' }" /></div>
      <div class="row wrap small muted tnum" style="margin-top:7px;gap:4px 10px">
        <span class="grow">{{ fmt(state.skills[skill].xp) }} XP</span>
        <span v-if="lvl < MAX_LEVEL">{{ $t('skill.xpToNext', { xp: fmt(G.xpToNext(skill)), level: lvl + 1 }) }}</span>
        <span v-else class="gold-text">{{ $t('skill.maxLevel') }}</span>
      </div>
      <div class="row wrap" style="margin-top:10px">
        <span class="tag gold" v-tooltip.top="() => help('skill.xp')">XP ×{{ G.xpMult(skill).toFixed(2) }}</span>
        <span class="tag arcane" v-tooltip.top="speedTip">{{ $t('skill.speed') }} ×{{ G.speedFactor(skill).toFixed(2) }}</span>
        <span v-if="legacy" class="tag legacy" v-tooltip.top="legacyTip"><GameIcon name="ankh" :size="12" /> {{ $t('prestige.legacy', { n: legacy }) }}</span>
        <span v-if="skill === 'agility'" class="tag ok">{{ $t('skill.agilityBonus', { v: pct(lvl * 0.002, 1) }) }}</span>
      </div>
    </div>
    <div class="stack" style="align-items:flex-end;text-align:end">
      <div><div class="lvl-label">{{ $t('common.level') }}</div><div class="lvl-big">{{ lvl }}</div></div>
      <Button v-if="G.canPrestige(skill)" :label="$t('prestige.button')" icon="pi pi-star" size="small" v-tooltip.left="$t('prestige.left', { n: PRESTIGE.max - prestige })" @click="askPrestige" />
      <span v-else-if="G.prestigeMaxed(skill)" class="tag gold max-tag" v-tooltip.left="$t('prestige.maxTip', { n: PRESTIGE.max })"><GameIcon name="sparkles" :size="13" /> {{ $t('prestige.max') }}</span>
    </div>
  </div>
</template>

<style scoped>
.tag.legacy { display: inline-flex; align-items: center; gap: 5px; color: #c9a8ff; border-color: rgba(179, 140, 255, 0.35); background: rgba(179, 140, 255, 0.1); }
.stars.maxed { color: var(--gold-hi); filter: drop-shadow(0 0 6px rgba(226, 182, 90, 0.6)); }
.max-tag { box-shadow: 0 0 14px -4px var(--gold); }
</style>
