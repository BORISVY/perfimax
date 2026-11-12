# PerfMax

Controle de notas, recebimentos, estoque e compras, com interface React/Vite e dados no Lovable Cloud.

## OpenWork e assistente

- [Conectar a OpenWork ao MCP oficial do Lovable](docs/openwork-lovable.md): desenvolvimento do projeto, autorização local e teste somente leitura.
- [Arquitetura do assistente operacional](docs/assistant-architecture.md): processamento local, permissões, documentos, segredos, testes e limitações.

**Estado:** preparação documental concluída; conexão local e assistente ainda não implementados/validados. Nenhum serviço novo foi habilitado ou publicado. A implementação depende da identificação do ambiente local e da definição de vínculo de contas à empresa.

## Testes

```sh
bunx vitest run
```

A suíte atual contém apenas um exemplo. Ela não comprova segurança ou funcionamento do assistente futuro.
