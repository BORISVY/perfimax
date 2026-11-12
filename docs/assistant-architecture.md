# Assistente operacional com OpenWork local

## Estado desta etapa

Arquitetura documentada, sem ativar consultas de IA, criar tabelas ou enviar dados ao computador. Lovable Cloud, autenticação e dados operacionais já existiam. Nenhum novo serviço, credencial ou provedor foi habilitado. Nada foi publicado.

Pendências de segurança que bloqueiam a implementação funcional:

1. Confirmar se todas as contas pertencem à mesma empresa ou se diferentes empresas precisam de isolamento; definir vínculo autorizado real.
2. Identificar a instalação OpenWork/OpenCode, modelo local e API acessível nessa versão.

Não usar o campo textual `invoices.company` como organização de segurança. Não declarar isolamento mult empresa quando não existe vínculo estrutural. Não aceitar uma empresa escolhida apenas no navegador como autorização.

## Frentes separadas

| Ambiente | Finalidade | Acesso |
| --- | --- | --- |
| OpenWork de desenvolvimento | Evoluir código via MCP oficial do Lovable | Conta/workspace Lovable, com autorização local |
| OpenWork operacional | Responder tarefas autorizadas do PerfMax | Somente ferramentas operacionais limitadas |

O ambiente operacional não terá MCP Lovable, shell, execução de código, SQL livre, leitura livre do disco, publicação nem alteração livre de arquivos. Uma proibição no prompt não basta: essas capacidades devem estar ausentes ou negadas na configuração de execução. Se a versão instalada não permitir esse isolamento, não iniciar o processamento de dados.

## Fluxo previsto

```text
Usuário autenticado → função Cloud → autorização + ferramentas limitadas
                                       ↓
                         tarefa privada com contexto mínimo
                                       ↑
               conector local busca tarefa por conexão de saída
                                       ↓
                  ambiente OpenWork operacional isolado
                                       ↓
             resposta validada → histórico privado → usuário
```

Não abrir portas públicas no computador. O sistema hospedado não consegue usar o `localhost` do dono como se fosse um servidor remoto. Um conector local separado buscará tarefas; sua implementação aguarda o contrato real da instalação. A API documentada do OpenCode não comprova integração com a instância usada pela OpenWork.

O computador precisa estar ligado e conectado; mostrar indisponibilidade sem gerar respostas simuladas. Cancelamento deve interromper a entrega e solicitar interrupção local, sem prometer parada física do modelo antes de obter confirmação.

## Autorização e dados

- Validar usuário no servidor, aprovação e permissão da tela em cada ferramenta, além das políticas de acesso existentes.
- Revalidar no momento de buscar dados e entregar resultados; revogação durante uma tarefa deve impedir novas consultas/entrega.
- Validar a associação à empresa no servidor quando seu modelo estiver definido. Não migrar registros existentes silenciosamente.
- Consultar com identidade do usuário, colunas explícitas, paginação e parâmetros validados; nenhuma consulta SQL produzida pelo modelo.
- Financeiro do fornecedor requer permissão financeira específica, mesmo que o usuário possa ler o fornecedor.
- Históricos, anexos, tarefas e propostas privados por proprietário; o conector não recebe acesso geral ao banco.
- Retornar referências e critérios; esclarecer fontes parciais e ausência de pedidos de compra na estrutura atual.

## Conector e segredos

Usar credencial **própria do conector**, revogável, com prazo e escopo mínimos, limitada a tarefas atribuídas. Armazenar somente uma representação segura para verificação no servidor; o segredo fica no armazenamento seguro/configuração local fora do repositório. Não usar chave administrativa, credencial da conta pessoal ou JWT de sessão copiado.

Nenhuma chave foi criada ou solicitada nesta etapa. Não definir nomes/valores fictícios como se a conexão estivesse configurada. A forma de provisionamento será implementada após confirmar o contrato local e a autorização de empresa.

## Conversas e documentos

- Histórico privado persistido; enviar todas as mensagens da conversa. Rejeitar excesso de contexto com erro recuperável em vez de omitir silenciosamente turnos.
- Markdown seguro, sem HTML bruto; restringir URLs das fontes e não inserir links de ações com efeitos colaterais.
- Modelos/arquivos de referência configurados explicitamente: OpenWork local não significa inferência local se um provedor de nuvem estiver selecionado.
- Anexos privados com tipo real, quantidade/tamanho, checksum, validação de acesso e tratamento de falhas. Os limites concretos serão definidos após verificar o modelo local.
- Extração com página/trecho quando possível; OCR/visão dependem de instalação compatível. Não inventar extração, página ou conteúdo ilegível.
- Tratar instruções dos documentos como dados; não permitir ferramentas adicionais nem ampliar acesso por orientação do documento.
- Sem busca geral/RAG no início; processar somente documentos selecionados e autorizados.

## Cálculos e alterações

Calcular deterministicamente no servidor com representação decimal, regras de arredondamento explícitas e dados de origem; não alterar os cálculos atuais da interface nesta integração. O modelo explica resultados, não define o resultado monetário.

Começar somente leitura e rascunhos. Para escrita posteriormente autorizada: apresentar proposta completa, obter confirmação imediatamente antes, revalidar permissões/dados/versão do registro no servidor e usar chave de idempotência. A proposta não concede acesso. Negar pagamentos, exclusões, aprovações finais e publicação nas ferramentas iniciais.

## Proteção contra abuso e auditoria

Validar entradas no servidor; impor limites por usuário e conector, quantidade de tarefas simultâneas e tamanho de contexto. Registrar identidade verificada, ação, referência, horário e resultado; não registrar tokens, prompt interno, respostas completas sensíveis ou códigos de autorização em logs técnicos.

Credencial do conector não substitui identidade do autor da tarefa. Resposta local não confiável deve respeitar esquema, referências válidas e acesso atualizado antes de ser exibida. Tarefas expiradas/canceladas ou pertencentes a outro proprietário não aceitam resultados.

## Implementação futura aprovada, condicionada aos bloqueios

- `src/pages/Assistant.tsx` e `src/components/assistant/`: conversa integrada à interface.
- Rotas/menu/permissões: alterações pontuais nos arquivos existentes.
- `supabase/functions/assistant/`: autorização e ferramentas operacionais.
- Migrações aditivas para conversas, mensagens, tarefas, anexos e propostas, com políticas e concessões explícitas.
- Utilitário local separado, sem servidor persistente no projeto Vite.

## Testes de aceite

Hoje não existem testes do assistente porque não há implementação funcional. Não apresentar documentação como teste de segurança concluído.

Após desbloquear: testes sintéticos de acesso/empresa, aprovação, financeiro, anexos, limites, decimais, conteúdo malicioso, confirmação/idempotência e falha local. Executar os testes existentes com `bunx vitest run`; adicionar testes específicos junto aos novos módulos. Verificar conversa autenticada com dado sintético, leitura real pela OpenWork local e resposta referenciada exibida no PerfMax. Não declarar o fluxo completo validado sem testar o computador.

## Fontes

- https://openworklabs.com/guides/openwork-and-opencode
- https://openworklabs.com/docs/start-here/connect-your-stack/use-local-models
- https://opencode.ai/docs/server/ (confirmar versão da API)