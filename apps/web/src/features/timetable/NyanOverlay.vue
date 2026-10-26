<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import {
  IMAGE_LOCALE,
  construireChats,
  demarrerMusique,
  demarrerMusiqueLocale,
  lireReglage,
} from './nyan';

// Blague, voir nyan.ts : ne fait rien sans VITE_BLAGUE_NYAN=1.
const props = defineProps<{ actif: boolean }>();

const reglage = lireReglage(import.meta.env);
const coupe = ref(false);
// Le fichier local est tenté d'abord ; s'il manque, on retombe sur le chat dessiné.
const imageLocale = ref(reglage.local);
let arreterMusique: (() => void) | null = null;

/** Frange rouge et cyan qui tremble sur tout le texte de la page (style global plus bas). */
function definirTremblement(allume: boolean) {
  document.documentElement.classList.toggle('nyan-rgb', allume);
}

function couperMusique() {
  arreterMusique?.();
  arreterMusique = null;
}

function couper() {
  coupe.value = true;
  couperMusique();
  definirTremblement(false);
}

watch(
  () => props.actif,
  (actif) => {
    if (!reglage.actif) return;
    couperMusique();
    definirTremblement(actif);
    if (actif) {
      coupe.value = false;
      arreterMusique = reglage.local
        ? demarrerMusiqueLocale(reglage.volume)
        : demarrerMusique(reglage.volume);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  couperMusique();
  definirTremblement(false);
});

// Chats dans tous les sens, voir construireChats.
const CHATS = construireChats();

// Bandes du sillage, de haut en bas.
const BANDES = ['#e5484d', '#f5a524', '#f7d63e', '#46a758', '#3e9bf5', '#8e4ec6'];
</script>

<template>
  <div
    v-if="reglage.actif && props.actif && !coupe"
    class="nyan pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    aria-hidden="true"
  >
    <div
      v-for="(chat, index) in CHATS"
      :key="index"
      class="nyan-trajet"
      :class="{ 'nyan-secondaire': index > 0 }"
      :style="{
        '--x0': `${chat.x0}vmax`,
        '--y0': `${chat.y0}vmax`,
        '--x1': `${chat.x1}vmax`,
        '--y1': `${chat.y1}vmax`,
        '--duree': `${chat.duree}s`,
        '--delai': `${chat.delai}s`,
      }"
    >
      <div
        class="nyan-corps"
        :style="{
          transform: `rotate(${chat.angle}deg) scale(${chat.taille}, ${chat.taille * chat.miroir})`,
        }"
      >
        <div v-if="!imageLocale" class="nyan-sillage">
          <span v-for="couleur in BANDES" :key="couleur" :style="{ backgroundColor: couleur }" />
        </div>
        <img
          v-if="imageLocale"
          class="nyan-chat"
          :src="IMAGE_LOCALE"
          width="420"
          alt=""
          @error="imageLocale = false"
        />
        <svg v-else class="nyan-chat" viewBox="0 0 64 40" width="128" height="80">
          <rect
            x="6"
            y="6"
            width="38"
            height="28"
            rx="4"
            fill="#f4b6c2"
            stroke="#3b2f3a"
            stroke-width="2"
          />
          <circle cx="16" cy="14" r="1.6" fill="#d9457a" />
          <circle cx="28" cy="12" r="1.6" fill="#d9457a" />
          <circle cx="22" cy="22" r="1.6" fill="#d9457a" />
          <circle cx="36" cy="24" r="1.6" fill="#d9457a" />
          <circle cx="14" cy="28" r="1.6" fill="#d9457a" />
          <path
            d="M44 14 L47 5 L52 12 L58 5 L60 15 Z"
            fill="#9a9aa5"
            stroke="#3b2f3a"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <rect
            x="42"
            y="12"
            width="20"
            height="18"
            rx="5"
            fill="#9a9aa5"
            stroke="#3b2f3a"
            stroke-width="2"
          />
          <circle cx="50" cy="20" r="1.8" fill="#3b2f3a" />
          <circle cx="57" cy="20" r="1.8" fill="#3b2f3a" />
          <path
            d="M51 25 Q53.5 27.5 56 25"
            fill="none"
            stroke="#3b2f3a"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <rect
            x="10"
            y="33"
            width="5"
            height="5"
            rx="1.5"
            fill="#9a9aa5"
            stroke="#3b2f3a"
            stroke-width="1.6"
          />
          <rect
            x="32"
            y="33"
            width="5"
            height="5"
            rx="1.5"
            fill="#9a9aa5"
            stroke="#3b2f3a"
            stroke-width="1.6"
          />
        </svg>
      </div>
    </div>
    <button
      type="button"
      class="pointer-events-auto fixed bottom-4 right-4 rounded-md bg-slate-900/80 px-3 py-1.5 text-sm text-white hover:bg-slate-900"
      @click="couper"
    >
      Couper la blague
    </button>
  </div>
</template>

<style scoped>
/* Point d'ancrage nul au centre de l'écran : l'animation le déplace, le corps tourne autour. */
.nyan-trajet {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  animation: nyan-traverse var(--duree) linear var(--delai) infinite;
}

/* Le museau du chat est posé sur le point d'ancrage ; le sillage traîne derrière. */
.nyan-corps {
  position: absolute;
  right: 0;
  top: 0;
  display: flex;
  align-items: center;
  width: max-content;
  translate: 0 -50%;
  transform-origin: right center;
}

.nyan-sillage {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  width: 40vmax;
  height: 48px;
}

.nyan-sillage span {
  flex: 1;
}

.nyan-chat {
  flex-shrink: 0;
  margin-left: -8px;
  animation: nyan-rebond 0.5s ease-in-out infinite alternate;
}

@keyframes nyan-traverse {
  from {
    transform: translate(var(--x0), var(--y0));
  }
  to {
    transform: translate(var(--x1), var(--y1));
  }
}

@keyframes nyan-rebond {
  from {
    transform: translateY(-4px);
  }
  to {
    transform: translateY(4px);
  }
}

/* Sans animation : un seul chat reste immobile au centre. */
@media (prefers-reduced-motion: reduce) {
  .nyan-trajet,
  .nyan-chat {
    animation: none;
  }

  .nyan-secondaire {
    display: none;
  }
}
</style>

<!-- Global : la classe est posée sur <html> pendant la blague seulement, puis retirée. -->
<style>
@property --nyan-decalage {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}

/* Le décalage saute entre trois valeurs de 2 à 5 px : ça tremble sans clignoter. */
@keyframes nyan-tremblement {
  0% {
    --nyan-decalage: 3px;
  }
  33% {
    --nyan-decalage: 5px;
  }
  66% {
    --nyan-decalage: -2px;
  }
  100% {
    --nyan-decalage: 3px;
  }
}

html.nyan-rgb {
  animation: nyan-tremblement 0.6s steps(1, end) infinite;
}

html.nyan-rgb * {
  text-shadow:
    calc(var(--nyan-decalage) * -1) calc(var(--nyan-decalage) * 0.3) rgba(255, 0, 60, 0.85),
    var(--nyan-decalage) calc(var(--nyan-decalage) * -0.3) rgba(0, 200, 255, 0.85);
}

@media (prefers-reduced-motion: reduce) {
  html.nyan-rgb {
    animation: none;
  }

  html.nyan-rgb * {
    text-shadow: none;
  }
}
</style>
