import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Boxes, ArrowDownUp, TrendingDown, ScanLine } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function StockDashboard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [balances, setBalances] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [exits, setExits] = useState<any[]>([]);
  const [invs, setInvs] = useState<any[]>([]);

  const load = async () => {
    const { data: b } = await supabase.from('stock_balances' as any).select('*').gt('bars_quantity', 0);
    setBalances((b as any) || []);
    let qe = supabase.from('stock_entries' as any).select('*');
    let qs = supabase.from('stock_exits' as any).select('*');
    let qi = supabase.from('stock_inventories' as any).select('*');
    if (from) { qe = qe.gte('created_at', from); qs = qs.gte('created_at', from); qi = qi.gte('created_at', from); }
    if (to) { const t = to + 'T23:59:59'; qe = qe.lte('created_at', t); qs = qs.lte('created_at', t); qi = qi.lte('created_at', t); }
    const [{ data: e }, { data: s }, { data: i }] = await Promise.all([qe, qs, qi]);
    setEntries((e as any) || []); setExits((s as any) || []); setInvs((i as any) || []);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const totalBars = balances.reduce((s, b) => s + Number(b.bars_quantity), 0);
  const totalEntries = entries.reduce((s, e) => s + e.total_bars, 0);
  const totalExits = exits.reduce((s, e) => s + e.total_bars, 0);

  const groupBy = (arr: any[], field = 'total_bars') => {
    const map: Record<string, number> = {};
    arr.forEach(r => { map[r.item_name] = (map[r.item_name] || 0) + (field === 'count' ? 1 : Number(r[field])); });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  };
  const topExits = groupBy(exits);
  const topStock = balances.map(b => ({ name: `${b.item_name} ${Number(b.size_meters).toFixed(2)}m`, value: Number(b.bars_quantity) })).sort((a, b) => b.value - a.value).slice(0, 10);
  const topInvs = groupBy(invs, 'count');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard de Estoque</h1>
        <p className="text-muted-foreground">Indicadores de movimentação e saldo</p>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1"><Label>De</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
            <div className="space-y-1"><Label>Até</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
            <button onClick={load} className="h-10 rounded-md bg-primary text-primary-foreground px-4 font-medium hover:bg-primary/90">Aplicar</button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><div className="flex items-center gap-3"><Boxes className="h-8 w-8 text-primary" /><div><div className="text-2xl font-bold">{totalBars}</div><div className="text-xs text-muted-foreground">Barras em Estoque</div></div></div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3"><ArrowDownUp className="h-8 w-8 text-green-600" /><div><div className="text-2xl font-bold">{totalEntries}</div><div className="text-xs text-muted-foreground">Entradas no período</div></div></div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3"><TrendingDown className="h-8 w-8 text-destructive" /><div><div className="text-2xl font-bold">{totalExits}</div><div className="text-xs text-muted-foreground">Saídas no período</div></div></div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3"><ScanLine className="h-8 w-8 text-orange-500" /><div><div className="text-2xl font-bold">{invs.length}</div><div className="text-xs text-muted-foreground">Inventários no período</div></div></div></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Top 10 — Itens com maior estoque (barras)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topStock} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" /><YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                <Tooltip /><Bar dataKey="value" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Top 10 — Itens com mais saídas</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topExits} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" /><YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                <Tooltip /><Bar dataKey="value" fill="hsl(var(--destructive))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Top 10 — Itens com mais inventários realizados</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topInvs}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis />
                <Tooltip /><Bar dataKey="value" fill="hsl(var(--accent))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
