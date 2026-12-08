# Instructions pour Claude — projet business-ia (Nexivo)

## Vidéos : voix off

Pour tout projet vidéo, la voix off se génère avec **MuAPI** (pas Higgsfield).

- **Voix choisie** : ElevenLabs v4, voix `voice_daniel` (endpoint `elevenlabs-v4`).
  Échantillon de référence : `media/voix/voix-choisie_elevenlabs-daniel.mp3`.
- **Clé API** : enregistrée comme secret réseau de l'environnement cloud pour
  `api.muapi.ai` (en-tête `x-api-key`), injectée automatiquement par le proxy.
  Ne jamais l'écrire dans le dépôt.
- **Script** : `media/voix/muapi_tts.sh <endpoint> '<json>' <fichier_sortie.mp3>`

```bash
bash media/voix/muapi_tts.sh elevenlabs-v4 '{"prompt":"Texte de la voix off","voice_id":"voice_daniel"}' voix.mp3
```

- Limite : 2 000 caractères par requête (découper les textes plus longs).
- Coût : environ 0,014 $ pour 15 secondes. Vérifier le solde avant :
  `curl -s https://api.muapi.ai/api/v1/account/balance`
- À surveiller : voix pensée pour l'anglais, l'accent en français peut s'entendre.
  Alternative 100 % française si besoin : `minimax-speech-2.6-hd` avec
  `voice_id` `French_Male_Speech_New` et `language_boost` `French`.
