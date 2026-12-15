# Base de données

PostgreSQL 17. Les tables sont décrites par les modèles SQLAlchemy (`server/app/db/`) et créées par les migrations Alembic (`server/migrations/versions/`).

```mermaid
erDiagram
    users ||--o{ subscriptions : "connecte"
    users ||--o{ workflows : "possède"
    workflows ||--|{ nodes : "contient"
    workflows ||--o{ runs : "historique"

    users {
        int id PK
        string email UK
        string password_hash
        bool is_confirmed
        datetime created_at
    }
    subscriptions {
        int id PK
        int user_id FK
        string service
        text access_token "chiffré"
        text refresh_token "chiffré"
        datetime expires_at
        text scopes
        datetime created_at
    }
    seen_events {
        string hook_id PK
        string event_id PK
        datetime seen_at
    }
    workflows {
        int id PK
        int user_id FK
        string name
        bool enabled
        datetime created_at
    }
    nodes {
        int id PK
        int workflow_id FK
        int position
        string kind
        string service
        string name
        json parameters
        string branch
    }
    runs {
        int id PK
        int workflow_id FK
        string status
        json node_values
        text error
        datetime started_at
        datetime finished_at
    }
```

| Table | Contenu | Règle importante |
|---|---|---|
| `users` | comptes AREA | email unique, mot de passe hashé (argon2) |
| `subscriptions` | comptes Google et Discord connectés | un seul par utilisateur et par service ; tokens chiffrés (AES-256-GCM) |
| `seen_events` | événements déjà traités par les hooks, `state` OAuth déjà utilisés | la clé `(hook_id, event_id)` empêche de traiter deux fois le même événement |
| `workflows` | workflows des utilisateurs | supprimés avec leur utilisateur |
| `nodes` | étapes d'un workflow, dans l'ordre de `position` | `kind` : `trigger`, `condition` ou `reaction` ; `branch` : `yes`, `no` ou vide |
| `runs` | historique des exécutions | `status`, valeurs produites par chaque nœud, erreur |

| Migration | Auteur | Contenu |
|---|---|---|
| `0001` | Yohan | `users`, `subscriptions`, `seen_events` |
| `0002` | Thomas | `workflows`, `nodes`, `runs` |
| `0003` | Yohan | chiffrement des tokens déjà en base |
