import { useState, useEffect, useMemo } from 'react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, Search, Eye, X, ClipboardList, Clock, CheckCircle2, History } from 'lucide-react';
import { toast } from 'sonner';
import {
  PRIORITIES, priorityInfo, REQUEST_STATUSES, requestStatusInfo, REQUEST_FLOW, UNITS,
  fmtDateBR, fmtDateTimeBR, todayISO, fmtNum, logPurchaseAudit, fetchCategories,
} from '@/lib/purchasing';
import { cn } from '@/lib/utils';

interface ReqItem {
  id?: string; catalog_item_id: string | null; product_code: string; description: string;
  size_meters: string; color: string; quantity: string; unit: string; specification: string;
  category: string; needed_date: string; notes: string;
}
interface PurchaseRequest {
  id: string; request_number: string; requester_id: string | null; requester_name: string;
  department: string; request_date: string; needed_date: string | null; priority: string;
  cost_center: string; justification: string; notes: string; status: string;
  created_by: string | null; created_at: string;
}
interface HistoryRow {
  id: string; from_status: string; to_status: string; notes: string; user_name: string; created_at: string;
}

const emptyItem = (): ReqItem => ({
  catalog_item_id: null, product_code: '', description: '', size_meters: '', color: '',
  quantity: '1', unit: 'un', specification: '', category: '', needed_date: '', notes: '',
});

export default function PurchaseRequests() {
  const { user, profile, isAdmin } = useAuth();
  const { can } = usePermissions();
  const canEdit = can('compras', 'solicitacoes', 'edit');

  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [itemsByReq, setItemsByReq] = useState<Record<string, any[]>>({});
  const [catalog, setCatalog] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [priorityFilter, setPriorityFilter] = useState('todas');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseRequest | null>(null);
  const [form, setForm] = useState({
    department: '', request_date: todayISO(), needed_date: '', priority: 'normal',
    cost_center: '', justification: '', notes: '',
  });
  const [items, setItems] = useState<ReqItem[]>([emptyItem()]);
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState<PurchaseRequest | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [statusTarget, setStatusTarget] = useState('');
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [{ data: reqs }, { data: its }, { data: cat }, cats] = await Promise.all([
      supabase.from('purchase_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('purchase_request_items').select('*').order('position'),
      supabase.from('items_catalog').select('id, name').order('name'),
      fetchCategories(),
    ]);
    setRequests((reqs as any) || []);
    const map: Record<string, any[]> = {};
    ((its as any) || []).forEach((i: any) => { (map[i.request_id] = map[i.request_id] || []).push(i); });
    setItemsByReq(map);
    setCatalog((cat as any) || []);
    setCategories(cats);
    setLoading(false);
  };

  const openNew = () => {
    setEditing(null);
    setForm({ department: '', request_date: todayISO(), needed_date: '', priority: 'normal', cost_center: '', justification: '', notes: '' });
    setItems([emptyItem()]);
    setOpen(true);
  };

  const openEdit = (r: PurchaseRequest) => {
    setEditing(r);
    setForm({
      department: r.department, request_date: r.request_date, needed_date: r.needed_date || '',
      priority: r.priority, cost_center: r.cost_center, justification: r.justification, notes: r.notes,
    });
    const list = (itemsByReq[r.id] || []).map((i: any) => ({
      catalog_item_id: i.catalog_item_id, product_code: i.product_code, description: i.description,
      size_meters: i.size_meters == null ? '' : String(i.size_meters), color: i.color,
      quantity: String(i.quantity), unit: i.unit, specification: i.specification,
      category: i.category, needed_date: i.needed_date || '', notes: i.notes,
    }));
    setItems(list.length ? list : [emptyItem()]);
    setOpen(true);
  };

  const setItem = (i: number, patch: Partial<ReqItem>) =>
    setItems(l => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const save = async () => {
    const valid = items.filter(i => i.description.trim() && Number(i.quantity) > 0);
    if (valid.length === 0) { toast.error('Adicione ao menos um item com descrição e quantidade'); return; }
    setSaving(true);

    const payload: any = {
      department: form.department.trim(), request_date: form.request_date,
      needed_date: form.needed_date || null, priority: form.priority,
      cost_center: form.cost_center.trim(), justification: form.justification.trim(),
      notes: form.notes.trim(),
    };

    let reqId = editing?.id;
    let number = editing?.request_number;
    if (editing) {
      const { error } = await supabase.from('purchase_requests').update(payload).eq('id', editing.id);
      if (error) { toast.error('Erro ao salvar solicitação'); setSaving(false); return; }
    } else {
      const { data: num, error: numErr } = await supabase.rpc('next_purchase_request_number');
      if (numErr) { toast.error('Erro ao gerar número da solicitação'); setSaving(false); return; }
      number = num as string;
      const { data, error } = await supabase.from('purchase_requests').insert({
        ...payload, request_number: number, status: 'rascunho',
        requester_id: user!.id, requester_name: profile?.full_name || profile?.email || 'Usuário',
        created_by: user!.id,
      }).select('id').single();
      if (error) { toast.error('Erro ao criar solicitação'); setSaving(false); return; }
      reqId = data.id;
    }

    await supabase.from('purchase_request_items').delete().eq('request_id', reqId!);
    const { error: itemErr } = await supabase.from('purchase_request_items').insert(valid.map((i, idx) => ({
      request_id: reqId!, catalog_item_id: i.catalog_item_id, product_code: i.product_code.trim(),
      description: i.description.trim(), size_meters: i.size_meters ? Number(i.size_meters) : null,
      color: i.color, quantity: Number(i.quantity), unit: i.unit, specification: i.specification.trim(),
      category: i.category, needed_date: i.needed_date || null, notes: i.notes.trim(), position: idx,
    })));
    if (itemErr) { toast.error('Erro ao salvar itens'); setSaving(false); return; }

    logPurchaseAudit({
      entity: 'solicitacao', entityId: reqId!, reference: number || '',
      action: editing ? 'Editou' : 'Criou', details: `${valid.length} item(ns)`,
    });
    toast.success(editing ? 'Solicitação atualizada' : `Solicitação ${number} criada`);
    setOpen(false); setSaving(false); load();
  };

  const remove = async (r: PurchaseRequest) => {
    const { error } = await supabase.from('purchase_requests').delete().eq('id', r.id);
    if (error) { toast.error('Erro ao excluir solicitação'); return; }
    logPurchaseAudit({ entity: 'solicitacao', entityId: r.id, reference: r.request_number, action: 'Excluiu' });
    toast.success('Solicitação excluída');
    load();
  };

  const openView = async (r: PurchaseRequest) => {
    setViewing(r); setStatusTarget(''); setStatusNote('');
    const { data } = await supabase.from('purchase_request_status_history')
      .select('*').eq('request_id', r.id).order('created_at', { ascending: false });
    setHistory((data as any) || []);
  };

  const changeStatus = async () => {
    if (!viewing || !statusTarget) return;
    const { error } = await supabase.from('purchase_requests')
      .update({ status: statusTarget }).eq('id', viewing.id);
    if (error) { toast.error('Erro ao alterar status'); return; }
    await supabase.from('purchase_request_status_history').insert({
      request_id: viewing.id, from_status: viewing.status, to_status: statusTarget,
      notes: statusNote.trim(), user_id: user!.id,
      user_name: profile?.full_name || profile?.email || 'Usuário',
    });
    logPurchaseAudit({
      entity: 'solicitacao', entityId: viewing.id, reference: viewing.request_number,
      action: 'Alterou status', field: 'status', oldValue: viewing.status, newValue: statusTarget,
      details: statusNote.trim(),
    });
    toast.success(`Status alterado para ${requestStatusInfo(statusTarget).label}`);
    setViewing({ ...viewing, status: statusTarget });
    setStatusTarget(''); setStatusNote('');
    openView({ ...viewing, status: statusTarget });
    load();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter(r => {
      if (statusFilter !== 'todos' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'todas' && r.priority !== priorityFilter) return false;
      if (!q) return true;
      const itemText = (itemsByReq[r.id] || []).map(i => i.description).join(' ');
      return [r.request_number, r.requester_name, r.department, r.cost_center, itemText]
        .some(v => (v || '').toLowerCase().includes(q));
    });
  }, [requests, itemsByReq, search, statusFilter, priorityFilter]);

  const openCount = requests.filter(r => !['concluida', 'reprovada', 'cancelada'].includes(r.status)).length;
  const urgentCount = requests.filter(r => r.priority === 'urgente' && !['concluida', 'cancelada', 'reprovada'].includes(r.status)).length;
  const approvedCount = requests.filter(r => ['aprovada', 'em_cotacao', 'comprada', 'concluida'].includes(r.status)).length;

  const canManage = (r: PurchaseRequest) => canEdit && (isAdmin || r.created_by === user?.id);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Solicitações de Compra</h1>
          <p className="text-muted-foreground">Registre a necessidade de compra e acompanhe a aprovação</p>
        </div>
        {canEdit && <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" /> Nova Solicitação</Button>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-4 flex items-center gap-3"><ClipboardList className="h-8 w-8 text-primary" /><div><p className="text-2xl font-bold">{openCount}</p><p className="text-xs text-muted-foreground">Solicitações em aberto</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><Clock className="h-8 w-8 text-destructive" /><div><p className="text-2xl font-bold">{urgentCount}</p><p className="text-xs text-muted-foreground">Urgentes pendentes</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><CheckCircle2 className="h-8 w-8 text-status-recebida" /><div><p className="text-2xl font-bold">{approvedCount}</p><p className="text-xs text-muted-foreground">Aprovadas ou adiante</p></div></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <CardTitle className="text-base flex-1">Lista de Solicitações</CardTitle>
            <div className="relative w-full lg:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar número, item, setor..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {REQUEST_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-full lg:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas prioridades</SelectItem>
                {PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p>
            : filtered.length === 0 ? <p className="text-center text-muted-foreground py-8">Nenhuma solicitação encontrada</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Solicitante</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Necessidade</TableHead>
                    <TableHead className="text-right">Itens</TableHead>
                    <TableHead>Prioridade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(r => {
                    const st = requestStatusInfo(r.status);
                    const pr = priorityInfo(r.priority);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.request_number}</TableCell>
                        <TableCell className="text-sm">{r.requester_name}</TableCell>
                        <TableCell className="text-sm">{r.department || '—'}</TableCell>
                        <TableCell className="text-sm">{fmtDateBR(r.request_date)}</TableCell>
                        <TableCell className="text-sm">{fmtDateBR(r.needed_date)}</TableCell>
                        <TableCell className="text-right text-sm">{(itemsByReq[r.id] || []).length}</TableCell>
                        <TableCell><Badge variant="secondary" className={cn('font-normal', pr.className)}>{pr.label}</Badge></TableCell>
                        <TableCell><Badge variant="secondary" className={cn('font-normal', st.className)}>{st.label}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openView(r)}><Eye className="h-4 w-4" /></Button>
                            {canManage(r) && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Excluir solicitação?</AlertDialogTitle>
                                      <AlertDialogDescription>{r.request_number} e seus itens serão removidos.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => remove(r)}>Excluir</AlertDialogAction>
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

      {/* Criar / editar */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? `Editar ${editing.request_number}` : 'Nova Solicitação de Compra'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1"><Label>Setor / departamento</Label><Input value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Centro de custo</Label><Input value={form.cost_center} onChange={e => setForm(f => ({ ...f, cost_center: e.target.value }))} /></div>
              <div className="space-y-1">
                <Label>Prioridade</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Data da solicitação</Label><Input type="date" value={form.request_date} onChange={e => setForm(f => ({ ...f, request_date: e.target.value }))} /></div>
              <div className="space-y-1"><Label>Data de necessidade</Label><Input type="date" value={form.needed_date} onChange={e => setForm(f => ({ ...f, needed_date: e.target.value }))} /></div>
            </div>
            <div className="space-y-1"><Label>Justificativa</Label><Textarea rows={2} value={form.justification} onChange={e => setForm(f => ({ ...f, justification: e.target.value }))} /></div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base">Itens solicitados</Label>
                <Button variant="outline" size="sm" onClick={() => setItems(l => [...l, emptyItem()])}><Plus className="h-4 w-4 mr-2" /> Adicionar item</Button>
              </div>
              {items.map((it, i) => (
                <div key={i} className="border rounded-md p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Item {i + 1}</span>
                    {items.length > 1 && <Button variant="ghost" size="icon" className="text-destructive h-7 w-7" onClick={() => setItems(l => l.filter((_, k) => k !== i))}><X className="h-4 w-4" /></Button>}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <div className="space-y-1 md:col-span-2">
                      <Label className="text-xs">Item do catálogo (opcional)</Label>
                      <Select value={it.catalog_item_id || 'none'} onValueChange={v => {
                        const item = catalog.find(c => c.id === v);
                        setItem(i, { catalog_item_id: v === 'none' ? null : v, description: item ? item.name : it.description });
                      }}>
                        <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Item avulso</SelectItem>
                          {catalog.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Código</Label><Input value={it.product_code} onChange={e => setItem(i, { product_code: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label className="text-xs">Categoria</Label>
                      <Select value={it.category || 'none'} onValueChange={v => setItem(i, { category: v === 'none' ? '' : v })}>
                        <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sem categoria</SelectItem>
                          {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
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
                    <div className="space-y-1 md:col-span-3"><Label className="text-xs">Especificação técnica</Label><Input value={it.specification} onChange={e => setItem(i, { specification: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Necessário em</Label><Input type="date" value={it.needed_date} onChange={e => setItem(i, { needed_date: e.target.value })} /></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1"><Label>Observações</Label><Textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} disabled={saving || !canEdit}>{saving ? 'Salvando...' : 'Salvar Solicitação'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Visualizar */}
      <Dialog open={!!viewing} onOpenChange={o => !o && setViewing(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {viewing.request_number}
                  <Badge variant="secondary" className={cn('font-normal', requestStatusInfo(viewing.status).className)}>{requestStatusInfo(viewing.status).label}</Badge>
                  <Badge variant="secondary" className={cn('font-normal', priorityInfo(viewing.priority).className)}>{priorityInfo(viewing.priority).label}</Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div><p className="text-muted-foreground text-xs">Solicitante</p><p>{viewing.requester_name}</p></div>
                  <div><p className="text-muted-foreground text-xs">Setor</p><p>{viewing.department || '—'}</p></div>
                  <div><p className="text-muted-foreground text-xs">Centro de custo</p><p>{viewing.cost_center || '—'}</p></div>
                  <div><p className="text-muted-foreground text-xs">Data</p><p>{fmtDateBR(viewing.request_date)}</p></div>
                  <div><p className="text-muted-foreground text-xs">Necessidade</p><p>{fmtDateBR(viewing.needed_date)}</p></div>
                </div>
                {viewing.justification && <div className="text-sm"><p className="text-muted-foreground text-xs">Justificativa</p><p>{viewing.justification}</p></div>}

                <div>
                  <p className="font-medium mb-2">Itens</p>
                  <Table>
                    <TableHeader><TableRow><TableHead>Descrição</TableHead><TableHead>Categoria</TableHead><TableHead className="text-right">Qtd</TableHead><TableHead>Un.</TableHead><TableHead>Especificação</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {(itemsByReq[viewing.id] || []).map((i: any) => (
                        <TableRow key={i.id}>
                          <TableCell>
                            <div>{i.description}</div>
                            {(i.size_meters || i.color) && <div className="text-xs text-muted-foreground">{i.size_meters ? `${fmtNum(i.size_meters)}m` : ''} {i.color}</div>}
                          </TableCell>
                          <TableCell className="text-sm">{i.category || '—'}</TableCell>
                          <TableCell className="text-right">{fmtNum(i.quantity)}</TableCell>
                          <TableCell>{i.unit}</TableCell>
                          <TableCell className="text-sm">{i.specification || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {canEdit && (REQUEST_FLOW[viewing.status] || []).length > 0 && (
                  <div className="border rounded-md p-3 space-y-3">
                    <p className="font-medium text-sm">Alterar status</p>
                    <div className="flex flex-col md:flex-row gap-2">
                      <Select value={statusTarget} onValueChange={setStatusTarget}>
                        <SelectTrigger className="md:w-52"><SelectValue placeholder="Novo status" /></SelectTrigger>
                        <SelectContent>
                          {(REQUEST_FLOW[viewing.status] || []).map(s => (
                            <SelectItem key={s} value={s}>{requestStatusInfo(s).label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input placeholder="Observação (opcional)" value={statusNote} onChange={e => setStatusNote(e.target.value)} />
                      <Button onClick={changeStatus} disabled={!statusTarget}>Confirmar</Button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="font-medium mb-2 flex items-center gap-2"><History className="h-4 w-4" /> Histórico de status</p>
                  {history.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma alteração registrada.</p> : (
                    <div className="space-y-2">
                      {history.map(h => (
                        <div key={h.id} className="text-sm border-l-2 border-primary/40 pl-3">
                          <p>{requestStatusInfo(h.from_status).label} → <strong>{requestStatusInfo(h.to_status).label}</strong></p>
                          <p className="text-xs text-muted-foreground">{h.user_name} · {fmtDateTimeBR(h.created_at)}{h.notes ? ` · ${h.notes}` : ''}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
