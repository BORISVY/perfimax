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
import { Package, Edit, Trash2, AlertTriangle, Lock, Unlock, Filter, X } from 'lucide-react';
import { logActivity } from '@/lib/activityLogger';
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

  const [historySearch, setHistorySearch] = useState('');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [historyType, setHistoryType] = useState('');
  const [showHistoryFilters, setShowHistoryFilters] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [editingEntry, setEditingEntry] = useState<any>(null);
  const [editPackages, setEditPackages] = useState(0);
  const [editBarsPerPackage, setEditBarsPerPackage] = useState(0);
  const [editReturnInvoice, setEditReturnInvoice] = useState('');
  const [editIsScrap, setEditIsScrap] = useState(false);

  useEffect(() => { fetchInvoices(); fetchHistory(); }, []);

  const fetchInvoices = async () => {
    const { data } = await supabase.from('invoices').select('*').in('status', ['na_pintura', 'em_andamento']).order('invoice_date', { ascending: false });
    if (data) setInvoices(data);
  };

  const fetchHistory = async () => {
    const { data } = await supabase.from('receiving_entries').select('*, invoice_items(item_name, color, size_meters), invoices(invoice_number, company)').order('created_at', { ascending: false });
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

    // Validate: cannot receive more than pending
    if (totalBarsCalc > item.pending_quantity) {
      toast.error(`Quantidade excede o pendente! Máximo permitido: ${item.pending_quantity} barras.`);
      return;
    }

    const inv = invoices.find(i => i.id === selectedInvoiceId);

    try {
      const { data: entryData, error: entryErr } = await supabase.from('receiving_entries').insert({
        invoice_item_id: selectedItemId, invoice_id: selectedInvoiceId, packages, bars_per_package: barsPerPackage,
        total_bars: totalBarsCalc, created_by: user.id, return_invoice_number: returnInvoiceNumber.trim(), is_scrap: isScrap,
      } as any).select().single();
      if (entryErr) throw entryErr;

      const newReceived = item.received_quantity + totalBarsCalc;
      const newPending = item.bar_quantity - newReceived;
      await supabase.from('invoice_items').update({ received_quantity: newReceived, pending_quantity: Math.max(0, newPending) }).eq('id', selectedItemId);
      await updateInvoiceStatus(selectedInvoiceId, selectedItemId, newReceived, newPending);

      // Gerar pacotes no estoque (apenas para recebimento normal, não sucata)
      if (!isScrap && entryData) {
        const { data: profileData } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
        const userName = profileData?.full_name || profileData?.email || '';
        const pkgRows = Array.from({ length: packages }).map(() => ({
          catalog_item_id: item.catalog_item_id,
          item_name: item.item_name,
          size_meters: Number(item.size_meters),
          color: item.color as string,
          bars_quantity: barsPerPackage,
          invoice_id: selectedInvoiceId,
          invoice_number: inv?.invoice_number || '',
          shipment_invoice_number: (inv as any)?.shipment_invoice_number || returnInvoiceNumber.trim(),
          company: inv?.company || '',
          painting_company: inv?.painting_company || '',
          received_by: user.id,
          received_by_name: userName,
          receiving_entry_id: entryData.id,
        }));
        const { data: createdPkgs } = await supabase.from('stock_packages' as any).insert(pkgRows).select();
        if (createdPkgs && createdPkgs.length) {
          await supabase.from('stock_movements' as any).insert(
            createdPkgs.map((p: any) => ({
              package_id: p.id, movement_type: 'entrada', bars_quantity: p.bars_quantity,
              item_name: p.item_name, size_meters: p.size_meters, color: p.color,
              to_location: p.location, reason: 'Entrada por recebimento',
              reference: `NF ${inv?.invoice_number}`,
              user_id: user.id, user_name: userName,
            }))
          );
        }
      }

      const label = isScrap ? 'sucateadas' : 'recebidas';
      toast.success(`${totalBarsCalc} barras ${label} com sucesso!`);
      logActivity({ action: isScrap ? 'Sucateou' : 'Recebeu', screen: 'Recebimentos', details: `${totalBarsCalc} barras ${label} - NF ${inv?.invoice_number}, Item: ${item.item_name}, NF Retorno: ${returnInvoiceNumber.trim()}`, referenceId: selectedInvoiceId });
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
      const updatedItems = allItems.map(i => i.id === updatedItemId ? { ...i, received_quantity: newReceived, pending_quantity: Math.max(0, newPending) } : i);
      const allRecv = updatedItems.every(i => i.pending_quantity <= 0);
      const someRecv = updatedItems.some(i => i.received_quantity > 0);
      const newStatus = allRecv ? 'recebida' : someRecv ? 'em_andamento' : 'na_pintura';
      await supabase.from('invoices').update({ status: newStatus as any }).eq('id', invoiceId);
    }
  };

  const resetForm = () => { setPackages(0); setBarsPerPackage(0); if (!keepReturnInvoice) setReturnInvoiceNumber(''); setIsScrap(false); setSelectedItemId(''); };

  const handleEditOpen = (entry: any) => { setEditingEntry(entry); setEditPackages(entry.packages); setEditBarsPerPackage(entry.bars_per_package); setEditReturnInvoice(entry.return_invoice_number || ''); setEditIsScrap(entry.is_scrap || false); };

  const handleEditSave = async () => {
    if (!editingEntry || editPackages <= 0 || editBarsPerPackage <= 0) { toast.error('Valores inválidos.'); return; }
    const oldTotal = editingEntry.total_bars;
    const newTotal = editPackages * editBarsPerPackage;
    const diff = newTotal - oldTotal;

    try {
      const { data: item } = await supabase.from('invoice_items').select('*').eq('id', editingEntry.invoice_item_id).single();
      if (item && diff > 0 && diff > item.pending_quantity) {
        toast.error(`Quantidade excede o pendente! Máximo adicional: ${item.pending_quantity} barras.`);
        return;
      }

      const { data: existingPkgs } = await supabase.from('stock_packages' as any)
        .select('id, status').eq('receiving_entry_id', editingEntry.id);
      const released = (existingPkgs || []).filter((p: any) => p.status !== 'em_estoque');
      if (released.length > 0 && !editingEntry.is_scrap) {
        toast.error(`Não é possível editar: ${released.length} pacote(s) deste recebimento já foram baixados/movimentados.`);
        return;
      }

      await supabase.from('receiving_entries').update({ packages: editPackages, bars_per_package: editBarsPerPackage, total_bars: newTotal, return_invoice_number: editReturnInvoice, is_scrap: editIsScrap } as any).eq('id', editingEntry.id);
      if (item) {
        const newReceived = item.received_quantity + diff;
        const newPending = item.bar_quantity - newReceived;
        await supabase.from('invoice_items').update({ received_quantity: Math.max(0, newReceived), pending_quantity: Math.max(0, newPending) }).eq('id', item.id);
        await updateInvoiceStatus(editingEntry.invoice_id, item.id, Math.max(0, newReceived), Math.max(0, newPending));
      }

      // Regenerate stock packages: delete old in-stock packages + their movements, recreate
      const oldIds = (existingPkgs || []).map((p: any) => p.id);
      if (oldIds.length > 0) {
        await supabase.from('stock_movements' as any).delete().in('package_id', oldIds);
        await supabase.from('stock_packages' as any).delete().in('id', oldIds);
      }
      if (!editIsScrap && item && user) {
        const { data: inv } = await supabase.from('invoices').select('*').eq('id', editingEntry.invoice_id).maybeSingle();
        const { data: prof } = await supabase.from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
        const uName = prof?.full_name || prof?.email || '';
        const rows = Array.from({ length: editPackages }).map(() => ({
          catalog_item_id: item.catalog_item_id,
          item_name: item.item_name,
          size_meters: Number(item.size_meters),
          color: item.color as string,
          bars_quantity: editBarsPerPackage,
          invoice_id: editingEntry.invoice_id,
          invoice_number: inv?.invoice_number || '',
          shipment_invoice_number: (inv as any)?.shipment_invoice_number || editReturnInvoice,
          company: inv?.company || '',
          painting_company: inv?.painting_company || '',
          received_by: user.id,
          received_by_name: uName,
          receiving_entry_id: editingEntry.id,
        }));
        const { data: created } = await supabase.from('stock_packages' as any).insert(rows).select();
        if (created?.length) {
          await supabase.from('stock_movements' as any).insert(
            created.map((p: any) => ({
              package_id: p.id, movement_type: 'entrada', bars_quantity: p.bars_quantity,
              item_name: p.item_name, size_meters: p.size_meters, color: p.color,
              to_location: p.location, reason: 'Recriado por edição de recebimento',
              reference: `NF ${inv?.invoice_number}`, user_id: user.id, user_name: uName,
            }))
          );
        }
      }

      toast.success('Lançamento atualizado. Pacotes/movimentos sincronizados.');
      logActivity({ action: 'Editou', screen: 'Recebimentos', details: `Lançamento editado - NF ${editingEntry.invoices?.invoice_number}, Item: ${editingEntry.invoice_items?.item_name}, ${oldTotal}→${newTotal} barras`, referenceId: editingEntry.id });
      setEditingEntry(null);
      fetchHistory();
      fetchInvoices();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao atualizar');
    }
  };

  const handleDeleteEntry = async (entry: any) => {
    if (!confirm(`Excluir este lançamento de ${entry.total_bars} barras? A quantidade voltará para o pendente da nota e os pacotes gerados em estoque serão removidos.`)) return;
    try {
      const { data: existingPkgs } = await supabase.from('stock_packages' as any)
        .select('id, status').eq('receiving_entry_id', entry.id);
      const released = (existingPkgs || []).filter((p: any) => p.status !== 'em_estoque');
      if (released.length > 0) {
        toast.error(`Não é possível excluir: ${released.length} pacote(s) deste recebimento já foram baixados/movimentados.`);
        return;
      }

      const { data: item } = await supabase.from('invoice_items').select('*').eq('id', entry.invoice_item_id).single();

      const oldIds = (existingPkgs || []).map((p: any) => p.id);
      if (oldIds.length > 0) {
        await supabase.from('stock_movements' as any).delete().in('package_id', oldIds);
        await supabase.from('stock_packages' as any).delete().in('id', oldIds);
      }

      await supabase.from('receiving_entries').delete().eq('id', entry.id);
      if (item) {
        const newReceived = Math.max(0, (item.received_quantity || 0) - entry.total_bars);
        const newPending = Math.max(0, item.bar_quantity - newReceived);
        await supabase.from('invoice_items').update({ received_quantity: newReceived, pending_quantity: newPending }).eq('id', item.id);
        await updateInvoiceStatus(entry.invoice_id, item.id, newReceived, newPending);
      }
      toast.success('Lançamento excluído. Pacotes em estoque removidos.');
      logActivity({ action: 'Excluiu', screen: 'Recebimentos', details: `Lançamento excluído - NF ${entry.invoices?.invoice_number}, Item: ${entry.invoice_items?.item_name}, ${entry.total_bars} barras`, referenceId: entry.id });
      fetchHistory();
      fetchInvoices();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao excluir');
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    if (filters.search && !inv.invoice_number.toLowerCase().includes(filters.search.toLowerCase()) && !inv.company.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.painting_company && !inv.painting_company.toLowerCase().includes(filters.painting_company.toLowerCase())) return false;
    return true;
  });

  const filteredHistory = receivingHistory.filter(entry => {
    if (historySearch) {
      const s = historySearch.toLowerCase();
      if (!entry.invoices?.invoice_number?.toLowerCase().includes(s) && !entry.invoice_items?.item_name?.toLowerCase().includes(s) && !entry.invoices?.company?.toLowerCase().includes(s) && !(entry.return_invoice_number || '').toLowerCase().includes(s)) return false;
    }
    if (historyDateFrom && new Date(entry.received_at) < new Date(historyDateFrom)) return false;
    if (historyDateTo && new Date(entry.received_at) > new Date(historyDateTo + 'T23:59:59')) return false;
    if (historyType === 'scrap' && !entry.is_scrap) return false;
    if (historyType === 'normal' && entry.is_scrap) return false;
    return true;
  });

  const totalBars = packages * barsPerPackage;
  const selectedItem = invoiceItems.find(i => i.id === selectedItemId);
  const hasHistoryFilters = historySearch || historyDateFrom || historyDateTo || historyType;

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold text-foreground">Recebimentos</h1><p className="text-muted-foreground">Registre o recebimento de barras pintadas</p></div>

      {isAdmin && (
        <Card>
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Package className="h-5 w-5" /> Novo Recebimento</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Filtrar Notas</Label><Input placeholder="Buscar por nº da nota ou empresa..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></div>
              <div className="space-y-2"><Label>Empresa de Pintura</Label><Input placeholder="Filtrar por empresa de pintura..." value={filters.painting_company} onChange={(e) => setFilters({ ...filters, painting_company: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Selecionar Nota</Label>
                <Select value={selectedInvoiceId} onValueChange={handleInvoiceSelect}>
                  <SelectTrigger><SelectValue placeholder="Selecione uma nota" /></SelectTrigger>
                  <SelectContent>{filteredInvoices.map(inv => (<SelectItem key={inv.id} value={inv.id}>NF {inv.invoice_number} - {inv.company} ({inv.painting_company})</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Selecionar Item</Label>
                <Select value={selectedItemId} onValueChange={setSelectedItemId} disabled={!selectedInvoiceId}>
                  <SelectTrigger><SelectValue placeholder="Selecione um item" /></SelectTrigger>
                  <SelectContent>
                    {invoiceItems.map(item => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.item_name} - {PAINT_COLORS.find(c => c.value === item.color)?.label} - {Number(item.size_meters).toFixed(3)}m ({item.pending_quantity} pendentes)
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
                <p><strong>Tamanho:</strong> {Number(selectedItem.size_meters).toFixed(3)} m</p>
                <p><strong>Total de Barras:</strong> {selectedItem.bar_quantity}</p>
                <p><strong>Já Recebidas:</strong> {selectedItem.received_quantity}</p>
                <p><strong>Pendentes:</strong> {selectedItem.pending_quantity}</p>
                {totalBars > selectedItem.pending_quantity && totalBars > 0 && (
                  <p className="text-destructive font-medium mt-1">⚠ Quantidade excede o pendente ({selectedItem.pending_quantity} barras disponíveis)</p>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Nº Nota de Retorno *</Label><Input placeholder="Número da nota de retorno..." value={returnInvoiceNumber} onChange={(e) => setReturnInvoiceNumber(e.target.value)} /></div>
              <div className="flex items-center gap-3 pt-6">
                <Switch checked={keepReturnInvoice} onCheckedChange={(checked) => { setKeepReturnInvoice(checked); if (!checked) setReturnInvoiceNumber(''); }} />
                <Label className="flex items-center gap-2">{keepReturnInvoice ? <Lock className="h-4 w-4 text-primary" /> : <Unlock className="h-4 w-4 text-muted-foreground" />}Manter Nota {keepReturnInvoice && <Badge variant="outline" className="text-xs">Fixo</Badge>}</Label>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch checked={isScrap} onCheckedChange={setIsScrap} />
                <Label className="flex items-center gap-2"><AlertTriangle className={`h-4 w-4 ${isScrap ? 'text-destructive' : 'text-muted-foreground'}`} />Sucateio {isScrap && <Badge variant="destructive" className="text-xs">Sucata</Badge>}</Label>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Qtd de Pacotes</Label><Input type="number" min={0} value={packages || ''} onChange={(e) => setPackages(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Barras por Pacote</Label><Input type="number" min={0} value={barsPerPackage || ''} onChange={(e) => setBarsPerPackage(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Total de Barras</Label><div className="h-10 flex items-center px-3 bg-muted rounded-md font-bold text-lg">{totalBars}</div></div>
            </div>
            <Button onClick={handleReceive} disabled={!selectedItemId || totalBars <= 0 || (selectedItem ? totalBars > selectedItem.pending_quantity : false)} className="w-full md:w-auto">{isScrap ? 'Confirmar Sucateio' : 'Confirmar Recebimento'}</Button>
          </CardContent>
        </Card>
      )}

      {/* History */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg">Histórico de Recebimentos</CardTitle>
            <div className="flex gap-2">
              {hasHistoryFilters && (
                <Button variant="ghost" size="sm" onClick={() => { setHistorySearch(''); setHistoryDateFrom(''); setHistoryDateTo(''); setHistoryType(''); }}>
                  <X className="h-4 w-4 mr-1" /> Limpar
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowHistoryFilters(!showHistoryFilters)}>
                <Filter className="h-4 w-4 mr-1" /> Filtros {hasHistoryFilters && <Badge variant="secondary" className="ml-1 text-xs">Ativo</Badge>}
              </Button>
              <Button variant={showHistory ? "default" : "outline"} size="sm" onClick={() => setShowHistory(!showHistory)}>
                {showHistory ? 'Ocultar Histórico' : 'Visualizar Histórico'}
              </Button>
            </div>
          </div>
        </CardHeader>
        {showHistoryFilters && showHistory && (
          <CardContent className="pt-0 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1"><Label className="text-xs">Buscar</Label><Input placeholder="Nota, item, empresa..." value={historySearch} onChange={e => setHistorySearch(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Data Início</Label><Input type="date" value={historyDateFrom} onChange={e => setHistoryDateFrom(e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Data Fim</Label><Input type="date" value={historyDateTo} onChange={e => setHistoryDateTo(e.target.value)} /></div>
              <div className="space-y-1">
                <Label className="text-xs">Tipo</Label>
                <Select value={historyType} onValueChange={v => setHistoryType(v === '__all' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todos</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="scrap">Sucata</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        )}
        {showHistory && (
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead><TableHead>Nota Envio</TableHead><TableHead>Nota Retorno</TableHead><TableHead>Item</TableHead><TableHead>Cor</TableHead><TableHead>Tamanho</TableHead><TableHead>Pacotes</TableHead><TableHead>Barras/Pct</TableHead><TableHead>Total</TableHead><TableHead>Tipo</TableHead>
                    {isAdmin && <TableHead>Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.length === 0 ? (
                    <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">Nenhum recebimento encontrado</TableCell></TableRow>
                  ) : filteredHistory.map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>{entry.invoices?.invoice_number}</TableCell>
                      <TableCell>{entry.return_invoice_number || '-'}</TableCell>
                      <TableCell>{entry.invoice_items?.item_name}</TableCell>
                      <TableCell>{PAINT_COLORS.find(c => c.value === entry.invoice_items?.color)?.label}</TableCell>
                      <TableCell>{entry.invoice_items?.size_meters ? Number(entry.invoice_items.size_meters).toFixed(3) + ' m' : '-'}</TableCell>
                      <TableCell>{entry.packages}</TableCell>
                      <TableCell>{entry.bars_per_package}</TableCell>
                      <TableCell className="font-bold">{entry.total_bars}</TableCell>
                      <TableCell>{entry.is_scrap ? <Badge variant="destructive" className="text-xs">Sucata</Badge> : <Badge variant="secondary" className="text-xs">Normal</Badge>}</TableCell>
                      {isAdmin && (<TableCell><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => handleEditOpen(entry)}><Edit className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => handleDeleteEntry(entry)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div></TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        )}
      </Card>

      <Dialog open={!!editingEntry} onOpenChange={(open) => !open && setEditingEntry(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Lançamento</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nº Nota de Retorno</Label><Input value={editReturnInvoice} onChange={e => setEditReturnInvoice(e.target.value)} /></div>
            <div className="flex items-center gap-3"><Switch checked={editIsScrap} onCheckedChange={setEditIsScrap} /><Label>Sucateio</Label></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Qtd Pacotes</Label><Input type="number" min={1} value={editPackages} onChange={e => setEditPackages(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Barras/Pacote</Label><Input type="number" min={1} value={editBarsPerPackage} onChange={e => setEditBarsPerPackage(Number(e.target.value))} /></div>
            </div>
            <div className="p-3 bg-muted rounded-md text-center"><span className="text-muted-foreground">Total: </span><span className="font-bold text-lg">{editPackages * editBarsPerPackage} barras</span></div>
            <Button className="w-full" onClick={handleEditSave}>Salvar Alterações</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
