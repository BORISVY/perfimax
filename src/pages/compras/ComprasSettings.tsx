import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { usePermissions } from '@/hooks/usePermissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { logPurchaseAudit } from '@/lib/purchasing';

interface Category { id: string; name: string; active: boolean; }
interface PaymentTerm { id: string; name: string; days: number; active: boolean; }
interface Settings {
  id: string; weight_price: number; weight_quality: number; weight_punctuality: number;
  weight_delivery: number; weight_service: number; price_alert_percent: number;
  low_score_threshold: number; quotation_due_alert_days: number; approval_tiers: any[];
}

export default function ComprasSettings() {
  const { can } = usePermissions();
  const canEdit = can('compras', 'config', 'edit');

  const [categories, setCategories] = useState<Category[]>([]);
  const [terms, setTerms] = useState<PaymentTerm[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [catName, setCatName] = useState('');
  const [termName, setTermName] = useState('');
  const [termDays, setTermDays] = useState('30');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [editingTerm, setEditingTerm] = useState<PaymentTerm | null>(null);
  const [tiers, setTiers] = useState<{ max_value: string; label: string }[]>([]);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const [{ data: c }, { data: t }, { data: s }] = await Promise.all([
      supabase.from('purchase_categories').select('*').order('name'),
      supabase.from('payment_terms').select('*').order('days'),
      supabase.from('purchase_settings').select('*').limit(1).maybeSingle(),
    ]);
    setCategories((c as any) || []);
    setTerms((t as any) || []);
    if (s) {
      setSettings(s as any);
      const arr = Array.isArray((s as any).approval_tiers) ? (s as any).approval_tiers : [];
      setTiers(arr.map((x: any) => ({ max_value: String(x.max_value ?? ''), label: x.label || '' })));
    }
  };

  const saveCategory = async () => {
    if (!catName.trim()) { toast.error('Informe o nome da categoria'); return; }
    if (editingCat) {
      await supabase.from('purchase_categories').update({ name: catName.trim() }).eq('id', editingCat.id);
      toast.success('Categoria atualizada');
    } else {
      await supabase.from('purchase_categories').insert({ name: catName.trim(), active: true });
      toast.success('Categoria criada');
    }
    logPurchaseAudit({ entity: 'categoria', reference: catName.trim(), action: editingCat ? 'Editou' : 'Criou' });
    setCatName(''); setEditingCat(null); load();
  };

  const toggleCategory = async (c: Category) => {
    await supabase.from('purchase_categories').update({ active: !c.active }).eq('id', c.id);
    load();
  };

  const removeCategory = async (c: Category) => {
    const { error } = await supabase.from('purchase_categories').delete().eq('id', c.id);
    if (error) { toast.error('Categoria em uso — desative em vez de excluir'); return; }
    toast.success('Categoria excluída'); load();
  };

  const saveTerm = async () => {
    if (!termName.trim()) { toast.error('Informe o nome da condição'); return; }
    if (editingTerm) {
      await supabase.from('payment_terms').update({ name: termName.trim(), days: Number(termDays || 0) }).eq('id', editingTerm.id);
      toast.success('Condição atualizada');
    } else {
      await supabase.from('payment_terms').insert({ name: termName.trim(), days: Number(termDays || 0), active: true });
      toast.success('Condição criada');
    }
    logPurchaseAudit({ entity: 'condicao_pagamento', reference: termName.trim(), action: editingTerm ? 'Editou' : 'Criou' });
    setTermName(''); setTermDays('30'); setEditingTerm(null); load();
  };

  const removeTerm = async (t: PaymentTerm) => {
    const { error } = await supabase.from('payment_terms').delete().eq('id', t.id);
    if (error) { toast.error('Condição em uso por fornecedores'); return; }
    toast.success('Condição excluída'); load();
  };

  const saveSettings = async () => {
    if (!settings) return;
    const wTotal = Number(settings.weight_price) + Number(settings.weight_quality) +
      Number(settings.weight_punctuality) + Number(settings.weight_delivery) + Number(settings.weight_service);
    if (Math.round(wTotal) !== 100) { toast.error(`A soma dos pesos deve ser 100 (atual: ${wTotal})`); return; }
    const cleanTiers = tiers
      .filter(t => t.max_value !== '' && t.label.trim())
      .map(t => ({ max_value: Number(t.max_value), label: t.label.trim() }));
    const { error } = await supabase.from('purchase_settings').update({
      weight_price: Number(settings.weight_price), weight_quality: Number(settings.weight_quality),
      weight_punctuality: Number(settings.weight_punctuality), weight_delivery: Number(settings.weight_delivery),
      weight_service: Number(settings.weight_service), price_alert_percent: Number(settings.price_alert_percent),
      low_score_threshold: Number(settings.low_score_threshold),
      quotation_due_alert_days: Number(settings.quotation_due_alert_days),
      approval_tiers: cleanTiers,
    }).eq('id', settings.id);
    if (error) { toast.error('Erro ao salvar configurações'); return; }
    logPurchaseAudit({ entity: 'configuracao', action: 'Editou', details: 'Parâmetros do módulo de compras' });
    toast.success('Configurações salvas');
  };

  const num = (v: number, patch: (n: number) => void) => (
    <Input type="number" min="0" value={v} disabled={!canEdit} onChange={e => patch(Number(e.target.value || 0))} />
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Configurações de Compras</h1>
        <p className="text-muted-foreground">Categorias, condições de pagamento e parâmetros do módulo</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Categorias de compra</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input placeholder="Nova categoria" value={catName} disabled={!canEdit}
                onChange={e => setCatName(e.target.value)} />
              {editingCat
                ? <Button variant="outline" onClick={() => { setEditingCat(null); setCatName(''); }}>Cancelar</Button>
                : null}
              <Button onClick={saveCategory} disabled={!canEdit}>
                {editingCat ? 'Salvar' : <><Plus className="h-4 w-4 mr-1" /> Adicionar</>}
              </Button>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Ativa</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
              <TableBody>
                {categories.map(c => (
                  <TableRow key={c.id}>
                    <TableCell>{c.name}</TableCell>
                    <TableCell><Switch checked={c.active} disabled={!canEdit} onCheckedChange={() => toggleCategory(c)} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" disabled={!canEdit}
                          onClick={() => { setEditingCat(c); setCatName(c.name); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" disabled={!canEdit}
                          onClick={() => removeCategory(c)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {categories.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Nenhuma categoria</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Condições de pagamento</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input placeholder="Nome (ex.: 30 dias)" value={termName} disabled={!canEdit}
                onChange={e => setTermName(e.target.value)} />
              <Input type="number" className="w-28" placeholder="Dias" value={termDays} disabled={!canEdit}
                onChange={e => setTermDays(e.target.value)} />
              {editingTerm
                ? <Button variant="outline" onClick={() => { setEditingTerm(null); setTermName(''); }}>Cancelar</Button>
                : null}
              <Button onClick={saveTerm} disabled={!canEdit}>
                {editingTerm ? 'Salvar' : <><Plus className="h-4 w-4 mr-1" /> Adicionar</>}
              </Button>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead className="text-right">Dias</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
              <TableBody>
                {terms.map(t => (
                  <TableRow key={t.id}>
                    <TableCell>{t.name}</TableCell>
                    <TableCell className="text-right">{t.days}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" disabled={!canEdit}
                          onClick={() => { setEditingTerm(t); setTermName(t.name); setTermDays(String(t.days)); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" disabled={!canEdit}
                          onClick={() => removeTerm(t)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {terms.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Nenhuma condição</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Pesos da avaliação de fornecedores</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><Label>Preço (%)</Label>{num(settings.weight_price, n => setSettings(s => s && { ...s, weight_price: n }))}</div>
                <div className="space-y-1"><Label>Qualidade (%)</Label>{num(settings.weight_quality, n => setSettings(s => s && { ...s, weight_quality: n }))}</div>
                <div className="space-y-1"><Label>Pontualidade (%)</Label>{num(settings.weight_punctuality, n => setSettings(s => s && { ...s, weight_punctuality: n }))}</div>
                <div className="space-y-1"><Label>Prazo de entrega (%)</Label>{num(settings.weight_delivery, n => setSettings(s => s && { ...s, weight_delivery: n }))}</div>
                <div className="space-y-1"><Label>Atendimento (%)</Label>{num(settings.weight_service, n => setSettings(s => s && { ...s, weight_service: n }))}</div>
                <div className="space-y-1"><Label>Nota mínima recomendada</Label>{num(settings.low_score_threshold, n => setSettings(s => s && { ...s, low_score_threshold: n }))}</div>
              </div>
              <p className="text-xs text-muted-foreground">A soma dos pesos deve ser 100.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Alertas e aprovação</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><Label>Alerta de aumento de preço (%)</Label>{num(settings.price_alert_percent, n => setSettings(s => s && { ...s, price_alert_percent: n }))}</div>
                <div className="space-y-1"><Label>Alerta de cotação vencendo (dias)</Label>{num(settings.quotation_due_alert_days, n => setSettings(s => s && { ...s, quotation_due_alert_days: n }))}</div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Faixas de aprovação de pedido</Label>
                  {canEdit && <Button variant="outline" size="sm" onClick={() => setTiers(l => [...l, { max_value: '', label: '' }])}><Plus className="h-4 w-4 mr-1" /> Faixa</Button>}
                </div>
                <p className="text-xs text-muted-foreground">Pedidos acima do valor da faixa exigem a aprovação indicada. Use um valor alto (ex.: 999999999) na última faixa.</p>
                {tiers.map((t, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <Input type="number" placeholder="Até R$" value={t.max_value} disabled={!canEdit}
                      onChange={e => setTiers(l => l.map((x, k) => k === i ? { ...x, max_value: e.target.value } : x))} />
                    <Input placeholder="Quem aprova (ex.: Gerente)" value={t.label} disabled={!canEdit}
                      onChange={e => setTiers(l => l.map((x, k) => k === i ? { ...x, label: e.target.value } : x))} />
                    {canEdit && <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setTiers(l => l.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button onClick={saveSettings} disabled={!canEdit}>Salvar configurações</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
