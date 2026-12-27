# Mise en ligne

État : application prête, base Supabase créée, dépôt GitHub poussé.
Il reste à créer le service Render (compte à vérifier par e-mail) puis à poser les variables.

## 1. Render

- Compte : connexion avec GitHub (compte `Mehdiifi`), offre **Hobby / Free**, aucune carte.
- New → Web Service → dépôt `Mehdiifi/premium-iptv-store`, branche `main`.
- Runtime Node, plan **Free**, région Frankfurt.
- Build command : `npm install && npm run build`
- Start command : `npm start`
- Health check : `/api/health`
- Le fichier `render.yaml` reprend tout cela (Blueprint).

## 2. Variables d'environnement

| Clé | Valeur |
| --- | --- |
| `NODE_ENV` | `production` |
| `PGSSL` | `require` |
| `PGHOST` | `aws-0-eu-west-1.pooler.supabase.com` |
| `PGPORT` | `5432` |
| `PGUSER` | `postgres.ilkyseomgkldpjqtlvrn` |
| `PGDATABASE` | `postgres` |
| `PGPASSWORD` | mot de passe de la base (coffre-fort) |
| `ADMIN_EMAIL` | `rajawifoor@gmail.com` |
| `ADMIN_PASSWORD` | mot de passe admin (coffre-fort) |

Au premier démarrage l'application crée le schéma (`server/migrate.sql`), active RLS et
insère les données de démonstration + le compte administrateur.

## 3. Vérification

1. `https://<service>.onrender.com/api/health` doit répondre `{"ok":true,"db":"postgres"}`.
2. Commander un forfait depuis un téléphone, puis dans Admin : confirmer le paiement, activer, ouvrir la facture.

## 4. Après la mise en ligne

- Remplacer le numéro WhatsApp et les coordonnées bancaires (Admin → Contenu & paramètres).
- Changer le mot de passe admin si nécessaire.
- Sauvegarde : Supabase → Database → Backups (offre gratuite : pas de sauvegarde automatique, exporter régulièrement).

## Limites de l'offre gratuite

- Supabase : 500 Mo de base, pause automatique après une semaine sans activité.
- Render : mise en veille après 15 min sans trafic (réveil ~1 min), 750 h/mois, 512 Mo de RAM, 0,1 CPU.
