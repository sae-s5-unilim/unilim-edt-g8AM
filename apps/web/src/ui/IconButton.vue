<!--
/**
 * @component IconButton
 * @description Bouton personnalisable avec une icône intégrée
 *
 * @example
 * // Bouton standard
 * <IconButton
 *   icon-class="Plus"
 *   bg-color="#FF3B30"
 *   icon-color="white"
 * />
 *
 * // Petit bouton avec ombre
 * <IconButton
 *   icon-class="X"
 *   bg-color="#4CAF50"
 *   icon-color="white"
 *   small
 *   has-shadow
 * />
 */
  -->

<script setup lang="ts">
import Icon from '@/ui/Icon.vue';
import * as icons from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    iconClass: keyof typeof icons;
    bgColor?: string;
    iconColor?: string;
    small?: boolean;
    hasShadow?: boolean;
    disabled?: boolean;
    rounded?: string;
    iconSize?: number;
    padding?: string;
  }>(),
  {
    bgColor: undefined,
    iconColor: undefined,
    small: false,
    hasShadow: false,
    disabled: false,
    rounded: undefined,
    iconSize: undefined,
    padding: undefined,
  },
);
</script>

<template>
  <!--
    Classes:
    - icon-button: classe de base
    - flex justify-center items-center: centrage de l'icône
    - cursor-pointer: curseur au survol
    - hover:brightness-75: effet de survol
    - small ? 'p-2 rounded-full' : 'p-4 rounded-xl': taille et bordures selon mode
    - shadow-md: ombre conditionnelle
  -->
  <button
    type="button"
    :class="[
      'icon-button flex justify-center items-center cursor-pointer text-black border border-black/10 brightness-100 transition-[filter] duration-200 hover:brightness-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
      props.padding ?? (props.small ? 'p-2' : 'p-4'),
      props.rounded ?? 'rounded-ctl',
      {
        'shadow-md': props.hasShadow,
        'opacity-50 pointer-events-none': props.disabled,
      },
    ]"
    :style="{ 'background-color': props.bgColor }"
  >
    <Icon
      :name="props.iconClass"
      :size="props.iconSize ?? (props.small ? 16 : 24)"
      :color="props.iconColor ?? 'black'"
      :stroke-width="2"
    />
  </button>
</template>
