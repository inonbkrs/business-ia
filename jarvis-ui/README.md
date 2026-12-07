# Interface Jarvis

Une interface de discussion pour **OpenJarvis**, ton assistant IA local.
Tout tourne sur ton ordinateur : rien n'est envoyé sur internet.

## Ce qu'elle fait

- Discuter avec Jarvis (réponses affichées en direct, bouton ■ pour arrêter)
- Historique des conversations, gardé dans ton navigateur
- Choix du modèle (ceux de ton ordinateur apparaissent en premier)
- Dicter au micro 🎤 et écouter les réponses 🔊 (Chrome / Edge)
- Réglages : adresse du serveur, clé API, instructions permanentes pour Jarvis

## Prérequis

OpenJarvis installé sur ton ordinateur :

- Mac / Linux : `curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash`
- Windows (PowerShell) : `irm https://open-jarvis.github.io/OpenJarvis/install.ps1 | iex`

## Lancer

- **Windows** : double-clique sur `lancer-jarvis.bat`
- **Mac / Linux** : dans un terminal, `bash lancer-jarvis.sh`

Le script démarre Jarvis s'il ne tourne pas déjà, puis ouvre
http://localhost:5173 dans ton navigateur.

> Il faut passer par le script (et donc par l'adresse `localhost:5173`) :
> si tu ouvres `index.html` directement, le navigateur bloque la connexion à Jarvis.

## Mode vocal + accès à l'ordinateur

Pour parler à Jarvis à voix haute, et qu'il puisse lire tes fichiers,
lancer des commandes et chercher sur le web :

```bash
bash jarvis-vocal.sh
```

La première fois, il installe la voix, choisit un modèle selon ta mémoire
(9B si tu as 16 Go de RAM ou plus, sinon 2B) et règle tout en français.
Ensuite, la même commande le lance directement.

- Parle, puis fais une pause : il répond à voix haute.
- Avant de lancer une commande sur ton ordinateur, il te demande la permission.
- Ton ancienne config est sauvegardée dans `~/.openjarvis/config.toml.avant-vocal`.

## Si ça ne marche pas

| Ce que tu vois | Quoi faire |
|---|---|
| « Jarvis hors ligne » | Relance le script. Sinon, lance `jarvis serve` dans un terminal et regarde le message d'erreur. |
| « Clé API refusée » | Ouvre ⚙ Réglages et mets la bonne clé (ou vide le champ si tu n'en as pas). |
| Réponses très lentes | Normal sans carte graphique : un petit modèle met 10 à 60 s. |
