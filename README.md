# Premium IPTV — boutique d'abonnements (version locale qui tourne)

Boutique e-commerce complète : vitrine premium sombre (glassmorphism, dégradés violet/bleu), trois forfaits,
commande avec code promo, paiement par virement + confirmation manuelle, espace client et tableau de bord admin.
Français par défaut, arabe et anglais commutables (RTL pour l'arabe), prix en MAD, interface mobile d'abord.

## Démarrage (2 minutes)

```bash
npm install          # une seule fois
npm run build        # compile l'interface React/Tailwind
npm start            # http://localhost:3000
```

La base SQLite (`data/store.db`) et les données de démonstration sont créées automatiquement au premier démarrage.
Pour repartir de zéro : `rm -rf data && npm start`.

### Comptes de démonstration

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| Admin | `admin@premium-iptv.ma` | `Admin1234!` |
| Client | `client@demo.ma` | `Client1234!` |
| Clients | `salma@demo.ma`, `karim@demo.ma`, `nadia@demo.ma` | `Client1234!` |

Codes promo de démonstration : `BIENVENUE10` (-10 %), `IPTV50` (-50 MAD dès 200 MAD), `NOEL2026` (-15 %, jusqu'au 5 janvier 2027).

## Ce qui marche réellement

- **Vitrine** : hero, forfaits, avantages, appareils compatibles, 3 étapes, témoignages, FAQ, bouton WhatsApp flottant, pied de page avec mentions.
- **Commande** : formulaire validé (nom, e-mail, WhatsApp), choix du paiement, code promo vérifié côté serveur, prix recalculé côté serveur (le navigateur ne fixe jamais le montant), numéro de commande unique (`CMD-2026-XXXXX`), confirmation accessible par jeton pour les invités.
- **Paiement** : virement bancaire (coordonnées affichées + bouton WhatsApp avec message pré-rempli) ou paiement à la livraison si activé. Le passage à « payée » exige une référence de virement saisie par l'admin, journalisée dans `audit_log`.
- **Espace client** : inscription/connexion réelles (scrypt + session HttpOnly), abonnements avec jours restants et jauge, historique des commandes, renouvellement en un clic, facture PDF téléchargeable, support WhatsApp, modification du profil.
- **Admin** : CA total et du mois, commandes en attente, abonnements actifs/expirés, graphique 6 mois, gestion des commandes (confirmer paiement → activer → expirer, annuler), forfaits et prix modifiables, clients, codes promo, abonnements, contenu du site (nom, WhatsApp, RIB, textes hero FR/AR/EN, mention légale), notifications.
- **i18n** : FR/AR/EN partout, bascule instantanée, `dir="rtl"` et police Cairo pour l'arabe.
- **Factures PDF** : générées côté serveur sans dépendance externe (`server/pdf.js`).

## Ce qui est préparé mais pas branché (et pourquoi)

| Élément | État | Pourquoi |
| --- | --- | --- |
| Supabase (Postgres + Auth + RLS) | Schéma complet fourni dans `supabase/schema.sql`, non appliqué | Nécessite un compte Supabase (gratuit) et son accord. La version locale utilise SQLite avec les mêmes règles appliquées côté serveur. |
| Paiement en ligne (CMI / Stripe) | Emplacement prévu, drapeau `payments.gateway` à `false` | Aucun compte marchand au Maroc ; le passage à « payée » se fait à la main. Aucune donnée de carte n'est stockée, jamais. |
| Notifications par e-mail | Écran admin + table `notifications` | Envoi SMTP = compte e-mail à configurer. Le WhatsApp pré-rempli couvre le besoin immédiat. |
| API WhatsApp Business | Liens `wa.me` avec message pré-rempli | L'API officielle demande un compte Meta Business validé. |
| Mot de passe oublié / vérification e-mail | Non implémenté | Demande un service d'envoi d'e-mails. À ajouter avant une mise en production réelle. |

## Sécurité

- Mots de passe : `scrypt` avec sel, jamais renvoyés au client.
- Sessions : jeton aléatoire 256 bits, stocké **haché** (SHA-256) en base, cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` en production), 30 jours.
- Autorisations vérifiées côté serveur à chaque appel : `requireAuth` / `requireAdmin`, et chaque commande/abonnement est relu avec son propriétaire (un client ne peut pas ouvrir la facture d'un autre).
- Transitions de statut contrôlées par une table (`pending → paid → activated → expired`, annulation limitée) et journalisées.
- Validation systématique des entrées (`server/validate.js`), montants recalculés depuis la base, promo revérifiée.
- Anti-CSRF : en-tête `X-Requested-With` exigé sur toute écriture + cookie `SameSite=Lax` + `Content-Type` JSON.
- Limitation de tentatives sur connexion/inscription, en-têtes de sécurité (CSP, `X-Frame-Options`, `nosniff`), erreurs génériques (aucune fuite SQL).
- Aucun secret dans le bundle client ; configuration dans `.env` (voir `.env.example`).

## Déploiement (plus tard)

1. **Supabase** : créer le projet (gratuit), exécuter `supabase/schema.sql` dans le SQL Editor, activer l'authentification e-mail, créer l'admin dans `profiles`.
2. **Hébergement** : Render/Railway (offre gratuite) ou un VPS. Build `npm install && npm run build`, démarrage `npm start`, variables `NODE_ENV=production`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
3. **Domaine** : optionnel (~100 MAD/an) ; le site fonctionne déjà en sous-domaine gratuit.
4. **Paiement** : pour activer la passerelle, implémenter `POST /api/payments/webhook` (vérification de signature côté serveur) puis appeler `setOrderStatus(id, 'paid', …)` ; ne jamais faire confiance au retour du navigateur.
5. **Sauvegardes** : copier `data/store.db` (ou activer les backups Supabase) une fois par jour.

## Structure

```
server/          API Express + SQLite (db, auth, pdf, routes public/auth/orders/me/admin)
client/src/      React + Tailwind (pages Home, Plans, Checkout, Confirmation, Login, Register, Account, Admin)
supabase/        schéma PostgreSQL + politiques RLS (chemin de production)
tools/           script de captures d'écran (puppeteer-core)
```

## Note légale

La boutique est un outil commercial : elle ne fournit aucun contenu. Ne vendez que des abonnements pour des
contenus dont vous détenez les droits de diffusion ; à défaut, l'activité tombe sous le coup des lois sur la
propriété intellectuelle (Maroc : loi 2-00), et les comptes bancaires et WhatsApp utilisés pour encaisser sont
exposés. La mention affichée en pied de page se modifie dans **Admin → Contenu & paramètres**.
