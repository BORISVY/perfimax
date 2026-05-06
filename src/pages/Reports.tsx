import { useState, useEffect, useRef } from 'react';
import { formatDateBR } from '@/lib/dateUtils';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, FileText, Package, BarChart3, Recycle, TrendingUp, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const PAINT_COLORS: Record<string, string> = { branca: 'Branca', preta: 'Preta', amadeirado: 'Amadeirado', natural: 'Natural', preto_microtexturizado: 'Preto Microtexturizado' };
const statusLabels: Record<string, string> = { na_pintura: 'Na Pintura', em_andamento: 'Em Andamento', recebida: 'Recebida' };

type ReportType = 'menu' | 'invoices' | 'items' | 'receiving' | 'stock' | 'weight_period' | 'weight_company' | 'weight_painting' | 'scrap_sales';

export default function Reports() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<any[]>([]);
  const [receivingEntries, setReceivingEntries] = useState<any[]>([]);
  const [scrapSales, setScrapSales] = useState<any[]>([]);
  const [reportType, setReportType] = useState<ReportType>('menu');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const [filterPainting, setFilterPainting] = useState('');
  const [filterInvoiceNumber, setFilterInvoiceNumber] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    const [invRes, itemsRes, recRes, scrapRes] = await Promise.all([
      supabase.from('invoices').select('*').order('invoice_date', { ascending: false }),
      supabase.from('invoice_items').select('*, invoices(invoice_number, company, painting_company)'),
      supabase.from('receiving_entries').select('*, invoice_items(item_name, color), invoices(invoice_number, company)').order('received_at', { ascending: false }),
      supabase.from('scrap_sales').select('*').order('sale_date', { ascending: false }),
    ]);
    if (invRes.data) setInvoices(invRes.data);
    if (itemsRes.data) setInvoiceItems(itemsRes.data);
    if (recRes.data) setReceivingEntries(recRes.data);
    if (scrapRes.data) setScrapSales(scrapRes.data);
  };

  const filteredInvoices = invoices.filter(inv => {
    if (dateFrom && inv.invoice_date < dateFrom) return false;
    if (dateTo && inv.invoice_date > dateTo) return false;
    if (filterCompany && !inv.company.toLowerCase().includes(filterCompany.toLowerCase())) return false;
    if (filterPainting && !inv.painting_company.toLowerCase().includes(filterPainting.toLowerCase())) return false;
    if (filterInvoiceNumber && !String(inv.invoice_number).toLowerCase().includes(filterInvoiceNumber.toLowerCase())) return false;
    return true;
  });

  const filteredItems = invoiceItems.filter(item => filteredInvoices.some(i => i.id === item.invoice_id));
  const filteredReceiving = receivingEntries.filter(e => {
    if (dateFrom && new Date(e.received_at) < new Date(dateFrom)) return false;
    if (dateTo && new Date(e.received_at) > new Date(dateTo + 'T23:59:59')) return false;
    return true;
  });
  const filteredScrap = scrapSales.filter(s => {
    if (dateFrom && s.sale_date < dateFrom) return false;
    if (dateTo && s.sale_date > dateTo) return false;
    return true;
  });

  const handlePrint = () => {
    const content = reportRef.current;
    if (!content) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast.error('Permita pop-ups para gerar o relatório'); return; }
    printWindow.document.write(`<html><head><title>PerfMax - Relatório</title><style>body{font-family:Arial,sans-serif;padding:20px;color:#333}h1{color:#1e40af;border-bottom:2px solid #1e40af;padding-bottom:10px}h2{color:#374151;margin-top:20px}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px}th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left}th{background:#f3f4f6;font-weight:600}.text-right{text-align:right}.summary{background:#f0f9ff;padding:15px;border-radius:8px;margin:15px 0}@media print{body{padding:0}}</style></head><body>${content.innerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.print();
  };

  const totalWeight = filteredInvoices.reduce((s, i) => s + Number(i.total_weight), 0);

  const weightByCompany: Record<string, number> = {};
  filteredInvoices.forEach(inv => { weightByCompany[inv.company] = (weightByCompany[inv.company] || 0) + Number(inv.total_weight); });

  const weightByPainting: Record<string, number> = {};
  filteredInvoices.forEach(inv => { weightByPainting[inv.painting_company] = (weightByPainting[inv.painting_company] || 0) + Number(inv.total_weight); });

  const stockItems: Record<string, { item_name: string; size: number; colors: Record<string, number>; total: number }> = {};
  invoiceItems.filter(i => i.pending_quantity > 0).forEach(item => {
    const key = `${item.item_name}_${item.size_meters}`;
    if (!stockItems[key]) stockItems[key] = { item_name: item.item_name, size: Number(item.size_meters), colors: {}, total: 0 };
    const cl = PAINT_COLORS[item.color] || item.color;
    stockItems[key].colors[cl] = (stockItems[key].colors[cl] || 0) + item.pending_quantity;
    stockItems[key].total += item.pending_quantity;
  });

  const reportOptions = [
    { id: 'invoices' as ReportType, label: 'Notas Fiscais', desc: 'Relação completa de notas fiscais', icon: FileText },
    { id: 'items' as ReportType, label: 'Itens por Nota', desc: 'Detalhamento de itens em cada nota', icon: Package },
    { id: 'receiving' as ReportType, label: 'Recebimentos', desc: 'Histórico de recebimentos de barras', icon: BarChart3 },
    { id: 'stock' as ReportType, label: 'Estoque em Pintura', desc: 'Barras pendentes de recebimento por cor', icon: Package },
    { id: 'weight_period' as ReportType, label: 'Kg por Período', desc: 'Total de quilos comprados no período', icon: TrendingUp },
    { id: 'weight_company' as ReportType, label: 'Kg por Empresa', desc: 'Peso total agrupado por empresa fornecedora', icon: TrendingUp },
    { id: 'weight_painting' as ReportType, label: 'Kg por Pintura', desc: 'Peso total agrupado por empresa de pintura', icon: TrendingUp },
    { id: 'scrap_sales' as ReportType, label: 'Vendas de Sucata', desc: 'Histórico de vendas de sucata', icon: Recycle },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
          <p className="text-muted-foreground">Selecione um relatório, aplique filtros e exporte em PDF</p>
        </div>
        {reportType !== 'menu' && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setReportType('menu')}><ArrowLeft className="h-4 w-4 mr-2" />Voltar</Button>
            <Button onClick={handlePrint}><Download className="h-4 w-4 mr-2" />Exportar PDF</Button>
          </div>
        )}
      </div>

      {reportType === 'menu' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {reportOptions.map(opt => (
            <Card key={opt.id} className="cursor-pointer hover:border-primary transition-colors" onClick={() => setReportType(opt.id)}>
              <CardContent className="p-6 text-center space-y-2">
                <opt.icon className="h-8 w-8 mx-auto text-primary" />
                <h3 className="font-semibold">{opt.label}</h3>
                <p className="text-xs text-muted-foreground">{opt.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">Filtros</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="space-y-2"><Label>Data Início</Label><Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></div>
                <div className="space-y-2"><Label>Data Fim</Label><Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} /></div>
                <div className="space-y-2"><Label>Empresa</Label><Input value={filterCompany} onChange={e => setFilterCompany(e.target.value)} placeholder="Filtrar..." /></div>
                <div className="space-y-2"><Label>Pintura</Label><Input value={filterPainting} onChange={e => setFilterPainting(e.target.value)} placeholder="Filtrar..." /></div>
                <div className="space-y-2"><Label>Nº Nota Fiscal</Label><Input value={filterInvoiceNumber} onChange={e => setFilterInvoiceNumber(e.target.value)} placeholder="Filtrar..." /></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div ref={reportRef}>
                <h1>PerfMax - Relatório</h1>
                <p>Gerado em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}</p>
                {dateFrom && <p>Período: {formatDateBR(dateFrom)} a {dateTo ? formatDateBR(dateTo) : 'atual'}</p>}

                {reportType === 'invoices' && (
                  <>
                    <h2>Notas Fiscais</h2>
                    <div className="summary"><strong>Resumo:</strong> {filteredInvoices.length} notas | Peso total: {totalWeight.toFixed(2)} kg | Na Pintura: {filteredInvoices.filter(i => i.status === 'na_pintura').length} | Em Andamento: {filteredInvoices.filter(i => i.status === 'em_andamento').length} | Recebidas: {filteredInvoices.filter(i => i.status === 'recebida').length}</div>
                    <table><thead><tr><th>Nº</th><th>Data Nota</th><th>Data Remessa</th><th>Empresa</th><th>Pintura</th><th>Peso (kg)</th><th>Divergência</th><th>Status</th></tr></thead><tbody>
                      {filteredInvoices.map(inv => (<tr key={inv.id}><td>{inv.invoice_number}</td><td>{formatDateBR(inv.invoice_date)}</td><td>{new Date(inv.shipment_date).toLocaleDateString('pt-BR')}</td><td>{inv.company}</td><td>{inv.painting_company}</td><td className="text-right">{Number(inv.total_weight).toFixed(2)}</td><td className="text-right">{Number(inv.total_divergence_index).toFixed(2)}%</td><td>{statusLabels[inv.status]}</td></tr>))}
                      <tr><td colSpan={5} className="text-right"><strong>TOTAL ({filteredInvoices.length} notas)</strong></td><td className="text-right"><strong>{totalWeight.toFixed(2)}</strong></td><td colSpan={2}></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'items' && (
                  <>
                    <h2>Itens por Nota</h2>
                    <table><thead><tr><th>Nota</th><th>Perfil</th><th>Cor</th><th>Tamanho</th><th>Barras</th><th>Peso</th><th>Pendente</th><th>Recebido</th></tr></thead><tbody>
                      {filteredItems.map(item => (<tr key={item.id}><td>{item.invoices?.invoice_number}</td><td>{item.item_name}</td><td>{PAINT_COLORS[item.color] || item.color}</td><td>{Number(item.size_meters).toFixed(3)}m</td><td>{item.bar_quantity}</td><td className="text-right">{Number(item.weight).toFixed(2)}</td><td>{item.pending_quantity}</td><td>{item.received_quantity}</td></tr>))}
                      <tr><td colSpan={4} className="text-right"><strong>TOTAL</strong></td><td><strong>{filteredItems.reduce((s,i)=>s+i.bar_quantity,0)}</strong></td><td className="text-right"><strong>{filteredItems.reduce((s,i)=>s+Number(i.weight),0).toFixed(2)}</strong></td><td><strong>{filteredItems.reduce((s,i)=>s+i.pending_quantity,0)}</strong></td><td><strong>{filteredItems.reduce((s,i)=>s+i.received_quantity,0)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'receiving' && (
                  <>
                    <h2>Recebimentos</h2>
                    <table><thead><tr><th>Data</th><th>Nota</th><th>Item</th><th>Cor</th><th>Pacotes</th><th>Barras/Pct</th><th>Total</th><th>Tipo</th></tr></thead><tbody>
                      {filteredReceiving.map(e => (<tr key={e.id}><td>{formatDateBR(e.received_at)}</td><td>{e.invoices?.invoice_number}</td><td>{e.invoice_items?.item_name}</td><td>{PAINT_COLORS[e.invoice_items?.color] || e.invoice_items?.color}</td><td>{e.packages}</td><td>{e.bars_per_package}</td><td>{e.total_bars}</td><td>{e.is_scrap ? 'Sucata' : 'Normal'}</td></tr>))}
                      <tr><td colSpan={6} className="text-right"><strong>TOTAL</strong></td><td><strong>{filteredReceiving.reduce((s,e)=>s+(e.total_bars||0),0)}</strong></td><td></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'stock' && (
                  <>
                    <h2>Estoque Completo em Pintura</h2>
                    <table><thead><tr><th>Perfil</th><th>Tamanho</th>{Object.values(PAINT_COLORS).map(c => <th key={c}>{c}</th>)}<th>Total</th></tr></thead><tbody>
                      {Object.values(stockItems).sort((a, b) => a.item_name.localeCompare(b.item_name)).map((item, idx) => (<tr key={idx}><td>{item.item_name}</td><td>{item.size.toFixed(3)}m</td>{Object.values(PAINT_COLORS).map(c => <td key={c} className="text-right">{item.colors[c] || '-'}</td>)}<td className="text-right"><strong>{item.total}</strong></td></tr>))}
                      <tr><td colSpan={2 + Object.values(PAINT_COLORS).length} className="text-right"><strong>TOTAL</strong></td><td className="text-right"><strong>{Object.values(stockItems).reduce((s,i)=>s+i.total,0)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'weight_period' && (
                  <>
                    <h2>Total de Kg Comprado por Período</h2>
                    <div className="summary"><strong>Total no período:</strong> {totalWeight.toFixed(2)} kg em {filteredInvoices.length} notas</div>
                    <table><thead><tr><th>Mês</th><th>Notas</th><th>Peso (kg)</th></tr></thead><tbody>
                      {(() => { const byMonth: Record<string, { count: number; weight: number }> = {}; filteredInvoices.forEach(inv => { const m = inv.invoice_date.substring(0, 7); if (!byMonth[m]) byMonth[m] = { count: 0, weight: 0 }; byMonth[m].count++; byMonth[m].weight += Number(inv.total_weight); }); return Object.entries(byMonth).sort().map(([m, d]) => <tr key={m}><td>{m.split('-').reverse().join('/')}</td><td>{d.count}</td><td className="text-right">{d.weight.toFixed(2)}</td></tr>); })()}
                      <tr><td className="text-right"><strong>TOTAL</strong></td><td><strong>{filteredInvoices.length}</strong></td><td className="text-right"><strong>{totalWeight.toFixed(2)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'weight_company' && (
                  <>
                    <h2>Kg por Empresa</h2>
                    <table><thead><tr><th>Empresa</th><th>Notas</th><th>Peso (kg)</th></tr></thead><tbody>
                      {Object.entries(weightByCompany).sort((a, b) => b[1] - a[1]).map(([name, weight]) => (<tr key={name}><td>{name}</td><td>{filteredInvoices.filter(i => i.company === name).length}</td><td className="text-right">{weight.toFixed(2)}</td></tr>))}
                      <tr><td className="text-right"><strong>TOTAL</strong></td><td><strong>{filteredInvoices.length}</strong></td><td className="text-right"><strong>{totalWeight.toFixed(2)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'weight_painting' && (
                  <>
                    <h2>Kg por Empresa de Pintura</h2>
                    <table><thead><tr><th>Empresa de Pintura</th><th>Notas</th><th>Peso (kg)</th></tr></thead><tbody>
                      {Object.entries(weightByPainting).sort((a, b) => b[1] - a[1]).map(([name, weight]) => (<tr key={name}><td>{name}</td><td>{filteredInvoices.filter(i => i.painting_company === name).length}</td><td className="text-right">{weight.toFixed(2)}</td></tr>))}
                      <tr><td className="text-right"><strong>TOTAL</strong></td><td><strong>{filteredInvoices.length}</strong></td><td className="text-right"><strong>{totalWeight.toFixed(2)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}

                {reportType === 'scrap_sales' && (
                  <>
                    <h2>Vendas de Sucata</h2>
                    <div className="summary"><strong>Total:</strong> {filteredScrap.reduce((s, e) => s + Number(e.weight_kg), 0).toFixed(2)} kg | R$ {filteredScrap.reduce((s, e) => s + Number(e.total_value), 0).toFixed(2)}</div>
                    <table><thead><tr><th>Data</th><th>Comprador</th><th>Peso (kg)</th><th>Valor Unit.</th><th>Valor Total</th></tr></thead><tbody>
                      {filteredScrap.map(s => (<tr key={s.id}><td>{formatDateBR(s.sale_date)}</td><td>{s.buyer_name}</td><td className="text-right">{Number(s.weight_kg).toFixed(2)}</td><td className="text-right">R$ {Number(s.unit_price).toFixed(2)}</td><td className="text-right">R$ {Number(s.total_value).toFixed(2)}</td></tr>))}
                      <tr><td colSpan={2} className="text-right"><strong>TOTAL</strong></td><td className="text-right"><strong>{filteredScrap.reduce((s,e)=>s+Number(e.weight_kg),0).toFixed(2)}</strong></td><td></td><td className="text-right"><strong>R$ {filteredScrap.reduce((s,e)=>s+Number(e.total_value),0).toFixed(2)}</strong></td></tr>
                    </tbody></table>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
