import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Printer, Tag } from 'lucide-react';
import { colorLabel, PAINT_COLORS } from '@/lib/stockColors';

export default function StockLabels() {
  const [pkgs, setPkgs] = useState<any[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filterPrinted, setFilterPrinted] = useState('all');
  const [filterColor, setFilterColor] = useState('all');
  const [search, setSearch] = useState('');
  const [editingLoc, setEditingLoc] = useState<Record<string, string>>({});

  useEffect(() => { fetch(); }, []);
  const fetch = async () => {
    const { data } = await supabase.from('stock_packages' as any).select('*').eq('status', 'em_estoque').order('received_at', { ascending: false });
    if (data) setPkgs(data as any);
  };

  const filtered = pkgs.filter(p => {
    if (filterPrinted === 'no' && p.label_printed_at) return false;
    if (filterPrinted === 'yes' && !p.label_printed_at) return false;
    if (filterColor !== 'all' && p.color !== filterColor) return false;
    if (search && !`${p.barcode} ${p.item_name} ${p.invoice_number}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const toggleAll = (checked: boolean) => {
    if (checked) setSelected(new Set(filtered.map(p => p.id)));
    else setSelected(new Set());
  };

  const saveLocation = async (id: string) => {
    const val = editingLoc[id];
    if (val === undefined) return;
    await supabase.from('stock_packages' as any).update({ location: val }).eq('id', id);
    setPkgs(pkgs.map(p => p.id === id ? { ...p, location: val } : p));
    toast.success('Endereço atualizado');
    setEditingLoc(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const printSelected = () => {
    if (selected.size === 0) { toast.error('Selecione ao menos um pacote'); return; }
    const ids = Array.from(selected).join(',');
    window.open(`/estoque-etiquetas/imprimir?ids=${ids}`, '_blank');
    // marcar como impresso
    supabase.from('stock_packages' as any).update({ label_printed_at: new Date().toISOString() }).in('id', Array.from(selected));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold">Etiquetas</h1><p className="text-muted-foreground">Imprima etiquetas térmicas dos pacotes</p></div>

      <Card>
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div><Label className="text-xs">Buscar</Label><Input placeholder="Código, item, NF..." value={search} onChange={e => setSearch(e.target.value)} /></div>
          <div><Label className="text-xs">Status etiqueta</Label>
            <Select value={filterPrinted} onValueChange={setFilterPrinted}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="no">Não impressas</SelectItem>
                <SelectItem value="yes">Impressas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Cor</Label>
            <Select value={filterColor} onValueChange={setFilterColor}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button className="w-full" onClick={printSelected}><Printer className="h-4 w-4 mr-1" /> Imprimir ({selected.size})</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Tag className="h-5 w-5" /> Pacotes ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="w-10"><Checkbox checked={selected.size === filtered.length && filtered.length > 0} onCheckedChange={(c) => toggleAll(!!c)} /></TableHead>
              <TableHead>Código</TableHead><TableHead>Item</TableHead><TableHead>Cor</TableHead><TableHead>Barras</TableHead>
              <TableHead>Endereço</TableHead><TableHead>NF</TableHead><TableHead>Recebido</TableHead><TableHead>Etiqueta</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {filtered.length === 0 ? <TableRow><TableCell colSpan={9} className="text-center py-6 text-muted-foreground">Nenhum pacote</TableCell></TableRow>
              : filtered.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell><Checkbox checked={selected.has(p.id)} onCheckedChange={(c) => { const n = new Set(selected); c ? n.add(p.id) : n.delete(p.id); setSelected(n); }} /></TableCell>
                  <TableCell className="font-mono text-xs">{p.barcode}</TableCell>
                  <TableCell>{p.item_name} <span className="text-muted-foreground text-xs">({Number(p.size_meters).toFixed(3)}m)</span></TableCell>
                  <TableCell>{colorLabel(p.color)}</TableCell>
                  <TableCell className="font-bold">{p.bars_quantity}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Input className="h-8 w-32" value={editingLoc[p.id] ?? p.location ?? ''} onChange={e => setEditingLoc({ ...editingLoc, [p.id]: e.target.value })} />
                      {editingLoc[p.id] !== undefined && editingLoc[p.id] !== p.location && <Button size="sm" variant="outline" onClick={() => saveLocation(p.id)}>OK</Button>}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{p.invoice_number}</TableCell>
                  <TableCell className="text-xs">{new Date(p.received_at).toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell>{p.label_printed_at ? <Badge variant="secondary" className="text-xs">Impressa</Badge> : <Badge variant="outline" className="text-xs">Pendente</Badge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
