## Plano de Implementação

### 1. Notas Fiscais - Ajuste de Datas
- Renomear campo atual "Data" para "Data da Nota"
- Adicionar campo "Data da Remessa" (preenchido automaticamente com a data do lançamento no sistema)
- Exibir ambas as datas no acompanhamento de recebimentos

### 2. Histórico de Recebimentos
- Exibir todos os recebimentos (sem limite)
- Adicionar filtros (por nota, por data, por item, etc.)

### 3. Permissões - Venda de Sucata
- Permitir que usuários padrão (aprovados) também possam inserir, editar e excluir vendas de sucata
- Manter demais telas apenas para visualização

### 4. Histórico de Movimentações (Tela de Usuários)
- Criar tabela `activity_logs` no banco para registrar todas as ações
- Registrar: data/hora, usuário, tela, ação (criar/editar/excluir), detalhes (nº da nota, etc.)
- Exibir histórico na tela de usuários com filtros (por usuário, por tela, por período)

### 5. Autocomplete de Empresas nas Notas
- Buscar valores únicos já cadastrados de "Empresa" e "Pintura"
- Sugerir via autocomplete/datalist ao digitar

### 6. Remodelação da Tela de Relatórios
- Botões com opções de relatórios: Relação de Itens, Estoque em Pintura, Kg por Período, por Empresa, por Pintura, etc.
- Cada opção abre filtros específicos e permite exportar em PDF

### 7. Tela de Importação/Exportação
- **Exportação**: Botões para exportar dados de cada tela em Excel
- **Importação de Itens**: Download do template Excel → preenchimento → upload → preview → confirmar/cancelar
- **Importação de Notas**: Mesmo fluxo acima com campos de nota fiscal

### 8. Filtros da Dashboard
- Quando filtrar por perfil específico, atualizar TODOS os KPIs (barras sucateadas, notas, quilos) para refletir apenas aquele perfil

### Ordem de Execução
1. Migração do banco (datas nas notas + activity_logs + RLS sucata)
2. Ajustes de código nas telas existentes
3. Nova tela de Importação/Exportação
4. Remodelação dos Relatórios
5. Dashboard - filtros completos
