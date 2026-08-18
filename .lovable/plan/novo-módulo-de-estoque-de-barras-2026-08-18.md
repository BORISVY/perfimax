# Novo Módulo de Estoque de Barras

Substitui as telas atuais de Estoque (Geral, Entrada, Saída, Inventário, Relatórios, Dashboard) por um módulo completo com pacotes, documentos, localizações, movimentações rastreáveis e cancelamento. Nada fora do módulo de Estoque é alterado: Notas Fiscais, Recebimentos, Acompanhamento, Conferência, Sucata, Cadastro de Itens e Usuários continuam iguais.

## Conceito

- Produtos vêm do cadastro existente (Itens + tamanhos + cores padrão do sistema). Nenhum cadastro novo de produto.
- O saldo de um produto/tamanho/cor é sempre a **soma dos pacotes disponíveis**. Nada de saldo digitado à mão.
- Toda operação (entrada, saída, ajuste, transferência, inventário, cancelamento) gera movimentação com usuário, data/hora, saldo anterior e saldo posterior.
- Movimentações nunca são apagadas; correção é feita por cancelamento, que estorna o efeito e fica registrado.

## Telas (módulo "Estoque")

1. **Dashboard** — cards (itens cadastrados, barras em estoque, pacotes, entradas/saídas no período, estoque baixo, sem estoque), movimentações recentes e atalhos para nova entrada/saída/consulta.
2. **Estoque Atual** — tabela por produto/tamanho/cor: quantidade, nº de pacotes, localizações, estoque mínimo, status (Em estoque / Estoque baixo / Sem estoque), última movimentação. Busca em tempo real, filtros (cor, comprimento, localização, status), ordenação e paginação no banco.
   - Clique no item: visão detalhada com dados do produto, pacotes disponíveis, localizações, últimas movimentações e histórico completo.
3. **Entradas** — documento (tipo, número, série, datas, fornecedor, observação) + vários itens, cada um com N pacotes de quantidades diferentes; total calculado automaticamente. Ao confirmar: cria pacotes, movimentações e documento.
4. **Saídas** — documento (tipo, número, série, data, cliente/destino, responsável) + itens com sugestão automática de pacotes por FIFO, editável manualmente. Valida saldo, nunca permite negativo, e confirma com aviso antes de gravar.
5. **Pacotes** — lista de todos os pacotes com status (Disponível, Parcial, Zerado, Cancelado), busca por número, filtro por produto/localização/status, e ação de transferência de localização.
6. **Movimentações** — histórico geral paginado com filtros (período, tipo, produto, documento, usuário, pacote) e link para o documento, que abre com todas as movimentações relacionadas.
7. **Inventário** — seleção por local ou produto, informa quantidade encontrada, mostra diferença e gera o ajuste correspondente com motivo obrigatório.
8. **Ajustes** — ajuste positivo/negativo com motivo obrigatório (inventário, perda, avaria, erro de lançamento, diferença de contagem, outros). Restrito por permissão.
9. **Relatórios** — estoque atual, entradas, saídas, movimentações, estoque baixo e inventário; exportação Excel, CSV e PDF no mesmo padrão dos relatórios já existentes.
10. **Configurações** — cadastro de localizações e definição de estoque mínimo por produto/tamanho/cor.

## Permissões

Novas permissões do módulo, editáveis pelo admin na tela de Usuários: visualizar estoque, criar entrada, criar saída, ajustar estoque, transferir localização, cancelar movimentação, realizar inventário, ver relatórios, exportar, configurar. Usuário comum nunca apaga movimentação.

## Banco de dados (Lovable Cloud)

Novas tabelas com RLS e GRANTs, timestamps e índices nos campos consultados:

- `stock_locations` — códigos de localização (A01, Pátio, ...).
- `stock_documents` — tipo, número, série, data, fornecedor/cliente, observação.
- `stock_products` — vínculo com o item do catálogo + tamanho + cor + estoque mínimo + unidade (evita duplicar cadastro).
- `stock_packages` — pacote com quantidade inicial e atual, localização, documento de entrada, status.
- `stock_movements` — tipo, produto, quantidade, saldo anterior/posterior, documento, usuário, motivo, referência de cancelamento.
- `stock_movement_packages` — de quais pacotes saiu/entrou cada quantidade.
- `stock_inventory_counts` — esperado, encontrado, diferença, motivo, usuário.

Funções no banco (SECURITY DEFINER) garantem a atomicidade: confirmar entrada, confirmar saída com consumo FIFO de pacotes, ajuste, transferência e cancelamento com estorno.

### Dados atuais de estoque

As tabelas antigas (`stock_entries`, `stock_exits`, `stock_inventories`, `stock_balances`) serão preservadas no banco, mas deixam de ser usadas pelas telas. O saldo atual existente é convertido em pacotes iniciais no novo estoque, com um documento de "Saldo inicial", para não perder o que já está lançado.

## Implementação

Ordem: migração do banco → catálogo de permissões e rotas → telas novas em `src/pages/stock/` reutilizando os componentes shadcn e o padrão visual atual → remoção das telas antigas do menu → verificação de build e teste do fluxo entrada → saída → inventário → cancelamento no preview.

O rótulo "(Em Desenvolvimento)" no menu Estoque é mantido até você pedir para remover.
