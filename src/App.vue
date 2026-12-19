<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
import Dialog from 'primevue/dialog'
import Drawer from 'primevue/drawer'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import { useToast } from 'primevue/usetoast'
import { G, state, HP_REGEN, HP_REGEN_COMBAT } from './game/engine.js'
import { help, tip } from './ui/tips.js'
import { throttled } from './ui/throttled.js'
import { session, exitToTitle, continueGame } from './game/loop.js'
import { SKILLS } from './game/data/skills.js'
import { ITEMS } from './game/data/items.js'
import { ROLES, DIFFICULTIES } from './game/data/character.js'
import { fmt, fmtTime, fmtClock } from './game/format.js'
import { cue, notify } from './game/sound.js'
import { SHARDS } from './game/data/crown.js'
import { AREAS } from './game/data/combat.js'
import { regionOfActivity, regionPath } from './game/data/world.js'
import { startAmbient, stopAmbient, setScene, applyAudioSettings, areaFor, setCaptionHandler } from './game/music.js'
import { setCompactNumbers } from './game/format.js'
import { zoomFor } from './game/data/settings.js'
import { onError } from './game/feedback.js'
import { watchForUpdates } from './game/updates.js'
import { tm, tHtml, tmHtml } from './i18n/index.js'
import { tellMoment } from './ui/moments.js'
import NavMenu from './components/NavMenu.vue'
import HelpTip from './components/HelpTip.vue'
import MiniPlayer from './components/MiniPlayer.vue'
import { weatherAt, nextWeather, skyMods } from './game/data/weather.js'
import { modText } from './i18n/mods.js'
import ActivityDock from './components/ActivityDock.vue'
import WalletChip from './components/WalletChip.vue'
import GlobalSearch from './components/GlobalSearch.vue'
import MythicFound from './components/MythicFound.vue'
import GameIcon from './components/GameIcon.vue'
import ItemTile from './components/ItemTile.vue'
import OfflineSummary from './components/OfflineSummary.vue'
import TitleScreen from './components/TitleScreen.vue'
import BottomNav from './components/BottomNav.vue'
import TutorialCoach from './components/TutorialCoach.vue'
import TrackerBell from './components/TrackerBell.vue'
import UpdateNotes from './components/UpdateNotes.vue'
import { newsUnseen, markNewsSeen, unseenUpdates } from './ui/news.js'
import { titled } from './game/data/cosmetics.js'
import { RARITY_TINT } from './game/data/omens.js'

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const drawer = ref(false)
const menu = ref()
// The top bar's height, for panels that stick right under it
const topbar = ref()
let barSize
watch(topbar, el => {
  barSize?.disconnect()
  if (!el || typeof ResizeObserver === 'undefined') return
  barSize = new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-h', el.offsetHeight + 'px'))
  barSize.observe(el)
})
onUnmounted(() => barSize?.disconnect())

// Keyboard and screen reader users land on the new screen, not back at the top of the menu
const content = ref()
const toContent = () => content.value?.focus({ preventScroll: true })
watch(() => route.path, (to, from) => { if (from) nextTick(toContent) })

const title = computed(() => (route.name === 'skill' ? SKILLS[route.params.id]?.name : route.name === 'region' ? AREAS.find(a => a.id === route.params.region)?.name : route.meta.titleKey && t(route.meta.titleKey)) || 'Aetheria')
const hpPct = computed(() => (Math.max(0, state.hp) / G.maxHp()) * 100)
const fest = computed(() => G.activeFestival())
// Weather follows the clock (it changes every few hours, the same for everyone)
const wx = throttled(() => (void state.lastTick, weatherAt()), 10000)
const wxLook = computed(() => {
  const w = wx.value.weather, clearNight = w.id === 'clear' && wx.value.night
  return { icon: clearNight ? null : w.icon, pi: clearNight ? 'pi pi-moon' : w.pi, key: clearNight ? 'clearNight' : w.id, tint: w.tint }
})
// Built when hovered: it reads the clock and every modifier of the sky
function wxTip() {
  const w = wx.value, next = nextWeather()
  const lines = []
  if (w.weather.event) lines.unshift({ text: t('weather.eventLine'), kind: 'gold' })
  lines.push({ text: t('weather.changesIn', { t: fmtTime(Math.max(0, (w.endsAt - Date.now()) / 1000)) }), kind: 'muted' })
  if (next.weather.event && next.weather.id !== w.weather.id) lines.push({ text: t('weather.comingLine', { name: next.weather.name }), kind: 'gold' })
  // What the sky does to the game right now: the weather, the season and the night
  for (const part of skyMods(w)) {
    lines.push({ text: t(`weather.from.${part.from}`, { season: t(`weather.seasons.${w.season}`) }), kind: 'gold' })
    for (const [k, v] of Object.entries(part.mods)) lines.push({ text: modText(k, v), kind: v < 0 ? 'bad' : 'ok' })
    if (part.from === 'weather' && w.weather.monster > 1) lines.push({ text: t('weather.monsters', { v: Math.round((w.weather.monster - 1) * 100) }), kind: 'bad' })
  }
  return tip(t(`weather.${wxLook.value.key}.name`), t(`weather.${wxLook.value.key}.desc`), lines)
}
// Music follows what the hero is doing and the weather; settings apply as soon as they change
watch(() => ({ weather: wx.value.weather.id, night: wx.value.night, area: areaFor() }), setScene, { immediate: true, deep: true })
watch(() => ({ ...state.settings }), st => {
  applyAudioSettings()
  setCompactNumbers(st.compactNumbers)
  document.documentElement.dataset.motion = st.reduceMotion ? 'reduce' : ''
  // Vision aids: colours, contrast and font (styles/main.css)
  document.documentElement.dataset.vision = st.colorBlind ? 'cvd' : ''
  document.documentElement.dataset.contrast = st.highContrast ? 'high' : ''
  document.documentElement.dataset.font = st.plainFont ? 'plain' : ''
  // Text size scales the whole game, not the title screen (it belongs to the save)
  document.documentElement.style.zoom = session.inGame ? zoomFor(st.textSize) : ''
}, { immediate: true, deep: true })
watch(() => session.inGame, on => (on ? startAmbient() : stopAmbient()), { immediate: true })
watch(() => session.inGame, on => { document.documentElement.style.zoom = on ? zoomFor(state.settings.textSize) : '' })
const toggleMute = () => { state.settings.muted = !state.settings.muted }
// Climate events are announced when they begin
watch(() => wx.value.block, (b, old) => {
  const w = wx.value.weather
  if (old === undefined) return
  // Every change is announced, since it changes how the game plays; climate events stand out
  push(w.icon || 'sparkles', tHtml(w.event ? 'weather.started' : 'weather.changed', { name: w.name }), w.event ? 'rare' : 'info', 7000)
  cue('weather')
})
// The "?" next to the screen title explains the screen you are on
const screenHelp = computed(() => (route.name && te(`help.screens.${String(route.name)}.body`) ? `screens.${String(route.name)}` : null))
// The companion chip: hunger follows the clock, so it is re-read on every tick
const pal = computed(() => {
  void state.lastTick
  const p = G.companion()
  const c = state.companions
  const eggs = G.readyEggs()
  if (!p) return eggs ? { icon: 'cosmic-egg', tint: '#b38cff', full: 0, alert: true, tip: t('pets.chip.egg'), egg: true } : null
  const mood = G.hungerState(p.id)
  const alert = mood === 'starving' || mood === 'hungry' || c.basket.length > 0 || eggs > 0
  const tip = c.basket.length ? t('pets.chip.gifts', { name: G.petName(p.id), n: c.basket.length }) : eggs ? t('pets.chip.egg') : t('pets.chip.' + mood, { name: G.petName(p.id) })
  return { icon: p.icon, tint: p.tint, full: G.fullness(p.id), alert, tip, gifts: c.basket.length }
})
const unspent = computed(() => G.attrPoints() + G.talentPoints())
const menuItems = computed(() => [
  { label: t('heroMenu.viewHero'), icon: 'pi pi-user', command: () => router.push('/') },
  { label: t('nav.settings'), icon: 'pi pi-cog', command: () => router.push('/settings') },
  { label: t('heroMenu.feedback'), icon: 'pi pi-comments', command: () => router.push({ path: '/settings', query: { tab: 'feedback' } }) },
  { label: t('heroMenu.saveNow'), icon: 'pi pi-save', command: () => { G.save(); G.toast('locked-chest', 'heroMenu.saved', {}, 'success') } },
  { separator: true },
  { label: t('heroMenu.mainMenu'), icon: 'pi pi-sign-out', command: () => exitToTitle() },
])

const SHARD_ICON = Object.fromEntries(SHARDS.map(s => [s.id, s.icon]))
// Game messages that are alerts of their own
const NOTIFY_CUE = { 'notify.unpaid': 'unpaid', 'notify.queueDone': 'queueDone' }
const SEVERITY = { warn: 'warn', success: 'success', error: 'error', rare: 'secondary', info: 'info' }
const offs = []
// Takes the game back from the other tab, with whatever it played meanwhile
const playHere = () => continueGame(G.slot)
onUnmounted(() => offs.splice(0).forEach(off => off()))

/* Keyboard: the search box opens with Ctrl+K (⌘K on a Mac) or "/", single letters jump to the main
   screens and "?" lists them all. Nothing fires while typing in a field or with a window open */
const searching = ref(false)
const showKeys = ref(false)
const typing = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
// Where the current activity is played
const activityRoute = () => {
  const a = state.activity
  if (!a) return null
  if (a.type === 'skill') return '/skill/' + a.skill
  const region = regionOfActivity(a)
  return { tower: '/tower', omen: '/omens', weekly: '/weekly', festival: '/festival' }[a.kind] || (region ? regionPath(region) : '/combat')
}
const JUMPS = { h: '/', i: '/inventory', c: '/combat', q: '/quests', t: '/tavern', p: '/pets', ',': '/settings' }
const SHORTCUTS = [['Ctrl K', 'search'], ['/', 'search'], ['A', 'activity'], ...Object.entries(JUMPS).map(([k, to]) => [k.toUpperCase(), to]), ['?', 'keys'], ['Esc', 'close']]
function onKey(e) {
  if (!session.inGame || session.elsewhere || session.catching !== null) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searching.value = true; return }
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('.p-dialog-mask')) return
  const key = e.key.toLowerCase()
  if (key === '/') { e.preventDefault(); searching.value = true }
  else if (key === '?') showKeys.value = true
  else if (key === 'a' && activityRoute()) router.push(activityRoute())
  else if (JUMPS[key] && G.screenOpen(JUMPS[key])) router.push(JUMPS[key])
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
const keyLabel = what => (what.startsWith('/') ? t(what === '/' ? 'nav.hero' : `nav.${what.slice(1)}`) : t(`keys.${what}`))
// Pop-ups follow the player's choice: all, the important ones (no plain notes), or warnings only
const push = (icon, detail, kind = 'info', life = 3500) => {
  const level = state.settings.toasts
  if ((level === 'none' && kind !== 'warn') || (level === 'important' && kind === 'info')) return
  toast.add({ severity: SEVERITY[kind] || 'info', summary: '', detail, life, icon })
}
const quiet = () => state.settings.toasts !== 'all'
// A moment told the same way here and in the welcome-back summary (ui/moments.js)
const tellPush = (evt, d, life) => {
  const told = tellMoment(evt, d)
  if (told) push(told[0], told[1], told[2] === 'myth' ? 'rare' : told[2], life)
}

onMounted(() => {
  // Every subscription is dropped again on unmount, so a reloaded interface never shows a message twice
  const on = (evt, fn) => offs.push(G.on(evt, fn))
  on('toast', e => push(e.icon, tmHtml(e.msg), e.kind))
  on('levelup', d => { if (quiet()) return; cue('levelUp'); push(SKILLS[d.skill].icon, tHtml('toast.levelUp', { level: d.level, skill: SKILLS[d.skill].name }), 'success', 4500) })
  on('herolevel', l => { cue('heroLevel', { notify: [t('toast.heroLevelPlain', { level: l }), t('toast.pointsToSpend')] }); push('laurel-crown', tHtml('toast.heroLevel', { level: l }), 'success', 6000) })
  on('mastery', d => quiet() || tellPush('mastery', d, 4500))
  // Ultra rare finds get their own window (MythicFound); this only rings and notifies
  on('mythic', d => cue('rareDrop', { notify: [t('mythic.notify', { tier: t('mythic.tiers.' + d.tier) }), ITEMS[d.item].name] }))
  on('rare', d => { cue('rareDrop'); tellPush('rare', d, 5500) })
  on('achievement', d => { cue('achievement'); tellPush('achievement', d, 5500) })
  on('elite', d => { cue('elite'); tellPush('elite', d, 5000) })
  on('bossPhase', e => push(e.monster.icon, tHtml('toast.bossPhase', { name: e.monster.name, phase: t(`fighting.phases.${e.id}.name`).toLowerCase() }), 'warn', 4500))
  on('huntStreak', d => { cue('huntStreak'); tellPush('huntStreak', d, 5000) })
  on('guildRank', d => { cue('guildRank'); tellPush('guildRank', d, 5500) })
  on('guildLeader', d => { cue('guildRank'); tellPush('guildLeader', d, 7000) })
  on('guildSeal', d => { cue('guildRank'); tellPush('guildSeal', d, 6000) })
  on('leaderFell', d => tellPush('leaderFell', d, 8000))
  on('bountyDone', d => { cue('guildRank'); tellPush('bountyDone', d, 6000) })
  on('beastSlain', d => { cue('guildRank'); tellPush('beastSlain', d, 8000) })
  on('guildTierUp', d => { cue('guildRank'); tellPush('guildTierUp', d, 7000) })
  on('guildRival', d => { cue('elite'); tellPush('guildRival', d, 7000) })
  on('rivalWon', d => { cue('guildRank'); tellPush('rivalWon', d, 5500) })
  on('masterwork', d => { cue('masterwork'); tellPush('masterwork', d, 6000) })
  on('favour', d => { cue('quest'); tellPush('favour', d, 5000) })
  on('guardian', d => { cue('guardian'); tellPush('guardian', d, 6000) })
  on('hybrid', d => { cue('hybrid'); tellPush('hybrid', d, 7000) })
  on('jailed', d => { cue('jailed'); tellPush('jailed', d, 6000) })
  on('shard', s => { cue('shard', { notify: [t('crown.foundPlain', { shard: t(`crown.shards.${s.id}.name`) }), t('crown.foundHint')] }); tellPush('shard', s, 8000) })
  on('shardPower', e => { cue('quest'); push(SHARD_ICON[e.id] || 'crown', tHtml('crown.powerUsed', { power: t(`crown.powers.${e.power}.name`) }), 'success', 5000) })
  on('ending', d => { cue('chapter'); tellPush('ending', d, 9000) })
  on('chapter', d => { cue('chapter'); tellPush('chapter', d, 6500) })
  on('quest', d => { cue('quest'); tellPush('quest', d, 5500) })
  on('pet', p => { cue('pet', { notify: [t('toast.petPlain', { name: p.name }), p.desc] }); tellPush('pet', p, 8000) })
  on('petEgg', () => { cue('petEgg', { notify: [t('toast.petEggPlain'), t('toast.petEggHint')] }); tellPush('petEgg', null, 8000) })
  on('petLevel', d => { cue('petLevel'); tellPush('petLevel', d, 4500) })
  on('petBond', d => { cue('petLevel', { sound: 'quest' }); tellPush('petBond', d, 5500) })
  on('weeklyKill', d => { cue('weeklyKill', { notify: [d.boss.name, t('weekly.slainHint')] }); tellPush('weeklyKill', d, 8000) })
  on('streak', d => { cue('dailyStreak'); push('flame', tHtml('toast.streak', { n: d.n }), 'success', 6000) })
  on('death', () => cue('death'))
  on('retreat', () => cue('retreat'))
  on('companionQuest', d => { tellPush('companionQuest', d, 6000) })
  on('overrun', d => { cue('omen'); tellPush('overrun', d, 8000) })
  on('ascend', e => { if (e.completed) push('laurels-trophy', tHtml('trials.completedToast', { name: t(`trials.list.${e.completed}.name`) }), 'success', 8000) })
  // The first error of a session says where to report it; later ones are only kept for the report
  let errorShown = false
  offs.push(onError(() => { if (errorShown || !session.inGame) return; errorShown = true; push('cross-mark', tHtml('feedback.errorToast'), 'warn', 10000) }))
  // A new release went live while the game was open: it stays up until closed
  if (import.meta.env.PROD) offs.push(watchForUpdates(() => push('quill-ink', tHtml('updates.ready'), 'warn', 0)))
  on('saveFailed', () => push('cross-mark', tHtml('backup.saveFailed'), 'warn', 15000))
  on('backupReminder', () => push('locked-chest', tHtml('backup.reminderToast'), 'warn', 12000))
  on('record', d => { cue('achievement'); tellPush('record', d, 7000) })
  on('echo', d => { cue('achievement'); tellPush('echo', d, 7000) })
  on('unlock', d => { cue('quest'); tellPush('unlock', d, 8000) })
  on('cleansed', d => { cue('quest'); tellPush('cleansed', d, 8000) }) // the fight's stop message already tells who won and the gold lost
  on('expedition', r => { cue('expedition', { sound: r.ok ? 'quest' : 'bad' }); tellPush('expedition', r, 6000) })
  on('dungeon', d => { cue('dungeon'); tellPush('dungeon', d, 5000) })
  on('event', d => { cue('omen'); tellPush('event', d, 7000) })
  on('omenSign', e => push('crystal-ball', tmHtml(e.msg), 'info', 7000))
  on('boon', d => { cue('boon'); tellPush('boon', d, 6000) })
  on('wish', d => { cue('wish'); tellPush('wish', d, 7000) })
  on('notify', n => {
    const id = NOTIFY_CUE[n.key]
    if (id) cue(id, { notify: [t('notify.title'), tm(n)] })
    else notify(t('notify.title'), tm(n))
  })
  // Sound captions for what can be heard but not seen
  setCaptionHandler(key => push('sparkles', tHtml(`audio.captions.${key}`), 'info', 3500))
})

const off = computed(() => session.offline)
// After an update, returning players see what changed once; new players start with it seen
const news = ref(false)
const newsList = ref([])
watch(() => session.inGame, on => {
  if (!on) return
  if (session.welcome) markNewsSeen()
  else if (newsUnseen()) { newsList.value = unseenUpdates(); news.value = true }
}, { immediate: true })
function closeNews(all) {
  news.value = false
  markNewsSeen()
  if (all) router.push('/settings')
}
const ev = computed(() => G.currentEvent())
const omenSign = computed(() => G.omenSign())
function startAdventure() {
  session.welcome = false
  // New characters follow the guided tutorial from the hero screen
  if (!state.tutorial.done) { router.push('/'); return }
  const start = { warrior: '/combat', ranger: '/skill/woodcutting', mage: '/skill/runecrafting', artisan: '/skill/mining', rogue: '/skill/thieving', paladin: '/skill/prayer' }
  router.push(start[state.role] || '/skill/mining')
}
</script>

<template>
  <div class="bg-aura" aria-hidden="true" />

  <TitleScreen v-if="!session.inGame" />

  <template v-else>
    <a href="#content" class="skip-link" @click.prevent="toContent">{{ $t('common.skipToContent') }}</a>
    <div class="app">
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-mark"><GameIcon name="crown" :size="24" /></div>
          <div><div class="brand-name">Aetheria</div><div class="brand-sub">{{ $t('app.tagline') }}</div></div>
        </div>
        <div class="nav-scroll"><NavMenu /></div>
      </aside>

      <main class="main">
        <header ref="topbar" class="topbar">
          <div class="topbar-title">{{ title }}<HelpTip v-if="screenHelp" :k="screenHelp" :params="{ skill: title }" class="screen-help" /></div>
          <div class="chips">
            <button class="chip search-chip" :aria-label="$t('search.label')" v-tooltip.bottom="$t('search.tip')" @click="searching = true"><i class="pi pi-search" /></button>
            <button class="chip mute-chip" :aria-label="$t(state.settings.muted ? 'settings.unmute' : 'settings.mute')" v-tooltip.bottom="$t(state.settings.muted ? 'settings.unmute' : 'settings.mute')" @click="toggleMute">
              <i class="pi" :class="state.settings.muted ? 'pi-volume-off' : 'pi-volume-up'" />
            </button>
            <MiniPlayer v-if="route.path !== '/settings'" />
            <span class="chip wx-chip" :style="{ '--c': wxLook.tint }" v-tooltip.bottom="wxTip" role="img" :aria-label="$t(`weather.${wxLook.key}.name`)">
              <GameIcon v-if="wxLook.icon" :name="wxLook.icon" :size="15" /><i v-else :class="wxLook.pi" />
            </span>
            <span class="chip hp-chip" v-tooltip.bottom="() => help('top.hp', { out: HP_REGEN, fight: HP_REGEN_COMBAT })">
              <GameIcon name="glass-heart" :size="15" />
              <span class="mini-hp"><i :style="{ width: hpPct + '%' }" /></span>
              {{ Math.max(0, state.hp) }}/{{ G.maxHp() }}
            </span>
            <span class="chip" v-tooltip.bottom="() => help('top.combat')"><GameIcon name="crossed-swords" :size="15" />{{ G.combatLevel() }}</span>
            <span class="chip" v-tooltip.bottom="() => help('top.total')"><GameIcon name="star-medal" :size="15" />{{ G.totalLevel() }}</span>
            <router-link v-if="omenSign" to="/omens" class="chip omen-chip sign" v-tooltip.bottom="() => tip($t('omens.signTitle'), $t(G.omenSignHint()))"><GameIcon name="crystal-ball" :size="15" />…</router-link>
            <router-link v-else-if="ev && state.event" to="/omens" class="chip omen-chip" :style="{ '--c': RARITY_TINT[ev.rarity] }" v-tooltip.bottom="() => tip(ev.name, ev.desc)">
              <GameIcon :name="ev.icon" :size="15" />{{ ev.name }} · {{ fmtClock(state.event.t) }}
            </router-link>
            <router-link v-if="fest" to="/festival" class="chip fest-chip" :style="{ '--c': fest.tint }" v-tooltip.bottom="() => tip(fest.name, fest.desc, [{ text: $t('help.top.festTokens', { n: fmt(G.festivalState().tokens) }), kind: 'gold' }])"><GameIcon :name="fest.icon" :size="15" />{{ fmt(G.festivalState().tokens) }}</router-link>
            <router-link v-if="pal" to="/pets" class="chip pal-chip" :class="{ alert: pal.alert }" :style="{ '--c': pal.tint }" v-tooltip.bottom="pal.tip" :aria-label="pal.tip">
              <GameIcon :name="pal.icon" :size="15" />
              <span v-if="!pal.egg" class="pal-meter" :class="{ low: pal.full < 25 }"><i :style="{ width: pal.full + '%' }" /></span>
              <b v-if="pal.gifts" class="pal-gifts">{{ pal.gifts }}</b>
            </router-link>
            <WalletChip />
          </div>
          <TrackerBell />
          <button class="hero-chip" :aria-label="$t('heroMenu.label')" @click="menu.toggle($event)">
            <span class="hero-portrait">
              <ItemTile :icon="state.avatar" :tint="state.tint" size="sm" :tip="false" />
              <span v-if="unspent" class="hero-dot" />
            </span>
            <span class="hero-meta">
              <b>{{ titled(state.name, G.heroTitle()) }}</b>
              <span class="small muted">{{ $t('common.lvlShort', { n: G.heroLevel() }) }} · {{ ROLES[state.role].name }}</span>
              <span class="bar thin"><i :style="{ width: G.heroProgress() * 100 + '%' }" /></span>
            </span>
            <i class="pi pi-angle-down muted" />
          </button>
          <Menu ref="menu" :model="menuItems" popup />
          <GlobalSearch v-model="searching" />
          <MythicFound />
          <Dialog v-model:visible="showKeys" modal dismissableMask :header="$t('keys.title')" :style="{ width: 'min(380px, calc(100vw - 24px))' }">
            <div v-for="[k, what] in SHORTCUTS" :key="k" class="kv"><span>{{ keyLabel(what) }}</span><kbd class="key">{{ k }}</kbd></div>
          </Dialog>
        </header>

        <section id="content" ref="content" class="view" tabindex="-1" :aria-label="title">
          <TutorialCoach />
          <router-view v-slot="{ Component }">
            <transition name="page" mode="out-in">
              <component :is="Component" :key="route.fullPath" />
            </transition>
          </router-view>
        </section>
      </main>
    </div>

    <ActivityDock />
    <BottomNav @menu="drawer = true" />

    <Drawer v-model:visible="drawer" header="Aetheria" class="nav-drawer">
      <NavMenu @navigate="drawer = false" />
    </Drawer>
  </template>

  <Toast position="top-right">
    <template #message="{ message }">
      <div class="toast-body">
        <GameIcon :name="message.icon" :size="26" />
        <span class="toast-text" v-html="message.detail" />
      </div>
    </template>
  </Toast>
  <ConfirmDialog style="width: min(460px, calc(100vw - 32px))" />

  <Dialog :visible="news && !off && !session.welcome" modal :header="$t('changelog.whatsNew')" style="width: min(560px, calc(100vw - 32px))" @update:visible="closeNews(false)">
    <!-- Every update since the one last seen, newest first -->
    <section v-for="(e, i) in newsList" :key="e.id" :class="{ 'news-more': i > 0 }">
      <div class="row news-head">
        <ItemTile :icon="e.icon" size="md" :tip="false" />
        <div class="grow">
          <b class="news-title">{{ $t(`changelog.entries.${e.id}.title`) }}</b>
          <div class="small muted">{{ e.version ? $t('changelog.beta', { v: e.version.split('beta.')[1] }) : $t('changelog.live') }}</div>
        </div>
      </div>
      <UpdateNotes :entry="e" />
    </section>
    <template #footer>
      <Button :label="$t('changelog.seeAll')" icon="pi pi-list" severity="secondary" text @click="closeNews(true)" />
      <Button :label="$t('changelog.gotIt')" icon="pi pi-check" @click="closeNews(false)" />
    </template>
  </Dialog>

  <OfflineSummary />


  <Dialog :visible="session.inGame && session.welcome" modal :header="$t('welcome.title', { name: state.name })" style="width: min(540px, calc(100vw - 32px))" @update:visible="session.welcome = false">
    <div class="row" style="margin-bottom:14px">
      <ItemTile :icon="state.avatar" :tint="state.tint" size="lg" :tip="false" />
      <div>
        <b>{{ ROLES[state.role].name }}</b> · <span class="hue" :style="{ '--hue': DIFFICULTIES[state.difficulty].color }">{{ DIFFICULTIES[state.difficulty].name }}</span>
        <div class="small muted">{{ ROLES[state.role].desc }}</div>
      </div>
    </div>
    <ul class="muted" style="padding-inline-start:18px;line-height:1.7;margin:0">
      <li v-for="i in 8" :key="i" v-html="$t(`welcome.tips.${i - 1}`)" />
    </ul>
    <p v-if="!state.tutorial.done" class="welcome-guide"><GameIcon name="treasure-map" :size="20" /><span v-html="$t('welcome.tutorial')" /></p>
    <template #footer><Button :label="$t('welcome.start')" icon="pi pi-arrow-right" iconPos="right" @click="startAdventure" /></template>
  </Dialog>

  <!-- The same game opened in another tab: this one stopped without saving over it -->
  <div v-if="session.elsewhere" class="catching" role="alertdialog" aria-labelledby="elsewhere-title">
    <div class="catching-box">
      <GameIcon name="crystal-ball" :size="30" />
      <b id="elsewhere-title">{{ $t('elsewhere.title') }}</b>
      <p class="small muted" style="margin:0">{{ $t('elsewhere.text') }}</p>
      <div class="row wrap" style="justify-content:center;gap:8px">
        <Button :label="$t('elsewhere.here')" icon="pi pi-play" size="small" @click="playHere" />
        <Button :label="$t('elsewhere.menu')" icon="pi pi-sign-out" size="small" severity="secondary" outlined @click="exitToTitle" />
      </div>
    </div>
  </div>

  <!-- Offline progress that takes a while to work out -->
  <div v-if="session.catching !== null" class="catching" role="status" aria-live="polite">
    <div class="catching-box">
      <GameIcon name="hourglass" :size="30" />
      <b>{{ $t('offline.catching') }}</b>
      <span class="bar"><i :style="{ width: Math.round(session.catching * 100) + '%' }" /></span>
      <small class="muted tnum">{{ Math.round(session.catching * 100) }}%</small>
    </div>
  </div>
</template>

<style>
.catching { position: fixed; inset: 0; z-index: 3000; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: blur(3px); }
.catching-box { display: flex; flex-direction: column; align-items: center; gap: 12px; width: min(320px, calc(100vw - 48px)); padding: 24px; border-radius: 16px; background: var(--panel); border: 1px solid var(--line-hi); text-align: center; }
.catching-box .gi { color: var(--gold); }
.catching-box .bar { width: 100%; }
.nav-drawer { width: min(300px, 86vw) !important; }
.nav-drawer .p-drawer-footer { padding: 0 12px 12px; }
.welcome-guide { display: flex; align-items: center; gap: 10px; margin: 16px 0 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--gold) 10%, transparent); border: 1px solid var(--line-hi); }
.welcome-guide .gi { color: var(--gold); flex-shrink: 0; }
.nav-drawer .p-drawer-title { font-family: var(--font-display); font-weight: 400; color: var(--gold); }
.omen-chip { --c: #b38cff; color: var(--ink); text-decoration: none; border-color: color-mix(in srgb, var(--c) 55%, transparent) !important; animation: evGlow 2.2s infinite; }
.omen-chip .gi { color: var(--c); }
.omen-chip.sign { color: var(--muted); letter-spacing: 0.2em; }
.fest-chip { color: var(--ink); text-decoration: none; border-color: color-mix(in srgb, var(--c) 55%, transparent) !important; }
.fest-chip .gi { color: var(--c); }
.screen-help { font-size: 14px; margin-inline-start: 8px; }
.news-head { gap: 14px; margin-bottom: 16px; }
.news-more { margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--line); }
.news-title { font-family: var(--font-display); font-size: 19px; letter-spacing: 0.03em; }
.wx-chip .gi, .wx-chip .pi { color: var(--c); }
.wx-chip .pi { font-size: 14px; }
.mute-chip { cursor: pointer; font: inherit; color: var(--muted); }
.mute-chip:hover { color: var(--ink); }
.pal-chip { color: var(--ink); text-decoration: none; border-color: color-mix(in srgb, var(--c) 45%, transparent) !important; }
.pal-chip .gi { color: var(--c); }
.pal-chip.alert { animation: palNudge 2.4s ease-in-out infinite; }
.pal-meter { width: 30px; height: 6px; border-radius: 4px; background: var(--tint-2); overflow: hidden; }
.pal-meter i { display: block; height: 100%; background: var(--ok); border-radius: inherit; transition: width 0.4s; }
.pal-meter.low i { background: var(--warn); }
.pal-gifts { min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--gold); color: #1a1408; font-size: 10.5px; display: grid; place-items: center; }
@keyframes palNudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); box-shadow: 0 0 14px -4px var(--c); } }
@media (prefers-reduced-motion: reduce) { .pal-chip.alert { animation: none; } }
@keyframes evGlow { 50% { box-shadow: 0 0 14px -2px color-mix(in srgb, var(--c) 70%, transparent); } }
.hero-chip { display: flex; align-items: center; gap: 10px; padding-block: 5px; padding-inline: 5px 10px; border-radius: 14px; background: var(--panel); border: 1px solid var(--line);
  color: var(--ink); font: inherit; cursor: pointer; transition: border-color 0.2s; }
.hero-chip:hover { border-color: var(--line-hi); }
.hero-portrait { position: relative; }
.hero-dot { position: absolute; top: -3px; inset-inline-end: -3px; width: 10px; height: 10px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px var(--bg); animation: pulseDot 1.6s infinite; }
@keyframes pulseDot { 50% { transform: scale(1.3); } }
.hero-meta { display: flex; flex-direction: column; gap: 2px; text-align: start; min-width: 110px; line-height: 1.15; }
.hero-meta b { font-size: 14px; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 1280px) { .hero-meta { display: none; } }
.key { font: 12px ui-monospace, monospace; padding: 2px 7px; border-radius: 6px; border: 1px solid var(--line-hi); background: var(--tint-2); color: var(--ink); }
</style>
