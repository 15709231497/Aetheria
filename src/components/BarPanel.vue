<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { ITEMS } from '../game/data/items.js'
import { DRINKS, MYSTERY_CHEST } from '../game/data/tavern.js'
import { GUEST_MAP, REP_STEP, repMult, MOODS, NIGHTS, NIGHT_FROM, BAR_UPS, BAR_UP_COST, ROW_PAY, ROW_MAX, patronParts } from '../game/data/bar.js'
import { fmt, fmtClock } from '../game/format.js'
import { play } from '../game/sound.js'
import { chanceNote } from '../ui/tips.js'
import { sourceRows } from '../ui/itemSources.js'
import { tokensText } from '../ui/tokens.js'
import ItemTile from './ItemTile.vue'
import GameIcon from './GameIcon.vue'
import HelpTip from './HelpTip.vue'

// The bar: what is on today, the patrons at their tables, the improvements and the drinks
const props = defineProps({ now: { type: Number, required: true } })
const { t } = useI18n()
const tv = computed(() => state.tavern)

/* ---------- today ---------- */
const dish = computed(() => (void props.now, G.dishOfDay()))
const tonight = computed(() => (void props.now, G.nightOf()))
const nightOn = computed(() => (void props.now, !!G.barNight()))
const row = computed(() => (void props.now, G.barRow()))
const rowPay = computed(() => Math.round(Math.min(ROW_MAX, row.value) * ROW_PAY * 100))
const rep = computed(() => tv.value.rep || 0)
const repInto = computed(() => rep.value % REP_STEP)
const repBonus = computed(() => Math.round((repMult(rep.value) - 1) * 100))
const repMaxed = computed(() => repMult(rep.value) >= repMult(1e9))

/* ---------- patrons ---------- */
const patrons = computed(() => (void props.now, [...G.ensurePatrons()].sort((a, b) => a.until - b.until)))
const free = computed(() => Math.max(0, G.barSeats() - patrons.value.length))
const nextIn = computed(() => Math.max(0, ((tv.value.patronAt || 0) + G.barEvery(props.now) - props.now) / 1000))
const nameOf = p => (p.guest ? t(`tavern.guests.${p.guest}`) : p.name)
const iconOf = p => (p.guest ? GUEST_MAP[p.guest].icon : MOODS[p.mood]?.icon || 'hood')
// Where the first thing they ask for and is missing comes from
function missing(p) {
  const x = patronParts(p).find(y => G.qty(y.item) < y.qty)
  if (!x) return null
  const rows = sourceRows(x.item)
  return rows.find(r => r.to === '/skill/cooking') || rows.find(r => r.to) || null
}
function serve(p) {
  const r = G.serve(p.id)
  if (!r) return
  play('coin')
  G.toast(ITEMS[p.item].icon, r.reward ? 'tavern.servedGuest' : 'tavern.served', { name: nameOf(p), gold: fmt(r.gold) }, r.reward ? 'rare' : 'success')
}
function serveAll() { const r = G.serveAll(); if (r.n) { play('coin'); G.toast('beer-horn', 'tavern.servedAll', { n: r.n, gold: fmt(r.gold) }, 'success') } }

/* ---------- improvements, drinks and the chest ---------- */
function improve(id) { if (G.upgradeBar(id)) { play('level'); G.toast(BAR_UPS[id].icon, 'tavern.barNew.upDone', { name: t(`tavern.barNew.ups_.${id}.name`) }, 'success') } }
function drinkOwn(d) { if (G.drinkOwn(d.id)) { play('coin'); G.toast(d.icon, 'tavern.drank', { drink: '@drink:' + d.id }, 'success') } }
function buyDrink(d) { if (G.buyDrink(d.id)) { play('coin'); G.toast(d.icon, 'tavern.drank', { drink: '@drink:' + d.id }, 'success') } }
function mystery() {
  const got = G.openMystery()
  if (!got) return
  play('rare')
  G.toast('open-treasure-chest', 'tavern.mysteryGot', { items: Object.entries(got).map(([k, n]) => `${n}× ${ITEMS[k].name}`).join(', ') }, 'success')
}
</script>

<template>
  <div class="bar-tab">
    <div class="today">
      <div class="now-card" :class="{ lit: nightOn }">
        <ItemTile :icon="tonight ? NIGHTS[tonight].icon : 'night-sleep'" :tint="tonight ? '#6a4fbf' : '#4a4a5a'" size="md" :tip="false" />
        <div class="grow"><div class="small muted">{{ $t('tavern.barNew.tonight') }}</div>
          <b>{{ tonight ? $t(`tavern.barNew.nights.${tonight}.name`) : $t('tavern.barNew.quiet') }}</b>
          <div class="small muted">{{ tonight ? $t(`tavern.barNew.nights.${tonight}.desc`) : $t('tavern.barNew.quietText') }}</div>
          <div v-if="tonight" class="small" :class="nightOn ? 'ok-text' : 'gold-text'">{{ nightOn ? $t('tavern.barNew.nightNow') : $t('tavern.barNew.nightAt', { h: NIGHT_FROM }) }}</div></div>
      </div>
      <div v-if="dish" class="now-card">
        <ItemTile :item="dish" size="md" />
        <div class="grow"><div class="small muted">{{ $t('tavern.barNew.dish') }}</div><b>{{ ITEMS[dish].name }}</b>
          <div class="small ok-text">{{ $t('tavern.barNew.dishPay') }}</div></div>
      </div>
      <div class="now-card help" tabindex="0" v-tooltip.bottom="$t('tavern.barNew.rowTip', { v: ROW_PAY * 100, max: Math.round(ROW_PAY * ROW_MAX * 100) })">
        <ItemTile icon="flame" :tint="row ? '#c9622a' : '#4a4a5a'" size="md" :tip="false" />
        <div class="grow"><b>{{ row ? $t('tavern.barNew.row', { n: row }) : $t('tavern.barNew.rowNone') }}</b>
          <div class="small" :class="row ? 'ok-text' : 'muted'">{{ $t('tavern.barNew.rowText', { v: rowPay }) }}</div>
          <div class="pips"><i v-for="n in ROW_MAX" :key="n" :class="{ on: row >= n }" /></div></div>
      </div>
      <div class="now-card help" tabindex="0" v-tooltip.bottom="$t('tavern.repTip', { v: repBonus })">
        <ItemTile icon="laurel-crown" tint="#a8741c" size="md" :tip="false" />
        <div class="grow"><b>{{ $t('tavern.rep', { n: Math.floor(rep / REP_STEP), v: repBonus }) }}</b>
          <div class="bar thin" style="--c:var(--gold);margin:6px 0 4px"><i :style="{ width: (repInto / REP_STEP) * 100 + '%' }" /></div>
          <div class="small muted">{{ repMaxed ? $t('tavern.repMax') + ' · ' : '' }}{{ $t('tavern.repNext', { n: repInto, max: REP_STEP }) }}</div></div>
      </div>
    </div>

    <div class="row">
      <div class="section-title grow" style="margin:0">{{ $t('tavern.patrons') }} <HelpTip k="sections.patrons" /></div>
      <Button :label="$t('tavern.serveAll')" icon="pi pi-check" size="small" :disabled="!G.patronsReady()" @click="serveAll" />
    </div>
    <div class="patrons">
      <article v-for="p in patrons" :key="p.id" class="card patron" :class="{ guest: p.guest, ready: G.canServe(p) }">
        <div class="row">
          <ItemTile :icon="iconOf(p)" :tint="p.guest ? '#7b5fd1' : '#6b4a2a'" size="md" :tip="false" />
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ nameOf(p) }}</div>
            <div class="card-sub tnum">{{ $t('tavern.leavesIn', { time: fmtClock(Math.max(0, (p.until - now) / 1000)) }) }}</div>
          </div>
          <span v-if="p.guest" class="tag arcane mood">{{ $t('tavern.barNew.guestTag') }}</span>
          <span v-else-if="MOODS[p.mood]" class="tag mood" tabindex="0" v-tooltip.top="$t(`tavern.barNew.moods.${p.mood}.tip`)">{{ $t(`tavern.barNew.moods.${p.mood}.name`) }}</span>
        </div>
        <div class="bar thin patience" :class="{ low: G.patience(p, now) < 0.25 }" role="progressbar" :aria-label="$t('tavern.patienceLeft')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(G.patience(p, now) * 100)" v-tooltip.top="$t('tavern.barNew.quick')">
          <i :style="{ width: G.patience(p, now) * 100 + '%' }" />
        </div>
        <p v-if="MOODS[p.mood]" class="says">“{{ $t(`tavern.barNew.moods.${p.mood}.says`) }}”</p>
        <div class="wants">
          <div v-for="x in patronParts(p)" :key="x.item" class="want">
            <ItemTile :item="x.item" size="sm" /><span class="grow">{{ x.qty }}× {{ ITEMS[x.item].name }} <GameIcon v-if="x.item === dish" name="star-medal" :size="13" class="gold-text" /></span>
            <b class="tnum" :class="G.qty(x.item) < x.qty ? 'bad-text' : 'ok-text'">{{ fmt(G.qty(x.item)) }} / {{ x.qty }}</b>
          </div>
        </div>
        <router-link v-if="missing(p)" :to="missing(p).to || ''" class="from small">
          <span class="faint">{{ $t('tavern.getsFrom') }}</span><ItemTile :icon="missing(p).icon" :tint="missing(p).tint" size="xs" :tip="false" />
          <span class="grow">{{ missing(p).name }}</span>
          <span v-if="missing(p).req" :class="missing(p).req.ok ? 'faint' : 'bad-text'">{{ missing(p).req.text }}</span>
        </router-link>
        <div class="p-foot">
          <span class="tag gold tnum"><GameIcon name="two-coins" :size="12" /> {{ fmt(G.patronPay(p, now)) }}</span>
          <template v-if="p.guest"><ItemTile v-for="(n, k) in GUEST_MAP[p.guest].reward" :key="k" :item="k" :qty="n" size="sm" /></template>
          <Button :label="$t('tavern.serve')" icon="pi pi-check" size="small" class="go" :disabled="!G.canServe(p)" @click="serve(p)" />
        </div>
      </article>
      <div v-for="n in free" :key="'f' + n" class="free"><GameIcon name="wood-cabin" :size="26" /><span>{{ $t('tavern.barNew.free') }}</span>
        <small v-if="n === 1" class="tnum">{{ $t('tavern.barNew.nextIn', { time: fmtClock(nextIn) }) }}</small></div>
    </div>

    <div class="section-title" style="margin-bottom:0">{{ $t('tavern.barNew.ups') }}</div>
    <div class="ups">
      <div v-for="(u, id) in BAR_UPS" :key="id" class="card up">
        <div class="row"><ItemTile :icon="u.icon" tint="#8a5a2a" size="md" :tip="false" />
          <div class="grow" style="min-width:0"><div class="card-name">{{ $t(`tavern.barNew.ups_.${id}.name`) }}</div><div class="card-sub">{{ $t(`tavern.barNew.ups_.${id}.desc`) }}</div></div></div>
        <div class="up-foot"><div class="pips"><i v-for="n in BAR_UP_COST.length" :key="n" :class="{ on: G.barUp(id) >= n }" /></div>
          <Button :label="G.barUpCost(id) === null ? $t('tavern.barNew.upMax') : $t('tavern.barNew.upCost', { n: G.barUpCost(id) })" :icon="G.barUpCost(id) === null ? 'pi pi-check' : 'pi pi-arrow-up'" size="small" severity="secondary" outlined
            :disabled="G.barUpCost(id) === null || tv.tokens < G.barUpCost(id)" @click="improve(id)" /></div>
      </div>
    </div>

    <section>
        <div class="section-title" style="margin-top:0">{{ $t('tavern.drinks') }} <HelpTip k="sections.drinks" /></div>
        <div class="drinks">
          <div v-for="d in DRINKS" :key="d.id" class="card drink" :class="{ active: tv.drink?.id === d.id, shut: !G.drinkOpen(d) }">
            <div class="row">
              <ItemTile :icon="d.icon" tint="#a0662a" size="sm" :tip="false" />
              <div class="grow" style="min-width:0">
                <div class="row" style="gap:6px"><span class="card-name">{{ d.name }}</span>
                  <span v-if="tv.drink?.id === d.id" class="tag gold tnum">{{ $t('tavern.drinkActive') }} · {{ fmtClock(tv.drink.t) }}</span></div>
                <div class="card-sub">{{ d.desc }} · {{ $t('tavern.minutes', { n: Math.round(G.drinkTime() / 60) }) }}</div>
              </div>
            </div>
            <div class="row drink-buy">
              <Button v-if="!G.drinkOpen(d)" :label="$t('tavern.barNew.cellarNeeds', { n: d.cellar })" icon="pi pi-lock" size="small" severity="secondary" outlined disabled class="grow" />
              <Button v-else :label="d.price.gold ? $t('inventory.goldAmount', { n: fmt(d.price.gold) }) : tokensText(d.price.tokens)" icon="pi pi-shopping-cart" size="small" class="grow" :disabled="!G.canAffordCost(d.price)" @click="buyDrink(d)" />
              <Button v-if="G.brewFor(d.id)" :label="$t('tavern.drinkOwn', { item: ITEMS[G.brewFor(d.id).id].name, n: G.qty(G.brewFor(d.id).id) })" size="small" severity="secondary" outlined class="grow" :disabled="!G.qty(G.brewFor(d.id).id)" @click="drinkOwn(d)" />
            </div>
          </div>
        </div>
        <p class="small faint" style="margin-bottom:0">{{ $t('tavern.oneDrink') }}</p>
    </section>

    <div class="panel pad mystery">
      <div class="m-text">
        <h3 class="panel-title"><GameIcon name="open-treasure-chest" /> {{ $t('tavern.mysteryTitle') }} <HelpTip k="sections.mystery" /></h3>
        <p class="small muted" style="margin:0">{{ $t('tavern.mysteryIntro', { n: MYSTERY_CHEST.tokens }) }} {{ $t('tavern.tokensHint') }}</p>
      </div>
        <div class="row wrap m-loot"><ItemTile v-for="l in MYSTERY_CHEST.loot" :key="l.item" :item="l.item" size="sm" :note="chanceNote(l.chance)" /></div>
        <Button :label="$t('tavern.mysteryOpen', { n: MYSTERY_CHEST.tokens })" icon="pi pi-box" :disabled="tv.tokens < MYSTERY_CHEST.tokens" @click="mystery" />
    </div>
  </div>
</template>

<style scoped>
.bar-tab { display: grid; gap: 16px; }
.today { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.now-card { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 13px; border: 1px solid var(--line); background: var(--panel); font-size: 13.5px; }
.now-card.lit { border-color: #8f72dd; background: linear-gradient(120deg, rgba(122, 92, 214, 0.2), transparent 65%), var(--panel); }
.help { cursor: help; }
.pips { display: flex; gap: 4px; margin-top: 5px; }
.pips i { width: 16px; height: 5px; border-radius: 3px; background: var(--tint-2); border: 1px solid var(--line); }
.pips i.on { background: var(--gold); border-color: var(--gold); }
.patrons { display: flex; flex-wrap: wrap; gap: 12px; }
.patrons > * { flex: 1 1 280px; min-width: 0; }
.patron { display: flex; flex-direction: column; gap: 9px; }
.patron.guest { border-color: rgba(123, 95, 209, 0.6); background: linear-gradient(140deg, rgba(123, 95, 209, 0.16), transparent 55%), var(--panel); }
.patron.ready { border-color: color-mix(in srgb, var(--ok) 55%, transparent); }
.mood { align-self: flex-start; cursor: help; }
.patience { margin: 0; --c: #6fc3b8; }
.patience.low { --c: var(--danger); }
.says { margin: 0; font-style: italic; font-size: 12.5px; color: var(--muted); }
.wants { display: grid; gap: 6px; }
.want { display: flex; align-items: center; gap: 9px; font-size: 13px; }
.from { display: flex; align-items: center; gap: 7px; padding: 5px 9px; border-radius: 9px; background: var(--tint-1); border: 1px solid var(--line); color: var(--ink-2); text-decoration: none; }
.from:hover { border-color: var(--line-hi); color: var(--ink); }
.p-foot { display: flex; align-items: center; gap: 6px; margin-top: auto; padding-top: 9px; border-top: 1px solid var(--line); }
.go { margin-inline-start: auto; }
.free { display: grid; place-content: center; justify-items: center; gap: 4px; min-height: 130px; border-radius: 14px; border: 1px dashed var(--line-hi); color: var(--muted); font-size: 13px; }
.free .gi { opacity: 0.5; }
.ups { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
.up { display: flex; flex-direction: column; gap: 10px; }
.up-foot { display: flex; align-items: center; justify-content: space-between; margin-top: auto; }
.up-foot .pips { margin: 0; }
.mystery { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; }
.m-text { flex: 1 1 300px; }
.m-loot { gap: 5px; }
/* Ten drinks: five across, two or one, so no row is left short */
.bar-tab { container-type: inline-size; }
.drinks { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
@container (max-width: 1020px) { .drinks { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container (max-width: 540px) { .drinks { grid-template-columns: minmax(0, 1fr); } }
.drink { display: flex; flex-direction: column; justify-content: space-between; gap: 10px; padding: 12px; }
.drink.active { border-color: var(--gold); box-shadow: 0 0 18px -9px var(--gold); }
.drink.shut { opacity: 0.6; }
.drink-buy { gap: 6px; flex-wrap: wrap; }
@container (min-width: 1021px) { .drink-buy > * { flex: 1 1 100%; } }
</style>
