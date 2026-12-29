import { Link } from 'react-router-dom';
import InfoPage, { ContactLink } from '@/components/InfoPage';
import { DELETE_ACCOUNT_PATH, PRIVACY_PATH, PUBLISHER, SITE_URL } from '@/lib/site';

const List = ({ items }: { items: string[] }) => <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>;

const RIGHTS = [
  ["Droit d'accès", 'obtenir des informations sur les données personnelles que nous détenons à votre sujet.'],
  ['Droit de rectification', 'demander la correction des informations inexactes ou incomplètes.'],
  ['Droit de suppression', 'demander la suppression de votre compte et des données personnelles qui lui sont associées.'],
  ["Droit d'opposition", 'vous opposer à certains traitements de vos données lorsque la réglementation applicable le permet.'],
  ['Droit à la limitation', 'demander, dans les conditions prévues par la réglementation, la limitation de certains traitements.'],
  ['Droit à la portabilité', 'demander une copie de vos données dans un format exploitable lorsque ce droit est applicable.'],
];

/**
 * Text written by the publisher. Keep it in line with what the app really does, and with the
 * "Data safety" form on Google Play: change the date below with the text.
 */
const Privacy = () => (
  <InfoPage
    title="Politique de confidentialité"
    description="Quelles données Orakel Trading Journal enregistre, à quoi elles servent, qui y a accès et comment les supprimer."
    path={PRIVACY_PATH}
  >
    <p>{PUBLISHER} – Orakel Trading Journal<br />Dernière mise à jour : 29 décembre 2026</p>

    <h2>1. Présentation générale</h2>
    <p>Orakel Trading Journal est une solution numérique développée et publiée par {PUBLISHER}, destinée à accompagner les traders dans le suivi, l'analyse et l'amélioration de leurs performances sur les marchés financiers.</p>
    <p>La présente politique de confidentialité explique comment {PUBLISHER} collecte, utilise, conserve, protège et, le cas échéant, partage les données personnelles des utilisateurs de son site Internet et de son application mobile Android dénommée « Orakel Journal ».</p>
    <p>En utilisant nos services, vous reconnaissez avoir pris connaissance de cette politique de confidentialité.</p>
    <p>Notre engagement est simple : protéger la confidentialité de vos informations, limiter leur utilisation aux finalités nécessaires au fonctionnement de nos services et ne jamais commercialiser vos données personnelles.</p>

    <h2>2. Données personnelles collectées</h2>
    <p>Dans le cadre de l'utilisation d'Orakel Trading Journal, différentes catégories de données peuvent être collectées.</p>
    <h3>2.1. Informations relatives au compte</h3>
    <p>Lors de la création de votre compte, nous collectons :</p>
    <List items={[
      'Votre adresse électronique ;',
      'Votre mot de passe, conservé sous une forme protégée et non lisible directement ;',
      'La date de création de votre compte ;',
      "Les informations techniques nécessaires à l'authentification et à la gestion de votre session.",
    ]} />
    <p>Votre mot de passe n'est pas destiné à être consulté par l'administrateur.</p>
    <h3>2.2. Données relatives à votre journal de trading</h3>
    <p>Les informations que vous enregistrez volontairement dans votre journal peuvent comprendre :</p>
    <List items={[
      'Les instruments financiers tradés ;',
      'Les marchés et actifs concernés ;',
      "Les positions d'achat et de vente ;",
      "Les prix d'entrée et de sortie ;",
      'Les niveaux de stop-loss et de take-profit ;',
      'Les résultats financiers de vos transactions ;',
      'Les stratégies et configurations utilisées ;',
      'Vos commentaires et analyses personnelles ;',
      'Vos émotions et observations psychologiques ;',
      'Vos objectifs et indicateurs de performance ;',
      "Vos captures d'écran et autres fichiers associés à vos trades.",
    ]} />
    <p>Ces informations constituent votre historique personnel de trading. Elles sont utilisées exclusivement pour vous permettre de consulter, organiser et analyser votre activité.</p>
    <p>{PUBLISHER} ne considère pas ces informations comme une autorisation de passer des ordres ou d'intervenir sur votre compte de courtage.</p>
    <h3>2.3. Données relatives aux paiements Premium</h3>
    <p>Lorsque vous souscrivez à une formule Premium depuis notre site Internet, certaines informations relatives à votre paiement peuvent être collectées :</p>
    <List items={[
      "L'opérateur Mobile Money utilisé ;",
      'Le numéro de téléphone associé à la transaction ;',
      "La référence ou l'identifiant de paiement ;",
      'Le montant versé ;',
      "La date et l'heure de la transaction ;",
      'Le statut de validation du paiement ;',
      "La durée et la date d'expiration de votre abonnement.",
    ]} />
    <p>Ces informations sont nécessaires à la vérification des transactions et à l'activation de votre accès Premium.</p>
    <p><strong className="text-foreground">Important :</strong> dans l'application Android distribuée sur Google Play, les paiements, lorsqu'ils sont proposés, sont gérés par Google Play. Nous recevons alors la référence de l'achat et son statut, mais jamais vos moyens de paiement.</p>
    <p>Nous ne demandons pas et ne conservons pas vos codes PIN Mobile Money.</p>
    <h3>2.4. Données techniques</h3>
    <p>Certaines informations techniques peuvent être traitées pour assurer le fonctionnement et la sécurité de nos services, notamment :</p>
    <List items={[
      "Le type d'appareil utilisé ;",
      "Le système d'exploitation ;",
      'Le type de navigateur ;',
      "L'adresse IP, lorsqu'elle est transmise par les services techniques ;",
      'Les informations relatives aux connexions et aux sessions ;',
      'Les journaux techniques nécessaires à la détection des erreurs et des activités inhabituelles.',
    ]} />
    <p>L'application ne demande pas l'accès à votre position géographique, à vos contacts ou à votre compte de courtage.</p>

    <h2>3. Finalités de la collecte des données</h2>
    <p>Les données collectées sont utilisées uniquement dans le cadre des activités d'Orakel Trading Journal, notamment pour :</p>
    <ol>
      <li>Créer et administrer votre compte utilisateur.</li>
      <li>Assurer votre authentification et sécuriser vos connexions.</li>
      <li>Enregistrer, synchroniser et afficher votre journal de trading.</li>
      <li>Générer vos statistiques et vos rapports de performance.</li>
      <li>Conserver vos notes, stratégies, objectifs et captures d'écran.</li>
      <li>Vérifier les paiements effectués.</li>
      <li>Activer, gérer et renouveler les accès Premium.</li>
      <li>Assurer le support technique et répondre à vos demandes.</li>
      <li>Détecter les erreurs, les utilisations abusives et les éventuelles tentatives d'accès non autorisées.</li>
      <li>Améliorer la stabilité, la fiabilité et les fonctionnalités de la plateforme.</li>
    </ol>
    <p>Nous ne vendons, ne louons et ne commercialisons pas les données personnelles de nos utilisateurs.</p>
    <p>Nous ne les utilisons pas non plus pour établir des profils publicitaires ou transmettre des recommandations financières personnalisées.</p>

    <h2>4. Confidentialité et accès aux données</h2>
    <p>La confidentialité de votre journal constitue une priorité.</p>
    <h3>4.1. Accès de l'utilisateur</h3>
    <p>Votre journal de trading est associé à votre compte personnel. Il est destiné à être consulté uniquement par vous à travers votre espace utilisateur.</p>
    <p>Les autres utilisateurs ne disposent d'aucun accès à vos trades, vos notes, vos stratégies ou vos captures d'écran.</p>
    <h3>4.2. Accès administratif</h3>
    <p>Pour assurer la gestion et le fonctionnement de la plateforme, l'administrateur autorisé peut accéder à certaines informations de gestion, notamment :</p>
    <List items={[
      'Votre adresse électronique ;',
      'La date de votre inscription ;',
      "Votre statut d'abonnement ;",
      'Vos informations de paiement ;',
      'La durée de validité de votre accès Premium ;',
      'La date de votre dernière activité et le nombre de trades enregistrés, sans leur contenu ;',
      "Les messages que vous envoyez depuis la page d'aide.",
    ]} />
    <p>L'accès au contenu de votre journal personnel n'est pas destiné à la consultation administrative ordinaire. Un accès technique exceptionnel pourrait toutefois être nécessaire pour résoudre un incident, assurer la maintenance ou répondre à une demande d'assistance, dans la limite des autorisations disponibles et des nécessités de l'intervention.</p>
    <h3>4.3. Absence de partage entre utilisateurs</h3>
    <p>Vos informations personnelles et vos données de trading ne sont pas rendues publiques. Elles ne sont pas accessibles aux autres membres de la plateforme.</p>

    <h2>5. Services tiers et prestataires techniques</h2>
    <p>Pour assurer le fonctionnement de la plateforme, {PUBLISHER} fait appel à des prestataires techniques spécialisés.</p>
    <p>Ces prestataires peuvent intervenir dans les domaines suivants :</p>
    <List items={[
      "Hébergement et stockage des comptes utilisateurs, journaux de trading et captures d'écran ;",
      'Hébergement du site Internet ;',
      'Authentification et gestion des comptes ;',
      'Transmission des courriers électroniques ;',
      'Traitement ou vérification des paiements, selon les modalités utilisées.',
    ]} />
    <p>Ces prestataires peuvent traiter certaines données dans la mesure nécessaire à la fourniture de leurs services.</p>
    <p>Nous ne leur accordons pas le droit d'utiliser vos informations pour leurs propres activités commerciales indépendantes.</p>
    <h3>5.1. TradingView</h3>
    <p>L'onglet « Marchés » de notre application utilise les graphiques fournis par TradingView.</p>
    <p>Lorsque vous consultez cette fonctionnalité, TradingView peut recevoir certaines informations techniques, notamment votre adresse IP et des informations relatives à votre appareil ou à votre navigateur.</p>
    <p>Ces échanges sont soumis aux conditions et à la politique de confidentialité de TradingView.</p>
    <p>Les données de votre journal personnel ne sont pas volontairement transmises à TradingView dans le cadre de l'affichage des graphiques.</p>

    <h2>6. Transfert et divulgation des données</h2>
    <p>{PUBLISHER} ne communique pas librement les données personnelles de ses utilisateurs à des tiers.</p>
    <p>Une divulgation peut toutefois intervenir dans les circonstances suivantes :</p>
    <List items={[
      "Lorsqu'elle est nécessaire à l'exécution d'un service demandé par l'utilisateur ;",
      "Lorsqu'elle est nécessaire au fonctionnement de nos prestataires techniques ;",
      "Lorsqu'une obligation légale ou une décision d'une autorité compétente l'exige ;",
      "Lorsqu'elle est strictement nécessaire pour protéger les droits, la sécurité ou l'intégrité de la plateforme et de ses utilisateurs.",
    ]} />
    <p>Certains prestataires peuvent héberger ou traiter des données en dehors de la République démocratique du Congo. Lorsque cela se produit, les conditions applicables à ces transferts dépendent des prestataires concernés et des garanties de protection mises en place.</p>

    <h2>7. Sécurité et protection des informations</h2>
    <p>Nous accordons une importance particulière à la protection des données personnelles et à la prévention des accès non autorisés.</p>
    <p>Les mesures de sécurité mises en œuvre ou prévues dans l'architecture de la plateforme comprennent notamment :</p>
    <List items={[
      'Le chiffrement des communications entre votre appareil et nos serveurs au moyen de connexions sécurisées HTTPS/TLS ;',
      "La protection des mécanismes d'authentification ;",
      'La limitation des accès administratifs selon les autorisations accordées ;',
      "La protection des données stockées par nos prestataires d'hébergement ;",
      'La mise en place de mécanismes de sauvegarde technique ;',
      'La surveillance et la correction des éventuelles vulnérabilités.',
    ]} />
    <p>Aucun système informatique ne pouvant garantir une sécurité absolue, nous ne pouvons pas promettre une protection infaillible contre toutes les formes d'attaque ou de défaillance.</p>
    <p>En cas d'incident de sécurité affectant vos données, nous prendrons les mesures raisonnables nécessaires pour limiter les conséquences et respecter les obligations légales applicables.</p>
    <p>Nous recommandons également aux utilisateurs de choisir un mot de passe robuste, de ne pas le communiquer à des tiers et de sécuriser leurs appareils.</p>

    <h2>8. Stockage local et fonctionnement hors ligne</h2>
    <p>Orakel Journal peut conserver temporairement une copie locale de certaines données de votre journal sur votre appareil afin de permettre la consultation et l'utilisation de certaines fonctionnalités sans connexion Internet.</p>
    <p>Les modifications effectuées hors ligne sont conservées temporairement jusqu'à leur synchronisation avec nos serveurs.</p>
    <p>Lorsque vous vous déconnectez, les données locales de votre session sont supprimées conformément au fonctionnement de l'application, sous réserve des modifications qui n'ont pas encore été synchronisées.</p>
    <p>Nous recommandons de vous reconnecter à Internet afin de permettre la synchronisation de vos dernières modifications avant toute déconnexion ou désinstallation de l'application.</p>
    <p>La suppression d'une copie locale ne garantit pas la suppression des éventuelles copies déjà synchronisées sur nos serveurs.</p>

    <h2>9. Durée de conservation</h2>
    <p>Les données personnelles sont conservées pendant la durée nécessaire à la fourniture des services et à la gestion de votre compte.</p>
    <p>Plus précisément :</p>
    <List items={[
      'Données du compte : conservées tant que votre compte demeure actif.',
      'Journal de trading : conservé tant que votre compte existe, sauf suppression volontaire de certaines données.',
      "Captures d'écran et fichiers : conservés selon les mêmes principes que les données du journal.",
      'Données de paiement : conservées pendant la durée nécessaire à la gestion des abonnements, à la justification des transactions et au respect des obligations applicables.',
      'Données techniques : conservées pendant la durée nécessaire à la sécurité, au diagnostic et à la maintenance de nos services.',
    ]} />
    <p>Après la suppression d'un compte, les données concernées sont supprimées de nos systèmes actifs dans la mesure permise par leur fonctionnement.</p>
    <p>Certaines copies techniques peuvent subsister temporairement dans les sauvegardes de nos prestataires avant leur suppression définitive, conformément aux cycles de conservation applicables.</p>

    <h2>10. Vos droits sur vos données personnelles</h2>
    <p>Vous conservez le contrôle de vos informations personnelles.</p>
    <p>Sous réserve des conditions et obligations légales applicables, vous pouvez notamment demander :</p>
    <ul>{RIGHTS.map(([right, meaning]) => <li key={right}><strong className="text-foreground">{right} :</strong> {meaning}</li>)}</ul>
    <p>Vous pouvez également supprimer individuellement les trades que vous ne souhaitez plus conserver.</p>
    <p>Pour exercer vos droits, adressez votre demande à : <ContactLink /></p>
    <p>Afin de protéger votre compte, une vérification raisonnable de votre identité pourra être demandée avant toute intervention.</p>
    <p>Certaines informations peuvent néanmoins être conservées lorsque leur conservation est imposée par la loi ou nécessaire à la défense de droits légitimes.</p>

    <h2>11. Suppression du compte</h2>
    <p>
      Vous pouvez à tout moment supprimer votre compte Orakel Trading Journal depuis la page{' '}
      <Link to={DELETE_ACCOUNT_PATH} className="text-gold hover:underline">Supprimer mon compte</Link>, ou en demander la suppression par e-mail.
    </p>
    <p>Cette demande entraîne la suppression de votre accès à la plateforme et la suppression des données personnelles associées, sous réserve des obligations légales de conservation et des délais techniques de suppression des sauvegardes.</p>
    <p>La suppression du compte entraîne également la perte de l'accès à votre journal et à vos statistiques.</p>
    <p>Si vous possédez des données que vous souhaitez conserver, nous vous recommandons d'en demander une copie avant de procéder à la suppression.</p>
    <p>La suppression d'un compte ne donne pas automatiquement droit au remboursement d'un abonnement Premium déjà payé. Les éventuelles demandes de remboursement sont examinées conformément aux conditions commerciales applicables.</p>

    <h2>12. Cookies et technologies similaires</h2>
    <p>Le site Internet peut utiliser des cookies ou des technologies similaires nécessaires à son fonctionnement, à la gestion des sessions et à la sécurité.</p>
    <p>Des technologies supplémentaires peuvent être utilisées si de nouvelles fonctionnalités ou des services tiers sont intégrés au site.</p>
    <p>Lorsqu'un consentement est légalement nécessaire, celui-ci sera demandé avant l'utilisation des technologies concernées.</p>
    <p>Vous pouvez également gérer les cookies à partir des paramètres de votre navigateur.</p>

    <h2>13. Protection des mineurs</h2>
    <p>Orakel Trading Journal est destiné exclusivement aux personnes âgées de 18 ans ou plus.</p>
    <p>Nous ne proposons pas volontairement nos services aux mineurs et ne cherchons pas à collecter leurs données personnelles.</p>
    <p>Si nous découvrons qu'un compte appartient à une personne de moins de 18 ans, nous pourrons prendre les mesures nécessaires pour examiner la situation et procéder à sa suppression.</p>

    <h2>14. Responsabilité et nature du service</h2>
    <p>Orakel Trading Journal est un outil de suivi, d'organisation et d'analyse des performances de trading.</p>
    <p>Il ne constitue pas :</p>
    <List items={[
      "Un courtier ou une plateforme d'exécution d'ordres ;",
      'Un service de gestion de portefeuille ;',
      'Un conseiller financier ;',
      'Un service de gestion de fonds ;',
      'Une garantie de rentabilité ou de performance financière.',
    ]} />
    <p>{PUBLISHER} n'intervient pas directement dans vos opérations de trading par l'intermédiaire de cette application.</p>
    <p>Les données enregistrées dans votre journal sont fournies par vous et servent à votre propre suivi et à votre analyse personnelle.</p>
    <p>Vous demeurez seul responsable de vos décisions et opérations sur les marchés financiers.</p>

    <h2>15. Modification de la politique de confidentialité</h2>
    <p>{PUBLISHER} se réserve le droit de modifier la présente politique afin de tenir compte :</p>
    <List items={[
      "De l'évolution des fonctionnalités de la plateforme ;",
      "De l'intégration de nouveaux prestataires ;",
      'Des améliorations techniques et de sécurité ;',
      "De l'évolution de la réglementation applicable.",
    ]} />
    <p>La date de dernière mise à jour figurera toujours en haut de cette page.</p>
    <p>En cas de modification substantielle concernant la collecte, l'utilisation ou le partage des données personnelles, les utilisateurs pourront être informés par les moyens de communication disponibles.</p>
    <p>Nous vous encourageons à consulter régulièrement cette page.</p>

    <h2>16. Contact et exercice de vos droits</h2>
    <p>Pour toute question concernant cette politique, la confidentialité de vos informations, la sécurité de votre compte ou l'exercice de vos droits, vous pouvez contacter {PUBLISHER} :</p>
    <ul>
      <li>Éditeur : {PUBLISHER}</li>
      <li>Produit : Orakel Trading Journal</li>
      <li>Application Android : Orakel Journal</li>
      <li>E-mail : <ContactLink /></li>
      <li>Site Internet : <span className="break-all">{SITE_URL}</span></li>
    </ul>
    <p>Nous nous engageons à examiner vos demandes et à y répondre dans les délais prévus par la réglementation applicable.</p>

    <p className="border-t border-border pt-6 text-center">
      <strong className="text-gold">Votre discipline. Votre analyse. Votre progression.</strong><br />
      La confidentialité de vos données est une responsabilité que nous prenons au sérieux.
    </p>
  </InfoPage>
);

export default Privacy;
