import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Package, Edit, AlertTriangle, Lock, Unlock } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type Invoice = Database['public']['Tables']['invoices']['Row'];
type InvoiceItem = Database['public']['Tables']['invoice_items']['Row'];

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Microtexturizado' },
];

export default function Receiving() {
  const { user, isAdmin } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [packages, setPackages] = useState(0);
  const [barsPerPackage, setBarsPerPackage] = useState(0);
  const [returnInvoiceNumber, setReturnInvoiceNumber] = useState('');
  const [isScrap, setIsScrap] = useState(false);
  const [keepReturnInvoice, setKeepReturnInvoice] = useState(false);
  const [filters, setFilters] = useState({ search: '', painting_company: '' });
  const [receivingHistory, setReceivingHistory] = useState<any[]>([]);

  // Edit state
  const [editingEntry, setEditingEntry] = useState<any>(null);
  const [editPackages, setEditPackages] = useState(0);
  const [editBarsPerPackage, setEditBarsPerPackage] = useState(0);
  const [editReturnInvoice, setEditReturnInvoice] = useState('');
  const [editIsScrap, setEditIsScrap] = useState(false);

  useEffect(() => {
    fetchInvoices();
    fetchHistory();
  }, []);

  const fetchInvoices = async () => {
    const { data } = await supabase.from('invoices').select('*').in('status', ['enviada', 'em_andamento']).order('invoice_date', { ascending: false });
    if (data) setInvoices(data);
  };

  const fetchHistory = async () => {
    const { data } = await supabase.from('receiving_entries').select('*, invoice_items(item_name, color, size_meters), invoices(invoice_number, company)').order('created_at', { ascending: false }).limit(50);
    if (data) setReceivingHistory(data);
  };

  const fetchInvoiceItems = async (invoiceId: string) => {
    const { data } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId).gt('pending_quantity', 0);
    if (data) setInvoiceItems(data);
  };

  const handleInvoiceSelect = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    setSelectedItemId('');
    fetchInvoiceItems(invoiceId);
  };

  const handleReceive = async () => {
    if (!user || !selectedItemId || packages <= 0 || barsPerPackage <= 0 || !returnInvoiceNumber.trim()) {
      toast.error('Preencha todos os campos, incluindo o número da nota de retorno.');
      return;
    }

    const totalBarsCalc = packages * barsPerPackage;
    const item = invoiceItems.find(i => i.id === selectedItemId);
    if (!item) return;

    try {
      await supabase.from('receiving_entries').insert({
        invoice_item_id: selectedItemId,
        invoice_id: selectedInvoiceId,
        packages,
        bars_per_package: barsPerPackage,
        total_bars: totalBarsCalc,
        created_by: user.id,
        return_invoice_number: returnInvoiceNumber.trim(),
        is_scrap: isScrap,
      } as any);

      const newReceived = item.received_quantity + totalBarsCalc;
      const newPending = item.bar_quantity - newReceived;

      await supabase.from('invoice_items').update({
        received_quantity: newReceived,
        pending_quantity: Math.max(0, newPending),
      }).eq('id', selectedItemId);

      await updateInvoiceStatus(selectedInvoiceId, selectedItemId, newReceived, newPending);

      const label = isScrap ? 'sucateadas' : 'recebidas';
      toast.success(`${totalBarsCalc} barras ${label} com sucesso!`);
      resetForm();
      fetchInvoiceItems(selectedInvoiceId);
      fetchInvoices();
      fetchHistory();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao registrar recebimento');
    }
  };

  const updateInvoiceStatus = async (invoiceId: string, updatedItemId: string, newReceived: number, newPending: number) => {
    const { data: allItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId);
    if (allItems) {
      const updatedItems = allItems.map(i =>
        i.id === updatedItemId ? { ...i, received_quantity: newReceived, pending_quantity: Math.max(0, newPending) } : i
      );
      const allReceived = updatedItems.every(i => i.pending_quantity <= 0);
      const someReceived = updatedItems.some(i => i.received_quantity > 0);
      const newStatus = allReceived ? 'recebida' : someReceived ? 'em_andamento' : 'enviada';
      await supabase.from('invoices').update({ status: newStatus as any }).eq('id', invoiceId);
    }
  };

  const resetForm = () => {
    setPackages(0);
    setBarsPerPackage(0);
    if (!keepReturnInvoice) {
      setReturnInvoiceNumber('');
    }
    setIsScrap(false);
    setSelectedItemId('');
  };

  const handleEditOpen = (entry: any) => {
    setEditingEntry(entry);
    setEditPackages(entry.packages);
    setEditBarsPerPackage(entry.bars_per_package);
    setEditReturnInvoice(entry.return_invoice_number || '');
    setEditIsScrap(entry.is_scrap || false);
  };

  const handleEditSave = async () => {
    if (!editingEntry || editPackages <= 0 || editBarsPerPackage <= 0) {
      toast.error('Valores inválidos.');
      return;
    }

    const oldTotal = editingEntry.total_bars;
    const newTotal = editPackages * editBarsPerPackage;
    const diff = newTotal - oldTotal;

    try {
      await supabase.from('receiving_entries').update({
        packages: editPackages,
        bars_per_package: editBarsPerPackage,
        total_bars: newTotal,
        return_invoice_number: editReturnInvoice,
        is_scrap: editIsScrap,
      } as any).eq('id', editingEntry.id);

      // Adjust item quantities
      const { data: item } = await supabase.from('invoice_items').select('*').eq('id', editingEntry.invoice_item_id).single();
      if (item) {
        const newReceived = item.received_quantity + diff;
        const newPending = item.bar_quantity - newReceived;
        await supabase.from('invoice_items').update({
          received_quantity: Math.max(0, newReceived),
          pending_quantity: Math.max(0, newPending),
        }).eq('id', item.id);

        await updateInvoiceStatus(editingEntry.invoice_id, item.id, Math.max(0, newReceived), Math.max(0, newPending));
      }

      toast.success('Lançamento atualizado com sucesso!');
      setEditingEntry(null);
      fetchHistory();
      fetchInvoices();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao atualizar');
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    if (filters.search && !inv.invoice_number.toLowerCase().includes(filters.search.toLowerCase()) &&
      !inv.company.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.painting_company && !inv.painting_company.toLowerCase().includes(filters.painting_company.toLowerCase())) return false;
    return true;
  });

  const totalBars = packages * barsPerPackage;
  const selectedItem = invoiceItems.find(i => i.id === selectedItemId);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Recebimentos</h1>
        <p className="text-muted-foreground">Registre o recebimento de barras pintadas</p>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="h-5 w-5" /> Novo Recebimento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Filtrar Notas</Label>
                <Input placeholder="Buscar por nº da nota ou empresa..."
                  value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Empresa de Pintura</Label>
                <Input placeholder="Filtrar por empresa de pintura..."
                  value={filters.painting_company} onChange={(e) => setFilters({ ...filters, painting_company: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Selecionar Nota</Label>
                <Select value={selectedInvoiceId} onValueChange={handleInvoiceSelect}>
                  <SelectTrigger><SelectValue placeholder="Selecione uma nota" /></SelectTrigger>
                  <SelectContent>
                    {filteredInvoices.map(inv => (
                      <SelectItem key={inv.id} value={inv.id}>
                        NF {inv.invoice_number} - {inv.company} ({inv.painting_company})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Selecionar Item</Label>
                <Select value={selectedItemId} onValueChange={setSelectedItemId} disabled={!selectedInvoiceId}>
                  <SelectTrigger><SelectValue placeholder="Selecione um item" /></SelectTrigger>
                  <SelectContent>
                    {invoiceItems.map(item => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.item_name} - {PAINT_COLORS.find(c => c.value === item.color)?.label} ({item.pending_quantity} pendentes)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {selectedItem && (
              <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
                <p><strong>Perfil:</strong> {selectedItem.item_name}</p>
                <p><strong>Cor:</strong> {PAINT_COLORS.find(c => c.value === selectedItem.color)?.label}</p>
                <p><strong>Total de Barras:</strong> {selectedItem.bar_quantity}</p>
                <p><strong>Já Recebidas:</strong> {selectedItem.received_quantity}</p>
                <p><strong>Pendentes:</strong> {selectedItem.pending_quantity}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Nº Nota de Retorno *</Label>
                <Input placeholder="Número da nota de retorno..."
                  value={returnInvoiceNumber} onChange={(e) => setReturnInvoiceNumber(e.target.value)} />
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch checked={keepReturnInvoice} onCheckedChange={(checked) => {
                  setKeepReturnInvoice(checked);
                  if (!checked) setReturnInvoiceNumber('');
                }} />
                <Label className="flex items-center gap-2">
                  {keepReturnInvoice ? <Lock className="h-4 w-4 text-primary" /> : <Unlock className="h-4 w-4 text-muted-foreground" />}
                  Manter Nota {keepReturnInvoice && <Badge variant="outline" className="text-xs">Fixo</Badge>}
                </Label>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch checked={isScrap} onCheckedChange={setIsScrap} />
                <Label className="flex items-center gap-2">
                  <AlertTriangle className={`h-4 w-4 ${isScrap ? 'text-destructive' : 'text-muted-foreground'}`} />
                  Sucateio {isScrap && <Badge variant="destructive" className="text-xs">Sucata</Badge>}
                </Label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Qtd de Pacotes</Label>
                <Input type="number" min={0} value={packages || ''} onChange={(e) => setPackages(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Barras por Pacote</Label>
                <Input type="number" min={0} value={barsPerPackage || ''} onChange={(e) => setBarsPerPackage(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Total de Barras</Label>
                <div className="h-10 flex items-center px-3 bg-muted rounded-md font-bold text-lg">
                  {totalBars}
                </div>
              </div>
            </div>

            <Button onClick={handleReceive} disabled={!selectedItemId || totalBars <= 0} className="w-full md:w-auto">
              {isScrap ? 'Confirmar Sucateio' : 'Confirmar Recebimento'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Histórico de Recebimentos</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Nota Envio</TableHead>
                  <TableHead>Nota Retorno</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Cor</TableHead>
                  <TableHead>Pacotes</TableHead>
                  <TableHead>Barras/Pct</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Tipo</TableHead>
                  {isAdmin && <TableHead>Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {receivingHistory.length === 0 ? (
                  <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Nenhum recebimento registrado</TableCell></TableRow>
                ) : receivingHistory.map(entry => (
                  <TableRow key={entry.id}>
                    <TableCell>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell>{entry.invoices?.invoice_number}</TableCell>
                    <TableCell>{entry.return_invoice_number || '-'}</TableCell>
                    <TableCell>{entry.invoice_items?.item_name}</TableCell>
                    <TableCell>{PAINT_COLORS.find(c => c.value === entry.invoice_items?.color)?.label}</TableCell>
                    <TableCell>{entry.packages}</TableCell>
                    <TableCell>{entry.bars_per_package}</TableCell>
                    <TableCell className="font-bold">{entry.total_bars}</TableCell>
                    <TableCell>
                      {entry.is_scrap ? (
                        <Badge variant="destructive" className="text-xs">Sucata</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">Normal</Badge>
                      )}
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => handleEditOpen(entry)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={!!editingEntry} onOpenChange={(open) => !open && setEditingEntry(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Lançamento</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nº Nota de Retorno</Label>
              <Input value={editReturnInvoice} onChange={e => setEditReturnInvoice(e.target.value)} />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={editIsScrap} onCheckedChange={setEditIsScrap} />
              <Label>Sucateio</Label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Qtd Pacotes</Label>
                <Input type="number" min={1} value={editPackages} onChange={e => setEditPackages(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Barras/Pacote</Label>
                <Input type="number" min={1} value={editBarsPerPackage} onChange={e => setEditBarsPerPackage(Number(e.target.value))} />
              </div>
            </div>
            <div className="p-3 bg-muted rounded-md text-center">
              <p className="text-sm text-muted-foreground">Total de Barras</p>
              <p className="text-2xl font-bold">{editPackages * editBarsPerPackage}</p>
            </div>
            <Button onClick={handleEditSave} className="w-full">Salvar Alterações</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
