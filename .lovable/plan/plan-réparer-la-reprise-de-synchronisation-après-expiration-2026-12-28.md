# Plan : Réparer la reprise de synchronisation après expiration de session

## Constat vérifié

- La prévisualisation a enregistré un jeton de rafraîchissement invalide, puis une tentative de synchronisation sans session active.
- Après une nouvelle connexion, la lecture des trades et des objectifs hebdomadaires a réussi ; le backend Lovable Cloud répond normalement.
- `useTrades` démarre la synchronisation dès qu’un compte est disponible, y compris le compte local affiché pendant la résolution de la session.
- `useAuth` conserve volontairement le même objet utilisateur lors d’un renouvellement de session : une reconnexion du même compte ne relance donc pas nécessairement les effets qui dépendent uniquement de `user`.
- Les tests actuels couvrent la file hors ligne et les nouvelles tentatives, mais pas le scénario complet « session expirée → reconnexion → changements en attente synchronisés ».

## Étapes

### 1. Reproduire le blocage dans un test
- Créer un trade et des objectifs en attente avec une session expirée ou invalide.
- Vérifier que les données locales restent lisibles et qu’aucune requête n’est envoyée sous le mauvais compte.
- Simuler la reconnexion du même compte et vérifier que les deux types de changements sont envoyés, puis que l’état devient « Synchronisé ».

### 2. Distinguer le compte local de la session serveur
- Dans `useAuth`, conserver l’ouverture hors ligne avec le dernier compte connu, mais exposer séparément l’état qui indique quand la session serveur est résolue et utilisable.
- Faire évoluer cet état lors des événements de connexion, de renouvellement et de déconnexion, sans recharger inutilement le journal ni perdre les modifications locales.

### 3. Relancer la synchronisation au bon moment
- Dans `useTrades` et `syncService`, ne démarrer les requêtes serveur que lorsque la session du compte affiché est prête.
- Relancer automatiquement une synchronisation après une connexion ou un renouvellement de session du même compte, tout en conservant une seule synchronisation active.
- Arrêter les nouvelles tentatives serveur lorsque l’utilisateur est déconnecté ; conserver la file locale pour la prochaine connexion.

### 4. Rendre l’attente compréhensible
- Distinguer dans `SyncIndicator` l’absence de session d’une erreur réseau ou d’un refus du serveur.
- Afficher une mention de connexion requise avec le nombre de changements en attente, sans supprimer ni réinitialiser ces changements.

### 5. Vérifier les trades et les objectifs ensemble
- Ajouter les tests d’authentification et de synchronisation correspondants dans `useAuth.test.tsx` et `syncService.test.ts`.
- Exécuter les tests de synchronisation et d’authentification, puis le contrôle de types.
- Vérifier dans le navigateur le scénario hors ligne → reconnexion : le trade et les objectifs réapparaissent dans une nouvelle session, l’indicateur ne reste pas en erreur et les statistiques se mettent à jour.

## Détails techniques

- Fichiers principalement concernés : `src/hooks/useAuth.tsx`, `src/hooks/useTrades.ts`, `src/services/syncService.ts`, `src/components/SyncIndicator.tsx` et leurs tests.
- `useWeeklyGoals.ts` continuera d’utiliser la même synchronisation ; il ne sera modifié que si le test de reprise révèle un problème propre aux objectifs.
- Aucun changement de schéma, de politique d’accès ou de donnée utilisateur n’est nécessaire.
- Aucun test sur un téléphone Android physique n’est inclus : la vérification navigateur couvrira la file locale et la reprise en ligne.
- L’application ne sera pas publiée dans le cadre de ce correctif sans demande explicite.
