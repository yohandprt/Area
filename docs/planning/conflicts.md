# Conflits rencontrés

Quatre personnes sur un même dépôt, dont deux sur le même serveur : les conflits viennent surtout des fichiers partagés. Chacun a été réglé vite, sans perte de travail.

| Date | Conflit | Entre | Comment on l'a réglé |
|---|---|---|---|
| 09/12 | `server/app/main.py` : les routes de l'auth et celles des workflows ajoutées en même temps (2 conflits au rebase) | Yohan, Thomas | on a gardé les deux côtés : chaque domaine a son fichier de routes, `main.py` ne fait que les brancher |
| 09/12 | `current_user.py` : Thomas avait un faux utilisateur provisoire pour avancer, l'auth réelle arrivait en parallèle | Thomas, Yohan | Yohan a remplacé le contenu sans changer la signature : les routes de Thomas n'ont pas bougé |
| 11/12 | `.env.example` : clés OAuth ajoutées deux fois, en double | Alex, Yohan | on a gardé le bloc d'Alex, documenté, et retiré l'autre |
| 11/12 | la clé `TOKEN_ENCRYPTION_KEY` devenue obligatoire a cassé le build Docker de la CI | Yohan, Alex | Alex a passé une clé de test à la CI, et `setup.sh` génère la vraie |
| 11/12 | dépôt Epitech sans CI possible (moyen de paiement) | toute l'équipe | travail sur `yohandprt/area`, recopié vers Epitech par un repo miroir ; plus aucun push direct sur Epitech |
| 15/12 | heure du Timer : les hooks étaient en heure de Paris, mais le lancement manuel et le moteur en UTC (1 h d'écart dans `{{ trigger.time }}`) | Yohan, Thomas | Thomas a mis une seule fonction `local_now()` utilisée partout, avec le fuseau `TIMEZONE` |

## Ce qui les a gardés petits

- Un fichier par domaine dans `api/`, `db/` et `connectors/` : on modifie rarement le même fichier.
- Une branche par feature, une PR relue avant `main`, CI obligatoire : un conflit se voit avant la fusion.
- Le contrat OpenAPI fixé tôt : le web et le mobile ont codé sans attendre le serveur.
- Les migrations se créent une par une, en prévenant l'autre.
