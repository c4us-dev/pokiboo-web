# Pokiboo Web

Version web de l'application Pokiboo : caisse, ventes, catalogue, stock, tableau de bord, dépenses et équipe.
Elle utilise la même API et les mêmes comptes que l'application mobile.

## Démarrer

```bash
npm install
cp .env.example .env.local   # VITE_API_URL=http://localhost:8080 par défaut
npm run dev                  # http://localhost:5173
```

## Mettre en ligne

```bash
npm run build                # utilise .env.production (https://api.c4uslabs.io)
```

Le dossier `dist/` se dépose sur n'importe quel hébergement statique (navigation par `#/…`, aucune règle de réécriture nécessaire).

Côté backend, ajoutez l'adresse du site à la variable `CORS_ORIGINS`
(ex. `CORS_ORIGINS=http://localhost:5173,https://app.pokiboo.c4uslabs.io`), sinon le navigateur bloque les appels.

## Accès selon le profil

| Profil | Caisse, ventes, stock | Catalogue, tableau de bord, dépenses, entrées de stock | Équipe, annulation de ventes, infos du business |
| --- | --- | --- | --- |
| Vente | ✓ | | |
| Gestionnaire de stock | ✓ | ✓ | |
| Administrateur / Super admin | ✓ | ✓ | ✓ |

## Espace super-admin

`#/admin` (par exemple https://pokiboo.c4uslabs.io/#/admin) : gestion des business (suspension, changement de plan),
des plans d'abonnement, des types de business et des villes. Connexion avec le compte super-admin de la plateforme
C4US (`SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` du backend). Le jeton est gardé le temps de l'onglet.

Un business suspendu n'est plus utilisable sur le web ni sur l'application mobile, et son propriétaire
ne peut pas le réactiver lui-même.

## Organisation du code

- `src/lib/` : client HTTP (`api.js`), appels à l'API (`services.js`), lecture des objets (`modeles.js`), formats FCFA et dates, session.
- `src/ui/` : composants communs (boutons, champs, fenêtres, notifications), mise en page (`Coque.jsx`), reçu imprimable.
- `src/pages/` : un fichier par écran.
