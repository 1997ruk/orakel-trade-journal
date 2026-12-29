import { Activity, BookOpen, CandlestickChart, FlaskConical, House } from 'lucide-react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';

export type AppTab = 'home' | 'journal' | 'stats' | 'backtest' | 'market';

const TABS: { id: AppTab; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Accueil', icon: House },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'stats', label: 'Statistiques', icon: Activity },
  { id: 'backtest', label: 'Backtest', icon: FlaskConical },
  { id: 'market', label: 'Marchés', icon: CandlestickChart },
];

/** Under the thumb on a phone, at the top of the page on a wide screen. */
const AppNav = () => (
  <TabsList
    aria-label="Sections"
    className="fixed inset-x-0 bottom-0 z-40 grid h-auto w-full grid-cols-5 rounded-none border-t border-border bg-card/95 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:static md:inline-flex md:w-auto md:gap-1 md:rounded-full md:border md:bg-card md:p-1"
  >
    {TABS.map(({ id, label, icon: Icon }) => (
      <TabsTrigger
        key={id} value={id}
        className="flex h-16 flex-col gap-1 rounded-none px-0 text-[11px] text-muted-foreground shadow-none data-[state=active]:bg-transparent data-[state=active]:text-gold data-[state=active]:shadow-none md:h-10 md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-sm md:data-[state=active]:bg-secondary"
      >
        <Icon className="h-5 w-5 md:h-4 md:w-4" /> {label}
      </TabsTrigger>
    ))}
  </TabsList>
);

export default AppNav;
