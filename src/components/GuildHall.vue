<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { EMBLEMS, ROLE_ICONS } from '../game/data/guilds.js'
import { HALL_ROOMS, HALL_MAX, HALL_STORE_HOURS, JOB_HOURS, MEMBER_MAX_LEVEL, ROOM_EFFECT, memberXpFor, lineOf } from '../game/data/guildHall.js'
import { ITEMS } from '../game/data/items.js'
import { fmt, fmtTime } from '../game/format.js'
import { guildName } from '../i18n/names.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ItemTile from './ItemTile.vue'
import Arena from './Arena.vue'

/* The guild hall of the guild the hero leads: its rooms, the treasury and the workshop, and the members
   sent out on jobs */
const props = defineProps({ now: { type: Number, default: 0 } })
const { t } = useI18n()
const g = computed(() => G.guildById(G.leaderOf()))
const hall = computed(() => (props.now, G.hall()))
const pct = v => Math.round(v * 100)
const level = id => (props.now, G.hallRoom(id))

/* ---------- rooms ---------- */
// What a room does now and at its next level, in a line each
function effectText(id, l) {
  const e = ROOM_EFFECT[id](l, G.heroLevel())
  switch (id) {
    case 'contracts': return t('guilds.hall.fx.contracts', { pay: pct(e.pay), n: 3 + e.slots })
    case 'treasury': return t('guilds.hall.fx.treasury', { gold: fmt(e.gold), marks: e.marks })
    case 'archive': return t(e.freeHint ? 'guilds.hall.fx.archiveHint' : 'guilds.hall.fx.archive', { sooner: pct(e.sooner), reward: pct(e.reward) })
    case 'workshop': return t('guilds.hall.fx.workshop', { n: e.perHour, item: ITEMS[G.workshopMakes()]?.name || '' })
    case 'barracks': return t('guilds.hall.fx.barracks', { n: e.members, xp: pct(e.xp) })
    case 'banners': return t('guilds.hall.fx.banners', { n: e.room })
  }
  return ''
}
function build(id) {
  if (!G.buildHall(id)) return
  play('quest')
  G.toast(HALL_ROOMS.find(r => r.id === id).icon, 'guilds.hall.built', { room: t(`guilds.hall.rooms.${id}.name`), n: level(id) }, 'success')
}
const costParts = id => {
  const c = G.hallCost(id)
  return c ? [`${fmt(c.gold)} ${t('common.gold')}`, `${c.marks} ${t('guilds.marks').toLowerCase()}`, ...Object.entries(c.items).map(([k, n]) => `${n}× ${ITEMS[k].name}`)] : []
}

/* ---------- treasury and workshop ---------- */
const treasury = computed(() => (props.now, G.treasuryStored()))
const workshop = computed(() => (props.now, G.workshopStored()))
function collectTreasury() {
  const r = G.collectTreasury()
  if (r?.gold || r?.marks) { play('coin'); G.toast('locked-chest', 'guilds.hall.treasuryGot', { gold: fmt(r.gold), marks: r.marks }, 'success') }
}
function collectWorkshop() {
  const r = G.collectWorkshop()
  if (r) { play('coin'); G.toast(ITEMS[r.item].icon, 'guilds.hall.workshopGot', { n: r.n, item: '@item:' + r.item }, 'success') }
}

/* ---------- renown, rivals and the league ---------- */
const tier = computed(() => (props.now, G.tierProgress()))
const rival = computed(() => (props.now, G.ensureRival()))
const league = computed(() => (props.now, G.ensureLeague()))
const table = computed(() => (props.now, G.leagueTable()))
const myPlace = computed(() => table.value.find(r => r.g.id === g.value?.id)?.place || 0)
const gap = computed(() => G.leagueGap(table.value))
// The top of the table, and the hero's guild with its neighbours when it is further down
const shown = computed(() => {
  const t = table.value, i = t.findIndex(r => r.mine)
  if (i < 7) return t.slice(0, 8)
  return [...t.slice(0, 5), null, ...t.slice(i - 1, i + 2)]
})
function defend() { if (G.defendSeat()) play('quest') }
function claimLeague() {
  const r = G.claimLeague()
  if (r) { play('level'); G.toast('laurel-crown', 'guilds.league.claimed', { place: r.place, marks: r.marks }, 'success') }
}

/* ---------- members ---------- */
const members = computed(() => (props.now, hall.value?.members || []))
const slots = computed(() => (props.now, G.memberSlots()))
const showRecruit = ref(false)
const recruitable = computed(() => (props.now, G.recruitable()))
const hours = ref({})
const pick = i => hours.value[i] || 4
function recruit(name) { if (G.recruit(name)) { play('quest'); showRecruit.value = members.value.length < slots.value } }
function send(i) { if (G.sendMember(i, pick(i))) play('quest') }
const yieldText = y => [y.gold ? `${fmt(y.gold)} ${t('common.gold')}` : '', ...Object.entries(y.items).map(([k, n]) => `${n}× ${ITEMS[k].name}`)].filter(Boolean).join(' · ')
function claim(i) {
  const r = G.claimJob(i)
  if (!r) return
  play(r.haul ? 'level' : 'coin')
  G.toast('swords-emblem', r.haul ? 'guilds.hall.haul' : 'guilds.hall.jobGot', { name: members.value[i]?.name || '', what: yieldText(r) }, r.haul ? 'rare' : 'success')
}
const readyJobs = computed(() => members.value.filter(m => m.job && props.now >= m.job.end).length)
function claimAll() {
  const list = G.claimAllJobs()
  if (list.length) { play('coin'); G.toast('swords-emblem', 'guilds.hall.allBack', { n: list.length }, 'success') }
}
</script>

<template>
  <div v-if="g && hall" class="hall">
    <div class="banner" :style="{ '--c': g.color }">
      <GameIcon class="banner-ghost" name="castle" :size="230" />
      <ItemTile :icon="EMBLEMS[g.emblem]" :tint="g.color" size="xl" :tip="false" />
      <div class="grow">
        <h1 class="banner-title">{{ $t('guilds.hall.title', { guild: guildName(g) }) }}</h1>
        <div class="banner-desc">{{ $t('guilds.hall.intro') }}</div>
        <div class="row wrap">
          <span class="tag gold">{{ $t('guilds.hall.levels', { n: G.hallLevelTotal(), max: HALL_ROOMS.length * HALL_MAX }) }}</span>
          <span class="tag">{{ $t('guilds.hall.membersTag', { n: members.length, max: slots }) }}</span>
          <span class="tag tnum"><GameIcon name="star-medal" :size="12" /> {{ fmt(state.guilds.marks) }}</span>
        </div>
      </div>
    </div>

    <!-- A rival challenges for the seat -->
    <div v-if="rival" class="panel pad rival">
      <div class="row wrap" style="gap:12px">
        <GameIcon name="crossed-swords" :size="26" class="warn-text" />
        <div class="grow">
          <h3 class="panel-title" style="margin:0">{{ $t(rival.fallen ? 'guilds.league.rivalBackTitle' : 'guilds.league.rivalTitle', { name: rival.name }) }}</h3>
          <div class="small muted">{{ $t(rival.fallen ? 'guilds.league.rivalBackText' : 'guilds.league.rivalText', { name: rival.name, time: fmtTime(Math.ceil(G.rivalLeft(now) / 1000)) }) }}</div>
        </div>
        <Button v-if="!rival.forge && !G.rivalFighting()" :label="$t('guilds.league.defend')" icon="pi pi-shield" @click="defend" />
      </div>
      <Arena v-if="G.rivalFighting()" style="margin-top:12px" />
      <div v-if="rival.forge" class="small" style="margin-top:10px">
        {{ $t('guilds.master.forgeOn', { name: rival.name }) }}
        <div class="bar" style="margin-top:6px"><i :style="{ width: Math.min(1, G.taskCur(rival.forge.task) / rival.forge.task.target) * 100 + '%' }" /></div>
        <span class="small faint tnum"><i class="pi pi-clock" /> {{ fmtTime(Math.ceil(G.rivalForgeLeft() / 1000)) }}</span>
      </div>
    </div>

    <!-- Renown and the weekly league -->
    <div class="two-col">
      <div class="panel pad">
        <h3 class="panel-title"><GameIcon name="laurel-crown" /> {{ $t('guilds.league.renownTitle') }}</h3>
        <div class="row small"><span class="muted grow">{{ $t('guilds.tier', { n: g.tier }) }}</span><b class="tnum">{{ fmt(G.hallRenown()) }}</b></div>
        <template v-if="tier">
          <div class="bar thick" style="margin:8px 0"><i :style="{ width: Math.min(1, (tier.have - tier.from) / (tier.need - tier.from)) * 100 + '%' }" /></div>
          <div class="small muted">{{ $t('guilds.league.toTier', { n: fmt(tier.need), tier: g.tier + 1 }) }}</div>
        </template>
        <div v-else class="small gold-text" style="margin-top:6px">{{ $t('guilds.league.topTier') }}</div>
        <div class="small faint" style="margin-top:8px">{{ $t('guilds.league.renownHint') }}</div>
      </div>
      <div class="panel pad">
        <h3 class="panel-title"><GameIcon name="trophy" /> {{ $t('guilds.league.title') }}</h3>
        <div v-if="league?.result && !league.result.claimed" class="row wrap result" style="gap:10px">
          <span class="grow small">{{ $t('guilds.league.lastWeek', { place: league.result.place }) }}<template v-if="league.owed?.length"> · {{ $t('guilds.league.owed', { n: league.owed.length }) }}</template></span>
          <Button :label="$t('guilds.league.claim')" size="small" @click="claimLeague" />
        </div>
        <div class="small muted">{{ $t('guilds.league.now', { place: myPlace, time: fmtTime(Math.ceil(G.leagueEndsIn(now) / 1000)) }) }}</div>
        <div class="small gap" :class="gap ? 'warn-text' : 'gold-text'">{{ gap ? $t('guilds.league.gap', { n: fmt(gap.need), place: gap.place, guild: guildName(gap.guild) }) : $t('guilds.league.leading') }}</div>
        <div class="league">
          <template v-for="(r, i) in shown" :key="r ? r.g.id : 'gap' + i">
            <div v-if="!r" class="league-dots">⋯</div>
            <div v-else class="league-row" :class="{ me: r.mine }">
              <b class="tnum place">{{ r.place }}</b>
              <span class="move tnum" :class="r.moved > 0 ? 'up' : r.moved < 0 ? 'down' : ''">{{ r.moved > 0 ? '▲' + r.moved : r.moved < 0 ? '▼' + -r.moved : '' }}</span>
              <GameIcon :name="EMBLEMS[r.g.emblem]" :size="14" :style="{ color: r.g.color }" />
              <span class="grow name">{{ guildName(r.g) }}</span>
              <span v-if="r.shadow" class="tag tiny shadow" v-tooltip.top="$t('guilds.league.shadowTip')">{{ $t('guilds.league.shadow') }}</span>
              <span class="small tnum gain">+{{ fmt(r.gain) }}</span>
            </div>
          </template>
        </div>
        <div class="small faint" style="margin-top:8px">{{ $t('guilds.league.rewardsHint') }}</div>
      </div>
    </div>

    <!-- What fills on its own -->
    <div class="two-col">
      <div class="panel pad store">
        <h3 class="panel-title"><GameIcon name="locked-chest" /> {{ $t('guilds.hall.rooms.treasury.name') }}</h3>
        <template v-if="level('treasury')">
          <div class="row wrap" style="gap:8px">
            <span class="tag gold tnum"><GameIcon name="two-coins" :size="12" /> {{ fmt(treasury.gold) }}</span>
            <span class="tag tnum"><GameIcon name="star-medal" :size="12" /> {{ treasury.marks }}</span>
            <span class="grow" />
            <Button :label="$t('guilds.hall.collect')" size="small" :disabled="!treasury.gold && !treasury.marks" @click="collectTreasury" />
          </div>
          <div class="small faint" style="margin-top:8px">{{ $t('guilds.hall.storeHint', { h: HALL_STORE_HOURS }) }}</div>
        </template>
        <p v-else class="small muted" style="margin:0">{{ $t('guilds.hall.buildFirst') }}</p>
      </div>
      <div class="panel pad store">
        <h3 class="panel-title"><GameIcon name="anvil-impact" /> {{ $t('guilds.hall.rooms.workshop.name') }}</h3>
        <template v-if="level('workshop')">
          <div class="row wrap" style="gap:10px">
            <ItemTile :item="G.workshopMakes()" :qty="workshop" size="sm" />
            <span class="small grow">{{ $t(`guilds.hall.lines.${lineOf(g)}`) }}</span>
            <Button :label="$t('guilds.hall.collect')" size="small" :disabled="!workshop" @click="collectWorkshop" />
          </div>
          <div class="small faint" style="margin-top:8px">{{ $t('guilds.hall.storeHint', { h: HALL_STORE_HOURS }) }}</div>
        </template>
        <p v-else class="small muted" style="margin:0">{{ $t('guilds.hall.buildFirst') }}</p>
      </div>
    </div>

    <!-- The rooms -->
    <div class="section-title" style="margin-top:22px">{{ $t('guilds.hall.roomsTitle') }}</div>
    <div class="rooms">
      <div v-for="r in HALL_ROOMS" :key="r.id" class="card room" :class="{ built: level(r.id) > 0 }">
        <div class="row" style="gap:10px;align-items:flex-start">
          <ItemTile :icon="r.icon" :tint="level(r.id) ? g.color : null" size="sm" :tip="false" />
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ $t(`guilds.hall.rooms.${r.id}.name`) }}</div>
            <div class="small muted">{{ $t(`guilds.hall.rooms.${r.id}.desc`) }}</div>
          </div>
          <span class="tag tnum">{{ level(r.id) }}/{{ HALL_MAX }}</span>
        </div>
        <div class="pips"><span v-for="i in HALL_MAX" :key="i" :class="{ on: i <= level(r.id) }" /></div>
        <div v-if="level(r.id)" class="small ok-text">{{ effectText(r.id, level(r.id)) }}</div>
        <template v-if="level(r.id) < HALL_MAX">
          <div class="small faint" style="margin-top:4px">{{ $t('guilds.hall.next') }}: {{ effectText(r.id, level(r.id) + 1) }}</div>
          <div class="small cost">{{ costParts(r.id).join(' · ') }}</div>
          <Button :label="level(r.id) ? $t('guilds.hall.upgrade') : $t('guilds.hall.build')" size="small" :disabled="!G.canBuildHall(r.id)" @click="build(r.id)" />
        </template>
        <div v-else class="small gold-text">{{ $t('guilds.hall.maxed') }}</div>
      </div>
    </div>

    <!-- Members -->
    <div class="row" style="margin:24px 0 12px;gap:10px">
      <div class="section-title grow" style="margin:0">{{ $t('guilds.hall.membersTitle', { n: members.length, max: slots }) }}</div>
      <Button v-if="readyJobs > 1" :label="$t('guilds.hall.claimAll', { n: readyJobs })" size="small" @click="claimAll" />
      <Button v-if="members.length < slots" :label="$t('guilds.hall.recruit')" icon="pi pi-user-plus" size="small" severity="secondary" @click="showRecruit = !showRecruit" />
    </div>
    <p class="small muted" style="margin-top:-6px">{{ $t('guilds.hall.membersIntro') }}</p>

    <div v-if="showRecruit && members.length < slots" class="panel pad recruit">
      <div v-for="m in recruitable" :key="m.name" class="recruit-row">
        <GameIcon :name="ROLE_ICONS[m.role] || 'person'" :size="16" />
        <span class="grow"><b>{{ m.name }}</b> <span class="small muted">· {{ $t(`roles.${m.role}.name`) }}</span> <span v-if="m.former" class="tag tiny gold">{{ $t('guilds.fallen.former') }}</span></span>
        <Button :label="$t('guilds.hall.take')" size="small" @click="recruit(m.name)" />
      </div>
      <p v-if="!recruitable.length" class="small muted" style="margin:0">{{ $t('guilds.hall.noneLeft') }}</p>
    </div>

    <div v-if="members.length" class="grid-wide">
      <div v-for="(m, i) in members" :key="m.name" class="card member">
        <div class="row" style="gap:10px">
          <ItemTile :icon="ROLE_ICONS[m.role] || 'person'" :tint="g.color" size="sm" :tip="false" />
          <div class="grow" style="min-width:0">
            <div class="card-name" style="font-size:15px">{{ m.name }}</div>
            <div class="small muted">{{ $t(`roles.${m.role}.name`) }} · {{ $t('common.levelN', { n: m.lvl }) }}</div>
          </div>
          <span class="tag tiny" v-tooltip.top="$t(`guilds.hall.traits.${m.trait}.desc`)">{{ $t(`guilds.hall.traits.${m.trait}.name`) }}</span>
        </div>
        <div v-if="m.lvl < MEMBER_MAX_LEVEL" class="bar" style="margin:8px 0 2px"><i :style="{ width: (m.xp / memberXpFor(m.lvl)) * 100 + '%' }" /></div>
        <!-- On a job, or waiting for one -->
        <template v-if="m.job">
          <div class="small" style="margin-top:8px">{{ $t('guilds.hall.away', { h: m.job.hours }) }}</div>
          <div class="bar thin" style="margin:6px 0"><i :style="{ width: Math.min(1, (now - m.job.start) / (m.job.end - m.job.start)) * 100 + '%' }" /></div>
          <Button v-if="now >= m.job.end" :label="$t('guilds.hall.claim')" size="small" @click="claim(i)" />
          <span v-else class="small faint tnum"><i class="pi pi-clock" /> {{ fmtTime(Math.ceil(G.jobLeft(m, now) / 1000)) }}</span>
        </template>
        <template v-else>
          <div class="hours">
            <button v-for="h in JOB_HOURS" :key="h" :class="{ on: pick(i) === h }" @click="hours[i] = h">{{ $t('guilds.hall.hours', { h }) }}</button>
          </div>
          <div class="small faint brings">{{ $t('guilds.hall.brings') }}: {{ yieldText(G.jobPreview(m, pick(i))) }}</div>
          <div class="row" style="gap:8px">
            <Button :label="$t('guilds.hall.send')" icon="pi pi-send" size="small" @click="send(i)" />
            <Button icon="pi pi-times" size="small" severity="secondary" text :aria-label="$t('guilds.hall.dismiss')" v-tooltip.top="$t('guilds.hall.dismiss')" @click="G.dismissMember(i)" />
          </div>
        </template>
      </div>
    </div>
    <div v-else class="panel pad empty small muted">{{ $t('guilds.hall.noMembers') }}</div>
  </div>
</template>

<style scoped>
.hall { display: flex; flex-direction: column; gap: 18px; }
.store .tag { font-size: 13px; }
.rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
.room { display: flex; flex-direction: column; gap: 6px; }
.room :deep(.p-button) { align-self: flex-start; margin-top: 6px; }
.room.built { border-color: color-mix(in srgb, var(--gold) 30%, var(--line)); }
.pips { display: flex; gap: 4px; margin: 4px 0; }
.pips span { flex: 1; height: 5px; border-radius: 3px; background: var(--tint-3); }
.pips span.on { background: var(--gold); }
.cost { color: var(--muted); }
.recruit { display: flex; flex-direction: column; gap: 8px; }
.recruit-row { display: flex; align-items: center; gap: 10px; padding: 6px 4px; border-bottom: 1px solid var(--line); }
.recruit-row:last-child { border-bottom: 0; }
.member { display: flex; flex-direction: column; gap: 6px; }
.hours { display: flex; border: 1px solid var(--line-hi); border-radius: 999px; overflow: hidden; align-self: flex-start; margin-top: 8px; }
.hours button { padding: 5px 12px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 12px; cursor: pointer; }
.hours button.on { background: var(--tint-3); color: var(--gold-hi); }
.brings { line-height: 1.35; }
.bar.thin { height: 5px; }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
.empty { text-align: center; }
.rival { border-color: color-mix(in srgb, var(--warn) 50%, var(--line)); background: linear-gradient(120deg, color-mix(in srgb, var(--warn) 8%, var(--panel)), var(--panel)); }
.warn-text { color: var(--warn); }
.result { padding: 8px 10px; margin-bottom: 8px; border-radius: 10px; background: rgba(226, 182, 90, 0.08); border: 1px solid rgba(226, 182, 90, 0.35); }
.league { display: flex; flex-direction: column; gap: 4px; }
.league-row { display: flex; align-items: center; gap: 8px; padding: 4px 8px; border-radius: 8px; font-size: 13px; }
.league-row.me { background: var(--tint-2); color: var(--gold-hi); }
.league-row .place { width: 18px; text-align: end; }
.league-row .move { width: 26px; font-size: 10px; }
.league-row .move.up { color: var(--ok, #5fd38a); }
.league-row .move.down { color: var(--bad); }
.league-row .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.league-row .gain { color: var(--muted); }
.league-dots { text-align: center; color: var(--faint); line-height: 1; }
.gap { margin: 2px 0 8px; }
.tag.shadow { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 40%, transparent); }
</style>
