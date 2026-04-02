import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Search, Package } from 'lucide-react';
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
  const [filters, setFilters] = useState({ search: '', company: '', painting_company: '', color: '', status: '' });
  const [receivingHistory, setReceivingHistory] = useState<any[]>([]);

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
    if (!user || !selectedItemId || packages <= 0 || barsPerPackage <= 0) {
      toast.error('Preencha todos os campos corretamente.');
      return;
    }

    const totalBars = packages * barsPerPackage;
    const item = invoiceItems.find(i => i.id === selectedItemId);
    if (!item) return;

    try {
      // Insert receiving entry
      await supabase.from('receiving_entries').insert({
        invoice_item_id: selectedItemId,
        invoice_id: selectedInvoiceId,
        packages,
        bars_per_package: barsPerPackage,
        total_bars: totalBars,
        created_by: user.id,
      });

      // Update item quantities
      const newReceived = item.received_quantity + totalBars;
      const newPending = item.bar_quantity - newReceived;

      await supabase.from('invoice_items').update({
        received_quantity: newReceived,
        pending_quantity: Math.max(0, newPending),
      }).eq('id', selectedItemId);

      // Check if all items of the invoice are fully received
      const { data: allItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', selectedInvoiceId);
      if (allItems) {
        const updatedItems = allItems.map(i =>
          i.id === selectedItemId ? { ...i, received_quantity: newReceived, pending_quantity: Math.max(0, newPending) } : i
        );
        const allReceived = updatedItems.every(i => i.pending_quantity <= 0);
        const someReceived = updatedItems.some(i => i.received_quantity > 0);

        const newStatus = allReceived ? 'recebida' : someReceived ? 'em_andamento' : 'enviada';
        await supabase.from('invoices').update({ status: newStatus as any }).eq('id', selectedInvoiceId);
      }

      toast.success(`${totalBars} barras recebidas com sucesso!`);
      setPackages(0);
      setBarsPerPackage(0);
      setSelectedItemId('');
      fetchInvoiceItems(selectedInvoiceId);
      fetchInvoices();
      fetchHistory();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao registrar recebimento');
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    if (filters.search && !inv.invoice_number.toLowerCase().includes(filters.search.toLowerCase()) &&
      !inv.company.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.company && !inv.company.toLowerCase().includes(filters.company.toLowerCase())) return false;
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
              Confirmar Recebimento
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Nota</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Cor</TableHead>
                <TableHead>Pacotes</TableHead>
                <TableHead>Barras/Pacote</TableHead>
                <TableHead>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receivingHistory.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Nenhum recebimento registrado</TableCell></TableRow>
              ) : receivingHistory.map(entry => (
                <TableRow key={entry.id}>
                  <TableCell>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell>{entry.invoices?.invoice_number}</TableCell>
                  <TableCell>{entry.invoice_items?.item_name}</TableCell>
                  <TableCell>{PAINT_COLORS.find(c => c.value === entry.invoice_items?.color)?.label}</TableCell>
                  <TableCell>{entry.packages}</TableCell>
                  <TableCell>{entry.bars_per_package}</TableCell>
                  <TableCell className="font-bold">{entry.total_bars}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
