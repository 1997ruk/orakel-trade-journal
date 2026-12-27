import { BookOpen, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { HELP_PATH } from '@/lib/site';

/** What a new user sees instead of empty figures. */
const Welcome = ({ onAddTrade }: { onAddTrade: () => void }) => (
  <section aria-labelledby="welcome-title" className="space-y-3 rounded-lg border border-gold/40 bg-card p-5">
    <h2 id="welcome-title" className="text-lg font-bold">Bienvenue dans votre journal</h2>
    <p className="text-sm text-muted-foreground">
      Notez un premier trade, même ancien : l'actif, vos prix et le résultat suffisent. Vos statistiques se remplissent toutes seules.
    </p>
    <div className="flex flex-wrap gap-2">
      <Button onClick={onAddTrade} className="gradient-gold gap-2 text-primary-foreground font-semibold">
        <Plus className="w-4 h-4" /> Mon premier trade
      </Button>
      <Button asChild variant="outline" className="gap-2 border-border">
        <Link to={HELP_PATH}><BookOpen className="w-4 h-4" /> Comment ça marche ?</Link>
      </Button>
    </div>
  </section>
);

export default Welcome;
