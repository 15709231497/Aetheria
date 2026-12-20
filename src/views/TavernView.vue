<script setup>
import { tHtml } from '../i18n/index.js'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Tabs from 'primevue/tabs'
import TabList from 'primevue/tablist'
import Tab from 'primevue/tab'
import TabPanels from 'primevue/tabpanels'
import TabPanel from 'primevue/tabpanel'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Badge from 'primevue/badge'
import { useConfirm } from 'primevue/useconfirm'
import { G, state } from '../game/engine.js'
import { ITEMS } from '../game/data/items.js'
import { SKILLS } from '../game/data/skills.js'
import { SPECIALTIES, RARITIES, TRAITS, TAVERN_LEVELS, EXPEDITIONS, DRINKS, MYSTERY_CHEST, VETERAN_LEVELS } from '../game/data/tavern.js'
import { fmt, fmtTime, fmtClock } from '../game/format.js'
import { play } from '../game/sound.js'
import { chanceNote } from '../ui/tips.js'
import { GUEST_MAP, REP_STEP, repMult, PATRON_STAY } from '../game/data/bar.js'
import { sourceRows } from '../ui/itemSources.js'
import ItemTile from '../components/ItemTile.vue'
import GameIcon from '../components/GameIcon.vue'
import HelpTip from '../components/HelpTip.vue'
import CardsGame from '../components/CardsGame.vue'
import DiceGame from '../components/DiceGame.vue'
import DartsGame from '../components/DartsGame.vue'
import TabaGame from '../components/TabaGame.vue'
import ArmGame from '../components/ArmGame.vue'
import BeerGame from '../components/BeerGame.vue'
import MorrisGame from '../components/MorrisGame.vue'
import RunesGame from '../components/RunesGame.vue'
import ShoesGame from '../components/ShoesGame.vue'
import BardsGame from '../components/BardsGame.vue'
import KeeperTalk from '../components/KeeperTalk.vue'
import TavernStranger from '../components/TavernStranger.vue'
import ExpeditionsPanel from '../components/ExpeditionsPanel.vue'

const { t: $tr } = useI18n()
const confirm = useConfirm()
// The tracker can ask for a tab in the address (?tab=orders)
const route = useRoute()
const TABS = ['staff', 'expeditions', 'orders', 'bar', 'games']
const tab = ref(TABS.includes(route.query.tab) ? route.query.tab : 'staff')
// The game tables, by kind, and the one open
const TABLES = [
  { id: 'cards', icon: 'crown', kind: 'chance' }, { id: 'dice', icon: 'perspective-dice-six-faces-random', kind: 'chance' },
  { id: 'taba', icon: 'crossed-bones', kind: 'chance' }, { id: 'runes', icon: 'rune-stone', kind: 'chance' },
  { id: 'darts', icon: 'archery-target', kind: 'skill' }, { id: 'shoes', icon: 'horseshoe', kind: 'skill' },
  { id: 'arm', icon: 'biceps', kind: 'skill' }, { id: 'beer', icon: 'beer-horn', kind: 'skill' },
  { id: 'morris', icon: 'stone-block', kind: 'wits' }, { id: 'bards', icon: 'lyre', kind: 'wits' },
]
const KINDS = ['chance', 'skill', 'wits']
// How each table has gone for the hero so far
const tableNet = id => (void state.tavern.games, id === 'dice' ? state.tavern.dice?.net || 0 : id === 'cards' || id === 'darts' ? G.tavernGames()[id].net || 0 : state.tavern.games?.[id]?.net || 0)
const tablePlayed = id => (id === 'dice' ? state.tavern.dice?.played || 0 : state.tavern.games?.[id]?.played || 0)
const TABLE_STORE = 'aetheria-tavern-table'
const table = ref((() => { try { const v = localStorage.getItem(TABLE_STORE); return TABLES.some(g => g.id === v) ? v : 'cards' } catch { return 'cards' } })())
watch(table, v => { try { localStorage.setItem(TABLE_STORE, v) } catch { /* storage unavailable */ } })
watch(() => route.query.tab, v => { if (TABS.includes(v)) tab.value = v })
const now = ref(Date.now())
let timer
onMounted(() => {
  G.refreshBoard()
  G.ensureOrders()
  timer = setInterval(() => { now.value = Date.now(); G.refreshBoard(); G.ensureOrders() }, 1000)
})
onUnmounted(() => clearInterval(timer))

const t = computed(() => state.tavern)
const info = computed(() => G.tavernInfo())
const next = computed(() => G.nextTavern())
const costList = cost => Object.entries(cost).filter(([, v]) => v > 0)
const costOk = (k, v) => (k === 'gold' ? state.gold >= v : k === 'tokens' ? t.value.tokens >= v : G.qty(k) >= v)
function upgrade() { if (G.upgradeTavern()) { play('quest'); G.toast('beer-horn', 'tavern.upgraded', { name: '@tavern:' + state.tavern.level }, 'success') } }

/* ---------------- Staff ---------------- */
const STATUS_CLS = { idle: '', working: 'ok', nomat: 'bad', unpaid: 'bad', expedition: 'arcane', injured: 'bad' }
const boardIn = computed(() => Math.max(0, (t.value.boardAt - now.value) / 1000))
const effPct = w => Math.round(G.workerEff(w) * 100)
const summary = computed(() => (void now.value, G.staffSummary()))
const tripOf = w => G.tripOf({ k: 'w', uid: w.uid })
// The next veteran level ahead of a worker, if any
const nextVet = w => VETERAN_LEVELS.find(l => G.workerLevel(w) < l) || null
function promote(w) {
  const p = G.promotion(w)
  if (G.promote(w.uid)) { play('rare'); G.toast('upgrade', 'tavern.promoted', { name: w.name, rarity: '@rarity:' + p.rarity }, 'success') }
}
const promoteTip = w => {
  const p = G.promotion(w)
  if (!p) return ''
  const need = $tr('tavern.promoteNeeds', { lvl: p.lvl, tokens: p.tokens, gold: fmt(p.gold) })
  return p.blocker === 'tavern' ? need + ' ' + $tr('tavern.promoteTavern', { name: '' + TAVERN_LEVELS[p.tavern - 1].name }) : need
}
function hire(i) {
  const c = t.value.board[i]
  if (G.hire(i)) { play('coin'); G.toast(SPECIALTIES[c.spec].icon, 'tavern.joined', { name: c.name }, 'success') }
  else if (G.freeSlots() <= 0) G.toast('beer-horn', 'tavern.noSlots', {}, 'warn')
  else G.toast('two-coins', 'common.notEnoughGold', {}, 'warn')
}
function fire(w) {
  confirm.require({
    header: $tr('tavern.fireTitle', { name: w.name }), message: $tr('tavern.fireMessage'), icon: 'pi pi-user-minus',
    acceptLabel: $tr('tavern.fire'), rejectLabel: $tr('common.cancel'), acceptProps: { severity: 'danger' }, rejectProps: { severity: 'secondary', outlined: true },
    accept: () => G.fire(w.uid),
  })
}
const taskOptions = w => G.workerActions(w).map(a => ({
  value: a.id, label: `${a.name} · ${$tr('common.lvlShort', { n: a.lvl })}`, disabled: G.workerLevel(w) < a.lvl || !G.festivalOpen(a),
}))
function setTask(w, id) { if (id) G.assign(w.uid, id); else G.unassign(w.uid) }
const taskAction = w => (w.task ? G.getAction(SPECIALTIES[w.spec].skill, w.task.action) : null)
// Idle and stuck hands first: they are the ones that need a look
const STATE_ORDER = { idle: 0, stuck: 1, working: 2, injured: 3, away: 4 }
const wState = w => (w.exp ? 'away' : w.injured > 0 ? 'injured' : w.status === 'working' ? 'working' : w.task ? 'stuck' : 'idle')
const workers = computed(() => (void now.value, [...t.value.workers].sort((a, b) => STATE_ORDER[wState(a)] - STATE_ORDER[wState(b)])))
const canPutToWork = computed(() => (void now.value, t.value.workers.some(w => SPECIALTIES[w.spec].skill && ['idle', 'stuck'].includes(wState(w)))))
function workIdle() {
  const n = G.assignIdle()
  if (n) { play('coin'); G.toast('beer-horn', 'tavern.workedIdle', { n }, 'success') }
  else G.toast('beer-horn', 'tavern.workedNone', {}, 'warn')
}
// What a working hand turns out in an hour, at the speed they work now
function perHour(w) {
  const a = taskAction(w)
  const [id, n] = Object.entries(a?.out || {})[0] || []
  return id ? { id, n: Math.round((3600 / (a.time / G.workerEff(w))) * n) } : null
}
// A candidate next to the staff: a specialty nobody has yet, or quicker than the slowest who does it
function candNote(c) {
  const same = t.value.workers.filter(w => w.spec === c.spec)
  if (!same.length) return { cls: 'arcane', text: $tr('tavern.candNew') }
  const slowest = same.reduce((a, b) => (G.workerEff(b) < G.workerEff(a) ? b : a))
  return G.workerEff(c) > G.workerEff(slowest) ? { cls: 'ok', text: $tr('tavern.candFaster', { name: slowest.name }) } : null
}
const taskProgress = w => {
  const a = taskAction(w)
  return a ? Math.min(1, w.task.progress / (a.time / G.workerEff(w))) : 0
}

/* ---------------- Orders ---------------- */
const nextDay = computed(() => {
  const d = new Date(now.value); d.setHours(24, 0, 0, 0)
  return (d - now.value) / 1000
})
// Ready orders first, then the nearest to done; the ones handed in last
const orders = computed(() => t.value.orders.map((o, i) => ({ o, i, p: Math.min(1, G.qty(o.item) / o.qty) }))
  .sort((a, b) => (a.o.done - b.o.done) || (b.p >= 1) - (a.p >= 1) || b.p - a.p))
function deliverReady() { const r = G.deliverReady(); if (r.n) { play('quest'); G.toast('scroll-unfurled', 'tavern.deliveredReady', { n: r.n, gold: fmt(r.gold) }, 'success') } }
// Where an item is made or found: the skill action first, since that is what a worker or the hero can do
const madeAt = (id, skill) => { const rows = sourceRows(id); return rows.find(r => r.to === '/skill/' + skill) || rows.find(r => r.to?.startsWith('/skill/')) || rows[0] || null }
function deliver(i) { if (G.deliverOrder(i)) { play('quest'); G.toast('scroll-unfurled', 'tavern.delivered', {}, 'success') } }

/* ---------------- Bar ---------------- */
// The bar: patrons waiting to be served, and the hero's own brews
const patrons = computed(() => (now.value, [...G.ensurePatrons()].sort((a, b) => a.until - b.until)))
const patience = p => Math.max(0, Math.min(1, (p.until - now.value) / PATRON_STAY))
const repInto = computed(() => (t.value.rep || 0) % REP_STEP)
const repMaxed = computed(() => repMult(t.value.rep || 0) >= repMult(1e9))
const repLevel = computed(() => Math.floor((t.value.rep || 0) / REP_STEP))
const repBonus = computed(() => Math.round((repMult(t.value.rep || 0) - 1) * 100))
const patronName = p => (p.guest ? $tr(`tavern.guests.${p.guest}`) : p.name)
const patronIcon = p => (p.guest ? GUEST_MAP[p.guest].icon : 'hood')
function serve(p) {
  const r = G.serve(p.id)
  if (!r) return
  play('coin')
  G.toast(ITEMS[p.item].icon, r.reward ? 'tavern.servedGuest' : 'tavern.served', { name: patronName(p), gold: fmt(r.gold) }, r.reward ? 'rare' : 'success')
}
function serveAll() { const r = G.serveAll(); if (r.n) { play('coin'); G.toast('beer-horn', 'tavern.servedAll', { n: r.n, gold: fmt(r.gold) }, 'success') } }
function drinkOwn(d) { if (G.drinkOwn(d.id)) { play('coin'); G.toast(d.icon, 'tavern.drank', { drink: '@drink:' + d.id }, 'success') } }
function buyDrink(d) { if (G.buyDrink(d.id)) { play('coin'); G.toast(d.icon, 'tavern.drank', { drink: '@drink:' + d.id }, 'success') } }
function mystery() {
  const got = G.openMystery()
  if (!got) return
  play('rare')
  G.toast('open-treasure-chest', 'tavern.mysteryGot', { items: Object.entries(got).map(([k, n]) => `${n}× ${ITEMS[k].name}`).join(', ') }, 'success')
}
const expName = id => EXPEDITIONS.find(e => e.id === id)?.name || id
// The expedition tab shows a count of crews out
const tripsOut = computed(() => t.value.trips?.length || 0)
const readyOrders = computed(() => t.value.orders.filter(o => !o.done && G.qty(o.item) >= o.qty).length)
const readyPatrons = computed(() => (now.value, G.patronsReady()))
</script>

<template>
  <div>
    <div class="banner" style="--c:#c9853a">
      <GameIcon class="banner-ghost" name="beer-horn" :size="220" />
      <ItemTile icon="beer-horn" tint="#a0662a" size="xl" :tip="false" />
      <div class="grow">
        <h1 class="banner-title">{{ info.name }}</h1>
        <div class="banner-desc">{{ $t('tavern.intro') }}</div>
        <div class="row wrap">
          <span class="tag">{{ $t('home.level', { n: t.level, max: TAVERN_LEVELS.length }) }}</span>
          <span class="tag">{{ $t('tavern.staffCount', { n: t.workers.length, max: info.slots }) }}</span>
          <span class="tag bad" v-if="G.wagesPerHour()">{{ $t('tavern.wages', { n: fmt(G.wagesPerHour()) }) }}</span>
          <span class="tag gold"><GameIcon name="two-coins" :size="12" /> {{ $t('tavern.tokens', { n: fmt(t.tokens) }) }}</span>
        </div>
      </div>
      <div class="panel pad up-card">
        <b>{{ next ? $t('tavern.upgradeTo', { name: next.name }) : $t('tavern.maxLevel') }}</b>
        <template v-if="next">
          <div class="small muted">{{ $t('tavern.upgradeHint') }}</div>
          <div class="cost">
            <span v-for="[k, v] in costList(next.cost)" :key="k" class="cost-i" :class="{ miss: !costOk(k, v) }" v-tooltip.top="k === 'gold' ? $t('common.gold') : ITEMS[k].name">
              <ItemTile v-if="k !== 'gold'" :item="k" size="xs" /><GameIcon v-else name="two-coins" :size="16" />{{ fmt(v) }}
            </span>
          </div>
          <Button :label="G.tavernUpgradeBlocker() ? $t(G.tavernUpgradeBlocker()) : $t('tavern.upgrade')" icon="pi pi-arrow-up" size="small" :disabled="!!G.tavernUpgradeBlocker()" @click="upgrade" />
        </template>
      </div>
    </div>

    <KeeperTalk />
    <TavernStranger />

    <Tabs v-model:value="tab" style="margin-top:18px">
      <TabList>
        <Tab value="staff">{{ $t('tavern.tabs.staff') }}</Tab>
        <Tab value="expeditions">{{ $t('tavern.tabs.expeditions') }} <Badge v-if="tripsOut" :value="tripsOut" size="small" severity="secondary" style="margin-inline-start:6px" /></Tab>
        <Tab value="orders">{{ $t('tavern.tabs.orders') }} <Badge v-if="readyOrders" :value="readyOrders" size="small" style="margin-inline-start:6px" /></Tab>
        <Tab value="bar">{{ $t('tavern.tabs.bar') }} <Badge v-if="readyPatrons" :value="readyPatrons" size="small" severity="danger" style="margin-inline-start:6px" /></Tab>
        <Tab value="games">{{ $t('tavern.tabs.games') }}</Tab>
      </TabList>
      <TabPanels style="background:transparent;padding:18px 0 0">
        <!-- STAFF -->
        <TabPanel value="staff">
          <div class="row wrap staff-head">
            <div class="section-title grow" style="margin:0">{{ $t('tavern.yourStaff') }} <HelpTip k="sections.staff" /></div>
            <div v-if="t.workers.length" class="staff-sum" role="list" :aria-label="$t('tavern.summary')">
              <span v-for="k in ['working', 'idle', 'stuck', 'away', 'injured']" v-show="summary[k]" :key="k" role="listitem" class="sum" :class="k">
                <b class="tnum">{{ summary[k] }}</b> {{ $t('tavern.sum.' + k) }}
              </span>
              <span role="listitem" class="sum">{{ $t('tavern.sum.wages') }}: <b class="tnum">{{ fmt(G.wagesPerHour()) }}</b></span>
            </div>
            <Button v-if="canPutToWork" :label="$t('tavern.workIdle')" icon="pi pi-play" size="small" v-tooltip.top="$t('tavern.workIdleTip')" @click="workIdle" />
          </div>
          <div v-if="!t.workers.length" class="panel pad muted">{{ $t('tavern.noStaff') }}</div>
          <div class="grid-wide staff">
            <div v-for="w in workers" :key="w.uid" class="card worker" :class="'st-' + wState(w)" :style="{ '--c': RARITIES[w.rarity].color }">
              <div class="row w-top">
                <ItemTile :icon="w.avatar" :tint="RARITIES[w.rarity].color" size="md" :tip="false" />
                <div class="grow" style="min-width:0">
                  <div class="row w-name">
                    <span class="card-name">{{ w.name }}</span>
                    <span class="tag" :class="STATUS_CLS[w.status]">{{ $t('tavern.status.' + w.status) }}</span>
                  </div>
                  <div class="small muted w-line">
                    <span :style="{ color: RARITIES[w.rarity].color }">{{ RARITIES[w.rarity].name }}</span>
                    <span class="seg"><GameIcon :name="SPECIALTIES[w.spec].icon" :size="12" /> {{ SPECIALTIES[w.spec].name }}</span>
                  </div>
                  <div class="small faint">{{ SPECIALTIES[w.spec].skill ? $t('tavern.levelIn', { n: G.workerLevel(w), skill: SKILLS[SPECIALTIES[w.spec].skill].name }) : $t('common.levelN', { n: G.workerLevel(w) }) }}</div>
                </div>
                <div class="w-figs small">
                  <b class="tnum">{{ $t('tavern.efficiency', { v: effPct(w) }) }}</b>
                  <span class="muted tnum">{{ $t('tavern.perHour', { n: fmt(G.workerWage(w)) }) }}</span>
                </div>
              </div>
              <div class="bar thin" :style="{ '--c': RARITIES[w.rarity].color }"><i :style="{ width: G.workerProgress(w) * 100 + '%' }" /></div>
              <template v-if="tripOf(w)">
                <div class="small" v-html="tHtml('tavern.onExpedition', { exp: expName(tripOf(w).exp), time: fmtClock(Math.max(0, tripOf(w).t)) })" />
                <div class="bar" style="--c:#6fc3b8"><i :style="{ width: (1 - tripOf(w).t / tripOf(w).total) * 100 + '%' }" /></div>
              </template>
              <div v-else-if="w.injured > 0" class="small bad-text">{{ $t('tavern.recovering', { time: fmtClock(w.injured) }) }}</div>
              <template v-else-if="SPECIALTIES[w.spec].skill">
                <Select :modelValue="w.task?.action || null" @update:modelValue="v => setTask(w, v)" :options="taskOptions(w)" optionLabel="label" optionValue="value"
                  optionDisabled="disabled" showClear filter :placeholder="$t('tavern.assign')" class="w-full" size="small" />
                <div v-if="taskAction(w)" class="row small w-task">
                  <ItemTile :icon="taskAction(w).icon" :tint="taskAction(w).tint" size="xs" :tip="false" />
                  <span class="bar thin grow"><i :style="{ width: taskProgress(w) * 100 + '%' }" /></span>
                  <span class="muted tnum">{{ (taskAction(w).time / G.workerEff(w)).toFixed(1) }} s</span>
                  <span v-if="perHour(w)" class="tag gold tnum">{{ $t('tavern.perHourOf', { item: ITEMS[perHour(w).id].name, n: fmt(perHour(w).n) }) }}</span>
                </div>
              </template>
              <div v-else class="small muted">{{ $t('tavern.adventurerHint') }}</div>
              <div class="row wrap w-foot">
                <span v-for="tr in w.traits" :key="tr" class="tag" :class="TRAITS[tr].good ? 'ok' : 'bad'" v-tooltip.top="TRAITS[tr].desc">{{ TRAITS[tr].name }}</span>
                <span class="grow" />
                <span class="small faint row" style="gap:5px"><GameIcon name="star-medal" :size="12" class="gold-text" />
                  {{ nextVet(w) ? $t('tavern.nextVet', { n: nextVet(w) }) : $t('tavern.veteran') }}</span>
                <span class="small faint tnum">{{ $t('tavern.made', { n: fmt(w.made || 0) }) }}</span>
              </div>
              <div class="row w-actions">
                <Button v-if="G.promotion(w)" :label="$t('tavern.promote', { rarity: RARITIES[G.promotion(w).rarity].name })" icon="pi pi-angle-double-up" size="small" severity="secondary" outlined
                  :disabled="!!G.promotion(w).blocker" v-tooltip.top="promoteTip(w)" @click="promote(w)" />
                <span class="grow" />
                <Button :label="$t('tavern.fire')" icon="pi pi-user-minus" size="small" text severity="danger" @click="fire(w)" />
              </div>
            </div>
          </div>

          <div class="section-title">{{ $t('tavern.board') }} <HelpTip k="sections.board" /></div>
          <div class="row wrap" style="margin-bottom:14px">
            <span class="small muted grow">{{ $t('tavern.boardHint', { time: fmtTime(boardIn), n: G.freeSlots() }) }}</span>
            <Button :label="$t('tavern.rerollGold', { n: fmt(G.rerollCost()) })" icon="pi pi-refresh" size="small" severity="secondary" :disabled="state.gold < G.rerollCost()" @click="G.rerollBoard()" />
            <Button :label="$t('tavern.rerollToken')" icon="pi pi-refresh" size="small" severity="secondary" outlined :disabled="t.tokens < 1" @click="G.rerollBoard(true)" />
          </div>
          <div class="grid-cards">
            <div v-for="(c, i) in t.board" :key="i + c.name" class="card cand" :style="{ '--c': RARITIES[c.rarity].color }">
              <div class="row">
                <ItemTile :icon="c.avatar" :tint="RARITIES[c.rarity].color" size="md" :tip="false" />
                <div class="grow">
                  <div class="card-name">{{ c.name }}</div>
                  <div class="small hue" :style="{ '--hue': RARITIES[c.rarity].color }">{{ RARITIES[c.rarity].name }} · {{ SPECIALTIES[c.spec].name }}</div>
                </div>
              </div>
              <div class="row wrap" style="gap:5px">
                <span class="tag">{{ $t('common.levelN', { n: G.workerLevel(c) }) }}</span>
                <span class="tag">{{ $t('tavern.efficiency', { v: effPct(c) }) }}</span>
                <span v-for="tr in c.traits" :key="tr" class="tag" :class="TRAITS[tr].good ? 'ok' : 'bad'" v-tooltip.top="TRAITS[tr].desc">{{ TRAITS[tr].name }}</span>
              </div>
              <div v-if="candNote(c)" class="small" :class="candNote(c).cls + '-text'"><i class="pi pi-arrow-up-right" aria-hidden="true" /> {{ candNote(c).text }}</div>
              <div class="small muted">{{ $t('tavern.wageHire', { wage: fmt(G.workerWage(c)), fee: fmt(G.hireFee(c)) }) }}</div>
              <Button :label="$t('tavern.hire')" icon="pi pi-user-plus" size="small" fluid :disabled="G.freeSlots() <= 0 || state.gold < G.hireFee(c)" @click="hire(i)" />
            </div>
          </div>
        </TabPanel>

        <!-- EXPEDITIONS -->
        <TabPanel value="expeditions">
          <ExpeditionsPanel :now="now" />
        </TabPanel>

        <!-- ORDERS -->
        <TabPanel value="orders">
          <div class="row wrap orders-head">
            <p class="intro grow" style="margin:0">{{ $t('tavern.ordersIntro', { n: t.orders.length, time: fmtTime(nextDay) }) }}</p>
            <Button :label="$t('tavern.deliverReady')" icon="pi pi-check-square" size="small" style="margin-inline-start:auto" :disabled="!readyOrders" @click="deliverReady" />
          </div>
          <div class="grid-wide" data-focus="orders">
            <div v-for="{ o, i, p } in orders" :key="i + o.item" class="card order" :class="{ done: o.done, ready: !o.done && p >= 1 }">
              <div class="row">
                <ItemTile :item="o.item" size="lg" />
                <div class="grow">
                  <div class="card-name">{{ o.qty }}× {{ ITEMS[o.item].name }}</div>
                  <div class="card-sub">{{ $t('tavern.youHave', { n: fmt(G.qty(o.item)), total: o.qty }) }}</div>
                </div>
                <i v-if="o.done" class="pi pi-check-circle ok-text" style="font-size:20px" />
              </div>
              <div class="bar thin" style="margin-top:10px"><i :style="{ width: Math.min(1, G.qty(o.item) / o.qty) * 100 + '%' }" /></div>
              <div class="row wrap" style="gap:5px;margin-top:10px">
                <span class="tag gold">{{ $t('inventory.goldAmount', { n: fmt(o.gold) }) }}</span>
                <span class="tag gold">{{ $t('tower.tokens', { n: o.tokens }) }}</span>
                <span class="tag">{{ $t('quests.xp', { n: fmt(o.xp), skill: SKILLS[o.skill].name }) }}</span>
              </div>
              <router-link v-if="!o.done && p < 1 && madeAt(o.item, o.skill)" :to="madeAt(o.item, o.skill).to || ''" class="from small">
                <span class="faint">{{ $t('tavern.getsFrom') }}</span>
                <ItemTile :icon="madeAt(o.item, o.skill).icon" :tint="madeAt(o.item, o.skill).tint" size="xs" :tip="false" />
                <span class="grow">{{ madeAt(o.item, o.skill).name }}</span>
                <span v-if="madeAt(o.item, o.skill).req" :class="madeAt(o.item, o.skill).req.ok ? 'faint' : 'bad-text'">{{ madeAt(o.item, o.skill).req.text }}</span>
              </router-link>
              <div v-if="!o.done" class="row" style="margin-top:12px">
                <Button :label="$t('tavern.deliver')" icon="pi pi-check" size="small" class="grow" :disabled="G.qty(o.item) < o.qty" @click="deliver(i)" />
                <Button :label="$t('tavern.rerollOrder')" icon="pi pi-refresh" size="small" severity="secondary" outlined :disabled="t.tokens < 2" @click="G.rerollOrder(i)" />
              </div>
              <div v-else class="small ok-text" style="margin-top:12px">{{ $t('tavern.deliveredShort') }}</div>
            </div>
          </div>
        </TabPanel>

        <!-- BAR -->
        <TabPanel value="bar">
          <div class="row" style="margin-bottom:12px">
            <div class="section-title grow" style="margin:0">{{ $t('tavern.patrons') }} <HelpTip k="sections.patrons" /></div>
            <div class="rep" v-tooltip.top="$t('tavern.repTip', { v: repBonus })">
              <span class="small gold-text"><GameIcon name="laurel-crown" :size="12" /> {{ $t('tavern.rep', { n: repLevel, v: repBonus }) }}</span>
              <span class="bar thin" style="--c:var(--gold)"><i :style="{ width: (repInto / REP_STEP) * 100 + '%' }" /></span>
              <span class="faint rep-next">{{ repMaxed ? $t('tavern.repMax') + ' · ' : '' }}{{ $t('tavern.repNext', { n: repInto, max: REP_STEP }) }}</span>
            </div>
            <Button :label="$t('tavern.serveAll')" icon="pi pi-check" size="small" severity="secondary" outlined :disabled="!G.patronsReady()" @click="serveAll" />
          </div>
          <div v-if="!patrons.length" class="panel pad small muted" style="margin-bottom:16px">{{ $t('tavern.noPatrons') }}</div>
          <div class="grid-wide" style="margin-bottom:20px">
            <div v-for="p in patrons" :key="p.id" class="card patron" :class="{ guest: p.guest }">
              <div class="row">
                <ItemTile :icon="patronIcon(p)" :tint="p.guest ? '#7b5fd1' : '#6b4a2a'" size="md" :tip="false" />
                <div class="grow" style="min-width:0">
                  <div class="card-name">{{ patronName(p) }}</div>
                  <div class="card-sub">{{ $t('tavern.leavesIn', { time: fmtClock(Math.max(0, (p.until - now) / 1000)) }) }}</div>
                </div>
              </div>
              <div class="bar thin patience" :class="{ low: patience(p) < 0.25 }" role="progressbar" :aria-label="$t('tavern.patienceLeft')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(patience(p) * 100)">
                <i :style="{ width: patience(p) * 100 + '%' }" />
              </div>
              <div class="row small" style="margin-top:10px">
                <ItemTile :item="p.item" size="xs" />
                <span class="grow">{{ $t('tavern.wants', { n: p.qty, item: ITEMS[p.item].name }) }}</span>
                <b class="tnum" :class="{ 'bad-text': G.qty(p.item) < p.qty }">{{ fmt(G.qty(p.item)) }} / {{ p.qty }}</b>
              </div>
              <router-link v-if="!G.canServe(p) && madeAt(p.item, 'cooking')" :to="madeAt(p.item, 'cooking').to || ''" class="from small">
                <span class="faint">{{ $t('tavern.getsFrom') }}</span>
                <ItemTile :icon="madeAt(p.item, 'cooking').icon" :tint="madeAt(p.item, 'cooking').tint" size="xs" :tip="false" />
                <span class="grow">{{ madeAt(p.item, 'cooking').name }}</span>
                <span v-if="madeAt(p.item, 'cooking').req" :class="madeAt(p.item, 'cooking').req.ok ? 'faint' : 'bad-text'">{{ madeAt(p.item, 'cooking').req.text }}</span>
              </router-link>
              <div class="row wrap small" style="gap:6px;margin-top:8px">
                <span class="tag gold"><GameIcon name="two-coins" :size="11" /> {{ fmt(G.patronPay(p)) }}</span>
                <template v-if="p.guest"><span v-for="(n, k) in GUEST_MAP[p.guest].reward" :key="k" class="tag arcane"><ItemTile :item="k" size="xs" :tip="false" /> {{ n }}× {{ ITEMS[k].name }}</span></template>
              </div>
              <Button :label="$t('tavern.serve')" icon="pi pi-check" size="small" fluid style="margin-top:10px" :disabled="!G.canServe(p)" @click="serve(p)" />
            </div>
          </div>

          <div class="bar-lower">
            <section>
              <div class="section-title" style="margin-top:0">{{ $t('tavern.drinks') }} <HelpTip k="sections.drinks" /></div>
              <div class="drinks">
                <div v-for="d in DRINKS" :key="d.id" class="card drink" :class="{ active: t.drink?.id === d.id }" style="--c:#e2b65a">
                  <div class="row">
                    <ItemTile :icon="d.icon" tint="#a0662a" size="sm" :tip="false" />
                    <div class="grow" style="min-width:0">
                      <div class="row" style="gap:6px"><span class="card-name">{{ d.name }}</span>
                        <span v-if="t.drink?.id === d.id" class="tag gold tnum">{{ $t('tavern.drinkActive') }} · {{ fmtClock(t.drink.t) }}</span></div>
                      <div class="card-sub">{{ d.desc }} · {{ $t('tavern.minutes', { n: 30 }) }}</div>
                    </div>
                  </div>
                  <div class="row drink-buy">
                    <Button :label="d.price.gold ? $t('inventory.goldAmount', { n: fmt(d.price.gold) }) : $t('tower.tokens', { n: d.price.tokens })" icon="pi pi-shopping-cart" size="small" class="grow"
                      :disabled="!G.canAffordCost(d.price)" @click="buyDrink(d)" />
                    <Button v-if="G.brewFor(d.id)" :label="$t('tavern.drinkOwn', { item: ITEMS[G.brewFor(d.id).id].name, n: G.qty(G.brewFor(d.id).id) })" size="small" severity="secondary" outlined class="grow"
                      :disabled="!G.qty(G.brewFor(d.id).id)" @click="drinkOwn(d)" />
                  </div>
                </div>
              </div>
              <p class="small faint">{{ $t('tavern.oneDrink') }}</p>
            </section>

            <div class="panel pad mystery">
              <h3 class="panel-title"><GameIcon name="open-treasure-chest" /> {{ $t('tavern.mysteryTitle') }} <HelpTip k="sections.mystery" /></h3>
              <p class="small muted" style="margin-top:0">{{ $t('tavern.mysteryIntro', { n: MYSTERY_CHEST.tokens }) }}</p>
              <div class="row wrap" style="gap:5px;margin-bottom:12px">
                <ItemTile v-for="l in MYSTERY_CHEST.loot" :key="l.item" :item="l.item" size="sm" :note="chanceNote(l.chance)" />
              </div>
              <Button :label="$t('tavern.mysteryOpen', { n: MYSTERY_CHEST.tokens })" icon="pi pi-box" fluid :disabled="t.tokens < MYSTERY_CHEST.tokens" @click="mystery" />
              <p class="small faint" style="margin-bottom:0">{{ $t('tavern.tokensHint') }}</p>
            </div>
          </div>
        </TabPanel>

        <!-- GAMES -->
        <TabPanel value="games">
          <!-- The tables: one game at a time, the last one chosen remembered on this device -->
          <div class="tables" role="tablist" :aria-label="$t('tavern.tabs.games')">
            <div v-for="k in KINDS" :key="k" class="table-group">
              <span class="group-name">{{ $t('tavern.tableKinds.' + k) }}</span>
              <div class="group-row">
                <button v-for="g in TABLES.filter(x => x.kind === k)" :key="g.id" type="button" role="tab" class="table-btn" :class="{ on: table === g.id }"
                  :aria-selected="table === g.id" @click="table = g.id">
                  <span class="table-icon"><GameIcon :name="g.icon" :size="22" /></span>
                  <span class="table-text">
                    <b>{{ $t(`tavern.tables.${g.id}`) }}</b>
                    <small>{{ $t(`tavern.tableTags.${g.id}`) }}</small>
                  </span>
                  <span v-if="tablePlayed(g.id)" class="table-net tnum" :class="tableNet(g.id) > 0 ? 'up' : tableNet(g.id) < 0 ? 'down' : ''">{{ (tableNet(g.id) > 0 ? '+' : '') + fmt(tableNet(g.id)) }}</span>
                </button>
              </div>
            </div>
          </div>
          <div class="game-stage" role="tabpanel">
            <CardsGame v-if="table === 'cards'" />
            <DiceGame v-else-if="table === 'dice'" />
            <DartsGame v-else-if="table === 'darts'" />
            <TabaGame v-else-if="table === 'taba'" />
            <ArmGame v-else-if="table === 'arm'" />
            <BeerGame v-else-if="table === 'beer'" />
            <MorrisGame v-else-if="table === 'morris'" />
            <ShoesGame v-else-if="table === 'shoes'" />
            <BardsGame v-else-if="table === 'bards'" />
            <RunesGame v-else />
          </div>
        </TabPanel>
      </TabPanels>
    </Tabs>
  </div>
</template>

<style scoped>
.patron.guest { border-color: rgba(123, 95, 209, 0.5); box-shadow: 0 0 18px -10px #7b5fd1; }
.up-card { display: flex; flex-direction: column; gap: 8px; width: 290px; padding: 14px; }
.cost { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-size: 13px; }
.cost-i { display: inline-flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; color: var(--ink-2); }
.cost-i .gi { color: var(--gold); }
.cost-i.miss { color: var(--danger); }
.worker, .cand { display: flex; flex-direction: column; gap: 10px; }
.worker { gap: 8px; }
.worker.st-idle { border-color: color-mix(in srgb, var(--gold) 38%, var(--line)); }
.worker.st-stuck { border-color: color-mix(in srgb, var(--danger) 55%, transparent); box-shadow: 0 0 18px -10px var(--danger); }
.worker.st-away { opacity: 0.85; }
.w-top { align-items: center; }
.w-name { gap: 8px; flex-wrap: wrap; }
.w-line { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 0; margin-top: 2px; }
.w-line .seg { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.w-line .seg::before { content: '·'; margin: 0 6px; opacity: 0.6; }
.w-figs { display: grid; justify-items: end; gap: 1px; white-space: nowrap; }
.w-task { flex-wrap: wrap; }
.w-foot { gap: 5px 8px; align-items: center; }
.w-actions { gap: 8px; margin-top: auto; padding-top: 8px; border-top: 1px solid var(--line); }
.orders-head { gap: 10px 16px; margin-bottom: 14px; }
.order.ready { border-color: color-mix(in srgb, var(--ok) 60%, transparent); box-shadow: 0 0 18px -10px var(--ok); }
.from { display: flex; align-items: center; gap: 7px; margin-top: 10px; padding: 6px 9px; border-radius: 9px; background: var(--tint-1); border: 1px solid var(--line); color: var(--ink-2); text-decoration: none; }
.from:hover { border-color: var(--line-hi); color: var(--ink); }
.rep { display: grid; gap: 3px; min-width: 190px; cursor: help; }
.rep .bar { margin: 0; }
.rep-next { font-size: 11px; }
.patience { margin-top: 8px; --c: #6fc3b8; }
.patience.low { --c: var(--danger); }
.bar-lower { display: grid; grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); gap: 18px; align-items: start; }
.drinks { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
.drink { display: flex; flex-direction: column; gap: 10px; padding: 12px; }
.drink.active { border-color: var(--gold); box-shadow: 0 0 18px -9px var(--gold); }
.drink-buy { gap: 6px; flex-wrap: wrap; }
@media (max-width: 1000px) { .bar-lower { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .staff-head > .section-title { flex-basis: 100%; } }
.w-full { width: 100%; }
.staff-head { gap: 10px 16px; margin-bottom: 14px; }
.staff-sum { display: flex; flex-wrap: wrap; gap: 6px; }
.sum { display: inline-flex; align-items: baseline; gap: 5px; padding: 4px 10px; border-radius: 999px; background: var(--tint-1); border: 1px solid var(--line); font-size: 12.5px; color: var(--muted); }
.sum b { color: var(--ink); font-size: 14px; }
.sum.working b { color: var(--tag-ok); }
.sum.stuck b, .sum.injured b { color: var(--tag-bad); }
.sum.away b { color: #6fc3b8; }
:root[data-theme="light"] .sum.working b { color: var(--ok); }
:root[data-theme="light"] .sum.stuck b, :root[data-theme="light"] .sum.injured b { color: var(--danger); }
:root[data-theme="light"] .sum.away b { color: #2f7a70; }
.tables { display: grid; grid-template-columns: 4fr 4fr 2fr; gap: 14px; margin-bottom: 16px; }
.table-group { display: grid; gap: 6px; align-content: start; min-width: 0; }
.group-name { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--gold-hi); padding-inline-start: 2px; }
.group-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-flow: column; gap: 6px; }
.table-btn { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 6px 9px; border-radius: 12px; border: 1px solid var(--line);
  background: var(--panel); color: var(--muted); font: inherit; cursor: pointer; text-align: center; min-width: 0;
  transition: border-color 0.15s, color 0.15s, transform 0.15s, box-shadow 0.15s; }
.table-btn:hover { border-color: var(--line-hi); color: var(--ink); transform: translateY(-2px); }
.table-btn.on { border-color: var(--gold); color: var(--ink); box-shadow: 0 0 18px -8px var(--gold);
  background: radial-gradient(circle at 50% 0%, rgba(226, 182, 90, 0.16), transparent 70%), var(--panel); }
.table-btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.table-icon { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; background: var(--tint-2); border: 1px solid var(--line); color: var(--ink-2); }
.table-btn.on .table-icon { color: var(--gold-hi); border-color: color-mix(in srgb, var(--gold) 50%, transparent); background: color-mix(in srgb, var(--gold) 14%, var(--panel-solid)); }
.table-text { display: grid; gap: 1px; min-width: 0; }
.table-text b { font-size: 13px; line-height: 1.2; }
.table-text small { font-size: 11px; color: var(--faint); line-height: 1.25; }
.table-net { position: absolute; top: 5px; right: 6px; font-size: 10.5px; font-weight: 700; color: var(--muted); }
.table-net.up { color: var(--tag-ok); }
.table-net.down { color: var(--tag-bad); }
@media (max-width: 1280px) {
  .tables { grid-template-columns: 1fr 1fr; }
  .table-group:last-child { grid-column: 1 / -1; }
}
/* Phones: each group becomes a strip that scrolls sideways */
@media (max-width: 600px) {
  .tables { grid-template-columns: 1fr; gap: 10px; }
  .group-row { grid-auto-columns: 112px; grid-template-columns: none; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .group-row::-webkit-scrollbar { display: none; }
}
@media (prefers-reduced-motion: reduce) { .table-btn { transition: none; } .table-btn:hover { transform: none; } }
@media (max-width: 900px) { .up-card { width: 100%; order: 4; } }
</style>
