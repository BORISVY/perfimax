# Plano: Módulo de Estoque + Reorganização da Sidebar

## Visão geral
Adicionar um módulo completo de Estoque (independente dos valores em pintura, notas e dashboard atuais) com etiquetas únicas por pacote, endereçamento, baixas, inventário, rastreio e relatórios próprios. Reorganizar a sidebar em módulos colapsáveis.

---

## 1. Reorganização da Sidebar (módulos)

Substituir a lista plana atual por grupos colapsáveis (Collapsible) na ordem:

1. **Itens** — Cadastro de Itens, Resumo de Itens
2. **Notas Fiscais** — Notas Fiscais, Recebimentos, Acompanhamento
3. **Estoque** — Estoque Geral, Movimentações, Inventário, Etiquetas, Relatórios de Estoque
4. **Sucata** — Venda de Sucata
5. **Conferência** — Gerar Conferência
6. **Acompanhamento** — Dashboard, Relatórios, Importar / Exportar
7. **Usuários** (admin)

Cada módulo expande/recolhe; ícone fica visível no modo collapsed da sidebar; estado persiste em localStorage.

---

## 2. Banco de dados (novas tabelas)

Estoque totalmente **independente** — não altera `invoice_items.pending_quantity`, recebimentos, dashboards ou resumo de pintura.

- **`stock_packages`** — um registro por pacote físico/etiqueta única
  - código de barras (gerado), item, tamanho, cor, qtd de barras, endereçamento, status (em_estoque / baixado / inventariado), nota origem (número, empresa, pintura, número nota remessa pintura), data recebimento, recebido_por, data baixa, observações.
- **`stock_movements`** — log completo (entrada, baixa, transferência de endereço, inventário, ajuste)
  - tipo, package_id, qtd, usuário, data, setor destino, motivo, referência.
- **`stock_inventories`** — sessões de inventário (cabeçalho + status).
- **`stock_inventory_items`** — esperado vs contado por pacote.
- **`stock_locations`** (opcional) — cadastro livre de endereçamentos (ex.: "A-2 Góndola"), ou apenas texto livre no pacote.

RLS: aprovados leem; admins gravam (seguindo padrão atual). Baixas e inventário: aprovados podem registrar (com log).

---

## 3. Geração automática de etiquetas

Quando um recebimento é confirmado em `Receiving.tsx`:
- Para cada `receiving_entry` criado, gerar **N pacotes** = `packages` (ex.: 4 pacotes × 6 barras → 4 registros em `stock_packages`).
- Cada pacote recebe código de barras único (ex.: `EST-AAAAMMDD-XXXXX` ou nanoid), endereçamento inicial vazio (definido depois), e snapshot dos dados da nota.
- Trigger ou lógica no front após insert do recebimento.

---

## 4. Telas novas (módulo Estoque)

### 4.1 Estoque Geral (`/estoque/geral`)
Semelhante ao Resumo de Itens, mas em **tempo real** sobre `stock_packages` com status `em_estoque`. Pivot por tamanho × cor, total de barras e total de pacotes. Click → lista de pacotes.

### 4.2 Movimentações (`/estoque/movimentacoes`)
- Aba **Baixa**: scanner/busca por código de barras ou item; informa setor destino, motivo, qtd; grava em `stock_movements` e altera status do pacote.
- Aba **Transferência de endereço**: muda endereçamento de um pacote.
- Aba **Ajuste manual** (admin).
- Histórico recente.

### 4.3 Inventário (`/estoque/inventario`)
- Criar sessão de inventário (por cor/tamanho/endereço ou geral).
- Tela de contagem (esperado vs contado), salva divergências como movimentações de ajuste.

### 4.4 Etiquetas (`/estoque/etiquetas`)
- Lista de pacotes filtráveis (por nota, data, item, status "sem etiqueta impressa").
- Botão **Imprimir etiqueta(s)** — abre tela de impressão em formato **ribbon térmica** (largura ~80mm × altura ~50mm), com:
  - Nome do item, tamanho, cor, qtd barras
  - Código de barras (lib `jsbarcode` Code128) + número legível
  - Endereçamento
  - Nota, empresa, pintura, nota remessa pintura
  - Data recebimento
- CSS `@page { size: 80mm 50mm }` + `@media print` isolando só a etiqueta.
- Impressão em lote (uma etiqueta por página).

### 4.5 Relatórios de Estoque (`/estoque/relatorios`)
- Categorias: Entradas, Baixas, Inventários, Posição atual, Por setor destino, Por usuário, Por item, Por período.
- Filtros dinâmicos (período, item, cor, tamanho, usuário, setor, nota).
- Exportar **PDF** e **Excel** no mesmo padrão dos relatórios atuais (com linha de totais).

---

## 5. Telas alteradas
- `AppLayout.tsx` — sidebar em módulos colapsáveis.
- `App.tsx` — novas rotas `/estoque/*`.
- `Receiving.tsx` — após confirmar recebimento, criar registros em `stock_packages` (1 por pacote físico) + `stock_movements` (entrada).
- `activityLogger` — usado em todas as ações de estoque.

---

## 6. Detalhes técnicos

- **Código de barras**: lib `jsbarcode` (já compatível, leve). Formato Code128.
- **Impressão térmica**: rota dedicada `/estoque/etiquetas/imprimir?ids=...` que abre limpa, dispara `window.print()`, CSS de página configurada.
- **Excel**: já usamos `xlsx` no projeto (Importar/Exportar). Reusar.
- **PDF**: mesmo padrão dos relatórios atuais (impressão via `window.print` com CSS dedicado).
- **Independência**: nenhum trigger altera `invoice_items` ou dashboard. Estoque lê só `stock_*`.

---

## 7. Entrega em fases (esta iteração faz tudo de uma vez)
1. Migração SQL (tabelas + RLS).
2. Reorganização da sidebar.
3. Geração automática de pacotes ao confirmar recebimento.
4. Telas: Estoque Geral, Movimentações, Inventário, Etiquetas (com impressão), Relatórios.
5. Logs de atividade em todas as operações.

Confirma esse plano para eu seguir com a migração SQL e implementação?
