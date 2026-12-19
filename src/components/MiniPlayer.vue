<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { state } from '../game/engine.js'
import { nowPlaying, musicWanted, nextSong, toggleMusic } from '../game/music.js'
import { TRACK_MAP, toggleFav } from '../game/playlist.js'

// The song playing, in the top bar: its name leads to the whole player, in the sound settings
const st = state.settings
const router = useRouter()
const song = computed(() => TRACK_MAP[nowPlaying.id] || TRACK_MAP[st.musicLast])
const wanted = computed(() => musicWanted(st))
const fav = computed(() => Array.isArray(st.musicFavs) && st.musicFavs.includes(song.value?.id))
const toPlayer = () => router.push({ path: '/settings', query: { tab: 'sound' } })
</script>

<template>
  <div v-if="song" class="chip mini" role="group" :aria-label="$t('audio.nowPlaying')">
    <button class="mini-name" :aria-label="`${song.title}. ${$t('audio.player.open')}`" v-tooltip.bottom="$t('audio.player.open')" @click="toPlayer">
      <span class="mini-bars" :class="{ on: nowPlaying.playing }" aria-hidden="true"><i /><i /><i /></span><span class="mini-title">{{ song.title }}</span>
    </button>
    <button class="mini-btn" :aria-label="$t(wanted ? 'audio.player.pause' : 'audio.player.play')" v-tooltip.bottom="$t(wanted ? 'audio.player.pause' : 'audio.player.play')" @click="toggleMusic"><i class="pi" :class="wanted ? 'pi-pause' : 'pi-play'" /></button>
    <button class="mini-btn" :aria-label="$t('audio.player.nextSong')" v-tooltip.bottom="$t('audio.player.nextSong')" @click="nextSong"><i class="pi pi-step-forward" /></button>
    <button class="mini-btn mini-fav" :class="{ on: fav }" :aria-pressed="fav" :aria-label="$t(fav ? 'audio.player.unfav' : 'audio.player.fav')" v-tooltip.bottom="$t(fav ? 'audio.player.unfav' : 'audio.player.fav')" @click="toggleFav(st, song.id)"><i class="pi" :class="fav ? 'pi-heart-fill' : 'pi-heart'" /></button>
  </div>
</template>

<style scoped>
.mini { gap: 2px; padding: 0 6px 0 4px; }
.mini button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; border-radius: 999px; }
.mini-name { display: flex; align-items: center; gap: 8px; padding: 5px 6px 5px 8px; }
.mini-title { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mini-btn { width: 28px; height: 28px; display: grid; place-items: center; color: var(--muted) !important; font-size: 12px; }
.mini-btn .pi { font-size: 12px; }
.mini-btn:hover, .mini-name:hover { background: var(--tint-2) !important; color: var(--ink) !important; }
.mini-fav.on { color: #e0607a !important; }
.mini button:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
.mini-bars { display: flex; align-items: flex-end; gap: 2px; height: 11px; }
.mini-bars i { width: 2px; height: 3px; border-radius: 1px; background: var(--muted); }
.mini-bars.on i { background: var(--gold); animation: mini 1.1s ease-in-out infinite; }
.mini-bars.on i:nth-child(2) { animation-delay: -0.4s; } .mini-bars.on i:nth-child(3) { animation-delay: -0.75s; }
@keyframes mini { 0%, 100% { height: 3px; } 50% { height: 11px; } }
@media (prefers-reduced-motion: reduce) { .mini-bars.on i { animation: none; height: 8px; } }
:root[data-motion='reduce'] .mini-bars.on i { animation: none; height: 8px; }
/* On a phone the bar is short of room: only pause and next stay, and the rest is in the sound settings */
@media (max-width: 700px) { .mini { gap: 0; padding: 0 2px; } .mini-name, .mini-fav { display: none; } .mini-btn { width: 33px; height: 32px; } }
</style>
