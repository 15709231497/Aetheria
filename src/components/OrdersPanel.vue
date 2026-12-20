<script setup>
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { ITEMS } from '../game/data/items.js'
import { SKILLS } from '../game/data/skills.js'
import { MONSTERS } from '../game/data/combat.js'
import {
  ORDER_SLOTS, ORDERS_A_DAY, ORDER_KINDS, CLIENTS, CLIENT_MAX, CLIENT_PAY, LUXURY_CLIENT, STREAK_ORDERS, STREAK_PAY, STREAK_MAX, orderParts,
} from '../game/data/orders.js'
import { fmt, fmtClock, fmtTime } from '../game/format.js'
import { play } from '../game/sound.js'
import { sourceRows } from '../ui/itemSources.js'
import { tokensText } from '../ui/tokens.js'
import ItemTile from './ItemTile.vue'
import GameIcon from './GameIcon.vue'

// The order desk: what waits, from whom, how the regulars feel about the hero and the daily streak
const props = defineProps({ now: { type: Number, required: true } })
const { t } = useI18n()
const desk = computed(() => G.desk())
const pct = v => Math.round(v * 100)

/* ---------- the orders ---------- */
const held = p => Math.min(p.qty, (p.given || 0) + G.qty(p.item))
const progress = o => { const ps = orderParts(o); return ps.reduce((n, p) => n + held(p) / p.qty, 0) / ps.length }
const filter = ref('all')
// Ready ones first, then those nearest to leaving; the ones handed in last
const all = computed(() => state.tavern.orders.filter(o => o.id).map(o => ({ o, ready: G.orderReady(o), p: progress(o), left: Math.max(0, (o.until - props.now) / 1000) }))
  .sort((a, b) => (a.o.done - b.o.done) || (b.ready - a.ready) || a.left - b.left))
const readyCount = computed(() => all.value.filter(x => x.ready).length)
const waiting = computed(() => all.value.filter(x => !x.o.done).length)
const filters = computed(() => [
  { id: 'all', icon: 'scroll-unfurled', label: t('tavern.desk.filterAll'), n: waiting.value },
  { id: 'ready', icon: 'check-mark', label: t('tavern.desk.filterReady'), n: readyCount.value },
  ...Object.keys(ORDER_KINDS).map(id => ({ id, icon: ORDER_KINDS[id].icon, label: t(`tavern.desk.kinds.${id}`), n: all.value.filter(x => !x.o.done && x.o.kind === id).length })).filter(f => f.n),
])
// A kind that ran out falls back to the whole desk
const current = computed(() => (filters.value.some(f => f.id === filter.value) ? filter.value : 'all'))
const shown = computed(() => all.value.filter(x => current.value === 'all' || (current.value === 'ready' ? x.ready : !x.o.done && x.o.kind === current.value)))
// Places with no order yet, shown with the whole desk
const places = computed(() => (current.value === 'all' ? Math.max(0, ORDER_SLOTS - all.value.length) : 0))

// Where the first thing still missing comes from
function missing(o) {
  const p = orderParts(o).find(x => held(x) < x.qty)
  if (!p) return null
  const rows = sourceRows(p.item)
  return rows.find(r => (o.monster ? r.icon === MONSTERS[o.monster].icon : r.to?.startsWith('/skill/'))) || rows.find(r => r.to) || null
}
const some = o => orderParts(o).some(p => (p.given || 0) < p.qty && G.qty(p.item) > 0)
const started = o => orderParts(o).some(p => p.given)

function deliver(o) { if (G.deliverOrder(o.id)) { play('quest'); G.toast('scroll-unfurled', 'tavern.delivered', {}, 'success') } }
function handPart(o) {
  const n = G.giveToOrder(o.id)
  if (!n) return
  play('quest')
  if (o.done) G.toast('scroll-unfurled', 'tavern.delivered', {}, 'success')
  else G.toast('knapsack', 'tavern.desk.handed', { n: fmt(n) }, 'success')
}
function deliverReady() { const r = G.deliverReady(); if (r.n) { play('quest'); G.toast('scroll-unfurled', 'tavern.deliveredReady', { n: r.n, gold: fmt(r.gold) }, 'success') } }

/* ---------- when the next one comes ---------- */
const arrival = computed(() => {
  const d = desk.value
  if (d.came >= ORDERS_A_DAY) {
    const m = new Date(props.now); m.setHours(24, 0, 0, 0)
    return t('tavern.desk.tomorrow', { time: fmtTime((m - props.now) / 1000) })
  }
  return waiting.value >= ORDER_SLOTS || !d.nextAt ? t('tavern.desk.full') : t('tavern.desk.next', { time: fmtClock(Math.max(0, (d.nextAt - props.now) / 1000)) })
})

/* ---------- the regulars ---------- */
const clients = computed(() => Object.entries(CLIENTS).map(([id, c]) => ({
  id, ...c, lvl: G.clientLvl(id), into: G.clientProgress(id), pay: pct(G.clientBonus(id)), asking: all.value.filter(x => !x.o.done && x.o.client === id).length,
})))
const clientTip = computed(() => t('tavern.desk.clientTip', { v: pct(CLIENT_PAY), lux: LUXURY_CLIENT }))
</script>

<template>
  <div class="desk">
    <div class="head">
      <div class="grow head-text">
        <p class="intro" style="margin:0">{{ $t('tavern.desk.intro', { slots: ORDER_SLOTS }) }}</p>
        <div class="small muted tnum"><i class="pi pi-clock" /> {{ arrival }}</div>
      </div>
      <div class="streak" tabindex="0" v-tooltip.bottom="$t('tavern.desk.streakTip', { n: STREAK_ORDERS, v: pct(STREAK_PAY), max: pct(STREAK_PAY * STREAK_MAX) })">
        <GameIcon name="flame" :size="26" :class="{ lit: desk.streak }" />
        <div>
          <div class="streak-t">{{ desk.streak ? $t('tavern.desk.streak', { n: desk.streak }) : $t('tavern.desk.streakNone') }} <span v-if="desk.streak" class="ok-text">{{ $t('tavern.desk.streakPay', { v: pct(desk.streak * STREAK_PAY) }) }}</span></div>
          <div class="pips"><i v-for="n in STREAK_ORDERS" :key="n" :class="{ on: desk.done >= n }" /> <span class="small muted tnum">{{ $t('tavern.desk.streakToday', { n: Math.min(desk.done, STREAK_ORDERS), max: STREAK_ORDERS }) }}</span></div>
        </div>
      </div>
      <Button :label="$t('tavern.deliverReady')" icon="pi pi-check-square" :badge="readyCount ? String(readyCount) : undefined" :disabled="!readyCount" @click="deliverReady" />
    </div>

    <div class="clients" role="list" :aria-label="$t('tavern.desk.clientsTitle')">
      <div v-for="c in clients" :key="c.id" class="client" role="listitem" tabindex="0" :style="{ '--c': c.tint }" v-tooltip.bottom="clientTip">
        <ItemTile :icon="c.icon" :tint="c.tint" size="md" :tip="false" />
        <div class="grow" style="min-width:0">
          <div class="c-name">{{ $t(`tavern.desk.clients.${c.id}`) }}</div>
          <div class="c-sub"><span>{{ $t('tavern.desk.friend', { n: c.lvl }) }}</span><span v-if="c.pay" class="ok-text">{{ $t('tavern.desk.clientPay', { v: c.pay }) }}</span></div>
          <div class="bar thin" :class="{ maxed: c.lvl >= CLIENT_MAX }"><i :style="{ width: c.into * 100 + '%' }" /></div>
        </div>
        <span v-if="c.asking" class="asking tnum">{{ c.asking }}</span>
      </div>
    </div>

    <div class="filters" role="group" :aria-label="$t('tavern.tabs.orders')">
      <button v-for="f in filters" :key="f.id" type="button" class="f" :class="{ on: current === f.id }" :aria-pressed="current === f.id" @click="filter = f.id">
        <GameIcon :name="f.icon" :size="15" /> {{ f.label }} <b class="tnum">{{ f.n }}</b>
      </button>
    </div>

    <div class="orders" data-focus="orders">
      <p v-if="!shown.length" class="muted">{{ $t('tavern.desk.empty') }}</p>
      <article v-for="{ o, ready, left } in shown" :key="o.id" class="card order" :class="['k-' + o.kind, { done: o.done, ready }]" :style="{ '--ct': CLIENTS[o.client].tint }">
        <header class="o-head">
          <ItemTile :icon="CLIENTS[o.client].icon" :tint="CLIENTS[o.client].tint" size="sm" :tip="false" />
          <span class="grow o-client">{{ $t(`tavern.desk.clients.${o.client}`) }}</span>
          <span class="kind" tabindex="0" v-tooltip.top="$t(`tavern.desk.tips.${o.kind}`)"><GameIcon :name="ORDER_KINDS[o.kind].icon" :size="13" /> {{ $t(`tavern.desk.kinds.${o.kind}`) }}</span>
        </header>
        <div class="goods">
          <div v-for="p in orderParts(o)" :key="p.item" class="good">
            <ItemTile :item="p.item" :size="orderParts(o).length > 1 ? 'sm' : 'md'" />
            <div class="grow" style="min-width:0">
              <div class="g-line"><span class="g-name">{{ ITEMS[p.item].name }}</span><span class="tnum" :class="o.done || held(p) >= p.qty ? 'ok-text' : 'muted'">{{ fmt(o.done ? p.qty : held(p)) }} / {{ fmt(p.qty) }}</span></div>
              <div class="bar thin"><i :style="{ width: (o.done ? 1 : held(p) / p.qty) * 100 + '%' }" /></div>
            </div>
          </div>
        </div>
        <router-link v-if="!o.done && missing(o)" :to="missing(o).to || ''" class="from small">
          <span class="faint">{{ $t('tavern.getsFrom') }}</span>
          <ItemTile :icon="missing(o).icon" :tint="missing(o).tint" size="xs" :tip="false" />
          <span class="grow">{{ missing(o).name }}</span>
        </router-link>
        <div class="pay">
          <span class="tag gold">{{ $t('inventory.goldAmount', { n: fmt(o.done && o.paid ? o.paid : G.orderPay(o)) }) }}</span>
          <span class="tag gold">{{ tokensText(o.tokens) }}</span>
          <span v-for="(n, sk) in o.xps" :key="sk" class="tag">{{ $t('quests.xp', { n: fmt(n), skill: SKILLS[sk].name }) }}</span>
          <ItemTile v-for="(n, k) in o.reward || {}" :key="k" :item="k" :qty="n" size="sm" />
        </div>
        <footer v-if="!o.done" class="o-foot">
          <span class="left tnum" :class="{ soon: left < 1800 }"><i class="pi pi-clock" /> {{ $t('tavern.desk.left', { time: left > 3600 ? fmtTime(left) : fmtClock(left) }) }}</span>
          <Button v-if="!started(o)" icon="pi pi-refresh" size="small" severity="secondary" text :aria-label="$t('tavern.rerollOrder')" v-tooltip.top="$t('tavern.desk.swapTip')" :disabled="state.tavern.tokens < 2" @click="G.rerollOrder(o.id)" />
          <Button v-if="o.kind === 'bulk' && !ready" :label="$t('tavern.desk.handPart')" size="small" severity="secondary" outlined :disabled="!some(o)" @click="handPart(o)" />
          <Button v-else :label="$t('tavern.deliver')" icon="pi pi-check" size="small" :disabled="!ready" @click="deliver(o)" />
        </footer>
        <footer v-else class="o-foot ok-text small"><i class="pi pi-check-circle" /> {{ $t('tavern.deliveredShort') }}</footer>
      </article>
      <div v-for="n in places" :key="'f' + n" class="free"><GameIcon name="scroll-unfurled" :size="26" /><span>{{ $t('tavern.desk.freePlace') }}</span>
        <small v-if="n === 1" class="tnum">{{ arrival }}</small></div>
    </div>
  </div>
</template>

<style scoped>
.desk { display: grid; gap: 14px; }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; }
.head-text { display: grid; gap: 4px; min-width: 260px; }
.streak { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 12px; background: var(--tint-1); border: 1px solid var(--line); cursor: help; }
.streak .gi { color: var(--faint); }
.streak .lit { color: #f2943b; filter: drop-shadow(0 0 6px rgba(242, 148, 59, 0.5)); }
.streak-t { font-size: 13.5px; font-weight: 600; }
.pips { display: flex; align-items: center; gap: 5px; margin-top: 3px; }
.pips i { width: 16px; height: 5px; border-radius: 3px; background: var(--tint-2); border: 1px solid var(--line); }
.pips i.on { background: #f2943b; border-color: #f2943b; }
.clients { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
.client { position: relative; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); cursor: help;
  background: linear-gradient(100deg, color-mix(in srgb, var(--c) 16%, transparent), transparent 60%), var(--panel); }
.c-name { font-weight: 600; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-inline-end: 22px; }
.c-sub { display: flex; flex-wrap: wrap; gap: 0 8px; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
.client .bar { --c: var(--gold); margin: 0; }
.asking { position: absolute; top: 8px; inset-inline-end: 10px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 10px; display: grid; place-items: center; font-size: 11px; font-weight: 700; background: var(--tint-2); border: 1px solid var(--line-hi); color: var(--ink-2); }
.filters { display: flex; flex-wrap: wrap; gap: 6px; }
.f { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; border: 1px solid var(--line); background: var(--panel); color: var(--muted); font: inherit; font-size: 12.5px; cursor: pointer; }
.f:hover { color: var(--ink); border-color: var(--line-hi); }
.f.on { color: var(--ink); border-color: var(--gold); background: color-mix(in srgb, var(--gold) 12%, var(--panel)); }
.f:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
/* Four across or two: the eight places always fill their rows */
.desk { container-type: inline-size; }
.orders { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@container (max-width: 1020px) { .orders { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container (max-width: 540px) { .orders { grid-template-columns: minmax(0, 1fr); } }
.free { display: grid; place-content: center; justify-items: center; text-align: center; gap: 4px; min-height: 130px; border-radius: 14px; border: 1px dashed var(--line-hi); color: var(--muted); font-size: 13px; }
.free .gi { opacity: 0.5; }
.order { --k: var(--line-hi); display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; }
.k-urgent { --k: #e0793f; } .k-bulk { --k: #b0894f; } .k-combo { --k: #5fa8c9; } .k-hunt { --k: #cf5f5f; } .k-luxury { --k: #b58af0; }
.order.ready { border-color: color-mix(in srgb, var(--ok) 60%, transparent); box-shadow: 0 0 18px -10px var(--ok); }
.order.done { opacity: 0.6; }
.o-head { display: flex; align-items: center; gap: 9px; padding-bottom: 9px; border-bottom: 1px solid var(--line); }
.o-client { font-weight: 600; font-size: 13.5px; min-width: 0; }
.kind { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; white-space: nowrap; cursor: help; color: var(--ink);
  border: 1px solid color-mix(in srgb, var(--k) 65%, transparent); background: color-mix(in srgb, var(--k) 18%, transparent); }
.goods { display: grid; gap: 8px; }
.good { display: flex; align-items: center; gap: 10px; }
.g-line { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; margin-bottom: 5px; }
.g-name { font-weight: 600; min-width: 0; }
.good .bar { margin: 0; }
.from { display: flex; align-items: center; gap: 7px; padding: 5px 9px; border-radius: 9px; background: var(--tint-1); border: 1px solid var(--line); color: var(--ink-2); text-decoration: none; }
.from:hover { border-color: var(--line-hi); color: var(--ink); }
.pay { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.o-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: auto; padding-top: 9px; border-top: 1px solid var(--line); min-height: 42px; }
.left { margin-inline-end: auto; white-space: nowrap; font-size: 12px; color: var(--muted); }
.left.soon { color: var(--danger); }
@media (max-width: 1640px) { .clients { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) { .clients { grid-template-columns: 1fr 1fr; } .client { padding: 8px; } .client .tile { display: none; } }
</style>
