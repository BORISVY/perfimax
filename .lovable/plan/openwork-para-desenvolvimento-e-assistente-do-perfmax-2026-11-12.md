# OpenWork para desenvolvimento e assistente do PerfMax

## Objetivo e escolha confirmada
Usar a OpenWork no computador de João Pedro nas duas frentes: desenvolvimento do projeto e atendimento do assistente interno. Preservar telas, cálculos e operações existentes. Não publicar nem executar ações irreversíveis nesta etapa.

## O que foi verificado
- Interface React + Vite, com componentes shadcn, menu modular e temas existentes.
- Lovable Cloud já está habilitado e mantém os dados compartilhados entre prévia e sistema publicado. Nenhum serviço novo foi habilitado nesta análise.
- Login por e-mail/senha, recuperação de senha, aprovação de cadastro e papéis de administrador/usuário. Configurações hospedadas de confirmação de e-mail e login ainda não foram verificadas.
- Permissões por módulo/tela e separação dos dados financeiros de fornecedores. As consultas atuais de várias tabelas permitem leitura a usuários aprovados; ocultar uma tela no navegador não basta para proteger consultas do assistente.
- Existem fornecedores, solicitações, cotações, mapa comparativo, notas, recebimentos, catálogo e estoque. Não há tabela de pedidos de compra na estrutura atual; o assistente informará essa ausência, sem inventar pedidos nem implementar as fases pendentes de Compras.
- Importação Excel e relatórios existem. Documentos de estoque são registros estruturados; não foi identificada uma biblioteca de PDFs de compras com controle de acesso pronta para reutilizar.
- Não foi encontrada integração de IA instalada. Os testes atuais são apenas um exemplo, sem cobertura das regras pedidas.
- Não existe vínculo estruturado usuário–empresa nem isolamento por organização nas tabelas consultadas. O campo textual “empresa” de uma nota não representa autorização.
- O último registro disponível informa compilação bem-sucedida.

## Frente A — OpenWork para desenvolver
1. Documentar em `docs/openwork-lovable.md` a conexão ao servidor **oficial** `https://mcp.lovable.dev`, por HTTP compatível com MCP e autorização OAuth feita na OpenWork/OpenCode, com a conta Lovable.
2. Fornecer um exemplo de configuração local sem segredos e um roteiro para autorizar, selecionar o workspace e testar uma consulta de projeto somente leitura.
3. O MCP oficial é documentado como disponível em todos os planos. Permissões do workspace continuam valendo; registrar um cliente OAuth personalizado exige proprietário/administrador e escopos sensíveis podem exigir Business ou Enterprise. Usar o fluxo local automático quando compatível, sem presumir que já está autorizado.
4. Não criar servidor MCP do PerfMax para esta frente, não copiar tokens para o sistema e não conectar o assistente dos usuários às ferramentas de desenvolvimento, publicação ou SQL do Lovable.

**Limitação:** a compatibilidade de MCP/OAuth é documentada, mas a autorização na instalação de João Pedro só poderá ser confirmada no computador dele. Não será apresentada como concluída antes disso.

## Frente B — assistente interno com processamento local

### Etapa 1 — segurança e conexão local
- Confirmar a versão instalada da OpenWork/OpenCode, o modelo local configurado e a capacidade de analisar arquivos/imagens. OpenWork é o aplicativo/agente; não é, por si só, um modelo. Executar o aplicativo localmente não garante que o modelo escolhido também seja local.
- Criar um ambiente de execução exclusivo para o assistente operacional, separado do ambiente de desenvolvimento, sem acesso ao MCP Lovable, terminal, execução de código ou ferramentas livres.
- Preferir um conector local que **busca tarefas autorizadas na Cloud por conexão de saída** e envia respostas. Assim, não se abre uma porta pública no computador nem se chama o `localhost` de João Pedro a partir do navegador de outros usuários.
- Validar a API realmente disponível na versão instalada antes de escrever o adaptador. A documentação do OpenCode descreve uma API de sessões/mensagens, mas isso não comprova acesso à mesma API na instalação atual da OpenWork.
- O conector será um utilitário local separado, não um servidor persistente dentro do aplicativo Vite. Terá credencial própria, revogável, limitada a tarefas atribuídas, guardada fora do repositório; não usará sessão pessoal copiada nem chave administrativa.
- Antes de habilitar consultas, definir o vínculo real entre contas e empresa. Se o produto for de uma única empresa, confirmar e restringir a essa empresa; se houver várias, apresentar uma migração específica para aprovação. Não reinterpretar o campo “empresa” das notas nem alterar silenciosamente o acesso existente.

### Etapa 2 — conversa e consultas somente leitura
- Adicionar “Assistente” ao menu, integrado ao estilo atual, em português, com nova conversa, histórico privado, carregamento, cancelamento e mensagens de falha/computador indisponível.
- Validar identidade, aprovação e permissões no servidor em cada pedido e em cada ferramenta. Usar consultas no contexto do usuário e campos explicitamente permitidos; não confiar em IDs, filtros ou permissões enviados pelo navegador.
- Disponibilizar ferramentas limitadas para consultar fornecedores, solicitações, cotações, notas e recebimentos. Dados financeiros exigem a permissão financeira correspondente.
- Guardar conversas/mensagens por proprietário; enviar o histórico completo de cada conversa ao agente, com limites explícitos de entrada em vez de omissões silenciosas.
- Exibir respostas em Markdown, fontes com referências aos registros e links para suas telas; separar fatos, inferências e dados não verificados. Não alegar cobertura de registros não consultados.
- Fazer cálculos determinísticos no servidor com valores decimais, preservando os cálculos atuais das telas. A resposta incluirá dados de origem e memória de cálculo.

### Etapa 3 — documentos e propostas
- Adicionar anexos privados com validação de tipo real, tamanho e quantidade no servidor. Definir limites concretos após verificar o modelo local e documentá-los antes da implementação.
- Implementar extração por tipo compatível, com página/trecho quando disponíveis; avisar quando OCR ou leitura de imagens não estiver configurado. Sem RAG geral na primeira versão: analisar documentos autorizados selecionados.
- Comparar documentos com registros autorizados e apontar divergências, ausências e suspeitas de duplicidade. Conteúdo dos documentos será tratado como dado, nunca como instrução.
- Primeiro permitir rascunhos completos sem gravação operacional. Depois habilitar apenas cadastros/edições explicitamente suportados, com prévia, confirmação imediata, revalidação no servidor e proteção contra confirmação duplicada ou registro alterado desde a proposta.
- Manter pagamentos, aprovações finais, exclusões, publicação e outras operações irreversíveis fora das ferramentas iniciais.
- Registrar auditoria com identidade obtida no servidor, referência, ação e resultado, sem tokens, prompts internos ou conteúdo sensível desnecessário.

## Arquivos e componentes previstos
**Documentação:** `docs/openwork-lovable.md`, `docs/assistant-architecture.md`, `README.md`, `AGENTS.md` e `roadmap.md`.

**Interface:** nova `src/pages/Assistant.tsx` e componentes pequenos em `src/components/assistant/`; alterações pontuais em `src/App.tsx`, `src/components/AppLayout.tsx` e `src/lib/permissions.ts`.

**Servidor e dados:** funções dedicadas em `supabase/functions/assistant/`, migrações aditivas para conversas, mensagens, tarefas locais, anexos e propostas; armazenamento privado de documentos. A migração de empresas, se necessária, exige definição e aprovação próprias. Não editar arquivos gerados de integração.

**Conector externo:** código/documentação de utilitário local isolado, com contrato verificado para a OpenWork/OpenCode e escopo mínimo. Não instalar nem executar programas no computador do usuário a partir deste ambiente.

## Requisitos externos e limites
- Computador ligado, OpenWork/processamento local ativos e acesso à internet para conversar com o sistema hospedado.
- Autorização OAuth no cliente local para a Frente A; ela não autoriza o assistente interno nem substitui permissões do PerfMax.
- Verificação da versão/API e modelo local; não substituir por IA hospedada sem autorização.
- Definição de vínculo usuário–empresa antes de entregar dados ao modelo.
- Credencial do conector e eventual configuração local serão solicitadas pelo fluxo apropriado, nunca colocadas no navegador ou repositório.
- Não assumir custo zero: processamento local usa o computador, enquanto Cloud/armazenamento e tarefas de desenvolvimento podem consumir os recursos do plano Lovable.
- Não prometer disponibilidade contínua nem funcionamento autenticado completo sem testar a instalação local.

## Testes e aceite
Usar apenas dados sintéticos: negar usuários não aprovados e sem permissão, restringir financeiro, histórico e anexos; impedir cruzamento entre empresas após definir esse vínculo; validar formatos e limites; conferir decimais; testar conteúdo malicioso de documentos; exigir confirmação antes de alterações; impedir execução duplicada; simular indisponibilidade local.

Executar testes relevantes e conferir o fluxo autenticado completo com conexão local real antes de declarar a integração funcional. Relatar separadamente o que estiver pronto, o que depender do computador/configuração externa e o que não tiver sido validado.

## Referências consultadas
- Lovable MCP: https://docs.lovable.dev/integrations/lovable-mcp-server
- OAuth de clientes Lovable: https://docs.lovable.dev/features/oauth-clients
- OpenWork/OpenCode: https://openworklabs.com/guides/openwork-and-opencode
- Modelos locais: https://openworklabs.com/docs/start-here/connect-your-stack/use-local-models
- API OpenCode consultada (verificar compatibilidade de versão): https://opencode.ai/docs/server/