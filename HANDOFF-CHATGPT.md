# Handoff — Amaral Whats AI 1.8.0

## Estado recebido
Commit 495a9679 (branch v1.7-ai-safety), 29/29 testes, sem lockfile, WhatsApp no mesmo processo do Express.

## Causas confirmadas (leitura do código instalado)
| Bug | Causa |
|---|---|
| 07/08 contexto destruído, "Failed to fetch" | `Client._registerFramenavigatedHandler` é async sem try/catch; rejeição não tratada encerra o Node |
| 06 EBUSY lockfile | esse handler chama `LocalAuth.logout()`, que apaga a pasta com o Chrome aberto |
| 04/05 Chrome incompleto | `extract-zip@2.0.1` no Node 26.1+ (puppeteer/puppeteer#14957) |
| 09 auditoria | `/api/live` fecha o banco e o `finish` da própria requisição grava no banco fechado |
| 01 (parte) | a biblioteca lança a string `'auth timeout'`, exibida como `undefined` |
| 02 | `deviceName` aciona `setDeviceName`; já removido em 495a9679 |

## Não confirmado
- 01 (30000 ms): é o padrão quando `authTimeoutMs` não é informado; o código já usa 120000. Não reproduzido.
- 03 (atualizador 62d5b8c): o iniciador que baixava o código **não está no repositório**. Causa desconhecida; foi criado um novo.

## Correções
- `whatsapp/worker*.js`: processo filho com IPC. `supervisor.js`: estados, geração (ignora eventos antigos), backoff 2/10/30 s, watchdog, sem reenvio.
- `whatsapp/guard.js`: envolve só o listener `framenavigated`; `logout()` não apaga nada.
- Falhas que exigem ação (perfil bloqueado, navegador ausente, autenticação) não reiniciam em loop.

## Arquivos
Alterados: server.js (reformatado), incoming.js, public/app.js (reformatado), public/index.html, package.json, iniciar.bat, .gitignore, CHANGELOG.md.
Novos: whatsapp/ (browser, guard, classify, worker-core, worker, supervisor), scripts/ (start, update), atualizar.bat, voltar-versao.bat, .puppeteerrc.cjs, build-info.json, package-lock.json, test-support/fake-worker.js, supervisor.test.js, server.test.js, guard-library.test.js, LEIA-ME-WINDOWS.md, este arquivo.

## Testes
`node --test`: 40/40 (29 originais + 11 novos) em Linux, com Node 22.24.0 e 26.15.1.
Os novos usam o IPC real com cliente WhatsApp **simulado**; `guard-library.test.js` usa o Client real com página simulada.
Os `.ps1` passaram apenas na análise de sintaxe (PowerShell 7.4); **não foram executados**.

## Pendente (nada disso foi validado)
- [ ] Windows: iniciar.bat, atualizar.bat, voltar-versao.bat, Ctrl+C e fechar a janela
- [ ] QR real, vincular conta, identidade
- [ ] Receber de contato autorizado (@lid), Ollama, aprovar, enviar
- [ ] Reabrir e recuperar sessão; queda de internet; desvincular pelo celular

## Dependências e riscos
- Nenhuma versão alterada. whatsapp-web.js 38eb45b é o HEAD do main na data e declara 1.34.8.
- `npm audit`: vulnerabilidades transitivas (download/proxy do Puppeteer, unzipper, archiver, zod), várias sem correção disponível. Download desativado reduz a exposição, sem eliminá-la. Não usar `audit fix --force`.
- Migração para Baileys/WPPConnect não avaliada em profundidade; decidir só após o teste real.
- Integração não oficial pode parar a qualquer momento e há risco de restrição da conta.
- A guarda depende de um método interno: revisar ao atualizar a biblioteca (o teste real cobre).
- Mensagens recebidas durante reinício podem não ser processadas.
- Término forçado pode deixar Chrome órfão; `iniciar.bat` encerra só os que usam a sessão do projeto.
- Atualizador confia em HTTPS + SHA do commit, sem assinatura; só instala após `npm test` e confirmação. Atenção: se o GitHub tiver commit que não contém estas correções, não aceite a atualização.

## Como continuar
1. Publicar estes arquivos na branch. 2. Rodar os testes reais acima e enviar `data/diagnostico.log`. 3. Depois: executável Windows e releases estáveis (docs/ATUALIZADOR.md).

## 1.8.1 — primeiro teste real no Windows
- 1.8.0: servidor e supervisor funcionaram; a conexão falhou com `Waiting failed: 120000ms` em Client.inject (Client.js:139). Sem QR.
- `diagnosticar.mjs` (perfil temporário, sem a biblioteca conectando): `/login/`, WA Web 2.3000.1060786393, eventBus `UNPAIRED`, QR na tela já aos 5 s.
- Causa da diferença **não confirmada**. Hipótese: perfil salvo com defeito. 1.8.1 usa `.wwebjs_auth_v2`, desativa o cache de versão e registra `note:pagina {...}` na falha.
- Ver também wwebjs/whatsapp-web.js#201988.
