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

### 2026-11-29 — `outil-trompeur` — Push d'un tag refusé dans le conteneur cloud
`git push origin python-archive` : « remote end hung up » à chaque essai, alors que les pushs de branche passent. L'archive Python est donc référencée par le commit `1fb09ab` (sur `main`), pas par un tag.
**Garde-fou :** aucun ; à surveiller pour les tags de version (#32) : les créer depuis GitHub ou une machine locale si le conteneur les refuse.
