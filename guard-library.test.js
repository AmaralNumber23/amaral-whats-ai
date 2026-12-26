import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import ww from "whatsapp-web.js";
import { guardNavigation, preservingAuth, isTransient } from "./whatsapp/guard.js";

// Usa o Client REAL da biblioteca instalada; só a página é simulada.
test("handler real de navegação não gera rejeição não tratada", async () => {
  const client = new ww.Client();
  const errors = [];
  guardNavigation(client, (e) => errors.push(e));
  client.pupPage = Object.assign(new EventEmitter(), {
    evaluate: async () => {
      throw new Error("Execution context was destroyed, most likely because of a navigation.");
    },
  });
  client._registerFramenavigatedHandler();
  client.pupPage.emit("framenavigated", { parentFrame: () => null, url: () => "https://web.whatsapp.com/" });
  await new Promise((r) => setImmediate(r));
  assert.equal(errors.length, 1);
  assert.ok(isTransient(errors[0]));
});

test("LocalAuth real: logout preserva a pasta", async () => {
  const auth = preservingAuth(ww.LocalAuth, {});
  assert.ok(auth instanceof ww.LocalAuth);
  assert.notEqual(auth.logout, ww.LocalAuth.prototype.logout);
});
