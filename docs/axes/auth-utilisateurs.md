# Axe Auth et utilisateurs

> Dernière vérification : 2026-12-04 (`main` à 820a09f). Mettre à jour cette ligne à chaque relecture.

## Où est le code

- API : `apps/api/src/modules/auth`, `users`, `mail` ; garde, décorateurs et utilisateur courant dans
  `apps/api/src/common/auth/` (`auth.guard.ts`, `public.decorator`, `roles.decorator`,
  `current-user.ts`, `personal-password.ts`).
- Schémas partagés : `packages/shared/src/auth.ts`. Routes : `docs/api.md`, section « Auth ».
- Tests : `apps/api/test/auth.e2e-spec.ts`, `users.e2e-spec.ts`, `users-mail.e2e-spec.ts`.
- Front : `apps/web/src/stores/authStore.ts`, pages `LoginPage`, `PersonalPasswordPage`,
  `ProfilePage`, `UsersManagementPage`.

## Règles et invariants

- Rôles : `ADMIN`, `SUPERVISOR`, `VIEWER` (enum `Role`). Les modifications sont réservées à `ADMIN`
  sauf mention contraire dans `docs/api.md`.
- Routes **fermées par défaut** : `AuthGuard` est global. `@Public()` seulement avec une raison,
  justifiée en relecture de PR. `@Roles()` et `@Me()` donnent droits et utilisateur courant.
- Session : cookie signé `edt_session` (`HttpOnly`, `SameSite=Lax`, 12 h). `SESSION_SECRET` est
  **obligatoire, 32 caractères minimum** : sans lui l'API ne démarre pas.
- Un compte qui n'a qu'un mot de passe provisoire (création, réinitialisation) doit choisir son
  mot de passe définitif avant d'accéder au reste (`mustChoosePassword`). Les comptes de service du
  jeu de démo en sont dispensés.
- `wantsSameRoom` (colonne `users.wants_same_room`, décoché à la création) : l'utilisateur souhaite
  rester dans la même salle entre deux cours. Il se règle dans la fenêtre de modification de la page
  Utilisateurs et alimente la préférence « Même salle pour un enseignant » du solveur. Il est absent du
  schéma de création par défaut (pas de `.default()` : le schéma de modification en dérive et
  remettrait la case à zéro).
- `isTeacher` (calculé, jamais enregistré) : vrai si l'utilisateur a une fiche enseignant (`Teacher`),
  quelle que soit l'année. Il n'y a pas de rôle « enseignant » : un administrateur qui enseigne est à la
  fois `ADMIN` et enseignant. La page Utilisateurs n'affiche la case `wantsSameRoom` que pour eux ;
  l'API enregistre la valeur sans contrôle pour les autres (sans effet sur la génération).
- **Acronyme proposé à la création** : `suggestAcronym` (`packages/shared/src/acronym.ts`) donne le premier
  acronyme libre : initiale du prénom + initiale du nom (« Louis Biard » -> `LB`), puis, s'il est pris,
  les lettres suivantes du nom (`LBI`…), puis celles du prénom. Trois lettres au plus (colonne
  `VarChar(3)`), accents et tirets ignorés. La page Utilisateurs masque le champ tant que prénom et nom
  ne sont pas remplis, le préremplit avec cette proposition (modifiable) et ne le réécrit plus une fois
  modifié à la main ; la liste des acronymes pris est celle qu'elle a déjà chargée. Un acronyme déjà
  pris est signalé pendant la saisie (`features/users/acronymOwner.ts`). Le nom d'utilisateur est proposé
  en dernier champ : l'acronyme en minuscules. La contrainte
  d'unicité de la base reste le garde-fou. Le seed (`makeAcronym`) utilise la même fonction.
- **Supprimer un utilisateur** supprime aussi sa fiche enseignant, que la base refuse tant qu'elle est liée
  à des cours (`slot_teachers`, `timetable_entry_teachers` : `NO ACTION`, pour ne pas vider un planning
  sans prévenir). `DELETE /users/:id` répond alors **409** avec le nombre de créneaux du prévisionnel et de
  cours placés qui le retiennent : il faut d'abord l'en retirer. Un administrateur ne se supprime pas (403).
- Aucune réponse de `/users` ne contient de mot de passe (`hasPassword` indique seulement s'il est posé).
- **`DEV_USER`** (variable d'environnement) : tant que personne ne s'est connecté, l'utilisateur
  désigné est considéré comme connecté. Pratique en dev, **refusé en production**. Quand il est
  renseigné, les routes répondent sans cookie : ce n'est pas une faille de la garde. Vide = désactivé.
  Le seul point à changer pour l'authentification réelle est `AuthGuard.resolveUser`.
- Mots de passe provisoires : envoyés par mail, valables une seule fois.
- Page Service (#389) : un `VIEWER` lié à une fiche enseignant de l'année ne voit que son propre
  service ; sans fiche, la route répond 403 et le menu masque l'entrée. Contrôle fait par l'API
  (`StatsService.yearService`), pas seulement par le front.

## Mails

- Envoyés dans deux cas : création d'un compte, réinitialisation d'un mot de passe.
- En dev, **Mailpit** capte tout : `docker compose up -d mailpit`, interface <http://127.0.0.1:8025>.
- Variables : `SMTP_HOST` (`127.0.0.1` depuis la machine, `mailpit` dans docker compose),
  `SMTP_PORT`, `MAIL_FROM`. **`SMTP_HOST` vide = pas de serveur** : les mails sont écrits dans les
  logs, mot de passe provisoire compris (c'est ce qui permet aux tests et à la CI de tourner).
- Un envoi qui échoue n'annule pas l'opération : le compte est créé, l'échec est tracé dans les logs
  et n'est pas signalé à l'administrateur dans l'interface.

## Pièges connus

- Les comptes de démo et leurs mots de passe sont décrits dans le `README.md` racine : ce sont des
  comptes de développement, jamais de production.
- Réinitialiser un mot de passe sur un serveur réel envoie un mot de passe aléatoire par mail : ne
  pas le faire sans prévenir (un incident est déjà arrivé sur le serveur du legacy).

## Suivi

Jalon « Auth et utilisateurs » ; `gh issue list --search "mot de passe OR utilisateur"`.
