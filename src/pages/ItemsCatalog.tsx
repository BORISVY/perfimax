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

import { PAINT_COLORS, colorLabel } from '@/lib/stockColors';

interface CatalogItem {
  id: string;
  name: string;
  extrusora: string;
  theoretical_weight: number;
  technical_drawing_path?: string | null;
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
  const [drawingFile, setDrawingFile] = useState<File | null>(null);
  const [drawingPreview, setDrawingPreview] = useState<string | null>(null);
  const [existingDrawingPath, setExistingDrawingPath] = useState<string | null>(null);
  const [viewingDrawingUrl, setViewingDrawingUrl] = useState<string | null>(null);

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

  const uploadDrawing = async (itemId: string, file: File): Promise<string | null> => {
    const ext = file.name.split('.').pop() || 'png';
    const path = `${itemId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('item-images').upload(path, file, { upsert: true, contentType: file.type });
    if (error) { toast.error('Erro ao enviar imagem: ' + error.message); return null; }
    return path;
  };

  const handleSave = async () => {
    try {
      const validSizes = sizes.filter(s => s.trim() !== '' && Number(s) > 0);

      let itemId = editingItem?.id;
      if (editingItem) {
        await supabase.from('items_catalog').update({
          name: form.name, extrusora: form.extrusora, theoretical_weight: form.theoretical_weight,
        }).eq('id', editingItem.id);
        await supabase.from('item_sizes').delete().eq('item_id', editingItem.id);
        if (validSizes.length > 0) {
          await supabase.from('item_sizes').insert(validSizes.map(s => ({ item_id: editingItem.id, size_meters: Number(s) })));
        }
      } else {
        const { data, error } = await supabase.from('items_catalog').insert({
          name: form.name, extrusora: form.extrusora, theoretical_weight: form.theoretical_weight,
        }).select().single();
        if (error) throw error;
        itemId = data.id;
        if (validSizes.length > 0) {
          await supabase.from('item_sizes').insert(validSizes.map(s => ({ item_id: data.id, size_meters: Number(s) })));
        }
      }

      if (itemId && drawingFile) {
        const path = await uploadDrawing(itemId, drawingFile);
        if (path) {
          await supabase.from('items_catalog').update({ technical_drawing_path: path } as any).eq('id', itemId);
        }
      }

      toast.success(editingItem ? 'Item atualizado!' : 'Item cadastrado!');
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
    setExistingDrawingPath(item.technical_drawing_path || null);
    setDrawingFile(null);
    setDrawingPreview(null);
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
    setDrawingFile(null);
    setDrawingPreview(null);
    setExistingDrawingPath(null);
    setIsOpen(false);
  };

  const handlePasteImage = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find(i => i.type.startsWith('image/'));
    if (item) {
      const file = item.getAsFile();
      if (file) {
        setDrawingFile(file);
        setDrawingPreview(URL.createObjectURL(file));
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setDrawingFile(file);
      setDrawingPreview(URL.createObjectURL(file));
    }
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
                  <div className="space-y-2">
                    <Label>Desenho Técnico (opcional)</Label>
                    <div onPaste={handlePasteImage} tabIndex={0}
                      className="border-2 border-dashed rounded-md p-3 text-center text-xs text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                      Clique aqui e cole (Ctrl+V) uma imagem, ou selecione um arquivo abaixo.
                    </div>
                    <Input type="file" accept="image/*" onChange={handleFileSelect} />
                    {(drawingPreview || existingDrawingPath) && (
                      <div className="relative inline-block">
                        {drawingPreview ? (
                          <img src={drawingPreview} alt="Desenho" className="max-h-40 rounded border" />
                        ) : existingDrawingPath ? (
                          <p className="text-xs text-muted-foreground">Imagem salva. Selecione uma nova para substituir.</p>
                        ) : null}
                        {drawingPreview && (
                          <Button variant="ghost" size="icon" type="button" onClick={() => { setDrawingFile(null); setDrawingPreview(null); }} className="absolute top-1 right-1 h-6 w-6 bg-destructive text-destructive-foreground">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    )}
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
                <TableHead className="text-right">Ações</TableHead>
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
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openView(item)} title="Visualizar"><Eye className="h-4 w-4" /></Button>
                    {isAdmin && <Button variant="ghost" size="icon" onClick={() => handleEdit(item)}><Edit className="h-4 w-4" /></Button>}
                    {isAdmin && <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View item dialog */}
      <Dialog open={!!viewingItem} onOpenChange={v => { if (!v) { setViewingItem(null); setColorDetail(null); } }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{viewingItem?.name}</DialogTitle></DialogHeader>
          {viewingItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                <div><strong>Extrusora:</strong> {viewingItem.extrusora || '-'}</div>
                <div><strong>Peso teórico:</strong> {Number(viewingItem.theoretical_weight).toFixed(4)} kg/m</div>
                <div className="col-span-2"><strong>Tamanhos:</strong> {viewingItem.item_sizes.map(s => Number(s.size_meters).toFixed(3) + 'm').join(', ') || '-'}</div>
              </div>

              {viewingDrawingUrl && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Desenho Técnico</CardTitle></CardHeader>
                  <CardContent className="p-3 flex justify-center">
                    <img src={viewingDrawingUrl} alt="Desenho técnico" className="max-h-96 object-contain rounded border" />
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Em estoque por cor</CardTitle></CardHeader>
                <CardContent className="p-3">
                  <div className="flex flex-wrap gap-2">
                    {PAINT_COLORS.map(c => (
                      <button key={c.value}
                        onClick={() => openColorDetail('stock', c.value)}
                        disabled={!stockByColor[c.value]}
                        className={`px-3 py-2 rounded-md border text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 ${c.bg} ${c.text}`}>
                        <div className="font-medium">{c.label}</div>
                        <div className="font-bold text-lg">{stockByColor[c.value] || 0}</div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Na pintura (pendente) por cor</CardTitle></CardHeader>
                <CardContent className="p-3">
                  <div className="flex flex-wrap gap-2">
                    {PAINT_COLORS.map(c => (
                      <button key={c.value}
                        onClick={() => openColorDetail('pintura', c.value)}
                        disabled={!pintByColor[c.value]}
                        className={`px-3 py-2 rounded-md border text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 ${c.bg} ${c.text}`}>
                        <div className="font-medium">{c.label}</div>
                        <div className="font-bold text-lg">{pintByColor[c.value] || 0}</div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {colorDetail && (
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-base">
                      {colorDetail.kind === 'stock' ? 'Estoque' : 'Pintura'} — {colorLabel(colorDetail.color)} ({colorDetail.rows.reduce((s, r) => s + (r.qty || 0), 0)} barras)
                    </CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => setColorDetail(null)}>Fechar</Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>{colorDetail.kind === 'stock' ? 'NF' : 'NF'}</TableHead>
                        <TableHead>Empresa</TableHead>
                        <TableHead>Pintura</TableHead>
                        <TableHead>Tamanho</TableHead>
                        <TableHead className="text-right">Barras</TableHead>
                        <TableHead>Data</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {colorDetail.rows.length === 0
                          ? <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-4">Sem registros</TableCell></TableRow>
                          : colorDetail.rows.map((r, i) => (
                          <TableRow key={i}>
                            <TableCell>{r.invoice_number}</TableCell>
                            <TableCell>{r.company}</TableCell>
                            <TableCell>{r.painting_company}</TableCell>
                            <TableCell>{Number(r.size_meters).toFixed(3)}m</TableCell>
                            <TableCell className="text-right font-bold">{r.qty}</TableCell>
                            <TableCell className="text-xs">{r.date ? formatDateBR(r.date) : '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  async function openView(item: CatalogItem) {
    setViewingItem(item);
    setColorDetail(null);
    setViewingDrawingUrl(null);

    if (item.technical_drawing_path) {
      const { data } = await supabase.storage.from('item-images').createSignedUrl(item.technical_drawing_path, 3600);
      if (data?.signedUrl) setViewingDrawingUrl(data.signedUrl);
    }

    // Stock: from stock_balances grouped by color
    const { data: pkgs } = await supabase.from('stock_balances' as any)
      .select('color, bars_quantity').eq('catalog_item_id', item.id);
    const sMap: Record<string, number> = {};
    (pkgs || []).forEach((p: any) => { sMap[p.color] = (sMap[p.color] || 0) + (p.bars_quantity || 0); });
    setStockByColor(sMap);

    // Pintura: invoice_items with pending > 0
    const { data: inv } = await supabase.from('invoice_items')
      .select('color, pending_quantity').eq('catalog_item_id', item.id).gt('pending_quantity', 0);
    const pMap: Record<string, number> = {};
    (inv || []).forEach((i: any) => { pMap[i.color] = (pMap[i.color] || 0) + (i.pending_quantity || 0); });
    setPintByColor(pMap);
  }

  async function openColorDetail(kind: 'stock' | 'pintura', color: string) {
    if (!viewingItem) return;
    if (kind === 'stock') {
      const { data } = await supabase.from('stock_balances' as any)
        .select('size_meters, bars_quantity')
        .eq('catalog_item_id', viewingItem.id).eq('color', color);
      const rows = (data || []).map((r: any) => ({
        invoice_number: '-', company: '-', painting_company: '-',
        size_meters: r.size_meters, qty: r.bars_quantity, date: null,
      })).sort((a, b) => Number(a.size_meters) - Number(b.size_meters));
      setColorDetail({ kind, color, rows });
    } else {
      const { data } = await supabase.from('invoice_items')
        .select('size_meters, pending_quantity, invoices(invoice_number, company, painting_company, invoice_date)')
        .eq('catalog_item_id', viewingItem.id).eq('color', color as any).gt('pending_quantity', 0);
      const rows = (data || []).map((r: any) => ({
        invoice_number: r.invoices?.invoice_number,
        company: r.invoices?.company,
        painting_company: r.invoices?.painting_company,
        size_meters: r.size_meters,
        qty: r.pending_quantity,
        date: r.invoices?.invoice_date,
      })).sort((a, b) =>
        Number(a.size_meters) - Number(b.size_meters) ||
        new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
      );
      setColorDetail({ kind, color, rows });
    }
  }
}
