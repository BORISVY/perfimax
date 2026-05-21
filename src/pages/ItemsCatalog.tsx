import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Ruler, Eye } from 'lucide-react';
import { formatDateBR } from '@/lib/dateUtils';

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Micro.' },
];
const colorLabel = (v: string) => PAINT_COLORS.find(c => c.value === v)?.label || v;

interface CatalogItem {
  id: string;
  name: string;
  extrusora: string;
  theoretical_weight: number;
  item_sizes: { id: string; size_meters: number }[];
}

export default function ItemsCatalog() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [form, setForm] = useState({ name: '', extrusora: '', theoretical_weight: 0 });
  const [sizes, setSizes] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  // View dialog
  const [viewingItem, setViewingItem] = useState<CatalogItem | null>(null);
  const [stockByColor, setStockByColor] = useState<Record<string, number>>({});
  const [pintByColor, setPintByColor] = useState<Record<string, number>>({});
  const [colorDetail, setColorDetail] = useState<{ kind: 'stock' | 'pintura'; color: string; rows: any[] } | null>(null);

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    const { data } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)').order('name');
    if (data) setItems(data as CatalogItem[]);
  };

  const handleSave = async () => {
    try {
      const validSizes = sizes.filter(s => s.trim() !== '' && Number(s) > 0);

      if (editingItem) {
        await supabase.from('items_catalog').update({
          name: form.name,
          extrusora: form.extrusora,
          theoretical_weight: form.theoretical_weight,
        }).eq('id', editingItem.id);

        // Delete old sizes, re-insert
        await supabase.from('item_sizes').delete().eq('item_id', editingItem.id);
        if (validSizes.length > 0) {
          await supabase.from('item_sizes').insert(
            validSizes.map(s => ({ item_id: editingItem.id, size_meters: Number(s) }))
          );
        }
        toast.success('Item atualizado!');
      } else {
        const { data, error } = await supabase.from('items_catalog').insert({
          name: form.name,
          extrusora: form.extrusora,
          theoretical_weight: form.theoretical_weight,
        }).select().single();

        if (error) throw error;

        if (validSizes.length > 0) {
          await supabase.from('item_sizes').insert(
            validSizes.map(s => ({ item_id: data.id, size_meters: Number(s) }))
          );
        }
        toast.success('Item cadastrado!');
      }

      resetForm();
      fetchItems();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar item');
    }
  };

  const handleEdit = (item: CatalogItem) => {
    setEditingItem(item);
    setForm({ name: item.name, extrusora: item.extrusora, theoretical_weight: Number(item.theoretical_weight) });
    setSizes(item.item_sizes.map(s => String(Number(s.size_meters))));
    setIsOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este item?')) return;
    await supabase.from('items_catalog').delete().eq('id', id);
    toast.success('Item excluído!');
    fetchItems();
  };

  const resetForm = () => {
    setForm({ name: '', extrusora: '', theoretical_weight: 0 });
    setSizes([]);
    setEditingItem(null);
    setIsOpen(false);
  };

  const addSize = () => setSizes([...sizes, '']);
  const updateSize = (index: number, value: string) => {
    const updated = [...sizes];
    updated[index] = value;
    setSizes(updated);
  };
  const removeSize = (index: number) => setSizes(sizes.filter((_, i) => i !== index));

  const filtered = items.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cadastro de Itens</h1>
          <p className="text-muted-foreground">Gerencie os perfis de alumínio cadastrados</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Input placeholder="Buscar item..." value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-64" />
          {isAdmin && (
            <Dialog open={isOpen} onOpenChange={(open) => { if (!open) resetForm(); setIsOpen(open); }}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-2" />Novo Item</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingItem ? 'Editar Item' : 'Novo Item'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Nome do Perfil</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: Perfil L 1/2" />
                  </div>
                  <div className="space-y-2">
                    <Label>Extrusora Padrão</Label>
                    <Input value={form.extrusora} onChange={(e) => setForm({ ...form, extrusora: e.target.value })} placeholder="Ex: CBA" />
                  </div>
                  <div className="space-y-2">
                    <Label>Peso Teórico (kg/m)</Label>
                    <Input type="number" step="0.0001" value={form.theoretical_weight || ''} onChange={(e) => setForm({ ...form, theoretical_weight: Number(e.target.value) })} />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label>Tamanhos Disponíveis (m)</Label>
                      <Button variant="outline" size="sm" onClick={addSize}><Plus className="h-3 w-3 mr-1" />Tamanho</Button>
                    </div>
                    {sizes.map((size, index) => (
                      <div key={index} className="flex gap-2">
                        <Input type="number" step="0.001" value={size} onChange={(e) => updateSize(index, e.target.value)} placeholder="5.550" />
                        <Button variant="ghost" size="icon" onClick={() => removeSize(index)} className="text-destructive shrink-0">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button onClick={handleSave} className="w-full">{editingItem ? 'Atualizar' : 'Cadastrar'}</Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Extrusora</TableHead>
                <TableHead>Peso Teórico</TableHead>
                <TableHead>Tamanhos</TableHead>
                {isAdmin && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum item cadastrado</TableCell></TableRow>
              ) : filtered.map(item => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{item.extrusora}</TableCell>
                  <TableCell>{Number(item.theoretical_weight).toFixed(4)} kg/m</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {item.item_sizes.map(s => (
                        <span key={s.id} className="inline-flex items-center gap-1 text-xs bg-secondary px-2 py-0.5 rounded">
                          <Ruler className="h-3 w-3" />{Number(s.size_meters).toFixed(3)}m
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(item)}><Edit className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
