import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";

export const LABELS = {
  disconnected: "Desconectado",
  checking: "Verificando dependências",
  starting: "Inicializando navegador",
  loading: "Carregando WhatsApp Web",
  qr: "Escaneie o QR",
  authenticated: "Autenticado",
  syncing: "Sincronizando",
  connected: "Conectado",
  reconnecting: "Reconectando",
  recoverable: "Falha recuperável",
  critical: "Falha crítica",
  stopping: "Encerrando sessão",
};
// Tempo máximo em cada estado. 'qr' e 'connected' não expiram.
const LIMITS = { starting: 180000, loading: 180000, authenticated: 300000, syncing: 300000 };

export class NotSentError extends Error {}

export function createSupervisor({
  workerPath,
  onIncoming = () => {},
  log = () => {},
  backoff = [2000, 10000, 30000],
  limits = LIMITS,
  sendTimeout = 60000,
  stopTimeout = 10000,
  spawn = (p) => fork(p, [], { stdio: ["ignore", "inherit", "inherit", "ipc"] }),
}) {
  let child = null, state = "disconnected", detail = "", qr = "", account = null;
  let attempts = 0, retryTimer, watchdog, stableTimer;
  const pending = new Map();

  function set(next, info = "") {
    state = next;
    detail = info;
    if (next !== "qr") qr = "";
    if (next !== "connected") account = null;
    clearTimeout(watchdog);
    if (limits[next]) {
      const current = child;
      watchdog = setTimeout(() => {
        log("watchdog:" + next);
        detail = "Tempo esgotado em: " + LABELS[next];
        if (!current?.connected) return current?.kill();
        // Primeiro pede encerramento limpo (fecha o Chrome); força só se não responder.
        current.send({ type: "shutdown" }, () => {});
        const force = setTimeout(() => current.kill(), stopTimeout);
        current.once("exit", () => clearTimeout(force));
      }, limits[next]);
    }
    log("state:" + next);
  }

  function failPending() {
    for (const p of pending.values()) p.reject(new Error("Processo do WhatsApp encerrou durante o envio"));
    pending.clear();
  }

  function retry(reason) {
    if (attempts >= backoff.length) return set("critical", reason + " Limite de tentativas atingido.");
    const wait = backoff[attempts++];
    set("reconnecting", `${reason} Nova tentativa em ${Math.round(wait / 1000)} s.`);
    retryTimer = setTimeout(launch, wait);
  }

  function launch() {
    set("starting");
    let outcome = null;
    let current;
    try {
      current = spawn(workerPath);
    } catch (error) {
      return set("critical", "Não foi possível iniciar o processo: " + error.message);
    }
    child = current;
    current.on("error", (error) => log("worker-error:" + error.code));
    current.on("message", (m) => {
      if (child !== current || !m) return; // evento de sessão antiga
      if (m.type === "send-result") {
        const p = pending.get(m.id);
        if (!p) return;
        pending.delete(m.id);
        if (m.ok) p.resolve();
        else p.reject(m.notSent ? new NotSentError(m.error) : new Error(m.error));
      } else if (state === "stopping") return;
      else if (m.type === "state") set(m.state);
      else if (m.type === "qr") {
        set("qr");
        qr = m.qr;
      } else if (m.type === "ready") {
        set("connected");
        account = m.account;
        clearTimeout(stableTimer);
        // Só zera o contador após 5 min estável, para evitar loop de reinício.
        stableTimer = setTimeout(() => (attempts = 0), 300000);
        stableTimer.unref?.();
      } else if (m.type === "failure" || m.type === "disconnected") {
        outcome = m;
        log(m.type + ":" + (m.code || (m.logout ? "logout" : "network")));
      } else if (m.type === "note") log("note:" + m.code);
      else if (m.type === "incoming") onIncoming(m);
    });
    current.on("exit", (code) => {
      if (child !== current) return;
      child = null;
      clearTimeout(watchdog);
      clearTimeout(stableTimer);
      failPending();
      if (state === "stopping") return set("disconnected");
      if (outcome?.type === "failure" && !outcome.retry) return set("critical", outcome.message);
      if (outcome?.logout) return set("disconnected", "Sessão desvinculada no celular. Clique em conectar.");
      retry(outcome?.message || detail || `Processo do WhatsApp encerrou (código ${code}).`);
    });
  }

  return {
    start() {
      if (child || state === "reconnecting") return false;
      attempts = 0;
      launch();
      return true;
    },
    async stop() {
      clearTimeout(retryTimer);
      clearTimeout(stableTimer);
      const current = child;
      if (!current) return set("disconnected");
      set("stopping");
      await new Promise((resolve) => {
        const force = setTimeout(() => current.kill("SIGKILL"), stopTimeout);
        current.once("exit", () => {
          clearTimeout(force);
          resolve();
        });
        if (current.connected) current.send({ type: "shutdown" }, () => {});
        else current.kill();
      });
    },
    send(to, body) {
      if (state !== "connected" || !child?.connected)
        return Promise.reject(new NotSentError("WhatsApp pessoal desconectado"));
      const id = randomUUID();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error("Tempo esgotado no envio"));
        }, sendTimeout);
        pending.set(id, {
          resolve: () => (clearTimeout(timer), resolve()),
          reject: (e) => (clearTimeout(timer), reject(e)),
        });
        child.send({ type: "send", id, to, body }, (error) => error && pending.get(id)?.reject(error));
      });
    },
    snapshot: () => ({ state, status: LABELS[state], detail, qr, account, active: !!child || state === "reconnecting" }),
  };
}
