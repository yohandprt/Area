# Features additionnelles

15 features retenues dans le catalogue du sujet (30 points). Toutes sont à livrer au rendu final ; la priorité donne l'ordre de travail.

| Priorité | Règle | Features | Points |
|---|---|---|---|
| 🔴 **Élevée** | faites en premier | 7 | 14 |
| 🟠 **Moyenne** | faites ensuite | 4 | 7 |
| 🟢 **Faible** | faites en dernier | 4 | 9 |

Taille (catégorie du sujet, tests et doc compris) : **1** = petite, **2** = moyenne, **3** = grande. Une feature ne rapporte ses points que si **tous** ses critères sont démontrables.

## 🔴 Priorité élevée · en premier

| Feature | Sujet | Besoin du client | Taille | Responsable |
|---|---|---|---|---|
| **ENG-ASYNC** | Exécution asynchrone | Un partenaire lent ne bloque pas le produit et ne fait rien perdre | 3 | Yohan |
| **ENG-EXT** | Connecteurs extensibles | Ajouter un service sans réécrire le moteur | 2 | Yohan |
| **AI-NODE** | Nœud IA | Un modèle d'IA dans les workflows, sans dépendre d'un seul fournisseur | 3 | Thomas |
| **SYS-SECRETS** | Gestion des secrets | Aucun secret dans le code, les images ou les logs | 1 | Alex |
| **SEC-AUTH** | Authentification renforcée | Callback de connexion protégé, tentatives de mot de passe limitées | 2 | Yohan |
| **SEC-CRYPTO** | Chiffrement au repos | Une copie de la base ne révèle pas les tokens | 2 | Yohan |
| **SEC-DEPS** | Scan des dépendances | Les dépendances vulnérables sont détectées et bloquent la PR | 1 | Alex |

## 🟠 Priorité moyenne · ensuite

| Feature | Sujet | Besoin du client | Taille | Responsable |
|---|---|---|---|---|
| **ENG-RETRY** | Relances et idempotence | Les erreurs passagères se rattrapent, sans refaire l'action 4 fois | 2 | Thomas |
| **AI-EVAL** | Évaluation du modèle | Mesurer ce que fait l'IA au lieu de la dire intelligente (demande AI-NODE) | 2 | Thomas |
| **SYS-HEALTH** | Santé du système | Savoir quelle dépendance est en panne | 1 | Alex |
| **SEC-GDPR** | Conformité RGPD | Voir, exporter et supprimer ses données sans développeur | 2 | Julien |

## 🟢 Priorité faible · en dernier

| Feature | Sujet | Besoin du client | Taille | Responsable |
|---|---|---|---|---|
| **AI-GUARD** | Défense contre l'injection de prompt | Un texte extérieur ne pilote pas l'IA, les noms ne partent pas chez le fournisseur | 2 | Yohan |
| **AI-REVIEW** | Validation humaine | Un humain approuve ce que l'IA propose avant l'envoi | 2 | Thomas |
| **SYS-OBS** | Observabilité | Comprendre une exécution après coup et suivre le produit dans le temps | 3 | Julien |
| **SYS-RELEASE** | Releases automatiques | Savoir quelle version tourne et revenir à celle d'hier en quelques minutes | 2 | Alex |

## Charge par personne

| Personne | 🔴 Élevée | 🟠 Moyenne | 🟢 Faible | Total |
|---|---|---|---|---|
| Thomas | AI-NODE (3) | ENG-RETRY, AI-EVAL (4) | AI-REVIEW (2) | 9 |
| Yohan | ENG-ASYNC, ENG-EXT, SEC-AUTH, SEC-CRYPTO (9) | — | AI-GUARD (2) | 11 |
| Julien | — | SEC-GDPR (2) | SYS-OBS (3) | 5 |
| Alex | SYS-SECRETS, SEC-DEPS (2) | SYS-HEALTH (1) | SYS-RELEASE (2) | 5 |

ENG-ADR a été retirée au MVP : les choix sont déjà comparés et justifiés dans `docs/tech/` et `docs/architecture/overview.md`.

Détail des critères de chaque feature : document `area-additional_features.pdf` du sujet. Preuves des features SEC : `docs/security/`.
