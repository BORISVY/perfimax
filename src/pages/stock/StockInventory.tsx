import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Save, Search } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import { usePermissions } from '@/hooks/usePermissions';
import {
  ADJUST_REASONS, fetchProductsWithBalance, fmtDateTime, productLabel,
  type ProductRow, type StockLocation, type StockPackage,
} from '@/lib/stockApi';

export default function StockInventory() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'inventario', 'edit');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [packages, setPackages] = useState<StockPackage[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [scope, setScope] = useState<'produto' | 'local'>('local');
  const [locId, setLocId] = useState('');
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState(ADJUST_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { products, packages, locations } = await fetchProductsWithBalance();
    setProducts(products); setPackages(packages); setLocations(locations);
    const { data } = await supabase.from('stock_inventory_counts').select('*').order('created_at', { ascending: false }).limit(100);
    setHistory((data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);

  const rows = useMemo(() => products.filter(p => {
    if (search && !p.item_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (scope === 'local' && locId) {
      return packages.some(k => k.product_id === p.id && k.current_qty > 0 && k.location_id === locId);
    }
    return true;
  }), [products, packages, search, scope, locId]);

  const submit = async () => {
    const entries = Object.entries(counts).filter(([, v]) => v !== '' && !isNaN(Number(v)));
    if (entries.length === 0) { toast.error('Informe ao menos uma contagem.'); return; }
    setSaving(true);
    let ok = 0, fail = 0;
    for (const [productId, val] of entries) {
      const { error } = await supabase.rpc('sp_inventory_count', {
        _product: productId, _counted: Number(val), _reason: reason, _notes: notes, _location: locId || null,
      });
      if (error) { fail++; toast.error(error.message); } else ok++;
    }
    setSaving(false);
    if (ok) toast.success(`${ok} contagem(ns) registrada(s).`);
    if (!fail) { setCounts({}); setNotes(''); }
    load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Inventário</h1>
        <p className="text-muted-foreground">Contagem física com geração automática de ajuste</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Configuração da contagem</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="space-y-1"><Label>Escopo</Label>
            <Select value={scope} onValueChange={v => setScope(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="local">Por localização</SelectItem><SelectItem value="produto">Por produto</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Localização</Label>
            <Select value={locId || '__all'} onValueChange={v => setLocId(v === '__all' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todas</SelectItem>
                {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.code}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Motivo do ajuste</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ADJUST_REASONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label>Observação</Label><Input value={notes} onChange={e => setNotes(e.target.value)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Contagem</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar perfil" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Perfil</TableHead><TableHead>Cor</TableHead>
              <TableHead className="text-right">Sistema</TableHead><TableHead className="text-right">Contado</TableHead>
              <TableHead className="text-right">Diferença</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum produto para contar.</TableCell></TableRow>}
              {rows.slice(0, 300).map(p => {
                const val = counts[p.id];
                const diff = val === '' || val == null || isNaN(Number(val)) ? null : Number(val) - p.balance;
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{productLabel(p)}</TableCell>
                    <TableCell>{colorLabel(p.color)}</TableCell>
                    <TableCell className="text-right">{p.balance}</TableCell>
                    <TableCell className="text-right">
                      <Input type="number" min={0} className="w-28 ml-auto" disabled={!canEdit}
                        value={val ?? ''} onChange={e => setCounts({ ...counts, [p.id]: e.target.value })} />
                    </TableCell>
                    <TableCell className={`text-right font-semibold ${diff == null ? '' : diff === 0 ? 'text-muted-foreground' : diff > 0 ? 'text-green-600' : 'text-destructive'}`}>
                      {diff == null ? '—' : (diff > 0 ? `+${diff}` : diff)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={submit} disabled={saving}><Save className="h-4 w-4 mr-1" />Gravar inventário</Button>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">Histórico de contagens</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Produto</TableHead>
              <TableHead className="text-right">Esperado</TableHead><TableHead className="text-right">Contado</TableHead>
              <TableHead className="text-right">Diferença</TableHead><TableHead>Motivo</TableHead><TableHead>Usuário</TableHead></TableRow></TableHeader>
            <TableBody>
              {history.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Nenhuma contagem registrada.</TableCell></TableRow>}
              {history.map(h => {
                const p = prodMap.get(h.product_id);
                return (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs">{fmtDateTime(h.created_at)}</TableCell>
                    <TableCell>{p ? `${productLabel(p)} · ${colorLabel(p.color)}` : '—'}</TableCell>
                    <TableCell className="text-right">{h.expected_qty}</TableCell>
                    <TableCell className="text-right">{h.counted_qty}</TableCell>
                    <TableCell className={`text-right font-semibold ${h.diff === 0 ? '' : h.diff > 0 ? 'text-green-600' : 'text-destructive'}`}>{h.diff > 0 ? `+${h.diff}` : h.diff}</TableCell>
                    <TableCell className="text-xs">{h.reason}</TableCell>
                    <TableCell className="text-xs">{h.user_name}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
