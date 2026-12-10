# Copilote IA « ביטוח אופק » – démo centre d'appels

Démo (pas un produit) d'un copilote pour conseillers d'assurance : il **écoute** l'appel en hébreu, **guide** pas à pas
(procédure + où aller dans la plateforme), **détecte un client énervé** (panneau rouge) et **crée des tâches** à partir
des engagements du conseiller. L'IA ne remplit rien et n'envoie rien : le conseiller agit.

Tout est fictif : marque « ביטוח אופק », clients, polices, sinistres.

## Lancer

Prérequis : **Node.js 20+**, **Chrome** (la reconnaissance vocale hébreu ne marche bien que dans Chrome), une clé API Anthropic.

```bash
cd copilote-ofek
npm install
cp .env.local.example .env.local   # puis mets ta clé dans ANTHROPIC_API_KEY
npm run dev
```

Ouvre **Chrome** sur http://localhost:3000, choisis le scénario 1, clique **« התחל שיחה »**, autorise le micro et parle en hébreu.

- **Client simulé** (par défaut) : Claude joue le client et répond à voix haute (voix `he-IL` si ton système en a une ;
  sinon le texte s'affiche seulement – sous Windows, installe le pack de langue hébreu pour avoir une voix).
- **Micro libre** : une vraie personne joue le client ; bouton « מי מדבר » ou touche **F2** pour dire qui parle.
- **Pas de micro ?** La zone de saisie en bas permet de taper les répliques (choisir לקוח / נציג).
- **מודל חכם** : case à cocher pour utiliser `COPILOT_MODEL_SMART` (plus lent et plus cher).

## Variables (`.env.local`)

| Variable | Défaut | Rôle |
|---|---|---|
| `ANTHROPIC_API_KEY` | – | Clé API (reste côté serveur, jamais envoyée au navigateur) |
| `COPILOT_MODEL_FAST` | `claude-haiku-5-5` | Suggestions en direct + client simulé |
| `COPILOT_MODEL_SMART` | `claude-sonnet-5-5` | Option « cas complexes » (repli automatique côté serveur en cas de refus) |
| `COPILOT_EFFORT` | `low` | Effort du modèle rapide (`low` / `medium` / `high`) |

## Organisation

```
app/api/copilot     → voie normale : guide + platform-map en prompt caching, sortie JSON stricte
app/api/customer    → client simulé (courtes phrases parlées, émotions)
components/         → barre d'appel, fausse plateforme (CRM), panneau copilote, transcription, stats
lib/tension.ts      → voie rapide (< 1 s, sans IA) : mots/expressions de colère, score 0–100, hystérésis
lib/prompts/        → system prompts (copilote, client simulé)
lib/pricing.ts      → prix par modèle (à mettre à jour si besoin) pour le coût estimé
data/guide/         → 6 procédures + platform-map.md (fictifs)
data/mock/          → 15 clients, 30 polices, 10 sinistres, formulaires, tâches
data/scenarios/     → 3 scénarios (annulation vie énervé, remboursement santé en retard, bénéficiaires)
```

## Comment ça marche

- **Voie rapide** : chaque phrase du client est analysée dans le navigateur. Signal fort (« פעם שלישית », « לא מקובל »,
  « אני רוצה לדבר עם מנהל », insultes…) ou cumul de signaux moyens → score ≥ 50 → panneau rouge + carte de ton.
  Un mot ambigu seul (« יקר », « למה ») ne déclenche jamais. Le score redescend de 1,2 point/s, retour au vert sous 30.
- **Voie normale** : 1,5 s après la dernière phrase finale (une seule requête à la fois), le serveur envoie à Claude les
  12 dernières répliques, l'écran actuel du conseiller (et le client/police ouverts), l'état de la procédure, les
  suggestions déjà affichées et les tâches déjà créées. Réponse en JSON strict ; si invalide → ignorée en silence.
- **La plateforme publie « où est le conseiller »** (écran, onglet, client, police, actions comme « הצעות שימור נפתחו »,
  « אימות זהות אושר ») ; chaque changement relance le copilote pour cocher les étapes.
- **Statistiques** (repliable, en bas du panneau) : latence fin de phrase → affichage, temps API, tokens
  (entrée / sortie / cache lecture / cache écriture), coût estimé, suggestions affichées / silencieuses / rejetées.

## Limites connues (démo)

- Pas de téléphonie réelle, pas d'enregistrement audio, pas d'authentification, pas de base de données
  (les tâches créées vivent en mémoire jusqu'au rechargement de la page).
- En mode client simulé, le micro est coupé pendant que la voix de synthèse parle (sinon il capterait le haut-parleur).
  Utilise un casque pour une démo fluide.
