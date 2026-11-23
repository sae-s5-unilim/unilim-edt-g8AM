# Git, pull requests et relectures

> Dernière vérification : 2026-11-23 (`main` à d02da54). Mettre à jour cette ligne à chaque relecture.

Cycle : `issue → branche → commits → pull request → relecture → squash → main → tag`.

## Règles du groupe (décidées ensemble, fiche du 2 septembre)

1. **Personne ne pousse sur `main`.** L'organisation est en offre gratuite : rien ne l'empêche
   techniquement, la règle se tient à la main.
2. Commit : `type(portée): description` — impératif, minuscule, sans point final, ≤ 72 caractères,
   **en français**.
3. Le titre de la PR devient le commit sur `main` (squash) : il suit la même forme, à la lettre.
4. **Une PR sans relecteur n'existe pas**, même pour trois lignes.

Types : `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`. Portées : `api`, `web`, `shared`,
`solver`, `ci`, `infra` (changement transverse : pas de portée). Exemples : `feat(api): ajoute la
gestion des salles` ; pas `fix: bug timetable` (trop vague) ni `update`, `wip`, `modifs`.

## Branches

`type/numéro-issue-deux-trois-mots` (ex. `fix/12-auth-api`). Toujours partir de `main` à jour. Une
branche = une intention = une PR. Supprimer la branche après fusion.

## Pull requests

- Titre = futur commit (voir ci-dessus). Fusion : _Squash and merge_, puis suppression de la branche.
- Description : **Ce que ça change** (deux phrases) · **Pourquoi** (le problème constaté) ·
  **Vérifications faites** (commandes lancées, écrans parcourus) · `Closes #N` · **Contexte mis à
  jour** : oui / non / sans objet (voir `CLAUDE.md`, section 3).
- « Vérifications faites » n'est pas décoratif : c'est la preuve que le changement a été essayé. Y
  écrire ce qui n'a **pas** pu être vérifié.
- Relire, c'est répondre à : est-ce que je comprends ce que ça change ? le code modifié est-il vraiment
  atteint ? est-ce que ça peut casser autre chose ?
- Squash : rédiger soi-même le message de fusion si l'on veut éviter que GitHub recopie les trailers
  des commits (`gh pr merge --squash --body "…"`).

## Avant d'ouvrir une PR

1. `git fetch`, puis regarder si `main` a bougé ou si une PR ouverte ou récemment fusionnée touche les
   mêmes fichiers (`gh pr list`, `gh pr view <n> --json files`) ; mettre la branche à jour si besoin.
2. Faire tourner ce que fait la CI (format, lint, types, tests, build).
3. Pour du front, lancer l'application et regarder le comportement.
4. Après fusion, revérifier que le changement est bien branché sur `main`.

## Issues et kanban

Intitulé d'issue = **résultat observable**, pas le geste (« L'API refuse les requêtes non
authentifiées », pas « Ajouter du middleware »). Kanban « SAE S5A.01 — unilim-edt » (organisation
`sae-s5-unilim`, projet n° 1) : la colonne suit l'état de la PR, pas celui de l'issue (PR ouverte =
En relecture, PR fusionnée = Terminé).

## Versions

`v0.x.y` avant la soutenance, `v1.0.0` à la soutenance. On n'étiquette que `main`, une étiquette ne se
modifie jamais, une Release GitHub par étiquette.

Publier une version : une PR « chore: version X.Y.Z » qui change le champ `version` des
`package.json` (racine, `apps/api`, `apps/web`, `packages/shared`), fusionnée comme les autres ;
puis une étiquette annotée `vX.Y.Z` sur le commit de fusion, poussée seule ; puis la Release
GitHub, dont les notes décrivent ce que fait l'application, la mise en service et les limites connues.
La première version publiée est la `v1.0.0`.

## Pièges

- `gh pr edit --add-reviewer` **remplace** la liste des relecteurs au lieu de s'y ajouter. Pour en
  poser plusieurs, passer par l'API :

  ```bash
  gh api -X POST repos/sae-s5-unilim/unilim-edt-g8AM/pulls/<n>/requested_reviewers \
    -f 'reviewers[]=login1' -f 'reviewers[]=login2'
  ```

- La CI peut ajouter un commit `chore(ci): corrige la mise en forme avec prettier` sur ta branche de
  PR (voir `qualite-ci-deploiement.md`). Avant le push suivant : `git pull --rebase`, sinon il est
  refusé. Ne pas pousser en force.
- Si plusieurs personnes (ou plusieurs Claude) travaillent dans le même dossier : relire la branche
  courante et `git status` juste avant chaque commit.
- Commit déjà poussé sur `main` par erreur : prévenir le groupe, ne pas réécrire l'historique seul.
