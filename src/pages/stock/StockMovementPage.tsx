import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Edit, Trash2, Plus, Filter, X } from 'lucide-react';
import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

interface Props {
  mode: 'entrada' | 'saida';
}

export default function StockMovementPage({ mode }: Props) {
  const { user, isAdmin } = useAuth();
  const title = mode === 'entrada' ? 'Entrada de Estoque' : 'Saída de Estoque';
  const tableName = mode === 'entrada' ? 'stock_entries' : 'stock_exits';
  const numFn = mode === 'entrada' ? 'next_stock_entry_number' : 'next_stock_exit_number';
  const numField = mode === 'entrada' ? 'entry_number' : 'exit_number';

  const [items, setItems] = useState<any[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [size, setSize] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [packagesQty, setPackagesQty] = useState<number>(0);
  const [barsPerPkg, setBarsPerPkg] = useState<number>(0);
  const [available, setAvailable] = useState<number>(0);
  const [history, setHistory] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);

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

  useEffect(() => {
    if (mode === 'saida' && selectedItem && size && color) {
      (async () => {
        const { data } = await supabase.from('stock_balances' as any)
          .select('bars_quantity')
          .eq('item_name', selectedItem.name)
          .eq('size_meters', Number(size))
          .eq('color', color)
          .maybeSingle();
        setAvailable(Number((data as any)?.bars_quantity || 0));
      })();
    } else setAvailable(0);
  }, [selectedItem, size, color, mode]);

  const fetchHistory = async () => {
    const { data } = await supabase.from(tableName as any).select('*').order('created_at', { ascending: false }).limit(200);
    setHistory((data as any) || []);
  };

  const filteredItems = useMemo(() =>
    itemSearch.length < 2 ? [] : items.filter(i => i.name.toLowerCase().includes(itemSearch.toLowerCase())).slice(0, 8)
  , [items, itemSearch]);

  const filteredHistory = useMemo(() => {
    return history.filter(r => {
      if (histSearch) {
        const s = histSearch.toLowerCase();
        const num = String(r[numField] || '').toLowerCase();
        if (!num.includes(s) && !r.item_name.toLowerCase().includes(s) && !(r.user_name || '').toLowerCase().includes(s)) return false;
      }
      if (histDateFrom && new Date(r.created_at) < new Date(histDateFrom)) return false;
      if (histDateTo && new Date(r.created_at) > new Date(histDateTo + 'T23:59:59')) return false;
      if (histSize && String(Number(r.size_meters).toFixed(3)) !== String(Number(histSize).toFixed(3))) return false;
      if (histColor && r.color !== histColor) return false;
      if (histQtyMin && r.total_bars < Number(histQtyMin)) return false;
      if (histQtyMax && r.total_bars > Number(histQtyMax)) return false;
      return true;
    });
  }, [history, histSearch, histDateFrom, histDateTo, histSize, histColor, histQtyMin, histQtyMax]);

  const hasFilters = histSearch || histDateFrom || histDateTo || histSize || histColor || histQtyMin || histQtyMax;

  const total = packagesQty * barsPerPkg;

  const handleSubmit = async () => {
    if (!selectedItem || !size || !color || packagesQty <= 0 || barsPerPkg <= 0) {
      toast.error('Preencha todos os campos.');
      return;
    }
    if (mode === 'saida' && total > available) {
      toast.error(`Saldo insuficiente. Disponível: ${available} barras.`);
      return;
    }
    const { data: num } = await supabase.rpc(numFn as any);
    const userName = user?.email || '';
    const row: any = {
      [numField]: num,
      item_name: selectedItem.name,
      size_meters: Number(size),
      color,
      catalog_item_id: selectedItem.id,
      packages_qty: packagesQty,
      bars_per_package: barsPerPkg,
      total_bars: total,
      source: 'manual',
      user_id: user?.id,
      user_name: userName,
    };
    const { error } = await supabase.from(tableName as any).insert(row);
    if (error) { toast.error(error.message); return; }
    toast.success(`${mode === 'entrada' ? 'Entrada' : 'Saída'} ${num} registrada (${total} barras).`);
    setSelectedItem(null); setItemSearch(''); setSize(''); setColor(''); setPackagesQty(0); setBarsPerPkg(0);
    fetchHistory();
  };

  const handleEditSave = async () => {
    if (!editing) return;
    const newTotal = editing.packages_qty * editing.bars_per_package;
    const { error } = await supabase.from(tableName as any).update({
      item_name: editing.item_name, size_meters: editing.size_meters, color: editing.color,
      packages_qty: editing.packages_qty, bars_per_package: editing.bars_per_package, total_bars: newTotal,
    }).eq('id', editing.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Atualizado.');
    setEditing(null); fetchHistory();
  };

  const handleDelete = async (row: any) => {
    if (!confirm(`Excluir ${mode === 'entrada' ? 'entrada' : 'saída'} #${row[numField]}?`)) return;
    const { error } = await supabase.from(tableName as any).delete().eq('id', row.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Excluído.');
    fetchHistory();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        <p className="text-muted-foreground">{mode === 'entrada' ? 'Lance manualmente entradas de estoque.' : 'Registre saídas manuais do estoque.'}</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Nova {mode === 'entrada' ? 'Entrada' : 'Saída'}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 relative">
            <Label>Item</Label>
            <Input placeholder="Digite ao menos 2 letras..." value={selectedItem ? selectedItem.name : itemSearch}
              onChange={e => { setItemSearch(e.target.value); setSelectedItem(null); setSize(''); }} />
            {!selectedItem && filteredItems.length > 0 && (
              <div className="absolute z-10 bg-popover border rounded-md mt-1 w-full max-h-60 overflow-y-auto shadow-lg">
                {filteredItems.map(i => (
                  <button key={i.id} type="button" onClick={() => { setSelectedItem(i); setItemSearch(''); }}
                    className="w-full text-left px-3 py-2 hover:bg-accent text-sm">{i.name} <span className="text-muted-foreground">({i.extrusora})</span></button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            {mode === 'saida' && (
              <div className="space-y-2">
                <Label>Disponível em estoque</Label>
                <div className="h-10 px-3 flex items-center rounded-md border bg-muted/30 font-bold">{available} barras</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-2"><Label>Pacotes</Label><Input type="number" value={packagesQty || ''} onChange={e => setPackagesQty(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Barras / Pacote</Label><Input type="number" value={barsPerPkg || ''} onChange={e => setBarsPerPkg(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Total</Label><div className="h-10 px-3 flex items-center rounded-md border bg-primary/5 font-bold text-lg">{total} barras</div></div>
          </div>

          <Button onClick={handleSubmit} className="w-full"><Plus className="h-4 w-4 mr-1" />Lançar {mode === 'entrada' ? 'Entrada' : 'Saída'}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg">Histórico de {mode === 'entrada' ? 'Entradas' : 'Saídas'}</CardTitle>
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
                    <TableHead>Pacotes</TableHead><TableHead>Barras/Pct</TableHead><TableHead>Total</TableHead>
                    <TableHead>Origem</TableHead><TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.length === 0 ? (
                    <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">Nenhum registro encontrado</TableCell></TableRow>
                  ) : filteredHistory.map(r => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono font-bold">#{r[numField]}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{new Date(r.created_at).toLocaleDateString('pt-BR')} {new Date(r.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</TableCell>
                      <TableCell className="text-sm">{r.user_name || '-'}</TableCell>
                      <TableCell>{r.item_name}</TableCell>
                      <TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell>
                      <TableCell>{colorLabel(r.color)}</TableCell>
                      <TableCell>{r.packages_qty}</TableCell>
                      <TableCell>{r.bars_per_package}</TableCell>
                      <TableCell className="font-bold">{r.total_bars}</TableCell>
                      <TableCell>{r.source === 'inventario' ? <Badge variant="secondary">Inventário</Badge> : <Badge variant="outline">Manual</Badge>}</TableCell>
                      <TableCell className="text-right">
                        {isAdmin && r.source !== 'inventario' && (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => setEditing({ ...r })}><Edit className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(r)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        )}
      </Card>

      <Dialog open={!!editing} onOpenChange={v => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar #{editing?.[numField]}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="space-y-2"><Label>Item</Label><Input value={editing.item_name} onChange={e => setEditing({ ...editing, item_name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2"><Label>Tamanho</Label><Input type="number" step="0.001" value={editing.size_meters} onChange={e => setEditing({ ...editing, size_meters: Number(e.target.value) })} /></div>
                <div className="space-y-2">
                  <Label>Cor</Label>
                  <Select value={editing.color} onValueChange={v => setEditing({ ...editing, color: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2"><Label>Pacotes</Label><Input type="number" value={editing.packages_qty} onChange={e => setEditing({ ...editing, packages_qty: Number(e.target.value) })} /></div>
                <div className="space-y-2"><Label>Barras/Pacote</Label><Input type="number" value={editing.bars_per_package} onChange={e => setEditing({ ...editing, bars_per_package: Number(e.target.value) })} /></div>
              </div>
              <Button onClick={handleEditSave} className="w-full">Salvar</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
