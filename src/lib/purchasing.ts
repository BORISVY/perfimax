import { supabase } from '@/integrations/supabase/client';

// ---------- Formatação ----------
export const fmtBRL = (v: number | string | null | undefined) =>
  `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const fmtNum = (v: number | string | null | undefined, dec = 2) =>
  Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const fmtDateBR = (v?: string | null) => {
  if (!v) return '—';
  const only = v.length === 10 ? `${v}T00:00:00` : v;
  return new Date(only).toLocaleDateString('pt-BR');
};
export const fmtDateTimeBR = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR') : '—');
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- Prioridades ----------
export const PRIORITIES = [
  { value: 'baixa', label: 'Baixa', className: 'bg-muted text-muted-foreground' },
  { value: 'normal', label: 'Normal', className: 'bg-primary/15 text-primary' },
  { value: 'alta', label: 'Alta', className: 'bg-status-andamento/20 text-status-andamento' },
  { value: 'urgente', label: 'Urgente', className: 'bg-destructive/15 text-destructive' },
];
export const priorityInfo = (v: string) => PRIORITIES.find(p => p.value === v) || PRIORITIES[1];

// ---------- Status da solicitação ----------
export const REQUEST_STATUSES = [
  { value: 'rascunho', label: 'Rascunho', className: 'bg-muted text-muted-foreground' },
  { value: 'enviada', label: 'Enviada', className: 'bg-primary/15 text-primary' },
  { value: 'em_analise', label: 'Em análise', className: 'bg-status-andamento/20 text-status-andamento' },
  { value: 'aprovada', label: 'Aprovada', className: 'bg-status-recebida/20 text-status-recebida' },
  { value: 'em_cotacao', label: 'Em cotação', className: 'bg-primary/15 text-primary' },
  { value: 'comprada', label: 'Comprada', className: 'bg-status-recebida/20 text-status-recebida' },
  { value: 'concluida', label: 'Concluída', className: 'bg-status-recebida/25 text-status-recebida' },
  { value: 'reprovada', label: 'Reprovada', className: 'bg-destructive/15 text-destructive' },
  { value: 'cancelada', label: 'Cancelada', className: 'bg-destructive/10 text-destructive' },
];
export const requestStatusInfo = (v: string) =>
  REQUEST_STATUSES.find(s => s.value === v) || REQUEST_STATUSES[0];

// Fluxo permitido a partir de cada status
export const REQUEST_FLOW: Record<string, string[]> = {
  rascunho: ['enviada', 'cancelada'],
  enviada: ['em_analise', 'aprovada', 'reprovada', 'cancelada'],
  em_analise: ['aprovada', 'reprovada', 'cancelada'],
  aprovada: ['em_cotacao', 'cancelada'],
  em_cotacao: ['comprada', 'cancelada'],
  comprada: ['concluida'],
  concluida: [],
  reprovada: ['rascunho'],
  cancelada: ['rascunho'],
};

export const UNITS = ['un', 'pç', 'kg', 'm', 'm²', 'barra', 'pacote', 'caixa', 'litro', 'rolo', 'serviço'];

export const SUPPLIER_STATUSES = [
  { value: 'ativo', label: 'Ativo', className: 'bg-status-recebida/20 text-status-recebida' },
  { value: 'inativo', label: 'Inativo', className: 'bg-muted text-muted-foreground' },
  { value: 'bloqueado', label: 'Bloqueado', className: 'bg-destructive/15 text-destructive' },
];
export const supplierStatusInfo = (v: string) =>
  SUPPLIER_STATUSES.find(s => s.value === v) || SUPPLIER_STATUSES[0];

// ---------- Auditoria ----------
export async function logPurchaseAudit(params: {
  entity: string;
  entityId?: string;
  reference?: string;
  action: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
  details?: string;
}) {
  try {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth?.user;
    if (!user) return;
    const { data: prof } = await supabase
      .from('profiles').select('full_name, email').eq('user_id', user.id).maybeSingle();
    await supabase.from('purchase_audit_logs').insert({
      entity: params.entity,
      entity_id: params.entityId || '',
      reference: params.reference || '',
      action: params.action,
      field: params.field || '',
      old_value: params.oldValue ?? '',
      new_value: params.newValue ?? '',
      details: params.details || '',
      user_id: user.id,
      user_name: prof?.full_name || prof?.email || 'Usuário',
    });
  } catch {
    /* auditoria nunca deve quebrar a operação */
  }
}

// ---------- Consultas comuns ----------
export interface Supplier {
  id: string; code: string; legal_name: string; trade_name: string; cnpj: string;
  state_registration: string; status: string; categories: string[];
  phone: string; whatsapp: string; email: string; website: string; contact_person: string;
  zip_code: string; street: string; number: string; complement: string; district: string;
  city: string; state: string; payment_term_id: string | null; payment_condition: string;
  avg_delivery_days: number; min_order: number; freight: string; region: string; notes: string;
  created_at: string;
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  const { data } = await supabase.from('suppliers').select('*').order('legal_name');
  return (data as any) || [];
}

export async function fetchCategories(): Promise<{ id: string; name: string; active: boolean }[]> {
  const { data } = await supabase.from('purchase_categories').select('*').order('name');
  return (data as any) || [];
}

export async function fetchPaymentTerms(): Promise<{ id: string; name: string; days: number; active: boolean }[]> {
  const { data } = await supabase.from('payment_terms').select('*').order('days');
  return (data as any) || [];
}

export const supplierName = (s?: { trade_name?: string; legal_name?: string } | null) =>
  (s?.trade_name || s?.legal_name || '—');

// ---------- Cotações ----------
export const QUOTATION_STATUSES = [
  { value: 'aberta', label: 'Aberta', className: 'bg-primary/15 text-primary' },
  { value: 'em_analise', label: 'Em análise', className: 'bg-status-andamento/20 text-status-andamento' },
  { value: 'finalizada', label: 'Finalizada', className: 'bg-status-recebida/20 text-status-recebida' },
  { value: 'cancelada', label: 'Cancelada', className: 'bg-destructive/15 text-destructive' },
];
export const quotationStatusInfo = (v: string) =>
  QUOTATION_STATUSES.find(s => s.value === v) || QUOTATION_STATUSES[0];

export const QS_STATUSES = [
  { value: 'nao_enviado', label: 'Não enviado', className: 'bg-muted text-muted-foreground' },
  { value: 'enviado', label: 'Enviado', className: 'bg-primary/15 text-primary' },
  { value: 'aguardando', label: 'Aguardando retorno', className: 'bg-status-andamento/20 text-status-andamento' },
  { value: 'respondeu', label: 'Respondeu', className: 'bg-status-recebida/20 text-status-recebida' },
  { value: 'recusou', label: 'Recusou', className: 'bg-destructive/15 text-destructive' },
  { value: 'sem_retorno', label: 'Sem retorno', className: 'bg-destructive/10 text-destructive' },
  { value: 'vencido', label: 'Vencido', className: 'bg-destructive/10 text-destructive' },
];
export const qsStatusInfo = (v: string) => QS_STATUSES.find(s => s.value === v) || QS_STATUSES[0];

export interface QuotationTotals {
  products: number; freight: number; discount: number; taxes: number; other: number; total: number;
}

export function supplierTotals(
  items: { id: string; quantity: number | string }[],
  responses: Record<string, { unit_price: number | string; available: boolean }>,
  extras: { freight?: number | string; discount?: number | string; taxes?: number | string; other_costs?: number | string },
): QuotationTotals {
  const products = items.reduce((sum, it) => {
    const r = responses[it.id];
    if (!r || !r.available) return sum;
    return sum + Number(it.quantity || 0) * Number(r.unit_price || 0);
  }, 0);
  const freight = Number(extras.freight || 0);
  const discount = Number(extras.discount || 0);
  const taxes = Number(extras.taxes || 0);
  const other = Number(extras.other_costs || 0);
  return { products, freight, discount, taxes, other, total: products + freight + taxes + other - discount };
}

// ---------- WhatsApp ----------
export const onlyDigits = (v: string) => (v || '').replace(/\D/g, '');

export function whatsappLink(phone: string, message: string) {
  let digits = onlyDigits(phone);
  if (digits.length <= 11) digits = `55${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
