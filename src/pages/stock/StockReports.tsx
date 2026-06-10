import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Printer } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

type ReportType = 'estoque' | 'entradas' | 'saidas' | 'inventarios';

export default function StockReports() {
  const [type, setType] = useState<ReportType>('estoque');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [rows, setRows] = useState<any[]>([]);

  const generate = async () => {
    let q: any;
    if (type === 'estoque') q = supabase.from('stock_balances' as any).select('*').gt('bars_quantity', 0);
    else if (type === 'entradas') q = supabase.from('stock_entries' as any).select('*').order('created_at', { ascending: false });
    else if (type === 'saidas') q = supabase.from('stock_exits' as any).select('*').order('created_at', { ascending: false });
    else q = supabase.from('stock_inventories' as any).select('*').order('created_at', { ascending: false });

    if (type !== 'estoque') {
      if (from) q = q.gte('created_at', from);
      if (to) q = q.lte('created_at', to + 'T23:59:59');
    }
    if (itemFilter) q = q.ilike('item_name', `%${itemFilter}%`);
    if (colorFilter) q = q.eq('color', colorFilter);
    const { data } = await q;
    setRows(data || []);
  };

  useEffect(() => { generate(); /* eslint-disable-next-line */ }, []);

  const titles: Record<ReportType, string> = {
    estoque: 'Estoque Atual', entradas: 'Entradas de Estoque',
    saidas: 'Saídas de Estoque', inventarios: 'Inventários Realizados',
  };

  const handlePrint = () => window.print();

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-start print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Relatórios de Estoque</h1>
          <p className="text-muted-foreground">Gere e imprima relatórios filtrados</p>
        </div>
        <Button onClick={handlePrint}><Printer className="h-4 w-4 mr-1" />Imprimir</Button>
      </div>

      <Card className="print:hidden">
        <CardHeader><CardTitle className="text-lg">Filtros</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label>Tipo</Label>
              <Select value={type} onValueChange={v => setType(v as ReportType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="estoque">Estoque Atual</SelectItem>
                  <SelectItem value="entradas">Entradas</SelectItem>
                  <SelectItem value="saidas">Saídas</SelectItem>
                  <SelectItem value="inventarios">Inventários</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Item (contém)</Label><Input value={itemFilter} onChange={e => setItemFilter(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>Cor</Label>
              <Select value={colorFilter || '__all'} onValueChange={v => setColorFilter(v === '__all' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">Todas</SelectItem>
                  {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>De</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} disabled={type === 'estoque'} /></div>
            <div className="space-y-1"><Label>Até</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} disabled={type === 'estoque'} /></div>
          </div>
          <Button onClick={generate} className="mt-4">Gerar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">{titles[type]} — {rows.length} registros</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {type === 'estoque' && (<><TableHead>Item</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead><TableHead>Barras</TableHead></>)}
                {(type === 'entradas' || type === 'saidas') && (<><TableHead>Nº</TableHead><TableHead>Data</TableHead><TableHead>Usuário</TableHead><TableHead>Item</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead><TableHead>Pacotes</TableHead><TableHead>Total</TableHead><TableHead>Origem</TableHead></>)}
                {type === 'inventarios' && (<><TableHead>Nº</TableHead><TableHead>Data</TableHead><TableHead>Usuário</TableHead><TableHead>Item</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead><TableHead>Anterior</TableHead><TableHead>Novo</TableHead><TableHead>Ajuste</TableHead></>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Sem dados</TableCell></TableRow> :
                rows.map((r, i) => {
                  if (type === 'estoque') return <TableRow key={i}><TableCell>{r.item_name}</TableCell><TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell><TableCell>{colorLabel(r.color)}</TableCell><TableCell className="font-bold">{r.bars_quantity}</TableCell></TableRow>;
                  if (type === 'inventarios') return <TableRow key={r.id}><TableCell>#{r.inv_number}</TableCell><TableCell className="text-xs">{new Date(r.created_at).toLocaleString('pt-BR')}</TableCell><TableCell>{r.user_name}</TableCell><TableCell>{r.item_name}</TableCell><TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell><TableCell>{colorLabel(r.color)}</TableCell><TableCell>{r.previous_qty}</TableCell><TableCell>{r.new_qty}</TableCell><TableCell className={r.diff > 0 ? 'text-green-600' : 'text-destructive'}>{r.diff > 0 ? '+' : ''}{r.diff}</TableCell></TableRow>;
                  const numField = type === 'entradas' ? 'entry_number' : 'exit_number';
                  return <TableRow key={r.id}><TableCell>#{r[numField]}</TableCell><TableCell className="text-xs">{new Date(r.created_at).toLocaleString('pt-BR')}</TableCell><TableCell>{r.user_name}</TableCell><TableCell>{r.item_name}</TableCell><TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell><TableCell>{colorLabel(r.color)}</TableCell><TableCell>{r.packages_qty}</TableCell><TableCell className="font-bold">{r.total_bars}</TableCell><TableCell>{r.source}</TableCell></TableRow>;
                })
              }
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
