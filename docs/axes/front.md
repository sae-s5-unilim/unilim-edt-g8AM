# Axe Front (Vue 3)

> Dernière vérification : 2026-10-22 (`main` à c43a62e). Mettre à jour cette ligne à chaque relecture.

`apps/web` : Vue 3 + TypeScript + Vite + vue-router, repris de `legacy/`.

## Arborescence

| Dossier                                                     | Contenu                                                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/ui/`                                                   | composants génériques, sans logique métier (`form/`, `popup/`, `list/`, `navigation/`)                |
| `src/features/<domaine>/`                                   | un dossier par domaine : `calendar`, `timetable`, `groups`, `rooms`, `teachers`, `teachings`, `years` |
| `src/pages/`                                                | une page par route, voir `src/router.ts`                                                              |
| `src/services/`                                             | appels à l'API, un service par domaine, plus `adapters.ts`                                            |
| `src/api/client.ts`                                         | client HTTP unique                                                                                    |
| `src/layouts/`, `stores/`, `composables/`, `types/`, `css/` | inchangés                                                                                             |

Un composant appelé par une seule page reste dans son domaine ; il ne monte dans `ui/` que lorsqu'un
deuxième domaine s'en sert.

## Règles

- **Appels à l'API uniquement via `src/services`** (client `src/api/client.ts`).
- `services/adapters.ts` traduit la nouvelle API vers les types historiques du front, en attendant que
  les composants utilisent les types de `packages/shared`. Un champ ajouté côté API se répercute dans
  l'adaptateur et son test (`adapters.spec.ts`).
- Pas de `any` dans le code neuf. Il reste des **avertissements** ESLint hérités (`any` venant des
  réponses de l'ancienne application), laissés en avertissement pour ne pas bloquer la CI : ils se
  résorbent écran par écran. `pnpm typecheck:web` a des erreurs héritées connues.
- Une année n° 1 est écrite en dur dans quelques composants (dette connue).
- **Vérifier un changement front en lançant l'application et en regardant le comportement**, pas
  seulement avec les tests ; sinon le dire dans la PR.
- Style : sobre, cohérent avec les composants existants (voir `src/css` et `src/ui`).

## Lancer

`pnpm dev` (API et front, plus la base et le solveur en conteneurs) ou `pnpm dev:web` pour le front
seul (Vite). Le port du front est fixé dans `apps/web/vite.config.ts` (variable `VITE_PORT`, valeur
par défaut dans ce fichier) : **ne pas se fier au port écrit dans le README**, lire la sortie de Vite.

Tests du front : `pnpm --filter @unilim-edt/web test` (Vitest). Types : `pnpm typecheck:web`.

## Blague « chat arc-en-ciel » (retirable)

Pendant une génération d'EDT, une trentaine de chats arc-en-ciel traversent l'écran dans tous les sens avec une musique composée
en WebAudio, et une frange rouge/cyan qui tremble sur le texte de la page (classe `nyan-rgb` posée sur
`<html>` pendant la génération, retirée ensuite ; désactivée par `prefers-reduced-motion`). **Éteinte par défaut** : elle ne s'active que si `VITE_BLAGUE_NYAN=1` est posée au
lancement du front (`VITE_BLAGUE_NYAN=1 pnpm dev:web`) ou à sa construction. `VITE_BLAGUE_NYAN_VOLUME`
(0 à 1, 0,3 par défaut) règle le volume de la page, pas celui du système. Un bouton « Couper la
blague » l'arrête. Code : `features/timetable/nyan.ts`, `NyanOverlay.vue`, et deux lignes dans
`pages/TimetablePage.vue`. Avec `VITE_BLAGUE_NYAN_LOCAL=1`, le front cherche aussi `apps/web/public/blague-locale/nyan.gif` et
`nyan.mp3`, que chacun dépose chez soi : **ces fichiers ne vont jamais dans le dépôt** (droits
d'auteur), le dossier est ignoré par git. S'ils manquent, on retombe sur le chat et l'air d'origine.
Pour la retirer : supprimer ces fichiers et ces deux lignes.

## Pièges connus

- Juste après un changement de semaine ou de groupe, l'écran peut un instant afficher « Aucun
  créneau disponible » avant d'avoir chargé ; attendre la fin du chargement avant de conclure à un bug.
- La page d'emploi du temps ne fonctionne qu'avec l'API et la base démarrées (`pnpm dev`).

## Suivi

Jalon « Front » ; `gh issue list --label front`.
