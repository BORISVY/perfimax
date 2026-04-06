import { useState, useEffect, useMemo } from 'react';
import { formatDateBR } from '@/lib/dateUtils';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, ChevronDown, ChevronUp, Filter, X } from 'lucide-react';

const PAINT_COLORS = [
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

const statusColors: Record<string, string> = {
  enviada: 'bg-blue-500/10 text-blue-700 border-blue-300',
  em_andamento: 'bg-yellow-500/10 text-yellow-700 border-yellow-300',
  recebida: 'bg-green-500/10 text-green-700 border-green-300',
};

export default function ReceivingTracker() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<any[]>([]);
  const [receivingEntries, setReceivingEntries] = useState<any[]>([]);
  const [expandedInvoice, setExpandedInvoice] = useState<string | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<any>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [invRes, itemsRes, recRes] = await Promise.all([
      supabase.from('invoices').select('*').in('status', ['em_andamento', 'recebida']).order('invoice_date', { ascending: false }),
      supabase.from('invoice_items').select('*'),
      supabase.from('receiving_entries').select('*, invoice_items(item_name, color, size_meters), invoices(invoice_number, company)').order('received_at', { ascending: false }),
    ]);
    if (invRes.data) setInvoices(invRes.data);
    if (itemsRes.data) setInvoiceItems(itemsRes.data);
    if (recRes.data) setReceivingEntries(recRes.data);
  };

  const filteredInvoices = useMemo(() => invoices.filter(inv => {
    if (searchTerm && !inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !inv.company.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !inv.painting_company.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (filterStatus && inv.status !== filterStatus) return false;
    return true;
  }), [invoices, searchTerm, filterStatus]);

  const getItemsForInvoice = (invoiceId: string) => invoiceItems.filter(i => i.invoice_id === invoiceId);
  const getEntriesForInvoice = (invoiceId: string) => receivingEntries.filter(e => e.invoice_id === invoiceId);
  const getEntriesForItem = (itemId: string) => receivingEntries.filter(e => e.invoice_item_id === itemId);

  const hasActiveFilters = searchTerm || filterStatus;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Acompanhamento de Recebimentos</h1>
          <p className="text-muted-foreground">Visão detalhada de todas as notas em andamento e concluídas</p>
        </div>
        <div className="flex gap-2">
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={() => { setSearchTerm(''); setFilterStatus(''); }}>
              <X className="h-4 w-4 mr-1" /> Limpar
            </Button>
          )}
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
            <Filter className="h-4 w-4 mr-2" /> Filtros
          </Button>
        </div>
      </div>

      {showFilters && (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Buscar</Label>
                <Input placeholder="Nº nota, empresa..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={filterStatus} onValueChange={v => setFilterStatus(v === '__all' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todos</SelectItem>
                    <SelectItem value="em_andamento">Em Andamento</SelectItem>
                    <SelectItem value="recebida">Recebida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{filteredInvoices.length}</p>
            <p className="text-xs text-muted-foreground">Total Notas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-yellow-600">{filteredInvoices.filter(i => i.status === 'em_andamento').length}</p>
            <p className="text-xs text-muted-foreground">Em Andamento</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{filteredInvoices.filter(i => i.status === 'recebida').length}</p>
            <p className="text-xs text-muted-foreground">Concluídas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-destructive">
              {receivingEntries.filter(e => e.is_scrap && filteredInvoices.some(i => i.id === e.invoice_id)).reduce((s, e) => s + e.total_bars, 0)}
            </p>
            <p className="text-xs text-muted-foreground">Barras Sucateadas</p>
          </CardContent>
        </Card>
      </div>

      {/* Invoice List */}
      <div className="space-y-3">
        {filteredInvoices.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-muted-foreground">Nenhuma nota encontrada</CardContent></Card>
        ) : filteredInvoices.map(inv => {
          const items = getItemsForInvoice(inv.id);
          const entries = getEntriesForInvoice(inv.id);
          const isExpanded = expandedInvoice === inv.id;
          const totalReceivedBars = entries.filter(e => !e.is_scrap).reduce((s, e) => s + e.total_bars, 0);
          const totalScrapBars = entries.filter(e => e.is_scrap).reduce((s, e) => s + e.total_bars, 0);
          const totalBars = items.reduce((s, i) => s + i.bar_quantity, 0);
          const returnInvoices = [...new Set(entries.map(e => e.return_invoice_number).filter(Boolean))];

          return (
            <Card key={inv.id} className="overflow-hidden">
              <div
                className="p-4 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                onClick={() => setExpandedInvoice(isExpanded ? null : inv.id)}
              >
                <div className="flex items-center gap-4 flex-wrap">
                  <div>
                    <p className="font-bold">NF {inv.invoice_number}</p>
                    <p className="text-sm text-muted-foreground">{inv.company} → {inv.painting_company}</p>
                  </div>
                  <Badge className={statusColors[inv.status]}>{statusLabels[inv.status]}</Badge>
                  <div className="text-sm text-muted-foreground">
                    {new Date(inv.invoice_date).toLocaleDateString('pt-BR')}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right text-sm">
                    <p><strong>{totalReceivedBars}</strong>/{totalBars} barras</p>
                    {totalScrapBars > 0 && <p className="text-destructive">{totalScrapBars} sucateadas</p>}
                    {returnInvoices.length > 0 && <p className="text-xs text-muted-foreground">NF Ret: {returnInvoices.join(', ')}</p>}
                  </div>
                  {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                </div>
              </div>

              {isExpanded && (
                <div className="border-t">
                  {/* Items table */}
                  <div className="p-4">
                    <h4 className="font-semibold mb-2 text-sm">Itens da Nota</h4>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Perfil</TableHead>
                            <TableHead>Cor</TableHead>
                            <TableHead>Tamanho (m)</TableHead>
                            <TableHead>Peso (kg)</TableHead>
                            <TableHead>Total Barras</TableHead>
                            <TableHead>Recebidas</TableHead>
                            <TableHead>Pendentes</TableHead>
                            <TableHead>Detalhes</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map(item => {
                            const itemEntries = getEntriesForItem(item.id);
                            return (
                              <TableRow key={item.id}>
                                <TableCell className="font-medium">{item.item_name}</TableCell>
                                <TableCell>{PAINT_COLORS.find(c => c.value === item.color)?.label}</TableCell>
                                <TableCell>{item.size_meters}</TableCell>
                                <TableCell>{Number(item.weight).toFixed(2)}</TableCell>
                                <TableCell>{item.bar_quantity}</TableCell>
                                <TableCell className="text-green-600 font-medium">{item.received_quantity}</TableCell>
                                <TableCell className={item.pending_quantity > 0 ? 'text-yellow-600 font-medium' : 'text-green-600'}>
                                  {item.pending_quantity}
                                </TableCell>
                                <TableCell>
                                  <Button variant="ghost" size="sm" onClick={() => setDetailInvoice({ item, entries: itemEntries })}>
                                    Ver
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>

                  {/* Receiving entries */}
                  <div className="p-4 border-t bg-muted/30">
                    <h4 className="font-semibold mb-2 text-sm">Lançamentos de Recebimento</h4>
                    {entries.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhum lançamento registrado</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Data</TableHead>
                              <TableHead>NF Retorno</TableHead>
                              <TableHead>Item</TableHead>
                              <TableHead>Cor</TableHead>
                              <TableHead>Pacotes</TableHead>
                              <TableHead>Barras/Pct</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead>Tipo</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {entries.map(entry => (
                              <TableRow key={entry.id}>
                                <TableCell>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</TableCell>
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
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Detail dialog */}
      <Dialog open={!!detailInvoice} onOpenChange={(open) => !open && setDetailInvoice(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Detalhes de Recebimento</DialogTitle></DialogHeader>
          {detailInvoice && (
            <div className="space-y-4">
              <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
                <p><strong>Perfil:</strong> {detailInvoice.item.item_name}</p>
                <p><strong>Cor:</strong> {PAINT_COLORS.find(c => c.value === detailInvoice.item.color)?.label}</p>
                <p><strong>Total Barras:</strong> {detailInvoice.item.bar_quantity}</p>
                <p><strong>Recebidas:</strong> {detailInvoice.item.received_quantity}</p>
                <p><strong>Pendentes:</strong> {detailInvoice.item.pending_quantity}</p>
              </div>
              {detailInvoice.entries.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Sem lançamentos</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>NF Retorno</TableHead>
                      <TableHead>Pcts</TableHead>
                      <TableHead>B/P</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Tipo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailInvoice.entries.map((e: any) => (
                      <TableRow key={e.id}>
                        <TableCell>{new Date(e.received_at).toLocaleDateString('pt-BR')}</TableCell>
                        <TableCell>{e.return_invoice_number || '-'}</TableCell>
                        <TableCell>{e.packages}</TableCell>
                        <TableCell>{e.bars_per_package}</TableCell>
                        <TableCell className="font-bold">{e.total_bars}</TableCell>
                        <TableCell>
                          {e.is_scrap ? <Badge variant="destructive" className="text-xs">Sucata</Badge> : <Badge variant="secondary" className="text-xs">Normal</Badge>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
