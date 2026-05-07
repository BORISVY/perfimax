import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Package, CheckCircle, Clock, TrendingUp, AlertTriangle, Filter, X, Recycle, DollarSign } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Microtexturizado' },
];

const COLORS_CHART = ['hsl(215, 80%, 48%)', 'hsl(38, 92%, 50%)', 'hsl(142, 71%, 45%)', 'hsl(0, 72%, 51%)', 'hsl(270, 60%, 50%)'];

const PercentTooltip = ({ active, payload, label, allData, unit = '' }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-background border border-border rounded-md shadow-md p-2 text-xs space-y-1">
      <p className="font-semibold">{label}</p>
      {payload.map((p: any, i: number) => {
        const series = (allData || []).map((d: any) => Number(d[p.dataKey]) || 0);
        const total = series.reduce((s: number, v: number) => s + v, 0);
        const avg = series.length ? total / series.length : 0;
        const max = Math.max(...series, 0);
        const val = Number(p.value) || 0;
        const sharePct = total > 0 ? (val / total) * 100 : 0;
        const vsAvgPct = avg > 0 ? ((val - avg) / avg) * 100 : 0;
        const vsMaxPct = max > 0 ? (val / max) * 100 : 0;
        return (
          <div key={i} style={{ color: p.color }}>
            <div><strong>{p.name}:</strong> {val.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}{unit}</div>
            <div className="text-muted-foreground">{sharePct.toFixed(1)}% do total · {vsAvgPct >= 0 ? '+' : ''}{vsAvgPct.toFixed(1)}% vs média · {vsMaxPct.toFixed(0)}% do maior</div>
          </div>
        );
      })}
    </div>
  );
};

export default function DashboardPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<any[]>([]);
  const [receivingEntries, setReceivingEntries] = useState<any[]>([]);
  const [scrapSales, setScrapSales] = useState<any[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const [filterPaintingCompany, setFilterPaintingCompany] = useState('');
  const [filterProfile, setFilterProfile] = useState('');
  const [filterColor, setFilterColor] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [invRes, itemsRes, recRes, scrapRes] = await Promise.all([
      supabase.from('invoices').select('*'),
      supabase.from('invoice_items').select('*'),
      supabase.from('receiving_entries').select('*, invoice_items(item_name, color), invoices(invoice_number, company, painting_company)').order('created_at', { ascending: false }),
      supabase.from('scrap_sales').select('*').order('sale_date', { ascending: true }),
    ]);
    if (invRes.data) setInvoices(invRes.data);
    if (itemsRes.data) setInvoiceItems(itemsRes.data);
    if (recRes.data) setReceivingEntries(recRes.data);
    if (scrapRes.data) setScrapSales(scrapRes.data);
  };

  const clearFilters = () => {
    setDateFrom(''); setDateTo(''); setFilterCompany(''); setFilterPaintingCompany('');
    setFilterProfile(''); setFilterColor(''); setFilterStatus('');
  };

  const hasActiveFilters = dateFrom || dateTo || filterCompany || filterPaintingCompany || filterProfile || filterColor || filterStatus;

  // Filtered invoices
  const filteredInvoices = useMemo(() => invoices.filter(inv => {
    if (dateFrom && inv.invoice_date < dateFrom) return false;
    if (dateTo && inv.invoice_date > dateTo) return false;
    if (filterCompany && !inv.company.toLowerCase().includes(filterCompany.toLowerCase())) return false;
    if (filterPaintingCompany && !inv.painting_company.toLowerCase().includes(filterPaintingCompany.toLowerCase())) return false;
    if (filterStatus && inv.status !== filterStatus) return false;
    return true;
  }), [invoices, dateFrom, dateTo, filterCompany, filterPaintingCompany, filterStatus]);

  const filteredInvoiceIds = new Set(filteredInvoices.map(i => i.id));

  // Filtered items
  const filteredItems = useMemo(() => invoiceItems.filter(item => {
    if (!filteredInvoiceIds.has(item.invoice_id)) return false;
    if (filterProfile && !item.item_name.toLowerCase().includes(filterProfile.toLowerCase())) return false;
    if (filterColor && item.color !== filterColor) return false;
    return true;
  }), [invoiceItems, filteredInvoiceIds, filterProfile, filterColor]);

  const filteredItemIds = new Set(filteredItems.map(i => i.id));

  // Filtered receiving entries
  const filteredReceiving = useMemo(() => receivingEntries.filter(e => {
    if (!filteredInvoiceIds.has(e.invoice_id)) return false;
    if (filterProfile && !e.invoice_items?.item_name?.toLowerCase().includes(filterProfile.toLowerCase())) return false;
    if (filterColor && e.invoice_items?.color !== filterColor) return false;
    return true;
  }), [receivingEntries, filteredInvoiceIds, filterProfile, filterColor]);

  // KPIs
  const totalInvoices = filteredInvoices.length;
  const naPinturaCount = filteredInvoices.filter(i => i.status === 'na_pintura').length;
  const andamentoCount = filteredInvoices.filter(i => i.status === 'em_andamento').length;
  const recebidasCount = filteredInvoices.filter(i => i.status === 'recebida').length;
  
  const totalBars = filteredItems.reduce((s, i) => s + i.bar_quantity, 0);

  // Scrap KPIs
  const scrapEntries = filteredReceiving.filter(e => e.is_scrap);
  const totalScrapBars = scrapEntries.reduce((s, e) => s + e.total_bars, 0);

  // Scrap Sales KPIs
  const totalScrapSoldKg = scrapSales.reduce((s, e) => s + Number(e.weight_kg), 0);
  const totalScrapSoldValue = scrapSales.reduce((s, e) => s + Number(e.total_value), 0);

  // Scrap Sales chart by month
  const scrapSalesByMonth: Record<string, { kg: number; value: number }> = {};
  scrapSales.forEach(sale => {
    const month = sale.sale_date.substring(0, 7);
    if (!scrapSalesByMonth[month]) scrapSalesByMonth[month] = { kg: 0, value: 0 };
    scrapSalesByMonth[month].kg += Number(sale.weight_kg);
    scrapSalesByMonth[month].value += Number(sale.total_value);
  });
  const scrapSalesChartData = Object.entries(scrapSalesByMonth).map(([month, data]) => ({
    month: month.split('-').reverse().join('/'),
    kg: Number(data.kg.toFixed(2)),
    valor: Number(data.value.toFixed(2)),
  }));

  // Charts - weights computed from filtered items so color filter affects them
  const invoiceById = useMemo(() => {
    const m: Record<string, any> = {};
    invoices.forEach(i => { m[i.id] = i; });
    return m;
  }, [invoices]);

  // total weight respecting color/profile filter
  const totalWeight = filteredItems.reduce((s, i) => s + Number(i.weight || 0), 0);

  const weightByPainting: Record<string, number> = {};
  filteredItems.forEach(it => {
    const inv = invoiceById[it.invoice_id]; if (!inv) return;
    weightByPainting[inv.painting_company] = (weightByPainting[inv.painting_company] || 0) + Number(it.weight || 0);
  });
  const paintingChartData = Object.entries(weightByPainting).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  // Received weight per painting (from receiving entries, non-scrap)
  const receivedWeightByPainting: Record<string, number> = {};
  filteredReceiving.filter(e => !e.is_scrap).forEach(e => {
    const item = invoiceItems.find(i => i.id === e.invoice_item_id);
    if (!item || !filteredItemIds.has(item.id)) return;
    const inv = invoiceById[e.invoice_id]; if (!inv) return;
    const barWeight = item.bar_quantity > 0 ? Number(item.weight || 0) / item.bar_quantity : 0;
    receivedWeightByPainting[inv.painting_company] = (receivedWeightByPainting[inv.painting_company] || 0) + barWeight * e.total_bars;
  });
  const receivedPaintingData = Object.entries(receivedWeightByPainting).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  // Pending weight per painting
  const pendingWeightByPainting: Record<string, number> = {};
  filteredItems.forEach(it => {
    const inv = invoiceById[it.invoice_id]; if (!inv) return;
    const barWeight = it.bar_quantity > 0 ? Number(it.weight || 0) / it.bar_quantity : 0;
    pendingWeightByPainting[inv.painting_company] = (pendingWeightByPainting[inv.painting_company] || 0) + barWeight * (it.pending_quantity || 0);
  });
  const pendingPaintingData = Object.entries(pendingWeightByPainting).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  const weightByCompany: Record<string, number> = {};
  filteredItems.forEach(it => {
    const inv = invoiceById[it.invoice_id]; if (!inv) return;
    weightByCompany[inv.company] = (weightByCompany[inv.company] || 0) + Number(it.weight || 0);
  });
  const companyChartData = Object.entries(weightByCompany).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  const statusData = [
    { name: 'Na Pintura', value: naPinturaCount, color: 'hsl(215, 80%, 48%)' },
    { name: 'Em Andamento', value: andamentoCount, color: 'hsl(38, 92%, 50%)' },
    { name: 'Recebidas', value: recebidasCount, color: 'hsl(142, 71%, 45%)' },
  ].filter(d => d.value > 0);

  const receivedByDate: Record<string, { received: number; scrap: number }> = {};
  filteredReceiving.forEach(entry => {
    const date = new Date(entry.received_at).toLocaleDateString('pt-BR');
    if (!receivedByDate[date]) receivedByDate[date] = { received: 0, scrap: 0 };
    if (entry.is_scrap) {
      receivedByDate[date].scrap += entry.total_bars;
    } else {
      receivedByDate[date].received += entry.total_bars;
    }
  });
  const receivedTimeData = Object.entries(receivedByDate).map(([date, data]) => ({ date, ...data })).slice(-30);

  // Scrap by profile
  const scrapByProfile: Record<string, number> = {};
  scrapEntries.forEach(e => {
    const name = e.invoice_items?.item_name || 'N/A';
    scrapByProfile[name] = (scrapByProfile[name] || 0) + e.total_bars;
  });
  const scrapProfileData = Object.entries(scrapByProfile).map(([name, value]) => ({ name, value }));

  // Unique values for filter dropdowns
  const uniqueCompanies = [...new Set(invoices.map(i => i.company))];
  const uniquePaintingCompanies = [...new Set(invoices.map(i => i.painting_company))];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">Acompanhamento geral das movimentações</p>
        </div>
        <div className="flex gap-2">
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-1" /> Limpar Filtros
            </Button>
          )}
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
            <Filter className="h-4 w-4 mr-2" />
            Filtros {hasActiveFilters && <Badge variant="secondary" className="ml-1">Ativo</Badge>}
          </Button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Data Início</Label>
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Data Fim</Label>
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Fornecedor</Label>
                <Select value={filterCompany} onValueChange={setFilterCompany}>
                  <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todos</SelectItem>
                    {uniqueCompanies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Empresa de Pintura</Label>
                <Select value={filterPaintingCompany} onValueChange={setFilterPaintingCompany}>
                  <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todas</SelectItem>
                    {uniquePaintingCompanies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Perfil</Label>
                <Input placeholder="Buscar perfil..." value={filterProfile} onChange={e => setFilterProfile(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cor</Label>
                <Select value={filterColor} onValueChange={setFilterColor}>
                  <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todas</SelectItem>
                    {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todos</SelectItem>
                    <SelectItem value="na_pintura">Na Pintura</SelectItem>
                    <SelectItem value="em_andamento">Em Andamento</SelectItem>
                    <SelectItem value="recebida">Recebida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <FileText className="h-6 w-6 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{totalInvoices}</p>
            <p className="text-xs text-muted-foreground">Total Notas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-6 w-6 mx-auto mb-2 text-status-na-pintura" />
            <p className="text-2xl font-bold">{naPinturaCount}</p>
            <p className="text-xs text-muted-foreground">Na Pintura</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="h-6 w-6 mx-auto mb-2 text-status-andamento" />
            <p className="text-2xl font-bold">{andamentoCount}</p>
            <p className="text-xs text-muted-foreground">Em Andamento</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle className="h-6 w-6 mx-auto mb-2 text-status-recebida" />
            <p className="text-2xl font-bold">{recebidasCount}</p>
            <p className="text-xs text-muted-foreground">Recebidas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Package className="h-6 w-6 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{totalBars.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Total Barras</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="h-6 w-6 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{totalWeight.toFixed(0)}</p>
            <p className="text-xs text-muted-foreground">Peso Total (kg)</p>
          </CardContent>
        </Card>
        <Card className="border-destructive/30">
          <CardContent className="p-4 text-center">
            <AlertTriangle className="h-6 w-6 mx-auto mb-2 text-destructive" />
            <p className="text-2xl font-bold text-destructive">{totalScrapBars.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Barras Sucateadas</p>
          </CardContent>
        </Card>
      </div>

      {/* Scrap Sales KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-status-recebida/30">
          <CardContent className="p-4 flex items-center gap-3">
            <Recycle className="h-8 w-8 text-status-recebida" />
            <div>
              <p className="text-2xl font-bold">{totalScrapSoldKg.toFixed(2)} kg</p>
              <p className="text-xs text-muted-foreground">Sucata Vendida (Total)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-status-recebida/30">
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="h-8 w-8 text-status-recebida" />
            <div>
              <p className="text-2xl font-bold">R$ {totalScrapSoldValue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Receita com Sucata (Total)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Status das Notas</CardTitle></CardHeader>
          <CardContent>
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                    {statusData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Peso Total Comprado por Pintura (kg)</CardTitle></CardHeader>
          <CardContent>
            {paintingChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={paintingChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} angle={-90} textAnchor="end" interval={0} height={100} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={paintingChartData} unit=" kg" />} />
                  <Bar dataKey="value" name="Peso (kg)" fill="hsl(215, 80%, 48%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Peso Recebido por Pintura (kg)</CardTitle></CardHeader>
          <CardContent>
            {receivedPaintingData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={receivedPaintingData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} angle={-90} textAnchor="end" interval={0} height={100} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={receivedPaintingData} unit=" kg" />} />
                  <Bar dataKey="value" name="Recebido (kg)" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Peso em Aberto por Pintura (kg)</CardTitle></CardHeader>
          <CardContent>
            {pendingPaintingData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={pendingPaintingData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} angle={-90} textAnchor="end" interval={0} height={100} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={pendingPaintingData} unit=" kg" />} />
                  <Bar dataKey="value" name="Em Aberto (kg)" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Peso por Empresa (kg)</CardTitle></CardHeader>
          <CardContent>
            {companyChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={companyChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} angle={-90} textAnchor="end" interval={0} height={100} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={companyChartData} unit=" kg" />} />
                  <Bar dataKey="value" name="Peso (kg)" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Barras Recebidas vs Sucateadas por Dia</CardTitle></CardHeader>
          <CardContent>
            {receivedTimeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={receivedTimeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" fontSize={10} angle={-90} textAnchor="end" interval={0} height={80} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={receivedTimeData} />} />
                  <Bar dataKey="received" name="Recebidas" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="scrap" name="Sucateadas" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        {scrapProfileData.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Sucata por Perfil (barras)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={scrapProfileData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} angle={-90} textAnchor="end" interval={0} height={100} />
                  <YAxis fontSize={12} />
                  <Tooltip content={<PercentTooltip allData={scrapProfileData} />} />
                  <Bar dataKey="value" name="Barras Sucateadas" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {scrapSalesChartData.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Venda de Sucata por Mês</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={scrapSalesChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" fontSize={11} angle={-90} textAnchor="end" interval={0} height={70} />
                  <YAxis yAxisId="kg" fontSize={12} orientation="left" />
                  <YAxis yAxisId="valor" fontSize={12} orientation="right" />
                  <Tooltip formatter={(value: number, name: string) => [name === 'valor' ? `R$ ${value.toFixed(2)}` : `${value} kg`, name === 'valor' ? 'Valor (R$)' : 'Peso (kg)']} />
                  <Bar yAxisId="kg" dataKey="kg" name="Peso (kg)" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="valor" dataKey="valor" name="Valor (R$)" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
