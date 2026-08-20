import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowRightLeft, RefreshCw, FileDown } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import { usePermissions } from '@/hooks/usePermissions';
import {
  exportCsv, fetchProductsWithBalance, fmtDateTime, PKG_STATUS_LABEL, productLabel,
  type ProductRow, type StockLocation,
} from '@/lib/stockApi';

const STATUS_CLS: Record<string, string> = {
  disponivel: 'bg-green-600 text-white', parcial: 'bg-amber-500 text-white',
  zerado: 'bg-muted text-muted-foreground', cancelado: 'bg-destructive text-destructive-foreground',
};

export default function StockPackages() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'pacotes', 'edit');
  const [all, setAll] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [search, setSearch] = useState('');
  const [prodFilter, setProdFilter] = useState('');
  const [locFilter, setLocFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [transfer, setTransfer] = useState<any | null>(null);
  const [newLoc, setNewLoc] = useState('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    const { products, locations } = await fetchProductsWithBalance();
    setProducts(products); setLocations(locations);
    const { data } = await supabase.from('stock_packages').select('*').order('entry_date', { ascending: false }).limit(2000);
    setAll((data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const locCode = (id: string | null) => locations.find(l => l.id === id)?.code || '—';

  const filtered = all.filter(p => {
    const prod = prodMap.get(p.product_id);
    if (search && !p.package_code.toLowerCase().includes(search.toLowerCase())) return false;
    if (prodFilter && p.product_id !== prodFilter) return false;
    if (locFilter && p.location_id !== locFilter) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    if (!prod) return false;
    return true;
  });

  const doTransfer = async () => {
    if (!newLoc) { toast.error('Selecione a nova localização.'); return; }
    const { error } = await supabase.rpc('sp_transfer_package', { _package: transfer.id, _location: newLoc, _notes: notes });
    if (error) { toast.error(error.message); return; }
    toast.success('Pacote transferido.');
    setTransfer(null); setNewLoc(''); setNotes(''); load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pacotes</h1>
          <p className="text-muted-foreground">Rastreamento individual de cada pacote</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4 mr-1" />Atualizar</Button>
          <Button variant="outline" onClick={() => exportCsv('pacotes',
            ['Pacote', 'Perfil', 'Cor', 'Local', 'Inicial', 'Atual', 'Entrada', 'Status'],
            filtered.map(p => {
              const pr = prodMap.get(p.product_id)!;
              return [p.package_code, productLabel(pr), colorLabel(pr.color), locCode(p.location_id),
                p.initial_qty, p.current_qty, fmtDateTime(p.entry_date), PKG_STATUS_LABEL[p.status] || p.status];
            }))}>
            <FileDown className="h-4 w-4 mr-1" />Exportar
          </Button>
        </div>
      </div>

      <Card><CardContent className="pt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="space-y-1"><Label>Número do pacote</Label><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="PAC-00001" /></div>
        <div className="space-y-1"><Label>Produto</Label>
          <Select value={prodFilter || '__all'} onValueChange={v => setProdFilter(v === '__all' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent className="max-h-72"><SelectItem value="__all">Todos</SelectItem>
              {products.map(p => <SelectItem key={p.id} value={p.id}>{productLabel(p)} · {colorLabel(p.color)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1"><Label>Localização</Label>
          <Select value={locFilter || '__all'} onValueChange={v => setLocFilter(v === '__all' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
            <SelectContent><SelectItem value="__all">Todas</SelectItem>
              {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.code}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1"><Label>Status</Label>
          <Select value={statusFilter || '__all'} onValueChange={v => setStatusFilter(v === '__all' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent><SelectItem value="__all">Todos</SelectItem>
              {Object.entries(PKG_STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </CardContent></Card>

      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Pacote</TableHead><TableHead>Perfil</TableHead><TableHead>Cor</TableHead>
            <TableHead>Local</TableHead><TableHead className="text-right">Inicial</TableHead>
            <TableHead className="text-right">Atual</TableHead><TableHead>Entrada</TableHead>
            <TableHead>Status</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {filtered.length === 0 && <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Nenhum pacote encontrado.</TableCell></TableRow>}
            {filtered.slice(0, 300).map(p => {
              const pr = prodMap.get(p.product_id)!;
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.package_code}</TableCell>
                  <TableCell>{productLabel(pr)}</TableCell>
                  <TableCell>{colorLabel(pr.color)}</TableCell>
                  <TableCell>{locCode(p.location_id)}</TableCell>
                  <TableCell className="text-right">{p.initial_qty}</TableCell>
                  <TableCell className="text-right font-semibold">{p.current_qty}</TableCell>
                  <TableCell className="text-xs">{fmtDateTime(p.entry_date)}</TableCell>
                  <TableCell><Badge className={STATUS_CLS[p.status]}>{PKG_STATUS_LABEL[p.status] || p.status}</Badge></TableCell>
                  <TableCell>
                    {canEdit && p.status !== 'cancelado' && (
                      <Button variant="ghost" size="sm" onClick={() => { setTransfer(p); setNewLoc(p.location_id || ''); }}>
                        <ArrowRightLeft className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent></Card>

      <Dialog open={!!transfer} onOpenChange={o => !o && setTransfer(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Transferir pacote {transfer?.package_code}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nova localização</Label>
              <Select value={newLoc} onValueChange={setNewLoc}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{locations.filter(l => l.active).map(l => <SelectItem key={l.id} value={l.id}>{l.code} — {l.description}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Observação</Label><Input value={notes} onChange={e => setNotes(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransfer(null)}>Cancelar</Button>
            <Button onClick={doTransfer}>Transferir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
