import test from "node:test";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import path from "node:path";
import { createSupervisor, NotSentError } from "./whatsapp/supervisor.js";
import { findBrowser } from "./whatsapp/browser.js";
import { preservingAuth } from "./whatsapp/guard.js";
import { classify } from "./whatsapp/classify.js";

const fake = path.join(import.meta.dirname, "test-support", "fake-worker.js");

function make(mode, extra = {}) {
  const log = [];
  let spawned = 0;
  const supervisor = createSupervisor({
    workerPath: fake,
    backoff: [20, 20],
    log: (e) => log.push(e),
    spawn: (p) => (spawned++, fork(p, [], { env: { ...process.env, FAKE_MODE: mode }, stdio: ["ignore", "ignore", "ignore", "ipc"] })),
    ...extra,
  });
  return { supervisor, log, count: () => spawned };
}
async function until(condition, ms = 8000) {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) throw Error("tempo esgotado no teste");
    await new Promise((r) => setTimeout(r, 10));
  }
}
const state = (s) => s.snapshot().state;

test("conecta, sobrevive a contexto destruído, envia e encerra", async () => {
  const { supervisor, log, count } = make("ok");
  assert.equal(supervisor.start(), true);
  assert.equal(supervisor.start(), false);
  await until(() => state(supervisor) === "connected");
  assert.ok(log.includes("note:navigation") && log.includes("state:qr"));
  assert.equal(count(), 1);
  await supervisor.send("5500000000000@c.us", "oi");
  await supervisor.stop();
  assert.equal(state(supervisor), "disconnected");
  await assert.rejects(supervisor.send("x", "y"), NotSentError);
});

test("queda do processo reinicia com limite", async () => {
  const { supervisor, count } = make("crash");
  supervisor.start();
  await until(() => state(supervisor) === "critical");
  assert.equal(count(), 3);
});

test("sessão bloqueada não entra em loop", async () => {
  const { supervisor, count } = make("locked");
  supervisor.start();
  await until(() => state(supervisor) === "critical");
  assert.equal(count(), 1);
});

test("'auth timeout' lançado como string é tratado", async () => {
  const { supervisor, count } = make("timeout");
  supervisor.start();
  await until(() => state(supervisor) === "critical");
  assert.equal(count(), 3);
  assert.match(supervisor.snapshot().detail, /não carregou/);
});

test("watchdog encerra inicialização travada", async () => {
  const { supervisor, log } = make("hang", { backoff: [], limits: { loading: 200 } });
  supervisor.start();
  await until(() => state(supervisor) === "critical");
  assert.ok(log.includes("watchdog:loading"));
});

test("queda durante envio é incerta e não reenvia", async () => {
  const { supervisor } = make("send-crash", { backoff: [] });
  supervisor.start();
  await until(() => state(supervisor) === "connected");
  await assert.rejects(supervisor.send("a", "b"), (e) => !(e instanceof NotSentError));
  await until(() => state(supervisor) === "critical");
});

test("detecta Chrome no Windows", () => {
  const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const env = { PROGRAMFILES: "C:\\Program Files" };
  assert.equal(findBrowser({ env, platform: "win32", exists: (p) => p === chrome }), chrome);
  assert.equal(findBrowser({ env, platform: "win32", exists: () => false }), null);
});

test("logout não apaga a sessão", async () => {
  class Base {
    async logout() {
      throw Error("apagaria");
    }
  }
  await preservingAuth(Base).logout();
  assert.equal(classify(Error("EBUSY: resource busy or locked, unlink lockfile")).retry, false);
});
