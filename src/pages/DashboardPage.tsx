import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FileText, Package, CheckCircle, Clock, TrendingUp, Search, History } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

const COLORS_CHART = ['hsl(215, 80%, 48%)', 'hsl(38, 92%, 50%)', 'hsl(142, 71%, 45%)', 'hsl(0, 72%, 51%)', 'hsl(270, 60%, 50%)'];

export default function DashboardPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<any[]>([]);
  const [receivingEntries, setReceivingEntries] = useState<any[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterCompany, setFilterCompany] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [invRes, itemsRes, recRes] = await Promise.all([
      supabase.from('invoices').select('*'),
      supabase.from('invoice_items').select('*'),
      supabase.from('receiving_entries').select('*, invoice_items(item_name, color), invoices(invoice_number, company, painting_company)').order('created_at', { ascending: false }),
    ]);
    if (invRes.data) setInvoices(invRes.data);
    if (itemsRes.data) setInvoiceItems(itemsRes.data);
    if (recRes.data) setReceivingEntries(recRes.data);
  };

  const totalInvoices = invoices.length;
  const enviadasCount = invoices.filter(i => i.status === 'enviada').length;
  const andamentoCount = invoices.filter(i => i.status === 'em_andamento').length;
  const recebidasCount = invoices.filter(i => i.status === 'recebida').length;
  const totalWeight = invoices.reduce((s, i) => s + Number(i.total_weight), 0);
  const totalBars = invoiceItems.reduce((s, i) => s + i.bar_quantity, 0);

  // Weight by painting company
  const weightByPainting: Record<string, number> = {};
  invoices.forEach(inv => {
    weightByPainting[inv.painting_company] = (weightByPainting[inv.painting_company] || 0) + Number(inv.total_weight);
  });
  const paintingChartData = Object.entries(weightByPainting).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  // Weight by company
  const weightByCompany: Record<string, number> = {};
  invoices.forEach(inv => {
    weightByCompany[inv.company] = (weightByCompany[inv.company] || 0) + Number(inv.total_weight);
  });
  const companyChartData = Object.entries(weightByCompany).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));

  // Status chart
  const statusData = [
    { name: 'Enviadas', value: enviadasCount, color: 'hsl(215, 80%, 48%)' },
    { name: 'Em Andamento', value: andamentoCount, color: 'hsl(38, 92%, 50%)' },
    { name: 'Recebidas', value: recebidasCount, color: 'hsl(142, 71%, 45%)' },
  ].filter(d => d.value > 0);

  // Received over time
  const receivedByDate: Record<string, number> = {};
  receivingEntries.forEach(entry => {
    const date = new Date(entry.received_at).toLocaleDateString('pt-BR');
    receivedByDate[date] = (receivedByDate[date] || 0) + entry.total_bars;
  });
  const receivedTimeData = Object.entries(receivedByDate).map(([date, total]) => ({ date, total })).slice(-30);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">Acompanhamento geral das movimentações</p>
        </div>
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogTrigger asChild>
            <Button variant="outline"><History className="h-4 w-4 mr-2" />Histórico Completo</Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Histórico de Movimentações</DialogTitle></DialogHeader>
            <div className="flex gap-2 mb-4">
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} placeholder="De" />
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} placeholder="Até" />
              <Input value={filterCompany} onChange={(e) => setFilterCompany(e.target.value)} placeholder="Empresa..." />
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Nota</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Total Barras</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receivingEntries
                  .filter(e => {
                    if (dateFrom && new Date(e.received_at) < new Date(dateFrom)) return false;
                    if (dateTo && new Date(e.received_at) > new Date(dateTo + 'T23:59:59')) return false;
                    if (filterCompany && !e.invoices?.company?.toLowerCase().includes(filterCompany.toLowerCase()) &&
                      !e.invoices?.painting_company?.toLowerCase().includes(filterCompany.toLowerCase())) return false;
                    return true;
                  })
                  .map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell>{new Date(entry.received_at).toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>{entry.invoices?.invoice_number}</TableCell>
                      <TableCell>{entry.invoice_items?.item_name}</TableCell>
                      <TableCell>{entry.invoices?.company}</TableCell>
                      <TableCell className="font-bold">{entry.total_bars}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <FileText className="h-6 w-6 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{totalInvoices}</p>
            <p className="text-xs text-muted-foreground">Total Notas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-6 w-6 mx-auto mb-2 text-status-enviada" />
            <p className="text-2xl font-bold">{enviadasCount}</p>
            <p className="text-xs text-muted-foreground">Enviadas</p>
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
                    {statusData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Peso por Empresa de Pintura (kg)</CardTitle></CardHeader>
          <CardContent>
            {paintingChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={paintingChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(215, 80%, 48%)" radius={[4, 4, 0, 0]} />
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
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Barras Recebidas por Dia</CardTitle></CardHeader>
          <CardContent>
            {receivedTimeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={receivedTimeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" fontSize={10} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Line type="monotone" dataKey="total" stroke="hsl(142, 71%, 45%)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-8">Sem dados</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
