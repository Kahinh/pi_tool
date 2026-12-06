# Notes d'agent — erreurs transformées en garde-fous

Trace des frictions rencontrées pendant le développement. **Une erreur vue deux fois devient un test, un script, un hook ou une règle**, et la note pointe alors vers ce garde-fou.

- **Avant une tâche** : lire « Principes » et les notes de la zone concernée.
- **En fin de tâche** : une note par friction réelle (correction demandée par l'utilisateur, erreur trouvée en revue, outil qui a menti). Format : date, étiquette, ce qui s'est passé, le garde-fou (ou « aucun, à surveiller »). Plus récente en premier.
- **Étiquettes** : `violation-principe`, `duplication`, `test-fragile`, `correction-humaine`, `outil-trompeur`, `non-vérifié`.

## Principes

1. **Ce qui n'a pas été observé n'est pas vérifié.** Un build vert prouve que le code compile, pas qu'il fonctionne. Tout rapport sépare « vérifié » de « non vérifié ».
2. **Le code Windows se valide par la CI.** Le reste du Rust se vérifie sous Linux.
3. **Aucune donnée inventée** : carte et règle PI ont une source citée et un statut `validated`.
4. **Une règle n'existe qu'à un seul endroit** (fonctions pures de `src/features/`).

## Notes

### 2026-12-06 — `test-fragile` — Calage automatique vert sur synthèse, faux sur le vrai jeu
Le calage passait sur des images de synthèse (décor bruité directement autour de l'arène). Sur de vraies captures de Dofus 3, il trouvait une grille deux fois trop grande, avec un meilleur score que la vraie : les abords à deux cases mêlaient neige, rebord et ciel.
**Garde-fou :** abords limités aux cases voisines du bord ; images de synthèse dotées de la bande claire observée ; mesures sur captures réelles consignées dans docs/research/calage.md (images hors dépôt). Tout réglage de vision se valide sur des captures réelles avant d'être fusionné.

### 2026-11-29 — `correction-humaine` — Case marquée derrière le rocher dessinée par-dessus
Les cases colorées étaient dessinées après tout le sol, obstacles compris : une case juste derrière un bloc passait devant lui. Vu par l'utilisateur, pas par les contrôles (qui ne regardaient que le DOM et une vue où aucune case n'était derrière un bloc).
**Garde-fou :** ordre de dessin en trois couches dans MapView (sol → cases colorées → obstacles → numéros) ; parcours navigateur « behind » (ennemis juste derrière le bloc central, `elementsFromPoint` doit trouver le dessus du bloc avant la case).

### 2026-11-29 — `outil-trompeur` — Suppression de branches distantes ignorée
`git push origin --delete <branche>` répond « Everything up-to-date » sans rien supprimer depuis le conteneur cloud.
**Garde-fou :** vérifier avec `git ls-remote --heads origin` ; supprimer depuis GitHub.

### 2026-11-29 — `correction-humaine` — Libellé de déviation trop long à 280 px
« 90° contre-horaire » mordait sur le slider à la taille minimale, vu seulement au contrôle navigateur.
**Garde-fou :** libellé court calculé (`deviationLabel`), texte long en infobulle ; contrôle 280×220 systématique (CLAUDE.md).

### 2026-11-29 — `outil-trompeur` — Push d'un tag refusé dans le conteneur cloud
`git push origin python-archive` : « remote end hung up » à chaque essai, alors que les pushs de branche passent. L'archive Python est donc référencée par le commit `1fb09ab` (sur `main`), pas par un tag.
**Garde-fou :** publication par `workflow_dispatch` (`release: true`) qui crée le tag côté GitHub (docs/RELEASING.md).

### 2026-12-03 — `environnement` — `npm` refusé par PowerShell sous Windows
`npm install` : « l'exécution de scripts est désactivée sur ce système » (stratégie d'exécution par défaut, `npm.ps1` bloqué). Sous PowerShell 5.1, `npm.ps1` peut aussi avaler le `--` de `npm run x -- args`.
**Garde-fou :** donner à l'utilisateur Windows `npm.cmd …`, ou `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` une fois.

### 2026-12-06 — `test-fragile` — Mesure plate autour de l'optimum
Affinage du calage sur le damier : avec des points fixes au cœur des cases (±0,3), la mesure ne change pas pour un décalage de moins de 0,2 case ; sur les vraies captures, l'affinage semblait marcher (guidé par les joints des dalles), sur la synthèse il ne bougeait pas. Une seule capture de contrôle (grille dessinée sur l'image) a tranché.
**Garde-fou :** tout affinage a un test de synthèse « départ décalé → retour au pixel près » ; points de lecture répartis sur toute la case (Halton).
