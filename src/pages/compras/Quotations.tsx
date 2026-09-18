import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, Search, X, FileSpreadsheet, MessageCircle, BarChart3, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  QUOTATION_STATUSES, quotationStatusInfo, QS_STATUSES, qsStatusInfo, UNITS,
  fmtBRL, fmtNum, fmtDateBR, fmtDateTimeBR, todayISO, logPurchaseAudit,
  fetchSuppliers, supplierName, whatsappLink, supplierTotals, Supplier,
} from '@/lib/purchasing';
import { cn } from '@/lib/utils';

interface Quotation {
  id: string; quotation_number: string; request_id: string | null; title: string;
  quotation_date: string; due_date: string | null; status: string; notes: string;
  created_by: string | null; user_name: string; created_at: string;
}
interface QItem {
  id?: string; description: string; size_meters: string; color: string;
  quantity: string; unit: string; specification: string; catalog_item_id: string | null;
}
interface QSupplier {
  id: string; quotation_id: string; supplier_id: string; status: string; sent_at: string | null;
  sent_method: string; sent_by_name: string; responded_at: string | null;
  freight: number; discount: number; taxes: number; other_costs: number;
  delivery_days: number; payment_condition: string; validity_date: string | null;
  brand: string; notes: string;
}
interface QResponse {
  id?: string; quotation_supplier_id: string; quotation_item_id: string;
  unit_price: number; available: boolean; brand: string; notes: string;
}

const emptyItem = (): QItem => ({
  description: '', size_meters: '', color: '', quantity: '1', unit: 'un',
  specification: '', catalog_item_id: null,
});

export default function Quotations() {
  const { user, profile, isAdmin } = useAuth();
  const { can } = usePermissions();
  const canEdit = can('compras', 'cotacoes', 'edit');
  const navigate = useNavigate();

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [itemsByQ, setItemsByQ] = useState<Record<string, any[]>>({});
  const [supsByQ, setSupsByQ] = useState<Record<string, QSupplier[]>>({});
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  // criar/editar
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Quotation | null>(null);
  const [form, setForm] = useState({ title: '', request_id: 'none', quotation_date: todayISO(), due_date: '', notes: '' });
  const [items, setItems] = useState<QItem[]>([emptyItem()]);
  const [saving, setSaving] = useState(false);

  // gerenciar fornecedores/respostas
  const [managing, setManaging] = useState<Quotation | null>(null);
  const [addSupplierId, setAddSupplierId] = useState('');
  const [msgTarget, setMsgTarget] = useState<QSupplier | null>(null);
  const [msgText, setMsgText] = useState('');
  const [respTarget, setRespTarget] = useState<QSupplier | null>(null);
  const [respRows, setRespRows] = useState<Record<string, { unit_price: string; available: boolean; brand: string; notes: string }>>({});
  const [respExtras, setRespExtras] = useState({ freight: '0', discount: '0', taxes: '0', other_costs: '0', delivery_days: '0', payment_condition: '', validity_date: '', notes: '' });
  const [allResponses, setAllResponses] = useState<QResponse[]>([]);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [{ data: qs }, { data: qi }, { data: qsup }, { data: qr }, sups, { data: reqs }] = await Promise.all([
      supabase.from('quotations').select('*').order('created_at', { ascending: false }),
      supabase.from('quotation_items').select('*').order('position'),
      supabase.from('quotation_suppliers').select('*').order('created_at'),
      supabase.from('quotation_responses').select('*'),
      fetchSuppliers(),
      supabase.from('purchase_requests').select('id, request_number, status').order('created_at', { ascending: false }),
    ]);
    setQuotations((qs as any) || []);
    const im: Record<string, any[]> = {};
    ((qi as any) || []).forEach((i: any) => { (im[i.quotation_id] = im[i.quotation_id] || []).push(i); });
    setItemsByQ(im);
    const sm: Record<string, QSupplier[]> = {};
    ((qsup as any) || []).forEach((s: any) => { (sm[s.quotation_id] = sm[s.quotation_id] || []).push(s); });
    setSupsByQ(sm);
    setAllResponses((qr as any) || []);
    setSuppliers(sups);
    setRequests((reqs as any) || []);
    setLoading(false);
  };

  const supplierById = (id: string) => suppliers.find(s => s.id === id);

  // ---------- criar / editar ----------
  const openNew = () => {
    setEditing(null);
    setForm({ title: '', request_id: 'none', quotation_date: todayISO(), due_date: '', notes: '' });
    setItems([emptyItem()]);
    setOpen(true);
  };

  const openEdit = (q: Quotation) => {
    setEditing(q);
    setForm({
      title: q.title, request_id: q.request_id || 'none', quotation_date: q.quotation_date,
      due_date: q.due_date || '', notes: q.notes,
    });
    const list = (itemsByQ[q.id] || []).map((i: any) => ({
      id: i.id, description: i.description, size_meters: i.size_meters == null ? '' : String(i.size_meters),
      color: i.color, quantity: String(i.quantity), unit: i.unit, specification: i.specification,
      catalog_item_id: i.catalog_item_id,
    }));
    setItems(list.length ? list : [emptyItem()]);
    setOpen(true);
  };

  const importRequestItems = async (requestId: string) => {
    if (requestId === 'none') return;
    const { data } = await supabase.from('purchase_request_items').select('*').eq('request_id', requestId).order('position');
    const list = ((data as any) || []).map((i: any) => ({
      description: i.description, size_meters: i.size_meters == null ? '' : String(i.size_meters),
      color: i.color, quantity: String(i.quantity), unit: i.unit, specification: i.specification,
      catalog_item_id: i.catalog_item_id,
    }));
    if (list.length) { setItems(list); toast.success(`${list.length} item(ns) importados da solicitação`); }
    else toast.info('A solicitação não possui itens');
  };

  const setItem = (i: number, patch: Partial<QItem>) =>
    setItems(l => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const save = async () => {
    const valid = items.filter(i => i.description.trim() && Number(i.quantity) > 0);
    if (valid.length === 0) { toast.error('Adicione ao menos um item com descrição e quantidade'); return; }
    setSaving(true);
    const payload: any = {
      title: form.title.trim(), request_id: form.request_id === 'none' ? null : form.request_id,
      quotation_date: form.quotation_date, due_date: form.due_date || null, notes: form.notes.trim(),
    };
    let qId = editing?.id;
    let number = editing?.quotation_number;
    if (editing) {
      const { error } = await supabase.from('quotations').update(payload).eq('id', editing.id);
      if (error) { toast.error('Erro ao salvar cotação'); setSaving(false); return; }
    } else {
      const { data: num, error: numErr } = await supabase.rpc('next_quotation_number');
      if (numErr) { toast.error('Erro ao gerar número da cotação'); setSaving(false); return; }
      number = num as string;
      const { data, error } = await supabase.from('quotations').insert({
        ...payload, quotation_number: number, status: 'aberta',
        created_by: user!.id, user_name: profile?.full_name || profile?.email || 'Usuário',
      }).select('id').single();
      if (error) { toast.error('Erro ao criar cotação'); setSaving(false); return; }
      qId = data.id;
    }

    await supabase.from('quotation_items').delete().eq('quotation_id', qId!);
    const { error: itemErr } = await supabase.from('quotation_items').insert(valid.map((i, idx) => ({
      quotation_id: qId!, catalog_item_id: i.catalog_item_id, description: i.description.trim(),
      size_meters: i.size_meters ? Number(i.size_meters) : null, color: i.color,
      quantity: Number(i.quantity), unit: i.unit, specification: i.specification.trim(), position: idx,
    })));
    if (itemErr) { toast.error('Erro ao salvar itens da cotação'); setSaving(false); return; }

    logPurchaseAudit({
      entity: 'cotacao', entityId: qId!, reference: number || '',
      action: editing ? 'Editou' : 'Criou', details: `${valid.length} item(ns)`,
    });
    toast.success(editing ? 'Cotação atualizada' : `Cotação ${number} criada`);
    setOpen(false); setSaving(false); load();
  };

  const remove = async (q: Quotation) => {
    const { error } = await supabase.from('quotations').delete().eq('id', q.id);
    if (error) { toast.error('Erro ao excluir cotação'); return; }
    logPurchaseAudit({ entity: 'cotacao', entityId: q.id, reference: q.quotation_number, action: 'Excluiu' });
    toast.success('Cotação excluída'); load();
  };

  const changeStatus = async (q: Quotation, status: string) => {
    const { error } = await supabase.from('quotations').update({ status }).eq('id', q.id);
    if (error) { toast.error('Erro ao alterar status'); return; }
    logPurchaseAudit({
      entity: 'cotacao', entityId: q.id, reference: q.quotation_number,
      action: 'Alterou status', field: 'status', oldValue: q.status, newValue: status,
    });
    toast.success(`Status: ${quotationStatusInfo(status).label}`);
    if (managing?.id === q.id) setManaging({ ...managing, status });
    load();
  };

  // ---------- fornecedores ----------
  const addSupplier = async () => {
    if (!managing || !addSupplierId) return;
    const s = supplierById(addSupplierId);
    const { error } = await supabase.from('quotation_suppliers').insert({
      quotation_id: managing.id, supplier_id: addSupplierId,
      payment_condition: s?.payment_condition || '', delivery_days: s?.avg_delivery_days || 0,
    });
    if (error) { toast.error('Fornecedor já incluído ou erro ao adicionar'); return; }
    logPurchaseAudit({
      entity: 'cotacao', entityId: managing.id, reference: managing.quotation_number,
      action: 'Adicionou fornecedor', details: supplierName(s),
    });
    setAddSupplierId(''); toast.success('Fornecedor adicionado'); load();
  };

  const removeSupplier = async (qs: QSupplier) => {
    await supabase.from('quotation_suppliers').delete().eq('id', qs.id);
    toast.success('Fornecedor removido da cotação'); load();
  };

  const setSupplierStatus = async (qs: QSupplier, status: string) => {
    await supabase.from('quotation_suppliers').update({ status }).eq('id', qs.id);
    load();
  };

  const buildMessage = (qs: QSupplier) => {
    if (!managing) return '';
    const s = supplierById(qs.supplier_id);
    const list = (itemsByQ[managing.id] || []).map((i: any, idx: number) =>
      `${idx + 1}. ${i.description}${i.size_meters ? ` - ${fmtNum(i.size_meters)}m` : ''}${i.color ? ` - ${i.color}` : ''} | ${fmtNum(i.quantity)} ${i.unit}${i.specification ? ` | ${i.specification}` : ''}`
    ).join('\n');
    return [
      `Olá ${supplierName(s)}, tudo bem?`,
      ``,
      `Solicitamos cotação (${managing.quotation_number}${managing.title ? ` - ${managing.title}` : ''}):`,
      list,
      ``,
      managing.due_date ? `Retorno até: ${fmtDateBR(managing.due_date)}` : '',
      `Favor informar preço unitário, prazo de entrega, condição de pagamento e validade da proposta.`,
      ``,
      `Obrigado!`,
    ].filter(Boolean).join('\n');
  };

  const openMessage = (qs: QSupplier) => { setMsgTarget(qs); setMsgText(buildMessage(qs)); };

  const sendWhatsapp = async () => {
    if (!msgTarget || !managing) return;
    const s = supplierById(msgTarget.supplier_id);
    const phone = s?.whatsapp || s?.phone || '';
    if (!phone) { toast.error('Fornecedor sem WhatsApp cadastrado'); return; }
    window.open(whatsappLink(phone, msgText), '_blank');
    await supabase.from('quotation_suppliers').update({
      status: 'enviado', sent_at: new Date().toISOString(), sent_method: 'WhatsApp',
      sent_by_name: profile?.full_name || profile?.email || 'Usuário',
    }).eq('id', msgTarget.id);
    logPurchaseAudit({
      entity: 'cotacao', entityId: managing.id, reference: managing.quotation_number,
      action: 'Enviou cotação', details: `${supplierName(s)} via WhatsApp`,
    });
    setMsgTarget(null); load();
  };

  // ---------- lançar proposta ----------
  const openResponse = (qs: QSupplier) => {
    if (!managing) return;
    setRespTarget(qs);
    const rows: Record<string, any> = {};
    (itemsByQ[managing.id] || []).forEach((i: any) => {
      const r = allResponses.find(x => x.quotation_supplier_id === qs.id && x.quotation_item_id === i.id);
      rows[i.id] = {
        unit_price: r ? String(r.unit_price) : '', available: r ? r.available : true,
        brand: r?.brand || '', notes: r?.notes || '',
      };
    });
    setRespRows(rows);
    setRespExtras({
      freight: String(qs.freight ?? 0), discount: String(qs.discount ?? 0), taxes: String(qs.taxes ?? 0),
      other_costs: String(qs.other_costs ?? 0), delivery_days: String(qs.delivery_days ?? 0),
      payment_condition: qs.payment_condition || '', validity_date: qs.validity_date || '', notes: qs.notes || '',
    });
  };

  const saveResponse = async () => {
    if (!respTarget || !managing) return;
    const qItems = itemsByQ[managing.id] || [];
    await supabase.from('quotation_suppliers').update({
      status: 'respondeu', responded_at: new Date().toISOString(),
      freight: Number(respExtras.freight || 0), discount: Number(respExtras.discount || 0),
      taxes: Number(respExtras.taxes || 0), other_costs: Number(respExtras.other_costs || 0),
      delivery_days: Number(respExtras.delivery_days || 0), payment_condition: respExtras.payment_condition,
      validity_date: respExtras.validity_date || null, notes: respExtras.notes,
    }).eq('id', respTarget.id);

    await supabase.from('quotation_responses').delete().eq('quotation_supplier_id', respTarget.id);
    const rows = qItems.map((i: any) => ({
      quotation_supplier_id: respTarget.id, quotation_item_id: i.id,
      unit_price: Number(respRows[i.id]?.unit_price || 0),
      available: respRows[i.id]?.available ?? true,
      brand: respRows[i.id]?.brand || '', notes: respRows[i.id]?.notes || '',
    }));
    const { error } = await supabase.from('quotation_responses').insert(rows);
    if (error) { toast.error('Erro ao salvar proposta'); return; }

    const totals = supplierTotals(
      qItems.map((i: any) => ({ id: i.id, quantity: i.quantity })),
      Object.fromEntries(Object.entries(respRows).map(([k, v]) => [k, { unit_price: v.unit_price, available: v.available }])),
      respExtras,
    );
    logPurchaseAudit({
      entity: 'cotacao', entityId: managing.id, reference: managing.quotation_number,
      action: 'Lançou proposta', details: `${supplierName(supplierById(respTarget.supplier_id))} · ${fmtBRL(totals.total)}`,
    });
    toast.success('Proposta registrada');
    setRespTarget(null); load();
  };

  const totalsFor = (qs: QSupplier, quotationId: string) => {
    const qItems = itemsByQ[quotationId] || [];
    const map: Record<string, any> = {};
    allResponses.filter(r => r.quotation_supplier_id === qs.id)
      .forEach(r => { map[r.quotation_item_id] = { unit_price: r.unit_price, available: r.available }; });
    return supplierTotals(qItems.map((i: any) => ({ id: i.id, quantity: i.quantity })), map, qs);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter(x => {
      if (statusFilter !== 'todos' && x.status !== statusFilter) return false;
      if (!q) return true;
      const itemText = (itemsByQ[x.id] || []).map((i: any) => i.description).join(' ');
      return [x.quotation_number, x.title, itemText].some(v => (v || '').toLowerCase().includes(q));
    });
  }, [quotations, itemsByQ, search, statusFilter]);

  const openCount = quotations.filter(q => q.status === 'aberta' || q.status === 'em_analise').length;
  const awaiting = Object.values(supsByQ).flat().filter(s => ['enviado', 'aguardando'].includes(s.status)).length;
  const answered = Object.values(supsByQ).flat().filter(s => s.status === 'respondeu').length;

  const canManage = (q: Quotation) => canEdit && (isAdmin || q.created_by === user?.id);
  const managingItems = managing ? (itemsByQ[managing.id] || []) : [];
  const managingSups = managing ? (supsByQ[managing.id] || []) : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cotações</h1>
          <p className="text-muted-foreground">Envie a cotação para vários fornecedores e registre as propostas recebidas</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/compras/mapa')}><BarChart3 className="h-4 w-4 mr-2" /> Mapa de Cotações</Button>
          {canEdit && <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" /> Nova Cotação</Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-4 flex items-center gap-3"><FileSpreadsheet className="h-8 w-8 text-primary" /><div><p className="text-2xl font-bold">{openCount}</p><p className="text-xs text-muted-foreground">Cotações em andamento</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><MessageCircle className="h-8 w-8 text-status-andamento" /><div><p className="text-2xl font-bold">{awaiting}</p><p className="text-xs text-muted-foreground">Aguardando retorno</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><Users className="h-8 w-8 text-status-recebida" /><div><p className="text-2xl font-bold">{answered}</p><p className="text-xs text-muted-foreground">Propostas recebidas</p></div></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <CardTitle className="text-base flex-1">Lista de Cotações</CardTitle>
            <div className="relative w-full lg:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar número, título, item..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {QUOTATION_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p>
            : filtered.length === 0 ? <p className="text-center text-muted-foreground py-8">Nenhuma cotação encontrada</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Título</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Retorno até</TableHead>
                    <TableHead className="text-right">Itens</TableHead>
                    <TableHead className="text-right">Fornecedores</TableHead>
                    <TableHead className="text-right">Respostas</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(q => {
                    const st = quotationStatusInfo(q.status);
                    const sups = supsByQ[q.id] || [];
                    return (
                      <TableRow key={q.id}>
                        <TableCell className="font-medium">{q.quotation_number}</TableCell>
                        <TableCell className="text-sm">{q.title || '—'}</TableCell>
                        <TableCell className="text-sm">{fmtDateBR(q.quotation_date)}</TableCell>
                        <TableCell className="text-sm">{fmtDateBR(q.due_date)}</TableCell>
                        <TableCell className="text-right text-sm">{(itemsByQ[q.id] || []).length}</TableCell>
                        <TableCell className="text-right text-sm">{sups.length}</TableCell>
                        <TableCell className="text-right text-sm">{sups.filter(s => s.status === 'respondeu').length}</TableCell>
                        <TableCell><Badge variant="secondary" className={cn('font-normal', st.className)}>{st.label}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setManaging(q)}>Gerenciar</Button>
                            {canManage(q) && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => openEdit(q)}><Pencil className="h-4 w-4" /></Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Excluir cotação?</AlertDialogTitle>
                                      <AlertDialogDescription>{q.quotation_number}, seus itens, fornecedores e propostas serão removidos.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => remove(q)}>Excluir</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Criar / editar cotação */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? `Editar ${editing.quotation_number}` : 'Nova Cotação'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1 md:col-span-2"><Label>Título / assunto</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Ex.: Ferragens para produção" /></div>
              <div className="space-y-1">
                <Label>Solicitação de origem</Label>
                <Select value={form.request_id} onValueChange={v => { setForm(f => ({ ...f, request_id: v })); importRequestItems(v); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem solicitação</SelectItem>
                    {requests.map(r => <SelectItem key={r.id} value={r.id}>{r.request_number}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Data da cotação</Label><Input type="date" value={form.quotation_date} onChange={e => setForm(f => ({ ...f, quotation_date: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Retorno até</Label><Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} /></div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base">Itens a cotar</Label>
                <Button variant="outline" size="sm" onClick={() => setItems(l => [...l, emptyItem()])}><Plus className="h-4 w-4 mr-2" /> Adicionar item</Button>
              </div>
              {items.map((it, i) => (
                <div key={i} className="border rounded-md p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Item {i + 1}</span>
                    {items.length > 1 && <Button variant="ghost" size="icon" className="text-destructive h-7 w-7" onClick={() => setItems(l => l.filter((_, k) => k !== i))}><X className="h-4 w-4" /></Button>}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <div className="space-y-1 md:col-span-4"><Label className="text-xs">Descrição *</Label><Input value={it.description} onChange={e => setItem(i, { description: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Quantidade</Label><Input type="number" min="0" step="0.01" value={it.quantity} onChange={e => setItem(i, { quantity: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label className="text-xs">Unidade</Label>
                      <Select value={it.unit} onValueChange={v => setItem(i, { unit: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Tamanho (m)</Label><Input type="number" min="0" step="0.01" value={it.size_meters} onChange={e => setItem(i, { size_meters: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Cor</Label><Input value={it.color} onChange={e => setItem(i, { color: e.target.value })} /></div>
                    <div className="space-y-1 md:col-span-4"><Label className="text-xs">Especificação</Label><Input value={it.specification} onChange={e => setItem(i, { specification: e.target.value })} /></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1"><Label>Observações</Label><Textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} disabled={saving || !canEdit}>{saving ? 'Salvando...' : 'Salvar Cotação'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Gerenciar fornecedores e propostas */}
      <Dialog open={!!managing} onOpenChange={o => !o && setManaging(null)}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          {managing && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {managing.quotation_number}
                  <Badge variant="secondary" className={cn('font-normal', quotationStatusInfo(managing.status).className)}>{quotationStatusInfo(managing.status).label}</Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-5">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div><p className="text-muted-foreground text-xs">Título</p><p>{managing.title || '—'}</p></div>
                  <div><p className="text-muted-foreground text-xs">Data</p><p>{fmtDateBR(managing.quotation_date)}</p></div>
                  <div><p className="text-muted-foreground text-xs">Retorno até</p><p>{fmtDateBR(managing.due_date)}</p></div>
                  <div><p className="text-muted-foreground text-xs">Criada por</p><p>{managing.user_name || '—'}</p></div>
                </div>

                <div>
                  <p className="font-medium mb-2">Itens ({managingItems.length})</p>
                  <Table>
                    <TableHeader><TableRow><TableHead>Descrição</TableHead><TableHead className="text-right">Qtd</TableHead><TableHead>Un.</TableHead><TableHead>Especificação</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {managingItems.map((i: any) => (
                        <TableRow key={i.id}>
                          <TableCell>
                            <div>{i.description}</div>
                            {(i.size_meters || i.color) && <div className="text-xs text-muted-foreground">{i.size_meters ? `${fmtNum(i.size_meters)}m` : ''} {i.color}</div>}
                          </TableCell>
                          <TableCell className="text-right">{fmtNum(i.quantity)}</TableCell>
                          <TableCell>{i.unit}</TableCell>
                          <TableCell className="text-sm">{i.specification || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {canEdit && (
                  <div className="flex flex-col md:flex-row gap-2 items-end">
                    <div className="space-y-1 flex-1">
                      <Label className="text-xs">Adicionar fornecedor à cotação</Label>
                      <Select value={addSupplierId} onValueChange={setAddSupplierId}>
                        <SelectTrigger><SelectValue placeholder="Selecione um fornecedor" /></SelectTrigger>
                        <SelectContent>
                          {suppliers.filter(s => s.status === 'ativo' && !managingSups.some(m => m.supplier_id === s.id))
                            .map(s => <SelectItem key={s.id} value={s.id}>{supplierName(s)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={addSupplier} disabled={!addSupplierId}><Plus className="h-4 w-4 mr-2" /> Adicionar</Button>
                    <Select value={managing.status} onValueChange={v => changeStatus(managing, v)}>
                      <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
                      <SelectContent>{QUOTATION_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <p className="font-medium mb-2">Fornecedores ({managingSups.length})</p>
                  {managingSups.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum fornecedor incluído ainda.</p> : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Fornecedor</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Envio</TableHead>
                            <TableHead className="text-right">Prazo</TableHead>
                            <TableHead>Condição</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead className="text-right">Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {managingSups.map(qs => {
                            const s = supplierById(qs.supplier_id);
                            const st = qsStatusInfo(qs.status);
                            const t = totalsFor(qs, managing.id);
                            return (
                              <TableRow key={qs.id}>
                                <TableCell className="font-medium">{supplierName(s)}</TableCell>
                                <TableCell>
                                  {canEdit ? (
                                    <Select value={qs.status} onValueChange={v => setSupplierStatus(qs, v)}>
                                      <SelectTrigger className="w-40 h-8"><SelectValue /></SelectTrigger>
                                      <SelectContent>{QS_STATUSES.map(x => <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                  ) : <Badge variant="secondary" className={cn('font-normal', st.className)}>{st.label}</Badge>}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">{qs.sent_at ? `${qs.sent_method} · ${fmtDateTimeBR(qs.sent_at)}` : '—'}</TableCell>
                                <TableCell className="text-right text-sm">{qs.delivery_days ? `${qs.delivery_days}d` : '—'}</TableCell>
                                <TableCell className="text-sm">{qs.payment_condition || '—'}</TableCell>
                                <TableCell className="text-right font-medium">{qs.status === 'respondeu' ? fmtBRL(t.total) : '—'}</TableCell>
                                <TableCell className="text-right">
                                  {canEdit && (
                                    <div className="flex justify-end gap-1">
                                      <Button variant="ghost" size="icon" title="Enviar por WhatsApp" onClick={() => openMessage(qs)}><MessageCircle className="h-4 w-4" /></Button>
                                      <Button variant="ghost" size="sm" onClick={() => openResponse(qs)}>Proposta</Button>
                                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => removeSupplier(qs)}><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => navigate(`/compras/mapa?cotacao=${managing.id}`)}>
                    <BarChart3 className="h-4 w-4 mr-2" /> Abrir mapa comparativo
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Mensagem WhatsApp */}
      <Dialog open={!!msgTarget} onOpenChange={o => !o && setMsgTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Enviar cotação por WhatsApp</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {msgTarget && supplierName(supplierById(msgTarget.supplier_id))} · {msgTarget && (supplierById(msgTarget.supplier_id)?.whatsapp || supplierById(msgTarget.supplier_id)?.phone || 'sem telefone')}
            </p>
            <Textarea rows={12} value={msgText} onChange={e => setMsgText(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setMsgTarget(null)}>Cancelar</Button>
              <Button onClick={sendWhatsapp}><MessageCircle className="h-4 w-4 mr-2" /> Abrir WhatsApp</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lançar proposta */}
      <Dialog open={!!respTarget} onOpenChange={o => !o && setRespTarget(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          {respTarget && managing && (() => {
            const totals = supplierTotals(
              managingItems.map((i: any) => ({ id: i.id, quantity: i.quantity })),
              Object.fromEntries(Object.entries(respRows).map(([k, v]) => [k, { unit_price: v.unit_price, available: v.available }])),
              respExtras,
            );
            return (
              <>
                <DialogHeader><DialogTitle>Proposta — {supplierName(supplierById(respTarget.supplier_id))}</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-right">Qtd</TableHead>
                        <TableHead className="w-32">Preço unit.</TableHead>
                        <TableHead className="w-32">Marca/modelo</TableHead>
                        <TableHead className="w-24 text-center">Tem?</TableHead>
                        <TableHead className="text-right">Subtotal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {managingItems.map((i: any) => {
                        const row = respRows[i.id] || { unit_price: '', available: true, brand: '', notes: '' };
                        const sub = row.available ? Number(i.quantity || 0) * Number(row.unit_price || 0) : 0;
                        return (
                          <TableRow key={i.id}>
                            <TableCell className="text-sm">{i.description}</TableCell>
                            <TableCell className="text-right text-sm">{fmtNum(i.quantity)} {i.unit}</TableCell>
                            <TableCell>
                              <Input type="number" min="0" step="0.01" value={row.unit_price}
                                onChange={e => setRespRows(r => ({ ...r, [i.id]: { ...row, unit_price: e.target.value } }))} />
                            </TableCell>
                            <TableCell>
                              <Input value={row.brand} onChange={e => setRespRows(r => ({ ...r, [i.id]: { ...row, brand: e.target.value } }))} />
                            </TableCell>
                            <TableCell className="text-center">
                              <Checkbox checked={row.available} onCheckedChange={v => setRespRows(r => ({ ...r, [i.id]: { ...row, available: !!v } }))} />
                            </TableCell>
                            <TableCell className="text-right text-sm">{fmtBRL(sub)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1"><Label className="text-xs">Frete (R$)</Label><Input type="number" step="0.01" value={respExtras.freight} onChange={e => setRespExtras(x => ({ ...x, freight: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Desconto (R$)</Label><Input type="number" step="0.01" value={respExtras.discount} onChange={e => setRespExtras(x => ({ ...x, discount: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Impostos (R$)</Label><Input type="number" step="0.01" value={respExtras.taxes} onChange={e => setRespExtras(x => ({ ...x, taxes: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Outras despesas (R$)</Label><Input type="number" step="0.01" value={respExtras.other_costs} onChange={e => setRespExtras(x => ({ ...x, other_costs: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Prazo de entrega (dias)</Label><Input type="number" value={respExtras.delivery_days} onChange={e => setRespExtras(x => ({ ...x, delivery_days: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Condição de pagamento</Label><Input value={respExtras.payment_condition} onChange={e => setRespExtras(x => ({ ...x, payment_condition: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Validade da proposta</Label><Input type="date" value={respExtras.validity_date} onChange={e => setRespExtras(x => ({ ...x, validity_date: e.target.value }))} /></div>
                    <div className="space-y-1"><Label className="text-xs">Observações</Label><Input value={respExtras.notes} onChange={e => setRespExtras(x => ({ ...x, notes: e.target.value }))} /></div>
                  </div>

                  <div className="border rounded-md p-3 grid grid-cols-2 md:grid-cols-3 gap-2 text-sm bg-muted/40">
                    <div>Produtos: <strong>{fmtBRL(totals.products)}</strong></div>
                    <div>Frete: <strong>{fmtBRL(totals.freight)}</strong></div>
                    <div>Desconto: <strong>-{fmtBRL(totals.discount)}</strong></div>
                    <div>Impostos: <strong>{fmtBRL(totals.taxes)}</strong></div>
                    <div>Outras: <strong>{fmtBRL(totals.other)}</strong></div>
                    <div className="text-base">Total: <strong className="text-primary">{fmtBRL(totals.total)}</strong></div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t">
                    <Button variant="outline" onClick={() => setRespTarget(null)}>Cancelar</Button>
                    <Button onClick={saveResponse}>Salvar proposta</Button>
                  </div>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
