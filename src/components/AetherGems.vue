<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { G, state } from '../game/engine.js'
import { GEM_COLORS, GEM_UNIQUES, GEM_REROLL, GEM_UPGRADE, GEM_SALVAGE, GEMS_MAX, GEM_RARITIES, AETHER_NODES } from '../game/data/aether.js'
import { modText } from '../i18n/mods.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'

/* Aether gems: found at every rebirth, set in the sockets of the tree, reforged with shards */
const { t } = useI18n()
const asc = computed(() => state.ascension)
const order = g => -GEM_RARITIES.indexOf(g.rarity) * 1000 - g.id / 1e6
const gems = computed(() => (asc.value.rev, [...asc.value.gems].sort((a, b) => order(a) - order(b))))
const picked = ref(null)
const gem = computed(() => (asc.value.rev, picked.value && G.gemById(picked.value)))
const lines = g => [...Object.entries(g.mods).map(([k, v]) => modText(k, v)), ...(g.unique ? [`${t(`ascension.gems.uniques.${g.unique}`)}: ${Object.entries(GEM_UNIQUES[g.unique]).map(([k, v]) => modText(k, v)).join(', ')}`] : [])]
const where = g => { const s = G.socketOf(g.id); return s ? t(`ascension.tree.regions.${AETHER_NODES[s].region || 'bridge'}`) : null }
function reroll() { if (G.rerollGem(gem.value.id)) play('rare') }
function upgrade() { if (G.upgradeGem(gem.value.id)) play('level') }
function salvage() { const n = G.salvageGem(gem.value.id); if (n) { play('coin'); G.toast('crystal-growth', 'ascension.gems.salvaged', { n }, 'success'); picked.value = null } }
</script>

<template>
  <div v-if="!G.gemsOpen()" class="panel pad small muted">{{ $t('ascension.gems.locked') }}</div>
  <div v-else class="gems-wrap">
    <div>
      <div class="row" style="margin-bottom:10px">
        <span class="small muted grow">{{ $t('ascension.gems.intro') }}</span>
        <span class="tag tnum">{{ asc.gems.length }}/{{ GEMS_MAX }}</span>
      </div>
      <div v-if="gems.length" class="gem-grid">
        <button v-for="g in gems" :key="g.id" class="gem card" :class="{ on: picked === g.id }" :style="{ '--g': GEM_COLORS[g.rarity] }" @click="picked = g.id">
          <div class="row" style="gap:8px">
            <i class="gem-dot" />
            <b class="grow">{{ $t(`ascension.gems.rarity.${g.rarity}`) }}</b>
            <span v-if="where(g)" class="tag tiny"><i class="pi pi-link" /> {{ where(g) }}</span>
          </div>
          <div v-for="(l, i) in lines(g)" :key="i" class="small" :class="{ unique: g.unique && i === lines(g).length - 1 }">{{ l }}</div>
        </button>
      </div>
      <p v-else class="panel pad small muted">{{ $t('ascension.gems.none') }}</p>
    </div>
    <div class="panel pad forge">
      <h3 class="panel-title"><GameIcon name="anvil-impact" /> {{ $t('ascension.gems.forge') }}</h3>
      <template v-if="gem">
        <div class="gem-big" :style="{ '--g': GEM_COLORS[gem.rarity] }">
          <b>{{ $t(`ascension.gems.rarity.${gem.rarity}`) }}</b>
          <div v-for="(l, i) in lines(gem)" :key="i" class="small">{{ l }}</div>
        </div>
        <div class="col">
          <Button :label="$t('ascension.gems.reroll', { n: GEM_REROLL[gem.rarity] })" icon="pi pi-sync" size="small" :disabled="asc.shards < GEM_REROLL[gem.rarity]" @click="reroll" />
          <Button v-if="GEM_UPGRADE[gem.rarity]" :label="$t('ascension.gems.upgrade', { n: GEM_UPGRADE[gem.rarity] })" icon="pi pi-arrow-up" size="small" severity="secondary" :disabled="asc.shards < GEM_UPGRADE[gem.rarity]" @click="upgrade" />
          <Button :label="$t('ascension.gems.salvage', { n: GEM_SALVAGE[gem.rarity] })" icon="pi pi-trash" size="small" severity="danger" text @click="salvage" />
        </div>
        <p class="small faint" style="margin:10px 0 0">{{ $t('ascension.gems.forgeHint') }}</p>
      </template>
      <p v-else class="small muted" style="margin:0">{{ $t('ascension.gems.pick') }}</p>
    </div>
  </div>
</template>

<style scoped>
.gems-wrap { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.gem-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.gem { text-align: start; font: inherit; color: inherit; cursor: pointer; display: flex; flex-direction: column; gap: 4px; border-color: color-mix(in srgb, var(--g) 35%, var(--line)); }
.gem.on { box-shadow: inset 0 0 0 1px var(--g); border-color: var(--g); }
.gem b, .gem-big b { color: var(--g); }
.gem .unique { color: var(--gold-hi); }
.gem-dot { width: 12px; height: 12px; border-radius: 3px; transform: rotate(45deg); background: var(--g); box-shadow: 0 0 8px var(--g); }
.tag.tiny { font-size: 11px; padding: 1px 8px; }
.forge { position: sticky; top: 12px; }
.gem-big { padding: 12px; border-radius: 12px; border: 1px solid var(--g); background: color-mix(in srgb, var(--g) 10%, transparent); margin-bottom: 12px; display: flex; flex-direction: column; gap: 3px; }
.col { display: flex; flex-direction: column; gap: 8px; }
@media (max-width: 900px) { .gems-wrap { grid-template-columns: 1fr; } .forge { position: static; } }
</style>
