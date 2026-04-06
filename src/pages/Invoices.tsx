import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Eye, Search } from 'lucide-react';
import { formatDateBR } from '@/lib/dateUtils';
import type { Database } from '@/integrations/supabase/types';

type Invoice = Database['public']['Tables']['invoices']['Row'];
type InvoiceItem = Database['public']['Tables']['invoice_items']['Row'];
type CatalogItem = Database['public']['Tables']['items_catalog']['Row'] & { item_sizes: { id: string; size_meters: number }[] };
type PaintColor = Database['public']['Enums']['paint_color'];

const PAINT_COLORS: { value: PaintColor; label: string }[] = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Microtexturizado' },
];

const statusLabels: Record<string, string> = {
  enviada: 'Enviada',
  em_andamento: 'Em Andamento',
  recebida: 'Recebida',
};

export default function Invoices() {
  const { user, isAdmin } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  // Form state
  const [form, setForm] = useState({
    invoice_number: '',
    invoice_date: new Date().toISOString().split('T')[0],
    company: '',
    painting_company: '',
  });

  // Items being added to the invoice
  const [newItems, setNewItems] = useState<{
    catalog_item_id: string;
    item_name: string;
    color: PaintColor;
    size_meters: number;
    weight: number;
    bar_quantity: number;
    theoretical_weight: number;
  }[]>([]);

  const [itemSearches, setItemSearches] = useState<Record<number, string>>({});
  const [activeSearchIndex, setActiveSearchIndex] = useState<number | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    fetchInvoices();
    fetchCatalogItems();
  }, []);

  const fetchInvoices = async () => {
    const { data, error } = await supabase.from('invoices').select('*').order('created_at', { ascending: false });
    if (error) toast.error('Erro ao carregar notas');
    else setInvoices(data || []);
    setLoading(false);
  };

  const fetchCatalogItems = async () => {
    const { data } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)');
    if (data) setCatalogItems(data as CatalogItem[]);
  };

  const fetchInvoiceItems = async (invoiceId: string) => {
    const { data } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId);
    if (data) setInvoiceItems(data);
  };

  const calcDivergenceIndex = (weight: number, sizeMt: number, barQty: number, theoWeight: number) => {
    const theoreticalTotalWeight = sizeMt * barQty * theoWeight;
    if (theoreticalTotalWeight === 0) return { theoreticalTotalWeight: 0, divergenceIndex: 0 };
    const divergenceIndex = ((weight / theoreticalTotalWeight) - 1) * 100;
    return { theoreticalTotalWeight, divergenceIndex };
  };

  const addItemToList = () => {
    setNewItems([...newItems, {
      catalog_item_id: '',
      item_name: '',
      color: 'branca',
      size_meters: 0,
      weight: 0,
      bar_quantity: 0,
      theoretical_weight: 0,
    }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...newItems];
    (updated[index] as any)[field] = value;

    // If selecting a catalog item, fill name and theoretical weight
    if (field === 'catalog_item_id') {
      const cat = catalogItems.find(c => c.id === value);
      if (cat) {
        updated[index].item_name = cat.name;
        updated[index].theoretical_weight = Number(cat.theoretical_weight);
      }
    }

    setNewItems(updated);
  };

  const removeItem = (index: number) => {
    setNewItems(newItems.filter((_, i) => i !== index));
  };

  const getTotalWeight = () => newItems.reduce((sum, item) => sum + Number(item.weight), 0);

  const getTotalDivergence = () => {
    const items = newItems.filter(i => i.weight > 0 && i.size_meters > 0 && i.bar_quantity > 0 && i.theoretical_weight > 0);
    if (items.length === 0) return 0;
    const total = items.reduce((sum, item) => {
      const { divergenceIndex } = calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight);
      return sum + divergenceIndex;
    }, 0);
    return total / items.length;
  };

  const handleSaveInvoice = async () => {
    if (!user) return;
    if (newItems.length === 0) {
      toast.error('Adicione pelo menos um item à nota.');
      return;
    }

    const totalWeight = getTotalWeight();
    const totalDivergence = getTotalDivergence();

    try {
      if (editingInvoice) {
        // Update invoice
        await supabase.from('invoices').update({
          ...form,
          total_weight: totalWeight,
          total_divergence_index: totalDivergence,
        }).eq('id', editingInvoice.id);

        // Delete old items and re-insert
        await supabase.from('invoice_items').delete().eq('invoice_id', editingInvoice.id);

        const items = newItems.map(item => {
          const { theoreticalTotalWeight, divergenceIndex } = calcDivergenceIndex(
            item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight
          );
          return {
            invoice_id: editingInvoice.id,
            catalog_item_id: item.catalog_item_id,
            item_name: item.item_name,
            color: item.color,
            size_meters: item.size_meters,
            weight: item.weight,
            bar_quantity: item.bar_quantity,
            theoretical_weight: item.theoretical_weight,
            theoretical_total_weight: theoreticalTotalWeight,
            divergence_index: divergenceIndex,
            pending_quantity: item.bar_quantity,
            received_quantity: 0,
          };
        });

        await supabase.from('invoice_items').insert(items);
        toast.success('Nota atualizada com sucesso!');
      } else {
        // Create invoice
        const { data: invoiceData, error } = await supabase.from('invoices').insert({
          ...form,
          total_weight: totalWeight,
          total_divergence_index: totalDivergence,
          created_by: user.id,
        }).select().single();

        if (error) throw error;

        const items = newItems.map(item => {
          const { theoreticalTotalWeight, divergenceIndex } = calcDivergenceIndex(
            item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight
          );
          return {
            invoice_id: invoiceData.id,
            catalog_item_id: item.catalog_item_id,
            item_name: item.item_name,
            color: item.color,
            size_meters: item.size_meters,
            weight: item.weight,
            bar_quantity: item.bar_quantity,
            theoretical_weight: item.theoretical_weight,
            theoretical_total_weight: theoreticalTotalWeight,
            divergence_index: divergenceIndex,
            pending_quantity: item.bar_quantity,
            received_quantity: 0,
          };
        });

        await supabase.from('invoice_items').insert(items);
        toast.success('Nota criada com sucesso!');
      }

      resetForm();
      fetchInvoices();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar nota');
    }
  };

  const resetForm = () => {
    setForm({ invoice_number: '', invoice_date: new Date().toISOString().split('T')[0], company: '', painting_company: '' });
    setNewItems([]);
    setIsCreateOpen(false);
    setEditingInvoice(null);
    setItemSearches({});
    setActiveSearchIndex(null);
  };

  const handleEdit = async (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setForm({
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date,
      company: invoice.company,
      painting_company: invoice.painting_company,
    });
    const { data } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoice.id);
    if (data) {
      setNewItems(data.map(d => ({
        catalog_item_id: d.catalog_item_id,
        item_name: d.item_name,
        color: d.color,
        size_meters: Number(d.size_meters),
        weight: Number(d.weight),
        bar_quantity: d.bar_quantity,
        theoretical_weight: Number(d.theoretical_weight),
      })));
    }
    setIsCreateOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta nota?')) return;
    await supabase.from('invoices').delete().eq('id', id);
    toast.success('Nota excluída!');
    fetchInvoices();
  };

  const handleView = async (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    await fetchInvoiceItems(invoice.id);
    setIsViewOpen(true);
  };

  const filteredInvoices = invoices.filter(inv =>
    inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.painting_company.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getFilteredCatalogItems = (search: string) => {
    return catalogItems.filter(c =>
      c.name.toLowerCase().includes(search.toLowerCase())
    );
  };

  const getStatusBadge = (status: string) => {
    const cls = status === 'enviada' ? 'status-enviada' : status === 'em_andamento' ? 'status-andamento' : 'status-recebida';
    return <Badge className={cls}>{statusLabels[status]}</Badge>;
  };

  const getSizesForItem = (catalogItemId: string) => {
    const cat = catalogItems.find(c => c.id === catalogItemId);
    return cat?.item_sizes || [];
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notas Fiscais</h1>
          <p className="text-muted-foreground">Gerencie suas notas fiscais de envio para pintura</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar notas..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
          </div>
          {isAdmin && (
            <Dialog open={isCreateOpen} onOpenChange={(open) => { if (!open) resetForm(); setIsCreateOpen(open); }}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-2" />Nova Nota</Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingInvoice ? 'Editar Nota Fiscal' : 'Nova Nota Fiscal'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nº da Nota</Label>
                      <Input value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} placeholder="Ex: 12345" />
                    </div>
                    <div className="space-y-2">
                      <Label>Data da Nota</Label>
                      <Input type="date" value={form.invoice_date} onChange={(e) => setForm({ ...form, invoice_date: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Empresa</Label>
                      <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Nome da empresa" />
                    </div>
                    <div className="space-y-2">
                      <Label>Empresa de Pintura</Label>
                      <Input value={form.painting_company} onChange={(e) => setForm({ ...form, painting_company: e.target.value })} placeholder="Empresa de pintura" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-semibold text-foreground">Itens da Nota</h3>
                    </div>

                    {newItems.map((item, index) => (
                      <Card key={index} className="mb-3">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="font-medium text-sm">Item {index + 1}</span>
                            <Button variant="ghost" size="icon" onClick={() => removeItem(index)} className="text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Perfil</Label>
                              <div className="relative">
                                <Input placeholder="Buscar perfil..."
                                  value={item.catalog_item_id ? catalogItems.find(c => c.id === item.catalog_item_id)?.name || '' : (itemSearches[index] || '')}
                                  onChange={(e) => {
                                    setItemSearches(prev => ({ ...prev, [index]: e.target.value }));
                                    setActiveSearchIndex(index);
                                    if (item.catalog_item_id) updateItem(index, 'catalog_item_id', '');
                                  }}
                                  onFocus={() => { setActiveSearchIndex(index); if (!item.catalog_item_id) setItemSearches(prev => ({ ...prev, [index]: prev[index] || '' })); }}
                                  onBlur={() => setTimeout(() => setActiveSearchIndex(null), 200)}
                                />
                                {activeSearchIndex === index && !item.catalog_item_id && (itemSearches[index] || '').length > 0 && (
                                  <div className="absolute z-10 w-full mt-1 bg-card border rounded-md shadow-lg max-h-40 overflow-y-auto">
                                    {getFilteredCatalogItems(itemSearches[index] || '').map(cat => (
                                      <button key={cat.id} className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                                        onClick={() => { updateItem(index, 'catalog_item_id', cat.id); setItemSearches(prev => ({ ...prev, [index]: '' })); setActiveSearchIndex(null); }}>
                                        {cat.name} - {cat.theoretical_weight} kg/m
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Cor</Label>
                              <Select value={item.color} onValueChange={(v) => updateItem(index, 'color', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {PAINT_COLORS.map(c => (
                                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Tamanho (m)</Label>
                              {item.catalog_item_id && getSizesForItem(item.catalog_item_id).length > 0 ? (
                                <Select value={String(item.size_meters)} onValueChange={(v) => updateItem(index, 'size_meters', Number(v))}>
                                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                                  <SelectContent>
                                    {getSizesForItem(item.catalog_item_id).map(s => (
                                      <SelectItem key={s.id} value={String(s.size_meters)}>{Number(s.size_meters).toFixed(3)} m</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Input type="number" step="0.001" value={item.size_meters || ''} onChange={(e) => updateItem(index, 'size_meters', Number(e.target.value))} placeholder="5.550" />
                              )}
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Peso (kg)</Label>
                              <Input type="number" step="0.001" value={item.weight || ''} onChange={(e) => updateItem(index, 'weight', Number(e.target.value))} />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Qtd Barras</Label>
                              <Input type="number" value={item.bar_quantity || ''} onChange={(e) => updateItem(index, 'bar_quantity', Number(e.target.value))} />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Peso Teórico (kg/m)</Label>
                              <Input type="number" step="0.0001" value={item.theoretical_weight || ''} onChange={(e) => updateItem(index, 'theoretical_weight', Number(e.target.value))} />
                            </div>
                          </div>
                          {item.weight > 0 && item.size_meters > 0 && item.bar_quantity > 0 && item.theoretical_weight > 0 && (
                            <div className="flex gap-4 text-xs text-muted-foreground bg-muted p-2 rounded">
                              <span>Peso Total Teórico: <strong>{(item.size_meters * item.bar_quantity * item.theoretical_weight).toFixed(3)} kg</strong></span>
                              <span>Índice de Divergência: <strong className={calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight).divergenceIndex >= 0 ? 'text-status-recebida' : 'text-destructive'}>
                                {calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight).divergenceIndex.toFixed(2)}%
                              </strong></span>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}

                    <Button variant="outline" size="sm" onClick={addItemToList} className="w-full">
                      <Plus className="h-4 w-4 mr-1" />Adicionar Item
                    </Button>
                  </div>

                  {newItems.length > 0 && (
                    <div className="flex justify-between items-center p-4 bg-muted rounded-lg">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Peso Total: <strong>{getTotalWeight().toFixed(3)} kg</strong></p>
                        <p className="text-sm font-medium">Índice de Divergência Total: <strong>{getTotalDivergence().toFixed(2)}%</strong></p>
                      </div>
                      <Button onClick={handleSaveInvoice}>
                        {editingInvoice ? 'Atualizar Nota' : 'Salvar Nota'}
                      </Button>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Invoice list */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº Nota</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Pintura</TableHead>
                <TableHead>Peso Total</TableHead>
                <TableHead>Divergência</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filteredInvoices.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nenhuma nota encontrada</TableCell></TableRow>
              ) : filteredInvoices.map(inv => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                  <TableCell>{new Date(inv.invoice_date).toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell>{inv.company}</TableCell>
                  <TableCell>{inv.painting_company}</TableCell>
                  <TableCell>{Number(inv.total_weight).toFixed(3)} kg</TableCell>
                  <TableCell>{Number(inv.total_divergence_index).toFixed(2)}%</TableCell>
                  <TableCell>{getStatusBadge(inv.status)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleView(inv)}><Eye className="h-4 w-4" /></Button>
                      {isAdmin && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(inv)}><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(inv.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View Invoice Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nota Fiscal #{selectedInvoice?.invoice_number}</DialogTitle>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div><p className="text-xs text-muted-foreground">Data</p><p className="font-medium">{new Date(selectedInvoice.invoice_date).toLocaleDateString('pt-BR')}</p></div>
                <div><p className="text-xs text-muted-foreground">Empresa</p><p className="font-medium">{selectedInvoice.company}</p></div>
                <div><p className="text-xs text-muted-foreground">Pintura</p><p className="font-medium">{selectedInvoice.painting_company}</p></div>
                <div><p className="text-xs text-muted-foreground">Status</p>{getStatusBadge(selectedInvoice.status)}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-muted rounded-lg"><p className="text-xs text-muted-foreground">Peso Total</p><p className="text-lg font-bold">{Number(selectedInvoice.total_weight).toFixed(3)} kg</p></div>
                <div className="p-3 bg-muted rounded-lg"><p className="text-xs text-muted-foreground">Divergência Total</p><p className="text-lg font-bold">{Number(selectedInvoice.total_divergence_index).toFixed(2)}%</p></div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Cor</TableHead>
                    <TableHead>Tamanho</TableHead>
                    <TableHead>Peso</TableHead>
                    <TableHead>Barras</TableHead>
                    <TableHead>P. Teórico</TableHead>
                    <TableHead>Divergência</TableHead>
                    <TableHead>Pendente</TableHead>
                    <TableHead>Recebido</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoiceItems.map(item => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell>{PAINT_COLORS.find(c => c.value === item.color)?.label}</TableCell>
                      <TableCell>{Number(item.size_meters).toFixed(3)} m</TableCell>
                      <TableCell>{Number(item.weight).toFixed(3)} kg</TableCell>
                      <TableCell>{item.bar_quantity}</TableCell>
                      <TableCell>{Number(item.theoretical_weight).toFixed(4)} kg/m</TableCell>
                      <TableCell className={Number(item.divergence_index) >= 0 ? 'text-status-recebida' : 'text-destructive'}>
                        {Number(item.divergence_index).toFixed(2)}%
                      </TableCell>
                      <TableCell>{item.pending_quantity}</TableCell>
                      <TableCell>{item.received_quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
