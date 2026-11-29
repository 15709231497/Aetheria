<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { G, state } from '../game/engine.js'
import { BRANCHES, UPGRADES, TIER_GATE, OATH_GATE, SOCKET_GATE, CROWNS, KEYSTONES, OATHS, GEM_COLORS, GEM_UNIQUES } from '../game/data/aether.js'
import { SKILLS } from '../game/data/skills.js'
import { modText } from '../i18n/mods.js'
import { fmt } from '../game/format.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'

/* The rebirth tree: four branches climbed tier by tier with shards, an oath at the top of each,
   a socket for a gem and a crown with no top */
const { t } = useI18n()
const asc = computed(() => state.ascension)
const rev = () => asc.value.rev
const tiers = branch => TIER_GATE.map((gate, tier) => ({ tier, gate, list: UPGRADES.filter(u => u.branch === branch && u.tier === tier) }))
const spent = b => (rev(), G.branchSpent(b))
const rank = id => (rev(), G.upgradeRank(id))
const effect = (mods, k = 1) => Object.entries(mods).map(([key, v]) => modText(key, v * k)).join(' · ')
function buy(u) { if (G.buyUpgrade(u.id)) play(rank(u.id) === u.max ? 'level' : 'tick') }
function crown(b) { if (G.buyCrown(b)) play('level') }
function swear(b, id) { if (G.swearOath(b, id)) play('rare') }
// The next gate a branch has yet to reach, for its progress bar
const nextGate = b => [...TIER_GATE.slice(1), OATH_GATE].find(g => spent(b) < g) || null
const skillOpts = Object.keys(SKILLS).map(id => ({ value: id, label: SKILLS[id].name }))
/* ---------- gems ---------- */
const freeGems = computed(() => (rev(), asc.value.gems.filter(g => !G.socketOf(g.id))))
const gemText = g => [...Object.entries(g.mods).map(([k, v]) => modText(k, v)), ...(g.unique ? [`${t(`ascension.gems.uniques.${g.unique}`)}: ${effect(GEM_UNIQUES[g.unique])}`] : [])].join(' · ')
const gemOpts = b => { const cur = G.gemIn(b); return [{ label: t('ascension.gems.empty'), value: null }, ...(cur ? [cur] : []).concat(freeGems.value).map(g => ({ label: `${t(`ascension.gems.rarity.${g.rarity}`)} — ${gemText(g)}`, value: g.id }))] }
function setGem(b, id) { if (id) G.socketGem(b, id); else G.unsocket(b) }
const totals = computed(() => (rev(), Object.entries(G.aetherTotals().totals).filter(([, v]) => v).map(([k, v]) => modText(k, v))))
</script>

<template>
  <div class="tree">
    <div v-for="b in BRANCHES" :key="b.id" class="branch" :style="{ '--c': b.color }">
      <div class="branch-head">
        <span class="b-icon"><GameIcon :name="b.icon" :size="22" /></span>
        <div class="grow">
          <div class="b-name">{{ $t(`ascension.tree.branches.${b.id}.name`) }}</div>
          <div class="small muted">{{ $t(`ascension.tree.branches.${b.id}.desc`) }}</div>
        </div>
      </div>
      <div class="spent small">
        <span class="muted grow">{{ $t('ascension.tree.spent', { n: fmt(spent(b.id)) }) }}</span>
        <span v-if="nextGate(b.id)" class="faint tnum">{{ $t('ascension.tree.nextGate', { n: fmt(nextGate(b.id)) }) }}</span>
      </div>
      <div class="bar thin"><i :style="{ width: Math.min(1, spent(b.id) / OATH_GATE) * 100 + '%' }" /></div>

      <!-- The tiers -->
      <template v-for="tr in tiers(b.id)" :key="tr.tier">
        <div class="tier-label" :class="{ shut: !G.tierOpen(b.id, tr.tier) }">
          <span>{{ $t('ascension.tree.tier', { n: tr.tier + 1 }) }}</span>
          <span v-if="!G.tierOpen(b.id, tr.tier)" class="small"><i class="pi pi-lock" /> {{ $t('ascension.tree.gate', { n: tr.gate }) }}</span>
        </div>
        <div v-for="u in tr.list" :key="u.id" class="node" :class="{ owned: rank(u.id) > 0, shut: !G.tierOpen(b.id, tr.tier) }">
          <div class="row">
            <span class="n-icon"><GameIcon :name="u.icon" :size="18" /></span>
            <div class="grow" style="min-width:0">
              <div class="card-name">{{ $t(`ascension.tree.upgrades.${u.id}`) }}</div>
              <div class="small muted">{{ $t('ascension.tree.perRank', { effect: effect(u.mods) }) }}</div>
            </div>
            <span class="tnum small rank">{{ rank(u.id) }}/{{ u.max }}</span>
          </div>
          <div v-if="rank(u.id)" class="pips"><span v-for="i in u.max" :key="i" :class="{ on: i <= rank(u.id) }" /></div>
          <Button v-if="rank(u.id) < u.max" :label="$t('ascension.tree.buy', { n: G.upgradeCost(u) })" size="small" fluid :disabled="!G.canBuyUpgrade(u)" @click="buy(u)" />
        </div>
      </template>

      <!-- The socket -->
      <div class="tier-label" :class="{ shut: !G.socketOpen(b.id) }">
        <span>{{ $t('ascension.tree.socket') }}</span>
        <span v-if="!G.socketOpen(b.id)" class="small"><i class="pi pi-lock" /> {{ $t('ascension.tree.gate', { n: SOCKET_GATE }) }}</span>
      </div>
      <div class="node socket" :class="{ shut: !G.socketOpen(b.id) }" :style="G.gemIn(b.id) ? { '--g': GEM_COLORS[G.gemIn(b.id).rarity] } : {}">
        <div class="row" style="gap:10px">
          <i class="gem-dot" :class="{ empty: !G.gemIn(b.id) }" />
          <span class="small grow">{{ G.gemIn(b.id) ? gemText(G.gemIn(b.id)) : G.gemsOpen() ? $t('ascension.tree.socketEmpty') : $t('ascension.gems.locked') }}</span>
        </div>
        <Select v-if="G.socketOpen(b.id) && G.gemsOpen()" :modelValue="asc.sockets[b.id] || null" :options="gemOpts(b.id)"
          optionLabel="label" optionValue="value" size="small" class="gem-select" :placeholder="$t('ascension.gems.empty')" @update:modelValue="v => setGem(b.id, v)" />
      </div>

      <!-- The oath: one of two -->
      <div class="tier-label" :class="{ shut: !G.oathOpen(b.id) }">
        <span>{{ $t('ascension.tree.oath') }}</span>
        <span v-if="!G.oathOpen(b.id)" class="small"><i class="pi pi-lock" /> {{ $t('ascension.tree.gate', { n: OATH_GATE }) }}</span>
      </div>
      <div class="oaths">
        <button v-for="k in OATHS[b.id]" :key="k" class="node oath" :class="{ sworn: G.oathOf(b.id) === k, shut: !G.oathOpen(b.id) }"
          :disabled="!G.oathOpen(b.id) || (!!G.oathOf(b.id) && G.oathOf(b.id) !== k && !G.respecFree())" @click="swear(b.id, k)">
          <div class="row" style="gap:8px">
            <span class="n-icon"><GameIcon :name="KEYSTONES[k].icon" :size="18" /></span>
            <b class="grow">{{ $t(`ascension.tree.keystones.${k}.name`) }}</b>
            <i v-if="G.oathOf(b.id) === k" class="pi pi-check ok-text" />
          </div>
          <div class="small muted">{{ $t(`ascension.tree.keystones.${k}.desc`) }}</div>
        </button>
      </div>
      <div v-if="G.oathOf(b.id) === 'one_craft'" class="craft">
        <span class="small muted">{{ $t('ascension.tree.craftPick') }}</span>
        <Select :modelValue="asc.craftSkill || null" :options="skillOpts" optionLabel="label" optionValue="value" size="small" :placeholder="$t('ascension.tree.craftNone')"
          :disabled="!!asc.craftSkill && !G.respecFree()" @update:modelValue="v => G.setCraftSkill(v)" />
      </div>

      <!-- The crown, with no top -->
      <div class="node crown" :class="{ shut: !G.crownOpen(b.id), owned: G.crownRank(b.id) > 0 }">
        <div class="row">
          <span class="n-icon"><GameIcon :name="CROWNS[b.id].icon" :size="18" /></span>
          <div class="grow" style="min-width:0">
            <div class="card-name">{{ $t(`ascension.tree.crowns.${b.id}`) }}</div>
            <div class="small muted">{{ $t('ascension.tree.perRank', { effect: effect(CROWNS[b.id].mods) }) }}</div>
          </div>
          <span class="tnum small rank">{{ G.crownRank(b.id) }}</span>
        </div>
        <div v-if="G.crownRank(b.id)" class="small ok-text">{{ $t('ascension.tree.now', { effect: effect(CROWNS[b.id].mods, G.crownRank(b.id)) }) }}</div>
        <Button :label="$t('ascension.tree.buy', { n: G.crownCost(b.id) })" size="small" fluid :disabled="!G.crownOpen(b.id) || asc.shards < G.crownCost(b.id)" @click="crown(b.id)" />
      </div>
    </div>
  </div>

  <div class="panel pad" style="margin-top:16px">
    <h3 class="panel-title"><GameIcon name="star-swirl" /> {{ $t('ascension.tree.totals') }}</h3>
    <div v-if="totals.length" class="totals"><span v-for="(m, i) in totals" :key="i" class="tag">{{ m }}</span></div>
    <p v-else class="small muted" style="margin:0">{{ $t('ascension.tree.nothingYet') }}</p>
  </div>
</template>

<style scoped>
.tree { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; align-items: start; }
.branch { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 18px; border: 1px solid color-mix(in srgb, var(--c) 25%, var(--line));
  background: linear-gradient(180deg, color-mix(in srgb, var(--c) 9%, var(--panel)), var(--panel) 220px); }
.branch-head { display: flex; align-items: center; gap: 10px; }
.b-icon { width: 42px; height: 42px; flex-shrink: 0; border-radius: 12px; display: grid; place-items: center; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent); }
.b-name { font-family: var(--font-display); font-size: 19px; color: var(--c); }
.spent { display: flex; gap: 8px; margin-top: 4px; }
.bar.thin { height: 5px; }
.bar.thin i { background: var(--c); }
.tier-label { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--c); }
.tier-label.shut { color: var(--faint); }
.node { padding: 10px 12px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line); display: flex; flex-direction: column; gap: 6px; }
.node.owned { border-color: color-mix(in srgb, var(--c) 55%, transparent); box-shadow: 0 0 18px -12px var(--c); }
.node.shut { opacity: 0.5; filter: grayscale(0.6); }
.n-icon { width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px; display: grid; place-items: center; color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
.rank { color: var(--c); font-weight: 700; }
.pips { display: flex; gap: 3px; }
.pips span { flex: 1; height: 4px; border-radius: 2px; background: var(--tint-3); }
.pips span.on { background: var(--c); }
.oaths { display: flex; flex-direction: column; gap: 8px; }
.oath { text-align: start; font: inherit; color: inherit; cursor: pointer; }
.oath:disabled { cursor: default; }
.oath.sworn { border-color: var(--c); box-shadow: inset 0 0 0 1px var(--c), 0 0 24px -12px var(--c); }
.crown { border-style: dashed; border-color: color-mix(in srgb, var(--c) 45%, var(--line)); margin-top: 8px; }
.socket { --g: #3d4459; }
.gem-dot { width: 14px; height: 14px; flex-shrink: 0; border-radius: 3px; transform: rotate(45deg); background: var(--g); box-shadow: 0 0 10px var(--g); }
.gem-dot.empty { background: none; border: 2px dashed var(--line-hi); box-shadow: none; }
.gem-select { width: 100%; }
.craft { display: flex; flex-direction: column; gap: 6px; }
.totals { display: flex; flex-wrap: wrap; gap: 6px; }
.totals .tag { font-size: 12px; }
:root[data-theme="light"] .b-name, :root[data-theme="light"] .rank, :root[data-theme="light"] .tier-label { color: color-mix(in srgb, var(--c) 50%, #1d1a14); }
@media (max-width: 1250px) { .tree { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .tree { grid-template-columns: 1fr; } }
</style>
