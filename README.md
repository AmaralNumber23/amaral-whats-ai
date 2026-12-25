# Amaral Whats AI V1.1
Protótipo local para Windows, Node.js 22.13+. Não testado com contas reais. A integração pessoal usa whatsapp-web.js, não oficial, sujeita a falhas e bloqueio. Prefira número de teste. Business usa API oficial Meta, exige configuração empresarial e webhook HTTPS público; o servidor local não expõe esse webhook automaticamente. Use um proxy HTTPS que encaminhe somente /webhook, nunca o painel. Respostas Business de texto livre dependem da janela de atendimento da Meta. Não há suporte a templates nesta versão.

## Instalação no PowerShell
1. Instale Node.js 22 LTS e extraia o ZIP.
2. Abra PowerShell na pasta e execute `npm install`.
3. Execute `Copy-Item .env.example .env` e preencha a chave OpenAI e, se necessário, as credenciais Meta. API cobrada separadamente. Não compartilhe .env.
4. Execute `npm start` e abra http://127.0.0.1:3210.
5. Para pessoal, clique em conectar e escaneie o QR em aparelhos conectados. Autorize apenas contatos de teste e salve regras. Comece sem envio automático. Peça ao contato que envie uma mensagem. Atualize a caixa e aprove a resposta.
6. Business: configure webhook /webhook e evento messages na Meta; use token de verificação e segredo do aplicativo. Autorize o número de teste com prefixo business:. 

Mensagens autorizadas são enviadas à API OpenAI para elaboração de resposta. Informe os participantes e respeite privacidade. Configurações, mensagens e deduplicação persistem em data/amaral.sqlite. A automação e o envio automático reiniciam desativados. Até oito mensagens anteriores enviadas do mesmo contato e canal podem compor o contexto enviado à OpenAI. O banco local não é criptografado; proteja a pasta data e exclua-a para apagar o histórico com o programa desligado. A interface mostra as últimas 200 mensagens. Sessão pessoal é armazenada localmente; proteja a pasta .wwebjs_auth. Não há agendamento, banco persistente, envio proativo ou instalador ainda. Não publique credenciais ou sessões no GitHub. Testes locais: npm test.

## V1.2 — Agendamento
Salve um contato autorizado, crie um agendamento com data/hora futura e clique em Autorizar envio. Ative o processamento para permitir execução. O envio automático de respostas pode continuar desligado. O programa precisa estar aberto e conectado; tarefas vencidas autorizadas podem ser enviadas ao reativar o processamento. Cancele antes disso se não desejar o envio atrasado. Atualize a caixa de entrada para consultar estados. Em falha de envio, confira o WhatsApp antes de criar outro agendamento. Business continua sujeito à janela de atendimento e consentimento do destinatário; templates não implementados. Testes usam remetente simulado, sem mensagens reais.

### V1.3
Filtro por contato/canal, rejeição de rascunhos e auditoria local de operações POST (rota, horário e status HTTP, sem conteúdo). A lista de contatos aceita apenas números em formato internacional e identificadores pessoais @c.us. Use Atualizar registros para visualizar auditoria. Teste com `npm test`; para verificar a interface, execute iniciar.bat, abra o endereço local e salve regras com automação desativada, depois confira a auditoria. Não conecte contas até autorizar explicitamente. O histórico de auditoria não é criptografado nem inviolável.

## V1.4 — laboratório seguro
Por padrão, `ALLOW_LIVE_SERVICES=false`: nenhum envio externo, conexão pessoal ou webhook de recebimento; respostas locais fictícias sem OpenAI. Use um banco de dados exclusivamente de teste: os registros simulados usam os mesmos estados de produção. Não reutilize a pasta data de teste no modo real. Agendamentos atrasados mais de cinco minutos expiram sem envio.
1. Extraia em pasta nova. Instale Node.js 22.13+.
2. Execute testar.bat (testes não exigem npm install). Execute iniciar.bat para instalar dependências e iniciar.
3. Abra http://127.0.0.1:3210. Ative processamento, deixe envio automático desmarcado e autorize business:5516999999999. Salve.
4. No laboratório, escolha Business, informe 5516999999999 e uma mensagem fictícia. Simule recebimento, revise e aprove ou rejeite. Nenhum envio externo ocorre.
5. Crie agendamento para alguns minutos no futuro, autorize e mantenha o servidor aberto. Atualize a caixa de entrada para conferir o estado.

## V1.5 — isolamento e proteção local
- Bancos novos: `data/simulation.sqlite` e `data/production.sqlite`. O banco antigo `data/amaral.sqlite` permanece intacto; não é importado automaticamente para evitar misturar dados reais e fictícios.
- O painel obtém um token aleatório por inicialização; operações POST exigem token e origem local. Isso reduz CSRF, mas não autentica usuários locais nem criptografa dados.
- Parada de emergência desativa processamento e envio automático; não cancela envios já iniciados. Agendamentos permanecem armazenados e sujeitos à expiração existente.
- Teste: execute testar.bat, iniciar.bat, abra http://127.0.0.1:3210. Autorize `business:5516999999999`, ative processamento, mantenha envio automático desligado, salve, simule uma mensagem fictícia pelo canal Business e revise a resposta. Pressione Parada de emergência e confirme que novo recebimento é bloqueado. Nenhuma credencial é necessária na simulação.
- Não exponha a porta local à internet. WhatsApp pessoal usa biblioteca não oficial, com risco de restrições de conta. Business requer configuração oficial Meta e webhook HTTPS validado; OpenAI requer chave própria e pode gerar custos. Não habilite serviços reais sem autorização.

## V1.6 — novidades
O painel exibe contagens dos registros recentes (até 200), não totais históricos. Navegue pelos links do cabeçalho. Em simulação, autorize um contato fictício, ative processamento, simule mensagem e revise a resposta. Simule `PARAR` para remover a autorização e confirme que novas mensagens não são processadas. A autorização pode ser reintroduzida manualmente; registre consentimento antes disso. Em produção Business, texto livre é bloqueado sem recebimento registrado nas últimas 24 horas; templates ainda não são suportados. A janela usa horário local de registro, não o timestamp do provedor, e precisa ser aprimorada antes de produção. Consulte ROADMAP.md e TESTES.txt. Nenhum envio real foi testado.
