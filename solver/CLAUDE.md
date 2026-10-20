# solver — worker de génération (Python, OR-Tools)

Règles communes : `CLAUDE.md` à la racine (obligatoire, y compris la section 3 : tenir le contexte à jour).

Avant de modifier le solveur, lire `docs/axes/solveur.md`, puis `solver/README.md` pour l'exploitation.

Rappels propres à cet espace :

- Le worker lit et écrit **PostgreSQL directement** (`repository.py`, `writer.py`) : un nouveau champ de
  référentiel ou de créneau doit y être lu pour que le solveur le voie.
- Les identifiants de contraintes (`USE_CONSTRAINT_…`, `USE_PREF_…`) sont partagés avec
  `packages/shared/src/generation.ts` : ne les changer que des deux côtés.
- Une génération ne touche qu'à la promotion demandée, en une seule transaction : ne pas élargir.
- Tests : `python -m pytest` dans `solver/` (hors `pnpm test`) ; chaque contrainte ajoutée ou changée
  a son test dans `solver/tests/`.
- Après une modification : `docker compose up -d --build solver`.
