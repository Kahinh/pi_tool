// Menu de validation et d'outils du dépôt : `npm run help`.
// Les cibles sont nommées par intention. Préférer une cible de ce menu à une commande reconstruite.
const MENU = [
  ['Vérifier', [
    ['npm run check', 'pendant le travail : typecheck + lint + tests (rapide)'],
    ['npm run check:full', 'avant de rendre la main : check + build de la page'],
    ['npm test -- tests/<fichier>.test.ts', 'un seul fichier de test'],
    ['(cd src-tauri && cargo clippy --all-targets -- -D warnings)', 'Rust (Linux : bibliothèques GTK requises, voir docs/CONTRIBUTING.md)'],
    ['npm run ci:watch', 'attendre le build GitHub du commit courant et résumer ses erreurs (Rust compilé sous Windows)'],
  ]],
  ['Développer', [
    ['npm run dev', 'interface dans le navigateur, http://localhost:1420'],
    ['npm run dev:stop', 'arrêter le serveur de développement resté ouvert sur le port 1420'],
    ['npm run tauri dev', 'application native (Rust requis)'],
    ['npm run tauri build', 'installateur NSIS non signé, en local (normalement fait par la CI)'],
    ['npm run context -- <mots>', 'contexte ciblé avant une tâche : fichiers récents, occurrences, tests liés'],
    ['node scripts/make-icon.mjs', "régénère l'icône source (puis npx tauri icon src-tauri/app-icon.png -o src-tauri/icons)"],
  ]],
  ['Publier', [
    ['npm run version:set', 'afficher la version de chaque fichier'],
    ['npm run version:set -- X.Y.Z', 'écrire la version partout (puis commit, tag vX.Y.Z, push)'],
  ]],
];

for (const [title, rows] of MENU) {
  console.log(`\n${title}`);
  const width = Math.max(...rows.map(([cmd]) => cmd.length));
  for (const [cmd, what] of rows) console.log(`  ${cmd.padEnd(width)}  ${what}`);
}
console.log('\nDétail des règles : CLAUDE.md. Leçons tirées des erreurs passées : docs/agent-notes.md.\n');
