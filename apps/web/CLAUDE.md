# apps/web — front Vue 3

Règles communes : `CLAUDE.md` à la racine (obligatoire, y compris la section 3 : tenir le contexte à jour).

Avant de modifier le front, lire `docs/axes/front.md`. Selon le domaine touché, lire aussi :
`docs/axes/calendrier-edt.md` (calendrier, emploi du temps, statistiques),
`docs/axes/referentiels.md` (groupes, salles, enseignants, enseignements, années),
`docs/axes/auth-utilisateurs.md` (connexion, utilisateurs, mots de passe),
`docs/axes/solveur.md` (écran de génération et contraintes).

Rappels propres à cet espace :

- Appels à l'API **uniquement** via `src/services` ; un champ ajouté côté API se répercute dans
  `src/services/adapters.ts` et son test.
- Pas de `any` dans le code neuf ; un composant utilisé par un seul domaine reste dans
  `src/features/<domaine>/`.
- Vérifier un changement en **lançant l'application et en regardant le comportement** ; sinon le dire
  dans la PR.
