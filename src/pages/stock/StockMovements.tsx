import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { logActivity } from '@/lib/activityLogger';
import { colorLabel } from '@/lib/stockColors';
import { ScanLine, ArrowRight, AlertTriangle } from 'lucide-react';

export default function StockMovements() {
  const { user } = useAuth();
  const [code, setCode] = useState('');
  const [pkg, setPkg] = useState<any>(null);
  const [sector, setSector] = useState('');
  const [reason, setReason] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [movs, setMovs] = useState<any[]>([]);
  const [userName, setUserName] = useState('');

  useEffect(() => { fetchMovs(); fetchUser(); }, []);
  const fetchUser = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
    setUserName(data?.full_name || data?.email || '');
  };
  const fetchMovs = async () => {
    const { data } = await supabase.from('stock_movements' as any).select('*').order('created_at', { ascending: false }).limit(100);
    if (data) setMovs(data as any);
  };

  const searchPkg = async () => {
    if (!code.trim()) return;
    const { data } = await supabase.from('stock_packages' as any).select('*').eq('barcode', code.trim()).maybeSingle();
    if (!data) { toast.error('Pacote não encontrado'); setPkg(null); return; }
    if ((data as any).status !== 'em_estoque') { toast.error('Pacote já não está em estoque'); setPkg(null); return; }
    setPkg(data);
  };

  const doBaixa = async () => {
    if (!pkg || !sector.trim() || !user) { toast.error('Informe pacote, setor e motivo'); return; }
    await supabase.from('stock_packages' as any).update({ status: 'baixado', released_at: new Date().toISOString(), released_by: user.id, released_by_name: userName, released_sector: sector, released_reason: reason }).eq('id', pkg.id);
    await supabase.from('stock_movements' as any).insert({
      package_id: pkg.id, movement_type: 'baixa', bars_quantity: pkg.bars_quantity,
      item_name: pkg.item_name, size_meters: pkg.size_meters, color: pkg.color,
      from_location: pkg.location, sector, reason,
      reference: pkg.barcode, user_id: user.id, user_name: userName,
    });
    toast.success('Baixa realizada');
    logActivity({ action: 'Baixa', screen: 'Estoque', details: `${pkg.bars_quantity} barras de ${pkg.item_name} - Setor ${sector}`, referenceId: pkg.id });
    setPkg(null); setCode(''); setSector(''); setReason(''); fetchMovs();
  };

  const doTransfer = async () => {
    if (!pkg || !newLocation.trim() || !user) { toast.error('Informe pacote e novo endereço'); return; }
    const oldLoc = pkg.location;
    await supabase.from('stock_packages' as any).update({ location: newLocation }).eq('id', pkg.id);
    await supabase.from('stock_movements' as any).insert({
      package_id: pkg.id, movement_type: 'transferencia', bars_quantity: pkg.bars_quantity,
      item_name: pkg.item_name, size_meters: pkg.size_meters, color: pkg.color,
      from_location: oldLoc, to_location: newLocation, reason,
      reference: pkg.barcode, user_id: user.id, user_name: userName,
    });
    toast.success('Endereço atualizado');
    logActivity({ action: 'Transferência', screen: 'Estoque', details: `${pkg.barcode}: ${oldLoc || '-'} → ${newLocation}`, referenceId: pkg.id });
    setPkg({ ...pkg, location: newLocation }); setNewLocation(''); fetchMovs();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Movimentações de Estoque</h1><p className="text-muted-foreground">Baixe, transfira e acompanhe o estoque</p></div>

      <Card>
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><ScanLine className="h-5 w-5" /> Buscar pacote</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input placeholder="Código de barras do pacote (ex: EST-AAAAMMDD-000001)" value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchPkg()} className="font-mono" />
            <Button onClick={searchPkg}>Buscar</Button>
          </div>
          {pkg && (
            <div className="mt-4 p-3 bg-muted rounded-md text-sm space-y-1">
              <p><strong>{pkg.item_name}</strong> - {colorLabel(pkg.color)} - {Number(pkg.size_meters).toFixed(3)}m</p>
              <p>Barras: <strong>{pkg.bars_quantity}</strong> | Endereço: <strong>{pkg.location || '(sem endereço)'}</strong></p>
              <p className="text-xs text-muted-foreground">NF {pkg.invoice_number} - {pkg.company} - Recebido {new Date(pkg.received_at).toLocaleDateString('pt-BR')}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {pkg && (
        <Tabs defaultValue="baixa">
          <TabsList>
            <TabsTrigger value="baixa"><AlertTriangle className="h-4 w-4 mr-1" /> Dar Baixa</TabsTrigger>
            <TabsTrigger value="transfer"><ArrowRight className="h-4 w-4 mr-1" /> Transferir</TabsTrigger>
          </TabsList>
          <TabsContent value="baixa">
            <Card><CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Setor / Destino *</Label><Input value={sector} onChange={e => setSector(e.target.value)} placeholder="Ex: Produção, Cliente X..." /></div>
                <div className="space-y-2"><Label>Motivo</Label><Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo da baixa" /></div>
              </div>
              <Button onClick={doBaixa} variant="destructive">Confirmar Baixa</Button>
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="transfer">
            <Card><CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Novo Endereço *</Label><Input value={newLocation} onChange={e => setNewLocation(e.target.value)} placeholder="Ex: A-2 Góndola" /></div>
                <div className="space-y-2"><Label>Observação</Label><Input value={reason} onChange={e => setReason(e.target.value)} /></div>
              </div>
              <Button onClick={doTransfer}>Atualizar Endereço</Button>
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">Histórico Recente (100)</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Data</TableHead><TableHead>Tipo</TableHead><TableHead>Item</TableHead>
              <TableHead>Cor</TableHead><TableHead>Barras</TableHead><TableHead>De → Para</TableHead>
              <TableHead>Setor</TableHead><TableHead>Usuário</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {movs.length === 0 ? <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground">Sem movimentações</TableCell></TableRow>
              : movs.map((m: any) => (
                <TableRow key={m.id}>
                  <TableCell className="text-xs">{new Date(m.created_at).toLocaleString('pt-BR')}</TableCell>
                  <TableCell><Badge variant={m.movement_type === 'baixa' ? 'destructive' : m.movement_type === 'entrada' ? 'default' : 'secondary'}>{m.movement_type}</Badge></TableCell>
                  <TableCell>{m.item_name} {m.size_meters ? `(${Number(m.size_meters).toFixed(3)}m)` : ''}</TableCell>
                  <TableCell>{colorLabel(m.color)}</TableCell>
                  <TableCell className="font-bold">{m.bars_quantity}</TableCell>
                  <TableCell className="text-xs">{m.from_location || '-'} → {m.to_location || '-'}</TableCell>
                  <TableCell>{m.sector || '-'}</TableCell>
                  <TableCell className="text-xs">{m.user_name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
