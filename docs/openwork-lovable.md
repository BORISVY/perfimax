# OpenWork e MCP oficial do Lovable

Este guia prepara **desenvolvimento do projeto**, não o assistente operacional. A autorização ainda precisa ser feita e verificada na instalação local. Nenhuma conexão é estabelecida ao adicionar este documento.

## Pré-requisitos

- OpenWork instalado e versão do OpenCode que ele utiliza identificada.
- Conta Lovable com acesso ao projeto PerfMax e ao workspace correto.
- Cliente com MCP remoto HTTP e OAuth. A documentação da OpenWork informa que configurações OpenCode são reutilizadas; nomes de telas e sintaxe variam conforme a versão.
- Internet: mesmo com modelo local, o servidor oficial do Lovable é remoto.

## Configuração local

Configure no **ambiente de desenvolvimento** da OpenWork, nunca no ambiente do assistente dos usuários. Preserve as configurações existentes; não substitua o arquivo inteiro.

Exemplo de entrada MCP a mesclar ao `opencode.json` local (verificar o formato aceito na versão instalada):

```json
{
  "mcp": {
    "lovable": {
      "type": "remote",
      "url": "https://mcp.lovable.dev",
      "enabled": true
    }
  }
}
```

Se o OpenCode instalado disponibilizar a CLI, a documentação atual também descreve:

```sh
opencode mcp add lovable --url https://mcp.lovable.dev
opencode mcp auth lovable
opencode mcp list
```

Use **uma** forma de adicionar a entrada, sem criar duplicatas. O login abre o navegador: confira que é o Lovable, escolha a conta/workspace correto e revise as permissões solicitadas antes de autorizar. Não envie aqui o endereço completo do retorno OAuth, pois pode conter um código de autorização.

A documentação atual do Lovable informa registro automático para clientes locais com retorno em `localhost` ou `127.0.0.1`. Não acrescente cabeçalhos bearer, tokens copiados ou um ID de cliente antigo para contornar falhas. Se a versão instalada não suportar esse fluxo, verifique o erro e o suporte a cliente OAuth personalizado.

## Teste somente leitura

Peça à OpenWork:

> Liste os projetos que minha conta pode acessar. Localize o PerfMax e leia seu README. Não altere arquivos ou dados, não execute SQL de escrita e não publique.

Confirme três coisas: autorização bem-sucedida, projeto correto e conteúdo realmente retornado. Só então marque a conexão como verificada. Permissões de escrita concedidas ao cliente não devem ser usadas nesta verificação. Uma instrução ao agente não é uma barreira de segurança: mantenha confirmações nas ferramentas e conceda o menor acesso disponível.

## Planos e administração

- MCP oficial: documentado como disponível em todos os planos.
- Acesso aos projetos e ações: depende das permissões da conta/workspace; OAuth não amplia essas permissões.
- Registro/gestão de cliente OAuth personalizado: proprietário ou administrador do workspace.
- Escopos sensíveis de clientes personalizados: podem exigir Business ou Enterprise e verificação.
- Chamadas de desenvolvimento podem consumir os recursos do plano Lovable mesmo quando a OpenWork usa um modelo local.

Não é necessário ativar um servidor OAuth do **PerfMax** para esta conexão: a autorização é da conta Lovable. Não criar `/mcp` no PerfMax nem imitar `mcp.lovable.dev`.

## Credenciais

O cliente local gerencia o OAuth. Não colocar credenciais pessoais, tokens OAuth, cookies ou chaves no frontend, banco da aplicação, documentação ou repositório. Não compartilhar o diretório de credenciais do cliente. Para revogar, use a gestão de conexões/autorização disponível na conta Lovable e no cliente; confirme as opções na versão instalada.

## Problemas comuns

- “Needs authentication”: conclua o login OAuth no cliente.
- Retorno OAuth incompatível: confirme suporte a OAuth e versão local; não substituir por token de sessão.
- Projeto ausente/acesso negado: confira conta, workspace e participação no projeto.
- Ferramenta conectada, mas sem resposta: verifique o modelo/provedor configurado na OpenWork separadamente.
- Publicação/alteração sugerida durante o teste: recuse; esta etapa é somente leitura.

## Fontes

Consultadas em 12/11/2026; seguir a documentação da versão instalada em caso de mudança.

- https://docs.lovable.dev/integrations/lovable-mcp-server
- https://docs.lovable.dev/features/oauth-clients
- https://openworklabs.com/guides/openwork-and-opencode
- https://opencode.ai/docs/mcp-servers/

**Estado:** instruções preparadas; autorização e uso na instalação de João Pedro não verificados.