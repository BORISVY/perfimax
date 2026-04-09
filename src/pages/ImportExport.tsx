import { useState, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Download, Upload, FileSpreadsheet, CheckCircle, X, AlertTriangle, Package } from 'lucide-react';
import { logActivity } from '@/lib/activityLogger';
import * as XLSX from 'xlsx';

const PAINT_COLORS: Record<string, string> = { branca: 'Branca', preta: 'Preta', amadeirado: 'Amadeirado', natural: 'Natural', preto_microtexturizado: 'Preto Microtexturizado' };
const VALID_COLORS = ['branca', 'preta', 'amadeirado', 'natural', 'preto_microtexturizado'];

export default function ImportExport() {
  const { user, isAdmin } = useAuth();
  const [importType, setImportType] = useState<'items' | 'invoices' | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [unregisteredItems, setUnregisteredItems] = useState<{ name: string; size: number; weight: number; company: string; checked: boolean }[]>([]);
  const [showRegisterItems, setShowRegisterItems] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchCatalogItems(); }, []);

  const fetchCatalogItems = async () => {
    const { data } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)');
    if (data) setCatalogItems(data);
  };

  const downloadTemplate = (type: 'items' | 'invoices') => {
    const wb = XLSX.utils.book_new();
    if (type === 'items') {
      const data = [
        { nome: 'Exemplo Perfil', peso_teorico_kg_m: 0.450, extrusora: 'Extrusora A', tamanhos_metros: '5.550;6.000;7.000' },
      ];
      const ws = XLSX.utils.json_to_sheet(data);
      ws['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 15 }, { wch: 25 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Itens');
    } else {
      const data = [
        { numero_nota: '12345', data_nota: '2026-01-15', empresa: 'Alumiso', empresa_pintura: 'Metaperfil', perfil: 'Perfil X', cor: 'branca', tamanho_metros: 5.550, peso_kg: 150.500, quantidade_barras: 100, peso_teorico_kg_m: 0.450 },
      ];
      const ws = XLSX.utils.json_to_sheet(data);
      ws['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 15 }, { wch: 18 }, { wch: 15 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Notas');
    }
    XLSX.writeFile(wb, type === 'items' ? 'template_itens.xlsx' : 'template_notas.xlsx');
  };

  const handleFileUpload = (type: 'items' | 'invoices') => {
    setImportType(type);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });

        if (jsonData.length === 0) { toast.error('Arquivo vazio ou sem dados'); return; }

        const headers = Object.keys(jsonData[0]);
        setPreviewHeaders(headers);
        setPreviewData(jsonData.map(row => {
          const r: Record<string, string> = {};
          headers.forEach(h => { r[h] = String(row[h] ?? ''); });
          return r;
        }));

        // Check for unregistered items when importing invoices
        if (importType === 'invoices') {
          const itemNames = [...new Set(jsonData.map((r: any) => String(r.perfil || '').trim()))].filter(Boolean);
          const catalogNames = catalogItems.map(c => c.name.toLowerCase());
          const unregistered = itemNames
            .filter(name => !catalogNames.includes(name.toLowerCase()))
            .map(name => {
              const row = jsonData.find((r: any) => String(r.perfil || '').trim() === name);
              return {
                name,
                size: parseFloat(String(row?.tamanho_metros || '0')) || 0,
                weight: parseFloat(String(row?.peso_teorico_kg_m || '0')) || 0,
                company: String(row?.empresa || ''),
                checked: true,
              };
            });
          if (unregistered.length > 0) {
            setUnregisteredItems(unregistered);
            setShowRegisterItems(true);
          }
        }
      } catch (err) {
        toast.error('Erro ao ler arquivo. Verifique se é um arquivo Excel válido (.xlsx)');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleRegisterItems = async () => {
    const toRegister = unregisteredItems.filter(i => i.checked);
    if (toRegister.length === 0) { setShowRegisterItems(false); return; }

    try {
      for (const item of toRegister) {
        const { data: newItem, error } = await supabase.from('items_catalog').insert({
          name: item.name, theoretical_weight: item.weight, extrusora: item.company,
        }).select().single();
        if (error) throw error;
        if (newItem && item.size > 0) {
          await supabase.from('item_sizes').insert({ item_id: newItem.id, size_meters: item.size });
        }
      }
      toast.success(`${toRegister.length} itens cadastrados!`);
      await fetchCatalogItems();
      setShowRegisterItems(false);
      setUnregisteredItems([]);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao cadastrar itens');
    }
  };

  const handleConfirmImport = async () => {
    if (!user || !importType || previewData.length === 0) return;
    setImporting(true);
    try {
      if (importType === 'items') {
        for (const row of previewData) {
          const { data: item, error } = await supabase.from('items_catalog').insert({
            name: row.nome, theoretical_weight: parseFloat(row.peso_teorico_kg_m) || 0, extrusora: row.extrusora || '',
          }).select().single();
          if (error) throw error;
          if (row.tamanhos_metros && item) {
            const sizes = String(row.tamanhos_metros).split(';').map((s: string) => parseFloat(s.trim())).filter((s: number) => !isNaN(s) && s > 0);
            if (sizes.length > 0) {
              await supabase.from('item_sizes').insert(sizes.map((s: number) => ({ item_id: item.id, size_meters: s })));
            }
          }
        }
        toast.success(`${previewData.length} itens importados!`);
        logActivity({ action: 'Importou', screen: 'Importação/Exportação', details: `${previewData.length} itens importados via Excel` });
      } else {
        // Refresh catalog after possible item registration
        const { data: freshCatalog } = await supabase.from('items_catalog').select('*, item_sizes(id, size_meters)');
        const catalog = freshCatalog || [];

        const grouped: Record<string, { form: any; items: any[] }> = {};
        for (const row of previewData) {
          const key = row.numero_nota;
          if (!grouped[key]) {
            grouped[key] = { form: { invoice_number: row.numero_nota, invoice_date: row.data_nota || new Date().toISOString().split('T')[0], company: row.empresa, painting_company: row.empresa_pintura }, items: [] };
          }
          grouped[key].items.push(row);
        }

        for (const [, group] of Object.entries(grouped)) {
          const totalWeight = group.items.reduce((s, r) => s + (parseFloat(r.peso_kg) || 0), 0);

          // Calculate total divergence
          const itemsCalc = group.items.map(r => {
            const theoW = parseFloat(r.peso_teorico_kg_m) || 0;
            const size = parseFloat(r.tamanho_metros) || 0;
            const bars = parseInt(r.quantidade_barras) || 0;
            const weight = parseFloat(r.peso_kg) || 0;
            const theoTotal = size * bars * theoW;
            const div = theoTotal > 0 ? ((weight / theoTotal) - 1) * 100 : 0;
            return { theoTotal, div, weight };
          });
          const validItems = itemsCalc.filter(i => i.theoTotal > 0);
          const totalDivergence = validItems.length > 0 ? validItems.reduce((s, i) => s + i.div, 0) / validItems.length : 0;

          const { data: inv, error } = await supabase.from('invoices').insert({
            ...group.form, total_weight: totalWeight, total_divergence_index: totalDivergence, created_by: user.id,
          }).select().single();
          if (error) throw error;

          if (inv) {
            const items = group.items.map(r => {
              const theoW = parseFloat(r.peso_teorico_kg_m) || 0;
              const size = parseFloat(r.tamanho_metros) || 0;
              const bars = parseInt(r.quantidade_barras) || 0;
              const weight = parseFloat(r.peso_kg) || 0;
              const theoTotal = size * bars * theoW;
              const div = theoTotal > 0 ? ((weight / theoTotal) - 1) * 100 : 0;
              const color = VALID_COLORS.includes(r.cor) ? r.cor : 'branca';

              // Find catalog item by name
              const catItem = catalog.find(c => c.name.toLowerCase() === String(r.perfil || '').toLowerCase().trim());

              return {
                invoice_id: inv.id,
                catalog_item_id: catItem?.id || inv.id, // fallback to inv.id if not found
                item_name: r.perfil,
                color,
                size_meters: size,
                weight,
                bar_quantity: bars,
                theoretical_weight: theoW,
                theoretical_total_weight: theoTotal,
                divergence_index: div,
                pending_quantity: bars,
                received_quantity: 0,
              };
            });
            const { error: itemsError } = await supabase.from('invoice_items').insert(items);
            if (itemsError) throw itemsError;
          }
        }
        toast.success(`${Object.keys(grouped).length} notas importadas!`);
        logActivity({ action: 'Importou', screen: 'Importação/Exportação', details: `${Object.keys(grouped).length} notas importadas via Excel` });
      }
      setPreviewData([]);
      setPreviewHeaders([]);
      setImportType(null);
      setUnregisteredItems([]);
      setShowRegisterItems(false);
    } catch (err: any) {
      toast.error(err.message || 'Erro na importação');
    }
    setImporting(false);
  };

  const handleCancelImport = () => { setPreviewData([]); setPreviewHeaders([]); setImportType(null); setUnregisteredItems([]); setShowRegisterItems(false); };

  const exportData = async (type: string) => {
    try {
      const wb = XLSX.utils.book_new();
      let ws: XLSX.WorkSheet;

      if (type === 'invoices') {
        const { data } = await supabase.from('invoices').select('*').order('invoice_date', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        ws = XLSX.utils.json_to_sheet(data.map((inv: any) => ({
          'Nº Nota': inv.invoice_number, 'Data Nota': inv.invoice_date, 'Data Remessa': new Date(inv.shipment_date).toLocaleDateString('pt-BR'),
          'Empresa': inv.company, 'Pintura': inv.painting_company, 'Peso Total': inv.total_weight, 'Divergência': inv.total_divergence_index, 'Status': inv.status,
        })));
        XLSX.utils.book_append_sheet(wb, ws, 'Notas');
      } else if (type === 'items') {
        const { data } = await supabase.from('invoice_items').select('*, invoices(invoice_number, company)');
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        ws = XLSX.utils.json_to_sheet(data.map((i: any) => ({
          'Nota': i.invoices?.invoice_number, 'Perfil': i.item_name, 'Cor': PAINT_COLORS[i.color] || i.color,
          'Tamanho': i.size_meters, 'Barras': i.bar_quantity, 'Peso': i.weight, 'Pendente': i.pending_quantity, 'Recebido': i.received_quantity,
        })));
        XLSX.utils.book_append_sheet(wb, ws, 'Itens');
      } else if (type === 'receiving') {
        const { data } = await supabase.from('receiving_entries').select('*, invoice_items(item_name, color, size_meters), invoices(invoice_number)').order('received_at', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        ws = XLSX.utils.json_to_sheet(data.map((e: any) => ({
          'Data': new Date(e.received_at).toLocaleDateString('pt-BR'), 'Nota': e.invoices?.invoice_number, 'NF Retorno': e.return_invoice_number,
          'Item': e.invoice_items?.item_name, 'Cor': PAINT_COLORS[e.invoice_items?.color] || e.invoice_items?.color,
          'Pacotes': e.packages, 'Barras/Pct': e.bars_per_package, 'Total': e.total_bars, 'Tipo': e.is_scrap ? 'Sucata' : 'Normal',
        })));
        XLSX.utils.book_append_sheet(wb, ws, 'Recebimentos');
      } else if (type === 'catalog') {
        const { data } = await supabase.from('items_catalog').select('*, item_sizes(size_meters)');
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        ws = XLSX.utils.json_to_sheet(data.map((i: any) => ({
          'Nome': i.name, 'Peso Teórico': i.theoretical_weight, 'Extrusora': i.extrusora,
          'Tamanhos': (i.item_sizes || []).map((s: any) => s.size_meters).join('; '),
        })));
        XLSX.utils.book_append_sheet(wb, ws, 'Catálogo');
      } else if (type === 'scrap') {
        const { data } = await supabase.from('scrap_sales').select('*').order('sale_date', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        ws = XLSX.utils.json_to_sheet(data.map((s: any) => ({
          'Data': s.sale_date, 'Comprador': s.buyer_name, 'Peso (kg)': s.weight_kg, 'Valor Unitário': s.unit_price, 'Valor Total': s.total_value,
        })));
        XLSX.utils.book_append_sheet(wb, ws, 'Sucata');
      }

      XLSX.writeFile(wb, `export_${type}_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Exportação concluída!');
    } catch { toast.error('Erro na exportação'); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold text-foreground">Importação e Exportação</h1><p className="text-muted-foreground">Exporte dados do sistema ou importe informações via arquivo Excel</p></div>
      <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />

      {previewData.length > 0 ? (
        <div className="space-y-4">
          {/* Unregistered items registration */}
          {showRegisterItems && unregisteredItems.length > 0 && (
            <Card className="border-status-andamento">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-status-andamento" />Itens não cadastrados encontrados ({unregisteredItems.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Os itens abaixo não foram encontrados no cadastro. Selecione os que deseja cadastrar automaticamente:</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">Cadastrar</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Tamanho (m)</TableHead>
                      <TableHead>Peso Teórico (kg/m)</TableHead>
                      <TableHead>Extrusora</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unregisteredItems.map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Checkbox checked={item.checked} onCheckedChange={(checked) => {
                            const updated = [...unregisteredItems];
                            updated[idx].checked = !!checked;
                            setUnregisteredItems(updated);
                          }} />
                        </TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.size > 0 ? item.size.toFixed(3) : '-'}</TableCell>
                        <TableCell>{item.weight > 0 ? item.weight.toFixed(4) : '-'}</TableCell>
                        <TableCell>{item.company || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex gap-2">
                  <Button onClick={handleRegisterItems}><CheckCircle className="h-4 w-4 mr-1" />Cadastrar Itens Selecionados</Button>
                  <Button variant="outline" onClick={() => setShowRegisterItems(false)}>Pular</Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="text-lg flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-status-andamento" />Pré-visualização da Importação ({previewData.length} registros)</CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={handleCancelImport}><X className="h-4 w-4 mr-1" />Cancelar</Button>
                  <Button onClick={handleConfirmImport} disabled={importing || showRegisterItems}><CheckCircle className="h-4 w-4 mr-1" />{importing ? 'Importando...' : 'Confirmar Importação'}</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader><TableRow>{previewHeaders.map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {previewData.slice(0, 50).map((row, idx) => (
                    <TableRow key={idx}>{previewHeaders.map(h => <TableCell key={h}>{row[h]}</TableCell>)}</TableRow>
                  ))}
                  {previewData.length > 50 && <TableRow><TableCell colSpan={previewHeaders.length} className="text-center text-muted-foreground">... e mais {previewData.length - 50} registros</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Tabs defaultValue="export" className="space-y-4">
          <TabsList><TabsTrigger value="export"><Download className="h-4 w-4 mr-1" />Exportar</TabsTrigger><TabsTrigger value="import"><Upload className="h-4 w-4 mr-1" />Importar</TabsTrigger></TabsList>

          <TabsContent value="export">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { type: 'invoices', label: 'Notas Fiscais', desc: 'Todas as notas com datas, empresas e status' },
                { type: 'items', label: 'Itens das Notas', desc: 'Itens detalhados de todas as notas' },
                { type: 'receiving', label: 'Recebimentos', desc: 'Histórico completo de recebimentos' },
                { type: 'catalog', label: 'Cadastro de Itens', desc: 'Catálogo de perfis com tamanhos' },
                { type: 'scrap', label: 'Vendas de Sucata', desc: 'Histórico de vendas de sucata' },
              ].map(opt => (
                <Card key={opt.type}>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-primary" /><h3 className="font-semibold">{opt.label}</h3></div>
                    <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    <Button variant="outline" className="w-full" onClick={() => exportData(opt.type)}><Download className="h-4 w-4 mr-2" />Exportar Excel</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="import">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="text-center space-y-2"><Package className="h-10 w-10 mx-auto text-primary" /><h3 className="font-semibold text-lg">Importar Itens</h3><p className="text-sm text-muted-foreground">Importe perfis para o cadastro de itens</p></div>
                  <div className="space-y-2">
                    <Button variant="outline" className="w-full" onClick={() => downloadTemplate('items')}><Download className="h-4 w-4 mr-2" />Baixar Template Excel</Button>
                    {isAdmin && <Button className="w-full" onClick={() => handleFileUpload('items')}><Upload className="h-4 w-4 mr-2" />Enviar Arquivo</Button>}
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1"><p><strong>Colunas:</strong> nome, peso_teorico_kg_m, extrusora, tamanhos_metros</p><p>Separe múltiplos tamanhos com ponto e vírgula (;)</p></div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="text-center space-y-2"><FileSpreadsheet className="h-10 w-10 mx-auto text-primary" /><h3 className="font-semibold text-lg">Importar Notas</h3><p className="text-sm text-muted-foreground">Importe notas fiscais completas</p></div>
                  <div className="space-y-2">
                    <Button variant="outline" className="w-full" onClick={() => downloadTemplate('invoices')}><Download className="h-4 w-4 mr-2" />Baixar Template Excel</Button>
                    {isAdmin && <Button className="w-full" onClick={() => handleFileUpload('invoices')}><Upload className="h-4 w-4 mr-2" />Enviar Arquivo</Button>}
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1"><p><strong>Colunas:</strong> numero_nota, data_nota, empresa, empresa_pintura, perfil, cor, tamanho_metros, peso_kg, quantidade_barras, peso_teorico_kg_m</p><p>Cada linha é um item. Itens da mesma nota são agrupados automaticamente.</p></div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
