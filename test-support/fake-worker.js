// Worker falso: usa o IPC e o worker-core reais com um cliente simulado (sem WhatsApp).
import { EventEmitter } from "node:events";
import { runWorker } from "../whatsapp/worker-core.js";

const mode = process.env.FAKE_MODE || "ok";

class FakeClient extends EventEmitter {
  info = { pushname: "Teste", wid: { server: "c.us", user: "5500000000000" } };
  _registerFramenavigatedHandler() {
    this.pupPage.on("framenavigated", async () => {
      throw new Error("Execution context was destroyed, most likely because of a navigation.");
    });
  }
  async initialize() {
    if (mode === "locked") throw new Error("The browser is already running for session");
    if (mode === "timeout") throw "auth timeout";
    if (mode === "hang") return new Promise(() => {});
    this.pupPage = new EventEmitter();
    this._registerFramenavigatedHandler();
    this.pupPage.emit("framenavigated", {});
    this.emit("qr", "codigo");
    await new Promise((r) => setTimeout(r, 30));
    this.emit("authenticated");
    this.emit("ready");
    if (mode === "crash") setTimeout(() => process.exit(3), 30);
  }
  async sendMessage() {
    if (mode === "send-crash") process.exit(4);
  }
  async destroy() {}
}

runWorker({ createClient: () => new FakeClient(), toQr: async () => "data:image/png;base64,AA" });
