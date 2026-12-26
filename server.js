import { authorizeIncoming } from "./incoming.js";
import { createSupervisor, NotSentError } from "./whatsapp/supervisor.js";
import { findBrowser } from "./whatsapp/browser.js";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { localDraft, openAIDraft } from "./ai.js";
import { DEFAULT_STYLE } from "./intelligence.js";
import { createReplyPipeline } from "./reply-pipeline.js";
import { normalizeConfig, summary, withinWindow } from "./policy.js";
import { databasePath, localGuard } from "./local-security.js";
import { simulationEnabled } from "./safety.js";
import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import { mkdirSync } from "node:fs";
import { openStore } from "./storage.js";
import { validateJob, tick } from "./scheduler.js";
import { auditMiddleware, validContact } from "./audit.js";
import { allowed } from "./rules.js";
const app = express();
const env = process.env;
const port = Number(env.PORT || 3210);
let config = {
  active: false,
  auto: false,
  contacts: [],
  style: DEFAULT_STYLE,
};
let simulation = simulationEnabled(env);
const guard = localGuard(port);
const root = import.meta.dirname;
const readJson = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const version = readJson("package.json").version;
let commit = "";
try {
  commit = readFileSync(path.join(root, ".installed-commit"), "utf8").trim().slice(0, 7);
} catch {
  try {
    commit = readJson("build-info.json").base.slice(0, 7) + "+correções";
  } catch {}
}
mkdirSync("data", { recursive: true });
// Diagnóstico sem conteúdo de mensagens nem telefones.
function diagnose(event) {
  console.log("[diagnóstico]", event);
  try {
    appendFileSync("data/diagnostico.log", `${new Date().toISOString()} v${version} ${commit} ${event}\n`);
  } catch {}
}
// Aplicado a cada abertura: nada interrompido é reenviado automaticamente.
function openData(path) {
  const opened = openStore(path);
  for (const m of opened.list())
    if (["Processando", "Enviando"].includes(m.state)) {
      m.state = "Interrompido — verificar antes de reenviar";
      opened.save(m);
    }
  return opened;
}
let store = openData(databasePath(simulation));
config = { ...config, ...store.loadConfig(), active: false, auto: false };
let configRevision = 0;
const workerPath =
  (env.NODE_ENV === "test" && env.AMARAL_TEST_WORKER) || path.join(root, "whatsapp", "worker.js");
const whatsapp = createSupervisor({
  workerPath,
  log: diagnose,
  onIncoming: (message) =>
    void authorizeIncoming(message, config, receive, (reason) => {
      try {
        store.audit("incoming:" + reason, reason === "accepted" ? 200 : reason === "receive-error" ? 500 : 403);
      } catch (e) {
        diagnose("audit-error:" + e.message);
      }
    }),
});
app.use(
  express.json({
    limit: "1mb",
    verify: (req, res, buf) => {
      req.raw = buf;
    },
  }),
);
app.use((req, res, next) => {
  if (req.path === "/webhook") return next();
  if (!guard.permits(req)) return res.status(403).json({ error: "Acesso local não autorizado" });
  next();
});
// O store é resolvido no momento da gravação: /api/live troca o banco durante a requisição.
app.use(auditMiddleware({ audit: (route, status) => store.audit(route, status) }));
app.use((q, r, next) => {
  r.set("Cache-Control", "no-store");
  r.set("X-Content-Type-Options", "nosniff");
  r.set("X-Frame-Options", "DENY");
  next();
});
app.get("/api/session", (q, r) => r.json({ token: guard.token }));
app.use(express.static(path.join(root, "public")));
app.post("/api/stop", (q, r) => {
  configRevision++;
  config.active = false;
  config.auto = false;
  store.saveConfig(config);
  r.json({ ok: true });
});
app.get("/api/audit", (q, r) => r.json(store.audits()));
async function request(url, options) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(`Serviço retornou HTTP ${r.status}`);
  return r.json();
}
async function draft(body, history, contact, style = config.style) {
  // O laboratório usa o mesmo mecanismo de IA, mas nunca envia ao WhatsApp.
  const provider = env.AI_PROVIDER || "ollama";
  if (provider === "ollama")
    return localDraft(body, history, style, { contact, model: env.OLLAMA_MODEL || "qwen3:8b" });
  if (provider === "openai" && !simulation)
    return openAIDraft(body, history, style, { contact, model: env.OPENAI_MODEL || "gpt-4.1-mini", apiKey: env.OPENAI_API_KEY });
  if (simulation) throw Error("No modo simulação, use o provedor local Ollama.");
  throw Error("Provedor de IA inválido");
}
async function send(channel, to, body) {
  if (!body.trim()) throw new NotSentError("Mensagem vazia");
  if (!allowed(config, channel, to)) throw new NotSentError("Envio desativado ou contato não autorizado");
  if (simulation) return;
  if (channel === "business" && !withinWindow(store.lastInbound(channel, to)))
    throw new NotSentError("Janela Business encerrada; templates ainda não implementados");
  if (channel === "personal") {
    await whatsapp.send(to, body);
  } else {
    if (!env.META_TOKEN || !env.META_PHONE_ID) throw new NotSentError("Configure a Meta");
    await request(`https://graph.facebook.com/${env.META_GRAPH_VERSION || "v23.0"}/${env.META_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.META_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }),
    });
  }
}
const pipeline = createReplyPipeline({
  getStore: () => store,
  getConfig: () => config,
  getRevision: () => configRevision,
  isSimulation: () => simulation,
  draft,
  send,
  isNotSent: (error) => error instanceof NotSentError,
});
function receive(...args) { return pipeline.receive(...args); }
app.get("/api/state", (q, r) => {
  const connection = whatsapp.snapshot();
  r.json({
    simulation,
    ai: { provider: env.AI_PROVIDER || "ollama", model: (env.AI_PROVIDER === "openai" ? env.OPENAI_MODEL || "gpt-4.1-mini" : env.OLLAMA_MODEL || "qwen3:8b") },
    config,
    recommendedStyle: DEFAULT_STYLE,
    version,
    commit,
    status: connection.status,
    connection: { state: connection.state, detail: connection.detail, active: connection.active },
    qr: connection.qr,
    account: connection.account,
    summary: summary(store.list(), store.jobs()),
    inbox: store.list(),
    jobs: store.jobs(),
    metaConfigured: !!(env.META_TOKEN && env.META_PHONE_ID && env.META_APP_SECRET && env.META_VERIFY_TOKEN),
  });
});
app.post("/api/config", (q, r) => {
  const b = q.body;
  if (b.auto === true && b.confirmAuto !== true) return r.status(400).json({error: "Confirme o envio automático"});
  configRevision++;
  config = normalizeConfig(b, config);
  store.saveConfig(config);
  r.json({ ok: true });
});
app.post("/api/live", (q, r) => {
  if (q.body?.confirm !== true) return r.status(400).json({ error: "Confirme a conexão real" });
  if (!simulation) return r.json({ ok: true });
  if (pipeline.processing) return r.status(409).json({ error: "Há mensagens em processamento; tente em instantes" });
  try {
    const next = openData(databasePath(false));
    const nextConfig = { ...config, ...next.loadConfig(), active: false, auto: false };
    store.close();
    store = next;
    config = nextConfig;
    simulation = false;
    r.json({ ok: true });
  } catch (e) {
    r.status(500).json({ error: "Falha ao abrir dados reais" });
  }
});
app.post("/api/connect", (q, r) => {
  if (simulation) return r.status(403).json({ error: "Modo simulação: conexão bloqueada" });
  if (workerPath.endsWith(path.join("whatsapp", "worker.js")) && !findBrowser())
    return r.status(500).json({ error: "Chrome ou Edge não encontrado. Instale o Google Chrome." });
  whatsapp.start();
  r.json({ ok: true });
});
app.post("/api/disconnect", async (q, r) => {
  await whatsapp.stop(); // fecha o navegador e preserva a sessão
  r.json({ ok: true });
});
app.post("/api/ai-test", async (q, r) => {
  try {
    const history = (Array.isArray(q.body?.history) ? q.body.history : []).slice(-12);
    // Testa sempre localmente: não envia o conteúdo do laboratório para API paga.
    r.json({ answer: await localDraft(q.body?.message, history, String(q.body?.style ?? config.style), { model: env.OLLAMA_MODEL || "qwen3:8b" }) });
  } catch (e) {
    r.status(400).json({ error: e.message });
  }
});
app.post("/api/simulate", async (q, r) => {
  if (!simulation) return r.sendStatus(403);
  const { channel, from, body } = q.body;
  if (
    !validContact(channel + ":" + from) ||
    typeof body !== "string" ||
    !body.trim() ||
    body.length > 4000 ||
    !allowed(config, channel, from)
  )
    return r.status(400).json({ error: "Ative as regras e autorize o contato de teste" });
  await receive(channel, from, body, crypto.randomUUID());
  r.json({ ok: true });
});
app.post("/api/reject", (q, r) => {
  const item = store.get(q.body.id);
  if (!item || item.state !== "Aguardando aprovação") return r.status(400).json({ error: "Mensagem indisponível" });
  item.state = "Rejeitado";
  store.save(item);
  r.json({ ok: true });
});
app.post("/api/send", async (q, r) => {
  const item = store.get(q.body.id);
  if (!item || item.state !== "Aguardando aprovação" || !allowed(config, item.channel, item.from))
    return r.status(400).json({ error: "Mensagem indisponível ou contato não autorizado" });
  const body = String(q.body.body || "").trim();
  if (!body || body.length > 4000) return r.status(400).json({ error: "Mensagem inválida" });
  item.state = "Enviando";
  store.save(item);
  try {
    await send(item.channel, item.from, body);
    item.sentBody = body;
    item.state = "Enviado";
    store.save(item);
    r.json({ ok: true });
  } catch (e) {
    item.state = e instanceof NotSentError ? "Aguardando aprovação" : "Envio incerto — verificar no WhatsApp";
    store.save(item);
    r.status(500).json({ error: e.message });
  }
});
app.post("/api/jobs", (q, r) => {
  try {
    const j = validateJob(q.body);
    if (!config.contacts.includes(j.channel + ":" + j.to)) throw Error("Contato não autorizado");
    store.addJob({ ...j, id: crypto.randomUUID() });
    r.json({ ok: true });
  } catch (e) {
    r.status(400).json({ error: e.message });
  }
});
app.post("/api/jobs/approve", (q, r) => {
  const j = store.jobs().find((x) => x.id === q.body.id);
  if (
    !j ||
    j.due <= Date.now() ||
    !config.contacts.includes(j.channel + ":" + j.to) ||
    !store.transitionJob(j.id, "pending", "approved")
  )
    return r.status(400).json({ error: "Agendamento indisponível" });
  r.json({ ok: true });
});
app.post("/api/jobs/cancel", (q, r) => {
  if (
    !store.transitionJob(q.body.id, "pending", "cancelled") &&
    !store.transitionJob(q.body.id, "approved", "cancelled")
  )
    return r.status(400).json({ error: "Não é possível cancelar" });
  r.json({ ok: true });
});
let ticking = false;
setInterval(async () => {
  if (ticking) return;
  ticking = true;
  try {
    await tick(
      store,
      (j) => allowed(config, j.channel, j.to) && (simulation || j.channel !== "personal" || whatsapp.snapshot().state === "connected"),
      send,
    );
  } catch (e) {
    console.error("Falha no agendador:", e.message);
  } finally {
    ticking = false;
  }
}, 5000);
app.get("/webhook", (q, r) => {
  if (
    env.META_VERIFY_TOKEN &&
    q.query["hub.mode"] === "subscribe" &&
    q.query["hub.verify_token"] === env.META_VERIFY_TOKEN
  )
    return r.send(q.query["hub.challenge"]);
  r.sendStatus(403);
});
app.post("/webhook", (q, r) => {
  if (simulation) return r.sendStatus(403);
  const sig = q.get("x-hub-signature-256") || "";
  if (!env.META_APP_SECRET) return r.sendStatus(403);
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", env.META_APP_SECRET)
      .update(q.raw || Buffer.alloc(0))
      .digest("hex");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)))
    return r.sendStatus(403);
  r.sendStatus(200);
  for (const e of q.body.entry || [])
    for (const c of e.changes || [])
      if (c.value?.metadata?.phone_number_id === env.META_PHONE_ID)
        for (const m of c.value.messages || [])
          if (m.type === "text") void receive("business", m.from, m.text.body, m.id);
});
app.get("/api/health", (q, r) =>
  r.json({ ok: true, service: "amaral-whats-ai", version, commit, whatsapp: whatsapp.snapshot().state }),
);
app.use((err, q, r, next) => {
  console.error("Falha HTTP:", err.message);
  if (r.headersSent) return next(err);
  r.status(500).json({ error: "Falha interna; consulte o terminal do servidor" });
});
const server = app.listen(port, "127.0.0.1", () => diagnose(`servidor http://127.0.0.1:${port}`));
server.on("error", (error) => {
  diagnose(error.code === "EADDRINUSE" ? `porta ${port} já está em uso` : "erro do servidor: " + error.code);
  process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"])
  process.once(signal, async () => {
    await whatsapp.stop();
    process.exit(0);
  });
