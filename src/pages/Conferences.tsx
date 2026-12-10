import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Trash2, Edit, Eye, Printer, Package, Filter, Upload, Paperclip, Download, FileX2, Loader2 } from 'lucide-react';
import { formatDateBR } from '@/lib/dateUtils';
import { ItemSearchInput } from '@/components/ItemSearchInput';
import {
  CONFERENCE_ATTACHMENT_ACCEPT,
  CONFERENCE_ATTACHMENT_BUCKET,
  conferenceAttachmentPath,
  conferenceStatus,
  isPdfAttachment,
  validateConferenceAttachment,
} from '@/lib/conferenceAttachment';

const PAINT_COLORS = [
  { value: 'branca', label: 'Branca' },
  { value: 'preta', label: 'Preta' },
  { value: 'amadeirado', label: 'Amadeirado' },
  { value: 'natural', label: 'Natural' },
  { value: 'preto_microtexturizado', label: 'Preto Microtexturizado' },
];
const colorLabel = (v: string) => PAINT_COLORS.find(c => c.value === v)?.label || v;

type Pkg = { packages: number; bars_per_package: number };
type ConfItem = {
  id?: string;
  catalog_item_id: string;
  item_name: string;
  size_meters: number;
  color: string;
  packages_data: Pkg[];
  total_bars: number;
};
type Pallet = { id?: string; name: string; items: ConfItem[] };

export default function Conferences() {
  const { user } = useAuth();
  const [conferences, setConferences] = useState<any[]>([]);
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<any>(null);
  const [printing, setPrinting] = useState<any>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [attachmentView, setAttachmentView] = useState<{ conf: any; url: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<any>(null);

  const [conferenceDate, setConferenceDate] = useState(new Date().toISOString().substring(0, 10));
  const [paintingCompany, setPaintingCompany] = useState('');
  const [conferente, setConferente] = useState('');
  const [colorCount, setColorCount] = useState(0);
  const [pallets, setPallets] = useState<Pallet[]>([]);

  // filtros
  const [showFilters, setShowFilters] = useState(false);
  const [fDateFrom, setFDateFrom] = useState('');
  const [fDateTo, setFDateTo] = useState('');
  const [fConferente, setFConferente] = useState('');
  const [fPainting, setFPainting] = useState('');
  const [fProfile, setFProfile] = useState('');
  const [fColor, setFColor] = useState('');

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    const [cRes, catRes] = await Promise.all([
      supabase.from('conferences').select('*, conference_pallets(*, conference_items(*))').order('created_at', { ascending: false }),
      supabase.from('items_catalog').select('*, item_sizes(id, size_meters)'),
    ]);
    if (cRes.data) setConferences(cRes.data as any[]);
    if (catRes.data) setCatalogItems(catRes.data);
  };

  const resetForm = () => {
    setEditingId(null);
    setConferenceDate(new Date().toISOString().substring(0, 10));
    setPaintingCompany('');
    setConferente('');
    setColorCount(0);
    setPallets([]);
  };

  const openNew = () => { resetForm(); setShowForm(true); };

  const openEdit = (conf: any) => {
    setEditingId(conf.id);
    setConferenceDate(conf.conference_date);
    setPaintingCompany(conf.painting_company);
    setConferente(conf.conferente);
    setColorCount(conf.color_count);
    const ps: Pallet[] = (conf.conference_pallets || [])
      .sort((a: any, b: any) => a.position - b.position)
      .map((p: any) => ({
        id: p.id,
        name: p.name,
        items: (p.conference_items || []).map((it: any) => ({
          id: it.id,
          catalog_item_id: it.catalog_item_id || '',
          item_name: it.item_name,
          size_meters: Number(it.size_meters),
          color: it.color,
          packages_data: it.packages_data as Pkg[],
          total_bars: it.total_bars,
        })),
      }));
    setPallets(ps);
    setShowForm(true);
  };

  const addPallet = () => setPallets([...pallets, { name: `P${String(pallets.length + 1).padStart(2, '0')}`, items: [] }]);
  const removePallet = (idx: number) => setPallets(pallets.filter((_, i) => i !== idx));
  const updatePalletName = (idx: number, name: string) => {
    const np = [...pallets]; np[idx].name = name; setPallets(np);
  };

  const addItemToPallet = (palletIdx: number) => {
    const np = [...pallets];
    np[palletIdx].items.push({
      catalog_item_id: '', item_name: '', size_meters: 0, color: '',
      packages_data: [{ packages: 0, bars_per_package: 0 }], total_bars: 0,
    });
    setPallets(np);
  };
  const removeItem = (pi: number, ii: number) => {
    const np = [...pallets]; np[pi].items.splice(ii, 1); setPallets(np);
  };
  const updateItem = (pi: number, ii: number, patch: Partial<ConfItem>) => {
    const np = [...pallets];
    np[pi].items[ii] = { ...np[pi].items[ii], ...patch };
    np[pi].items[ii].total_bars = np[pi].items[ii].packages_data.reduce((s, p) => s + p.packages * p.bars_per_package, 0);
    setPallets(np);
  };
  const addPkgRow = (pi: number, ii: number) => {
    const np = [...pallets];
    np[pi].items[ii].packages_data.push({ packages: 0, bars_per_package: 0 });
    setPallets(np);
  };
  const removePkgRow = (pi: number, ii: number, ki: number) => {
    const np = [...pallets];
    np[pi].items[ii].packages_data.splice(ki, 1);
    np[pi].items[ii].total_bars = np[pi].items[ii].packages_data.reduce((s, p) => s + p.packages * p.bars_per_package, 0);
    setPallets(np);
  };
  const updatePkg = (pi: number, ii: number, ki: number, patch: Partial<Pkg>) => {
    const np = [...pallets];
    np[pi].items[ii].packages_data[ki] = { ...np[pi].items[ii].packages_data[ki], ...patch };
    np[pi].items[ii].total_bars = np[pi].items[ii].packages_data.reduce((s, p) => s + p.packages * p.bars_per_package, 0);
    setPallets(np);
  };

  const saveConference = async () => {
    if (!user) return;
    if (!paintingCompany.trim() || !conferente.trim()) { toast.error('Preencha empresa de pintura e conferente'); return; }
    if (pallets.length === 0) { toast.error('Adicione ao menos um palete'); return; }

    const payload = {
      conference_date: conferenceDate,
      painting_company: paintingCompany,
      conferente,
      color_count: colorCount,
      pallet_count: pallets.length,
    };

    let confId = editingId;
    if (editingId) {
      // Sem status/created_by: editar não reabre conferência com anexo nem troca o dono.
      const { error } = await supabase.from('conferences').update(payload).eq('id', editingId);
      if (error) { toast.error('Erro ao salvar: ' + error.message); return; }
      await supabase.from('conference_pallets').delete().eq('conference_id', editingId);
    } else {
      const { data, error } = await supabase.from('conferences').insert({ ...payload, status: 'pendente', created_by: user.id }).select().single();
      if (error || !data) { toast.error('Erro ao salvar'); return; }
      confId = data.id;
    }

    for (let i = 0; i < pallets.length; i++) {
      const p = pallets[i];
      const { data: pData } = await supabase.from('conference_pallets').insert({
        conference_id: confId, name: p.name, position: i,
      }).select().single();
      if (!pData) continue;
      if (p.items.length > 0) {
        await supabase.from('conference_items').insert(p.items.map(it => ({
          pallet_id: pData.id,
          catalog_item_id: it.catalog_item_id || null,
          item_name: it.item_name,
          size_meters: it.size_meters,
          color: it.color,
          packages_data: it.packages_data as any,
          total_bars: it.total_bars,
        })));
      }
    }

    toast.success(editingId ? 'Conferência atualizada' : 'Conferência criada');
    setShowForm(false);
    resetForm();
    fetchAll();
  };

  const deleteConference = async (conf: any) => {
    if (!confirm('Excluir esta conferência?')) return;
    if (conf.attachment_path) {
      await supabase.storage.from(CONFERENCE_ATTACHMENT_BUCKET).remove([conf.attachment_path]);
    }
    const { error } = await supabase.from('conferences').delete().eq('id', conf.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Excluída');
    fetchAll();
  };

  const pickAttachment = (conf: any) => {
    uploadTargetRef.current = conf;
    fileInputRef.current?.click();
  };

  const handleAttachmentFile = async (file: File | undefined) => {
    const conf = uploadTargetRef.current;
    uploadTargetRef.current = null;
    if (!file || !conf || !user) return;
    const invalid = validateConferenceAttachment(file);
    if (invalid) { toast.error(invalid); return; }

    setUploadingId(conf.id);
    try {
      const path = conferenceAttachmentPath(conf.id, file.name, crypto.randomUUID());
      const { error: upError } = await supabase.storage
        .from(CONFERENCE_ATTACHMENT_BUCKET)
        .upload(path, file, { upsert: false, contentType: file.type });
      if (upError) { toast.error('Erro ao enviar anexo: ' + upError.message); return; }

      const { error } = await supabase.from('conferences').update({
        attachment_path: path,
        attachment_name: file.name,
        attachment_mime: file.type,
        attachment_size: file.size,
        attachment_uploaded_at: new Date().toISOString(),
        attachment_uploaded_by: user.id,
        status: 'concluida',
      }).eq('id', conf.id);
      if (error) {
        await supabase.storage.from(CONFERENCE_ATTACHMENT_BUCKET).remove([path]);
        toast.error('Erro ao gravar anexo: ' + error.message);
        return;
      }
      toast.success('Anexo enviado — conferência concluída');
      fetchAll();
    } finally {
      setUploadingId(null);
    }
  };

  const signedAttachmentUrl = async (conf: any, download = false): Promise<string | null> => {
    if (!conf.attachment_path) return null;
    const { data, error } = await supabase.storage
      .from(CONFERENCE_ATTACHMENT_BUCKET)
      .createSignedUrl(conf.attachment_path, 3600, download ? { download: conf.attachment_name || true } : undefined);
    if (error || !data) { toast.error('Erro ao abrir anexo: ' + (error?.message || 'sem URL')); return null; }
    return data.signedUrl;
  };

  const viewAttachment = async (conf: any) => {
    const url = await signedAttachmentUrl(conf);
    if (url) setAttachmentView({ conf, url });
  };

  const downloadAttachment = async (conf: any) => {
    const url = await signedAttachmentUrl(conf, true);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = conf.attachment_name || 'anexo';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const printAttachment = async (conf: any) => {
    const w = window.open('', '_blank');
    if (!w) { toast.error('Permita pop-ups'); return; }
    const url = await signedAttachmentUrl(conf);
    if (!url) { w.close(); return; }
    if (isPdfAttachment(conf.attachment_mime, conf.attachment_name)) {
      w.location.href = url;
      return;
    }
    w.document.write(`<html><head><title>${conf.attachment_name || 'Anexo'}</title><style>body{margin:0}img{max-width:100%}</style></head><body><img src="${url}" onload="window.print()" /></body></html>`);
    w.document.close();
  };

  const deleteAttachment = async (conf: any) => {
    if (!conf.attachment_path) return;
    if (!confirm('Excluir o anexo? A conferência volta para pendente.')) return;
    const { error: rmError } = await supabase.storage
      .from(CONFERENCE_ATTACHMENT_BUCKET)
      .remove([conf.attachment_path]);
    if (rmError) { toast.error('Erro ao excluir anexo: ' + rmError.message); return; }
    const { error } = await supabase.from('conferences').update({
      attachment_path: null,
      attachment_name: null,
      attachment_mime: null,
      attachment_size: null,
      attachment_uploaded_at: null,
      attachment_uploaded_by: null,
      status: 'pendente',
    }).eq('id', conf.id);
    if (error) { toast.error(error.message); return; }
    setAttachmentView(null);
    toast.success('Anexo excluído — conferência pendente');
    fetchAll();
  };

  const getSizesForItem = (catId: string) => catalogItems.find(c => c.id === catId)?.item_sizes || [];

  const filtered = conferences.filter(c => {
    if (fDateFrom && c.conference_date < fDateFrom) return false;
    if (fDateTo && c.conference_date > fDateTo) return false;
    if (fConferente && !c.conferente.toLowerCase().includes(fConferente.toLowerCase())) return false;
    if (fPainting && !c.painting_company.toLowerCase().includes(fPainting.toLowerCase())) return false;
    if (fProfile || fColor) {
      const hasMatch = (c.conference_pallets || []).some((p: any) =>
        (p.conference_items || []).some((it: any) =>
          (!fProfile || it.item_name.toLowerCase().includes(fProfile.toLowerCase())) &&
          (!fColor || it.color === fColor)
        )
      );
      if (!hasMatch) return false;
    }
    return true;
  });

  const summary = (conf: any) => {
    const allItems = (conf.conference_pallets || []).flatMap((p: any) => p.conference_items || []);
    const totalBars = allItems.reduce((s: number, it: any) => s + it.total_bars, 0);
    const palletNames = (conf.conference_pallets || []).map((p: any) => p.name).join(', ');
    return { totalBars, palletNames, palletCount: (conf.conference_pallets || []).length };
  };

  const handlePrint = (conf: any, mode: 'palletes' | 'totais') => {
    const w = window.open('', '_blank');
    if (!w) { toast.error('Permita pop-ups'); return; }
    const head = `<html><head><title>Conferência - ${conf.conferente}</title><style>body{font-family:Arial;padding:20px;color:#333}h1{color:#1e40af;border-bottom:2px solid #1e40af;padding-bottom:8px}h2{color:#374151;margin-top:18px;border-bottom:1px solid #ccc;padding-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left}th{background:#f3f4f6}.text-right{text-align:right}.info{background:#f0f9ff;padding:10px;border-radius:6px;margin:10px 0;font-size:13px}@media print{body{padding:0}}</style></head><body>`;
    const info = `<h1>PerfMax - Conferência</h1><div class="info"><strong>Data:</strong> ${formatDateBR(conf.conference_date)} | <strong>Pintura:</strong> ${conf.painting_company} | <strong>Conferente:</strong> ${conf.conferente} | <strong>Paletes:</strong> ${conf.pallet_count} | <strong>Cores:</strong> ${conf.color_count}</div>`;
    let body = '';

    if (mode === 'palletes') {
      const sortedP = [...(conf.conference_pallets || [])].sort((a: any, b: any) => a.position - b.position);
      sortedP.forEach((p: any) => {
        body += `<h2>Palete ${p.name}</h2><table><thead><tr><th>Perfil</th><th>Tamanho</th><th>Cor</th><th>Pacotes</th><th class="text-right">Total Barras</th></tr></thead><tbody>`;
        (p.conference_items || []).forEach((it: any) => {
          const pkgs = (it.packages_data as Pkg[]).map(k => `${k.packages} x ${k.bars_per_package}`).join(' + ');
          body += `<tr><td>${it.item_name}</td><td>${Number(it.size_meters).toFixed(3)}m</td><td>${colorLabel(it.color)}</td><td>${pkgs}</td><td class="text-right">${it.total_bars}</td></tr>`;
        });
        const tot = (p.conference_items || []).reduce((s: number, it: any) => s + it.total_bars, 0);
        body += `<tr><td colspan="4" class="text-right"><strong>Total do Palete</strong></td><td class="text-right"><strong>${tot}</strong></td></tr></tbody></table>`;
      });
    } else {
      const map: Record<string, { name: string; size: number; color: string; pkgs: Pkg[]; total: number }> = {};
      (conf.conference_pallets || []).forEach((p: any) => {
        (p.conference_items || []).forEach((it: any) => {
          const key = `${it.item_name}|${it.size_meters}|${it.color}`;
          if (!map[key]) map[key] = { name: it.item_name, size: Number(it.size_meters), color: it.color, pkgs: [], total: 0 };
          (it.packages_data as Pkg[]).forEach(k => map[key].pkgs.push(k));
          map[key].total += it.total_bars;
        });
      });
      body += `<h2>Totais Consolidados</h2><table><thead><tr><th>Perfil</th><th>Tamanho</th><th>Cor</th><th>Cálculo</th><th style="width:70px;text-align:center">Romaneio</th><th style="width:70px;text-align:center">Etiquetas</th><th class="text-right">Total Barras</th></tr></thead><tbody>`;
      const grand = Object.values(map).reduce((s, r) => s + r.total, 0);
      // Sort by color then by name (alphabetical)
      const rows = Object.values(map).sort((a, b) => {
        const cc = colorLabel(a.color).localeCompare(colorLabel(b.color));
        if (cc !== 0) return cc;
        return a.name.localeCompare(b.name);
      });
      rows.forEach(r => {
        // Consolidate packages by bars_per_package: sum 'packages' for same bpp
        const grouped: Record<number, number> = {};
        r.pkgs.forEach(k => {
          if (!k.bars_per_package) return;
          grouped[k.bars_per_package] = (grouped[k.bars_per_package] || 0) + k.packages;
        });
        const calc = Object.entries(grouped)
          .sort((a, b) => Number(a[0]) - Number(b[0]))
          .map(([bpp, pkgs]) => `${pkgs}x${bpp}`).join(' + ');
        const checkbox = `<div style="width:18px;height:18px;border:1.5px solid #333;margin:0 auto"></div>`;
        body += `<tr><td>${r.name}</td><td>${r.size.toFixed(3)}m</td><td>${colorLabel(r.color)}</td><td>${calc} = ${r.total}</td><td>${checkbox}</td><td>${checkbox}</td><td class="text-right">${r.total}</td></tr>`;
      });
      body += `<tr><td colspan="6" class="text-right"><strong>Total Geral</strong></td><td class="text-right"><strong>${grand}</strong></td></tr></tbody></table>`;
    }

    w.document.write(head + info + body + '</body></html>');
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold">Gerar Conferência</h1>
          <p className="text-muted-foreground">Cadastre conferências por palete e imprima totalizadores</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)}><Filter className="h-4 w-4 mr-2" />Filtros</Button>
          <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" />Nova Conferência</Button>
        </div>
      </div>

      {showFilters && (
        <Card>
          <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div><Label>Data Início</Label><Input type="date" value={fDateFrom} onChange={e => setFDateFrom(e.target.value)} /></div>
            <div><Label>Data Fim</Label><Input type="date" value={fDateTo} onChange={e => setFDateTo(e.target.value)} /></div>
            <div><Label>Conferente</Label><Input value={fConferente} onChange={e => setFConferente(e.target.value)} /></div>
            <div><Label>Pintura</Label><Input value={fPainting} onChange={e => setFPainting(e.target.value)} /></div>
            <div><Label>Perfil</Label><Input value={fProfile} onChange={e => setFProfile(e.target.value)} /></div>
            <div><Label>Cor</Label>
              <Select value={fColor || 'all'} onValueChange={v => setFColor(v === 'all' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={CONFERENCE_ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={e => { handleAttachmentFile(e.target.files?.[0]); e.target.value = ''; }}
      />

      <Card>
        <CardHeader><CardTitle>Conferências Cadastradas</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data Conf.</TableHead>
                  <TableHead>Emissão</TableHead>
                  <TableHead>Pintura</TableHead>
                  <TableHead>Conferente</TableHead>
                  <TableHead>Paletes</TableHead>
                  <TableHead>Nº Paletes</TableHead>
                  <TableHead>Total Barras</TableHead>
                  <TableHead>Cores</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Anexo</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={11} className="text-center text-muted-foreground py-8">Nenhuma conferência cadastrada</TableCell></TableRow>
                )}
                {filtered.map(c => {
                  const s = summary(c);
                  return (
                    <TableRow key={c.id}>
                      <TableCell>{formatDateBR(c.conference_date)}</TableCell>
                      <TableCell>{new Date(c.created_at).toLocaleDateString('pt-BR')}</TableCell>
                      <TableCell>{c.painting_company}</TableCell>
                      <TableCell>{c.conferente}</TableCell>
                      <TableCell>{s.palletCount}</TableCell>
                      <TableCell className="text-xs max-w-[160px] truncate">{s.palletNames}</TableCell>
                      <TableCell>{s.totalBars}</TableCell>
                      <TableCell>{c.color_count}</TableCell>
                      <TableCell><Badge variant={conferenceStatus(c) === 'concluida' ? 'default' : 'secondary'}>{conferenceStatus(c)}</Badge></TableCell>
                      <TableCell className="text-xs max-w-[160px] truncate" title={c.attachment_name || undefined}>{c.attachment_name || 'Sem anexo'}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button size="icon" variant="ghost" onClick={() => setViewing(c)} title="Visualizar"><Eye className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => openEdit(c)} title="Editar"><Edit className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => setPrinting(c)} title="Imprimir"><Printer className="h-4 w-4" /></Button>
                        {c.attachment_path ? (
                          <>
                            <Button size="icon" variant="ghost" onClick={() => viewAttachment(c)} title="Visualizar anexo"><Paperclip className="h-4 w-4 text-green-600" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => downloadAttachment(c)} title="Baixar anexo"><Download className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => printAttachment(c)} title="Imprimir anexo"><Printer className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => deleteAttachment(c)} title="Excluir anexo (volta para pendente)"><FileX2 className="h-4 w-4 text-destructive" /></Button>
                          </>
                        ) : (
                          <Button size="icon" variant="ghost" disabled={uploadingId === c.id} onClick={() => pickAttachment(c)} title="Importar foto ou PDF para concluir">
                            {uploadingId === c.id
                              ? <Loader2 className="h-4 w-4 animate-spin" />
                              : <Upload className="h-4 w-4 text-green-600" />}
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => deleteConference(c)} title="Excluir conferência"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? 'Editar' : 'Nova'} Conferência</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div><Label>Data</Label><Input type="date" value={conferenceDate} onChange={e => setConferenceDate(e.target.value)} /></div>
              <div><Label>Empresa de Pintura</Label><Input value={paintingCompany} onChange={e => setPaintingCompany(e.target.value)} /></div>
              <div><Label>Conferente</Label><Input value={conferente} onChange={e => setConferente(e.target.value)} /></div>
              <div><Label>Qtd. Cores</Label><Input type="number" min={0} value={colorCount} onChange={e => setColorCount(Number(e.target.value))} /></div>
            </div>

            <div>
              <h3 className="font-semibold">Paletes ({pallets.length})</h3>
            </div>

            {pallets.map((p, pi) => {
              const palletColors = [
                'border-blue-400 bg-blue-50/40',
                'border-amber-400 bg-amber-50/40',
                'border-green-400 bg-green-50/40',
                'border-purple-400 bg-purple-50/40',
                'border-pink-400 bg-pink-50/40',
                'border-cyan-400 bg-cyan-50/40',
                'border-orange-400 bg-orange-50/40',
                'border-teal-400 bg-teal-50/40',
              ];
              const palCls = palletColors[pi % palletColors.length];
              return (
              <Card key={pi} className={`border-2 ${palCls}`}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 flex-1">
                      <Package className="h-4 w-4" />
                      <Label className="m-0">Palete:</Label>
                      <Input className="max-w-[160px]" value={p.name} onChange={e => updatePalletName(pi, e.target.value)} />
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removePallet(pi)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {p.items.map((it, ii) => {
                    const sizes = getSizesForItem(it.catalog_item_id);
                    return (
                      <div key={ii} className="border rounded p-3 space-y-2 bg-background">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                          <div>
                            <Label className="text-xs">Perfil</Label>
                            <ItemSearchInput
                              catalogItems={catalogItems}
                              selectedId={it.catalog_item_id}
                              onSelect={c => updateItem(pi, ii, { catalog_item_id: c.id, item_name: c.name, size_meters: 0 })}
                              onClear={() => updateItem(pi, ii, { catalog_item_id: '', item_name: '', size_meters: 0 })}
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Tamanho</Label>
                            <Select value={it.size_meters ? String(it.size_meters) : ''} onValueChange={v => updateItem(pi, ii, { size_meters: Number(v) })}>
                              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                              <SelectContent>
                                {sizes.map((s: any) => <SelectItem key={s.id} value={String(s.size_meters)}>{Number(s.size_meters).toFixed(3)}m</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-xs">Cor</Label>
                            <Select value={it.color} onValueChange={v => updateItem(pi, ii, { color: v })}>
                              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                              <SelectContent>
                                {PAINT_COLORS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-end justify-between gap-2">
                            <div className="text-sm"><strong>Total: {it.total_bars}</strong></div>
                            <Button size="sm" variant="ghost" onClick={() => removeItem(pi, ii)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Pacotes</Label>
                          {it.packages_data.map((k, ki) => (
                            <div key={ki} className="flex gap-2 items-center">
                              <Input type="number" min={0} placeholder="Qtd Pacotes" className="max-w-[140px]"
                                value={k.packages || ''} onChange={e => updatePkg(pi, ii, ki, { packages: Number(e.target.value) })} />
                              <span>x</span>
                              <Input type="number" min={0} placeholder="Barras/Pacote" className="max-w-[140px]"
                                value={k.bars_per_package || ''} onChange={e => updatePkg(pi, ii, ki, { bars_per_package: Number(e.target.value) })} />
                              <span className="text-sm text-muted-foreground">= {k.packages * k.bars_per_package}</span>
                              {it.packages_data.length > 1 && (
                                <Button size="icon" variant="ghost" onClick={() => removePkgRow(pi, ii, ki)}><Trash2 className="h-3 w-3" /></Button>
                              )}
                            </div>
                          ))}
                          <div className="pt-1">
                            <Button size="sm" variant="outline" onClick={() => addPkgRow(pi, ii)}><Plus className="h-3 w-3 mr-1" />Novo Pacote</Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <Button size="sm" variant="outline" onClick={() => addItemToPallet(pi)}><Plus className="h-4 w-4 mr-1" />Adicionar Item</Button>
                </CardContent>
              </Card>
            );})}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
            <Button className="bg-amber-500 hover:bg-amber-600 text-white" onClick={addPallet}>
              <Plus className="h-4 w-4 mr-1" />Adicionar Palete
            </Button>
            <Button onClick={saveConference}>Confirmar Conferência</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!viewing} onOpenChange={v => !v && setViewing(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Detalhes da Conferência</DialogTitle></DialogHeader>
          {viewing && (
            <div className="space-y-3">
              <div className="text-sm grid grid-cols-2 md:grid-cols-4 gap-2">
                <div><strong>Data:</strong> {formatDateBR(viewing.conference_date)}</div>
                <div><strong>Pintura:</strong> {viewing.painting_company}</div>
                <div><strong>Conferente:</strong> {viewing.conferente}</div>
                <div><strong>Cores:</strong> {viewing.color_count}</div>
              </div>
              {[...(viewing.conference_pallets || [])].sort((a: any, b: any) => a.position - b.position).map((p: any) => (
                <Card key={p.id}>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Palete {p.name}</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Perfil</TableHead><TableHead>Tamanho</TableHead><TableHead>Cor</TableHead><TableHead>Pacotes</TableHead><TableHead>Total</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {(p.conference_items || []).map((it: any) => (
                          <TableRow key={it.id}>
                            <TableCell>{it.item_name}</TableCell>
                            <TableCell>{Number(it.size_meters).toFixed(3)}m</TableCell>
                            <TableCell>{colorLabel(it.color)}</TableCell>
                            <TableCell className="text-xs">{(it.packages_data as Pkg[]).map(k => `${k.packages}x${k.bars_per_package}`).join(' + ')}</TableCell>
                            <TableCell><strong>{it.total_bars}</strong></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Attachment Dialog */}
      <Dialog open={!!attachmentView} onOpenChange={v => !v && setAttachmentView(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="truncate">{attachmentView?.conf.attachment_name || 'Anexo da conferência'}</DialogTitle>
          </DialogHeader>
          {attachmentView && (
            isPdfAttachment(attachmentView.conf.attachment_mime, attachmentView.conf.attachment_name) ? (
              <iframe title="Anexo PDF" src={attachmentView.url} className="w-full h-[70vh] border rounded" />
            ) : (
              <img alt={attachmentView.conf.attachment_name || 'Anexo'} src={attachmentView.url} className="max-w-full mx-auto rounded" />
            )
          )}
          {attachmentView && (
            <DialogFooter>
              <Button variant="outline" onClick={() => downloadAttachment(attachmentView.conf)}>
                <Download className="h-4 w-4 mr-2" />Baixar
              </Button>
              <Button variant="outline" onClick={() => printAttachment(attachmentView.conf)}>
                <Printer className="h-4 w-4 mr-2" />Imprimir
              </Button>
              <Button variant="destructive" onClick={() => deleteAttachment(attachmentView.conf)}>
                <FileX2 className="h-4 w-4 mr-2" />Excluir anexo
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Print Dialog */}
      <Dialog open={!!printing} onOpenChange={v => !v && setPrinting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Imprimir Conferência</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Selecione o tipo de impressão:</p>
            <Button className="w-full" onClick={() => { handlePrint(printing, 'palletes'); setPrinting(null); }}>
              <Printer className="h-4 w-4 mr-2" />Separada por Palete
            </Button>
            <Button className="w-full" variant="secondary" onClick={() => { handlePrint(printing, 'totais'); setPrinting(null); }}>
              <Printer className="h-4 w-4 mr-2" />Totais Consolidados
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
