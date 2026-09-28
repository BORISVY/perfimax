import { useState, useEffect, useMemo } from 'react';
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
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Eye, Search, Filter, Split } from 'lucide-react';
import { formatDateBR } from '@/lib/dateUtils';
import { logActivity } from '@/lib/activityLogger';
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
  na_pintura: 'Na Pintura',
  em_andamento: 'Em Andamento',
  recebida: 'Recebida',
};

interface SplitPart {
  color: PaintColor;
  bar_quantity: number;
  weight: number;
}

interface NewItem {
  existing_id?: string;
  received_quantity?: number;
  pending_quantity?: number;
  catalog_item_id: string;
  item_name: string;
  color: PaintColor;
  size_meters: number;
  weight: number;
  bar_quantity: number;
  theoretical_weight: number;
  isSplit: boolean;
  splitParts: SplitPart[];
  splitCount: number;
}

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
  const [showOnlyActive, setShowOnlyActive] = useState(false);

  const [companySuggestions, setCompanySuggestions] = useState<string[]>([]);
  const [paintingSuggestions, setPaintingSuggestions] = useState<string[]>([]);
  const [showCompanySuggestions, setShowCompanySuggestions] = useState(false);
  const [showPaintingSuggestions, setShowPaintingSuggestions] = useState(false);

  const [form, setForm] = useState({
    invoice_number: '',
    shipment_invoice_number: '',
    invoice_date: new Date().toISOString().split('T')[0],
    company: '',
    painting_company: '',
  });

  const [itemFilter, setItemFilter] = useState('');

  const [newItems, setNewItems] = useState<NewItem[]>([]);
  const [itemSearches, setItemSearches] = useState<Record<number, string>>({});
  const [activeSearchIndex, setActiveSearchIndex] = useState<number | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);

  useEffect(() => { fetchInvoices(); fetchCatalogItems(); }, []);

  const uniqueCompanies = useMemo(() => [...new Set(invoices.map(i => i.company))].filter(Boolean), [invoices]);
  const uniquePaintingCompanies = useMemo(() => [...new Set(invoices.map(i => i.painting_company))].filter(Boolean), [invoices]);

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
      catalog_item_id: '', item_name: '', color: 'branca', size_meters: 0, weight: 0, bar_quantity: 0, theoretical_weight: 0,
      isSplit: false, splitParts: [], splitCount: 2,
    }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...newItems];
    (updated[index] as any)[field] = value;
    if (field === 'catalog_item_id') {
      const cat = catalogItems.find(c => c.id === value);
      if (cat) {
        updated[index].item_name = cat.name;
        updated[index].theoretical_weight = Number(cat.theoretical_weight);
      }
    }
    setNewItems(updated);
  };

  const toggleSplit = (index: number) => {
    const updated = [...newItems];
    updated[index].isSplit = !updated[index].isSplit;
    if (updated[index].isSplit) {
      updated[index].splitParts = Array.from({ length: updated[index].splitCount }, () => ({ color: 'branca' as PaintColor, bar_quantity: 0, weight: 0 }));
    } else {
      updated[index].splitParts = [];
    }
    setNewItems(updated);
  };

  const handleSplitCountChange = (index: number, count: number) => {
    const updated = [...newItems];
    updated[index].splitCount = count;
    updated[index].splitParts = Array.from({ length: count }, (_, i) => updated[index].splitParts[i] || { color: 'branca' as PaintColor, bar_quantity: 0, weight: 0 });
    setNewItems(updated);
  };

  const applySplit = (index: number) => {
    const item = newItems[index];
    if (!item.isSplit || item.splitParts.length === 0) return;
    const totalBars = item.bar_quantity;
    if (totalBars === 0) { toast.error('Preencha a quantidade total de barras'); return; }
    const splitBarsTotal = item.splitParts.reduce((s, p) => s + p.bar_quantity, 0);
    if (splitBarsTotal !== totalBars) { toast.error(`Total de barras nos desmembramentos (${splitBarsTotal}) diferente do total (${totalBars})`); return; }
    const updated = [...newItems];
    updated[index].splitParts = item.splitParts.map(part => ({
      ...part,
      weight: totalBars > 0 ? (part.bar_quantity / totalBars) * item.weight : 0,
    }));
    setNewItems(updated);
    toast.success('Peso distribuído proporcionalmente!');
  };

  const updateSplitPart = (itemIndex: number, partIndex: number, field: string, value: any) => {
    const updated = [...newItems];
    (updated[itemIndex].splitParts[partIndex] as any)[field] = value;
    // Auto-distribute remaining bars when changing bar_quantity
    if (field === 'bar_quantity') {
      const totalBars = updated[itemIndex].bar_quantity;
      const parts = updated[itemIndex].splitParts;
      const filledBars = parts.reduce((s, p, i) => i <= partIndex ? s + (i === partIndex ? value : p.bar_quantity) : s, 0);
      // If there's a next part, auto-fill remaining
      if (partIndex < parts.length - 1) {
        const remaining = totalBars - filledBars;
        // Only auto-fill the next part if it's the last unfilled one or distribute to last
        let usedByOthers = 0;
        for (let i = 0; i < parts.length; i++) {
          if (i <= partIndex) continue;
          if (i < parts.length - 1) usedByOthers += parts[i].bar_quantity;
        }
        updated[itemIndex].splitParts[parts.length - 1] = {
          ...parts[parts.length - 1],
          bar_quantity: Math.max(0, totalBars - filledBars - usedByOthers + parts[parts.length - 1].bar_quantity),
        };
        // Recalculate: set last part to whatever remains
        const othersBars = updated[itemIndex].splitParts.reduce((s, p, i) => i === parts.length - 1 ? s : s + p.bar_quantity, 0);
        updated[itemIndex].splitParts[parts.length - 1] = {
          ...updated[itemIndex].splitParts[parts.length - 1],
          bar_quantity: Math.max(0, totalBars - othersBars),
        };
      }
    }
    setNewItems(updated);
  };

  const removeItem = (index: number) => setNewItems(newItems.filter((_, i) => i !== index));

  const getExpandedItems = (): { catalog_item_id: string; item_name: string; color: PaintColor; size_meters: number; weight: number; bar_quantity: number; theoretical_weight: number }[] => {
    const result: any[] = [];
    for (const item of newItems) {
      if (item.isSplit && item.splitParts.length > 0) {
        for (const part of item.splitParts) {
          if (part.bar_quantity > 0) {
            result.push({
              catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: part.color,
              size_meters: item.size_meters, weight: part.weight, bar_quantity: part.bar_quantity, theoretical_weight: item.theoretical_weight,
            });
          }
        }
      } else {
        result.push({
          catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: item.color,
          size_meters: item.size_meters, weight: item.weight, bar_quantity: item.bar_quantity, theoretical_weight: item.theoretical_weight,
        });
      }
    }
    return result;
  };

  const getTotalWeight = () => newItems.reduce((sum, item) => sum + Number(item.weight), 0);

  const getTotalDivergence = () => {
    const expanded = getExpandedItems().filter(i => i.weight > 0 && i.size_meters > 0 && i.bar_quantity > 0 && i.theoretical_weight > 0);
    if (expanded.length === 0) return 0;
    const total = expanded.reduce((sum, item) => {
      const { divergenceIndex } = calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight);
      return sum + divergenceIndex;
    }, 0);
    return total / expanded.length;
  };

  const isItemValid = (item: NewItem) => {
    if (!item.catalog_item_id || !item.item_name) return false;
    if (item.size_meters <= 0 || item.weight <= 0 || item.bar_quantity <= 0 || item.theoretical_weight <= 0) return false;
    if (item.isSplit) {
      const valid = item.splitParts.filter(p => p.bar_quantity > 0);
      if (valid.length === 0) return false;
      const total = valid.reduce((s, p) => s + p.bar_quantity, 0);
      if (total !== item.bar_quantity) return false;
    }
    return true;
  };

  const handleSaveInvoice = async () => {
    if (!user) return;
    // Filter out empty/incomplete items so they don't break the save
    const validNewItems = newItems.filter(isItemValid);
    if (validNewItems.length === 0) { toast.error('Adicione pelo menos um item válido à nota.'); return; }

    // Build expanded items only from valid ones
    const expanded: any[] = [];
    for (const item of validNewItems) {
      if (item.isSplit && item.splitParts.length > 0) {
        const partsValid = item.splitParts.filter(p => p.bar_quantity > 0);
        // Auto-distribute weight if not yet computed
        const totalBars = item.bar_quantity;
        for (const part of partsValid) {
          const weight = part.weight > 0 ? part.weight : (totalBars > 0 ? (part.bar_quantity / totalBars) * item.weight : 0);
          expanded.push({
            existing_id: undefined,
            catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: part.color,
            size_meters: item.size_meters, weight, bar_quantity: part.bar_quantity, theoretical_weight: item.theoretical_weight,
          });
        }
      } else {
        expanded.push({
          existing_id: item.existing_id,
          received_quantity: item.received_quantity ?? 0,
          catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: item.color,
          size_meters: item.size_meters, weight: item.weight, bar_quantity: item.bar_quantity, theoretical_weight: item.theoretical_weight,
        });
      }
    }

    const totalWeight = expanded.reduce((s, i) => s + Number(i.weight), 0);
    const validForDiv = expanded.filter(i => i.weight > 0 && i.size_meters > 0 && i.bar_quantity > 0 && i.theoretical_weight > 0);
    const totalDivergence = validForDiv.length === 0 ? 0 : validForDiv.reduce((sum, item) => sum + calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight).divergenceIndex, 0) / validForDiv.length;

    try {
      if (editingInvoice) {
        await supabase.from('invoices').update({
          ...form, total_weight: totalWeight, total_divergence_index: totalDivergence,
        }).eq('id', editingInvoice.id);

        // Preserve existing items (and their receiving entries) - only update/insert/delete as needed
        const { data: existingItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', editingInvoice.id);
        const existingMap = new Map((existingItems || []).map(i => [i.id, i]));
        const keepIds = new Set<string>();

        for (const item of expanded) {
          const { theoreticalTotalWeight, divergenceIndex } = calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight);
          if (item.existing_id && existingMap.has(item.existing_id)) {
            const ex = existingMap.get(item.existing_id)!;
            const received = ex.received_quantity || 0;
            const newPending = Math.max(0, item.bar_quantity - received);
            await supabase.from('invoice_items').update({
              catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: item.color,
              size_meters: item.size_meters, weight: item.weight, bar_quantity: item.bar_quantity,
              theoretical_weight: item.theoretical_weight, theoretical_total_weight: theoreticalTotalWeight,
              divergence_index: divergenceIndex, pending_quantity: newPending,
            }).eq('id', item.existing_id);
            keepIds.add(item.existing_id);
          } else {
            await supabase.from('invoice_items').insert({
              invoice_id: editingInvoice.id, catalog_item_id: item.catalog_item_id, item_name: item.item_name,
              color: item.color, size_meters: item.size_meters, weight: item.weight, bar_quantity: item.bar_quantity,
              theoretical_weight: item.theoretical_weight, theoretical_total_weight: theoreticalTotalWeight,
              divergence_index: divergenceIndex, pending_quantity: item.bar_quantity, received_quantity: 0,
            });
          }
        }

        // Delete items removed by user, but only if they have no receivings
        for (const ex of (existingItems || [])) {
          if (keepIds.has(ex.id)) continue;
          const { count } = await supabase.from('receiving_entries').select('*', { count: 'exact', head: true }).eq('invoice_item_id', ex.id);
          if ((count || 0) === 0) {
            await supabase.from('invoice_items').delete().eq('id', ex.id);
          } else {
            toast.warning(`Item "${ex.item_name}" tem recebimentos e não foi removido.`);
          }
        }

        toast.success('Nota atualizada com sucesso!');
        logActivity({ action: 'Editou', screen: 'Notas Fiscais', details: `Nota ${form.invoice_number} editada - Empresa: ${form.company}, Pintura: ${form.painting_company}`, referenceId: editingInvoice.id });
      } else {
        const { data: invoiceData, error } = await supabase.from('invoices').insert({
          ...form, total_weight: totalWeight, total_divergence_index: totalDivergence, created_by: user.id,
        }).select().single();
        if (error) throw error;
        const items = expanded.map(item => {
          const { theoreticalTotalWeight, divergenceIndex } = calcDivergenceIndex(item.weight, item.size_meters, item.bar_quantity, item.theoretical_weight);
          return { invoice_id: invoiceData.id, catalog_item_id: item.catalog_item_id, item_name: item.item_name, color: item.color, size_meters: item.size_meters, weight: item.weight, bar_quantity: item.bar_quantity, theoretical_weight: item.theoretical_weight, theoretical_total_weight: theoreticalTotalWeight, divergence_index: divergenceIndex, pending_quantity: item.bar_quantity, received_quantity: 0 };
        });
        await supabase.from('invoice_items').insert(items);
        toast.success('Nota criada com sucesso!');
        logActivity({ action: 'Criou', screen: 'Notas Fiscais', details: `Nota ${form.invoice_number} criada - Empresa: ${form.company}, Pintura: ${form.painting_company}, Peso: ${totalWeight.toFixed(3)}kg`, referenceId: invoiceData.id });
      }
      resetForm();
      fetchInvoices();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar nota');
    }
  };

  const resetForm = () => {
    setForm({ invoice_number: '', shipment_invoice_number: '', invoice_date: new Date().toISOString().split('T')[0], company: '', painting_company: '' });
    setNewItems([]);
    setIsCreateOpen(false);
    setEditingInvoice(null);
    setItemSearches({});
    setActiveSearchIndex(null);
  };

  const handleEdit = async (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setForm({ invoice_number: invoice.invoice_number, shipment_invoice_number: (invoice as any).shipment_invoice_number || '', invoice_date: invoice.invoice_date, company: invoice.company, painting_company: invoice.painting_company });
    const { data } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoice.id);
    if (data) {
      setNewItems(data.map(d => ({
        existing_id: d.id,
        received_quantity: d.received_quantity,
        pending_quantity: d.pending_quantity,
        catalog_item_id: d.catalog_item_id, item_name: d.item_name, color: d.color,
        size_meters: Number(d.size_meters), weight: Number(d.weight), bar_quantity: d.bar_quantity, theoretical_weight: Number(d.theoretical_weight),
        isSplit: false, splitParts: [], splitCount: 2,
      })));
    }
    setIsCreateOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta nota?')) return;
    const inv = invoices.find(i => i.id === id);
    await supabase.from('invoices').delete().eq('id', id);
    toast.success('Nota excluída!');
    if (inv) logActivity({ action: 'Excluiu', screen: 'Notas Fiscais', details: `Nota ${inv.invoice_number} excluída - Empresa: ${inv.company}`, referenceId: id });
    fetchInvoices();
  };

  const handleView = async (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    await fetchInvoiceItems(invoice.id);
    setIsViewOpen(true);
  };

  const filteredInvoices = invoices.filter(inv => {
    if (showOnlyActive && inv.status === 'recebida') return false;
    return inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.painting_company.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const getFilteredCatalogItems = (search: string) => catalogItems.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const getStatusBadge = (status: string) => {
    const cls = status === 'na_pintura' ? 'status-na-pintura' : status === 'em_andamento' ? 'status-andamento' : 'status-recebida';
    return <Badge className={cls}>{statusLabels[status]}</Badge>;
  };
  const getSizesForItem = (catalogItemId: string) => catalogItems.find(c => c.id === catalogItemId)?.item_sizes || [];

  const filteredCompanySuggestions = uniqueCompanies.filter(c => c.toLowerCase().includes(form.company.toLowerCase()) && c.toLowerCase() !== form.company.toLowerCase());
  const filteredPaintingSuggestions = uniquePaintingCompanies.filter(c => c.toLowerCase().includes(form.painting_company.toLowerCase()) && c.toLowerCase() !== form.painting_company.toLowerCase());

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notas Fiscais</h1>
          <p className="text-muted-foreground">Gerencie suas notas fiscais de envio para pintura</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar notas..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
          </div>
          <Button variant={showOnlyActive ? "default" : "outline"} size="sm" onClick={() => setShowOnlyActive(!showOnlyActive)} className="whitespace-nowrap">
            <Filter className="h-4 w-4 mr-1" />{showOnlyActive ? 'Pendentes' : 'Todas'}
          </Button>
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
                      <Label>Nº NF de Remessa <span className="text-xs text-muted-foreground">(opcional)</span></Label>
                      <Input value={form.shipment_invoice_number} onChange={(e) => setForm({ ...form, shipment_invoice_number: e.target.value })} placeholder="Ex: 67890" />
                    </div>
                    <div className="space-y-2">
                      <Label>Data da Nota</Label>
                      <Input type="date" value={form.invoice_date} onChange={(e) => setForm({ ...form, invoice_date: e.target.value })} />
                    </div>
                    <div className="space-y-2 relative">
                      <Label>Empresa</Label>
                      <Input value={form.company}
                        onChange={(e) => { setForm({ ...form, company: e.target.value }); setShowCompanySuggestions(true); }}
                        onFocus={() => setShowCompanySuggestions(true)}
                        onBlur={() => setTimeout(() => setShowCompanySuggestions(false), 200)}
                        placeholder="Nome da empresa" />
                      {showCompanySuggestions && form.company && filteredCompanySuggestions.length > 0 && (
                        <div className="absolute z-10 w-full mt-1 bg-card border rounded-md shadow-lg max-h-32 overflow-y-auto top-full">
                          {filteredCompanySuggestions.map(c => (
                            <button key={c} className="w-full text-left px-3 py-2 text-sm hover:bg-accent" onClick={() => { setForm({ ...form, company: c }); setShowCompanySuggestions(false); }}>{c}</button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2 relative">
                      <Label>Empresa de Pintura</Label>
                      <Input value={form.painting_company}
                        onChange={(e) => { setForm({ ...form, painting_company: e.target.value }); setShowPaintingSuggestions(true); }}
                        onFocus={() => setShowPaintingSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowPaintingSuggestions(false), 200)}
                        placeholder="Empresa de pintura" />
                      {showPaintingSuggestions && form.painting_company && filteredPaintingSuggestions.length > 0 && (
                        <div className="absolute z-10 w-full mt-1 bg-card border rounded-md shadow-lg max-h-32 overflow-y-auto top-full">
                          {filteredPaintingSuggestions.map(c => (
                            <button key={c} className="w-full text-left px-3 py-2 text-sm hover:bg-accent" onClick={() => { setForm({ ...form, painting_company: c }); setShowPaintingSuggestions(false); }}>{c}</button>
                          ))}
                        </div>
                      )}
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
                            <div className="flex gap-1">
                              <Button variant={item.isSplit ? "default" : "outline"} size="sm" onClick={() => toggleSplit(index)} title="Desmembrar item">
                                <Split className="h-4 w-4 mr-1" />{item.isSplit ? 'Desmembrando' : 'Desmembrar'}
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => removeItem(index)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Perfil</Label>
                              <div className="relative">
                                <Input placeholder="Buscar perfil..."
                                  value={item.catalog_item_id ? catalogItems.find(c => c.id === item.catalog_item_id)?.name || '' : (itemSearches[index] || '')}
                                  onChange={(e) => { setItemSearches(prev => ({ ...prev, [index]: e.target.value })); setActiveSearchIndex(index); if (item.catalog_item_id) updateItem(index, 'catalog_item_id', ''); }}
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
                            {!item.isSplit && (
                              <div className="space-y-1">
                                <Label className="text-xs">Cor</Label>
                                <Select value={item.color} onValueChange={(v) => updateItem(index, 'color', v)}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {PAINT_COLORS.map(c => (<SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>))}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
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
                              <Label className="text-xs">Peso Total (kg)</Label>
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

                          {/* Split / Dismemberment Section */}
                          {item.isSplit && (
                            <div className="border rounded-lg p-3 bg-muted/50 space-y-3">
                              <div className="flex items-center gap-3">
                                <Label className="text-xs whitespace-nowrap">Nº de Desmembramentos:</Label>
                                <Select value={String(item.splitCount)} onValueChange={(v) => handleSplitCountChange(index, Number(v))}>
                                  <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {[2,3,4,5].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                                <Button size="sm" onClick={() => applySplit(index)}>Calcular Pesos</Button>
                              </div>
                              <div className="space-y-2">
                                {item.splitParts.map((part, pi) => (
                                  <div key={pi} className="grid grid-cols-3 gap-2 items-end">
                                    <div className="space-y-1">
                                      <Label className="text-xs">Cor {pi + 1}</Label>
                                      <Select value={part.color} onValueChange={(v) => updateSplitPart(index, pi, 'color', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                          {PAINT_COLORS.map(c => (<SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-xs">Barras</Label>
                                      <Input type="number" value={part.bar_quantity || ''} onChange={(e) => updateSplitPart(index, pi, 'bar_quantity', Number(e.target.value))} />
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-xs">Peso (kg)</Label>
                                      <Input type="number" step="0.001" value={part.weight ? part.weight.toFixed(3) : ''} readOnly className="bg-muted" />
                                    </div>
                                  </div>
                                ))}
                              </div>
                              {item.splitParts.some(p => p.weight > 0) && (
                                <div className="text-xs text-muted-foreground space-y-1">
                                  {item.splitParts.filter(p => p.bar_quantity > 0).map((part, pi) => {
                                    const { divergenceIndex } = calcDivergenceIndex(part.weight, item.size_meters, part.bar_quantity, item.theoretical_weight);
                                    return (
                                      <div key={pi} className="flex gap-3">
                                        <span>{PAINT_COLORS.find(c => c.value === part.color)?.label}: {part.bar_quantity} barras, {part.weight.toFixed(3)} kg</span>
                                        <span>Divergência: <strong className={divergenceIndex >= 0 ? 'text-status-recebida' : 'text-destructive'}>{divergenceIndex.toFixed(2)}%</strong></span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {!item.isSplit && item.weight > 0 && item.size_meters > 0 && item.bar_quantity > 0 && item.theoretical_weight > 0 && (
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
                        <p className="text-sm font-medium">Total de Barras: <strong>{getExpandedItems().reduce((s, i) => s + i.bar_quantity, 0)}</strong></p>
                        <p className="text-sm font-medium">Peso Total: <strong>{getTotalWeight().toFixed(3)} kg</strong></p>
                        <p className="text-sm font-medium">Índice de Divergência Total: <strong>{getTotalDivergence().toFixed(2)}%</strong></p>
                      </div>
                      <Button onClick={handleSaveInvoice}>{editingInvoice ? 'Atualizar Nota' : 'Salvar Nota'}</Button>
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
                <TableHead>Data da Nota</TableHead>
                <TableHead>Data da Remessa</TableHead>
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
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filteredInvoices.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Nenhuma nota encontrada</TableCell></TableRow>
              ) : filteredInvoices.map(inv => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                  <TableCell>{formatDateBR(inv.invoice_date)}</TableCell>
                  <TableCell>{new Date(inv.shipment_date).toLocaleDateString('pt-BR')}</TableCell>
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
      <Dialog open={isViewOpen} onOpenChange={(open) => { setIsViewOpen(open); if (!open) setItemFilter(''); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nota Fiscal #{selectedInvoice?.invoice_number}</DialogTitle>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                <div><p className="text-xs text-muted-foreground">Data da Nota</p><p className="font-medium">{formatDateBR(selectedInvoice.invoice_date)}</p></div>
                <div><p className="text-xs text-muted-foreground">Data da Remessa</p><p className="font-medium">{new Date(selectedInvoice.shipment_date).toLocaleDateString('pt-BR')}</p></div>
                <div><p className="text-xs text-muted-foreground">NF Remessa</p><p className="font-medium">{(selectedInvoice as any).shipment_invoice_number || '-'}</p></div>
                <div><p className="text-xs text-muted-foreground">Empresa</p><p className="font-medium">{selectedInvoice.company}</p></div>
                <div><p className="text-xs text-muted-foreground">Pintura</p><p className="font-medium">{selectedInvoice.painting_company}</p></div>
                <div><p className="text-xs text-muted-foreground">Status</p>{getStatusBadge(selectedInvoice.status)}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-muted rounded-lg"><p className="text-xs text-muted-foreground">Peso Total</p><p className="text-lg font-bold">{Number(selectedInvoice.total_weight).toFixed(3)} kg</p></div>
                <div className="p-3 bg-muted rounded-lg"><p className="text-xs text-muted-foreground">Divergência Total</p><p className="text-lg font-bold">{Number(selectedInvoice.total_divergence_index).toFixed(2)}%</p></div>
              </div>
              {(() => {
                const byColor: Record<string, number> = {};
                invoiceItems.forEach(it => { byColor[it.color] = (byColor[it.color] || 0) + Number(it.weight || 0); });
                const entries = Object.entries(byColor).sort((a, b) => b[1] - a[1]);
                if (!entries.length) return null;
                return (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Peso por cor de pintura</p>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      {entries.map(([color, w]) => (
                        <div key={color} className="p-3 border rounded-lg">
                          <p className="text-xs text-muted-foreground">{PAINT_COLORS.find(c => c.value === color)?.label || color}</p>
                          <p className="font-bold">{w.toFixed(3)} kg</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Filtrar itens por perfil ou cor..." value={itemFilter} onChange={e => setItemFilter(e.target.value)} className="pl-9" />
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Perfil</TableHead><TableHead>Cor</TableHead><TableHead>Tamanho</TableHead><TableHead>Peso</TableHead><TableHead>Barras</TableHead><TableHead>P. Teórico</TableHead><TableHead>Divergência</TableHead><TableHead>Pendente</TableHead><TableHead>Recebido</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoiceItems.filter(item => {
                    if (!itemFilter) return true;
                    const f = itemFilter.toLowerCase();
                    const colorLabel = PAINT_COLORS.find(c => c.value === item.color)?.label || '';
                    return item.item_name.toLowerCase().includes(f) || colorLabel.toLowerCase().includes(f);
                  }).slice().sort((a, b) => {
                    const colorA = PAINT_COLORS.find(c => c.value === a.color)?.label || a.color;
                    const colorB = PAINT_COLORS.find(c => c.value === b.color)?.label || b.color;
                    const colorCompare = colorA.localeCompare(colorB, 'pt-BR');
                    if (colorCompare !== 0) return colorCompare;
                    return a.item_name.localeCompare(b.item_name, 'pt-BR');
                  }).map(item => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell>{PAINT_COLORS.find(c => c.value === item.color)?.label}</TableCell>
                      <TableCell>{Number(item.size_meters).toFixed(3)} m</TableCell>
                      <TableCell>{Number(item.weight).toFixed(3)} kg</TableCell>
                      <TableCell>{item.bar_quantity}</TableCell>
                      <TableCell>{Number(item.theoretical_weight).toFixed(4)} kg/m</TableCell>
                      <TableCell className={Number(item.divergence_index) >= 0 ? 'text-status-recebida' : 'text-destructive'}>{Number(item.divergence_index).toFixed(2)}%</TableCell>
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
