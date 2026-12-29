# Paiement en ligne avec MaishaPay

Sur le site, un client peut payer le Premium par carte Visa ou Mastercard, M-Pesa, Airtel Money ou Orange Money.
Son accès s'ouvre dès que MaishaPay confirme le paiement. L'app Android ne le propose jamais : Google Play exige
son propre système de paiement.

## Les deux clés décident de tout

| Clés enregistrées | Ce qui se passe |
| --- | --- |
| Aucune, ou deux clés qui ne vont pas ensemble | Rien n'est proposé |
| Clés de test (`MP-SBPK-…` et `MP-SBSK-…`) | Seul l'administrateur peut essayer. Aucun argent, aucun accès ouvert |
| Clés réelles (`MP-LIVEPK-…` et `MP-LIVESK-…`) | Ouvert à tous les clients |

Elles s'enregistrent dans les secrets de Lovable Cloud, sous les noms `MAISHAPAY_PUBLIC_KEY` et `MAISHAPAY_SECRET_KEY`.
**Ne jamais les écrire dans le code ni les envoyer par message.**

## Essayer

1. Enregistrer les deux clés de test.
2. Sur le site : Espace admin → Réglages → « Paiement en ligne ».
3. Essayer ces numéros M-Pesa, donnés par MaishaPay :
   - `0810000001` : paiement accepté ;
   - `0810000002` : solde insuffisant ;
   - `0810000003` : annulé par le client.
4. Essayer une carte : `4242 4242 4242 4242`, une date à venir, code `123`.

La documentation de MaishaPay ne montre pas la réponse exacte de la vérification d'un paiement. Si un essai reste « en
attente », lire les journaux de la fonction `maishapay` et compléter `outcomeOf` dans `api.ts`.

## Avant de passer aux clés réelles

- [ ] Les essais ci-dessus réussissent, par Mobile Money et par carte.
- [ ] MaishaPay a validé les documents de l'entreprise et accepté Orakel comme activité.
- [ ] La politique de confidentialité nomme l'entreprise qui encaisse et MaishaPay, à qui sont transmis le nom, l'adresse,
      le téléphone et l'e-mail du client qui paie par carte.
- [ ] Une page donne les conditions de vente et de remboursement.
- [ ] Un vrai paiement d'essai arrive bien sur le compte marchand.

Un remboursement fait chez MaishaPay ne ferme pas l'accès : le faire depuis l'espace admin.

## Sécurité

- Le prix est lu dans la base par le serveur : l'app ne l'envoie pas.
- Le serveur redemande toujours à MaishaPay si le paiement est fait. Un message qui l'annonce ne suffit pas.
- Un paiement ne compte qu'une fois. Le numéro de carte ne passe jamais par notre site.
