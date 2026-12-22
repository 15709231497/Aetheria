<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { G, state } from '../game/engine.js'
import { ASCEND_MIN_TOTAL } from '../game/data/ascension.js'
import { PACTS, PACT_SHARDS, RECORD_BONUS, RECORDS, MEMENTO_MAX } from '../game/data/aether.js'
import { ITEMS } from '../game/data/items.js'
import { TRIALS, TRIAL_MAP, TRIAL_SHARDS } from '../game/data/trials.js'
import { RACES, LEGACY_XP } from '../game/data/races.js'
import { fmt, fmtDec, fmtTime } from '../game/format.js'
import { modText } from '../i18n/mods.js'
import { play } from '../game/sound.js'
import GameIcon from '../components/GameIcon.vue'
import ItemTile from '../components/ItemTile.vue'
import HelpTip from '../components/HelpTip.vue'
import PastLives from '../components/PastLives.vue'
import AetherTree from '../components/AetherTree.vue'
import AetherGems from '../components/AetherGems.vue'
import AetherPaths from '../components/AetherPaths.vue'

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const asc = computed(() => state.ascension)
const preview = computed(() => G.shardsForAscension())
// The screen's tabs; the tree first for anyone who has points to spend
const tab = ref('rebirth')
const tabs = computed(() => ['rebirth', 'tree', 'gems', 'paths', 'lives'].map(v => ({ value: v, label: t(`ascension.tabs.${v}`) })))
// What multiplies the shards of this life, shown when it is more than nothing
const mults = computed(() => Object.entries(G.shardMultipliers()).filter(([, v]) => v !== 1))
const beaten = computed(() => G.recordsBeaten())
const recordText = (k, v) => (v == null ? '—' : k === 'fastest' ? fmtTime(v) : fmt(v))
const rate = computed(() => G.shardRate())
const advice = computed(() => G.rebirthAdvice())
/* ---------- pacts for the next life ---------- */
const nextWeight = computed(() => G.pactWeight(state.ascension.pactsNext))
const pactText = (p, l) => p.id === 'closed_shop' ? t('ascension.pacts.list.closed_shop.rule') : Object.entries(p.per).map(([k, v]) => k === 'monster' ? t('ascension.pacts.monster', { n: Math.round(v * l * 100) }) : modText(k, v * l)).join(' · ')
/* ---------- mementos ---------- */
const memOpts = computed(() => [{ label: t('ascension.mementos.none'), value: null }, ...Object.keys(state.inventory).filter(id => ITEMS[id] && state.inventory[id] > 0).map(id => ({ label: `${ITEMS[id].name} (${fmt(state.inventory[id])})`, value: id })).sort((a, b) => a.label.localeCompare(b.label))])
// The trial chosen for the next life (none by default)
const nextTrial = ref(null)
// The race to be born as in the next life (the same by default)
const nextRace = ref(G.raceId())
const livedAs = id => asc.value.races?.[id] || 0
const rewardText = tr => Object.entries(tr.reward).map(([k, v]) => modText(k, v)).join(' · ')
const current = computed(() => (asc.value.trial ? TRIAL_MAP[asc.value.trial] : null))
function abandon() {
  confirm.require({
    header: t('trials.abandonTitle'), message: t('trials.abandonMessage', { name: t(`trials.list.${current.value.id}.name`) }), icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('trials.abandon'), rejectLabel: t('common.cancel'), defaultFocus: 'reject', acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.giveUpTrial(),
  })
}
function resetTree() {
  confirm.require({
    header: t('ascension.resetTitle'), message: G.respecFree() ? t('ascension.resetFree') : t('ascension.resetMessage', { n: G.respecRefund() }), icon: 'pi pi-refresh',
    acceptLabel: t('ascension.resetConfirm'), rejectLabel: t('common.cancel'), rejectProps: { severity: 'secondary', outlined: true },
    accept: () => { const n = G.resetTree(); if (n) G.toast('ankh', 'ascension.refunded', { n }, 'success') },
  })
}
function breakPacts() {
  confirm.require({
    header: t('ascension.pacts.breakTitle'), message: t('ascension.pacts.breakMessage'), icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('ascension.pacts.break'), rejectLabel: t('common.cancel'), defaultFocus: 'reject', acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.breakPacts(),
  })
}
function ascend() {
  confirm.require({
    header: t('ascension.confirmTitle'),
    message: t('ascension.confirmMessage', { n: preview.value }) + (nextTrial.value ? ' ' + t('trials.confirmNext', { name: t(`trials.list.${nextTrial.value}.name`) }) : '')
      + (nextRace.value !== G.raceId() ? ' ' + t('ascension.confirmRace', { race: RACES[nextRace.value].name }) : ''),
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('ascension.ascendNow'), rejectLabel: t('common.cancel'),
    defaultFocus: 'reject', acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => {
      const n = G.ascend(nextTrial.value, nextRace.value)
      nextTrial.value = null; nextRace.value = G.raceId(); play('rare')
      const gems = state.ascension.lives.at(-1)?.gems?.length || 0
      G.toast('ankh', gems ? 'ascension.doneGems' : 'ascension.done', { n, count: state.ascension.count, gems }, 'rare')
      router.push('/')
    },
  })
}
</script>

<template>
  <div>
    <div class="banner" style="--c:#7ad7ff">
      <GameIcon class="banner-ghost" name="ankh" :size="230" />
      <ItemTile icon="ankh" tint="#3f8fbf" size="xl" :tip="false" />
      <div class="grow">
        <h1 class="banner-title">{{ $t('ascension.title') }}</h1>
        <div class="banner-desc">{{ $t('ascension.desc') }}</div>
        <div class="row wrap">
          <span class="tag arcane"><GameIcon name="crystal-growth" :size="12" /> {{ $t('ascension.shards', { n: fmt(asc.shards) }) }}</span>
          <span class="tag">{{ $t('ascension.count', { n: asc.count }) }}</span>
          <span class="tag">{{ $t('ascension.total', { n: fmt(asc.total) }) }}</span>
        </div>
      </div>
    </div>

    <SelectButton v-model="tab" :options="tabs" optionLabel="label" optionValue="value" :allowEmpty="false" class="page-tabs" style="margin-top:18px" />

    <template v-if="tab === 'rebirth'">
    <div class="two-col">
      <div class="panel pad">
        <h3 class="panel-title"><GameIcon name="ankh" /> {{ $t('ascension.ascendTitle') }} <HelpTip k="sections.ascend" /></h3>
        <template v-if="G.canAscend()">
          <div class="gain tnum">+{{ fmt(preview) }} <span class="small muted">{{ $t('ascension.shardsWord') }}</span></div>
          <div v-if="mults.length" class="row wrap" style="gap:6px;margin:6px 0">
            <span v-for="[k, v] in mults" :key="k" class="tag tnum" :class="{ ok: v > 1, bad: v < 1 }">{{ $t(`ascension.mults.${k}`) }} ×{{ fmtDec(v) }}</span>
          </div>
          <p class="small muted">{{ $t('ascension.formula') }}</p>
          <div v-if="rate" class="small" style="margin-bottom:10px">
            {{ $t('ascension.rate', { n: fmtDec(rate) }) }}
            <span v-if="advice === 'now'" class="tag gold" style="margin-inline-start:6px">{{ $t('ascension.adviceNow') }}</span>
            <span v-else-if="advice === 'rising'" class="tag" style="margin-inline-start:6px">{{ $t('ascension.adviceRising') }}</span>
          </div>
          <Button :label="$t('ascension.ascendNow')" icon="pi pi-replay" severity="danger" @click="ascend" />
        </template>
        <template v-else>
          <p class="muted" style="margin-top:0">{{ $t('ascension.locked', { n: ASCEND_MIN_TOTAL }) }}</p>
          <div class="bar thick"><i :style="{ width: Math.min(1, G.totalLevel() / ASCEND_MIN_TOTAL) * 100 + '%' }" /></div>
          <div class="small muted tnum" style="margin-top:6px">{{ G.totalLevel() }} / {{ ASCEND_MIN_TOTAL }}</div>
        </template>
      </div>
      <div class="panel pad">
        <h3 class="panel-title"><GameIcon name="trophy" /> {{ $t('ascension.records.title') }}</h3>
        <div v-for="k in RECORDS" :key="k" class="rec-row small">
          <span class="grow muted">{{ $t(`ascension.records.${k}`) }}</span>
          <span class="tnum">{{ recordText(k, asc.records?.[k]) }}</span>
          <span v-if="beaten.includes(k)" class="tag ok tiny">{{ $t('ascension.records.beaten') }}</span>
        </div>
        <p class="small faint" style="margin:8px 0 0">{{ $t('ascension.records.hint', { n: Math.round(RECORD_BONUS * 100) }) }}</p>
        <div class="small" style="margin-top:12px"><b class="ok-text">{{ $t('ascension.keepLabel') }}</b> <span class="muted">{{ $t('ascension.keep') }}</span></div>
        <div class="small" style="margin-top:6px"><b class="bad-text">{{ $t('ascension.loseLabel') }}</b> <span class="muted">{{ $t('ascension.lose') }}</span></div>
      </div>
    </div>

    <!-- Mementos: what this life hands to the next -->
    <template v-if="G.mementoSlots()">
      <div class="section-title" style="margin-top:26px">{{ $t('ascension.mementos.title') }}</div>
      <p class="small muted" style="margin-top:0">{{ $t('ascension.mementos.intro', { n: fmt(MEMENTO_MAX) }) }}</p>
      <div class="memento-row">
        <div v-for="i in G.mementoSlots()" :key="i" class="panel pad memento">
          <ItemTile v-if="asc.mementos?.[i - 1]" :item="asc.mementos[i - 1]" size="sm" />
          <GameIcon v-else name="hourglass" :size="22" class="faint" />
          <Select :modelValue="asc.mementos?.[i - 1] || null" :options="memOpts" optionLabel="label" optionValue="value" filter size="small" class="grow" :placeholder="$t('ascension.mementos.none')" @update:modelValue="v => G.setMemento(i - 1, v)" />
        </div>
      </div>
    </template>

    <!-- Pacts for the next life -->
    <div class="row wrap" style="margin-top:26px;gap:10px">
      <div class="section-title grow" style="margin:0">{{ $t('ascension.pacts.title') }}</div>
      <span v-if="G.pactsOpen()" class="tag gold tnum">{{ $t('ascension.pacts.weight', { n: nextWeight, x: fmtDec(1 + nextWeight * PACT_SHARDS) }) }}</span>
    </div>
    <p v-if="!G.pactsOpen()" class="panel pad small muted"><i class="pi pi-lock" /> {{ $t('ascension.pacts.locked', { n: 5 }) }}</p>
    <template v-else>
      <p class="small muted" style="margin-top:8px">{{ $t('ascension.pacts.intro', { n: Math.round(PACT_SHARDS * 100) }) }}</p>
      <div v-if="G.pactWeight()" class="panel pad pact-now small">
        {{ $t('ascension.pacts.now', { n: G.pactWeight() }) }}
        <Button :label="$t('ascension.pacts.break')" size="small" severity="secondary" text @click="breakPacts" />
      </div>
      <div class="grid-cards">
        <div v-for="p in PACTS" :key="p.id" class="card pact" :class="{ on: G.pactLevel(p.id, true) }">
          <div class="row">
            <ItemTile :icon="p.icon" tint="#8a1c2c" size="sm" :tip="false" />
            <b class="grow">{{ $t(`ascension.pacts.list.${p.id}.name`) }}</b>
            <span class="tag tiny">{{ $t('ascension.pacts.perLevel', { n: p.weight }) }}</span>
          </div>
          <div class="small muted" style="margin-top:6px">{{ pactText(p, Math.max(1, G.pactLevel(p.id, true))) }}</div>
          <div class="levels">
            <button v-for="l in p.max + 1" :key="l" :class="{ on: G.pactLevel(p.id, true) === l - 1 }" @click="G.setNextPact(p.id, l - 1)">{{ l - 1 === 0 ? $t('ascension.pacts.off') : l - 1 }}</button>
          </div>
        </div>
      </div>
    </template>

    <!-- The race of the next life; every race a life is completed with leaves a legacy -->
    <div class="row wrap" style="margin-top:26px;gap:10px">
      <div class="section-title grow" style="margin:0">{{ $t('ascension.raceTitle') }}</div>
      <span class="tag arcane">{{ $t('ascension.legacy', { n: Math.round(G.raceLegacy() * 100), max: Object.keys(RACES).length * Math.round(LEGACY_XP * 100) }) }}</span>
    </div>
    <p class="small muted" style="margin-top:8px">{{ $t('ascension.raceIntro', { n: Math.round(LEGACY_XP * 100) }) }}</p>
    <div class="grid-cards">
      <button v-for="(ra, id) in RACES" :key="id" class="card trial" :class="{ on: nextRace === id }" :style="{ '--c': ra.color }" :aria-pressed="nextRace === id" @click="nextRace = id">
        <div class="row">
          <ItemTile :icon="ra.icon" :tint="ra.color" size="sm" :tip="false" />
          <b class="grow">{{ ra.name }}</b>
          <span v-if="id === G.raceId()" class="tag">{{ $t('ascension.raceNow') }}</span>
          <span v-else-if="livedAs(id)" class="tag ok"><i class="pi pi-check" /> {{ livedAs(id) === 1 ? $t('ascension.raceLivedOne') : $t('ascension.raceLived', { n: livedAs(id) }) }}</span>
        </div>
        <div class="small muted" style="margin-top:6px">{{ $t(`races.${id}.trait`) }}: {{ $t(`races.${id}.traitText`) }}</div>
      </button>
    </div>

    <!-- Trials: a rule for the next life, and a lasting bonus for living it through -->
    <div class="section-title" style="margin-top:26px">{{ $t('trials.title') }} <HelpTip k="sections.trials" /></div>
    <p class="small muted" style="margin-top:0">{{ $t('trials.intro', { x: fmtDec(TRIAL_SHARDS) }) }}</p>
    <div v-if="current" class="panel pad trial-now" :style="{ '--c': current.color }">
      <div class="row">
        <ItemTile :icon="current.icon" :tint="current.color" size="md" :tip="false" />
        <div class="grow">
          <div class="small muted">{{ $t('trials.current') }}</div>
          <b>{{ $t(`trials.list.${current.id}.name`) }}</b>
          <div class="small muted">{{ $t(`trials.list.${current.id}.rule`) }}</div>
        </div>
        <Button :label="$t('trials.abandon')" icon="pi pi-times" size="small" severity="secondary" outlined @click="abandon" />
      </div>
      <p class="small" style="margin:10px 0 0">{{ $t('trials.whenDone', { x: fmtDec(TRIAL_SHARDS), reward: rewardText(current) }) }}</p>
    </div>
    <div class="grid-cards">
      <button class="card trial" :class="{ on: !nextTrial }" @click="nextTrial = null">
        <b>{{ $t('trials.none') }}</b>
        <div class="small muted">{{ $t('trials.noneDesc') }}</div>
      </button>
      <button v-for="tr in TRIALS" :key="tr.id" class="card trial" :class="{ on: nextTrial === tr.id }" :style="{ '--c': tr.color }" @click="nextTrial = tr.id">
        <div class="row">
          <ItemTile :icon="tr.icon" :tint="tr.color" size="sm" :tip="false" />
          <b class="grow">{{ $t(`trials.list.${tr.id}.name`) }}</b>
          <span v-if="G.trialDone(tr.id)" class="tag ok"><i class="pi pi-check" /> {{ $t('trials.done') }}</span>
        </div>
        <div class="small muted" style="margin-top:6px">{{ $t(`trials.list.${tr.id}.rule`) }}</div>
        <div class="small ok-text" style="margin-top:6px">{{ $t('trials.reward', { reward: rewardText(tr) }) }}</div>
      </button>
    </div>
    <p class="small faint">{{ $t('trials.pickHint') }}</p>

    </template>

    <template v-else-if="tab === 'tree'">
      <div class="row" style="margin-bottom:12px">
        <p class="small muted grow" style="margin:0">{{ $t('ascension.tree.intro') }}</p>
        <Button :label="$t('ascension.resetTree')" icon="pi pi-refresh" size="small" severity="secondary" outlined :disabled="!G.treeSpent()" @click="resetTree" />
      </div>
      <AetherTree />
    </template>
    <AetherGems v-else-if="tab === 'gems'" />
    <AetherPaths v-else-if="tab === 'paths'" />

    <template v-else>
    <div class="section-title" style="margin-top:26px">{{ $t('ascension.lives.title') }}</div>
    <p class="small muted" style="margin-top:0">{{ $t('ascension.lives.intro') }}</p>
    <PastLives />
    </template>
  </div>
</template>

<style scoped>
.trial { text-align: start; font: inherit; color: inherit; cursor: pointer; }
.trial.on { border-color: var(--c, var(--gold)); box-shadow: inset 0 0 0 1px var(--c, var(--gold)); }
.trial-now { margin-bottom: 14px; border-color: color-mix(in srgb, var(--c) 50%, var(--line)); }
.gain { font-family: var(--font-display); font-size: 40px; color: var(--sky); line-height: 1.1; }
.rec-row { display: flex; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--line); }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
.tag.bad { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 40%, transparent); }
.memento-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
.memento { display: flex; align-items: center; gap: 10px; }
.memento :deep(.p-select) { min-width: 0; }
.pact.on { border-color: #c0392b; box-shadow: inset 0 0 0 1px #c0392b; }
.pact-now { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; border-color: color-mix(in srgb, var(--warn) 45%, var(--line)); }
.levels { display: flex; border: 1px solid var(--line-hi); border-radius: 999px; overflow: hidden; margin-top: 10px; align-self: flex-start; width: max-content; }
.levels button { padding: 4px 12px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 12px; cursor: pointer; }
.levels button.on { background: rgba(192, 57, 43, 0.25); color: #ff9c8f; }
</style>
