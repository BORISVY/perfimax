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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { logActivity } from '@/lib/activityLogger';
import { colorLabel } from '@/lib/stockColors';
import { ScanLine, ArrowRight, AlertTriangle, PackagePlus, PackageMinus } from 'lucide-react';

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Microtexturizado' },
];

export default function StockMovements() {
  const { user } = useAuth();
  const [code, setCode] = useState('');
  const [pkg, setPkg] = useState<any>(null);
  const [sector, setSector] = useState('');
  const [reason, setReason] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [movs, setMovs] = useState<any[]>([]);
  const [userName, setUserName] = useState('');

  // Catalog for manual flows
  const [catalog, setCatalog] = useState<any[]>([]);

  // Manual entrada
  const [meCat, setMeCat] = useState('');
  const [meSize, setMeSize] = useState('');
  const [meColor, setMeColor] = useState('');
  const [mePackages, setMePackages] = useState(0);
  const [meBars, setMeBars] = useState(0);
  const [meLocation, setMeLocation] = useState('');
  const [meReason, setMeReason] = useState('');

  // Manual saída
  const [msCat, setMsCat] = useState('');
  const [msSize, setMsSize] = useState('');
  const [msColor, setMsColor] = useState('');
  const [msBars, setMsBars] = useState(0);
  const [msSector, setMsSector] = useState('');
  const [msReason, setMsReason] = useState('');

  useEffect(() => { fetchMovs(); fetchUser(); fetchCatalog(); }, []);
  const fetchUser = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
    setUserName(data?.full_name || data?.email || '');
  };
  const fetchCatalog = async () => {
    const { data } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)').order('name');
    if (data) setCatalog(data);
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

  const doManualEntrada = async () => {
    if (!user) return;
    const cat = catalog.find(c => c.id === meCat);
    if (!cat || !meSize || !meColor || mePackages <= 0 || meBars <= 0) {
      toast.error('Preencha perfil, tamanho, cor e quantidades'); return;
    }
    const rows = Array.from({ length: mePackages }).map(() => ({
      catalog_item_id: cat.id,
      item_name: cat.name,
      size_meters: Number(meSize),
      color: meColor,
      bars_quantity: meBars,
      location: meLocation,
      received_by: user.id,
      received_by_name: userName,
      notes: meReason || 'Entrada manual',
    }));
    const { data: created, error } = await supabase.from('stock_packages' as any).insert(rows).select();
    if (error) { toast.error(error.message); return; }
    if (created?.length) {
      await supabase.from('stock_movements' as any).insert(
        created.map((p: any) => ({
          package_id: p.id, movement_type: 'entrada', bars_quantity: p.bars_quantity,
          item_name: p.item_name, size_meters: p.size_meters, color: p.color,
          to_location: p.location, reason: meReason || 'Entrada manual',
          reference: p.barcode, user_id: user.id, user_name: userName,
        }))
      );
    }
    toast.success(`${mePackages} pacote(s) (${mePackages * meBars} barras) lançados em estoque`);
    logActivity({ action: 'Entrada Manual', screen: 'Estoque', details: `${mePackages}x${meBars} de ${cat.name} ${Number(meSize).toFixed(3)}m ${colorLabel(meColor)}` });
    setMeCat(''); setMeSize(''); setMeColor(''); setMePackages(0); setMeBars(0); setMeLocation(''); setMeReason('');
    fetchMovs();
  };

  const doManualSaida = async () => {
    if (!user) return;
    const cat = catalog.find(c => c.id === msCat);
    if (!cat || !msSize || !msColor || msBars <= 0 || !msSector.trim()) {
      toast.error('Preencha perfil, tamanho, cor, quantidade e setor'); return;
    }
    // FIFO: busca pacotes em_estoque que batem, ordenados por received_at
    const { data: candidates } = await supabase.from('stock_packages' as any)
      .select('*')
      .eq('catalog_item_id', cat.id)
      .eq('size_meters', Number(msSize))
      .eq('color', msColor)
      .eq('status', 'em_estoque')
      .order('received_at', { ascending: true });
    if (!candidates || candidates.length === 0) { toast.error('Sem pacotes em estoque para este item/cor/tamanho'); return; }

    let remaining = msBars;
    const toBaixar: any[] = [];
    for (const p of candidates as any[]) {
      if (remaining <= 0) break;
      if (p.bars_quantity <= remaining) { toBaixar.push(p); remaining -= p.bars_quantity; }
    }
    if (remaining > 0) {
      toast.error(`Não foi possível baixar exatamente ${msBars} barras com pacotes inteiros. Faltam ${remaining}. Use baixa por código de barras.`);
      return;
    }
    const ids = toBaixar.map(p => p.id);
    await supabase.from('stock_packages' as any).update({
      status: 'baixado', released_at: new Date().toISOString(), released_by: user.id,
      released_by_name: userName, released_sector: msSector, released_reason: msReason || 'Saída manual',
    }).in('id', ids);
    await supabase.from('stock_movements' as any).insert(
      toBaixar.map(p => ({
        package_id: p.id, movement_type: 'baixa', bars_quantity: p.bars_quantity,
        item_name: p.item_name, size_meters: p.size_meters, color: p.color,
        from_location: p.location, sector: msSector, reason: msReason || 'Saída manual',
        reference: p.barcode, user_id: user.id, user_name: userName,
      }))
    );
    toast.success(`${toBaixar.length} pacote(s) (${msBars} barras) baixados — Setor ${msSector}`);
    logActivity({ action: 'Saída Manual', screen: 'Estoque', details: `${msBars} barras de ${cat.name} ${Number(msSize).toFixed(3)}m ${colorLabel(msColor)} — ${msSector}` });
    setMsCat(''); setMsSize(''); setMsColor(''); setMsBars(0); setMsSector(''); setMsReason('');
    fetchMovs();
  };

  const meSizes = catalog.find(c => c.id === meCat)?.item_sizes || [];
  const msSizes = catalog.find(c => c.id === msCat)?.item_sizes || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Movimentações de Estoque</h1><p className="text-muted-foreground">Baixe, transfira, registre entradas e saídas</p></div>

      <Tabs defaultValue="pkg" className="space-y-4">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="pkg"><ScanLine className="h-4 w-4 mr-1" /> Por Código (Baixa / Transferir)</TabsTrigger>
          <TabsTrigger value="entrada"><PackagePlus className="h-4 w-4 mr-1" /> Entrada Manual</TabsTrigger>
          <TabsTrigger value="saida"><PackageMinus className="h-4 w-4 mr-1" /> Saída Manual</TabsTrigger>
        </TabsList>

        <TabsContent value="pkg" className="space-y-4">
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
        </TabsContent>

        <TabsContent value="entrada">
          <Card>
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><PackagePlus className="h-5 w-5" /> Entrada Manual</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1"><Label>Perfil *</Label>
                  <Select value={meCat} onValueChange={v => { setMeCat(v); setMeSize(''); }}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{catalog.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Tamanho *</Label>
                  <Select value={meSize} onValueChange={setMeSize} disabled={!meCat}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{meSizes.map((s: any) => <SelectItem key={s.id} value={String(s.size_meters)}>{Number(s.size_meters).toFixed(3)}m</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Cor *</Label>
                  <Select value={meColor} onValueChange={setMeColor}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="space-y-1"><Label>Qtd Pacotes *</Label><Input type="number" min={0} value={mePackages || ''} onChange={e => setMePackages(Number(e.target.value))} /></div>
                <div className="space-y-1"><Label>Barras/Pacote *</Label><Input type="number" min={0} value={meBars || ''} onChange={e => setMeBars(Number(e.target.value))} /></div>
                <div className="space-y-1"><Label>Endereço</Label><Input value={meLocation} onChange={e => setMeLocation(e.target.value)} /></div>
                <div className="space-y-1"><Label>Total Barras</Label><div className="h-10 flex items-center px-3 bg-muted rounded-md font-bold">{mePackages * meBars}</div></div>
              </div>
              <div className="space-y-1"><Label>Motivo / Observação</Label><Input value={meReason} onChange={e => setMeReason(e.target.value)} placeholder="Ex: Sobras de obra, devolução..." /></div>
              <Button onClick={doManualEntrada}><PackagePlus className="h-4 w-4 mr-1" /> Confirmar Entrada</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="saida">
          <Card>
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><PackageMinus className="h-5 w-5" /> Saída Manual</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">A saída baixa pacotes em estoque por FIFO (mais antigos primeiro). Para saídas parciais de um pacote, use Por Código.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1"><Label>Perfil *</Label>
                  <Select value={msCat} onValueChange={v => { setMsCat(v); setMsSize(''); }}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{catalog.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Tamanho *</Label>
                  <Select value={msSize} onValueChange={setMsSize} disabled={!msCat}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{msSizes.map((s: any) => <SelectItem key={s.id} value={String(s.size_meters)}>{Number(s.size_meters).toFixed(3)}m</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Cor *</Label>
                  <Select value={msColor} onValueChange={setMsColor}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>{PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1"><Label>Qtd Barras *</Label><Input type="number" min={0} value={msBars || ''} onChange={e => setMsBars(Number(e.target.value))} /></div>
                <div className="space-y-1"><Label>Setor / Destino *</Label><Input value={msSector} onChange={e => setMsSector(e.target.value)} /></div>
                <div className="space-y-1"><Label>Motivo</Label><Input value={msReason} onChange={e => setMsReason(e.target.value)} /></div>
              </div>
              <Button onClick={doManualSaida} variant="destructive"><PackageMinus className="h-4 w-4 mr-1" /> Confirmar Saída</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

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
