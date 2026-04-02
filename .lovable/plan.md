## Sistema de Controle de Barras de Alumínio

### Banco de Dados (Tabelas)
1. **profiles** - Perfis de usuário (nome, aprovado/não)
2. **user_roles** - Papéis (admin/user)
3. **items_catalog** - Cadastro de perfis (nome, extrusora, peso teórico)
4. **item_sizes** - Tamanhos por item (item_id, tamanho em metros)
5. **invoices** - Notas fiscais (nº, data, empresa, empresa pintura, peso total, status, índice divergência total)
6. **invoice_items** - Itens da nota (perfil, cor, tamanho, peso, qtd barras, peso teórico, peso total teórico, índice divergência, qtd pendente)
7. **receiving_entries** - Lançamentos de recebimento (nota, item, qtd pacotes, qtd barras por pacote, total barras, data)

### Telas
1. **Login** - Email/senha, cadastro de novos usuários
2. **Notas Fiscais** - CRUD completo de notas com itens, cálculos automáticos, status por cores
3. **Recebimentos** - Baixa de itens por pacotes, filtros avançados
4. **Resumo de Estoque** - Lista de itens com cores e quantidades, drill-down por notas
5. **Dashboard** - Gráficos e métricas, histórico de movimentações
6. **Relatórios PDF** - Impressão das informações da dashboard
7. **Cadastro de Itens** - CRUD de perfis com múltiplos tamanhos e peso teórico

### Cores do Sistema
- Tema industrial/profissional: azul escuro como primário, cinzas para fundo
- Status: Verde (Recebida), Amarelo (Em andamento), Azul (Enviada)

### Cores de Pintura
- BRANCA, PRETA, AMADEIRADO, NATURAL, PRETO MICROTEXTURIZADO

### Funcionalidades-chave
- Cálculo automático de peso total, peso teórico total e índice de divergência
- Status automático baseado nos recebimentos
- Busca/filtro de itens com autocomplete
- Permissões: Admin (CRUD) vs Usuário (somente leitura)
- Aprovação de novos usuários pelo admin
