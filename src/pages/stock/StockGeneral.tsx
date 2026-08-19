import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, RefreshCw, FileDown } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';
import {
  fetchProductsWithBalance, exportCsv, fmtDateTime, MOV_LABEL, PKG_STATUS_LABEL,
  type ProductRow, type StockPackage, type StockLocation,
} from '@/lib/stockApi';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  ok: { label: 'Em estoque', cls: 'bg-green-600 text-white' },
  baixo: { label: 'Estoque baixo', cls: 'bg-amber-500 text-white' },
  sem: { label: 'Sem estoque', cls: 'bg-destructive text-destructive-foreground' },
};

export default function StockGeneral() {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [packages, setPackages] = useState<StockPackage[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [loc, setLoc] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ProductRow | null>(null);
  const [detailMovs, setDetailMovs] = useState<any[]>([]);
  const PER_PAGE = 25;

  const load = async () => {
    setLoading(true);
    const { products, packages, locations } = await fetchProductsWithBalance();
    setRows(products); setPackages(packages); setLocations(locations);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!detail) { setDetailMovs([]); return; }
    supabase.from('stock_movements').select('*').eq('product_id', detail.id)
      .order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setDetailMovs((data as any) || []));
  }, [detail]);

  const sizes = useMemo(() => Array.from(new Set(rows.map(r => Number(r.size_meters)))).sort((a, b) => a - b), [rows]);

  const filtered = useMemo(() => rows.filter(r => {
    if (search && !r.item_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (color && r.color !== color) return false;
    if (size && Number(r.size_meters) !== Number(size)) return false;
    if (status && r.status !== status) return false;
    if (loc) {
      const code = locations.find(l => l.id === loc)?.code;
      if (!code || !r.locations.includes(code)) return false;
    }
    return true;
  }), [rows, search, color, size, status, loc, locations]);

  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  useEffect(() => { setPage(1); }, [search, color, size, loc, status]);

  const detailPkgs = detail ? packages.filter(p => p.product_id === detail.id && p.current_qty > 0) : [];
  const locCode = (id: string | null) => locations.find(l => l.id === id)?.code || '—';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Estoque Atual</h1>
          <p className="text-muted-foreground">Saldo por perfil, comprimento e cor</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4 mr-1" />Atualizar</Button>
          <Button variant="outline" onClick={() => exportCsv('estoque-atual',
            ['Perfil', 'Comprimento', 'Cor', 'Qtde', 'Pacotes', 'Localizações', 'Mínimo', 'Situação'],
            filtered.map(r => [r.item_name, Number(r.size_meters).toFixed(2), colorLabel(r.color), r.balance,
              r.packagesCount, r.locations.join(', '), r.min_qty, STATUS_BADGE[r.status].label]))}>
            <FileDown className="h-4 w-4 mr-1" />Exportar
          </Button>
        </div>
      </div>

      <Card><CardContent className="pt-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="space-y-1">
            <Label>Buscar perfil</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome do perfil" />
            </div>
          </div>
          <div className="space-y-1"><Label>Cor</Label>
            <Select value={color || '__all'} onValueChange={v => setColor(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todas</SelectItem>
                {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Comprimento</Label>
            <Select value={size || '__all'} onValueChange={v => setSize(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todos</SelectItem>
                {sizes.map(s => <SelectItem key={s} value={String(s)}>{s.toFixed(2)}m</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Localização</Label>
            <Select value={loc || '__all'} onValueChange={v => setLoc(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todas</SelectItem>
                {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.code}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Situação</Label>
            <Select value={status || '__all'} onValueChange={v => setStatus(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todas</SelectItem>
                <SelectItem value="ok">Em estoque</SelectItem>
                <SelectItem value="baixo">Estoque baixo</SelectItem>
                <SelectItem value="sem">Sem estoque</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
      </CardContent></Card>

      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Perfil</TableHead><TableHead>Compr.</TableHead><TableHead>Cor</TableHead>
            <TableHead className="text-right">Qtde</TableHead><TableHead className="text-right">Pacotes</TableHead>
            <TableHead>Localizações</TableHead><TableHead className="text-right">Mínimo</TableHead>
            <TableHead>Situação</TableHead><TableHead>Última mov.</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {loading && <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>}
            {!loading && paged.length === 0 && <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Nenhum registro encontrado.</TableCell></TableRow>}
            {paged.map(r => (
              <TableRow key={r.id} className="cursor-pointer" onClick={() => setDetail(r)}>
                <TableCell className="font-medium">{r.item_name}</TableCell>
                <TableCell>{Number(r.size_meters).toFixed(2)}m</TableCell>
                <TableCell><Badge className={PAINT_COLORS.find(c => c.value === r.color)?.badgeBg}>{colorLabel(r.color)}</Badge></TableCell>
                <TableCell className="text-right font-semibold">{r.balance}</TableCell>
                <TableCell className="text-right">{r.packagesCount}</TableCell>
                <TableCell className="text-xs">{r.locations.join(', ') || '—'}</TableCell>
                <TableCell className="text-right">{r.min_qty}</TableCell>
                <TableCell><Badge className={STATUS_BADGE[r.status].cls}>{STATUS_BADGE[r.status].label}</Badge></TableCell>
                <TableCell className="text-xs">{fmtDateTime(r.last_movement_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent></Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</Button>
          <span className="text-sm text-muted-foreground">Página {page} de {pages}</span>
          <Button variant="outline" size="sm" disabled={page === pages} onClick={() => setPage(p => p + 1)}>Próxima</Button>
        </div>
      )}

      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader><DialogTitle>
            {detail?.item_name} — {Number(detail?.size_meters || 0).toFixed(2)}m — {colorLabel(detail?.color || '')}
          </DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card><CardContent className="p-3"><div className="text-2xl font-bold">{detail.balance}</div><div className="text-xs text-muted-foreground">Barras em estoque</div></CardContent></Card>
                <Card><CardContent className="p-3"><div className="text-2xl font-bold">{detail.packagesCount}</div><div className="text-xs text-muted-foreground">Pacotes</div></CardContent></Card>
                <Card><CardContent className="p-3"><div className="text-2xl font-bold">{detail.min_qty}</div><div className="text-xs text-muted-foreground">Estoque mínimo</div></CardContent></Card>
                <Card><CardContent className="p-3"><div className="text-sm font-medium">{detail.locations.join(', ') || '—'}</div><div className="text-xs text-muted-foreground">Localizações</div></CardContent></Card>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Pacotes disponíveis</h3>
                <Table>
                  <TableHeader><TableRow><TableHead>Pacote</TableHead><TableHead>Local</TableHead>
                    <TableHead className="text-right">Inicial</TableHead><TableHead className="text-right">Atual</TableHead>
                    <TableHead>Entrada</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {detailPkgs.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-4">Sem pacotes disponíveis.</TableCell></TableRow>}
                    {detailPkgs.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.package_code}</TableCell>
                        <TableCell>{locCode(p.location_id)}</TableCell>
                        <TableCell className="text-right">{p.initial_qty}</TableCell>
                        <TableCell className="text-right font-semibold">{p.current_qty}</TableCell>
                        <TableCell className="text-xs">{fmtDateTime(p.entry_date)}</TableCell>
                        <TableCell>{PKG_STATUS_LABEL[p.status] || p.status}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Histórico de movimentações</h3>
                <Table>
                  <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Qtde</TableHead><TableHead className="text-right">Saldo</TableHead>
                    <TableHead>Usuário</TableHead><TableHead>Motivo</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {detailMovs.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-4">Sem movimentações.</TableCell></TableRow>}
                    {detailMovs.map(m => (
                      <TableRow key={m.id} className={m.cancelled_at ? 'opacity-50 line-through' : ''}>
                        <TableCell className="text-xs">{fmtDateTime(m.created_at)}</TableCell>
                        <TableCell>{MOV_LABEL[m.mov_type] || m.mov_type}</TableCell>
                        <TableCell className="text-right">{m.quantity}</TableCell>
                        <TableCell className="text-right">{m.balance_after}</TableCell>
                        <TableCell className="text-xs">{m.user_name}</TableCell>
                        <TableCell className="text-xs">{m.reason || m.notes || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
