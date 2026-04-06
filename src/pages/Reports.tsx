import { useState, useEffect, useRef } from 'react';
import { formatDateBR } from '@/lib/dateUtils';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, FileText } from 'lucide-react';
import { toast } from 'sonner';

export default function Reports() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<any[]>([]);
  const [receivingEntries, setReceivingEntries] = useState<any[]>([]);
  const [reportType, setReportType] = useState('general');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [invRes, itemsRes, recRes] = await Promise.all([
      supabase.from('invoices').select('*').order('invoice_date', { ascending: false }),
      supabase.from('invoice_items').select('*, invoices(invoice_number, company, painting_company)'),
      supabase.from('receiving_entries').select('*, invoice_items(item_name, color), invoices(invoice_number, company)').order('received_at', { ascending: false }),
    ]);
    if (invRes.data) setInvoices(invRes.data);
    if (itemsRes.data) setInvoiceItems(itemsRes.data);
    if (recRes.data) setReceivingEntries(recRes.data);
  };

  const filteredInvoices = invoices.filter(inv => {
    if (dateFrom && new Date(inv.invoice_date) < new Date(dateFrom)) return false;
    if (dateTo && new Date(inv.invoice_date) > new Date(dateTo)) return false;
    if (filterCompany && !inv.company.toLowerCase().includes(filterCompany.toLowerCase()) &&
      !inv.painting_company.toLowerCase().includes(filterCompany.toLowerCase())) return false;
    return true;
  });

  const handlePrint = () => {
    const content = reportRef.current;
    if (!content) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Permita pop-ups para gerar o relatório');
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>AlumControl - Relatório</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
            h1 { color: #1e40af; border-bottom: 2px solid #1e40af; padding-bottom: 10px; }
            h2 { color: #374151; margin-top: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
            th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
            th { background: #f3f4f6; font-weight: 600; }
            .text-right { text-align: right; }
            .summary { background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 15px 0; }
            .status-enviada { color: #2563eb; }
            .status-andamento { color: #d97706; }
            .status-recebida { color: #16a34a; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          ${content.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const statusLabels: Record<string, string> = { enviada: 'Enviada', em_andamento: 'Em Andamento', recebida: 'Recebida' };
  const totalWeight = filteredInvoices.reduce((s, i) => s + Number(i.total_weight), 0);
  const colorLabels: Record<string, string> = { branca: 'Branca', preta: 'Preta', amadeirado: 'Amadeirado', natural: 'Natural', preto_microtexturizado: 'Preto Microtexturizado' };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
          <p className="text-muted-foreground">Gere relatórios para impressão em PDF</p>
        </div>
        <Button onClick={handlePrint}><Download className="h-4 w-4 mr-2" />Imprimir / Gerar PDF</Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Filtros</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Tipo de Relatório</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">Geral - Notas Fiscais</SelectItem>
                  <SelectItem value="items">Por Itens</SelectItem>
                  <SelectItem value="receiving">Recebimentos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Data Início</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Data Fim</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Empresa</Label>
              <Input value={filterCompany} onChange={(e) => setFilterCompany(e.target.value)} placeholder="Filtrar..." />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report preview */}
      <Card>
        <CardContent className="p-6">
          <div ref={reportRef}>
            <h1>AlumControl - Relatório</h1>
            <p>Gerado em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}</p>
            {dateFrom && <p>Período: {new Date(dateFrom).toLocaleDateString('pt-BR')} a {dateTo ? new Date(dateTo).toLocaleDateString('pt-BR') : 'atual'}</p>}

            <div className="summary">
              <strong>Resumo:</strong> {filteredInvoices.length} notas | Peso total: {totalWeight.toFixed(2)} kg |
              Enviadas: {filteredInvoices.filter(i => i.status === 'enviada').length} |
              Em Andamento: {filteredInvoices.filter(i => i.status === 'em_andamento').length} |
              Recebidas: {filteredInvoices.filter(i => i.status === 'recebida').length}
            </div>

            {reportType === 'general' && (
              <>
                <h2>Notas Fiscais</h2>
                <table>
                  <thead>
                    <tr><th>Nº</th><th>Data</th><th>Empresa</th><th>Pintura</th><th>Peso (kg)</th><th>Divergência</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map(inv => (
                      <tr key={inv.id}>
                        <td>{inv.invoice_number}</td>
                        <td>{new Date(inv.invoice_date).toLocaleDateString('pt-BR')}</td>
                        <td>{inv.company}</td>
                        <td>{inv.painting_company}</td>
                        <td className="text-right">{Number(inv.total_weight).toFixed(2)}</td>
                        <td className="text-right">{Number(inv.total_divergence_index).toFixed(2)}%</td>
                        <td className={`status-${inv.status === 'em_andamento' ? 'andamento' : inv.status}`}>{statusLabels[inv.status]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {reportType === 'items' && (
              <>
                <h2>Itens por Nota</h2>
                <table>
                  <thead>
                    <tr><th>Nota</th><th>Perfil</th><th>Cor</th><th>Tamanho</th><th>Barras</th><th>Peso</th><th>Pendente</th><th>Recebido</th></tr>
                  </thead>
                  <tbody>
                    {invoiceItems
                      .filter(item => {
                        const inv = filteredInvoices.find(i => i.id === item.invoice_id);
                        return !!inv;
                      })
                      .map(item => (
                        <tr key={item.id}>
                          <td>{item.invoices?.invoice_number}</td>
                          <td>{item.item_name}</td>
                          <td>{colorLabels[item.color] || item.color}</td>
                          <td>{Number(item.size_meters).toFixed(3)}m</td>
                          <td>{item.bar_quantity}</td>
                          <td className="text-right">{Number(item.weight).toFixed(2)}</td>
                          <td>{item.pending_quantity}</td>
                          <td>{item.received_quantity}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </>
            )}

            {reportType === 'receiving' && (
              <>
                <h2>Recebimentos</h2>
                <table>
                  <thead>
                    <tr><th>Data</th><th>Nota</th><th>Item</th><th>Cor</th><th>Pacotes</th><th>Barras/Pct</th><th>Total</th></tr>
                  </thead>
                  <tbody>
                    {receivingEntries
                      .filter(e => {
                        if (dateFrom && new Date(e.received_at) < new Date(dateFrom)) return false;
                        if (dateTo && new Date(e.received_at) > new Date(dateTo + 'T23:59:59')) return false;
                        return true;
                      })
                      .map(entry => (
                        <tr key={entry.id}>
                          <td>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</td>
                          <td>{entry.invoices?.invoice_number}</td>
                          <td>{entry.invoice_items?.item_name}</td>
                          <td>{colorLabels[entry.invoice_items?.color] || entry.invoice_items?.color}</td>
                          <td>{entry.packages}</td>
                          <td>{entry.bars_per_package}</td>
                          <td>{entry.total_bars}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
