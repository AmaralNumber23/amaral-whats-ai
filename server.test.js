import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Sobe o servidor real em pasta temporária (bancos isolados) com o worker falso.
test("servidor: auditoria na troca de banco, conexão e queda do worker", async (t) => {
  const cwd = mkdtempSync(path.join(tmpdir(), "amaral-"));
  const port = 3900 + Math.floor(Math.random() * 90);
  const base = `http://127.0.0.1:${port}`;
  let output = "";
  const server = spawn(process.execPath, [path.join(import.meta.dirname, "server.js")], {
    cwd,
    env: {
      ...process.env,
      PORT: String(port),
      ALLOW_LIVE_SERVICES: "false",
      NODE_ENV: "test",
      AMARAL_TEST_WORKER: path.join(import.meta.dirname, "test-support", "fake-worker.js"),
      FAKE_MODE: "crash",
    },
  });
  server.stdout.on("data", (d) => (output += d));
  server.stderr.on("data", (d) => (output += d));
  t.after(async () => {
    server.kill();
    await new Promise((r) => server.once("exit", r));
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5 });
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; !output.includes("servidor http") && i < 200; i++) await wait(50);
  const { token } = await (await fetch(base + "/api/session")).json();
  const post = (route, body = {}) =>
    fetch(base + route, {
      method: "POST",
      headers: { "content-type": "application/json", "x-local-token": token, origin: base },
      body: JSON.stringify(body),
    });
  assert.equal((await post("/api/live", { confirm: true })).status, 200);
  assert.equal((await post("/api/connect")).status, 200);
  for (let i = 0; !output.includes("state:reconnecting") && i < 200; i++) await wait(50);
  assert.match(output, /state:reconnecting/);
  assert.equal((await fetch(base + "/api/health")).status, 200);
  assert.equal((await post("/api/disconnect")).status, 200);
  const audit = await (await fetch(base + "/api/audit")).json();
  assert.ok(audit.some((a) => a.route === "/api/live"));
  assert.doesNotMatch(output, /Falha no registro de auditoria/);
});
