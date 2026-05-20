import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

type Mode = 'entradas' | 'baixas' | 'posicao' | 'movimentacoes' | 'inventarios';

export default function StockReports() {
  const [mode, setMode] = useState<Mode>('posicao');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [color, setColor] = useState('all');
  const [item, setItem] = useState('');
  const [sector, setSector] = useState('');
  const [user, setUser] = useState('');
  const [data, setData] = useState<any[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { load(); }, [mode]);

  const load = async () => {
    if (mode === 'posicao') {
      const { data: d } = await supabase.from('stock_packages' as any).select('*').eq('status', 'em_estoque');
      setData((d as any) || []);
    } else if (mode === 'inventarios') {
      const { data: d } = await supabase.from('stock_inventories' as any).select('*').order('created_at', { ascending: false });
      setData((d as any) || []);
    } else {
      const type = mode === 'entradas' ? 'entrada' : 'baixa';
      let q = supabase.from('stock_movements' as any).select('*').order('created_at', { ascending: false });
      if (mode !== 'movimentacoes') q = q.eq('movement_type', type);
      const { data: d } = await q;
      setData((d as any) || []);
    }
  };

  const filtered = data.filter((r: any) => {
    const dt = r.created_at || r.received_at;
    if (dateFrom && dt && new Date(dt) < new Date(dateFrom)) return false;
    if (dateTo && dt && new Date(dt) > new Date(dateTo + 'T23:59:59')) return false;
    if (color !== 'all' && r.color !== color) return false;
    if (item && !(r.item_name || '').toLowerCase().includes(item.toLowerCase())) return false;
    if (sector && !(r.sector || r.released_sector || '').toLowerCase().includes(sector.toLowerCase())) return false;
    if (user && !(r.user_name || r.released_by_name || r.received_by_name || r.created_by_name || '').toLowerCase().includes(user.toLowerCase())) return false;
    return true;
  });

  const totalBars = filtered.reduce((s, r: any) => s + Number(r.bars_quantity || r.expected_bars || 0), 0);

  const exportXLSX = () => {
    const rows = filtered.map((r: any) => mode === 'posicao' ? ({
      Codigo: r.barcode, Item: r.item_name, Tamanho: r.size_meters, Cor: colorLabel(r.color), Barras: r.bars_quantity, Endereco: r.location, NF: r.invoice_number, Empresa: r.company, Pintura: r.painting_company, Recebido: new Date(r.received_at).toLocaleDateString('pt-BR'),
    }) : mode === 'inventarios' ? ({
      Nome: r.name, Status: r.status, Criado: new Date(r.created_at).toLocaleString('pt-BR'), Por: r.created_by_name,
    }) : ({
      Data: new Date(r.created_at).toLocaleString('pt-BR'), Tipo: r.movement_type, Item: r.item_name, Tamanho: r.size_meters, Cor: colorLabel(r.color), Barras: r.bars_quantity, De: r.from_location, Para: r.to_location, Setor: r.sector, Motivo: r.reason, Usuario: r.user_name,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatorio');
    XLSX.writeFile(wb, `estoque_${mode}_${Date.now()}.xlsx`);
  };

  const print = () => {
    if (!ref.current) return;
    const w = window.open('', '_blank');
    if (!w) { toast.error('Permita pop-ups'); return; }
    w.document.write(`<html><head><title>Relatório de Estoque</title><style>body{font-family:Arial;padding:20px;color:#333}h1{color:#1e40af;border-bottom:2px solid #1e40af;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:11px}th,td{border:1px solid #d1d5db;padding:5px 7px;text-align:left}th{background:#f3f4f6}tfoot td{font-weight:bold;background:#f0f9ff}@media print{body{padding:0}}</style></head><body>${ref.current.innerHTML}</body></html>`);
    w.document.close(); w.print();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-bold">Relatórios de Estoque</h1><p className="text-muted-foreground">Entradas, baixas, posição e inventário</p></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportXLSX}><FileSpreadsheet className="h-4 w-4 mr-1" /> Excel</Button>
          <Button onClick={print}><Printer className="h-4 w-4 mr-1" /> PDF</Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <div><Label className="text-xs">Tipo</Label>
            <Select value={mode} onValueChange={(v: Mode) => setMode(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="posicao">Posição atual</SelectItem>
                <SelectItem value="entradas">Entradas</SelectItem>
                <SelectItem value="baixas">Baixas</SelectItem>
                <SelectItem value="movimentacoes">Todas movimentações</SelectItem>
                <SelectItem value="inventarios">Inventários</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Data início</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
          <div><Label className="text-xs">Data fim</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
          <div><Label className="text-xs">Cor</Label>
            <Select value={color} onValueChange={setColor}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Item</Label><Input value={item} onChange={e => setItem(e.target.value)} placeholder="Nome do item" /></div>
          <div><Label className="text-xs">Setor</Label><Input value={sector} onChange={e => setSector(e.target.value)} /></div>
          <div><Label className="text-xs">Usuário</Label><Input value={user} onChange={e => setUser(e.target.value)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Resultados ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div ref={ref}>
            <h1 style={{ display: 'none' }}>Relatório de Estoque - {mode}</h1>
            <Table>
              {mode === 'posicao' && (<>
                <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Item</TableHead><TableHead>Tam.</TableHead><TableHead>Cor</TableHead><TableHead>Barras</TableHead><TableHead>End.</TableHead><TableHead>NF</TableHead><TableHead>Empresa</TableHead><TableHead>Recebido</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">{r.barcode}</TableCell>
                      <TableCell>{r.item_name}</TableCell>
                      <TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell>
                      <TableCell>{colorLabel(r.color)}</TableCell>
                      <TableCell className="font-bold">{r.bars_quantity}</TableCell>
                      <TableCell>{r.location || '-'}</TableCell>
                      <TableCell>{r.invoice_number}</TableCell>
                      <TableCell>{r.company}</TableCell>
                      <TableCell>{new Date(r.received_at).toLocaleDateString('pt-BR')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </>)}
              {(mode === 'entradas' || mode === 'baixas' || mode === 'movimentacoes') && (<>
                <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Item</TableHead><TableHead>Cor</TableHead><TableHead>Barras</TableHead><TableHead>De/Para</TableHead><TableHead>Setor</TableHead><TableHead>Motivo</TableHead><TableHead>Usuário</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">{new Date(r.created_at).toLocaleString('pt-BR')}</TableCell>
                      <TableCell>{r.movement_type}</TableCell>
                      <TableCell>{r.item_name} ({Number(r.size_meters).toFixed(3)}m)</TableCell>
                      <TableCell>{colorLabel(r.color)}</TableCell>
                      <TableCell className="font-bold">{r.bars_quantity}</TableCell>
                      <TableCell className="text-xs">{r.from_location || '-'} → {r.to_location || '-'}</TableCell>
                      <TableCell>{r.sector || '-'}</TableCell>
                      <TableCell>{r.reason}</TableCell>
                      <TableCell className="text-xs">{r.user_name}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </>)}
              {mode === 'inventarios' && (<>
                <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Status</TableHead><TableHead>Criado</TableHead><TableHead>Por</TableHead><TableHead>Finalizado</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.name}</TableCell><TableCell>{r.status}</TableCell>
                      <TableCell>{new Date(r.created_at).toLocaleString('pt-BR')}</TableCell>
                      <TableCell>{r.created_by_name}</TableCell>
                      <TableCell>{r.finished_at ? new Date(r.finished_at).toLocaleString('pt-BR') : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </>)}
              {mode !== 'inventarios' && (
                <tfoot className="border-t bg-muted/50 font-medium">
                  <TableRow><TableCell colSpan={mode === 'posicao' ? 4 : 4} className="text-right font-bold">TOTAL</TableCell><TableCell className="font-bold">{totalBars} barras</TableCell><TableCell colSpan={mode === 'posicao' ? 4 : 4}>{filtered.length} registros</TableCell></TableRow>
                </tfoot>
              )}
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
