# Roadmap

## OpenWork e assistente de IA (plano aprovado; preparação inicial)
- [x] Análise inicial da arquitetura, permissões, banco e compatibilidade documentada
- [x] Documentar conexão da OpenWork ao MCP oficial do Lovable e arquitetura operacional
- [ ] Confirmar instalação local e vínculo autorizado de usuários à empresa (aguarda informações de João Pedro)
- [ ] Implementar assistente somente leitura com histórico privado e fontes (bloqueado pela definição de empresa e instalação local)
- [ ] Integrar processamento local, documentos e propostas com confirmação (bloqueado pelo contrato local e limites do modelo)
- [ ] Testar segurança, cálculos e fluxo completo sem publicar (depende da implementação e do computador conectado)

## Urgente
- [x] Recuperação de senha na tela de login (link "Esqueci minha senha" + página /reset-password)
- [x] Peso total por cor na visualização da nota fiscal


## Módulo de Compras (Fase 1 em andamento)
- [x] Migração de banco (tabelas de compras)
- [x] src/lib/purchasing.ts
- [x] src/pages/compras/Suppliers.tsx
- [x] src/pages/compras/PurchaseRequests.tsx
- [x] Módulo 'compras' em src/lib/permissions.ts
- [x] src/pages/compras/ComprasSettings.tsx (categorias, condições de pagamento, pesos, faixas de aprovação)
- [x] Rotas em src/App.tsx e menu em src/components/AppLayout.tsx
- [x] Fase 2: Cotações + Mapa de Cotações

- [ ] Fase 3: Negociação, histórico de preços, pedidos
- [ ] Fase 4: Recebimento + integração com Estoque
- [ ] Fase 5: Dashboard de compras, alertas, relatórios
