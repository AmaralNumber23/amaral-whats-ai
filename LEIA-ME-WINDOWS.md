# Amaral Whats AI 1.8.4 — inteligência de respostas

## Atualizar sem perder a conexão que já funciona

1. Feche o Amaral Whats AI (inclusive a janela do terminal). Se estiver aberto, use **Desconectar (mantém a sessão)** antes de fechar.
2. Faça uma cópia de segurança da pasta da versão que está funcionando.
3. Extraia o ZIP. Abra a pasta `amaral-whats-ai-1.8.4` de dentro dele e copie os arquivos e subpastas de código **para a pasta onde você já executa o programa**, confirmando a substituição. Não apague a pasta antiga.
4. Preserve exatamente como estão: `.env`, `data`, `.wwebjs_auth_v2`, `.wwebjs_auth`, `.wwebjs_cache` e `node_modules`. O ZIP não contém essas pastas ou credenciais privadas.
5. Execute `iniciar.bat`. Abra o painel e confira **v1.8.4** no rodapé.
6. Em **Laboratório de IA**, teste uma pergunta, depois uma segunda mensagem que dependa da primeira. Nenhuma mensagem real será enviada pelo laboratório. O Ollama deve estar aberto e o modelo instalado (por padrão, `qwen3:8b`).
7. Em **Configurações**, mantenha somente os contatos autorizados. O botão **Usar personalidade recomendada** substitui o texto editável; clique em **Salvar configuração** para aplicar. As regras permanentes anti-eco já fazem parte do código. Até 5.000 caracteres de preferências personalizadas.
8. Conecte o WhatsApp como antes, usando a sessão existente. Ative processamento e respostas automáticas e salve. É necessária uma autorização por sessão, não por mensagem. Faça o primeiro teste com um contato que concordou em participar.

O modelo local não se torna o ChatGPT por alteração de prompt. A qualidade depende do modelo, contexto e capacidade do computador. O Ollama é descarregado da memória após as gerações, conforme a opção `keep_alive: 0`. A versão existente do conector e seus arquivos de autenticação não foram alterados.

## Se não responder
- Confira o status do WhatsApp, o contato autorizado, o modo automático e as mensagens em Conversas.
- Se aparecer erro de Ollama, abra o Ollama e execute `ollama list` para conferir o modelo. Se necessário, `ollama pull qwen3:8b` (download do modelo).
- Respostas inválidas são regeneradas até três vezes. Se todas falharem, o sistema bloqueia o envio e mostra o motivo. Não haverá resposta inventada como fallback.
- Solicitações sensíveis (dinheiro, credenciais, compromissos financeiros) permanecem para revisão. Convites informais comuns não são barrados por conter a palavra “comprar”.
- A automação inicia pausada depois de cada reinício. Isso protege contra envio inesperado.
- Se a sessão estiver desconectada, não apague a pasta de autenticação; conecte como antes.

## Validação da entrega
59 testes locais passaram no Node 24.24.0, incluindo envio para transporte simulado, memória isolada e anti-eco. Os testes do servidor HTTP real e da biblioteca WhatsApp real exigem dependências npm que não puderam ser baixadas neste ambiente. O modelo Ollama real, o QR Code e o envio real no Windows precisam ser validados no computador do titular. Não houve envio de mensagens reais neste ambiente.
