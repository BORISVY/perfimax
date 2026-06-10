import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

export default function StockGeneral() {
  const [rows, setRows] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => { (async () => {
    const { data } = await supabase.from('stock_balances' as any).select('*').gt('bars_quantity', 0);
    setRows((data as any) || []);
  })(); }, []);

  type R = { item_name: string; size_meters: number; colors: Record<string, number>; total: number };
  const map: Record<string, R> = {};
  rows.forEach(r => {
    const key = `${r.item_name}_${Number(r.size_meters)}`;
    if (!map[key]) map[key] = { item_name: r.item_name, size_meters: Number(r.size_meters), colors: {}, total: 0 };
    const lbl = colorLabel(r.color);
    map[key].colors[lbl] = (map[key].colors[lbl] || 0) + Number(r.bars_quantity);
    map[key].total += Number(r.bars_quantity);
  });
  const list = Object.values(map)
    .filter(r => r.item_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.item_name.localeCompare(b.item_name) || a.size_meters - b.size_meters);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Estoque Geral</h1>
          <p className="text-muted-foreground">Saldo atual de estoque por item, tamanho e cor</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar perfil..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Perfil</TableHead>
                <TableHead>Tamanho</TableHead>
                {PAINT_COLORS.map(c => <TableHead key={c.value} className={`text-center ${c.headerBg} ${c.text} font-bold`}>{c.label}</TableHead>)}
                <TableHead className="text-center bg-primary/10 font-bold">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 ? (
                <TableRow><TableCell colSpan={3 + PAINT_COLORS.length} className="text-center py-8 text-muted-foreground">Sem saldo em estoque</TableCell></TableRow>
              ) : list.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{r.item_name}</TableCell>
                  <TableCell>{r.size_meters.toFixed(3)} m</TableCell>
                  {PAINT_COLORS.map(c => (
                    <TableCell key={c.value} className={`text-center ${c.bg} ${c.text}`}>
                      {r.colors[c.label] ? (
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold ${c.badgeBg}`}>{r.colors[c.label]}</span>
                      ) : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-bold text-lg bg-primary/5">{r.total}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
