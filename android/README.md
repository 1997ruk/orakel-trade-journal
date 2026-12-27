# Application Android

Affiche `orakel-trade-journal.vercel.app` en plein écran, dans le Chrome du téléphone (Trusted Web
Activity). Une nouvelle version du site ne demande pas de nouvel APK : il n'en faut un que pour
changer le nom, l'icône ou l'adresse.

L'app est faite pour Google Play, qui interdit d'y vendre des outils sans passer par son propre système
de paiement. Elle ouvre donc le site avec `?app=play`, et le site n'y affiche ni prix ni paiement :
voir `src/lib/playApp.ts`. Les accès Premium payés sur le site y fonctionnent.

## Fabriquer l'app

1. Installer Java 17 ou plus récent, Gradle 8.13 ou plus récent, et le SDK Android 36.
2. Copier ici `orakel-play-upload.jks` et `signing.properties`. **Ne jamais les publier** : ils
   permettent d'envoyer des mises à jour de l'app à Google Play.
3. Augmenter `versionCode` et `versionName` dans `app/build.gradle` : Google Play refuse un
   `versionCode` déjà envoyé.
4. Lancer `gradle :app:bundleRelease`. Le fichier à envoyer à Google Play est
   `app/build/outputs/bundle/release/app-release.aab`.

Pour essayer l'app sur un téléphone sans passer par Google Play : `gradle :app:assembleRelease`, puis
installer l'APK de `app/build/outputs/apk/release/`.

## Publier

1. Remplir la fiche : textes, images et réponses aux questionnaires sont dans [`play-store/`](play-store/README.md).
2. Envoyer le fichier `.aab` dans un test, puis en production.
3. Dans la Play Console, ouvrir la page de signature d'application et copier l'empreinte SHA-256 du
   **certificat de la clé de signature d'application**. L'ajouter à `public/.well-known/assetlinks.json`,
   à côté de celle qui s'y trouve : Google Play signe l'app avec sa propre clé, et Chrome affiche une
   barre d'adresse tant que cette empreinte manque.

Un téléphone qui a l'APK d'origine doit le désinstaller avant d'installer l'app de Google Play, car
la signature n'est pas la même. Les trades envoyés au serveur ne sont pas perdus.
