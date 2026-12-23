# Application Android

Affiche `orakel-trade-journal.lovable.app` en plein écran, dans le Chrome du téléphone (Trusted Web
Activity). Une nouvelle version du site ne demande pas de nouvel APK : il n'en faut un que pour
changer le nom, l'icône ou l'adresse.

## Fabriquer l'APK

1. Installer Java 17 ou plus récent, Gradle 8.13 ou plus récent, et le SDK Android 36.
2. Copier ici `orakel-journal.jks` et `signing.properties`. **Ne jamais les publier** : ils
   permettent de diffuser des mises à jour de l'app. Sans eux, il faut désinstaller l'ancienne app
   pour installer la nouvelle.
3. Augmenter `versionCode` et `versionName` dans `app/build.gradle`.
4. Lancer `gradle :app:assembleRelease`. L'APK est dans `app/build/outputs/apk/release/`.

## Pas de barre d'adresse

Chrome la masque si `public/.well-known/assetlinks.json` contient l'empreinte de la clé de
signature. Google Play signe avec sa propre clé : pour y publier l'app, ajouter aussi son empreinte.
