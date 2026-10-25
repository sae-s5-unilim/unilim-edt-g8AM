import forms from '@tailwindcss/forms';
import defaultTheme from 'tailwindcss/defaultTheme';
import { themeColors, themeRadius, themeShadow } from './src/css/theme';

/** @type {import('tailwindcss').Config} */
export default {
  // theme.ts n'est pas parcouru : ses noms (« card »…) produiraient des classes inutiles.
  content: ['./index.html', './src/**/*.{vue,ts}', '!./src/css/theme.ts'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', ...defaultTheme.fontFamily.sans],
      },
      // Couleurs, rayons et ombres de la maquette (#402) : voir src/css/theme.ts.
      colors: themeColors,
      borderRadius: themeRadius,
      boxShadow: themeShadow,
    },
  },
  plugins: [forms],
};
