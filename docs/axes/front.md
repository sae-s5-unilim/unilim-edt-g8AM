# Axe Front (Vue 3)

> Dernière vérification : 2026-10-19 (`main` à 1ae9783). Mettre à jour cette ligne à chaque relecture.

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

## Pièges connus

- Juste après un changement de semaine ou de groupe, l'écran peut un instant afficher « Aucun
  créneau disponible » avant d'avoir chargé ; attendre la fin du chargement avant de conclure à un bug.
- La page d'emploi du temps ne fonctionne qu'avec l'API et la base démarrées (`pnpm dev`).

## Suivi

Jalon « Front » ; `gh issue list --label front`.
