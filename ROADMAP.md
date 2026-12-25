# Checklist mestre — V1.6
Legenda: [x] código presente nesta versão, não significa integração real validada; [ ] pendente ou validação necessária.
## UX/UI
- [x] Navegação por seções
- [x] Indicadores de mensagens recentes
- [x] Layout adaptável
- [x] Foco de teclado visível
- [x] Feedback acessível de operações
- [ ] Caixa de entrada em três colunas
- [ ] Busca textual completa
- [ ] Filtros por estado e data
- [ ] Tema claro e escuro
- [ ] Assistente de primeira execução
- [ ] Estados vazios e carregamento
- [ ] Testes WCAG e contraste
## Backend
- [x] SQLite persistente
- [x] Separação simulação/produção
- [x] Deduplicação de contatos
- [x] Revalidação antes do envio
- [x] Bloqueio de texto Business fora da janela local
- [ ] Timestamp autenticado do provedor
- [ ] Templates aprovados Meta
- [ ] Fila durável de webhooks antes do ACK
- [ ] Limites por contato e globais
- [ ] Retentativas seguras e fila de falhas
- [ ] Status de entrega e leitura
- [ ] Paginação e índices
- [ ] Migrações versionadas
## IA e automação
- [x] Aprovação manual padrão
- [x] Agendamento com expiração
- [x] Memória por contato
- [x] Opt-out explícito
- [ ] Registro de consentimento por finalidade
- [ ] Encaminhamento humano
- [ ] Base FAQ local
- [ ] Classificação de intenção
- [ ] Resumo de conversa
- [ ] Controle de orçamento IA
- [ ] Transcrição de áudio
- [ ] Análise de imagens
- [ ] Modelos de lembrete e aniversário
- [ ] Etiquetas e CRM leve
## Segurança e entrega
- [x] Proteção local CSRF
- [x] Assinatura webhook no código anterior
- [x] Parada de emergência
- [ ] Autenticação local completa
- [ ] Criptografia e gestão de segredos
- [ ] Exportação e exclusão de dados
- [ ] Política de retenção
- [ ] Testes HTTP e E2E
- [ ] CI GitHub
- [ ] Instalador Windows
- [ ] Testes reais autorizados
- [ ] Tutorial ilustrado completo

Referências: https://www.whatsapp.com/legal/business-policy/ ; https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html ; https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
