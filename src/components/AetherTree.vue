<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { SKILLS } from '../game/data/skills.js'
import { G, state } from '../game/engine.js'
import { AETHER_NODES, AETHER_EDGES, REGIONS, REGION_MAP, ROOT, GEM_COLORS, GEM_UNIQUES, RESPEC_COST } from '../game/data/aether.js'
import { modText } from '../i18n/mods.js'
import { fmt } from '../game/format.js'
import { play } from '../game/sound.js'
import GameIcon from './GameIcon.vue'
import ICONS from '../game/icons.json'

/* The passive tree of rebirth, as a map to drag around and zoom; a node is picked to see and take it */
const { t } = useI18n()
const asc = computed(() => state.ascension)
const UNIT = 46
const nodes = Object.values(AETHER_NODES)
const R = { root: 16, small: 7, notable: 13, keystone: 19, socket: 12 }
const pos = n => ({ x: n.x * UNIT, y: n.y * UNIT })
const held = computed(() => (asc.value.rev, new Set(asc.value.passives)))
const open = id => !held.value.has(id) && AETHER_NODES[id].links.some(l => held.value.has(l))
const colorOf = n => (n.region ? REGION_MAP[n.region].color : '#e2b65a')

/* ---------- the view: drag to move, wheel or buttons to zoom ---------- */
// Phones start closer in, around the centre, and pan out from there
const START_K = typeof window !== 'undefined' && window.innerWidth < 700 ? 0.8 : 0.46
const view = ref({ x: 0, y: 0, k: START_K })
const SIZE = 640
const viewBox = computed(() => { const w = SIZE / view.value.k; return `${view.value.x - w / 2} ${view.value.y - w / 2} ${w} ${w}` })
let drag = null
const svg = ref(null)
function down(e) { drag = { x: e.clientX, y: e.clientY, vx: view.value.x, vy: view.value.y, moved: false }; svg.value?.setPointerCapture?.(e.pointerId) }
function move(e) {
  if (!drag) return
  const rect = svg.value.getBoundingClientRect(), scale = SIZE / view.value.k / rect.width
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y
  if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true
  view.value = { ...view.value, x: drag.vx - dx * scale, y: drag.vy - dy * scale }
}
function up() { setTimeout(() => { drag = null }, 0) }
const zoom = f => { view.value = { ...view.value, k: Math.min(3, Math.max(0.35, view.value.k * f)) } }
function wheel(e) { zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15) }
const centre = () => { view.value = { x: 0, y: 0, k: START_K } }

/* ---------- picking and taking nodes ---------- */
const picked = ref(ROOT)
// Hovering a node shows it without picking it
const hovered = ref(null)
const node = computed(() => AETHER_NODES[hovered.value || picked.value])
function pick(id) { if (drag?.moved) return; picked.value = id; hovered.value = null }
// The way from what is held to the picked node, lit up on the map
const path = computed(() => (asc.value.rev, G.pathTo(hovered.value || picked.value)))
const onPath = computed(() => new Set(path.value))
function takeAll() { const n = G.takePath(picked.value); if (n) play(n > 1 ? 'level' : 'tick') }
// A node's icon, drawn inside its circle
const glyph = (n, size) => { const d = ICONS[n.icon]; return d ? { d: d[0], transform: `translate(${-size / 2} ${-size / 2}) scale(${size / d[1]})` } : null }
const nameOf = n => {
  if (n.kind === 'root') return t('ascension.tree.root')
  if (n.kind === 'notable') return t(`ascension.tree.notables.${n.name}`)
  if (n.kind === 'keystone') return t(`ascension.tree.keystones.${n.name}.name`)
  if (n.kind === 'socket') return t('ascension.tree.socket')
  return t(`ascension.tree.regions.${n.region || 'bridge'}`)
}
// The skill the master of one craft gives themselves to
const skillOpts = Object.keys(SKILLS).map(id => ({ value: id, label: SKILLS[id].name }))
const modsOf = m => Object.entries(m || {}).map(([k, v]) => modText(k, v))
function take() { if (G.takePassive(picked.value)) play(node.value.kind === 'small' ? 'tick' : 'level') }
function drop() { if (G.dropPassive(picked.value)) play('coin') }
const gem = computed(() => (asc.value.rev, node.value.kind === 'socket' ? G.gemIn(node.value.id) : null))
const freeGems = computed(() => (asc.value.rev, asc.value.gems.filter(g => !G.socketOf(g.id))))
const gemText = g => [...modsOf(g.mods), ...(g.unique ? [t(`ascension.gems.uniques.${g.unique}`) + ': ' + modsOf(GEM_UNIQUES[g.unique]).join(', ')] : [])]

/* ---------- what the tree adds up to ---------- */
const totals = computed(() => (asc.value.rev, Object.entries(G.aetherTotals().totals).filter(([, v]) => v).map(([k, v]) => modText(k, v))))
</script>

<template>
  <div class="aether">
    <div class="map panel">
      <div class="map-tools">
        <span class="tag arcane tnum"><GameIcon name="star-swirl" :size="12" /> {{ $t('ascension.tree.points', { n: G.passivesFree(), max: G.passivePoints() }) }}</span>
        <span class="tag tnum respec" :class="{ ok: G.respecFree() }">{{ G.respecFree() ? $t('ascension.tree.respecFree') : $t('ascension.tree.respecCost', { n: RESPEC_COST }) }}</span>
        <span class="grow" />
        <button class="zb" :aria-label="$t('ascension.tree.zoomIn')" @click="zoom(1.25)"><i class="pi pi-plus" /></button>
        <button class="zb" :aria-label="$t('ascension.tree.zoomOut')" @click="zoom(0.8)"><i class="pi pi-minus" /></button>
        <button class="zb" :aria-label="$t('ascension.tree.centre')" @click="centre"><i class="pi pi-compass" /></button>
      </div>
      <svg ref="svg" class="tree-svg" :viewBox="viewBox" @pointerdown="down" @pointermove="move" @pointerup="up" @pointerleave="up" @wheel.prevent="wheel">
        <defs>
          <radialGradient id="aether-glow"><stop offset="0" stop-color="#7ad7ff" stop-opacity="0.18" /><stop offset="1" stop-color="#7ad7ff" stop-opacity="0" /></radialGradient>
        </defs>
        <circle r="620" fill="url(#aether-glow)" />
        <g v-for="r in REGIONS" :key="r.id">
          <text v-bind="{ x: Math.cos((-90 + REGIONS.indexOf(r) * 60) * Math.PI / 180) * 14 * UNIT, y: Math.sin((-90 + REGIONS.indexOf(r) * 60) * Math.PI / 180) * 14 * UNIT }" class="region-label" :fill="r.color">{{ $t(`ascension.tree.regions.${r.id}`) }}</text>
        </g>
        <line v-for="([a, b], i) in AETHER_EDGES" :key="i" :x1="pos(AETHER_NODES[a]).x" :y1="pos(AETHER_NODES[a]).y" :x2="pos(AETHER_NODES[b]).x" :y2="pos(AETHER_NODES[b]).y"
          class="edge" :class="{ on: held.has(a) && held.has(b), near: held.has(a) !== held.has(b), path: (onPath.has(a) || held.has(a)) && (onPath.has(b) || held.has(b)) && (onPath.has(a) || onPath.has(b)) }" />
        <g v-for="n in nodes" :key="n.id" class="node" :class="[n.kind, { held: held.has(n.id), open: open(n.id), picked: picked === n.id, path: onPath.has(n.id) }]"
          :transform="`translate(${pos(n).x} ${pos(n).y})`" :style="{ '--c': colorOf(n) }" @click="pick(n.id)" @pointerenter="hovered = n.id" @pointerleave="hovered = null">
          <circle v-if="picked === n.id" :r="R[n.kind] + 7" class="ring" />
          <rect v-if="n.kind === 'socket'" :x="-R.socket" :y="-R.socket" :width="R.socket * 2" :height="R.socket * 2" rx="3" transform="rotate(45)" class="dot" />
          <circle v-else :r="R[n.kind]" class="dot" />
          <circle v-if="n.kind === 'socket' && G.gemIn(n.id)" r="6" :fill="GEM_COLORS[G.gemIn(n.id).rarity]" />
          <path v-if="(n.kind === 'notable' || n.kind === 'keystone') && glyph(n, R[n.kind] * 1.15)" class="glyph" v-bind="glyph(n, R[n.kind] * 1.15)" />
        </g>
      </svg>
    </div>

    <!-- The picked node -->
    <div class="side">
      <div class="panel pad detail" :style="{ '--c': colorOf(node) }">
        <div class="kind small">{{ $t(`ascension.tree.kinds.${node.kind}`) }}</div>
        <h3 class="panel-title" style="margin:2px 0 8px">{{ nameOf(node) }}</h3>
        <ul v-if="modsOf(node.mods).length" class="mods">
          <li v-for="(m, i) in modsOf(node.mods)" :key="i">{{ m }}</li>
        </ul>
        <p v-if="node.kind === 'keystone'" class="small warn-line">{{ $t(`ascension.tree.keystones.${node.name}.desc`) }}</p>
        <div v-if="node.name === 'one_craft' && held.has(node.id)" class="craft">
          <span class="small muted">{{ $t('ascension.tree.craftPick') }}</span>
          <Select :modelValue="asc.craftSkill || null" :options="skillOpts" optionLabel="label" optionValue="value" size="small" :placeholder="$t('ascension.tree.craftNone')"
            :disabled="!!asc.craftSkill && !G.respecFree()" @update:modelValue="v => G.setCraftSkill(v)" />
        </div>
        <p v-if="node.kind === 'root'" class="small muted">{{ $t('ascension.tree.rootDesc') }}</p>
        <template v-if="node.kind === 'socket'">
          <p class="small muted" style="margin-top:0">{{ $t('ascension.tree.socketDesc') }}</p>
          <div v-if="gem" class="gem-in" :style="{ '--g': GEM_COLORS[gem.rarity] }">
            <b>{{ $t(`ascension.gems.rarity.${gem.rarity}`) }}</b>
            <div v-for="(l, i) in gemText(gem)" :key="i" class="small">{{ l }}</div>
            <Button :label="$t('ascension.gems.unsocket')" size="small" severity="secondary" outlined style="margin-top:8px" @click="G.unsocket(node.id)" />
          </div>
          <div v-else-if="held.has(node.id)" class="gem-pick">
            <button v-for="g in freeGems" :key="g.id" class="gem-row" :style="{ '--g': GEM_COLORS[g.rarity] }" @click="G.socketGem(node.id, g.id)">
              <i class="gem-dot" /> <span class="small">{{ gemText(g).join(' · ') }}</span>
            </button>
            <p v-if="!freeGems.length" class="small faint" style="margin:0">{{ G.gemsOpen() ? $t('ascension.gems.noneFree') : $t('ascension.gems.locked') }}</p>
          </div>
        </template>
        <div class="row" style="gap:8px;margin-top:12px">
          <Button v-if="!held.has(node.id) && path.length <= 1" :label="$t('ascension.tree.take')" size="small" :disabled="!G.canTakePassive(node.id)" @click="take" />
          <Button v-else-if="!held.has(node.id)" :label="$t('ascension.tree.takePath', { n: path.length })" size="small" :disabled="path.length > G.passivesFree()" @click="takeAll" />
          <Button v-else-if="node.kind !== 'root'" :label="G.respecFree() ? $t('ascension.tree.drop') : $t('ascension.tree.dropCost', { n: RESPEC_COST })" size="small" severity="secondary" outlined :disabled="!G.canDropPassive(node.id)" @click="drop" />
        </div>
        <p v-if="!held.has(node.id) && path.length > G.passivesFree()" class="small faint" style="margin:8px 0 0">{{ $t('ascension.tree.pathTooLong', { n: path.length, free: G.passivesFree() }) }}</p>
      </div>
      <div class="panel pad">
        <h3 class="panel-title"><GameIcon name="star-swirl" /> {{ $t('ascension.tree.totals') }}</h3>
        <div v-if="totals.length" class="totals">
          <span v-for="(m, i) in totals" :key="i" class="tag">{{ m }}</span>
        </div>
        <p v-else class="small muted" style="margin:0">{{ $t('ascension.tree.nothingYet') }}</p>
        <p class="small faint" style="margin:10px 0 0">{{ $t('ascension.tree.pointsHint', { total: fmt(asc.total) }) }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.aether { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; }
.map { padding: 0; overflow: hidden; position: relative; }
.map-tools { position: absolute; top: 10px; inset-inline: 10px; display: flex; gap: 6px; align-items: center; z-index: 1; pointer-events: none; }
.map-tools > * { pointer-events: auto; }
.map-tools .tag { white-space: nowrap; }
@media (max-width: 600px) { .map-tools .respec { display: none; } .map-tools .tag { font-size: 11px; } .zb { width: 30px; height: 30px; } }
.zb { width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--line-hi); background: color-mix(in srgb, var(--panel) 85%, transparent); color: var(--text); cursor: pointer; }
.tree-svg { display: block; width: 100%; aspect-ratio: 1 / 1; max-height: 720px; touch-action: none; cursor: grab; user-select: none; background: radial-gradient(circle at center, #121a2c, #0b0d16 70%); }
.tree-svg:active { cursor: grabbing; }
.region-label { font-family: var(--font-display); font-size: 26px; text-anchor: middle; dominant-baseline: middle; opacity: 0.55; pointer-events: none; }
.edge { stroke: #2c3346; stroke-width: 3; }
.edge.near { stroke: #5b5f78; stroke-dasharray: 6 5; }
.edge.on { stroke: #e2b65a; stroke-width: 4; }
.edge.path { stroke: #fff; stroke-width: 3.5; stroke-dasharray: none; opacity: 0.75; }
.node.path:not(.held) .dot { stroke: #fff; stroke-dasharray: none; }
.glyph { fill: color-mix(in srgb, var(--c) 55%, #9aa0b5); pointer-events: none; }
.node.held .glyph { fill: #fff; }
.node { cursor: pointer; }
.node .dot { fill: #161b29; stroke: #3d4459; stroke-width: 2.5; transition: fill 0.15s, stroke 0.15s; }
.node.open .dot { stroke: var(--c); stroke-dasharray: 4 3; }
.node.held .dot { fill: color-mix(in srgb, var(--c) 70%, #000); stroke: var(--c); stroke-dasharray: none; filter: drop-shadow(0 0 6px var(--c)); }
.node.notable .dot { stroke-width: 3.5; }
.node.keystone .dot { stroke-width: 4.5; }
.node.root .dot { fill: #2a2140; stroke: #e2b65a; }
.node:hover .dot { stroke: #fff; }
.ring { fill: none; stroke: #fff; stroke-width: 2; opacity: 0.8; }
.side { display: flex; flex-direction: column; gap: 14px; position: sticky; top: 12px; }
.detail { border-color: color-mix(in srgb, var(--c) 45%, var(--line)); }
.kind { color: var(--c); text-transform: uppercase; letter-spacing: 0.08em; font-size: 11px; }
.mods { margin: 0; padding-inline-start: 18px; display: flex; flex-direction: column; gap: 3px; }
.warn-line { color: var(--warn); }
.craft { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
.totals { display: flex; flex-wrap: wrap; gap: 6px; }
.totals .tag { font-size: 12px; }
.gem-in { padding: 10px; border-radius: 10px; border: 1px solid var(--g); background: color-mix(in srgb, var(--g) 10%, transparent); }
.gem-in b { color: var(--g); }
.gem-pick { display: flex; flex-direction: column; gap: 6px; max-height: 220px; overflow-y: auto; }
.gem-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
.gem-row:hover { border-color: var(--g); }
.gem-dot { width: 10px; height: 10px; flex-shrink: 0; border-radius: 3px; transform: rotate(45deg); background: var(--g); }
@media (max-width: 1000px) { .aether { grid-template-columns: 1fr; } .side { position: static; } }
</style>
