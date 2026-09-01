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
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, Search, Truck, MessageCircle, Star, Building2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchCategories, fetchPaymentTerms, SUPPLIER_STATUSES, supplierStatusInfo,
  logPurchaseAudit, whatsappLink, fmtNum, type Supplier,
} from '@/lib/purchasing';
import { cn } from '@/lib/utils';

interface Contact {
  id?: string; name: string; role: string; phone: string; whatsapp: string; email: string; is_primary: boolean;
}
interface Financials { bank: string; agency: string; account: string; pix: string; notes: string; }

const emptyForm = () => ({
  code: '', legal_name: '', trade_name: '', cnpj: '', state_registration: '', status: 'ativo',
  categories: [] as string[], phone: '', whatsapp: '', email: '', website: '', contact_person: '',
  zip_code: '', street: '', number: '', complement: '', district: '', city: '', state: '',
  payment_term_id: '', payment_condition: '', avg_delivery_days: '', min_order: '', freight: '',
  region: '', notes: '',
});

export default function Suppliers() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const canEdit = can('compras', 'fornecedores', 'edit');
  const canViewFin = can('compras', 'financeiro', 'view');
  const canEditFin = can('compras', 'financeiro', 'edit');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [contactsBySupplier, setContactsBySupplier] = useState<Record<string, Contact[]>>({});
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [terms, setTerms] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [categoryFilter, setCategoryFilter] = useState('todas');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [fin, setFin] = useState<Financials>({ bank: '', agency: '', account: '', pix: '', notes: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [{ data: sup }, { data: cts }, cats, pts] = await Promise.all([
      supabase.from('suppliers').select('*').order('legal_name'),
      supabase.from('supplier_contacts').select('*').order('name'),
      fetchCategories(), fetchPaymentTerms(),
    ]);
    setSuppliers((sup as any) || []);
    const map: Record<string, Contact[]> = {};
    ((cts as any) || []).forEach((c: any) => {
      (map[c.supplier_id] = map[c.supplier_id] || []).push(c);
    });
    setContactsBySupplier(map);
    setCategories(cats);
    setTerms(pts);
    setLoading(false);
  };

  const openNew = () => {
    setEditing(null); setForm(emptyForm()); setContacts([]);
    setFin({ bank: '', agency: '', account: '', pix: '', notes: '' });
    setOpen(true);
  };

  const openEdit = async (s: Supplier) => {
    setEditing(s);
    setForm({
      code: s.code, legal_name: s.legal_name, trade_name: s.trade_name, cnpj: s.cnpj,
      state_registration: s.state_registration, status: s.status, categories: s.categories || [],
      phone: s.phone, whatsapp: s.whatsapp, email: s.email, website: s.website,
      contact_person: s.contact_person, zip_code: s.zip_code, street: s.street, number: s.number,
      complement: s.complement, district: s.district, city: s.city, state: s.state,
      payment_term_id: s.payment_term_id || '', payment_condition: s.payment_condition,
      avg_delivery_days: String(s.avg_delivery_days || ''), min_order: String(s.min_order || ''),
      freight: s.freight, region: s.region, notes: s.notes,
    });
    setContacts((contactsBySupplier[s.id] || []).map(c => ({ ...c })));
    if (canViewFin) {
      const { data } = await supabase.from('supplier_financials').select('*').eq('supplier_id', s.id).maybeSingle();
      setFin(data ? { bank: data.bank, agency: data.agency, account: data.account, pix: data.pix, notes: data.notes }
        : { bank: '', agency: '', account: '', pix: '', notes: '' });
    }
    setOpen(true);
  };

  const toggleCategory = (name: string) =>
    setForm(f => ({
      ...f,
      categories: f.categories.includes(name) ? f.categories.filter(c => c !== name) : [...f.categories, name],
    }));

  const save = async () => {
    if (!form.legal_name.trim()) { toast.error('Informe a razão social'); return; }
    setSaving(true);
    const payload: any = {
      code: form.code.trim(), legal_name: form.legal_name.trim(), trade_name: form.trade_name.trim(),
      cnpj: form.cnpj.trim(), state_registration: form.state_registration.trim(), status: form.status,
      categories: form.categories, phone: form.phone.trim(), whatsapp: form.whatsapp.trim(),
      email: form.email.trim(), website: form.website.trim(), contact_person: form.contact_person.trim(),
      zip_code: form.zip_code.trim(), street: form.street.trim(), number: form.number.trim(),
      complement: form.complement.trim(), district: form.district.trim(), city: form.city.trim(),
      state: form.state.trim(), payment_term_id: form.payment_term_id || null,
      payment_condition: form.payment_condition.trim(),
      avg_delivery_days: Number(form.avg_delivery_days || 0), min_order: Number(form.min_order || 0),
      freight: form.freight.trim(), region: form.region.trim(), notes: form.notes.trim(),
    };

    let supplierId = editing?.id;
    if (editing) {
      const { error } = await supabase.from('suppliers').update(payload).eq('id', editing.id);
      if (error) { toast.error('Erro ao salvar fornecedor'); setSaving(false); return; }
      logPurchaseAudit({ entity: 'fornecedor', entityId: editing.id, reference: payload.legal_name, action: 'Editou' });
    } else {
      const { data, error } = await supabase.from('suppliers')
        .insert({ ...payload, created_by: user!.id }).select('id').single();
      if (error) { toast.error('Erro ao cadastrar fornecedor'); setSaving(false); return; }
      supplierId = data.id;
      logPurchaseAudit({ entity: 'fornecedor', entityId: data.id, reference: payload.legal_name, action: 'Criou' });
    }

    // contatos: reescreve a lista
    await supabase.from('supplier_contacts').delete().eq('supplier_id', supplierId!);
    const valid = contacts.filter(c => c.name.trim());
    if (valid.length) {
      await supabase.from('supplier_contacts').insert(valid.map(c => ({
        supplier_id: supplierId!, name: c.name.trim(), role: c.role || '', phone: c.phone || '',
        whatsapp: c.whatsapp || '', email: c.email || '', is_primary: !!c.is_primary,
      })));
    }

    if (canEditFin) {
      const hasFin = fin.bank || fin.agency || fin.account || fin.pix || fin.notes;
      if (hasFin) {
        await supabase.from('supplier_financials')
          .upsert({ supplier_id: supplierId!, ...fin }, { onConflict: 'supplier_id' });
      } else {
        await supabase.from('supplier_financials').delete().eq('supplier_id', supplierId!);
      }
    }

    toast.success(editing ? 'Fornecedor atualizado' : 'Fornecedor cadastrado');
    setOpen(false); setSaving(false); load();
  };

  const remove = async (s: Supplier) => {
    const { error } = await supabase.from('suppliers').delete().eq('id', s.id);
    if (error) { toast.error('Erro ao excluir. Verifique se há registros vinculados.'); return; }
    logPurchaseAudit({ entity: 'fornecedor', entityId: s.id, reference: s.legal_name, action: 'Excluiu' });
    toast.success('Fornecedor excluído');
    load();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(s => {
      if (statusFilter !== 'todos' && s.status !== statusFilter) return false;
      if (categoryFilter !== 'todas' && !(s.categories || []).includes(categoryFilter)) return false;
      if (!q) return true;
      return [s.legal_name, s.trade_name, s.cnpj, s.code, s.city, s.email]
        .some(v => (v || '').toLowerCase().includes(q));
    });
  }, [suppliers, search, statusFilter, categoryFilter]);

  const activeCount = suppliers.filter(s => s.status === 'ativo').length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fornecedores</h1>
          <p className="text-muted-foreground">Cadastro completo de fornecedores do módulo de Compras</p>
        </div>
        {canEdit && <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" /> Novo Fornecedor</Button>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-4 flex items-center gap-3"><Building2 className="h-8 w-8 text-primary" /><div><p className="text-2xl font-bold">{suppliers.length}</p><p className="text-xs text-muted-foreground">Fornecedores cadastrados</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><Star className="h-8 w-8 text-status-recebida" /><div><p className="text-2xl font-bold">{activeCount}</p><p className="text-xs text-muted-foreground">Ativos</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><Truck className="h-8 w-8 text-status-andamento" /><div><p className="text-2xl font-bold">{categories.length}</p><p className="text-xs text-muted-foreground">Categorias disponíveis</p></div></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <CardTitle className="text-base flex-1">Lista de Fornecedores</CardTitle>
            <div className="relative w-full lg:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar nome, CNPJ, cidade..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {SUPPLIER_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full lg:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as categorias</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p>
            : filtered.length === 0 ? <p className="text-center text-muted-foreground py-8">Nenhum fornecedor encontrado</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>CNPJ</TableHead>
                    <TableHead>Categorias</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Cidade/UF</TableHead>
                    <TableHead className="text-right">Prazo médio</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(s => {
                    const st = supplierStatusInfo(s.status);
                    return (
                      <TableRow key={s.id}>
                        <TableCell>
                          <div className="font-medium">{s.trade_name || s.legal_name}</div>
                          {s.trade_name && <div className="text-xs text-muted-foreground">{s.legal_name}</div>}
                          {s.code && <div className="text-xs text-muted-foreground">Cód.: {s.code}</div>}
                        </TableCell>
                        <TableCell className="text-sm">{s.cnpj || '—'}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {(s.categories || []).slice(0, 3).map(c => <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>)}
                            {(s.categories || []).length > 3 && <Badge variant="outline" className="text-xs">+{s.categories.length - 3}</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          <div>{s.contact_person || '—'}</div>
                          <div className="text-xs text-muted-foreground">{s.phone || s.whatsapp || s.email}</div>
                        </TableCell>
                        <TableCell className="text-sm">{s.city ? `${s.city}${s.state ? '/' + s.state : ''}` : '—'}</TableCell>
                        <TableCell className="text-right text-sm">{s.avg_delivery_days ? `${s.avg_delivery_days} dias` : '—'}</TableCell>
                        <TableCell><Badge className={cn('font-normal', st.className)} variant="secondary">{st.label}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {s.whatsapp && (
                              <Button variant="ghost" size="icon" title="Abrir WhatsApp"
                                onClick={() => window.open(whatsappLink(s.whatsapp, `Olá, ${s.trade_name || s.legal_name}!`), '_blank')}>
                                <MessageCircle className="h-4 w-4 text-status-recebida" />
                              </Button>
                            )}
                            {canEdit && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Excluir fornecedor?</AlertDialogTitle>
                                      <AlertDialogDescription>{s.legal_name} será removido. Esta ação não pode ser desfeita.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => remove(s)}>Excluir</AlertDialogAction>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Editar Fornecedor' : 'Novo Fornecedor'}</DialogTitle></DialogHeader>
          <Tabs defaultValue="dados">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="dados">Dados</TabsTrigger>
              <TabsTrigger value="contatos">Contatos</TabsTrigger>
              <TabsTrigger value="endereco">Endereço</TabsTrigger>
              <TabsTrigger value="comercial">Comercial</TabsTrigger>
              {canViewFin && <TabsTrigger value="financeiro">Financeiro</TabsTrigger>}
            </TabsList>

            <TabsContent value="dados" className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1"><Label>Razão social *</Label><Input value={form.legal_name} onChange={e => setForm(f => ({ ...f, legal_name: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Nome fantasia</Label><Input value={form.trade_name} onChange={e => setForm(f => ({ ...f, trade_name: e.target.value }))} /></div>
                <div className="space-y-1"><Label>CNPJ</Label><Input value={form.cnpj} onChange={e => setForm(f => ({ ...f, cnpj: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Inscrição estadual</Label><Input value={form.state_registration} onChange={e => setForm(f => ({ ...f, state_registration: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Código interno</Label><Input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} /></div>
                <div className="space-y-1">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPLIER_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Categorias</Label>
                <div className="flex flex-wrap gap-3 p-3 border rounded-md">
                  {categories.map(c => (
                    <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={form.categories.includes(c.name)} onCheckedChange={() => toggleCategory(c.name)} />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1"><Label>Telefone</Label><Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
                <div className="space-y-1"><Label>WhatsApp</Label><Input placeholder="(00) 00000-0000" value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.value }))} /></div>
                <div className="space-y-1"><Label>E-mail</Label><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Site</Label><Input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} /></div>
                <div className="space-y-1 md:col-span-2"><Label>Pessoa de contato</Label><Input value={form.contact_person} onChange={e => setForm(f => ({ ...f, contact_person: e.target.value }))} /></div>
              </div>
              <div className="space-y-1"><Label>Observações</Label><Textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
            </TabsContent>

            <TabsContent value="contatos" className="space-y-3 pt-4">
              {contacts.length === 0 && <p className="text-sm text-muted-foreground">Nenhum contato adicionado.</p>}
              {contacts.map((c, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-6 gap-2 items-end border rounded-md p-3">
                  <div className="space-y-1 md:col-span-2"><Label className="text-xs">Nome</Label><Input value={c.name} onChange={e => setContacts(l => l.map((x, k) => k === i ? { ...x, name: e.target.value } : x))} /></div>
                  <div className="space-y-1"><Label className="text-xs">Cargo</Label><Input value={c.role} onChange={e => setContacts(l => l.map((x, k) => k === i ? { ...x, role: e.target.value } : x))} /></div>
                  <div className="space-y-1"><Label className="text-xs">Telefone</Label><Input value={c.phone} onChange={e => setContacts(l => l.map((x, k) => k === i ? { ...x, phone: e.target.value } : x))} /></div>
                  <div className="space-y-1"><Label className="text-xs">WhatsApp</Label><Input value={c.whatsapp} onChange={e => setContacts(l => l.map((x, k) => k === i ? { ...x, whatsapp: e.target.value } : x))} /></div>
                  <div className="flex items-center gap-2">
                    <div className="space-y-1 flex-1"><Label className="text-xs">E-mail</Label><Input value={c.email} onChange={e => setContacts(l => l.map((x, k) => k === i ? { ...x, email: e.target.value } : x))} /></div>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setContacts(l => l.filter((_, k) => k !== i))}><X className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
              <Button variant="outline" onClick={() => setContacts(l => [...l, { name: '', role: '', phone: '', whatsapp: '', email: '', is_primary: l.length === 0 }])}>
                <Plus className="h-4 w-4 mr-2" /> Adicionar contato
              </Button>
            </TabsContent>

            <TabsContent value="endereco" className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1"><Label>CEP</Label><Input value={form.zip_code} onChange={e => setForm(f => ({ ...f, zip_code: e.target.value }))} /></div>
                <div className="space-y-1 md:col-span-2"><Label>Rua</Label><Input value={form.street} onChange={e => setForm(f => ({ ...f, street: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Número</Label><Input value={form.number} onChange={e => setForm(f => ({ ...f, number: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Complemento</Label><Input value={form.complement} onChange={e => setForm(f => ({ ...f, complement: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Bairro</Label><Input value={form.district} onChange={e => setForm(f => ({ ...f, district: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Cidade</Label><Input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Estado</Label><Input maxLength={2} value={form.state} onChange={e => setForm(f => ({ ...f, state: e.target.value.toUpperCase() }))} /></div>
              </div>
            </TabsContent>

            <TabsContent value="comercial" className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Condição de pagamento</Label>
                  <Select value={form.payment_term_id || 'none'} onValueChange={v => setForm(f => ({ ...f, payment_term_id: v === 'none' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Não definida</SelectItem>
                      {terms.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Observação da condição</Label><Input value={form.payment_condition} onChange={e => setForm(f => ({ ...f, payment_condition: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Prazo médio de entrega (dias)</Label><Input type="number" min="0" value={form.avg_delivery_days} onChange={e => setForm(f => ({ ...f, avg_delivery_days: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Pedido mínimo (R$)</Label><Input type="number" min="0" step="0.01" value={form.min_order} onChange={e => setForm(f => ({ ...f, min_order: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Frete</Label><Input placeholder="CIF / FOB / Combinado" value={form.freight} onChange={e => setForm(f => ({ ...f, freight: e.target.value }))} /></div>
                <div className="space-y-1"><Label>Região atendida</Label><Input value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} /></div>
              </div>
            </TabsContent>

            {canViewFin && (
              <TabsContent value="financeiro" className="pt-4 space-y-4">
                {!canEditFin && <p className="text-sm text-muted-foreground">Você pode visualizar, mas não editar os dados financeiros.</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1"><Label>Banco</Label><Input disabled={!canEditFin} value={fin.bank} onChange={e => setFin(f => ({ ...f, bank: e.target.value }))} /></div>
                  <div className="space-y-1"><Label>Agência</Label><Input disabled={!canEditFin} value={fin.agency} onChange={e => setFin(f => ({ ...f, agency: e.target.value }))} /></div>
                  <div className="space-y-1"><Label>Conta</Label><Input disabled={!canEditFin} value={fin.account} onChange={e => setFin(f => ({ ...f, account: e.target.value }))} /></div>
                  <div className="space-y-1"><Label>PIX</Label><Input disabled={!canEditFin} value={fin.pix} onChange={e => setFin(f => ({ ...f, pix: e.target.value }))} /></div>
                </div>
                <div className="space-y-1"><Label>Observações financeiras</Label><Textarea rows={2} disabled={!canEditFin} value={fin.notes} onChange={e => setFin(f => ({ ...f, notes: e.target.value }))} /></div>
              </TabsContent>
            )}
          </Tabs>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={saving || !canEdit}>{saving ? 'Salvando...' : 'Salvar Fornecedor'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
