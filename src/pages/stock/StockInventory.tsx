import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { logActivity } from '@/lib/activityLogger';
import { colorLabel } from '@/lib/stockColors';

export default function StockInventory() {
  const { user } = useAuth();
  const [invs, setInvs] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [active, setActive] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [userName, setUserName] = useState('');

  useEffect(() => { fetchInvs(); fetchU(); }, []);
  const fetchU = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
    setUserName(data?.full_name || data?.email || '');
  };
  const fetchInvs = async () => {
    const { data } = await supabase.from('stock_inventories' as any).select('*').order('created_at', { ascending: false });
    if (data) setInvs(data as any);
  };

  const openInv = async (inv: any) => {
    setActive(inv);
    const { data } = await supabase.from('stock_inventory_items' as any).select('*').eq('inventory_id', inv.id);
    setItems((data as any) || []);
  };

  const createInv = async () => {
    if (!name.trim() || !user) { toast.error('Informe um nome'); return; }
    const { data: invData } = await supabase.from('stock_inventories' as any).insert({
      name, created_by: user.id, created_by_name: userName,
    }).select().single();
    if (!invData) return;
    // snapshot pacotes em estoque
    const { data: pkgs } = await supabase.from('stock_packages' as any).select('*').eq('status', 'em_estoque');
    if (pkgs && pkgs.length) {
      const rows = (pkgs as any[]).map(p => ({
        inventory_id: (invData as any).id, package_id: p.id, barcode: p.barcode,
        item_name: p.item_name, size_meters: p.size_meters, color: p.color,
        location: p.location, expected_bars: p.bars_quantity, counted_bars: 0, divergence: -p.bars_quantity,
      }));
      await supabase.from('stock_inventory_items' as any).insert(rows);
    }
    toast.success('Inventário criado');
    logActivity({ action: 'Criou inventário', screen: 'Estoque', details: name });
    setName('');
    fetchInvs();
    openInv(invData);
  };

  const updateCount = async (itemId: string, expected: number, counted: number) => {
    const div = counted - expected;
    await supabase.from('stock_inventory_items' as any).update({ counted_bars: counted, divergence: div }).eq('id', itemId);
    setItems(items.map(i => i.id === itemId ? { ...i, counted_bars: counted, divergence: div } : i));
  };

  const finishInv = async () => {
    if (!active) return;
    if (!confirm('Finalizar inventário? Divergências serão registradas como movimentações de ajuste.')) return;
    const divergent = items.filter(i => i.divergence !== 0);
    if (divergent.length && user) {
      await supabase.from('stock_movements' as any).insert(divergent.map(i => ({
        package_id: i.package_id, movement_type: 'inventario',
        bars_quantity: Math.abs(i.divergence),
        item_name: i.item_name, size_meters: i.size_meters, color: i.color,
        from_location: i.location, reason: `Ajuste inventário (${i.divergence > 0 ? '+' : ''}${i.divergence})`,
        reference: i.barcode, user_id: user.id, user_name: userName,
      })));
    }
    await supabase.from('stock_inventories' as any).update({ status: 'finalizado', finished_at: new Date().toISOString() }).eq('id', active.id);
    toast.success('Inventário finalizado');
    logActivity({ action: 'Finalizou inventário', screen: 'Estoque', details: `${active.name} - ${divergent.length} divergências` });
    setActive(null); setItems([]); fetchInvs();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Inventário</h1><p className="text-muted-foreground">Conferência física x sistema</p></div>

      {!active && (
        <>
          <Card><CardHeader><CardTitle className="text-lg">Novo Inventário</CardTitle></CardHeader>
          <CardContent className="flex gap-2">
            <Input placeholder="Nome (ex: Inventário Janeiro/2026)" value={name} onChange={e => setName(e.target.value)} />
            <Button onClick={createInv}>Criar</Button>
          </CardContent></Card>

          <Card><CardHeader><CardTitle className="text-lg">Inventários</CardTitle></CardHeader>
          <CardContent className="p-0"><Table>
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
            </TableBody></Table></CardContent></Card>
        </>
      )}

      {active && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg">{active.name}</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { setActive(null); setItems([]); }}>Voltar</Button>
                {active.status === 'aberto' && <Button onClick={finishInv}>Finalizar Inventário</Button>}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Código</TableHead><TableHead>Item</TableHead><TableHead>Cor</TableHead>
                <TableHead>Endereço</TableHead><TableHead>Esperado</TableHead><TableHead>Contado</TableHead><TableHead>Diverg.</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {items.map((i: any) => (
                  <TableRow key={i.id} className={i.divergence !== 0 ? 'bg-destructive/5' : ''}>
                    <TableCell className="font-mono text-xs">{i.barcode}</TableCell>
                    <TableCell>{i.item_name} ({Number(i.size_meters).toFixed(3)}m)</TableCell>
                    <TableCell>{colorLabel(i.color)}</TableCell>
                    <TableCell>{i.location || '-'}</TableCell>
                    <TableCell className="font-bold">{i.expected_bars}</TableCell>
                    <TableCell>
                      {active.status === 'aberto' ? (
                        <Input type="number" className="w-20 h-8" value={i.counted_bars} onChange={e => updateCount(i.id, i.expected_bars, Number(e.target.value))} />
                      ) : i.counted_bars}
                    </TableCell>
                    <TableCell className={i.divergence === 0 ? 'text-muted-foreground' : i.divergence > 0 ? 'text-green-600 font-bold' : 'text-destructive font-bold'}>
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
