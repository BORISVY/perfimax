# Plano de Implementação

## 1. Sistema de Permissões Granulares

### Banco de dados
- Nova tabela `user_permissions`:
  - `user_id` (FK auth.users)
  - `module_key` (texto, ex: `itens`, `notas`, `estoque`)
  - `screen_key` (texto, ex: `cadastro`, `resumo`)
  - `can_view` (boolean)
  - `can_edit` (boolean)
  - Unique (user_id, module_key, screen_key)
  - RLS: usuário lê suas próprias; admin lê/edita todas
  - GRANT padrão para `authenticated` e `service_role`
- Função `has_permission(_user_id, _module, _screen, _level)` security definer (admin sempre retorna true)

### Frontend
- Arquivo central `src/lib/permissions.ts` com o catálogo de módulos/telas (única fonte da verdade — adicionar novo módulo aqui o faz aparecer automaticamente no diálogo).
- Hook `usePermissions()` que carrega as permissões do usuário logado e expõe `can(module, screen, 'view'|'edit')`.
- Tela `/usuarios`:
  - Restringir rota a admin (já é só no menu — adicionar guard).
  - Botão **Permissões** em cada usuário abre `Dialog` listando todos os módulos (cards expansíveis com checkbox de habilitar). Ao habilitar, mostra lista das telas com 2 checkboxes (Visualização / Edição).
  - Salvar faz upsert em `user_permissions`.
- `AppLayout`: filtra módulos/telas no menu por `can(..., 'view')`. Admin vê tudo.
- `ProtectedRoute`: novo wrapper `PermissionRoute` que valida acesso de visualização à tela.
- Botões de criar/editar/excluir nas páginas: condicionar render por `can(..., 'edit')`. Admin sempre pode.

## 2. Remodelagem do Módulo Estoque

### Limpeza
- Remover páginas atuais: `StockOverview`, `StockMovements`, `StockInventory`, `StockLabels`, `StockLabelsPrint`, `StockLocations`, `StockReports`.
- Migration: drop tabelas `stock_packages`, `stock_movements`, `stock_inventories`, `stock_inventory_items`, `stock_locations` e sequência `stock_barcode_seq`.
- Remover sincronização recebimento→estoque em `Receiving.tsx`.

### Novo modelo de dados
- `stock_balances`: saldo agregado por (`item_name`, `size_meters`, `color`). Coluna `bars_quantity`.
- `stock_entries`: entradas. Campos: `entry_number` (sequencial 0001…), `item_name`, `size_meters`, `color`, `packages_qty`, `bars_per_package`, `total_bars`, `source` (`manual` | `inventario`), `inventory_id` nullable, `user_id`, `created_at`.
- `stock_exits`: idêntica a entries, `source` (`manual` | `inventario`), `inventory_id` nullable.
- `stock_inventories`: `inv_number`, `item_name`, `size_meters`, `color`, `previous_qty`, `new_qty`, `diff`, `user_id`, `created_at`.
- Sequências para numeração: `stock_entry_seq`, `stock_exit_seq`, `stock_inventory_seq`.
- Triggers: ao inserir entry → soma em `stock_balances`; ao inserir exit → subtrai; ao deletar/atualizar entry/exit → reverte/recalcula.
- RLS: select para `authenticated`; insert para `authenticated`; update/delete só admin (entries/exits); inventories sem update/delete.

### Telas (em `src/pages/stock/`)
- **EstoqueGeral**: cópia do layout de `StockSummary` (resumo de itens), mas alimentado por `stock_balances`.
- **Entrada**: form com busca de item (igual lançamento de nota), select de tamanho e cor, pacotes × barras/pacote = total. Histórico abaixo com colunas pedidas. Editar/excluir só admin.
- **Saída**: igual entrada, mostra saldo atual da combinação selecionada e bloqueia exceder.
- **Inventário**: seleciona item/tamanho/cor, exibe atual, pede novo valor. Confirmação cria registro em `stock_inventories` + entry ou exit (source `inventario`, `inventory_id`). Histórico sem editar/excluir.
- **Relatórios**: filtros (período, item, tipo) + export PDF no mesmo formato dos outros relatórios.
- **Dashboard Estoque**: cards e gráficos (saldo total, top itens por saída, top com mais inventários, evolução período). Layout inspirado no Dashboard atual.

### Menu
- `AppLayout`: atualizar children do módulo estoque para: Estoque Geral, Entrada, Saída, Inventário, Relatórios, Dashboard. Manter rótulo "Estoque (Em Desenvolvimento)".

## 3. Imagem Técnica nos Itens

### Banco
- Bucket Storage `item-images` (privado, leitura autenticada).
- Coluna `technical_drawing_url` em `items_catalog`.
- Policies em `storage.objects` para `item-images`.

### UI (`ItemsCatalog.tsx`)
- No modal de edição do item: área de upload com:
  - botão "Selecionar arquivo" (input file image/*)
  - listener de paste (Ctrl+V) na área para colar imagem
  - preview e botão remover
- No modal de visualização (olhinho): renderizar a imagem se existir.

## Detalhes Técnicos Resumidos

- Numeração: `nextval('stock_entry_seq')` formatada com `lpad(n::text, 4, '0')`.
- Saldo: trigger AFTER INSERT/UPDATE/DELETE em entries/exits recalcula `stock_balances` (UPSERT) — evita drift.
- `has_permission` admin-bypass: `SELECT true WHERE has_role(_uid,'admin') UNION SELECT (can_view OR _level='view' …)` — simplificado em SQL.
- Catálogo de módulos no front:
```ts
export const MODULES = [
  { key: 'itens', label: 'Itens', screens: [
    { key: 'cadastro', label: 'Cadastro de Itens', path: '/cadastro' },
    { key: 'resumo', label: 'Resumo de Itens', path: '/estoque' },
  ]},
  // ...
];
```

## Ordem de Execução
1. Migration: permissões + drop estoque antigo + novo schema estoque + bucket imagens + coluna item.
2. Frontend permissões (lib, hook, dialog, guards, menu).
3. Frontend estoque novo (6 telas + rotas).
4. Upload imagem em ItemsCatalog.

Confirma para eu seguir?
