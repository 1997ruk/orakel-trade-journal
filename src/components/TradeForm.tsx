import { useEffect, useState } from 'react';
import { Trade, Direction, Resultat, Emotion, SETUPS, ACTIFS, EMOTIONS } from '@/types/trade';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import NumberInput from '@/components/NumberInput';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { formatR, plannedR, signedR, todayISO } from '@/utils/trades';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { compressImage } from '@/utils/compressImage';
import { ImagePlus, X, Plus } from 'lucide-react';

interface TradeFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (trade: Omit<Trade, 'id'>) => void;
  initialData?: Trade;
  /** What a new trade starts with. */
  draft?: Partial<Trade>;
}

const defaultForm = {
  date: null as string | null, // not chosen: today, even if the app has been open since yesterday
  heure: '',
  actif: 'EURUSD',
  setup: 'OB',
  direction: 'Buy' as Direction,
  prixEntree: 0,
  stopLoss: 0,
  takeProfit: 0,
  risquePourcentage: 1,
  taillePosition: 0.01,
  resultat: 'Gain' as Resultat,
  rMultiple: 0,
  tradeRespecte: true,
  emotion: 'Discipline' as Emotion,
  noteAvant: '',
  noteApres: '',
  imageUrl: null as string | null,
  tags: [] as string[],
};

const TradeForm = ({ open, onOpenChange, onSubmit, initialData, draft }: TradeFormProps) => {
  const [form, setForm] = useState<typeof defaultForm>(
    initialData ? { ...defaultForm, ...initialData, heure: initialData.heure ?? '', tags: initialData.tags || [] } : { ...defaultForm, ...draft, heure: '' },
  );
  const date = form.date ?? todayISO();

  // R follows the prices until it is typed. A saved trade keeps its own.
  const [rTyped, setRTyped] = useState(!!initialData);
  const calculatedR = plannedR(form);
  const rMultiple = rTyped ? form.rMultiple : calculatedR ?? 0;
  const otherR = rTyped && calculatedR !== null && calculatedR !== signedR(form) ? calculatedR : null;
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const { user } = useAuth();
  const { toast } = useToast();

  // Screenshots are private: showing a saved one takes a temporary link
  const savedImage = initialData?.imageUrl;
  useEffect(() => {
    if (!savedImage) return;
    let active = true;
    supabase.storage.from('trade-screenshots').createSignedUrl(savedImage, 60 * 60).then(({ data }) => {
      if (active && data) setPreviewUrl(prev => prev ?? data.signedUrl);
    });
    return () => { active = false; };
  }, [savedImage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ ...form, date, rMultiple, heure: form.heure || null });
    setForm({ ...defaultForm });
    setRTyped(false);
    setPreviewUrl(null);
    onOpenChange(false);
  };

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const image = await compressImage(file);
      const path = `${user.id}/${Date.now()}.${image.type.split('/')[1]}`;
      const { error } = await supabase.storage.from('trade-screenshots').upload(path, image, { contentType: image.type });
      if (error) throw error;
      update('imageUrl', path);
      setPreviewUrl(URL.createObjectURL(image));
    } catch (err) {
      console.error('Screenshot not added', err);
      toast({ title: "La capture n'a pas pu être ajoutée", description: 'Vérifiez votre connexion et choisissez une image (JPEG, PNG ou WebP).', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    update('imageUrl', null);
    setPreviewUrl(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-gold text-xl">
            {initialData ? 'Modifier le trade' : 'Nouveau Trade'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="trade-date">Date</Label>
              <Input id="trade-date" type="date" required value={date} onChange={e => update('date', e.target.value)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-time">Heure (facultatif)</Label>
              <Input id="trade-time" type="time" value={form.heure} onChange={e => update('heure', e.target.value)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-asset">Actif</Label>
              <Select value={form.actif} onValueChange={v => update('actif', v)}>
                <SelectTrigger id="trade-asset" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ACTIFS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="trade-setup">Setup</Label>
              <Select value={form.setup} onValueChange={v => update('setup', v)}>
                <SelectTrigger id="trade-setup" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SETUPS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="trade-direction">Direction</Label>
              <Select value={form.direction} onValueChange={v => update('direction', v as Direction)}>
                <SelectTrigger id="trade-direction" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Buy">Buy</SelectItem>
                  <SelectItem value="Sell">Sell</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="trade-entry">Prix d'entrée</Label>
              <NumberInput id="trade-entry" step="any" value={form.prixEntree} onValueChange={v => update('prixEntree', v)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-stop">Stop Loss</Label>
              <NumberInput id="trade-stop" step="any" value={form.stopLoss} onValueChange={v => update('stopLoss', v)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-target">Take Profit</Label>
              <NumberInput id="trade-target" step="any" value={form.takeProfit} onValueChange={v => update('takeProfit', v)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-risk">Risque (%)</Label>
              <NumberInput id="trade-risk" step="0.01" value={form.risquePourcentage} onValueChange={v => update('risquePourcentage', v)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-size">Taille position</Label>
              <NumberInput id="trade-size" step="0.001" value={form.taillePosition} onValueChange={v => update('taillePosition', v)} className="bg-secondary border-border" />
            </div>
            <div>
              <Label htmlFor="trade-r">R Multiple</Label>
              <NumberInput id="trade-r" step="any" value={rMultiple} onValueChange={v => { setRTyped(true); update('rMultiple', v); }} className="bg-secondary border-border" />
              {!rTyped && calculatedR !== null && (
                <p className="mt-1 text-xs text-muted-foreground">Calculé d'après vos prix</p>
              )}
              {otherR !== null && (
                <button type="button" onClick={() => setRTyped(false)} className="mt-1 text-xs text-gold hover:underline">
                  Utiliser le calcul : {formatR(otherR, 2)}
                </button>
              )}
            </div>
            <div>
              <Label htmlFor="trade-result">Résultat</Label>
              <Select value={form.resultat} onValueChange={v => update('resultat', v as Resultat)}>
                <SelectTrigger id="trade-result" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Gain">Gain</SelectItem>
                  <SelectItem value="Perte">Perte</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="trade-emotion">Émotion</Label>
              <Select value={form.emotion} onValueChange={v => update('emotion', v as Emotion)}>
                <SelectTrigger id="trade-emotion" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EMOTIONS.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch id="trade-plan" checked={form.tradeRespecte} onCheckedChange={v => update('tradeRespecte', v)} />
            <Label htmlFor="trade-plan">Trade respecté (plan suivi)</Label>
          </div>

          {/* Image upload */}
          <div>
            <p className="text-sm font-medium leading-none">Capture d'écran</p>
            <div className="mt-1">
              {form.imageUrl ? (
                <div className="relative inline-block">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Capture d'écran du trade" className="max-h-32 rounded-lg border border-border" />
                  ) : (
                    <p className="p-3 rounded-lg border border-border text-sm text-muted-foreground">Capture enregistrée (aperçu indisponible)</p>
                  )}
                  <button type="button" aria-label="Retirer la capture" onClick={removeImage} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-dashed border-border hover:border-gold focus-within:border-gold focus-within:ring-2 focus-within:ring-ring transition-colors">
                  <ImagePlus className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {uploading ? 'Envoi en cours...' : 'Ajouter une capture'}
                  </span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" disabled={uploading} />
                </label>
              )}
            </div>
          </div>

          {/* Tags */}
          <div>
            <Label htmlFor="trade-tag">Tags personnalisés</Label>
            <div className="flex flex-wrap gap-1.5 mt-1 mb-2">
              {form.tags.map((tag, i) => (
                <Badge key={i} variant="secondary" className="gap-1 text-xs">
                  {tag}
                  <button type="button" aria-label={`Retirer le tag ${tag}`} onClick={() => update('tags', form.tags.filter((_, j) => j !== i))} className="hover:text-destructive">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                id="trade-tag"
                maxLength={40}
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && tagInput.trim()) {
                    e.preventDefault();
                    if (!form.tags.includes(tagInput.trim())) {
                      update('tags', [...form.tags, tagInput.trim()]);
                    }
                    setTagInput('');
                  }
                }}
                placeholder="Ex: london session, trend..."
                className="bg-secondary border-border flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Ajouter le tag"
                onClick={() => {
                  if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
                    update('tags', [...form.tags, tagInput.trim()]);
                    setTagInput('');
                  }
                }}
                className="border-border"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="trade-note-before">Note avant trade</Label>
            <Textarea id="trade-note-before" maxLength={5000} value={form.noteAvant} onChange={e => update('noteAvant', e.target.value)} placeholder="Analyse, raison d'entrée..." className="bg-secondary border-border" />
          </div>
          <div>
            <Label htmlFor="trade-note-after">Note après trade</Label>
            <Textarea id="trade-note-after" maxLength={5000} value={form.noteApres} onChange={e => update('noteApres', e.target.value)} placeholder="Leçons apprises, ce qui a bien/mal fonctionné..." className="bg-secondary border-border" />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="submit" className="flex-1 gradient-gold text-primary-foreground font-semibold">
              {initialData ? 'Modifier' : 'Ajouter le trade'}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="border-border">
              Annuler
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TradeForm;
