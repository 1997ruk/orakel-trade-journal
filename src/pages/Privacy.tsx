import { Link } from 'react-router-dom';
import InfoPage, { ContactLink } from '@/components/InfoPage';
import { DELETE_ACCOUNT_PATH, PRIVACY_PATH, PUBLISHER } from '@/lib/site';

/** Keep in line with what the app really does, and with the "Data safety" form on Google Play. */
const Privacy = () => (
  <InfoPage
    title="Politique de confidentialité"
    description="Quelles données Orakel Trading Journal enregistre, à quoi elles servent, qui y a accès et comment les supprimer."
    path={PRIVACY_PATH}
  >
    <p>
      Orakel Trading Journal est publié par {PUBLISHER}. Cette page concerne le site et l'application Android
      « Orakel Journal ». Dernière mise à jour : 27 décembre 2026.
    </p>

    <h2>Ce que nous enregistrons</h2>
    <ul>
      <li><strong>Votre compte</strong> : votre adresse e-mail et votre mot de passe, conservé sous une forme chiffrée que personne ne peut lire.</li>
      <li><strong>Votre journal</strong> : les trades que vous saisissez, vos notes, vos émotions, vos tags, vos objectifs et les captures d'écran que vous ajoutez.</li>
      <li><strong>Vos paiements</strong>, si vous prenez un accès Premium sur le site : l'opérateur, le numéro Mobile Money utilisé, la référence de la transaction, le montant et la date. Dans l'application Android, les paiements passent par Google Play : nous recevons la référence de l'achat, jamais vos moyens de paiement.</li>
    </ul>
    <p>
      L'application ne demande ni votre position, ni vos contacts, ni l'accès à votre compte de courtage. Elle ne passe
      aucun ordre et ne contient pas de publicité.
    </p>

    <h2>À quoi servent ces données</h2>
    <p>
      À vous connecter, à afficher votre journal et vos statistiques sur vos appareils, à vérifier vos paiements et à ouvrir
      votre accès Premium. Nous ne vendons pas vos données.
    </p>

    <h2>Qui y a accès</h2>
    <ul>
      <li>Votre journal n'est visible dans l'application que depuis votre compte.</li>
      <li>L'administrateur voit dans l'application votre adresse e-mail, la date de votre inscription, vos paiements et la durée de votre accès.</li>
      <li>Nos prestataires techniques traitent les données pour nous : l'hébergeur de la base de données (comptes, journal et captures), l'hébergeur du site et le service qui envoie les e-mails.</li>
      <li>TradingView fournit les graphiques de l'onglet « Marchés ». Quand vous l'ouvrez, TradingView reçoit votre adresse IP et le type de votre appareil, mais pas votre journal.</li>
    </ul>

    <h2>Sécurité</h2>
    <p>
      Les échanges avec nos serveurs sont chiffrés. Une copie de votre journal reste sur votre appareil pour fonctionner sans
      réseau ; elle est effacée quand vous vous déconnectez, sauf les modifications qui n'ont pas encore pu être envoyées.
    </p>

    <h2>Durée de conservation et suppression</h2>
    <p>
      Vos données sont conservées tant que votre compte existe. Vous pouvez à tout moment modifier ou supprimer un trade,
      ou <Link to={DELETE_ACCOUNT_PATH} className="text-gold hover:underline">supprimer votre compte et toutes ses données</Link>.
      Des copies de sauvegarde techniques peuvent subsister quelque temps chez notre hébergeur avant d'être effacées.
    </p>

    <h2>Mineurs</h2>
    <p>L'application s'adresse aux personnes de 18 ans et plus.</p>

    <h2>Nous écrire</h2>
    <p>Pour toute question sur vos données, ou pour en demander une copie, une correction ou la suppression : <ContactLink /></p>
  </InfoPage>
);

export default Privacy;
