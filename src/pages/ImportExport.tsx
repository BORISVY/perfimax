import { useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Download, Upload, FileSpreadsheet, CheckCircle, X, AlertTriangle, Package } from 'lucide-react';
import { logActivity } from '@/lib/activityLogger';

const PAINT_COLORS: Record<string, string> = { branca: 'Branca', preta: 'Preta', amadeirado: 'Amadeirado', natural: 'Natural', preto_microtexturizado: 'Preto Microtexturizado' };

export default function ImportExport() {
  const { user, isAdmin } = useAuth();
  const [importType, setImportType] = useState<'items' | 'invoices' | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = (type: 'items' | 'invoices') => {
    let csv = '';
    if (type === 'items') {
      csv = 'nome,peso_teorico_kg_m,extrusora,tamanhos_metros\n';
      csv += 'Exemplo Perfil,0.450,Extrusora A,"5.550;6.000;7.000"\n';
    } else {
      csv = 'numero_nota,data_nota,empresa,empresa_pintura,perfil,cor,tamanho_metros,peso_kg,quantidade_barras,peso_teorico_kg_m\n';
      csv += '12345,2026-01-15,Alumiso,Metaperfil,Perfil X,branca,5.550,150.500,100,0.450\n';
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = type === 'items' ? 'template_itens.csv' : 'template_notas.csv';
    a.click();
    URL.revokeObjectURL(url);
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
      const text = ev.target?.result as string;
      const lines = text.split('\n').filter(l => l.trim());
      if (lines.length < 2) { toast.error('Arquivo vazio ou sem dados'); return; }
      const headers = lines[0].split(',').map(h => h.trim());
      const rows = lines.slice(1).map(line => {
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const row: Record<string, string> = {};
        headers.forEach((h, i) => { row[h] = values[i] || ''; });
        return row;
      });
      setPreviewHeaders(headers);
      setPreviewData(rows);
    };
    reader.readAsText(file);
    e.target.value = '';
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
            const sizes = row.tamanhos_metros.split(';').map((s: string) => parseFloat(s.trim())).filter((s: number) => !isNaN(s) && s > 0);
            if (sizes.length > 0) {
              await supabase.from('item_sizes').insert(sizes.map((s: number) => ({ item_id: item.id, size_meters: s })));
            }
          }
        }
        toast.success(`${previewData.length} itens importados!`);
        logActivity({ action: 'Importou', screen: 'Importação/Exportação', details: `${previewData.length} itens importados via CSV` });
      } else {
        const grouped: Record<string, { form: any; items: any[] }> = {};
        for (const row of previewData) {
          const key = row.numero_nota;
          if (!grouped[key]) {
            grouped[key] = { form: { invoice_number: row.numero_nota, invoice_date: row.data_nota, company: row.empresa, painting_company: row.empresa_pintura }, items: [] };
          }
          grouped[key].items.push(row);
        }
        for (const [, group] of Object.entries(grouped)) {
          const totalWeight = group.items.reduce((s, r) => s + (parseFloat(r.peso_kg) || 0), 0);
          const { data: inv, error } = await supabase.from('invoices').insert({ ...group.form, total_weight: totalWeight, total_divergence_index: 0, created_by: user.id }).select().single();
          if (error) throw error;
          if (inv) {
            const items = group.items.map(r => {
              const theoW = parseFloat(r.peso_teorico_kg_m) || 0;
              const size = parseFloat(r.tamanho_metros) || 0;
              const bars = parseInt(r.quantidade_barras) || 0;
              const weight = parseFloat(r.peso_kg) || 0;
              const theoTotal = size * bars * theoW;
              const div = theoTotal > 0 ? ((weight / theoTotal) - 1) * 100 : 0;
              return { invoice_id: inv.id, catalog_item_id: inv.id, item_name: r.perfil, color: r.cor || 'branca', size_meters: size, weight, bar_quantity: bars, theoretical_weight: theoW, theoretical_total_weight: theoTotal, divergence_index: div, pending_quantity: bars, received_quantity: 0 };
            });
            await supabase.from('invoice_items').insert(items);
          }
        }
        toast.success(`${Object.keys(grouped).length} notas importadas!`);
        logActivity({ action: 'Importou', screen: 'Importação/Exportação', details: `${Object.keys(grouped).length} notas importadas via CSV` });
      }
      setPreviewData([]);
      setPreviewHeaders([]);
      setImportType(null);
    } catch (err: any) {
      toast.error(err.message || 'Erro na importação');
    }
    setImporting(false);
  };

  const handleCancelImport = () => { setPreviewData([]); setPreviewHeaders([]); setImportType(null); };

  const exportData = async (type: string) => {
    let csv = '';
    try {
      if (type === 'invoices') {
        const { data } = await supabase.from('invoices').select('*').order('invoice_date', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        csv = 'Nº Nota,Data Nota,Data Remessa,Empresa,Pintura,Peso Total,Divergência,Status\n';
        data.forEach((inv: any) => { csv += `${inv.invoice_number},${inv.invoice_date},${new Date(inv.shipment_date).toLocaleDateString('pt-BR')},${inv.company},${inv.painting_company},${inv.total_weight},${inv.total_divergence_index},${inv.status}\n`; });
      } else if (type === 'items') {
        const { data } = await supabase.from('invoice_items').select('*, invoices(invoice_number, company)');
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        csv = 'Nota,Perfil,Cor,Tamanho,Barras,Peso,Pendente,Recebido\n';
        data.forEach((i: any) => { csv += `${i.invoices?.invoice_number},${i.item_name},${PAINT_COLORS[i.color] || i.color},${i.size_meters},${i.bar_quantity},${i.weight},${i.pending_quantity},${i.received_quantity}\n`; });
      } else if (type === 'receiving') {
        const { data } = await supabase.from('receiving_entries').select('*, invoice_items(item_name, color), invoices(invoice_number)').order('received_at', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        csv = 'Data,Nota,NF Retorno,Item,Cor,Pacotes,Barras/Pct,Total,Tipo\n';
        data.forEach((e: any) => { csv += `${new Date(e.received_at).toLocaleDateString('pt-BR')},${e.invoices?.invoice_number},${e.return_invoice_number},${e.invoice_items?.item_name},${PAINT_COLORS[e.invoice_items?.color] || e.invoice_items?.color},${e.packages},${e.bars_per_package},${e.total_bars},${e.is_scrap ? 'Sucata' : 'Normal'}\n`; });
      } else if (type === 'catalog') {
        const { data } = await supabase.from('items_catalog').select('*, item_sizes(size_meters)');
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        csv = 'Nome,Peso Teórico,Extrusora,Tamanhos\n';
        data.forEach((i: any) => { csv += `${i.name},${i.theoretical_weight},${i.extrusora},"${(i.item_sizes || []).map((s: any) => s.size_meters).join(';')}"\n`; });
      } else if (type === 'scrap') {
        const { data } = await supabase.from('scrap_sales').select('*').order('sale_date', { ascending: false });
        if (!data || data.length === 0) { toast.error('Sem dados'); return; }
        csv = 'Data,Comprador,Peso (kg),Valor Unitário,Valor Total\n';
        data.forEach((s: any) => { csv += `${s.sale_date},${s.buyer_name},${s.weight_kg},${s.unit_price},${s.total_value}\n`; });
      }
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export_${type}_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Exportação concluída!');
    } catch { toast.error('Erro na exportação'); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="text-2xl font-bold text-foreground">Importação e Exportação</h1><p className="text-muted-foreground">Exporte dados do sistema ou importe informações via arquivo</p></div>
      <input ref={fileInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFileChange} />

      {previewData.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-status-andamento" />Pré-visualização da Importação ({previewData.length} registros)</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleCancelImport}><X className="h-4 w-4 mr-1" />Cancelar</Button>
                <Button onClick={handleConfirmImport} disabled={importing}><CheckCircle className="h-4 w-4 mr-1" />{importing ? 'Importando...' : 'Confirmar Importação'}</Button>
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
                    <Button variant="outline" className="w-full" onClick={() => exportData(opt.type)}><Download className="h-4 w-4 mr-2" />Exportar CSV</Button>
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
                    <Button variant="outline" className="w-full" onClick={() => downloadTemplate('items')}><Download className="h-4 w-4 mr-2" />Baixar Template</Button>
                    {isAdmin && <Button className="w-full" onClick={() => handleFileUpload('items')}><Upload className="h-4 w-4 mr-2" />Enviar Arquivo</Button>}
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1"><p><strong>Colunas:</strong> nome, peso_teorico_kg_m, extrusora, tamanhos_metros</p><p>Separe múltiplos tamanhos com ponto e vírgula (;)</p></div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="text-center space-y-2"><FileSpreadsheet className="h-10 w-10 mx-auto text-primary" /><h3 className="font-semibold text-lg">Importar Notas</h3><p className="text-sm text-muted-foreground">Importe notas fiscais completas</p></div>
                  <div className="space-y-2">
                    <Button variant="outline" className="w-full" onClick={() => downloadTemplate('invoices')}><Download className="h-4 w-4 mr-2" />Baixar Template</Button>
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
