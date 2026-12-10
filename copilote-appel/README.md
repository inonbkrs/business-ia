# Copilote d'appel « ביטוח אופק » (v2) – démo

Un copilote qui **écoute un vrai appel téléphonique** entre un conseiller (toi, dans Chrome) et un client (un vrai portable),
et affiche des aides dans un **panneau étroit** posé à côté du logiciel du conseiller. Pas de CRM.

Avant chaque appel, **le client doit être prévenu que l'appel est transcrit par une IA**.

> **État actuel : phase 1 (l'appel seul).** Les phases suivantes (audio, transcription, alertes, guidage Claude, tâches,
> attente, mode micro) seront ajoutées une par une, après ton test de chaque phase.

---

## Comment fonctionne l'appel

```
Chrome (toi, micro)  ──Twilio Voice SDK──►  Twilio  ──appel normal──►  portable du client
                                              │
                         « que faire ? »      ▼
                     ngrok ──► ce serveur : /twiml/voice  →  <Dial> le numéro du client
```

Twilio doit pouvoir joindre ton ordinateur : c'est le rôle de **ngrok** (une adresse publique `https://…` qui renvoie vers le port 3001).

---

## Installation pas à pas (une seule fois, environ 30 min)

### 1. Outils
- **Node.js 20+** (tu l'as déjà) et **Chrome**.
- **ngrok** : crée un compte gratuit sur https://ngrok.com, puis dans le Terminal :
  ```
  brew install ngrok        # ou télécharge-le depuis ngrok.com/download
  ngrok config add-authtoken TON_TOKEN_NGROK
  ```
  Dans le tableau de bord ngrok, menu **Domains**, récupère ton **domaine fixe gratuit** (ex. `xxx.ngrok-free.app`) :
  l'adresse ne changera plus à chaque lancement, sinon il faut tout remettre à jour à chaque fois.

### 2. Compte Twilio (console.twilio.com)
1. Crée le compte. Sur la page d'accueil de la console, copie l'**Account SID** (commence par `AC`) → `TWILIO_ACCOUNT_SID`.
   Copie aussi l'**Auth Token** → `TWILIO_AUTH_TOKEN` (sert à vérifier que les requêtes viennent bien de Twilio).
2. **Numéro** : *Phone Numbers › Manage › Buy a number* (en compte d'essai, un numéro est offert).
   Format `+1…` → `TWILIO_CALLER_ID`.
3. **Autoriser les appels vers Israël** : *Voice › Settings › Geo permissions* → coche **Israel** → *Save*.
   Sans ça, l'appel échoue immédiatement.
4. **Compte d'essai** : tu ne peux appeler que des numéros vérifiés. *Phone Numbers › Manage › Verified Caller IDs* →
   ajoute le portable de ton ami (il reçoit un code). Le client entendra aussi un message « trial account » et devra
   **appuyer sur une touche** avant d'être connecté. Recharger 20 $ supprime ces deux limites.
5. **Clé API** : *Account › API keys & tokens › Create API key* (type **Standard**).
   Le **SID** (commence par `SK`) → `TWILIO_API_KEY`, le **Secret** → `TWILIO_API_SECRET`
   (il ne s'affiche qu'une fois).
6. **TwiML App** : *Voice › TwiML › TwiML Apps › Create new TwiML App*.
   - Nom : `copilote`
   - **Voice Request URL** : `https://TON-DOMAINE.ngrok-free.app/twiml/voice`, méthode **HTTP POST**
   - Enregistre, puis copie le **SID** (commence par `AP`) → `TWILIO_TWIML_APP_SID`.

### 3. Fichier `.env`
Dans le dossier `copilote-appel` :
```
cp .env.example .env && open -e .env
```
Remplis les valeurs ci-dessus, et `PUBLIC_URL=https://TON-DOMAINE.ngrok-free.app` (sans `/` à la fin).
`ALLOWED_PREFIXES=+972` : le serveur refuse d'appeler tout autre pays (protège ta facture).

### 4. Installer
```
npm install
```

---

## Lancer (à chaque fois)

Deux fenêtres de Terminal, toutes les deux dans le dossier `copilote-appel` :

**Terminal 1 – ngrok**
```
ngrok http --url=TON-DOMAINE.ngrok-free.app 3001
```

**Terminal 2 – la démo**
```
npm run dev
```

Ouvre **Chrome** sur **http://localhost:5173**. Tape le numéro du client (`050-…` accepté), clique sur **התקשר**,
autorise le micro.

## Test de la phase 1 (ce que tu dois vérifier)
- [ ] Le panneau Diagnostic est **tout vert** avant d'appeler (serveur, configuration, jeton).
- [ ] Le portable de ton ami sonne, il décroche (en essai : il appuie sur une touche).
- [ ] Vous vous entendez **dans les deux sens**, le chrono démarre.
- [ ] « נתק » raccroche des deux côtés.

Si quelque chose ne marche pas, le panneau Diagnostic dit pourquoi (et le Terminal 2 aussi). Les cas fréquents :

| Message | Cause probable |
|---|---|
| `TWILIO_… manquant` | `.env` incomplet, puis relancer `npm run dev` |
| `Erreur … 20101` / `AccessTokenInvalid` | mauvais `TWILIO_API_KEY` / `TWILIO_API_SECRET` / Account SID |
| `Erreur … 31000` / `31005`, et rien dans le Terminal 2 | Twilio n'arrive pas au serveur : ngrok éteint, ou mauvaise URL dans la TwiML App |
| `Signature Twilio invalide` | `PUBLIC_URL` différent de l'adresse ngrok, ou mauvais `TWILIO_AUTH_TOKEN` |
| `Fin du côté client : failed` | Geo permissions Israël non cochées, ou numéro non vérifié (compte d'essai) |
| `Micro refusé` | Chrome : icône à gauche de l'adresse → Micro → Autoriser |

## Sécurité
- Aucune clé n'est envoyée au navigateur : il reçoit seulement un jeton Twilio temporaire (1 h).
- Ce jeton n'est délivré qu'au panneau ouvert **sur ton ordinateur** (`localhost`), jamais via l'adresse ngrok publique.
- Aucun enregistrement audio n'est stocké.
