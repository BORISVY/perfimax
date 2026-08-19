import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, Trash2, Save } from 'lucide-react';
import ProductPicker, { type PickedProduct } from '@/components/stock/ProductPicker';
import { DOC_TYPES_OUT, fetchProductsWithBalance, fmtDate, docTypeLabel, type ProductRow, type StockPackage } from '@/lib/stockApi';
import { usePermissions } from '@/hooks/usePermissions';

interface ExitItem { product: Partial<PickedProduct>; quantity: number; notes: string; picks: Record<string, number>; manual: boolean }
const emptyItem = (): ExitItem => ({ product: {}, quantity: 0, notes: '', picks: {}, manual: false });

export default function StockExit() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'saida', 'edit');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [packages, setPackages] = useState<StockPackage[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [doc, setDoc] = useState({
    doc_type: 'nota_fiscal', doc_number: '', doc_series: '', doc_date: '',
    movement_date: new Date().toISOString().slice(0, 10), party: '', responsible: '', notes: '',
  });
  const [items, setItems] = useState<ExitItem[]>([emptyItem()]);

  const load = async () => {
    const { products, packages } = await fetchProductsWithBalance();
    setProducts(products); setPackages(packages);
    const { data } = await supabase.from('stock_documents').select('*').eq('kind', 'saida')
      .order('created_at', { ascending: false }).limit(30);
    setDocs((data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const findProduct = (it: ExitItem) => products.find(p =>
    p.item_name === it.product.item_name && Number(p.size_meters) === Number(it.product.size_meters) && p.color === it.product.color);

  const setItem = (i: number, patch: Partial<ExitItem>) =>
    setItems(list => list.map((it, idx) => idx === i ? { ...it, ...patch } : it));

  const fifoSuggestion = (prodId: string, qty: number) => {
    const list = packages.filter(p => p.product_id === prodId && p.current_qty > 0)
      .sort((a, b) => a.entry_date.localeCompare(b.entry_date));
    const picks: Record<string, number> = {};
    let rem = qty;
    for (const p of list) {
      if (rem <= 0) break;
      const take = Math.min(rem, p.current_qty);
      picks[p.id] = take; rem -= take;
    }
    return picks;
  };

  const totalPicked = (it: ExitItem) => Object.values(it.picks).reduce((s, v) => s + (Number(v) || 0), 0);
  const grandTotal = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);

  const problems = useMemo(() => {
    const errs: string[] = [];
    items.forEach((it, i) => {
      if (!it.product.item_name || it.product.size_meters == null || !it.product.color) return;
      const p = findProduct(it);
      const bal = p?.balance || 0;
      if (Number(it.quantity) <= 0) errs.push(`Item ${i + 1}: informe a quantidade.`);
      else if (Number(it.quantity) > bal) errs.push(`Item ${i + 1}: estoque insuficiente (disponível ${bal}).`);
      if (it.manual && totalPicked(it) !== Number(it.quantity)) errs.push(`Item ${i + 1}: os pacotes selecionados somam ${totalPicked(it)} de ${it.quantity}.`);
    });
    return errs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, products]);

  const submit = async () => {
    const valid = items.filter(it => it.product.item_name && it.product.size_meters != null && it.product.color && Number(it.quantity) > 0);
    if (valid.length === 0) { toast.error('Adicione ao menos um item.'); return; }
    if (problems.length > 0) { toast.error(problems[0]); return; }
    setSaving(true);
    const payload = valid.map(it => ({
      catalog_item_id: it.product.catalog_item_id || null,
      item_name: it.product.item_name, size_meters: it.product.size_meters, color: it.product.color,
      quantity: Number(it.quantity), notes: it.notes,
      packages: it.manual ? Object.entries(it.picks).filter(([, q]) => Number(q) > 0).map(([package_id, qty]) => ({ package_id, qty: Number(qty) })) : [],
    }));
    const { error } = await supabase.rpc('sp_confirm_exit', { _doc: doc as any, _items: payload as any });
    setSaving(false); setConfirmOpen(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Saída confirmada: ${grandTotal} barras.`);
    setDoc({ doc_type: 'nota_fiscal', doc_number: '', doc_series: '', doc_date: '', movement_date: new Date().toISOString().slice(0, 10), party: '', responsible: '', notes: '' });
    setItems([emptyItem()]);
    load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Saída de Estoque</h1>
        <p className="text-muted-foreground">Baixa com sugestão automática de pacotes (FIFO)</p>
      </div>

      {!canEdit && <Card><CardContent className="p-4 text-muted-foreground">Você não tem permissão para lançar saídas.</CardContent></Card>}

      {canEdit && <>
        <Card>
          <CardHeader><CardTitle className="text-lg">Documento</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="space-y-1"><Label>Tipo</Label>
              <Select value={doc.doc_type} onValueChange={v => setDoc({ ...doc, doc_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES_OUT.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Número</Label><Input value={doc.doc_number} onChange={e => setDoc({ ...doc, doc_number: e.target.value })} /></div>
            <div className="space-y-1"><Label>Série</Label><Input value={doc.doc_series} onChange={e => setDoc({ ...doc, doc_series: e.target.value })} /></div>
            <div className="space-y-1"><Label>Data da saída</Label><Input type="date" value={doc.movement_date} onChange={e => setDoc({ ...doc, movement_date: e.target.value })} /></div>
            <div className="space-y-1"><Label>Cliente / Destino</Label><Input value={doc.party} onChange={e => setDoc({ ...doc, party: e.target.value })} /></div>
            <div className="space-y-1"><Label>Responsável</Label><Input value={doc.responsible} onChange={e => setDoc({ ...doc, responsible: e.target.value })} /></div>
            <div className="space-y-1 md:col-span-4"><Label>Observação</Label><Textarea rows={2} value={doc.notes} onChange={e => setDoc({ ...doc, notes: e.target.value })} /></div>
          </CardContent>
        </Card>

        {items.map((it, i) => {
          const prod = findProduct(it);
          const avail = prod?.balance || 0;
          const prodPkgs = prod ? packages.filter(p => p.product_id === prod.id && p.current_qty > 0).sort((a, b) => a.entry_date.localeCompare(b.entry_date)) : [];
          return (
            <Card key={i}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Item {i + 1}{it.product.item_name ? ` — ${it.product.item_name}` : ''}</CardTitle>
                {items.length > 1 && <Button variant="ghost" size="icon" onClick={() => setItems(l => l.filter((_, x) => x !== i))}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
              </CardHeader>
              <CardContent className="space-y-3">
                <ProductPicker value={it.product} onChange={p => setItem(i, { product: p, picks: {}, manual: false })} />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label>Quantidade (barras)</Label>
                    <Input type="number" min={0} value={it.quantity || ''} onChange={e => {
                      const q = Number(e.target.value);
                      setItem(i, { quantity: q, picks: prod && !it.manual ? fifoSuggestion(prod.id, q) : it.picks });
                    }} />
                  </div>
                  <div className="space-y-1"><Label>Disponível</Label>
                    <div className={`h-10 flex items-center px-3 rounded-md border text-sm font-semibold ${Number(it.quantity) > avail ? 'text-destructive' : ''}`}>{avail} barras</div>
                  </div>
                  <div className="space-y-1"><Label>Observação</Label><Input value={it.notes} onChange={e => setItem(i, { notes: e.target.value })} /></div>
                </div>

                {prod && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Pacotes {it.manual ? '(seleção manual)' : '(sugestão FIFO)'}</Label>
                      <Button variant="outline" size="sm" onClick={() => setItem(i, { manual: !it.manual, picks: it.manual ? fifoSuggestion(prod.id, Number(it.quantity)) : it.picks })}>
                        {it.manual ? 'Usar FIFO' : 'Editar pacotes'}
                      </Button>
                    </div>
                    <Table>
                      <TableHeader><TableRow><TableHead>Pacote</TableHead><TableHead>Entrada</TableHead>
                        <TableHead className="text-right">Disponível</TableHead><TableHead className="text-right">Retirar</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {prodPkgs.map(p => (
                          <TableRow key={p.id}>
                            <TableCell className="font-mono text-xs">{p.package_code}</TableCell>
                            <TableCell className="text-xs">{fmtDate(p.entry_date)}</TableCell>
                            <TableCell className="text-right">{p.current_qty}</TableCell>
                            <TableCell className="text-right">
                              {it.manual ? (
                                <Input type="number" min={0} max={p.current_qty} className="w-24 ml-auto"
                                  value={it.picks[p.id] || ''}
                                  onChange={e => setItem(i, { picks: { ...it.picks, [p.id]: Math.min(Number(e.target.value), p.current_qty) } })} />
                              ) : (it.picks[p.id] || 0)}
                            </TableCell>
                          </TableRow>
                        ))}
                        {prodPkgs.length === 0 && <TableRow><TableCell colSpan={4} className="text-center py-4 text-muted-foreground">Sem pacotes disponíveis.</TableCell></TableRow>}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        {problems.length > 0 && (
          <Card className="border-destructive"><CardContent className="p-4 space-y-1">
            {problems.map((p, i) => <div key={i} className="text-sm text-destructive">{p}</div>)}
          </CardContent></Card>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={() => setItems(l => [...l, emptyItem()])}><Plus className="h-4 w-4 mr-1" />Adicionar item</Button>
          <div className="flex items-center gap-4">
            <div className="text-sm"><span className="font-semibold">{grandTotal}</span> barras</div>
            <Button onClick={() => setConfirmOpen(true)} disabled={saving || problems.length > 0}><Save className="h-4 w-4 mr-1" />Confirmar saída</Button>
          </div>
        </div>
      </>}

      <Card>
        <CardHeader><CardTitle className="text-lg">Últimas saídas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Documento</TableHead>
              <TableHead>Cliente / Destino</TableHead><TableHead>Usuário</TableHead></TableRow></TableHeader>
            <TableBody>
              {docs.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Nenhuma saída registrada.</TableCell></TableRow>}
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

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar saída de estoque?</AlertDialogTitle>
            <AlertDialogDescription>
              Serão baixadas {grandTotal} barras. A movimentação ficará registrada e só poderá ser corrigida por cancelamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
