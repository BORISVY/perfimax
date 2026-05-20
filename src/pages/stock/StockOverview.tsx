import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

interface Pkg { id: string; barcode: string; item_name: string; size_meters: number; color: string; bars_quantity: number; location: string; invoice_number: string; received_at: string; status: string; }

export default function StockOverview() {
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<{ item_name: string; size_meters: number } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => { fetch(); }, []);
  const fetch = async () => {
    const { data } = await supabase.from('stock_packages' as any).select('*').eq('status', 'em_estoque').order('received_at', { ascending: false });
    if (data) setPkgs(data as any);
  };

  type Row = { item_name: string; size_meters: number; colors: Record<string, { bars: number; pkgs: number }>; totalBars: number; totalPkgs: number };
  const summaryMap: Record<string, Row> = {};
  pkgs.forEach(p => {
    const key = `${p.item_name}__${p.size_meters}`;
    if (!summaryMap[key]) summaryMap[key] = { item_name: p.item_name, size_meters: Number(p.size_meters), colors: {}, totalBars: 0, totalPkgs: 0 };
    const lbl = colorLabel(p.color);
    if (!summaryMap[key].colors[lbl]) summaryMap[key].colors[lbl] = { bars: 0, pkgs: 0 };
    summaryMap[key].colors[lbl].bars += p.bars_quantity;
    summaryMap[key].colors[lbl].pkgs += 1;
    summaryMap[key].totalBars += p.bars_quantity;
    summaryMap[key].totalPkgs += 1;
  });
  const summary = Object.values(summaryMap)
    .filter(r => r.item_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.item_name.localeCompare(b.item_name) || a.size_meters - b.size_meters);

  const detailPkgs = selected ? pkgs.filter(p => p.item_name === selected.item_name && Number(p.size_meters) === selected.size_meters) : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Estoque Geral</h1>
          <p className="text-muted-foreground">Pacotes disponíveis em tempo real</p>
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
                {PAINT_COLORS.map(c => <TableHead key={c.value} className="text-center">{c.label}</TableHead>)}
                <TableHead className="text-center bg-primary/10">Total Barras</TableHead>
                <TableHead className="text-center bg-primary/10">Pacotes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.length === 0 ? (
                <TableRow><TableCell colSpan={5 + PAINT_COLORS.length} className="text-center py-8 text-muted-foreground">Nenhum pacote em estoque</TableCell></TableRow>
              ) : summary.map((r, i) => (
                <TableRow key={i} className="cursor-pointer hover:bg-accent" onClick={() => { setSelected({ item_name: r.item_name, size_meters: r.size_meters }); setOpen(true); }}>
                  <TableCell className="font-medium">{r.item_name}</TableCell>
                  <TableCell>{r.size_meters.toFixed(3)} m</TableCell>
                  {PAINT_COLORS.map(c => (
                    <TableCell key={c.value} className={`text-center ${c.bg} ${c.text}`}>
                      {r.colors[c.label] ? (
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${c.badgeBg}`}>
                          {r.colors[c.label].bars} <span className="opacity-70 ml-1">({r.colors[c.label].pkgs}p)</span>
                        </span>
                      ) : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-bold bg-primary/5">{r.totalBars}</TableCell>
                  <TableCell className="text-center bg-primary/5">{r.totalPkgs}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{selected?.item_name} - {selected?.size_meters.toFixed(3)}m</DialogTitle></DialogHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead><TableHead>Cor</TableHead><TableHead>Barras</TableHead>
                <TableHead>Endereço</TableHead><TableHead>NF</TableHead><TableHead>Recebido em</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detailPkgs.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.barcode}</TableCell>
                  <TableCell>{colorLabel(p.color)}</TableCell>
                  <TableCell className="font-bold">{p.bars_quantity}</TableCell>
                  <TableCell>{p.location || '-'}</TableCell>
                  <TableCell>{p.invoice_number}</TableCell>
                  <TableCell>{new Date(p.received_at).toLocaleDateString('pt-BR')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>
    </div>
  );
}
