import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Boxes, ArrowDown, ArrowUp, Package, AlertTriangle, XCircle, Layers } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { colorLabel } from '@/lib/stockColors';
import {
  fetchProductsWithBalance, fmtDateTime, MOV_LABEL, productLabel, type ProductRow, type StockPackage,
} from '@/lib/stockApi';

export default function StockDashboard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [packages, setPackages] = useState<StockPackage[]>([]);
  const [movs, setMovs] = useState<any[]>([]);

  const load = async () => {
    const { products, packages } = await fetchProductsWithBalance();
    setProducts(products); setPackages(packages);
    let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(3000);
    if (from) q = q.gte('created_at', from);
    if (to) q = q.lte('created_at', to + 'T23:59:59');
    const { data } = await q;
    setMovs((data as any) || []);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const prodMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const active = movs.filter(m => !m.cancelled_at);
  const totalBars = products.reduce((s, p) => s + p.balance, 0);
  const totalPkgs = packages.filter(p => p.current_qty > 0).length;
  const entradas = active.filter(m => ['entrada', 'ajuste_positivo'].includes(m.mov_type)).reduce((s, m) => s + m.quantity, 0);
  const saidas = active.filter(m => ['saida', 'ajuste_negativo'].includes(m.mov_type)).reduce((s, m) => s + m.quantity, 0);
  const baixo = products.filter(p => p.status === 'baixo');
  const sem = products.filter(p => p.status === 'sem');

  const topStock = products.filter(p => p.balance > 0)
    .map(p => ({ name: `${p.item_name} ${Number(p.size_meters).toFixed(2)}m`, value: p.balance }))
    .sort((a, b) => b.value - a.value).slice(0, 10);

  const topExits = useMemo(() => {
    const map: Record<string, number> = {};
    active.filter(m => m.mov_type === 'saida').forEach(m => {
      const p = prodMap.get(m.product_id);
      const key = p ? p.item_name : '—';
      map[key] = (map[key] || 0) + m.quantity;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [active, prodMap]);

  const cards = [
    { icon: Layers, cls: 'text-primary', value: products.length, label: 'Produtos cadastrados' },
    { icon: Boxes, cls: 'text-primary', value: totalBars, label: 'Barras em estoque' },
    { icon: Package, cls: 'text-blue-600', value: totalPkgs, label: 'Pacotes ativos' },
    { icon: ArrowDown, cls: 'text-green-600', value: entradas, label: 'Entradas no período' },
    { icon: ArrowUp, cls: 'text-destructive', value: saidas, label: 'Saídas no período' },
    { icon: AlertTriangle, cls: 'text-amber-500', value: baixo.length, label: 'Estoque baixo' },
    { icon: XCircle, cls: 'text-destructive', value: sem.length, label: 'Sem estoque' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard de Estoque</h1>
          <p className="text-muted-foreground">Indicadores de saldo e movimentação</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/estoque-entrada">Nova entrada</Link></Button>
          <Button asChild variant="outline"><Link to="/estoque-saida">Nova saída</Link></Button>
          <Button asChild><Link to="/estoque-geral">Consultar estoque</Link></Button>
        </div>
      </div>

      <Card><CardContent className="pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="space-y-1"><Label>De</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label>Até</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
          <Button onClick={load}>Aplicar</Button>
        </div>
      </CardContent></Card>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {cards.map((c, i) => (
          <Card key={i}><CardContent className="p-4">
            <div className="flex items-center gap-3">
              <c.icon className={`h-7 w-7 ${c.cls}`} />
              <div><div className="text-2xl font-bold">{c.value}</div><div className="text-xs text-muted-foreground">{c.label}</div></div>
            </div>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Top 10 — Maior estoque (barras)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topStock} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip /><Bar dataKey="value" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Top 10 — Maiores saídas do período</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topExits} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" /><YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip /><Bar dataKey="value" fill="hsl(var(--destructive))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Movimentações recentes</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tipo</TableHead>
                <TableHead>Produto</TableHead><TableHead className="text-right">Qtde</TableHead></TableRow></TableHeader>
              <TableBody>
                {movs.slice(0, 10).map(m => {
                  const p = prodMap.get(m.product_id);
                  return (
                    <TableRow key={m.id} className={m.cancelled_at ? 'opacity-60 line-through' : ''}>
                      <TableCell className="text-xs">{fmtDateTime(m.created_at)}</TableCell>
                      <TableCell className="text-sm">{MOV_LABEL[m.mov_type] || m.mov_type}</TableCell>
                      <TableCell className="text-sm">{p ? `${productLabel(p)} · ${colorLabel(p.color)}` : '—'}</TableCell>
                      <TableCell className="text-right">{m.quantity}</TableCell>
                    </TableRow>
                  );
                })}
                {movs.length === 0 && <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Sem movimentações no período.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Alertas de estoque</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead>Cor</TableHead>
                <TableHead className="text-right">Saldo</TableHead><TableHead>Situação</TableHead></TableRow></TableHeader>
              <TableBody>
                {[...baixo, ...sem].slice(0, 10).map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm">{productLabel(p)}</TableCell>
                    <TableCell className="text-sm">{colorLabel(p.color)}</TableCell>
                    <TableCell className="text-right">{p.balance}</TableCell>
                    <TableCell><Badge className={p.status === 'baixo' ? 'bg-amber-500 text-white' : 'bg-destructive text-destructive-foreground'}>
                      {p.status === 'baixo' ? 'Estoque baixo' : 'Sem estoque'}</Badge></TableCell>
                  </TableRow>
                ))}
                {baixo.length + sem.length === 0 && <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Nenhum alerta.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
