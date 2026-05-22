import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { logActivity } from '@/lib/activityLogger';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';
import { ClipboardList, Globe, Layers } from 'lucide-react';

type Bucket = {
  catalog_item_id: string | null;
  item_name: string;
  size_meters: number;
  color: string;
  expected: number;
};

export default function StockInventory() {
  const { user } = useAuth();
  const [invs, setInvs] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [active, setActive] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [userName, setUserName] = useState('');

  // Form state for creation
  const [mode, setMode] = useState<'item' | 'geral'>('item');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [selCatalog, setSelCatalog] = useState<string>('');
  const [selColor, setSelColor] = useState<string>('all');

  useEffect(() => { fetchInvs(); fetchU(); fetchCatalog(); }, []);
  const fetchU = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
    setUserName(data?.full_name || data?.email || '');
  };
  const fetchCatalog = async () => {
    const { data } = await supabase.from('items_catalog').select('id, name').order('name');
    if (data) setCatalog(data);
  };
  const fetchInvs = async () => {
    const { data } = await supabase.from('stock_inventories' as any).select('*').order('created_at', { ascending: false });
    if (data) setInvs(data as any);
  };

  const openInv = async (inv: any) => {
    setActive(inv);
    const { data } = await supabase.from('stock_inventory_items' as any).select('*').eq('inventory_id', inv.id).order('item_name');
    setItems((data as any) || []);
  };

  const buildBuckets = async (): Promise<Bucket[]> => {
    let q = supabase.from('stock_packages' as any).select('catalog_item_id, item_name, size_meters, color, bars_quantity').eq('status', 'em_estoque');
    if (mode === 'item' && selCatalog) q = q.eq('catalog_item_id', selCatalog);
    if (mode === 'item' && selColor !== 'all') q = q.eq('color', selColor);
    const { data } = await q;
    const map = new Map<string, Bucket>();
    (data || []).forEach((p: any) => {
      const k = `${p.catalog_item_id}|${p.item_name}|${p.size_meters}|${p.color}`;
      const cur = map.get(k) || { catalog_item_id: p.catalog_item_id, item_name: p.item_name, size_meters: Number(p.size_meters), color: p.color, expected: 0 };
      cur.expected += p.bars_quantity || 0;
      map.set(k, cur);
    });
    return Array.from(map.values()).sort((a, b) =>
      a.item_name.localeCompare(b.item_name) ||
      a.size_meters - b.size_meters ||
      a.color.localeCompare(b.color)
    );
  };

  const createInv = async () => {
    if (!user) return;
    if (mode === 'item' && !selCatalog) { toast.error('Selecione o perfil'); return; }
    const defaultName = mode === 'geral'
      ? `Inventário Geral - ${new Date().toLocaleDateString('pt-BR')}`
      : `Inventário ${catalog.find(c => c.id === selCatalog)?.name || ''} - ${new Date().toLocaleDateString('pt-BR')}`;
    const invName = name.trim() || defaultName;

    const buckets = await buildBuckets();
    if (buckets.length === 0) { toast.error('Não há itens em estoque para inventariar'); return; }

    const { data: invData, error } = await supabase.from('stock_inventories' as any).insert({
      name: invName, created_by: user.id, created_by_name: userName,
      filter_color: mode === 'item' && selColor !== 'all' ? selColor : null,
    }).select().single();
    if (error || !invData) { toast.error(error?.message || 'Erro ao criar inventário'); return; }

    const rows = buckets.map(b => ({
      inventory_id: (invData as any).id,
      package_id: null,
      barcode: `BUCKET:${b.catalog_item_id || ''}`,
      item_name: b.item_name,
      size_meters: b.size_meters,
      color: b.color,
      location: '',
      expected_bars: b.expected,
      counted_bars: 0,
      divergence: -b.expected,
    }));
    await supabase.from('stock_inventory_items' as any).insert(rows);

    toast.success('Inventário criado');
    logActivity({ action: 'Criou inventário', screen: 'Estoque', details: `${invName} (${buckets.length} buckets)` });
    setName(''); setSelCatalog(''); setSelColor('all');
    fetchInvs();
    openInv(invData);
  };

  const updateCount = async (itemId: string, expected: number, counted: number) => {
    const div = counted - expected;
    await supabase.from('stock_inventory_items' as any).update({ counted_bars: counted, divergence: div }).eq('id', itemId);
    setItems(items.map(i => i.id === itemId ? { ...i, counted_bars: counted, divergence: div } : i));
  };

  const finishInv = async () => {
    if (!active || !user) return;
    if (!confirm('Finalizar inventário? Os ajustes serão aplicados ao estoque.')) return;

    const divergent = items.filter(i => i.divergence !== 0);

    for (const it of divergent) {
      const catId = (it.barcode || '').startsWith('BUCKET:') ? (it.barcode.split(':')[1] || null) : null;
      const diff = it.divergence as number; // positive: sobra; negative: falta

      if (diff > 0) {
        // Sobra: criar um pacote de ajuste
        const { data: pkg } = await supabase.from('stock_packages' as any).insert({
          catalog_item_id: catId || null,
          item_name: it.item_name,
          size_meters: it.size_meters,
          color: it.color,
          bars_quantity: diff,
          location: '',
          received_by: user.id,
          received_by_name: userName,
          notes: `Ajuste inventário: ${active.name}`,
        }).select().single();
        await supabase.from('stock_movements' as any).insert({
          package_id: (pkg as any)?.id || null,
          movement_type: 'inventario',
          bars_quantity: diff,
          item_name: it.item_name, size_meters: it.size_meters, color: it.color,
          reason: `Ajuste inventário (+${diff}) — ${active.name}`,
          reference: active.name, user_id: user.id, user_name: userName,
        });
      } else {
        // Falta: deduzir FIFO dos pacotes em_estoque do mesmo bucket
        let need = -diff;
        let q = supabase.from('stock_packages' as any)
          .select('*')
          .eq('status', 'em_estoque')
          .eq('item_name', it.item_name)
          .eq('size_meters', it.size_meters)
          .eq('color', it.color)
          .order('received_at', { ascending: true });
        if (catId) q = q.eq('catalog_item_id', catId);
        const { data: pkgs } = await q;
        for (const p of (pkgs || []) as any[]) {
          if (need <= 0) break;
          if (p.bars_quantity <= need) {
            await supabase.from('stock_packages' as any).update({
              status: 'baixado', released_at: new Date().toISOString(),
              released_by: user.id, released_by_name: userName,
              released_sector: 'Ajuste Inventário',
              released_reason: `Ajuste inventário — ${active.name}`,
            }).eq('id', p.id);
            need -= p.bars_quantity;
          } else {
            await supabase.from('stock_packages' as any).update({
              bars_quantity: p.bars_quantity - need,
            }).eq('id', p.id);
            need = 0;
          }
        }
        await supabase.from('stock_movements' as any).insert({
          package_id: null,
          movement_type: 'inventario',
          bars_quantity: -diff,
          item_name: it.item_name, size_meters: it.size_meters, color: it.color,
          reason: `Ajuste inventário (${diff}) — ${active.name}`,
          reference: active.name, user_id: user.id, user_name: userName,
        });
      }
    }

    await supabase.from('stock_inventories' as any).update({ status: 'finalizado', finished_at: new Date().toISOString() }).eq('id', active.id);
    toast.success('Inventário finalizado e estoque ajustado');
    logActivity({ action: 'Finalizou inventário', screen: 'Estoque', details: `${active.name} - ${divergent.length} ajustes` });
    setActive(null); setItems([]); fetchInvs();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Inventário</h1><p className="text-muted-foreground">Confira o estoque por perfil ou geral</p></div>

      {!active && (
        <>
          <Card>
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><ClipboardList className="h-5 w-5" /> Novo Inventário</CardTitle></CardHeader>
            <CardContent>
              <Tabs value={mode} onValueChange={(v: any) => setMode(v)}>
                <TabsList>
                  <TabsTrigger value="item"><Layers className="h-4 w-4 mr-1" /> Por Perfil</TabsTrigger>
                  <TabsTrigger value="geral"><Globe className="h-4 w-4 mr-1" /> Geral (Todos)</TabsTrigger>
                </TabsList>

                <TabsContent value="item" className="space-y-3 mt-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1"><Label>Perfil *</Label>
                      <Select value={selCatalog} onValueChange={setSelCatalog}>
                        <SelectTrigger><SelectValue placeholder="Selecione o perfil" /></SelectTrigger>
                        <SelectContent>{catalog.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label>Cor (opcional)</Label>
                      <Select value={selColor} onValueChange={setSelColor}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todas as cores</SelectItem>
                          {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label>Nome (opcional)</Label>
                      <Input placeholder="Ex: Inventário Perfil L - Jan/2026" value={name} onChange={e => setName(e.target.value)} />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="geral" className="space-y-3 mt-4">
                  <p className="text-sm text-muted-foreground">Será gerada uma linha para cada combinação de Perfil / Tamanho / Cor em estoque.</p>
                  <div className="space-y-1"><Label>Nome (opcional)</Label>
                    <Input placeholder="Ex: Inventário Geral - Jan/2026" value={name} onChange={e => setName(e.target.value)} />
                  </div>
                </TabsContent>
              </Tabs>

              <div className="mt-4">
                <Button onClick={createInv}>Gerar Inventário</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">Inventários</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Status</TableHead><TableHead>Criado em</TableHead><TableHead>Por</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {invs.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Nenhum inventário</TableCell></TableRow>
                  : invs.map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium">{i.name}</TableCell>
                      <TableCell><Badge variant={i.status === 'aberto' ? 'default' : 'secondary'}>{i.status}</Badge></TableCell>
                      <TableCell>{new Date(i.created_at).toLocaleString('pt-BR')}</TableCell>
                      <TableCell>{i.created_by_name}</TableCell>
                      <TableCell><Button size="sm" variant="outline" onClick={() => openInv(i)}>Abrir</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {active && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg">{active.name}</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { setActive(null); setItems([]); }}>Voltar</Button>
                {active.status === 'aberto' && <Button onClick={finishInv}>Finalizar e Ajustar Estoque</Button>}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Perfil</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead>
                <TableHead className="text-right">Atual</TableHead>
                <TableHead className="text-right">Contado</TableHead>
                <TableHead className="text-right">Diverg.</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {items.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Sem itens</TableCell></TableRow>
                : items.map((i: any) => (
                  <TableRow key={i.id} className={i.divergence !== 0 ? 'bg-destructive/5' : ''}>
                    <TableCell className="font-medium">{i.item_name}</TableCell>
                    <TableCell>{Number(i.size_meters).toFixed(3)}m</TableCell>
                    <TableCell>{colorLabel(i.color)}</TableCell>
                    <TableCell className="text-right font-bold">{i.expected_bars}</TableCell>
                    <TableCell className="text-right">
                      {active.status === 'aberto' ? (
                        <Input type="number" className="w-24 h-8 ml-auto text-right" value={i.counted_bars}
                          onChange={e => updateCount(i.id, i.expected_bars, Number(e.target.value))} />
                      ) : i.counted_bars}
                    </TableCell>
                    <TableCell className={`text-right font-bold ${i.divergence === 0 ? 'text-muted-foreground' : i.divergence > 0 ? 'text-green-600' : 'text-destructive'}`}>
                      {i.divergence > 0 ? '+' : ''}{i.divergence}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
