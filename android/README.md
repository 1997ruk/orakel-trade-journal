# Application Android

Une application autonome, faite avec [Capacitor](https://capacitorjs.com) : ses écrans sont installés avec elle
et elle n'utilise aucun navigateur. Elle partage son code avec le site (`src/`) ainsi que les comptes
et les données.

**Une modification du site ne change pas l'app déjà installée** : il faut fabriquer une nouvelle version
et l'envoyer à Google Play. Avant de changer l'adresse de la base de données, laisser aux utilisateurs
le temps d'installer une version qui connaît la nouvelle.

Google Play interdit de vendre l'accès à des outils sans passer par son propre système de paiement :
l'app ne parle jamais de Mobile Money. Les accès Premium payés sur le site y fonctionnent.

## Fabriquer l'app

1. Installer Node 22, Java 21 et le SDK Android 36. À la racine du projet : `npm install`.
2. Copier dans ce dossier `orakel-play-upload.jks` et `signing.properties`. **Ne jamais les publier** : ils
   permettent d'envoyer des mises à jour de l'app à Google Play.
3. Augmenter `versionCode` et `versionName` dans `app/build.gradle` : Google Play refuse un
   `versionCode` déjà envoyé.
4. À la racine du projet : `npm run build:android`, qui copie les écrans dans l'app.
5. Ici :
   - pour Google Play, `./gradlew bundleRelease` → `app/build/outputs/bundle/release/app-release.aab` ;
   - pour un essai sur un téléphone, `./gradlew assembleRelease` → `app/build/outputs/apk/release/app-release.apk`.

## Vendre le Premium avec Google Play

Tant que le produit n'existe pas dans la Play Console, l'app ne montre ni prix ni paiement. Pour ouvrir la vente :

1. **Play Console** : créer le profil de paiement (compte marchand).
2. **Play Console → Produits ponctuels** : créer le produit `acces_premium`, avec son prix, puis l'activer. Il
   faut avoir déjà envoyé un fichier `.aab`. Le nombre de jours est celui de l'espace admin : garder un
   prix qui lui correspond.
3. **Google Cloud** : créer un projet, activer « Google Play Android Developer API », créer un compte de
   service et télécharger sa clé JSON. **Ne jamais la publier.**
4. **Play Console → Utilisateurs et autorisations** : inviter l'adresse du compte de service, avec le droit de
   voir les données financières et de gérer les commandes.
5. **Lovable Cloud → Secrets** : enregistrer le contenu du fichier JSON sous le nom `GOOGLE_PLAY_SERVICE_ACCOUNT`.
6. **Play Console → Tests de licence** : ajouter son adresse pour acheter sans être débité, puis essayer un
   achat, une annulation et une coupure de réseau pendant l'achat.

Le serveur demande à Google si chaque achat est réel avant d'ouvrir l'accès : voir
`supabase/functions/verify-play-purchase`. L'achat apparaît ensuite dans l'espace admin, au prix réglé dans
l'app. Un remboursement fait dans la Play Console ne ferme pas l'accès : le faire depuis l'espace admin.

## Publier

1. Remplir la fiche : textes, images et réponses aux questionnaires sont dans [`play-store/`](play-store/README.md).
2. Envoyer le fichier `.aab` dans un test, puis en production.
3. Dans la Play Console, ouvrir la page de signature d'application et copier l'empreinte SHA-256 du
   **certificat de la clé de signature d'application**. L'ajouter à `public/.well-known/assetlinks.json`,
   à côté de celles qui s'y trouvent. Sans elle, les liens reçus par e-mail (confirmer son adresse,
   choisir un nouveau mot de passe) s'ouvrent dans le navigateur au lieu de l'app.

Google Play signe l'app avec sa propre clé : un téléphone qui a l'APK d'essai doit le désinstaller avant
d'installer l'app de Google Play. Les trades envoyés au serveur ne sont pas perdus.
