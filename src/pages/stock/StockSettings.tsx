import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Save, Search } from 'lucide-react';
import { colorLabel } from '@/lib/stockColors';
import { usePermissions } from '@/hooks/usePermissions';
import { fetchProductsWithBalance, productLabel, type ProductRow, type StockLocation } from '@/lib/stockApi';

export default function StockSettings() {
  const { can } = usePermissions();
  const canEdit = can('estoqueMod', 'config', 'edit');
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');
  const [search, setSearch] = useState('');
  const [mins, setMins] = useState<Record<string, string>>({});

  const load = async () => {
    const { products, locations } = await fetchProductsWithBalance();
    setProducts(products); setLocations(locations);
    setMins({});
  };
  useEffect(() => { load(); }, []);

  const addLocation = async () => {
    if (!code.trim()) { toast.error('Informe o código.'); return; }
    const { error } = await supabase.rpc('sp_upsert_location', { _id: null, _code: code, _description: desc, _active: true });
    if (error) { toast.error(error.message); return; }
    toast.success('Localização criada.'); setCode(''); setDesc(''); load();
  };

  const toggleLocation = async (l: StockLocation, active: boolean) => {
    const { error } = await supabase.rpc('sp_upsert_location', { _id: l.id, _code: l.code, _description: l.description, _active: active });
    if (error) { toast.error(error.message); return; }
    load();
  };

  const saveMin = async (p: ProductRow) => {
    const v = Number(mins[p.id]);
    if (isNaN(v)) return;
    const { error } = await supabase.rpc('sp_set_min_qty', { _product: p.id, _min: v });
    if (error) { toast.error(error.message); return; }
    toast.success('Estoque mínimo atualizado.'); load();
  };

  const filtered = useMemo(() => products.filter(p =>
    !search || p.item_name.toLowerCase().includes(search.toLowerCase())), [products, search]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Configurações de Estoque</h1>
        <p className="text-muted-foreground">Localizações e estoque mínimo</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Localizações</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {canEdit && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="space-y-1"><Label>Código</Label><Input value={code} onChange={e => setCode(e.target.value)} placeholder="A01" /></div>
              <div className="space-y-1"><Label>Descrição</Label><Input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Prateleira A, nível 1" /></div>
              <Button onClick={addLocation}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
            </div>
          )}
          <Table>
            <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Ativa</TableHead></TableRow></TableHeader>
            <TableBody>
              {locations.length === 0 && <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">Nenhuma localização cadastrada.</TableCell></TableRow>}
              {locations.map(l => (
                <TableRow key={l.id}>
                  <TableCell className="font-medium">{l.code}</TableCell>
                  <TableCell>{l.description || '—'}</TableCell>
                  <TableCell><Switch checked={l.active} disabled={!canEdit} onCheckedChange={v => toggleLocation(l, v)} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Estoque mínimo</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar perfil" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Perfil</TableHead><TableHead>Cor</TableHead>
              <TableHead className="text-right">Saldo</TableHead><TableHead className="text-right">Mínimo</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {filtered.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Nenhum produto no estoque.</TableCell></TableRow>}
              {filtered.slice(0, 300).map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{productLabel(p)}</TableCell>
                  <TableCell>{colorLabel(p.color)}</TableCell>
                  <TableCell className="text-right">{p.balance}</TableCell>
                  <TableCell className="text-right">
                    <Input type="number" min={0} className="w-24 ml-auto" disabled={!canEdit}
                      value={mins[p.id] ?? String(p.min_qty)} onChange={e => setMins({ ...mins, [p.id]: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    {canEdit && <Button variant="ghost" size="sm" onClick={() => saveMin(p)}><Save className="h-4 w-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
