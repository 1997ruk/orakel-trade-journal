import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import InfoPage from '@/components/InfoPage';
import SupportForm from '@/components/SupportForm';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { isNativeApp } from '@/lib/nativeApp';
import { DELETE_ACCOUNT_PATH, HELP_PATH } from '@/lib/site';

interface Topic {
  question: string;
  answer: ReactNode;
}

const FIRST_STEPS = [
  ['Créez votre compte', 'Entrez votre e-mail et un mot de passe, puis ouvrez le lien reçu par e-mail pour confirmer votre adresse. Regardez aussi dans les courriers indésirables.'],
  ['Ajoutez un trade', "Touchez le bouton doré « + ». Indiquez l'actif, le sens (Buy ou Sell), votre prix d'entrée, votre stop et votre objectif, puis le résultat."],
  ['Soyez honnête', "Dites si vous avez respecté votre plan et ce que vous ressentiez. C'est ce qui vous fera progresser le plus."],
  ['Regardez vos chiffres', "Après une dizaine de trades, l'écran « Accueil » montre ce qui marche et ce qui vous coûte."],
];

const WORDS: [string, string][] = [
  ['R', "Le montant que vous risquez sur un trade. Si vous risquez 10 $ et gagnez 20 $, vous faites +2R. Si votre stop est touché, vous faites −1R. Compter en R permet de comparer des trades de tailles différentes."],
  ['Winrate', 'Le pourcentage de trades gagnants. 6 gains sur 10 trades font 60 %.'],
  ['Profit net', 'Tous vos gains moins toutes vos pertes, en R.'],
  ['Drawdown', 'La plus forte baisse depuis votre meilleur niveau. Plus il est petit, plus votre parcours est régulier.'],
  ['Discipline', 'Le pourcentage de trades où vous avez respecté votre plan.'],
  ['Setup', "La figure qui vous a fait entrer : OB (order block), FVG (fair value gap), BOS (cassure de structure), Range, etc."],
  ['Stop loss et take profit', 'Le prix où vous acceptez la perte, et celui où vous prenez le gain.'],
];

const TOPICS: { title: string; topics: Topic[] }[] = [
  {
    title: 'Le journal',
    topics: [
      { question: 'Comment savoir quelle taille prendre ?', answer: "Ouvrez « Taille de position » sur l'accueil. Indiquez votre capital, le risque accepté, votre entrée et votre stop : l'application calcule les lots. Vérifiez toujours la valeur d'un lot chez votre courtier." },
      { question: 'Comment retrouver un ancien trade ?', answer: "Dans l'onglet « Journal », écrivez un mot de vos notes, un tag ou un setup. Vous pouvez aussi n'afficher que les gains, les pertes ou les trades hors plan." },
      { question: 'Comment récupérer mes trades dans Excel ?', answer: "Dans le menu en haut à droite, touchez « Exporter mes trades (Excel) »." },
      { question: 'Comment corriger ou supprimer un trade ?', answer: 'Dans l\'onglet « Journal », touchez un trade pour le modifier, ou la corbeille pour le supprimer. Une suppression est définitive.' },
      { question: 'Dois-je calculer le R moi-même ?', answer: "Non. Il est calculé d'après votre entrée, votre stop et votre objectif. Changez-le seulement si vous êtes sorti à un autre prix." },
      { question: 'Comment ajouter une capture de mon graphique ?', answer: 'Dans le formulaire du trade, touchez « Ajouter une capture » et choisissez une image. Elle est allégée avant l\'envoi pour économiser vos données mobiles.' },
      { question: 'À quoi servent les objectifs de la semaine ?', answer: 'Fixez un nombre de trades, un winrate et un profit en R à atteindre. Touchez les réglages du cadre « Objectifs de la semaine » pour les changer.' },
    ],
  },
  {
    title: 'Sans connexion et sur plusieurs appareils',
    topics: [
      { question: "L'application marche-t-elle sans Internet ?", answer: "Oui. Vos trades sont enregistrés sur l'appareil, puis envoyés dès que la connexion revient. L'ajout d'une capture et les cours en direct demandent une connexion." },
      { question: 'Que veut dire la pastille en haut ?', answer: 'Verte : tout est envoyé. Avec un nombre : ces changements attendent une connexion. Rouge : l\'envoi a échoué et sera retenté tout seul.' },
      { question: 'Je change de téléphone, vais-je perdre mes trades ?', answer: 'Non, si la pastille est verte. Connectez-vous sur le nouveau téléphone avec le même e-mail et le même mot de passe.' },
    ],
  },
  {
    title: 'Les marchés en direct',
    topics: [
      { question: 'Comment ajouter un marché à la liste ?', answer: 'Dans l\'onglet « Marchés », touchez « + » et écrivez son symbole comme sur TradingView, par exemple EURGBP ou BINANCE:XRPUSDT.' },
      { question: "Comment changer d'unité de temps ?", answer: "Utilisez la barre en haut du graphique (1m, 30m, 1h…). Vos tracés restent en place." },
      { question: 'Mes tracés ont disparu, pourquoi ?', answer: "Ils restent tant que l'application est ouverte, pour vos trois derniers marchés. Pour les garder plus longtemps, faites votre analyse sur votre compte TradingView, avec le lien sous le graphique, ou ajoutez-en une capture à votre trade." },
    ],
  },
  {
    title: 'Le compte et le Premium',
    topics: [
      {
        question: "Qu'est-ce que l'accès Premium ?",
        answer: isNativeApp()
          ? "Il ouvre des outils avancés, comme les statistiques détaillées. Le journal et le tableau de bord restent gratuits."
          : "Il ouvre des outils avancés, comme les statistiques détaillées. Le journal et le tableau de bord restent gratuits. Sur ce site, il se paie par Mobile Money : touchez un outil verrouillé et suivez les étapes. L'accès s'ouvre après vérification du paiement, sans renouvellement automatique.",
      },
      { question: "J'ai oublié mon mot de passe", answer: 'Sur l\'écran de connexion, touchez « Mot de passe oublié ? », entrez votre e-mail, puis ouvrez le lien reçu.' },
      { question: 'Comment protéger mon compte ?', answer: "Choisissez un mot de passe long, que vous n'utilisez nulle part ailleurs, et ne le donnez à personne. Nous ne vous le demanderons jamais." },
      { question: 'Comment supprimer mon compte ?', answer: <>Sur la page <Link to={DELETE_ACCOUNT_PATH} className="text-gold hover:underline">Supprimer mon compte</Link>. Toutes vos données sont effacées.</> },
      { question: "L'application donne-t-elle des conseils de trading ?", answer: "Non. Elle ne passe aucun ordre, ne gère pas d'argent et ne dit pas quoi acheter. Elle vous aide à analyser vos propres trades. Le trading comporte un risque de perte." },
    ],
  },
];

const Help = () => {
  // The browser looks for the section before the page is drawn
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);

  return (
  <InfoPage
    title="Aide"
    description="Comment utiliser Orakel Trading Journal : ajouter un trade, comprendre ses statistiques, travailler sans connexion."
    path={HELP_PATH}
  >
    <h2>Bien commencer</h2>
    <ol className="!list-none space-y-3 !pl-0">
      {FIRST_STEPS.map(([title, text], i) => (
        <li key={title} className="flex gap-3 panel p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full gradient-gold text-sm font-bold text-primary-foreground">{i + 1}</span>
          <div><p className="font-semibold text-foreground">{title}</p><p className="text-sm">{text}</p></div>
        </li>
      ))}
    </ol>

    <h2>Les mots à connaître</h2>
    <dl className="divide-y divide-border panel px-4">
      {WORDS.map(([word, meaning]) => (
        <div key={word} className="py-3"><dt className="font-semibold text-gold">{word}</dt><dd className="text-sm">{meaning}</dd></div>
      ))}
    </dl>

    {TOPICS.map(({ title, topics }) => (
      <section key={title}>
        <h2>{title}</h2>
        <Accordion type="single" collapsible>
          {topics.map(({ question, answer }) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="text-left text-foreground">{question}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    ))}

    <h2 id="ecrire" className="scroll-mt-4">Écrire à Orakel</h2>
    <SupportForm />
  </InfoPage>
  );
};

export default Help;
