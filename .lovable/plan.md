# Módulo de Compras — plano de implementação

Módulo novo "Compras" integrado ao sistema atual (Itens, Notas Fiscais, Estoque, Permissões), sem duplicar cadastros nem alterar o que já funciona.

Pelo tamanho do escopo, a entrega é dividida em 5 fases. Cada fase é utilizável sozinha e vai ao ar antes da próxima começar.

## Fase 1 — Fundação (banco + fornecedores + solicitações)

- Tabelas: `purchase_categories`, `payment_terms`, `suppliers`, `supplier_contacts`, `purchase_requests`, `purchase_request_items`, `purchase_audit_logs`, `purchase_settings` (pesos do score, faixas de aprovação, alertas).
- Produtos: item de compra referencia `items_catalog` quando existir; quando for material que não é perfil (ferragem, EPI, escritório) usa descrição livre + categoria. Nada de cadastro de produto paralelo.
- Telas: **Fornecedores** (cadastro completo: dados, contatos múltiplos, endereço, comercial, financeiro com aba restrita por permissão, categorias múltiplas) e **Solicitações de Compra** (cabeçalho + itens, prioridades, fluxo de status com histórico de quem/quando/observação).
- Menu "Compras" no sidebar + entradas em `src/lib/permissions.ts` para cada tela, com níveis Visualizar/Editar.

## Fase 2 — Cotações e Mapa de Cotações

- Tabelas: `quotations`, `quotation_suppliers`, `quotation_items`, `quotation_responses`, `purchase_attachments`.
- Cotação a partir de uma solicitação, com vários fornecedores; status próprio por fornecedor (não enviado, enviado, aguardando, respondeu, recusou, sem retorno, vencido) com indicadores visuais.
- Envio por WhatsApp via link `wa.me` com mensagem pré-preenchida e **editor** antes do envio; registro de data/hora/fornecedor/usuário/método. Sem API não oficial.
- Lançamento manual da proposta recebida: preço unitário, desconto, frete, impostos, outras despesas, prazo, condição, validade, marca/modelo — com subtotal e total calculados.
- Anexos (PDF/imagem/planilha) em bucket de storage novo, com autor e data.
- **Mapa de Cotações**: comparação lado a lado por item, menor/maior/média, diferença %, melhor fornecedor por item e por total; análise de custo total (produtos + frete + descontos) com destaque de trade-off de prazo e condição, sem escolher sozinho.

## Fase 3 — Negociação, histórico de preços e pedidos

- Tabelas: `negotiations`, `price_history`, `purchase_orders`, `purchase_order_items`, `purchase_approvals`.
- Negociação dentro da cotação: preço/condição/prazo antes e depois, economia em R$ e %, calculada automaticamente.
- Histórico de preços por produto/fornecedor/marca/período: menor, maior, médio, último, variação %, gráfico de evolução; alerta automático quando a nova cotação estiver acima da última compra ou da média dos últimos 6 meses.
- Pedido de Compra gerado da cotação aprovada, numeração `PC-2026-000125`, status completo, PDF profissional, envio por WhatsApp/e-mail com registro.
- Aprovação por faixa de valor configurável, com registro de quem aprovou, quando, valor e observação.

## Fase 4 — Recebimento e integração com o Estoque

- Tabelas: `purchase_receipts`, `purchase_receipt_items`, `purchase_returns`, `purchase_occurrences`.
- Recebimento parcial com controle de pedido/recebido/pendente; pedido só fecha quando o saldo zera ou é encerrado manualmente.
- Divergências (quantidade menor/maior, produto errado, danificado, fora de especificação) registradas como ocorrência do fornecedor.
- Entrada no Estoque **somente** após confirmação física, chamando a rotina já existente do módulo de Estoque (`sp_confirm_entry`, com linhas de pacotes × barras). Nada entra em estoque na aprovação.
- Devolução ao fornecedor gerando a movimentação de saída correspondente.

## Fase 5 — Inteligência, dashboards e relatórios

- Tabelas: `supplier_evaluations`.
- Score de fornecedor 0–100 calculado dos dados reais (preço, prazo, qualidade, atendimento, pontualidade) com pesos configuráveis (padrão 30/25/20/15/10), ranking filtrável por categoria e recomendação de fornecedores na criação da cotação.
- **Dashboard de Compras**: todos os cards pedidos, gráficos de compras por mês/categoria/fornecedor, economia obtida e status das compras, com filtro Hoje/Semana/Mês/Trimestre/Ano/Personalizado.
- **Central de Compras**: painel Urgente / Atenção / Normal para o comprador abrir de manhã e saber o que fazer.
- Calendário de entregas, central de alertas e automações (cotação vencendo, pedido atrasado, preço acima de X%, nota baixa, estoque abaixo do mínimo gerando solicitação).
- Relatórios (compras, economia, fornecedores, preços, atrasos, categoria, pendentes) com exportação Excel/CSV/PDF, reutilizando os utilitários de exportação já existentes.
- Indicadores de performance do comprador e dos fornecedores.

## Detalhes técnicos

- Todas as tabelas em `public` com GRANTs explícitos, RLS ligada e políticas baseadas em `is_approved`, `has_role` e `has_permission`, no mesmo padrão do módulo de Estoque.
- Dados financeiros do fornecedor (banco/agência/conta/PIX) protegidos por permissão específica, tanto na UI quanto por política no banco.
- Regras de negócio críticas (numeração sequencial, geração de pedido, recebimento, entrada em estoque) em funções `SECURITY DEFINER`, como já é feito em `sp_*`.
- Auditoria em `purchase_audit_logs` com valor anterior/novo por ação relevante.
- Frontend em `src/pages/compras/*` usando os componentes shadcn e o padrão visual atual; rotas em `App.tsx`, menu em `AppLayout.tsx`, telas declaradas em `src/lib/permissions.ts`.
- Nenhuma tela ou tabela existente é removida ou alterada em comportamento; a integração com Estoque é por chamada às rotinas atuais.

## Sobre o teste final

Ao fim de cada fase eu testo o fluxo daquela fase; no fim da Fase 5 rodo o fluxo completo (solicitação → cotação → mapa → negociação → pedido → aprovação → recebimento parcial → entrada no estoque → avaliação → histórico) validando que nada existente quebrou.
