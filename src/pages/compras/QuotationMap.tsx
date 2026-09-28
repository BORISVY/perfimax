import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Trophy } from 'lucide-react';
import { fmtBRL, fmtNum, fmtDateBR, supplierName, supplierTotals, qsStatusInfo } from '@/lib/purchasing';
import { cn } from '@/lib/utils';

export default function QuotationMap() {
  const [params, setParams] = useSearchParams();
  const [quotations, setQuotations] = useState<any[]>([]);
  const [selected, setSelected] = useState(params.get('cotacao') || '');
  const [items, setItems] = useState<any[]>([]);
  const [sups, setSups] = useState<any[]>([]);
  const [resps, setResps] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  useEffect(() => {
    supabase.from('quotations').select('id, quotation_number, title').order('created_at', { ascending: false })
      .then(({ data }) => setQuotations(data || []));
    supabase.from('suppliers').select('id, trade_name, legal_name').then(({ data }) => setSuppliers(data || []));
  }, []);

  useEffect(() => {
    if (!selected) return;
    setParams({ cotacao: selected }, { replace: true });
    (async () => {
      const [{ data: it }, { data: qs }] = await Promise.all([
        supabase.from('quotation_items').select('*').eq('quotation_id', selected).order('position'),
        supabase.from('quotation_suppliers').select('*').eq('quotation_id', selected),
      ]);
      setItems(it || []); setSups(qs || []);
      const ids = (qs || []).map((s: any) => s.id);
      if (ids.length) {
        const { data: r } = await supabase.from('quotation_responses').select('*').in('quotation_supplier_id', ids);
        setResps(r || []);
      } else setResps([]);
    })();
  }, [selected]);

  const answered = sups.filter(s => s.status === 'respondeu');
  const priceOf = (qsId: string, itemId: string) => {
    const r = resps.find(x => x.quotation_supplier_id === qsId && x.quotation_item_id === itemId);
    return r && r.available && Number(r.unit_price) > 0 ? Number(r.unit_price) : null;
  };
  const nameOf = (qs: any) => supplierName(suppliers.find(s => s.id === qs.supplier_id));

  const totals = useMemo(() => answered.map(qs => {
    const map: Record<string, any> = {};
    resps.filter(r => r.quotation_supplier_id === qs.id).forEach(r => { map[r.quotation_item_id] = r; });
    const missing = items.filter(i => priceOf(qs.id, i.id) == null).length;
    return { qs, t: supplierTotals(items, map, qs), missing };
  }), [answered, resps, items]);

  const complete = totals.filter(t => t.missing === 0);
  const bestTotal = complete.length ? complete.reduce((a, b) => (a.t.total <= b.t.total ? a : b)) : null;
  const fastest = totals.length ? totals.reduce((a, b) => ((a.qs.delivery_days || 999) <= (b.qs.delivery_days || 999) ? a : b)) : null;

  // melhor combinação comprando cada item do mais barato
  const bestMix = items.reduce((s, i) => {
    const prices = answered.map(qs => priceOf(qs.id, i.id)).filter((p): p is number => p != null);
    return s + (prices.length ? Math.min(...prices) * Number(i.quantity) : 0);
  }, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Mapa de Cotações</h1>
          <p className="text-muted-foreground">Compare as propostas lado a lado — a decisão final é sua</p>
        </div>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="sm:w-80"><SelectValue placeholder="Selecione uma cotação" /></SelectTrigger>
          <SelectContent>
            {quotations.map(q => <SelectItem key={q.id} value={q.id}>{q.quotation_number}{q.title ? ` — ${q.title}` : ''}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {!selected ? <p className="text-center text-muted-foreground py-12">Selecione uma cotação para ver o comparativo.</p>
        : answered.length === 0 ? <p className="text-center text-muted-foreground py-12">Nenhum fornecedor respondeu ainda. Lance as propostas na tela de Cotações.</p> : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Menor total (proposta completa)</p>
              <p className="text-xl font-bold">{bestTotal ? fmtBRL(bestTotal.t.total) : '—'}</p>
              <p className="text-sm text-muted-foreground">{bestTotal ? nameOf(bestTotal.qs) : 'Nenhuma proposta cobre todos os itens'}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Menor prazo de entrega</p>
              <p className="text-xl font-bold">{fastest?.qs.delivery_days ? `${fastest.qs.delivery_days} dias` : '—'}</p>
              <p className="text-sm text-muted-foreground">{fastest ? nameOf(fastest.qs) : ''}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Melhor preço item a item (só produtos)</p>
              <p className="text-xl font-bold">{fmtBRL(bestMix)}</p>
              <p className="text-sm text-muted-foreground">Dividindo a compra entre fornecedores</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Comparativo por item (preço unitário)</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qtd</TableHead>
                    {answered.map(qs => <TableHead key={qs.id} className="text-right">{nameOf(qs)}</TableHead>)}
                    <TableHead className="text-right">Menor</TableHead>
                    <TableHead className="text-right">Maior</TableHead>
                    <TableHead className="text-right">Média</TableHead>
                    <TableHead className="text-right">Dif. %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(i => {
                    const prices = answered.map(qs => priceOf(qs.id, i.id));
                    const valid = prices.filter((p): p is number => p != null);
                    const min = valid.length ? Math.min(...valid) : null;
                    const max = valid.length ? Math.max(...valid) : null;
                    const avg = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
                    return (
                      <TableRow key={i.id}>
                        <TableCell className="text-sm">{i.description}</TableCell>
                        <TableCell className="text-right text-sm">{fmtNum(i.quantity)} {i.unit}</TableCell>
                        {prices.map((p, k) => (
                          <TableCell key={k} className={cn('text-right text-sm', p != null && p === min && 'bg-status-recebida/15 font-semibold text-status-recebida')}>
                            {p == null ? <span className="text-muted-foreground">—</span> : <>{p === min && <Trophy className="inline h-3 w-3 mr-1" />}{fmtBRL(p)}</>}
                          </TableCell>
                        ))}
                        <TableCell className="text-right text-sm">{min != null ? fmtBRL(min) : '—'}</TableCell>
                        <TableCell className="text-right text-sm">{max != null ? fmtBRL(max) : '—'}</TableCell>
                        <TableCell className="text-right text-sm">{avg != null ? fmtBRL(avg) : '—'}</TableCell>
                        <TableCell className="text-right text-sm">{min && max ? `${fmtNum(((max - min) / min) * 100, 1)}%` : '—'}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Custo total por fornecedor</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="text-right">Produtos</TableHead>
                    <TableHead className="text-right">Frete</TableHead>
                    <TableHead className="text-right">Impostos/outras</TableHead>
                    <TableHead className="text-right">Desconto</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Prazo</TableHead>
                    <TableHead>Condição</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead>Observação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {totals.slice().sort((a, b) => a.t.total - b.t.total).map(({ qs, t, missing }) => (
                    <TableRow key={qs.id} className={cn(bestTotal?.qs.id === qs.id && 'bg-status-recebida/10')}>
                      <TableCell className="font-medium">{nameOf(qs)} {bestTotal?.qs.id === qs.id && <Badge variant="secondary" className={qsStatusInfo('respondeu').className}>Menor total</Badge>}</TableCell>
                      <TableCell className="text-right">{fmtBRL(t.products)}</TableCell>
                      <TableCell className="text-right">{fmtBRL(t.freight)}</TableCell>
                      <TableCell className="text-right">{fmtBRL(t.taxes + t.other)}</TableCell>
                      <TableCell className="text-right">-{fmtBRL(t.discount)}</TableCell>
                      <TableCell className="text-right font-bold">{fmtBRL(t.total)}</TableCell>
                      <TableCell className="text-right">{qs.delivery_days ? `${qs.delivery_days}d` : '—'}</TableCell>
                      <TableCell className="text-sm">{qs.payment_condition || '—'}</TableCell>
                      <TableCell className="text-sm">{fmtDateBR(qs.validity_date)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{missing > 0 ? `Não cotou ${missing} item(ns)` : ''}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {bestTotal && fastest && bestTotal.qs.id !== fastest.qs.id && (
                <p className="text-sm text-muted-foreground mt-3">
                  Atenção: o menor preço ({nameOf(bestTotal.qs)}) não é o menor prazo ({nameOf(fastest.qs)}). Avalie a urgência antes de decidir.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
