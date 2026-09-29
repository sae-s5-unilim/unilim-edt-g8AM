// Écrit un tableau de couverture en Markdown, pour le résumé d'un job GitHub Actions.
//
//   node .github/scripts/couverture.mjs <périmètre> <rapport.json>
//
// Lit les deux formats produits en CI : `coverage-summary.json` (Vitest, v8) et
// `coverage.json` (pytest-cov). La couverture est publiée par périmètre, jamais en moyenne
// globale : un bon score sur l'API ne doit pas masquer un solveur non testé.
//
// Objectif du groupe : 80 % par périmètre. Rien n'échoue en dessous pour l'instant ; le
// tableau rend l'écart visible à chaque pull request.

import { existsSync, readFileSync } from 'node:fs';

const OBJECTIF = 80;
const [perimetre, chemin] = process.argv.slice(2);

if (!perimetre || !chemin) {
  console.error('Usage : node couverture.mjs <périmètre> <rapport.json>');
  process.exit(2);
}

if (!existsSync(chemin)) {
  // Les tests ont échoué avant d'écrire le rapport : on le dit plutôt que de faire échouer
  // une seconde fois le job pour une raison moins claire.
  console.log(`### Couverture — ${perimetre}\n\nPas de rapport : les tests n'ont pas abouti.\n`);
  process.exit(0);
}

const rapport = JSON.parse(readFileSync(chemin, 'utf8'));

/** @returns {{ libelle: string, couverts: number, total: number }[]} */
function lignes() {
  // Vitest (v8) : { total: { lines: { covered, total }, … } }
  if (rapport.total?.lines) {
    const t = rapport.total;
    return [
      { libelle: 'Lignes', couverts: t.lines.covered, total: t.lines.total },
      { libelle: 'Instructions', couverts: t.statements.covered, total: t.statements.total },
      { libelle: 'Fonctions', couverts: t.functions.covered, total: t.functions.total },
      { libelle: 'Branches', couverts: t.branches.covered, total: t.branches.total },
    ];
  }
  // pytest-cov : { totals: { covered_lines, num_statements, … } }
  if (rapport.totals) {
    const t = rapport.totals;
    return [{ libelle: 'Lignes', couverts: t.covered_lines, total: t.num_statements }];
  }
  throw new Error(`Format de rapport inconnu : ${chemin}`);
}

const pct = (couverts, total) => (total === 0 ? 100 : (100 * couverts) / total);

let sortie = `### Couverture — ${perimetre}\n\n`;
sortie += `| Mesure | Couverture | Objectif ${OBJECTIF} % |\n| --- | --- | --- |\n`;
for (const { libelle, couverts, total } of lignes()) {
  const p = pct(couverts, total);
  const marque = p >= OBJECTIF ? 'atteint' : `manque ${(OBJECTIF - p).toFixed(1)} pts`;
  sortie += `| ${libelle} | ${p.toFixed(1)} % (${couverts}/${total}) | ${marque} |\n`;
}

// Pour le solveur, le détail par fichier montre où sont les trous.
if (rapport.files && !rapport.total) {
  const fichiers = Object.entries(rapport.files)
    .map(([nom, f]) => ({ nom, s: f.summary }))
    .sort((a, b) => a.s.percent_covered - b.s.percent_covered);
  sortie += `\n<details><summary>Détail par fichier</summary>\n\n| Fichier | Couverture |\n| --- | --- |\n`;
  for (const { nom, s } of fichiers) {
    sortie += `| \`${nom}\` | ${s.percent_covered.toFixed(0)} % (${s.covered_lines}/${s.num_statements}) |\n`;
  }
  sortie += `\n</details>\n`;
}

console.log(sortie);
