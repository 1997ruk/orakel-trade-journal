import { BookOpen, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import EyeGauge from '@/components/EyeGauge';
import { Button } from '@/components/ui/button';
import { HELP_PATH } from '@/lib/site';

/** What a new user sees instead of empty figures. */
const Welcome = ({ onAddTrade }: { onAddTrade: () => void }) => (
  <section aria-labelledby="welcome-title" className="panel grid items-center gap-6 p-6 sm:p-10 md:grid-cols-2">
    <EyeGauge value={null} label="Discipline" className="mx-auto w-full max-w-[300px] md:order-last md:max-w-[380px]">
      <span className="text-4xl font-bold">0</span>
      <span className="mt-1 text-xs text-muted-foreground">trade noté</span>
    </EyeGauge>
    <div className="space-y-4">
      <h2 id="welcome-title" className="text-3xl font-bold">Bienvenue dans votre journal</h2>
      <p className="text-muted-foreground">
        Notez un premier trade, même ancien : l'actif, vos prix et le résultat suffisent. Votre courbe et votre score de discipline apparaîtront ici.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={onAddTrade} size="lg" className="gradient-gold gap-2 rounded-full font-semibold text-primary-foreground">
          <Plus className="h-5 w-5" /> Mon premier trade
        </Button>
        <Button asChild variant="outline" size="lg" className="gap-2 rounded-full border-border">
          <Link to={HELP_PATH}><BookOpen className="h-4 w-4" /> Comment ça marche ?</Link>
        </Button>
      </div>
    </div>
  </section>
);

export default Welcome;
