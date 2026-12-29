import { Calculator, CircleHelp, Crown, FileDown, LogOut, Menu, MessageSquareText, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '@/components/Brand';
import SyncIndicator from '@/components/SyncIndicator';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { APP_VERSION } from '@/constants/version';
import { DELETE_ACCOUNT_PATH, HELP_PATH, PRIVACY_PATH } from '@/lib/site';

interface AppHeaderProps {
  email?: string;
  isAdmin: boolean;
  /** Payments and messages waiting for the administrator. */
  waiting: number;
  /** What the account menu says about the subscription, where it is sold. */
  subscription?: string;
  onSubscribe: () => void;
  onAddTrade: () => void;
  onCalculate: () => void;
  onExport: () => void;
  onSignOut: () => void;
}

const ITEM = 'h-11 gap-3 rounded-xl';

/** Everything that is not used every day is in the menu, so that the screen stays about the trades. */
const AppHeader = ({ email, isAdmin, waiting, subscription, onSubscribe, onAddTrade, onCalculate, onExport, onSignOut }: AppHeaderProps) => (
  <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
    <div className="container mx-auto flex h-16 items-center justify-between gap-2 px-4">
      <h1 className="min-w-0"><Brand compact /></h1>
      <div className="flex shrink-0 items-center gap-2">
        <SyncIndicator />
        {isAdmin && (
          <Button asChild variant="outline" size="icon" className="relative rounded-full border-border text-gold hover:text-gold">
            <Link to="/admin" title="Espace admin" aria-label={waiting ? `Espace admin, ${waiting} à traiter` : 'Espace admin'}>
              <ShieldCheck className="h-5 w-5" />
              {waiting > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold text-primary-foreground">{waiting}</span>}
            </Link>
          </Button>
        )}
        <Button onClick={onAddTrade} className="gradient-gold hidden gap-2 rounded-full px-5 font-semibold text-primary-foreground md:inline-flex">
          <Plus className="h-4 w-4" /> Nouveau trade
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Menu" className="rounded-full border-border"><Menu className="h-5 w-5" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 rounded-2xl border-border p-2">
            {email && <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>}
            {subscription && <DropdownMenuItem className={ITEM} onSelect={onSubscribe}><Crown className="h-4 w-4 text-gold" /> {subscription}</DropdownMenuItem>}
            <DropdownMenuItem className={ITEM} onSelect={onCalculate}><Calculator className="h-4 w-4 text-gold" /> Taille de position</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={onExport}><FileDown className="h-4 w-4 text-gold" /> Exporter mes trades (Excel)</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className={ITEM}><Link to={HELP_PATH}><CircleHelp className="h-4 w-4 text-gold" /> Aide</Link></DropdownMenuItem>
            <DropdownMenuItem asChild className={ITEM}><Link to={`${HELP_PATH}#ecrire`}><MessageSquareText className="h-4 w-4 text-gold" /> Écrire à Orakel</Link></DropdownMenuItem>
            <DropdownMenuItem asChild className={ITEM}><Link to={PRIVACY_PATH}><ShieldCheck className="h-4 w-4 text-muted-foreground" /> Confidentialité</Link></DropdownMenuItem>
            <DropdownMenuItem asChild className={ITEM}><Link to={DELETE_ACCOUNT_PATH}><Trash2 className="h-4 w-4 text-muted-foreground" /> Supprimer mon compte</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className={ITEM} onSelect={onSignOut}><LogOut className="h-4 w-4 text-muted-foreground" /> Se déconnecter</DropdownMenuItem>
            <p className="px-2 pb-1 pt-2 text-xs text-muted-foreground">Version {APP_VERSION}</p>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  </header>
);

export default AppHeader;
