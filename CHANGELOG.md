# 1.8.4 — Inteligência de conversa e respostas automáticas

- Prompt permanente com interpretação de intenção, tom adaptável, contexto, transparência e limites contra fatos inventados.
- Papéis separados para usuário e assistente nos dois provedores; até 12 pares de conversa por contato; descarte de ecos antigos.
- Validação de saída e até três tentativas de geração; bloqueio antes de enviar em caso de eco ou falha.
- Fila por contato preserva a ordem de mensagens rápidas, deduplicação e isolamento da memória.
- Correção do bloqueio indevido de convites cotidianos com a palavra “comprar”.
- Laboratório com conversa contínua e reset, usando Ollama real sem enviar mensagens; caixa de entrada exibe texto efetivamente enviado.
- Configurações mostram personalidade recomendada, sem depender de um prompt gigantesco.
- Conector, autenticação e versões das dependências preservados. Nenhum número real de teste foi incorporado ao código.
- Testes: 59 aprovados em ambiente sem dependências externas; duas suites de integração não puderam ser executadas. Teste real Windows/Ollama necessário.

## 1.8.2
- Respostas automáticas opt-in para contatos pessoais autorizados.
- Assuntos sensíveis permanecem em revisão; pausa e alteração de regras invalidam envio pendente.
- Conexão WhatsApp e dependências preservadas.
- Testes locais: 41 aprovados sem dependências externas; dois arquivos de testes de integração não validados por falta de pacotes.

# 1.8.1
- Sessão nova em `.wwebjs_auth_v2` (a antiga não é apagada); pede QR Code novamente.
- Sem cache de versão do WhatsApp Web.
- Registra o estado da página no diagnóstico quando a inicialização falha.

# 1.8.0
- WhatsApp em processo separado, com supervisor, estados, watchdog e reinício limitado.
- Corrigida queda por "Execution context was destroyed" (handler de navegação).
- Logout não apaga mais a sessão (EBUSY no lockfile).
- Usa Chrome/Edge do sistema; download do Puppeteer desativado (falha no Node 26).
- "auth timeout" não aparece mais como "undefined".
- Corrigida "Falha no registro de auditoria" ao trocar de simulação para produção.
- Envio não realizado volta para aprovação em vez de "Envio incerto".
- Mensagens interrompidas são marcadas também no banco de produção.
- iniciar/atualizar/voltar-versao, botão Desconectar, versão no painel, package-lock.

# 1.5.0
- Isolamento de bancos por modo; legado preservado sem importação automática.
- Token local e validação de origem para operações mutáveis.
- Parada de emergência no painel.
- Quatro testes adicionais de segurança.
- Pendente: autenticação de usuário, criptografia, integração HTTP/E2E, instalação Windows real, CI e publicação privada.

## V1.6
- Navegação por seções, indicadores reais da amostra recente, layout responsivo e foco visível.
- Opt-out explícito remove autorização; configuração deduplicada e validada.
- Revalidação de autorização no envio; texto Business bloqueado fora da janela local de 24h (templates ainda pendentes; timestamp local não substitui validação da Meta).
- 18 testes unitários aprovados; integração real e navegador não testados.

## 1.7.0 — experimental
- Ollama local, laboratório e aprovação manual em modo real.
- Filtros heurísticos; integração Windows pendente.
