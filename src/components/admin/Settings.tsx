import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import NumberInput from '@/components/NumberInput';
import OnlinePayment from '@/components/OnlinePayment';
import { Card, LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import {
  fetchPaymentAccounts, formatPrice, OPERATORS, PREMIUM_TOOLS, saveBillingSettings, savePaymentAccount,
  type Access, type PaymentAccount, type PremiumTool,
} from '@/services/billing';
import { fetchOnlineMode, type OnlineMode } from '@/services/onlinePayment';

/** What is sold, at what price, and where the money goes. */
const Settings = ({ access, onChange }: { access: Access; onChange: () => void }) => {
  const { data: accounts, failed, load, run } = useAdminData(fetchPaymentAccounts, onChange);
  if (!accounts) return <LoadState failed={failed} onRetry={load} />;

  return (
    <div className="space-y-6">
      <Card title="Numéros pour recevoir l'argent">
        <p className="text-sm text-muted-foreground">
          {access.enabled
            ? 'Les outils Premium sont fermés aux comptes qui n\'ont pas payé. Désactivez tous les numéros pour les rouvrir à tous.'
            : 'Dès qu\'un numéro est actif, les outils Premium se ferment aux comptes qui n\'ont pas payé.'}
        </p>
        <div className="grid md:grid-cols-3 gap-4">
          {OPERATORS.map(operator => {
            const saved = accounts.find(a => a.operator === operator);
            return (
              <AccountForm
                key={`${operator}-${saved?.phone}-${saved?.holder}-${saved?.active}`}
                operator={operator}
                saved={saved}
                onSave={account => run(() => savePaymentAccount(account), `Numéro ${operator} enregistré`)}
              />
            );
          })}
        </div>
      </Card>

      <OnlinePaymentCard access={access} />

      <Card title="Tarif et outils Premium">
        <SettingsForm access={access} onSave={settings => run(() => saveBillingSettings(settings), 'Tarif enregistré')} />
      </Card>
    </div>
  );
};

const ONLINE_STATE: Record<OnlineMode, string> = {
  off: "Pas encore branché : aucune clé MaishaPay n'est enregistrée sur le serveur, ou les deux clés ne vont pas ensemble.",
  test: "En essai. Vous seul le voyez, aucun argent n'est débité et aucun accès n'est ouvert.",
  live: 'Ouvert à vos clients. Leur accès Premium se débloque tout seul après le paiement.',
};

/** Paying online: whether it works, and a way to try it before customers see it. */
const OnlinePaymentCard = ({ access }: { access: Access }) => {
  const [mode, setMode] = useState<OnlineMode | null>(null);
  useEffect(() => { void fetchOnlineMode().then(setMode); }, []);

  return (
    <Card title="Paiement en ligne (carte et Mobile Money)">
      <p className="text-sm text-muted-foreground">{mode ? ONLINE_STATE[mode] : 'Chargement...'}</p>
      {mode === 'test' && (
        <div className="max-w-sm">
          <OnlinePayment price={formatPrice(access.price, access.currency)} cards={access.currency === 'USD'} test onPaid={() => {}} />
        </div>
      )}
    </Card>
  );
};

const AccountForm = ({ operator, saved, onSave }: {
  operator: string; saved?: PaymentAccount; onSave: (account: PaymentAccount) => void;
}) => {
  const [phone, setPhone] = useState(saved?.phone ?? '');
  const [holder, setHolder] = useState(saved?.holder ?? '');
  const [active, setActive] = useState(saved?.active ?? true);
  const id = `account-${operator.toLowerCase().replace(/\s/g, '-')}`;

  return (
    <form
      className="space-y-3 rounded-lg border border-border p-4"
      onSubmit={e => { e.preventDefault(); onSave({ operator, phone: phone.replace(/[\s.()-]/g, ''), holder: holder.trim(), active }); }}
    >
      <h3 className="font-semibold">{operator}</h3>
      <div>
        <Label htmlFor={`${id}-phone`}>Numéro</Label>
        <Input
          id={`${id}-phone`} type="tel" required pattern="\+?[0-9 .()\-]{9,20}" title="Entre 9 et 15 chiffres"
          value={phone} onChange={e => setPhone(e.target.value)} className="bg-secondary border-border"
        />
      </div>
      <div>
        <Label htmlFor={`${id}-holder`}>Nom du titulaire</Label>
        <Input id={`${id}-holder`} required minLength={2} maxLength={80} value={holder} onChange={e => setHolder(e.target.value)} className="bg-secondary border-border" />
      </div>
      <div className="flex items-center gap-2">
        <Switch id={`${id}-active`} checked={active} onCheckedChange={setActive} />
        <Label htmlFor={`${id}-active`}>Actif</Label>
      </div>
      <Button type="submit" size="sm" variant="outline" className="border-border">Enregistrer</Button>
    </form>
  );
};

const SettingsForm = ({ access, onSave }: {
  access: Access; onSave: (settings: Pick<Access, 'price' | 'days' | 'tools'>) => void;
}) => {
  const [price, setPrice] = useState(access.price);
  const [days, setDays] = useState(access.days);
  const [tools, setTools] = useState<PremiumTool[]>(access.tools);

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); onSave({ price, days, tools }); }}>
      <div className="grid grid-cols-2 gap-4 max-w-sm">
        <div>
          <Label htmlFor="billing-price">Prix ({access.currency})</Label>
          <NumberInput id="billing-price" required min={0.01} step="any" value={price} onValueChange={setPrice} className="bg-secondary border-border" />
        </div>
        <div>
          <Label htmlFor="billing-days">Durée (jours)</Label>
          <NumberInput id="billing-days" required min={1} max={3660} step={1} value={days} onValueChange={setDays} className="bg-secondary border-border" />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium mb-2">Outils réservés aux comptes Premium</legend>
        {(Object.keys(PREMIUM_TOOLS) as PremiumTool[]).map(tool => (
          <div key={tool} className="flex items-center gap-2">
            <Checkbox
              id={`premium-${tool}`}
              checked={tools.includes(tool)}
              onCheckedChange={checked => setTools(list => (checked ? [...list, tool] : list.filter(t => t !== tool)))}
            />
            <Label htmlFor={`premium-${tool}`}>{PREMIUM_TOOLS[tool]}</Label>
          </div>
        ))}
      </fieldset>
      <p className="text-xs text-muted-foreground">Un changement ne modifie ni les paiements déjà envoyés ni les accès en cours.</p>
      <Button type="submit" size="sm" variant="outline" className="border-border">Enregistrer</Button>
    </form>
  );
};

export default Settings;
