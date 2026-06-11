import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ScanLine, Filter, X } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

export default function StockInventory() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [current, setCurrent] = useState(0);
  const [newQty, setNewQty] = useState<number | ''>('');
  const [history, setHistory] = useState<any[]>([]);

  const [histSearch, setHistSearch] = useState('');
  const [histDateFrom, setHistDateFrom] = useState('');
  const [histDateTo, setHistDateTo] = useState('');
  const [histSize, setHistSize] = useState('');
  const [histColor, setHistColor] = useState('');
  const [histQtyMin, setHistQtyMin] = useState('');
  const [histQtyMax, setHistQtyMax] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showHistory, setShowHistory] = useState(true);

  useEffect(() => { (async () => {
    const { data } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)').order('name');
    setItems(data || []);
    fetchHistory();
  })(); }, []);

  useEffect(() => { (async () => {
    if (!selectedItem || !size || !color) { setCurrent(0); return; }
    const { data } = await supabase.from('stock_balances' as any)
      .select('bars_quantity').eq('item_name', selectedItem.name)
      .eq('size_meters', Number(size)).eq('color', color).maybeSingle();
    setCurrent(Number((data as any)?.bars_quantity || 0));
  })(); }, [selectedItem, size, color]);

  const fetchHistory = async () => {
    const { data } = await supabase.from('stock_inventories' as any).select('*').order('created_at', { ascending: false }).limit(200);
    setHistory((data as any) || []);
  };

  const filteredHistory = useMemo(() => {
    return history.filter(r => {
      if (histSearch) {
        const s = histSearch.toLowerCase();
        const num = String(r.inv_number || '').toLowerCase();
        if (!num.includes(s) && !r.item_name.toLowerCase().includes(s) && !(r.user_name || '').toLowerCase().includes(s)) return false;
      }
      if (histDateFrom && new Date(r.created_at) < new Date(histDateFrom)) return false;
      if (histDateTo && new Date(r.created_at) > new Date(histDateTo + 'T23:59:59')) return false;
      if (histSize && String(Number(r.size_meters).toFixed(3)) !== String(Number(histSize).toFixed(3))) return false;
      if (histColor && r.color !== histColor) return false;
      if (histQtyMin && Math.abs(r.diff) < Number(histQtyMin)) return false;
      if (histQtyMax && Math.abs(r.diff) > Number(histQtyMax)) return false;
      return true;
    });
  }, [history, histSearch, histDateFrom, histDateTo, histSize, histColor, histQtyMin, histQtyMax]);

  const hasFilters = histSearch || histDateFrom || histDateTo || histSize || histColor || histQtyMin || histQtyMax;
  const filteredItems = useMemo(() =>
    itemSearch.length < 2 ? [] : items.filter(i => i.name.toLowerCase().includes(itemSearch.toLowerCase())).slice(0, 8)
  , [items, itemSearch]);

  const diff = (typeof newQty === 'number' ? newQty : 0) - current;

  const handleSubmit = async () => {
    if (!selectedItem || !size || !color || typeof newQty !== 'number' || newQty < 0) {
      toast.error('Preencha todos os campos.'); return;
    }
    if (diff === 0) { toast.error('Nova quantidade igual à atual.'); return; }
    const { data: invNum } = await supabase.rpc('next_stock_inventory_number' as any);
    const userName = user?.email || '';
    const { data: inv, error } = await supabase.from('stock_inventories' as any).insert({
      inv_number: invNum,
      item_name: selectedItem.name,
      size_meters: Number(size),
      color,
      catalog_item_id: selectedItem.id,
      previous_qty: current,
      new_qty: newQty,
      diff,
      user_id: user?.id,
      user_name: userName,
    }).select().single();
    if (error || !inv) { toast.error(error?.message || 'Erro'); return; }

    if (diff > 0) {
      const { data: entryNum } = await supabase.rpc('next_stock_entry_number' as any);
      const { error: eErr } = await supabase.from('stock_entries' as any).insert({
        entry_number: entryNum,
        item_name: selectedItem.name, size_meters: Number(size), color, catalog_item_id: selectedItem.id,
        packages_qty: 1, bars_per_package: diff, total_bars: diff,
        source: 'inventario', inventory_id: (inv as any).id,
        user_id: user?.id, user_name: userName,
      });
      if (eErr) { toast.error('Inventário criado, mas falha ao gerar entrada: ' + eErr.message); return; }
    } else {
      const out = -diff;
      const { data: exitNum } = await supabase.rpc('next_stock_exit_number' as any);
      const { error: xErr } = await supabase.from('stock_exits' as any).insert({
        exit_number: exitNum,
        item_name: selectedItem.name, size_meters: Number(size), color, catalog_item_id: selectedItem.id,
        packages_qty: 1, bars_per_package: out, total_bars: out,
        source: 'inventario', inventory_id: (inv as any).id,
        user_id: user?.id, user_name: userName,
      });
      if (xErr) { toast.error('Inventário criado, mas falha ao gerar saída: ' + xErr.message); return; }
    }

    toast.success(`Inventário ${invNum} registrado (${diff > 0 ? '+' : ''}${diff} barras).`);
    setSelectedItem(null); setItemSearch(''); setSize(''); setColor(''); setNewQty(''); setCurrent(0);
    fetchHistory();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Inventário de Estoque</h1>
        <p className="text-muted-foreground">Ajuste o saldo de um item para a quantidade contada. Não pode ser revertido.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Novo Inventário</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 relative">
            <Label>Item</Label>
            <Input placeholder="Digite ao menos 2 letras..." value={selectedItem ? selectedItem.name : itemSearch}
              onChange={e => { setItemSearch(e.target.value); setSelectedItem(null); setSize(''); }} />
            {!selectedItem && filteredItems.length > 0 && (
              <div className="absolute z-10 bg-popover border rounded-md mt-1 w-full max-h-60 overflow-y-auto shadow-lg">
                {filteredItems.map(i => (
                  <button key={i.id} type="button" onClick={() => { setSelectedItem(i); setItemSearch(''); }}
                    className="w-full text-left px-3 py-2 hover:bg-accent text-sm">{i.name}</button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Tamanho</Label>
              <Select value={size} onValueChange={setSize} disabled={!selectedItem}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {selectedItem?.item_sizes?.map((s: any) => (
                    <SelectItem key={s.id} value={String(Number(s.size_meters))}>{Number(s.size_meters).toFixed(3)} m</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Cor</Label>
              <Select value={color} onValueChange={setColor}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-2"><Label>Quantidade atual</Label><div className="h-10 px-3 flex items-center rounded-md border bg-muted/30 font-bold">{current} barras</div></div>
            <div className="space-y-2"><Label>Nova quantidade</Label><Input type="number" min="0" value={newQty} onChange={e => setNewQty(e.target.value === '' ? '' : Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Ajuste</Label>
              <div className={`h-10 px-3 flex items-center rounded-md border font-bold ${diff > 0 ? 'text-green-600 bg-green-500/10' : diff < 0 ? 'text-destructive bg-destructive/10' : ''}`}>{diff > 0 ? '+' : ''}{diff} barras</div>
            </div>
          </div>

          <Button onClick={handleSubmit} className="w-full"><ScanLine className="h-4 w-4 mr-1" />Registrar Inventário</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg">Histórico de Inventários</CardTitle>
            <div className="flex gap-2">
              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={() => { setHistSearch(''); setHistDateFrom(''); setHistDateTo(''); setHistSize(''); setHistColor(''); setHistQtyMin(''); setHistQtyMax(''); }}>
                  <X className="h-4 w-4 mr-1" /> Limpar
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)}>
                <Filter className="h-4 w-4 mr-1" /> Filtros {hasFilters && <Badge variant="secondary" className="ml-1 text-xs">Ativo</Badge>}
              </Button>
              <Button variant={showHistory ? "default" : "outline"} size="sm" onClick={() => setShowHistory(!showHistory)}>
                {showHistory ? 'Ocultar Histórico' : 'Visualizar Histórico'}
              </Button>
            </div>
          </div>
        </CardHeader>
        {showFilters && showHistory && (
          <CardContent className="pt-0 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-1"><Label className="text-xs">Buscar (nº, item, usuário)</Label><Input placeholder="Buscar..." value={histSearch} onChange={e => setHistSearch(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Data Início</Label><Input type="date" value={histDateFrom} onChange={e => setHistDateFrom(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Data Fim</Label><Input type="date" value={histDateTo} onChange={e => setHistDateTo(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Tamanho</Label><Input type="number" step="0.001" placeholder="Ex: 5.9" value={histSize} onChange={e => setHistSize(e.target.value)} /></div>
              <div className="space-y-1">
                <Label className="text-xs">Cor</Label>
                <Select value={histColor} onValueChange={v => setHistColor(v === '__all' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todas</SelectItem>
                    {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label className="text-xs">Qtd mínima</Label><Input type="number" min={0} placeholder="Mín" value={histQtyMin} onChange={e => setHistQtyMin(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Qtd máxima</Label><Input type="number" min={0} placeholder="Máx" value={histQtyMax} onChange={e => setHistQtyMax(e.target.value)} /></div>
            </div>
          </CardContent>
        )}
        {showHistory && (
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nº</TableHead><TableHead>Data / Hora</TableHead><TableHead>Usuário</TableHead>
                    <TableHead>Item</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead>
                    <TableHead>Anterior</TableHead><TableHead>Novo</TableHead><TableHead>Ajuste</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.length === 0 ? (
                    <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Nenhum inventário encontrado</TableCell></TableRow>
                  ) : filteredHistory.map(r => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono font-bold">#{r.inv_number}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{new Date(r.created_at).toLocaleDateString('pt-BR')} {new Date(r.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</TableCell>
                      <TableCell className="text-sm">{r.user_name || '-'}</TableCell>
                      <TableCell>{r.item_name}</TableCell>
                      <TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell>
                      <TableCell>{colorLabel(r.color)}</TableCell>
                      <TableCell>{r.previous_qty}</TableCell>
                      <TableCell className="font-bold">{r.new_qty}</TableCell>
                      <TableCell>
                        <Badge className={r.diff > 0 ? 'bg-green-500/10 text-green-700 border-green-300' : 'bg-destructive/10 text-destructive border-destructive/30'}>
                          {r.diff > 0 ? '+' : ''}{r.diff}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
