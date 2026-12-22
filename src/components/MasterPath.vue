<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { EMBLEMS, TASK_TYPES, LEADER_PERK, LEADER_PAY, SEAL_SHARE } from '../game/data/guilds.js'
import { ITEMS } from '../game/data/items.js'
import { AFFAIRS } from '../game/data/affairs.js'
import { fmt, fmtTime } from '../game/format.js'
import { tm } from '../i18n/index.js'
import { guildName } from '../i18n/names.js'
import { modText } from '../i18n/mods.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'
import Arena from './Arena.vue'
import EnigmaDeduction from './EnigmaDeduction.vue'
import EnigmaCipher from './EnigmaCipher.vue'
import EnigmaBeam from './EnigmaBeam.vue'
import EnigmaAstrolabe from './EnigmaAstrolabe.vue'
import EnigmaBalance from './EnigmaBalance.vue'
import EnigmaEcho from './EnigmaEcho.vue'

/* The master's path: the crossroads at the top rank, the challenge for the guild's leadership, the
   leader's standing and the seals of the guilds retired from */
const props = defineProps({ now: { type: Number, default: 0 } })
const { t } = useI18n()
const confirm = useConfirm()
const ENIGMAS = { deduction: EnigmaDeduction, cipher: EnigmaCipher, beam: EnigmaBeam, astrolabe: EnigmaAstrolabe, balance: EnigmaBalance, echo: EnigmaEcho }
const pct = v => Math.round(v * 100)

const g = computed(() => G.myGuild())
const ch = computed(() => (props.now, G.challenge()))
const leading = computed(() => g.value && G.isLeader(g.value.id))
const crossroads = computed(() => (props.now, G.atCrossroads()))
const canChallenge = computed(() => (props.now, G.canChallenge()))
const leaderElsewhere = computed(() => !!G.leaderOf() && !leading.value)

const taskText = task => tm({ key: `guilds.tasks.${task.type}`, params: { n: fmt(task.target), monster: '@monster:' + task.monster, skill: '@skill:' + task.skill, item: '@item:' + task.item } })
const taskIcon = task => (task.type === 'deliver' ? ITEMS[task.item]?.icon : TASK_TYPES[task.type].icon)
const perkLines = mods => Object.entries(mods).map(([k, v]) => modText(k, v))

/* ---------- choices ---------- */
function challenge() { if (G.startChallenge()) play('quest') }
function retire() {
  confirm.require({
    header: t('guilds.master.retire'), message: t('guilds.master.retireConfirm', { guild: guildName(g.value), share: pct(SEAL_SHARE) }), icon: 'pi pi-flag',
    acceptLabel: t('guilds.master.retire'), rejectLabel: t('common.cancel'), rejectProps: { severity: 'secondary', outlined: true },
    accept: () => { if (G.retireGuild()) play('level') },
  })
}
function giveUp() {
  confirm.require({
    header: t('guilds.master.giveUp'), message: t('guilds.master.giveUpConfirm'), icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('guilds.master.giveUp'), rejectLabel: t('common.cancel'),
    defaultFocus: 'reject', acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.giveUpChallenge(),
  })
}
function abdicate() {
  confirm.require({
    header: t('guilds.master.abdicate'), message: t('guilds.master.abdicateConfirm', { guild: guildName(g.value) }), icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('guilds.master.abdicate'), rejectLabel: t('common.cancel'),
    defaultFocus: 'reject', acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.abdicate(),
  })
}

/* ---------- the challenge ---------- */
const result = ref(null)
const wait = computed(() => (props.now, G.challengeWait()))
function answer(v) {
  const r = G.answerChallenge(v)
  if (!r) return
  result.value = r
  play(r === 'right' ? 'level' : 'bad')
}
const steps = computed(() => {
  const c = ch.value
  if (!c) return []
  return [
    { id: 'task', done: G.taskMet(c.task) },
    { id: 'wit', done: c.solved },
    { id: G.isForgeDuel() ? 'forge' : 'duel', done: c.duel.done },
  ]
})
const duelWait = computed(() => (props.now, G.duelWait()))
const forge = computed(() => ch.value?.duel.forge || null)
const forgeLeft = computed(() => (props.now, G.forgeLeft()))
function duel() {
  if (!G.startDuel()) return
  play('quest')
  if (!G.isForgeDuel()) G.toast('crossed-swords', 'guilds.master.duelBegins', { name: g.value.leader }, 'warn')
}

/* ---------- seals ---------- */
const seals = computed(() => (props.now, Object.entries(state.guilds.seals || {}).map(([id, s]) => ({ g: G.guildById(id), ...s })).filter(x => x.g)))
const sealTotals = computed(() => (props.now, perkLines(G.sealTotals())))
</script>

<template>
  <div class="master-path">
    <!-- The crossroads -->
    <div v-if="crossroads" class="panel pad crossroads">
      <h3 class="panel-title"><GameIcon name="laurel-crown" /> {{ $t('guilds.master.crossTitle') }}</h3>
      <p class="small muted" style="margin-top:-4px">{{ $t('guilds.master.crossIntro', { guild: guildName(g) }) }}</p>
      <div class="paths">
        <div class="path">
          <div class="path-head"><GameIcon name="crossed-swords" :size="22" /><b>{{ $t('guilds.master.challengeTitle') }}</b></div>
          <p class="small">{{ $t('guilds.master.challengeText', { name: g.leader }) }}</p>
          <ul class="small gains">
            <li>{{ $t('guilds.master.gainPerk', { x: LEADER_PERK }) }}</li>
            <li>{{ $t('guilds.master.gainPay', { n: pct(LEADER_PAY - 1) }) }}</li>
            <li>{{ $t('guilds.master.gainMantle') }}</li>
            <li class="cost">{{ $t('guilds.master.bound') }}</li>
          </ul>
          <Button :label="$t('guilds.master.challenge', { name: g.leader })" icon="pi pi-bolt" :disabled="!canChallenge" @click="challenge" />
          <div v-if="leaderElsewhere" class="small bad-text" style="margin-top:6px">{{ $t('guilds.master.leadsOther') }}</div>
        </div>
        <div class="path">
          <div class="path-head"><GameIcon name="laurel-crown" :size="22" /><b>{{ $t('guilds.master.retireTitle') }}</b></div>
          <p class="small">{{ $t('guilds.master.retireText') }}</p>
          <ul class="small gains">
            <li>{{ $t('guilds.master.gainSeal', { share: pct(SEAL_SHARE) }) }}</li>
            <li>{{ $t('guilds.master.gainFree') }}</li>
            <li>{{ $t('guilds.master.gainBack') }}</li>
          </ul>
          <Button :label="$t('guilds.master.retire')" icon="pi pi-flag" severity="secondary" @click="retire" />
        </div>
      </div>
    </div>

    <!-- A sealed guild taken back: the leadership can still be challenged -->
    <div v-else-if="canChallenge && G.sealOf(g.id)" class="panel pad row wrap" style="gap:12px">
      <GameIcon name="crossed-swords" :size="22" class="gold-text" />
      <span class="grow small">{{ $t('guilds.master.challengeAgain', { name: g.leader }) }}</span>
      <Button :label="$t('guilds.master.challenge', { name: g.leader })" icon="pi pi-bolt" size="small" @click="challenge" />
    </div>

    <!-- The challenge under way -->
    <div v-if="ch && g" class="panel pad">
      <h3 class="panel-title"><GameIcon name="crossed-swords" /> {{ $t('guilds.master.challengeFor', { name: g.leader }) }}</h3>
      <div class="steps">
        <span v-for="(s, i) in steps" :key="s.id" class="step" :class="{ done: s.done }"><b>{{ i + 1 }}</b> {{ $t(`guilds.master.steps.${s.id}`) }}<i v-if="s.done" class="pi pi-check" /></span>
      </div>

      <div class="small muted label">{{ $t('guilds.master.steps.task') }}</div>
      <div class="task">
        <ItemTile :icon="taskIcon(ch.task)" size="sm" :tip="false" />
        <div class="grow" style="min-width:0">
          <div>{{ taskText(ch.task) }}</div>
          <div class="bar" style="margin-top:6px"><i :style="{ width: Math.min(1, G.taskCur(ch.task) / ch.task.target) * 100 + '%' }" /></div>
          <div class="small muted tnum" style="margin-top:4px">{{ fmt(G.taskCur(ch.task)) }} / {{ fmt(ch.task.target) }}</div>
        </div>
        <i v-if="G.taskMet(ch.task)" class="pi pi-check ok-text" />
      </div>

      <div class="small muted label" style="margin-top:16px">{{ $t('guilds.master.steps.wit') }}</div>
      <div class="puzzle">
        <div class="row" style="gap:8px;margin-bottom:8px">
          <GameIcon :name="AFFAIRS[ch.kind].icon" :size="16" />
          <b>{{ $t(`affairs.kinds.${ch.kind}.name`) }}</b>
          <span v-if="ch.solved" class="tag ok"><i class="pi pi-check" /> {{ $t('guilds.trial.solved') }}</span>
        </div>
        <template v-if="!ch.solved">
          <p class="small" style="margin:0 0 12px;font-weight:700">{{ $t(`affairs.kinds.${ch.kind}.question`) }}</p>
          <div v-if="wait > 0" class="small bad-text" style="margin-bottom:10px"><i class="pi pi-hourglass" /> {{ $t('guilds.trial.wait', { time: fmtTime(Math.ceil(wait / 1000)) }) }}</div>
          <component :is="ENIGMAS[ch.enigma.kind]" :affair="ch" where="challenge" :disabled="wait > 0" @answer="answer" />
          <p v-if="result === 'wrong' && wait <= 0" class="small bad-text" style="margin:8px 0 0">{{ $t('affairs.wrong') }}</p>
        </template>
      </div>

      <div class="small muted label" style="margin-top:16px">{{ $t(`guilds.master.steps.${G.isForgeDuel() ? 'forge' : 'duel'}`) }}</div>
      <div class="duel">
        <template v-if="forge">
          <div class="small">{{ $t('guilds.master.forgeOn', { name: g.leader }) }}</div>
          <div class="task" style="margin-top:8px">
            <ItemTile :icon="taskIcon(forge.task)" size="sm" :tip="false" />
            <div class="grow" style="min-width:0">
              <div>{{ taskText(forge.task) }}</div>
              <div class="bar" style="margin-top:6px"><i :style="{ width: Math.min(1, G.taskCur(forge.task) / forge.task.target) * 100 + '%' }" /></div>
            </div>
            <span class="tag tnum"><i class="pi pi-clock" /> {{ fmtTime(Math.ceil(forgeLeft / 1000)) }}</span>
          </div>
        </template>
        <Arena v-else-if="state.activity?.kind === 'guildDuel'" />
        <template v-else>
          <p class="small muted" style="margin:0 0 10px">{{ $t(G.isForgeDuel() ? 'guilds.master.forgeText' : 'guilds.master.duelText', { name: g.leader }) }}</p>
          <div v-if="duelWait > 0" class="small bad-text" style="margin-bottom:8px"><i class="pi pi-hourglass" /> {{ $t('guilds.master.duelRetry', { time: fmtTime(Math.ceil(duelWait / 1000)) }) }}</div>
          <Button :label="$t(G.isForgeDuel() ? 'guilds.master.startForge' : 'guilds.master.startDuel', { name: g.leader })" icon="pi pi-bolt" :disabled="!G.duelOpen()" @click="duel" />
          <span v-if="!ch.solved || !G.taskMet(ch.task)" class="small faint" style="margin-inline-start:10px">{{ $t('guilds.master.duelLocked') }}</span>
        </template>
      </div>
      <div class="row" style="margin-top:14px"><span class="grow" /><Button :label="$t('guilds.master.giveUp')" severity="secondary" outlined size="small" @click="giveUp" /></div>
    </div>

    <!-- Leading the guild -->
    <div v-if="leading" class="panel pad leader">
      <div class="row wrap" style="gap:12px">
        <GameIcon name="crowned-skull" :size="28" class="gold-text" />
        <div class="grow">
          <h3 class="panel-title" style="margin:0">{{ $t('guilds.master.youLead', { guild: guildName(g) }) }}</h3>
          <div class="small muted">{{ $t('guilds.master.leadPerks', { x: LEADER_PERK, n: pct(LEADER_PAY - 1) }) }}</div>
        </div>
        <Button :label="$t('guilds.master.abdicate')" severity="secondary" outlined size="small" @click="abdicate" />
      </div>
    </div>

    <!-- Seals of the guilds retired from -->
    <div v-if="seals.length" class="panel pad">
      <h3 class="panel-title"><GameIcon name="laurel-crown" /> {{ $t('guilds.master.sealsTitle', { n: seals.length }) }}</h3>
      <div class="seals">
        <div v-for="s in seals" :key="s.g.id" class="seal" :style="{ '--c': s.g.color }" v-tooltip.top="perkLines(s.perk).join(' · ')">
          <GameIcon :name="EMBLEMS[s.g.emblem]" :size="26" />
          <span class="small">{{ guildName(s.g) }}</span>
          <span v-if="state.guilds.member === s.g.id" class="tag tiny">{{ $t('guilds.master.sealHere') }}</span>
        </div>
      </div>
      <div class="small muted label" style="margin-top:12px">{{ $t('guilds.master.sealsGive') }}</div>
      <div class="small ok-text">{{ sealTotals.join(' · ') }}</div>
    </div>
  </div>
</template>

<style scoped>
.master-path { display: flex; flex-direction: column; gap: 18px; margin-top: 18px; }
.crossroads { border-color: rgba(226, 182, 90, 0.45); background: linear-gradient(160deg, color-mix(in srgb, var(--gold) 8%, var(--panel)), var(--panel)); }
.paths { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; margin-top: 10px; }
.path { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--line); background: var(--tint-1); }
.path-head { display: flex; align-items: center; gap: 10px; color: var(--gold-hi); font-size: 16px; }
.path p { margin: 0; }
.gains { margin: 0 0 6px; padding-inline-start: 18px; color: var(--muted); }
.gains li { margin: 3px 0; }
.gains .cost { color: var(--warn); }
.path :deep(.p-button) { align-self: flex-start; margin-top: auto; }
.steps { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 16px; }
.step { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; border: 1px solid var(--line-hi); color: var(--muted); font-size: 13px; }
.step b { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--tint-3); color: var(--ink); font-size: 11px; }
.step.done { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 50%, transparent); }
.step.done b { background: var(--ok); color: #111; }
.label { margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.06em; font-size: 11px; }
.task { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--tint-1); }
.puzzle, .duel { padding: 12px 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--tint-1); }
.leader { border-color: rgba(226, 182, 90, 0.5); background: linear-gradient(120deg, color-mix(in srgb, var(--gold) 10%, var(--panel)), var(--panel)); }
.seals { display: flex; flex-wrap: wrap; gap: 10px; }
.seal { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 112px; padding: 10px 6px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--c) 45%, transparent);
  background: color-mix(in srgb, var(--c) 10%, var(--panel)); color: var(--c); text-align: center; }
.seal .small { color: var(--ink); line-height: 1.2; }
.tag.tiny { font-size: 10px; padding: 1px 6px; }
@media (max-width: 520px) { .seal { width: calc(50% - 5px); } }
</style>
