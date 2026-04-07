import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, Recycle, DollarSign, Weight } from 'lucide-react';
import { toast } from 'sonner';

interface ScrapSale {
  id: string;
  sale_date: string;
  buyer_name: string;
  weight_kg: number;
  unit_price: number;
  total_value: number;
  created_at: string;
}

export default function ScrapSales() {
  const { user, isAdmin } = useAuth();
  const [sales, setSales] = useState<ScrapSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<ScrapSale | null>(null);

  // Form state
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [buyerName, setBuyerName] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [unitPrice, setUnitPrice] = useState('');

  useEffect(() => {
    fetchSales();
  }, []);

  const fetchSales = async () => {
    const { data, error } = await supabase
      .from('scrap_sales')
      .select('*')
      .order('sale_date', { ascending: false });
    if (error) {
      toast.error('Erro ao carregar vendas de sucata');
    } else {
      setSales(data || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setSaleDate(new Date().toISOString().split('T')[0]);
    setBuyerName('');
    setWeightKg('');
    setUnitPrice('');
    setEditingSale(null);
  };

  const openEdit = (sale: ScrapSale) => {
    setEditingSale(sale);
    setSaleDate(sale.sale_date);
    setBuyerName(sale.buyer_name);
    setWeightKg(String(sale.weight_kg));
    setUnitPrice(String(sale.unit_price));
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!buyerName.trim() || !weightKg || !unitPrice) {
      toast.error('Preencha todos os campos');
      return;
    }

    const weight = parseFloat(weightKg);
    const price = parseFloat(unitPrice);
    const total = weight * price;

    if (editingSale) {
      const { error } = await supabase
        .from('scrap_sales')
        .update({ sale_date: saleDate, buyer_name: buyerName.trim(), weight_kg: weight, unit_price: price, total_value: total })
        .eq('id', editingSale.id);
      if (error) { toast.error('Erro ao atualizar'); return; }
      toast.success('Venda atualizada');
    } else {
      const { error } = await supabase
        .from('scrap_sales')
        .insert({ sale_date: saleDate, buyer_name: buyerName.trim(), weight_kg: weight, unit_price: price, total_value: total, created_by: user!.id });
      if (error) { toast.error('Erro ao cadastrar'); return; }
      toast.success('Venda registrada');
    }

    setDialogOpen(false);
    resetForm();
    fetchSales();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('scrap_sales').delete().eq('id', id);
    if (error) { toast.error('Erro ao excluir'); return; }
    toast.success('Venda excluída');
    fetchSales();
  };

  const totalKg = sales.reduce((s, e) => s + Number(e.weight_kg), 0);
  const totalValue = sales.reduce((s, e) => s + Number(e.total_value), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Venda de Sucata</h1>
          <p className="text-muted-foreground">Controle de vendas de sucata</p>
        </div>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> Nova Venda</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingSale ? 'Editar Venda' : 'Nova Venda de Sucata'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1">
                  <Label>Data da Venda</Label>
                  <Input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Nome do Comprador</Label>
                  <Input placeholder="Nome do comprador..." value={buyerName} onChange={e => setBuyerName(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Peso (kg)</Label>
                    <Input type="number" step="0.01" min="0" placeholder="0.00" value={weightKg} onChange={e => setWeightKg(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>Valor Unitário (R$/kg)</Label>
                    <Input type="number" step="0.01" min="0" placeholder="0.00" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} />
                  </div>
                </div>
                {weightKg && unitPrice && (
                  <div className="p-3 bg-muted rounded-md text-sm">
                    <span className="text-muted-foreground">Valor Total: </span>
                    <span className="font-bold text-foreground">
                      R$ {(parseFloat(weightKg || '0') * parseFloat(unitPrice || '0')).toFixed(2)}
                    </span>
                  </div>
                )}
                <Button className="w-full" onClick={handleSubmit}>
                  {editingSale ? 'Salvar Alterações' : 'Registrar Venda'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Recycle className="h-8 w-8 text-primary" />
            <div>
              <p className="text-2xl font-bold">{sales.length}</p>
              <p className="text-xs text-muted-foreground">Total de Vendas</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Weight className="h-8 w-8 text-status-andamento" />
            <div>
              <p className="text-2xl font-bold">{totalKg.toFixed(2)} kg</p>
              <p className="text-xs text-muted-foreground">Total Vendido</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="h-8 w-8 text-status-recebida" />
            <div>
              <p className="text-2xl font-bold">R$ {totalValue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Valor Total</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de Vendas</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : sales.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma venda registrada</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Comprador</TableHead>
                    <TableHead className="text-right">Peso (kg)</TableHead>
                    <TableHead className="text-right">Valor Unit. (R$/kg)</TableHead>
                    <TableHead className="text-right">Valor Total</TableHead>
                    {isAdmin && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map(sale => (
                    <TableRow key={sale.id}>
                      <TableCell>{new Date(sale.sale_date + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>{sale.buyer_name}</TableCell>
                      <TableCell className="text-right">{Number(sale.weight_kg).toFixed(2)}</TableCell>
                      <TableCell className="text-right">R$ {Number(sale.unit_price).toFixed(2)}</TableCell>
                      <TableCell className="text-right font-medium">R$ {Number(sale.total_value).toFixed(2)}</TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(sale)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir venda?</AlertDialogTitle>
                                  <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(sale.id)}>Excluir</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
