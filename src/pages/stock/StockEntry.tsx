import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Trash2, Package, Save } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import ProductPicker, { type PickedProduct } from '@/components/stock/ProductPicker';
import { DOC_TYPES_IN, fetchLocations, fmtDate, docTypeLabel, type StockLocation } from '@/lib/stockApi';
import { usePermissions } from '@/hooks/usePermissions';

interface EntryPkg { count: number; bars: number; notes: string }
interface EntryItem { product: Partial<PickedProduct>; location_id: string; notes: string; packages: EntryPkg[] }

const emptyItem = (): EntryItem => ({ product: {}, location_id: '', notes: '', packages: [{ count: 1, bars: 0, notes: '' }] });

export default function StockEntry() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'entrada', 'edit');
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const [doc, setDoc] = useState({
    doc_type: 'nota_fiscal', doc_number: '', doc_series: '', doc_date: '',
    movement_date: new Date().toISOString().slice(0, 10), party: '', responsible: '', notes: '',
  });
  const [items, setItems] = useState<EntryItem[]>([emptyItem()]);

  const loadDocs = async () => {
    const { data } = await supabase.from('stock_documents').select('*').eq('kind', 'entrada')
      .order('created_at', { ascending: false }).limit(30);
    setDocs((data as any) || []);
  };
  useEffect(() => { fetchLocations().then(setLocations); loadDocs(); }, []);

  const setItem = (i: number, patch: Partial<EntryItem>) =>
    setItems(list => list.map((it, idx) => idx === i ? { ...it, ...patch } : it));

  const groupPkgs = (p: EntryPkg) => Math.max(0, Math.floor(Number(p.count) || 0));
  const groupBars = (p: EntryPkg) => groupPkgs(p) * (Number(p.bars) || 0);
  const itemTotal = (it: EntryItem) => it.packages.reduce((s, p) => s + groupBars(p), 0);
  const itemPkgs = (it: EntryItem) => it.packages.reduce((s, p) => s + (Number(p.bars) > 0 ? groupPkgs(p) : 0), 0);
  const grandTotal = items.reduce((s, it) => s + itemTotal(it), 0);
  const totalPkgs = items.reduce((s, it) => s + itemPkgs(it), 0);

  const reset = () => {
    setDoc({ doc_type: 'nota_fiscal', doc_number: '', doc_series: '', doc_date: '', movement_date: new Date().toISOString().slice(0, 10), party: '', responsible: '', notes: '' });
    setItems([emptyItem()]);
  };

  const submit = async () => {
    const valid = items.filter(it => it.product.item_name && it.product.size_meters != null && it.product.color && itemTotal(it) > 0);
    if (valid.length === 0) { toast.error('Adicione ao menos um item com pacotes.'); return; }
    setSaving(true);
    const payload = valid.map(it => ({
      catalog_item_id: it.product.catalog_item_id || null,
      item_name: it.product.item_name, size_meters: it.product.size_meters, color: it.product.color,
      location_id: it.location_id || null, notes: it.notes,
      packages: it.packages
        .filter(p => groupPkgs(p) > 0 && Number(p.bars) > 0)
        .flatMap(p => Array.from({ length: groupPkgs(p) }, () => ({ qty: Number(p.bars), notes: p.notes }))),
    }));
    const { error } = await supabase.rpc('sp_confirm_entry', { _doc: doc as any, _items: payload as any });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Entrada confirmada: ${grandTotal} barras em ${totalPkgs} pacote(s).`);
    reset(); loadDocs();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Entrada de Estoque</h1>
        <p className="text-muted-foreground">Documento de entrada com múltiplos itens e pacotes</p>
      </div>

      {!canEdit && <Card><CardContent className="p-4 text-muted-foreground">Você não tem permissão para lançar entradas.</CardContent></Card>}

      {canEdit && <>
        <Card>
          <CardHeader><CardTitle className="text-lg">Documento</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="space-y-1"><Label>Tipo</Label>
              <Select value={doc.doc_type} onValueChange={v => setDoc({ ...doc, doc_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES_IN.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Número</Label><Input value={doc.doc_number} onChange={e => setDoc({ ...doc, doc_number: e.target.value })} /></div>
            <div className="space-y-1"><Label>Série</Label><Input value={doc.doc_series} onChange={e => setDoc({ ...doc, doc_series: e.target.value })} /></div>
            <div className="space-y-1"><Label>Data do documento</Label><Input type="date" value={doc.doc_date} onChange={e => setDoc({ ...doc, doc_date: e.target.value })} /></div>
            <div className="space-y-1"><Label>Data da entrada</Label><Input type="date" value={doc.movement_date} onChange={e => setDoc({ ...doc, movement_date: e.target.value })} /></div>
            <div className="space-y-1"><Label>Fornecedor</Label><Input value={doc.party} onChange={e => setDoc({ ...doc, party: e.target.value })} /></div>
            <div className="space-y-1"><Label>Responsável</Label><Input value={doc.responsible} onChange={e => setDoc({ ...doc, responsible: e.target.value })} /></div>
            <div className="space-y-1 md:col-span-4"><Label>Observação</Label><Textarea rows={2} value={doc.notes} onChange={e => setDoc({ ...doc, notes: e.target.value })} /></div>
          </CardContent>
        </Card>

        {items.map((it, i) => (
          <Card key={i}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Item {i + 1}{it.product.item_name ? ` — ${it.product.item_name}` : ''}</CardTitle>
              {items.length > 1 && (
                <Button variant="ghost" size="icon" onClick={() => setItems(l => l.filter((_, x) => x !== i))}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <ProductPicker value={it.product} onChange={p => setItem(i, { product: p })} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1"><Label>Localização</Label>
                  <Select value={it.location_id || '__none'} onValueChange={v => setItem(i, { location_id: v === '__none' ? '' : v })}>
                    <SelectTrigger><SelectValue placeholder="Sem localização" /></SelectTrigger>
                    <SelectContent><SelectItem value="__none">Sem localização</SelectItem>
                      {locations.filter(l => l.active).map(l => <SelectItem key={l.id} value={l.id}>{l.code}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Observação do item</Label><Input value={it.notes} onChange={e => setItem(i, { notes: e.target.value })} /></div>
              </div>

              <div className="space-y-2">
                <Label>Pacotes (quantidade × barras)</Label>
                {it.packages.map((p, j) => (
                  <div key={j} className="flex flex-wrap gap-2 items-center">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground w-16"><Package className="h-4 w-4" />#{j + 1}</div>
                    <Input type="number" min={0} className="w-24" placeholder="Qtd pct" value={p.count || ''}
                      onChange={e => setItem(i, { packages: it.packages.map((x, y) => y === j ? { ...x, count: Number(e.target.value) } : x) })} />
                    <span className="text-muted-foreground">×</span>
                    <Input type="number" min={0} className="w-28" placeholder="Barras/pct" value={p.bars || ''}
                      onChange={e => setItem(i, { packages: it.packages.map((x, y) => y === j ? { ...x, bars: Number(e.target.value) } : x) })} />
                    <span className="text-sm font-medium w-24">= {groupBars(p)} barras</span>
                    <Input placeholder="Observação" className="flex-1 min-w-[140px]" value={p.notes}
                      onChange={e => setItem(i, { packages: it.packages.map((x, y) => y === j ? { ...x, notes: e.target.value } : x) })} />
                    <Button variant="ghost" size="icon" disabled={it.packages.length === 1}
                      onClick={() => setItem(i, { packages: it.packages.filter((_, y) => y !== j) })}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
                <div className="flex items-center justify-between">
                  <Button variant="outline" size="sm" onClick={() => setItem(i, { packages: [...it.packages, { count: 1, bars: 0, notes: '' }] })}>
                    <Plus className="h-4 w-4 mr-1" />Nova linha de pacotes
                  </Button>
                  <div className="text-sm font-semibold">Total do item: {itemPkgs(it)} pacote(s) · {itemTotal(it)} barras</div>
                </div>
              </div>

              </div>
            </CardContent>
          </Card>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={() => setItems(l => [...l, emptyItem()])}><Plus className="h-4 w-4 mr-1" />Adicionar item</Button>
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="font-semibold">{grandTotal}</span> barras · <span className="font-semibold">{totalPkgs}</span> pacotes
            </div>
            <Button onClick={submit} disabled={saving}><Save className="h-4 w-4 mr-1" />Confirmar entrada</Button>
          </div>
        </div>
      </>}

      <Card>
        <CardHeader><CardTitle className="text-lg">Últimas entradas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Documento</TableHead>
              <TableHead>Fornecedor</TableHead><TableHead>Usuário</TableHead></TableRow></TableHeader>
            <TableBody>
              {docs.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Nenhuma entrada registrada.</TableCell></TableRow>}
              {docs.map(d => (
                <TableRow key={d.id}>
                  <TableCell>{fmtDate(d.movement_date)}</TableCell>
                  <TableCell>{docTypeLabel(d.doc_type)}</TableCell>
                  <TableCell>{[d.doc_number, d.doc_series].filter(Boolean).join(' / ') || '—'}</TableCell>
                  <TableCell>{d.party || '—'}</TableCell>
                  <TableCell className="text-xs">{d.user_name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
