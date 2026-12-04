# Axe Front (Vue 3)

> Dernière vérification : 2026-12-04 (`main` à 820a09f). Mettre à jour cette ligne à chaque relecture.

`apps/web` : Vue 3 + TypeScript + Vite + vue-router.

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

Disponibilités des salles et des enseignants : un seul éditeur,
`features/availabilities/AvailabilityEditor.vue` (tableau, fenêtre d'ajout et de modification,
contrôles), avec le type commun `AvailabilityRuleInput` (`types/models/availabilities.ts`).
`RoomAvailabilities.vue` et `TeacherAvailabilities.vue` ne font que lui passer leurs libellés ;
l'enseignant ajoute `with-kinds` (règles « Disponible uniquement » et « Créneau souhaité », blocage
des autres jours, créneau 17 h 30-19 h 30). Une correction se fait une fois, dans l'éditeur.

## Règles

- **Appels à l'API uniquement via `src/services`** (client `src/api/client.ts`).
- `services/adapters.ts` traduit la nouvelle API vers les types historiques du front, en attendant que
  les composants utilisent les types de `packages/shared`. Un champ ajouté côté API se répercute dans
  l'adaptateur et son test (`adapters.spec.ts`).
- **Aucun `any`** : `no-explicit-any` et `no-unsafe-*` sont des erreurs pour le front comme pour
  l'API (`eslint.config.mjs`), et `pnpm typecheck` vérifie aussi le front (`vue-tsc`). Une réponse
  de l'API se type par `packages/shared` (`api.get<Type>`) ; le type d'un cours de l'EDT passe en
  `SlotType` par `toSlotType` (`services/adapters.ts`). Les types partagés des grilles d'EDT
  (`GroupRow`, `EventDropPayload`, `EventHoverSource`) sont dans `types/models/edt.ts`, et le texte
  d'une erreur pour l'écran vient de `errorText` (`composables/useErrorMessage.ts`).
- **Grilles de l'EDT** : `TimetableGrid.vue` (jours en colonnes) et `HorizontalTimetableGrid.vue`
  (jours en lignes) ne gardent que leur géométrie. Le reste est commun : `useTimetableGrid.ts`
  (couleurs des types, infobulle, glisser-déposer avec les cases possibles demandées à l'API, calage
  sur le début possible le plus proche (`dropSnap.ts`), refus ou dépôt, fenêtre de modification, mise
  en attente par clic droit), `gridTime.ts` (heures de
  8 h à 20 h par demi-heure, fermeture du samedi, code court d'une ressource, couleurs) et
  `editPopupData.ts` (le cours pour la fenêtre de modification, aussi pour la zone d'attente de
  `TimetablePage`). Une correction de comportement se fait là, pas dans une grille.
- **Couleurs des types de cours** : un seul endroit, `composables/useCourseTypeColors.ts`. Il demande
  `/course-type-styles` une fois pour toute l'application (repli sur le thème si l'API ne répond pas,
  nouvelle demande à l'écran suivant) ; la SAÉ, absente de l'API, garde la couleur du thème.
  `courseColorKey` (SAE reconnue à l'intitulé) et `courseBackground` (l'évaluation remplace la couleur
  du type) servent aux deux grilles, à la légende et aux cartes de la zone d'attente de
  `TimetablePage` (bord gauche et pastille `.badge-course` à la couleur du type), et au prévisionnel
  (`CalendarSlot.vue` ; en-têtes CM / TD / TP et étiquettes des lignes des semaines en colonnes,
  `CalendarWeekColumns.vue`, par `features/calendar/headerColors.ts`, couleur du type éclaircie).
  Ne plus écrire de couleur de type en dur.
- **Bandes de groupes et traits des grilles** : `features/timetable/gridBands.ts`. `leafRows` donne
  les lignes (vue horizontale) ou colonnes (vue verticale) d'une promotion : sous-groupes, et groupes
  sans sous-groupe ; `groupBands` les regroupe par groupe, un groupe sur deux sur fond bleuté, le
  second sous-groupe un ton plus clair, le nom du groupe écrit une fois (« G1 » puis « A », « B »).
  Traits : jour 2 px, groupe et heure pleine en gris moyen, sous-groupe et demi-heure (tirets) plus
  clairs ; couleurs dans `themeColors.grid` (`css/theme.ts`), passées aux styles par `gridLineVars`.
  Les traits d'heures sont une couche au-dessus des bandes (`hourLinesStyle`) ; les cours restent
  au-dessus. Sans promotion choisie, pas de bandes.
- **Listes par période** (`ui/list/ListManager.vue`) : un élément apparaît dans les périodes de
  `periodIds` s'il en a, sinon dans celle de `period` (comparée à l'identifiant de la période
  affichée) ; `badge` ajoute une courte mention après le nom. `SelectOption.group` range les options
  d'un `BaseSelect` en `<optgroup>`. Un enseignement sur toute l'année d'une promotion passe par
  `features/teachings/teachingPeriods.ts` (voir `docs/axes/referentiels.md`).
- Le sélecteur d'enseignement du calendrier suit l'année choisie : ses semestres sont ceux de cette
  année (`features/calendar/periodChoices.ts`). Chaque année, dupliquée ou non, a ses propres
  identifiants de périodes : ne jamais écrire en dur les identifiants 1 à 6. Les gestes du calendrier
  prévisionnel (clic, clic droit, glisser, « Répéter ») et ses deux dispositions (semaines en lignes
  ou en colonnes, choix gardé sous la clé `edt_calendrier_disposition`) sont décrits dans
  `docs/axes/calendrier-edt.md`. Le tableau défile dans son propre cadre, en-têtes figés : ne pas
  remettre de défilement horizontal sur la page (`AdminCalendarPage.vue`).
- **Vérifier un changement front en lançant l'application et en regardant le comportement**, pas
  seulement avec les tests ; sinon le dire dans la PR.
- Style : sobre, cohérent avec les composants existants (voir `src/css` et `src/ui`).
- **Accessibilité des formulaires** (règles SonarQube `Web:InputWithoutLabelCheck`, `Web:S6853`,
  `Web:S5256`) : chaque champ a un `<label for>` relié à son `id`, ou un `aria-label` quand il n'y a
  pas de libellé visible ; dans un composant qui peut s'afficher deux fois, l'`id` vient de `useId()`.
- **Props facultatives dont le type contient `boolean`** : leur donner `undefined` par défaut
  (`withDefaults`, comme `ui/form/BaseCheckbox.vue`) quand « absente » doit se distinguer de `false`.
  Sinon Vue remplace la prop absente par `false` : c'est ce qui inversait la case à cocher quand
  `trueValue` n'était pas passé.
  Un `<label>` ne sert qu'à nommer un champ : le titre d'un groupe de cases devient un `<span>` relié
  par `aria-labelledby` (`role="group"` ou `role="radiogroup"`). Un tableau a des `<th scope>`. Un
  élément cliquable est un `<button>` ou un `<label>` ; un fond de fenêtre qui ferme au clic ferme
  aussi par Échap. Les sélecteurs de recherche (`TeachingSearchSelect`, `TeacherSearchSelect`)
  prennent `input-id` pour qu'un libellé les désigne.

## Prévu / EDT (page EDT)

`features/timetable/ComparisonPanel.vue` (panneau à droite de la grille : damier, légende, détail de
la case choisie) et `ComparisonMatrix.vue` (le damier : ressources en lignes, publics en colonnes
sous les bandes CM / TD / TP aux couleurs des en-têtes du prévisionnel (`useHeaderColors`), totaux « placé/prévu » en heures). Le
calcul est dans `weekComparison.ts`, les appels dans `getWeekComparisonSources`
(`services/timetableService.ts`, jamais en cache). Le bouton « Prévu / EDT » porte le nombre de cases
en écart (vert à 0). Ouvert ou fermé est gardé dans le navigateur (`localStorage`, clé
`edt_timetable_comparison`, lecture protégée). « Plein écran » fait couvrir la page au panneau
(cases plus grandes, intitulés complets) ; « Réduire » ou Échap (`useDialogEscape`) le remet à côté
de la grille. Règles de comparaison : `docs/axes/calendrier-edt.md`.

## Écran de génération (page EDT)

Pendant une génération, `features/timetable/GenerationProgress.vue` remplace la grille : une
petite semaine qui se remplit de cours aux couleurs des types (une **illustration**, pas les vrais
cours : le solveur ne rend aucun résultat partiel), avec un mortier (`GraduationCap` de Lucide) qui
oscille dans son coin, la barre et une carte par promotion. Chaque carte a son **chronomètre** :
« depuis 0:25 » en calcul, « en 0:42 » une fois prête. Le temps qui court part du premier relevé
« en calcul » vu par l'écran (pas de `startedAt`, pour ne pas dépendre d'un écart d'horloge avec le
serveur) ; la durée finale vient de `startedAt` et `finishedAt`. Le cache du front ne garde jamais
`/generations` (`api/cache.ts`) : avec un délai, l'écran relirait un état périmé. Textes calculés dans
`generationProgress.ts` (fonctions pures, testées), où `SOLVER_TIME_LIMIT_SECONDS` reprend la
limite de 90 s du solveur : à changer avec elle. Le chronomètre compte aussi la préparation des
données (lecture en base, construction du modèle), que cette limite ne compte pas : il peut dépasser
1:30, et la ligne sous les cartes le dit (« préparation des données en plus »).

À la fin, si toutes les promotions ont abouti (une promotion sans créneau à placer compte comme
prête), `GraduationCapBurst.vue` lance huit chapeaux pendant environ 2 s, du bas de la fenêtre
vers le haut, sans bloquer les clics (calque fixé à la fenêtre : la grille dépasse souvent de
l'écran). Rien en cas d'échec, de délai dépassé ou de solveur absent. Avec
`prefers-reduced-motion`, la grille se remplit sans rebond et la volée n'a pas lieu.

## Génération en cours (page EDT)

Pour l'administrateur seulement (`!isReaderOrExtended`, comme le bouton « Générer l'EDT ») : tant
qu'une génération est suivie depuis la page, ou qu'une génération de la semaine affichée a le statut
`RUNNING` sur le serveur, « Générer l'EDT » et « Placer les cours en attente/absents » sont
bloqués, l'emploi du temps ne se modifie plus (le mode édition se coupe, « Activer Édition » et
« Marquer la semaine réalisée » sont grisés avec une infobulle, ajout et glisser-déposer refusés),
et quitter la page demande confirmation (fenêtre « Génération en cours » pour un
changement de route, alerte du navigateur pour un rechargement ou une fermeture d'onglet). La
génération continue sur le serveur si l'on quitte. Une demande `PENDING` ne bloque rien : sans solveur, elle peut attendre sans fin, et
l'API la remplace à la demande suivante. La page relit les générations de la semaine
(`getWeekGenerations`, `services/timetableService.ts`, jamais en cache) toutes les 2 s tant que l'une
tourne, puis recharge la grille quand elle se termine ; la relecture s'arrête au changement de
semaine et au départ de la page. Règle de blocage : `features/timetable/activeGeneration.ts`.

## Page Service

`pages/ServicePage.vue` (#385), avec `features/service/serviceRows.ts` (filtre, tri, totaux, code
court d'une ressource) et `services/serviceHoursService.ts` (`GET /years/:yearId/service`). Les
écritures sur les cours placés et les enseignants vident le cache de cette route, qui n'est de toute
façon jamais gardée (règle placée avant celle de `/years` dans `api/cache.ts`, sinon elle serait
gardée 15 minutes dans `sessionStorage`). Même règle pour l'export des heures dues
(`GET /years/:yearId/teacher-hours`) : il dépend des semaines marquées « réalisées », et une réponse vide
gardée avant le marquage faisait dire « Aucun cours trouvé ». Un clic sur un enseignant ouvre
`features/service/TeacherServiceDrawer.vue`, qui enveloppe `TeacherServiceDetail.vue` (par ressource,
par semaine) : ce détail sert aussi de page à l'enseignant connecté. Le bouton « Par semaine » montre
le compte rendu d'une semaine (`ServiceWeekReport.vue`, calcul `weekReport`) et la vue d'ensemble
des semaines (`ServiceYearOverview.vue`) ; en vue « Par enseignant », la page tient dans la hauteur
de l'écran et seul le tableau défile (`fitsScreen`), les autres vues gardent le défilement de page ; la page ouvre sur la première semaine qui a des cours.
Le filtre « Ressource » (#388) recharge la route avec `?teachingId=` pour les deux vues ; le détail
d'un enseignant garde toujours tout son service (réponse sans filtre).
Droits (#389) : le menu montre « Service » à l'administrateur, au responsable et au lecteur
enseignant de l'année choisie (`features/service/useServiceAccess.ts`, qui interroge
`/years/:yearId/teachers/user/:userId`) ; un lecteur qui n'est pas enseignant ne la voit pas :
s'il tape l'adresse, la page dit « Accès refusé », et l'API lui répond 403. Quand l'API répond `scope: 'self'`, la page devient « Mon service » : le seul
détail de l'enseignant, sans tableau ni filtres. Règle de calcul (#383) : voir
`docs/axes/calendrier-edt.md`.

## Accès refusé et adresse inconnue

Une page interdite au rôle (`meta.roles`) affiche `AccessDeniedPage.vue`, une adresse inconnue
`NotFoundPage.vue` ; l'adresse demandée reste dans la barre (`src/router.ts`). Le prévisionnel a deux
adresses selon le rôle : `meta.otherRolesPath` envoie vers l'autre au lieu de refuser.

L'export CSV de la page Statistiques ne compte que les semaines réalisées ; sa fenêtre le dit.

## Catégories de personnel

`pages/TeacherCategoriesPage.vue`, route `/configurations/categories` (administrateur), onglet des
Configurations entre « Enseignements » et « Jours fériés et vacances » (`config/navigation.ts`).
Appels par `services/teacherCategoryService.ts` (`useTeacherCategoryService` : liste, création,
modification, suppression sur `/teacher-categories`, aussi utilisé par les fenêtres d'enseignant) ;
la liste n'est jamais gardée en cache (le nombre d'enseignants change ailleurs) et une modification
vide le cache des enseignants et du service, qui affichent la catégorie. La mise en forme des lignes et
la conversion du formulaire (heures dues vides → `null`, validation par `teacherCategoryInputSchema`
du paquet partagé) sont dans `features/teacherCategories/teacherCategoryForm.ts`. Une catégorie
attribuée ne se supprime pas : le refus de l'API (409) s'affiche dans la fenêtre de confirmation.

Fenêtres d'enseignant (`features/teachers/AddTeacherForm.vue`, `EditTeacherForm.vue`) : le champ
« Utilisateur » affiche « Prénom Nom (ACRONYME) » et ne propose que les comptes qui ne sont pas encore
enseignants de l'année, plus celui de l'enseignant modifié (`teacherAccounts.ts`, filtre appliqué par
`AddTeacherPopup.vue` et `EditTeacherPopup.vue`) ; à l'ajout, une phrase sous le champ dit combien il en
reste et « Ajouter » est grisé s'il n'en reste aucun. Champ
« Catégorie » (`useTeacherCategories`, options de `serviceAdjustments.ts`). La fenêtre de
modification affiche « Heures dues de l'année » (`ServiceAdjustmentsEditor.vue`) : calcul des heures
dues avec la catégorie choisie, ajustements (heures en plus ou en moins, commentaire obligatoire),
suppression avec sa raison, ajustements supprimés repliés à part. Un ajustement s'enregistre tout de
suite (`services/serviceAdjustmentService.ts`), sans attendre « Sauvegarder ». La page Service filtre
par catégorie (`categoryFilterOptions`) et le récapitulatif (`TeacherServiceDetail.vue`) montre le
détail des heures dues et les ajustements de l'année avec leurs commentaires.

## Thème de la maquette (refonte #401)

La refonte du front suit la maquette du groupe, lot par lot (sous-issues de #401), pour éviter les
conflits avec les PR en cours. Le lot 0 (#402) pose le thème sans rien changer à l'écran :

- `src/css/theme.ts` : couleurs nommées, toutes reprises de l'application. `brand` (rose du bouton
  principal, `brand-ink` pour du texte rose), `edit` (violet), `success` (vert, **texte foncé**),
  `danger` (rouge, texte blanc), `course-cm|td|tp|sae` (et `-bar`), `course-evaluation`, `ink` (texte). Rayons `ctl` et
  `card`, ombres `card` et `pop`. `theme.spec.ts` vérifie les contrastes (WCAG AA).
- `tailwind.config.js` les expose : `bg-brand`, `text-brand-ink`, `rounded-card`, `shadow-pop`…
- `css/app.css` (`@layer components`) : `.btn` + `.btn-primary|edit|success|danger|ghost`,
  `.btn-sm`, `.btn-icon`, `.btn-close`, `.card`, `.page-head`, `.page-title`, `.state-empty`,
  `.banner-error`, `.badge-course` + `.badge-course-cm|td|tp|sae`, `.table-scroll` et `.table-head`
  (tableau long : le bloc défile en hauteur, l'en-tête reste en haut, sur fond gris foncé ; utilisés
  par les deux tableaux de la page Service et par celui des utilisateurs). `.page-title` a une hauteur
  de ligne fixe (40 px) : le titre est au même endroit sur toutes les pages. Tailwind ne les met dans
  le CSS que lorsqu'une page s'en sert.
- Lot 1 (#403) : les composants de `ui/` utilisent ce thème (fenêtres, boutons, champs, recherche,
  filtre, listes) avec les mêmes propriétés et événements. Les fenêtres (`Popup`,
  `PopupComponent`) sont des `role="dialog"` reliées à leur titre ; **Échap ferme la fenêtre du
  dessus seulement** (`ui/popup/dialogStack.ts`), en émettant le même `close` que la croix.
  `FormButton` a la forme `.btn` ; la couleur passée par la page (`bg-…`) reste prioritaire.
  Rôle des boutons : valider ou enregistrer `btn-success` (vert du thème, texte foncé), supprimer
  `btn-danger`, fermer une fenêtre `btn-close`. Pas de `bg-green-*` ni de `bg-red-*` à texte blanc :
  trop peu contrastés.
  `ui/navigation/` n'est pas touché : il relève de la coque (#405).
- Lot 2 (#404), une PR par écran : Connexion et mot de passe personnel partagent
  `features/auth/AuthLayout.vue` (logo, carte, pied de page).
- Lot 2 (#404), Statistiques : `features/stats/StatsChartCard.vue` (graphique ou tableau,
  même contenu) et `statsRows.ts` (palette pastel, indicateurs calculés sur la réponse de l'API, sans
  requête en plus : heures placées et part d'évaluations). Les types de cours y ont les couleurs de
  l'emploi du temps (`courseTypeColor` : celles de `/course-type-styles`, sinon le thème), et les
  évaluations le rose des grilles. Les parts des camemberts gardent un ordre fixe (types CM, TD, TP,
  SAÉ ; promotions et évaluations par libellé : `sortCourseTypes`, `sortByLabel`) : un filtre les
  redimensionne sans les réordonner. Les appels et l'export CSV ne changent pas.
- Lot 2 (#404), Groupes : le guide d'ajout se masque ; le choix est gardé dans le navigateur
  (`localStorage`, clé `edt_groupes_guide_masque`, lecture protégée si le stockage est indisponible).
- Lot 2 (#404), Enseignants/Enseignements/Salles : un élément de liste peut porter une ligne `detail`
  (champ facultatif de `Item`, affiché par `SelectionnableButton`). Les listes la remplissent avec
  `teacherListDetail` (acronyme · statut), `roomListDetail` (places · postes) et `teachingListDetail`
  (volumes CM · TD · TP de la formation initiale). Une seule liste s'affiche à la fois, sur tous les
  écrans : on la choisit par des onglets Enseignements / Enseignants / Salles, sans nombre.
  Les cartes des listes (`ui/list`) font 15 px de texte.
- Lot 2 (#404), Affectations : compteur de résultats, « Réessayer » en cas d'erreur, pastilles
  `.badge-course-*`, bascules PC et autonomie avec `aria-pressed` (elles enregistrent tout de suite).
- Lot 2 (#404), Utilisateurs : recherche, filtre de rôle et « Sans mot de passe (n) »
  (`features/users/userFilters.ts`, affichage seulement) ; tri par clic sur l'en-tête (nom
  d'utilisateur, acronyme, nom, e-mail ; `sortUsers` dans `userFilters.ts`, `SortableHeader.vue`,
  `aria-sort`, affichage seulement) ; la page tient dans la hauteur de l'écran (`h-full min-h-0`,
  le tableau prend la place restante au lieu des 75vh de `.table-scroll`) ; pastille « Mot de passe à définir » ;
  actions en icônes pastel avec un nom accessible (cadenas pour le mot de passe).
- **Code neuf** : utiliser ces noms plutôt que des couleurs écrites en dur. Les couleurs des types de
  cours viennent d'abord de l'API (`/course-type-styles`) ; celles du thème sont des valeurs par défaut.

### Bilan après les lots 0 à 2 (#401)

- Les listes (`ui/list`) et la recherche (`ui/SearchBar.vue`) sont compactes comme la maquette : lignes plus basses,
  boutons d'action et « + » de 32 px (`IconButton` en `small`).
- Reste à faire : le calendrier et l'EDT (#406, #407).

### Coque et navigation (#405)

Rien ne se replie : le sous-menu en carte (`HeaderMenu.vue`) et le menu flottant de bureau sont remplacés.

- **Bureau (≥ `lg`)** : `ui/navigation/NavRail.vue`, rail fixe de 96 px à gauche (88 px dans la maquette : « Configurations » n'y tenait pas) (liens clavier, `aria-current` sur
  la section ouverte, « Déconnexion » en bas). `MainLayout` lui passe la même liste filtrée par rôle qu'avant.
- **Mobile (< `lg`)** : en-tête avec le menu à gauche ; le tiroir garde `ui/navigation/Sidebar.vue`, dont chaque entrée
  (`MenuItem.vue`) est un bouton qui émet `select`.
- **En-tête des sections** (`AdminLayout`) : titre de la section (`h1.page-title`, libellé du menu), sélecteur
  d'année et actions (« + », import CSV) à droite, puis les sous-pages en onglets soulignés
  (`ui/navigation/SectionTabs.vue`, liens avec `aria-current`, défilement horizontal sur petit écran). Les pages
  des Configurations ont leur propre titre : pas de titre de section pour elles. Les lecteurs n'ont ni onglets ni
  actions, comme avant.
- `ui/Filter.vue` (année, période) est un sélecteur discret : bordure grise, chevrons neutres,
  36 px de haut, `label` facultatif pour nommer le groupe.
- La semaine de l'EDT a son propre sélecteur, `features/timetable/WeekPicker.vue` (même allure que
  `Filter`, et le libellé ouvre la liste des semaines) : règles dans `docs/axes/calendrier-edt.md`.

## Lancer

`pnpm dev` (API et front, plus la base et le solveur en conteneurs) ou `pnpm dev:web` pour le front
seul (Vite). Le port du front est fixé dans `apps/web/vite.config.ts` (variable `VITE_PORT`, valeur
par défaut dans ce fichier) : **ne pas se fier au port écrit dans le README**, lire la sortie de Vite.

Tests du front : `pnpm --filter @unilim-edt/web test` (Vitest). Types : `pnpm typecheck:web`.
Le front n'a pas d'environnement DOM de test : un composant se vérifie par son rendu serveur
(`vue/server-renderer`, voir `ui/form/BaseCheckbox.spec.ts`), qui applique la même conversion des
props ; un clic se vérifie dans le navigateur.

## Blague « chat arc-en-ciel » (retirable)

Pendant une génération d'EDT, une trentaine de chats arc-en-ciel
traversent l'écran dans tous les sens, avec une musique et une frange rouge/cyan qui tremble sur
le texte de la page (classe `nyan-rgb` posée sur `<html>` pendant la génération, retirée ensuite ;
désactivée par `prefers-reduced-motion`). Un bouton « Couper la blague » l'arrête.

Elle est **éteinte par défaut** : elle ne s'active que si `VITE_BLAGUE_NYAN=1` est posée au lancement
du front (`VITE_BLAGUE_NYAN=1 pnpm dev:web`) ou à sa construction. Le chat est dessiné en SVG et l'air
composé en WebAudio : aucun fichier image ou son n'est embarqué (le gif et le mp3 d'origine,
protégés par le droit d'auteur, ont été retirés à la version 1.0.0 ; ils restent dans l'historique
git). `VITE_BLAGUE_NYAN_VOLUME` (0 à 1, 0,3 par défaut) règle le volume de la page, pas celui du
système.

Code : `features/timetable/nyan.ts`, `NyanOverlay.vue`, deux lignes dans `pages/TimetablePage.vue`.
Pour tout retirer : supprimer ces fichiers et ces deux lignes.

## Pièges connus

- Juste après un changement de semaine ou de groupe, l'écran peut un instant afficher « Aucun
  créneau disponible » avant d'avoir chargé ; attendre la fin du chargement avant de conclure à un bug.
- La page d'emploi du temps ne fonctionne qu'avec l'API et la base démarrées (`pnpm dev`).
- Deux caches se superposent. Le cache mémoire du front (`api/cache.ts`) est vidé par les écritures
  du front. Sous lui, le navigateur garde les réponses `GET` de l'API, mais l'API lui impose de les
  revalider à chaque lecture (`private, no-cache`, avec ETag : 304 si rien n'a changé), dans
  `apps/api/src/common/http/cache-control.interceptor.ts`. Y remettre un `max-age` ferait réafficher
  une liste périmée après une modification, même en rechargeant la page.

## Suivi

Jalon « Front » ; `gh issue list --label front`.
