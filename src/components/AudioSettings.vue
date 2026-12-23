<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import ToggleSwitch from 'primevue/toggleswitch'
import Slider from 'primevue/slider'
import SelectButton from 'primevue/selectbutton'
import { useConfirm } from 'primevue/useconfirm'
import { G, state } from '../game/engine.js'
import { PROFILE_IDS } from '../game/data/audio.js'
import { TRACKS } from '../game/data/tracks.js'
import { nowPlaying, musicWanted, playSong, nextSong, prevSong, toggleMusic, seekSong } from '../game/music.js'
import { TRACK_MAP, REPEATS, songsFor, toggleFav } from '../game/playlist.js'
import { play } from '../game/sound.js'
import { speak, VOICE_SPEEDS } from '../game/voices.js'
import { applyProfile, saveCustomProfile, matchingProfile, resetAudio } from '../game/audioProfiles.js'
import GameIcon from './GameIcon.vue'
import SoundStage from './SoundStage.vue'

const { t, te } = useI18n()
const confirm = useConfirm()
const st = state.settings

/* ---------- profiles ---------- */
const PROFILE_ICONS = { classic: 'laurel-crown', night: 'night-sleep', focus: 'all-seeing-eye', alerts: 'scroll-unfurled', cinematic: 'crown', minimal: 'feather', custom: 'quill-ink' }
const active = computed(() => (void JSON.stringify(st), matchingProfile()))
function useProfile(id) { if (applyProfile(id)) G.toast(PROFILE_ICONS[id] || 'sparkles', 'audio.profileApplied', { name: t(`audio.profiles.${id}.name`) }, 'success') }
function saveMine() { saveCustomProfile(); G.toast('quill-ink', 'audio.profileSaved', {}, 'success') }

/* ---------- mixer ---------- */
const channels = [
  { on: 'music', vol: 'musicVol', label: 'settings.music', hint: 'settings.musicHint' },
  { on: 'ambience', vol: 'ambienceVol', label: 'settings.ambience', hint: 'settings.ambienceHint' },
  { on: 'sound', vol: 'sfxVol', label: 'settings.sound', hint: 'settings.soundHint' },
  { on: 'voices', vol: 'voiceVol', label: 'settings.voices', hint: 'settings.voicesHint' },
]
function setChannel(c, v) {
  st[c.on] = v
  if (v && c.on === 'sound') play('coin')
  // A few words from the tavern keeper, to hear the voices come back
  if (v && c.on === 'voices') speak(t('audio.voiceSample'), 'keeper')
}

// How fast the characters read; a few words let the player hear the new pace
const voiceSpeeds = computed(() => Object.keys(VOICE_SPEEDS).map(v => ({ value: v, label: t(`audio.voiceSpeeds.${v}`) })))
function setVoiceSpeed(v) { st.voiceSpeed = v; speak(t('audio.voiceSample'), 'keeper') }

/* ---------- music ---------- */
// Each song's two colours, which tint the stage while it plays and its mark in the list
const LOOK = {
  'glass-lanterns': ['#f2b25a', '#8a4a7a'], 'velvet-dusk': ['#b05a8a', '#4a2a6a'], 'slow-embers': ['#e0703a', '#5a2a3a'],
  'frostbound-evening': ['#8fd0f2', '#5a6fbf'], 'paper-moon-harbor': ['#f1e3b0', '#3f7f9a'], 'quiet-orbit': ['#a98bff', '#2a3a7a'],
  'snowlight-avenue': ['#cfe0f5', '#7a8ac8'], 'copper-skyline': ['#d98a4a', '#6a3a5a'], 'afterglow-transit': ['#f28a6a', '#7a4ab0'],
  'neon-orchard': ['#5ae0b0', '#a04ad0'], 'midnight-ferry': ['#4a8ac8', '#1f2f5a'], 'static-bloom': ['#e88ab8', '#4a5a8a'],
  'lucid-overpass': ['#6ac8e8', '#5a5ad0'], 'shatter-protocol': ['#e8506a', '#3a3a8a'], 'crimson-margin': ['#c8324a', '#4a1a3a'],
  'overdrive-cathedral': ['#c9a0f0', '#6a2a5a'], 'last-light-collapse': ['#ffcf8a', '#a84a5a'], 'breakpoint-crown': ['#e2c35a', '#5a3a8a'],
  'fault-line-waltz': ['#8ab87a', '#3a5a6a'], 'iron-rain-requiem': ['#8a9ab0', '#3a3f5a'],
}
const colorsOf = id => LOOK[id] || ['#e2b65a', '#6f5cd2']
const song = computed(() => TRACK_MAP[nowPlaying.id] || TRACK_MAP[st.musicLast] || TRACKS[0])
const songTitle = track => {
  const key = `audio.tracks.${track.id.replaceAll('-', '_')}`
  return te(key) ? t(key) : track.title
}
const wanted = computed(() => musicWanted(st))
const favs = computed(() => new Set(Array.isArray(st.musicFavs) ? st.musicFavs : []))
const onlyFavs = computed(() => !!st.musicFavsOnly)
const playable = computed(() => new Set(songsFor(st)))
const scopes = computed(() => [{ value: false, label: t('audio.player.scope.all') }, { value: true, label: t('audio.player.scope.favs') }])
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const total = computed(() => { const list = songsFor(st); return t('audio.player.total', { n: list.length, t: clock(list.reduce((a, id) => a + TRACK_MAP[id].secs, 0)) }) })
const line = computed(() => {
  if (nowPlaying.offline) return t('audio.player.offline')
  if (nowPlaying.ended) return t('audio.player.ended')
  if (!wanted.value) return t('audio.player.off')
  if (st.musicRepeat === 'one') return t('audio.player.repeat.one')
  return nowPlaying.next ? t('audio.player.next', { title: songTitle(TRACK_MAP[nowPlaying.next]) }) : t('audio.player.lastOne')
})
const cycleRepeat = () => { st.musicRepeat = REPEATS[(REPEATS.indexOf(st.musicRepeat) + 1) % REPEATS.length] }
// Tapping the song that is playing pauses it
const tapSong = id => (id === nowPlaying.id && (wanted.value || !nowPlaying.offline) ? toggleMusic() : playSong(id))
function reset() {
  confirm.require({
    header: t('audio.resetTitle'), message: t('audio.resetMessage'), icon: 'pi pi-refresh',
    acceptLabel: t('audio.reset'), rejectLabel: t('common.cancel'), rejectProps: { severity: 'secondary', outlined: true },
    accept: () => { resetAudio(); G.toast('gears', 'audio.resetDone', {}, 'success') },
  })
}
</script>

<template>
  <div class="stack">
    <!-- The stage: the song playing, drawn as it sounds, and its controls -->
    <section class="stage" :style="{ '--a': colorsOf(song.id)[0], '--b': colorsOf(song.id)[1] }">
      <SoundStage :colors="colorsOf(song.id)" :active="nowPlaying.playing" />
      <div class="stage-body">
        <div class="stage-kicker">{{ $t('audio.nowPlaying') }} · {{ $t('audio.player.playing', { n: TRACKS.indexOf(song) + 1, total: TRACKS.length }) }}</div>
        <div class="stage-head">
          <h2 class="stage-title">{{ songTitle(song) }}</h2>
          <button class="round" :class="{ lit: favs.has(song.id) }" :aria-pressed="favs.has(song.id)" :aria-label="$t(favs.has(song.id) ? 'audio.player.unfav' : 'audio.player.fav')"
            v-tooltip.top="$t(favs.has(song.id) ? 'audio.player.unfav' : 'audio.player.fav')" @click="toggleFav(st, song.id)"><i class="pi" :class="favs.has(song.id) ? 'pi-heart-fill' : 'pi-heart'" /></button>
        </div>
        <div class="stage-next" aria-live="polite">{{ line }}</div>
        <div class="seek">
          <span class="tnum">{{ clock(nowPlaying.at) }}</span>
          <input type="range" min="0" :max="Math.floor(nowPlaying.secs || song.secs)" step="1" :value="Math.floor(nowPlaying.at)" :disabled="!nowPlaying.id"
            :style="{ '--at': (nowPlaying.at / (nowPlaying.secs || song.secs)) * 100 + '%' }" :aria-label="$t('audio.player.seek')" :aria-valuetext="clock(nowPlaying.at)" @input="e => seekSong(+e.target.value)" />
          <span class="tnum">{{ clock(nowPlaying.secs || song.secs) }}</span>
        </div>
        <div class="stage-controls">
          <button class="round" :class="{ lit: st.musicShuffle }" :aria-pressed="!!st.musicShuffle" :aria-label="$t(st.musicShuffle ? 'audio.player.shuffleOn' : 'audio.player.shuffleOff')"
            v-tooltip.top="$t(st.musicShuffle ? 'audio.player.shuffleOn' : 'audio.player.shuffleOff')" @click="st.musicShuffle = !st.musicShuffle">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4-3M13.5 10c1-1.7 2.2-3 4-3H21M18.5 4.5 21 7l-2.5 2.500M18.5 14.5 21 17l-2.5 2.5" /></svg>
          </button>
          <button class="round big" :aria-label="$t('audio.player.prev')" v-tooltip.top="$t('audio.player.prev')" @click="prevSong"><i class="pi pi-step-backward-alt" /></button>
          <button class="listen" :class="{ on: nowPlaying.playing }" :aria-label="$t(wanted ? 'audio.player.pause' : 'audio.player.play')" @click="toggleMusic"><i class="pi" :class="wanted ? 'pi-pause' : 'pi-play'" /></button>
          <button class="round big" :aria-label="$t('audio.player.nextSong')" v-tooltip.top="$t('audio.player.nextSong')" @click="nextSong"><i class="pi pi-step-forward-alt" /></button>
          <button class="round" :class="{ lit: st.musicRepeat !== 'off' }" :aria-label="$t(`audio.player.repeat.${st.musicRepeat}`)" v-tooltip.top="$t(`audio.player.repeat.${st.musicRepeat}`)" @click="cycleRepeat">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11V9.500A3.5 3.5 0 0 1 7.5 6H20M17 3l3 3-3 3M20 13v1.500a3.5 3.5 0 0 1-3.5 3.500H4M7 21l-3-3 3-3" /></svg>
            <b v-if="st.musicRepeat === 'one'" class="one" aria-hidden="true">1</b>
          </button>
        </div>
      </div>
    </section>

    <!-- The songs -->
    <section class="panel pad songs-panel">
      <div class="songs-head">
        <div class="grow">
          <h3 class="panel-title" style="margin-bottom:4px"><GameIcon name="crystal-ball" /> {{ $t('audio.player.library') }} <span class="small faint">{{ total }}</span></h3>
          <p class="small muted" style="margin:0">{{ $t(onlyFavs && !favs.size ? 'audio.player.noFavs' : 'audio.player.intro') }}</p>
        </div>
        <SelectButton :modelValue="onlyFavs" :options="scopes" optionLabel="label" optionValue="value" :allowEmpty="false" size="small" :aria-label="$t('audio.player.scope.label')" @update:modelValue="v => (st.musicFavsOnly = v)" />
      </div>
      <ol class="songs">
        <li v-for="(s, i) in TRACKS" :key="s.id" class="song" :class="{ playing: song.id === s.id, out: !playable.has(s.id) }" :style="{ '--a': colorsOf(s.id)[0], '--b': colorsOf(s.id)[1] }">
          <button class="song-play" :aria-label="$t('audio.player.playSong', { title: songTitle(s) })" :aria-current="song.id === s.id || undefined" @click="tapSong(s.id)">
            <span class="song-mark">
              <span v-if="song.id === s.id && nowPlaying.playing" class="eq" aria-hidden="true"><i /><i /><i /></span>
              <template v-else><span class="song-n tnum">{{ i + 1 }}</span><i class="pi pi-play song-go" /></template>
            </span>
            <span class="song-title">{{ songTitle(s) }}</span>
            <span class="song-time tnum">{{ clock(s.secs) }}</span>
          </button>
          <button class="song-fav" :class="{ on: favs.has(s.id) }" :aria-pressed="favs.has(s.id)" :aria-label="`${$t(favs.has(s.id) ? 'audio.player.unfav' : 'audio.player.fav')}: ${songTitle(s)}`" @click="toggleFav(st, s.id)"><i class="pi" :class="favs.has(s.id) ? 'pi-heart-fill' : 'pi-heart'" /></button>
        </li>
      </ol>
    </section>

    <!-- Mixer -->
    <div class="panel pad">
      <h3 class="panel-title"><i class="pi pi-sliders-h" style="color:var(--gold)" /> {{ $t('audio.mixer') }}</h3>
      <div class="vol">
        <span class="grow">{{ $t('settings.masterVol') }}</span>
        <Slider v-model="st.masterVol" :min="0" :max="100" :disabled="st.muted" class="vol-slider" :aria-label="$t('settings.masterVol')" />
        <span class="tnum small muted vol-n">{{ st.masterVol }}</span>
      </div>
      <div v-for="c in channels" :key="c.on" class="vol">
        <ToggleSwitch :inputId="'pref-' + c.on" :modelValue="st[c.on]" @update:modelValue="v => setChannel(c, v)" />
        <label class="grow" :for="'pref-' + c.on">{{ $t(c.label) }}<span class="small faint block">{{ $t(c.hint) }}</span></label>
        <Slider v-model="st[c.vol]" :min="0" :max="100" :disabled="!st[c.on] || st.muted" class="vol-slider" :aria-label="$t(c.label)" />
        <span class="tnum small muted vol-n">{{ st[c.vol] }}</span>
      </div>
      <div class="pref">
        <span class="grow">{{ $t('audio.voiceSpeed') }}<span class="small faint block">{{ $t('audio.voiceSpeedHint') }}</span></span>
        <SelectButton :modelValue="st.voiceSpeed || 'normal'" :options="voiceSpeeds" optionLabel="label" optionValue="value" :allowEmpty="false" :disabled="st.voices === false" :aria-label="$t('audio.voiceSpeed')" @update:modelValue="setVoiceSpeed" />
      </div>
      <label class="pref" for="pref-hidden"><span class="grow">{{ $t('settings.muteHidden') }}<span class="small faint block">{{ $t('audio.muteHiddenHint') }}</span></span><ToggleSwitch v-model="st.muteHidden" inputId="pref-hidden" /></label>
      <label class="pref" for="pref-muted"><span class="grow">{{ $t('settings.muteAll') }}</span><ToggleSwitch v-model="st.muted" inputId="pref-muted" /></label>
      <label class="pref" for="pref-area"><span class="grow">{{ $t('audio.areaAmbience') }}<span class="small faint block">{{ $t('audio.areaAmbienceHint') }}</span></span><ToggleSwitch v-model="st.areaAmbience" inputId="pref-area" /></label>
    </div>

    <!-- Profiles -->
    <div class="panel pad">
      <h3 class="panel-title"><GameIcon name="sparkles" /> {{ $t('audio.profilesTitle') }}</h3>
      <p class="small muted" style="margin-top:0">{{ $t('audio.profilesIntro') }}</p>
      <div class="profiles">
        <button v-for="id in [...PROFILE_IDS, ...(st.customProfile ? ['custom'] : [])]" :key="id" class="profile" :class="{ on: active === id }" @click="useProfile(id)">
          <GameIcon :name="PROFILE_ICONS[id]" :size="18" />
          <b>{{ $t(`audio.profiles.${id}.name`) }}</b>
          <span class="small muted">{{ $t(`audio.profiles.${id}.desc`) }}</span>
        </button>
      </div>
      <div class="row wrap" style="margin-top:12px;gap:8px">
        <span class="small muted grow">{{ active ? $t('audio.profileNow', { name: $t(`audio.profiles.${active}.name`) }) : $t('audio.profileEdited') }}</span>
        <Button :label="$t('audio.saveMine')" icon="pi pi-save" size="small" severity="secondary" outlined @click="saveMine" />
        <Button :label="$t('audio.reset')" icon="pi pi-refresh" size="small" severity="secondary" text @click="reset" />
      </div>
    </div>

  </div>
</template>

<style scoped>
/* The stage */
.stage { position: relative; min-height: 340px; border-radius: 22px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--a) 35%, transparent);
  box-shadow: 0 30px 60px -30px color-mix(in srgb, var(--a) 50%, #000), inset 0 0 0 1px rgba(255, 255, 255, 0.04); display: flex; align-items: flex-end; }
.stage-body { position: relative; z-index: 1; width: 100%; padding: 28px 28px 22px; background: linear-gradient(180deg, transparent, rgba(5, 4, 10, 0.75) 60%); color: #f4eee2; }
.stage-kicker { font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: rgba(244, 238, 226, 0.6); }
.stage-title { margin: 4px 0 2px; font-family: var(--font-display); font-weight: 400; font-size: clamp(30px, 5vw, 46px); letter-spacing: 0.03em; line-height: 1.05;
  background: linear-gradient(90deg, #fff, color-mix(in srgb, var(--a) 70%, #fff)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.stage-head { display: flex; align-items: center; gap: 14px; }
.stage-next { font-size: 13.5px; color: rgba(244, 238, 226, 0.7); min-height: 1.4em; }
.seek { display: flex; align-items: center; gap: 12px; margin: 14px 0 12px; font-size: 12px; color: rgba(244, 238, 226, 0.7); }
.seek input { flex: 1; min-width: 0; height: 18px; margin: 0; background: none; appearance: none; cursor: pointer; }
.seek input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, var(--a) var(--at), rgba(255, 255, 255, 0.18) var(--at)); }
.seek input::-moz-range-track { height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.18); }
.seek input::-moz-range-progress { height: 4px; border-radius: 2px; background: var(--a); }
.seek input::-webkit-slider-thumb { appearance: none; width: 14px; height: 14px; margin-top: -5px; border-radius: 50%; background: #fff; box-shadow: 0 0 12px color-mix(in srgb, var(--a) 80%, transparent); }
.seek input::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: #fff; }
.stage-controls { display: flex; align-items: center; justify-content: center; gap: 14px; }
.listen { width: 60px; height: 60px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center; color: #12101a; font-size: 19px;
  background: linear-gradient(135deg, #fff, color-mix(in srgb, var(--a) 60%, #fff)); box-shadow: 0 10px 30px -8px color-mix(in srgb, var(--a) 80%, transparent); transition: transform 0.2s; }
.listen:hover { transform: scale(1.06); }
.round { position: relative; flex-shrink: 0; width: 40px; height: 40px; border-radius: 50%; border: 0; display: grid; place-items: center; background: none; color: rgba(244, 238, 226, 0.6); font-size: 16px; cursor: pointer; transition: background 0.2s, color 0.2s; }
.round:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
.round.big { font-size: 20px; color: rgba(244, 238, 226, 0.9); }
.round.lit { color: color-mix(in srgb, var(--a) 75%, #fff); }
.round svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.one { position: absolute; top: 3px; right: 3px; min-width: 14px; border-radius: 7px; background: #fff; color: #12101a; font-size: 10px; line-height: 14px; text-align: center; }
.listen:focus-visible, .round:focus-visible, .seek input:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

/* The songs */
.songs-head { display: flex; align-items: flex-end; gap: 12px 20px; flex-wrap: wrap; margin-bottom: 12px; }
.songs-head .grow { flex: 1 1 260px; }
.songs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px 18px; }
/* Two columns, read downwards, only where the panel itself has room for them */
.songs-panel { container-type: inline-size; }
@container (min-width: 560px) { .songs { grid-auto-flow: column; grid-template: repeat(10, auto) / repeat(2, minmax(0, 1fr)); } }
.song { display: flex; align-items: center; border-radius: 12px; transition: background 0.2s, opacity 0.2s; }
.song:hover { background: var(--tint-1); }
.song.playing { background: linear-gradient(90deg, color-mix(in srgb, var(--a) 20%, transparent), transparent); }
.song.out { opacity: 0.5; }
.song-play { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 7px 4px 7px 8px; border: 0; border-radius: 12px; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
.song-mark { flex-shrink: 0; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: #fff; font-size: 12px; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  background: linear-gradient(145deg, color-mix(in srgb, var(--a) 70%, #14101e), color-mix(in srgb, var(--b) 80%, #14101e)); }
.song-go { display: none; font-size: 12px; }
.song-play:hover .song-n { display: none; } .song-play:hover .song-go { display: block; }
.song-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.song-time { color: var(--muted); font-size: 12.5px; }
.song-fav { flex-shrink: 0; width: 40px; height: 40px; border: 0; border-radius: 50%; background: none; color: var(--faint); font-size: 15px; cursor: pointer; }
.song-fav:hover { color: var(--ink); }
.song-fav.on { color: #e0607a; }
.song-play:focus-visible, .song-fav:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
.eq { display: flex; align-items: flex-end; gap: 2px; height: 14px; }
.eq i { width: 3px; background: #fff; border-radius: 1px; animation: eq 0.9s ease-in-out infinite; }
.eq i:nth-child(2) { animation-delay: -0.3s; } .eq i:nth-child(3) { animation-delay: -0.6s; }
@keyframes eq { 0%, 100% { height: 3px; } 50% { height: 14px; } }
@media (prefers-reduced-motion: reduce) { .eq i { animation: none; height: 9px; } }
:root[data-motion='reduce'] .eq i { animation: none; height: 9px; }
@media (max-width: 600px) { .stage { min-height: 300px; } .stage-body { padding: 20px 18px 18px; } .stage-controls { gap: 8px; } }
.profiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; }
.profile { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 12px; border-radius: 12px; cursor: pointer; text-align: start;
  border: 1px solid var(--line); background: var(--tint-1); color: inherit; font: inherit; }
.profile .gi { color: var(--muted); }
.profile:hover { border-color: var(--line-hi); }
.profile.on { border-color: var(--gold); background: rgba(226, 182, 90, 0.08); }
.profile.on .gi { color: var(--gold); }
.pref { display: flex; align-items: center; gap: 12px; padding: 8px 0; cursor: pointer; }
.vol { display: flex; align-items: center; gap: 12px; padding: 8px 0; }
.vol label { cursor: pointer; }
.vol-slider { width: 130px; flex-shrink: 0; }
.vol-n { width: 26px; text-align: end; }
.block { display: block; }
@media (max-width: 520px) { .vol { flex-wrap: wrap; } .vol > .grow { flex: 1 1 calc(100% - 64px); } .vol-slider { width: auto; flex: 1 1 calc(100% - 60px); margin: 4px 8px 6px; } }
</style>
