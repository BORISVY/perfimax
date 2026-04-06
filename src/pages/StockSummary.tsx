import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search } from 'lucide-react';
import { formatDateBR } from '@/lib/dateUtils';

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca', bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-800 dark:text-gray-200', headerBg: 'bg-gray-200 dark:bg-gray-700', badgeBg: 'bg-gray-300 text-gray-900 dark:bg-gray-600 dark:text-gray-100' },
  { value: 'preta', label: 'Preta', bg: 'bg-gray-900 dark:bg-gray-950', text: 'text-white', headerBg: 'bg-gray-800 dark:bg-gray-900', badgeBg: 'bg-gray-900 text-white dark:bg-gray-800' },
  { value: 'amadeirado', label: 'Amadeirado', bg: 'bg-amber-50 dark:bg-amber-950', text: 'text-amber-900 dark:text-amber-200', headerBg: 'bg-amber-200 dark:bg-amber-900', badgeBg: 'bg-amber-600 text-white dark:bg-amber-700' },
  { value: 'natural', label: 'Natural', bg: 'bg-stone-100 dark:bg-stone-800', text: 'text-stone-800 dark:text-stone-200', headerBg: 'bg-stone-300 dark:bg-stone-700', badgeBg: 'bg-stone-500 text-white dark:bg-stone-600' },
  { value: 'preto_microtexturizado', label: 'Preto Micro.', bg: 'bg-zinc-800 dark:bg-zinc-900', text: 'text-zinc-100', headerBg: 'bg-zinc-700 dark:bg-zinc-800', badgeBg: 'bg-zinc-800 text-zinc-100 dark:bg-zinc-700' },
];

interface ItemSummary {
  item_name: string;
  size_meters: number;
  colors: Record<string, number>;
  total: number;
  catalog_item_id: string;
}

export default function StockSummary() {
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<ItemSummary | null>(null);
  const [itemInvoices, setItemInvoices] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    const { data } = await supabase.from('invoice_items').select('*').gt('pending_quantity', 0);
    if (!data) return;

    const summary: Record<string, ItemSummary> = {};
    data.forEach(item => {
      const key = `${item.item_name}_${item.size_meters}`;
      if (!summary[key]) {
        summary[key] = {
          item_name: item.item_name,
          size_meters: Number(item.size_meters),
          colors: {},
          total: 0,
          catalog_item_id: item.catalog_item_id,
        };
      }
      const colorLabel = PAINT_COLORS.find(c => c.value === item.color)?.label || item.color;
      summary[key].colors[colorLabel] = (summary[key].colors[colorLabel] || 0) + item.pending_quantity;
      summary[key].total += item.pending_quantity;
    });

    setItems(Object.values(summary).sort((a, b) => a.item_name.localeCompare(b.item_name)));
  };

  const handleItemClick = async (item: ItemSummary) => {
    setSelectedItem(item);
    const { data } = await supabase.from('invoice_items')
      .select('*, invoices(invoice_number, company, painting_company, invoice_date, status)')
      .eq('item_name', item.item_name)
      .eq('size_meters', item.size_meters)
      .gt('pending_quantity', 0);
    if (data) setItemInvoices(data);
    setDialogOpen(true);
  };

  const filtered = items.filter(i =>
    i.item_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Resumo de Itens</h1>
          <p className="text-muted-foreground">Visão consolidada de todas as barras pendentes de recebimento</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar perfil..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[180px]">Perfil</TableHead>
                <TableHead className="min-w-[100px]">Tamanho</TableHead>
                {PAINT_COLORS.map(c => (
                  <TableHead key={c.value} className={`text-center min-w-[90px] ${c.headerBg} ${c.text} font-bold`}>{c.label}</TableHead>
                ))}
                <TableHead className="text-center min-w-[80px] bg-primary/10 font-bold">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7 + PAINT_COLORS.length} className="text-center py-8 text-muted-foreground">Nenhum item pendente encontrado</TableCell></TableRow>
              ) : filtered.map((item, idx) => (
                <TableRow key={idx} className="cursor-pointer hover:bg-accent" onClick={() => handleItemClick(item)}>
                  <TableCell className="font-medium">{item.item_name}</TableCell>
                  <TableCell>{item.size_meters.toFixed(3)} m</TableCell>
                  {PAINT_COLORS.map(c => (
                    <TableCell key={c.value} className={`text-center ${c.bg} ${c.text}`}>
                      {item.colors[c.label] ? (
                        <span className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-sm font-bold ${c.badgeBg}`}>
                          {item.colors[c.label]}
                        </span>
                      ) : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-bold text-lg bg-primary/5">{item.total}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedItem?.item_name} - {selectedItem?.size_meters.toFixed(3)}m</DialogTitle>
          </DialogHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nota</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Pintura</TableHead>
                <TableHead>Cor</TableHead>
                <TableHead>Pendente</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itemInvoices.map(item => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.invoices?.invoice_number}</TableCell>
                  <TableCell>{item.invoices?.company}</TableCell>
                  <TableCell>{item.invoices?.painting_company}</TableCell>
                  <TableCell>{PAINT_COLORS.find(c => c.value === item.color)?.label}</TableCell>
                  <TableCell className="font-bold">{item.pending_quantity}</TableCell>
                  <TableCell>{formatDateBR(item.invoices?.invoice_date)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>
    </div>
  );
}
